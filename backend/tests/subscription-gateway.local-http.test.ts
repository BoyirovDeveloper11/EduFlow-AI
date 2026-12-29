import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';

// The local HTTP contract tests intentionally use disposable in-process values.
// They never read or modify the user's .env file and never contact a provider.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://b5a_test:b5a_test@127.0.0.1:5432/b5a_test?schema=public';
process.env.ACCESS_TOKEN_SECRET = 'b5a-local-test-secret-only-not-for-production';
process.env.WEB_ORIGIN = 'http://localhost:8443';
process.env.CLICK_SERVICE_ID = 'b5a-local-click-service';
process.env.CLICK_MERCHANT_ID = 'b5a-local-click-merchant';
process.env.CLICK_SECRET_KEY = 'b5a-local-click-secret-only';
process.env.PAYME_MERCHANT_ID = 'b5a-local-payme-merchant';
process.env.PAYME_MERCHANT_KEY = 'b5a-local-payme-secret-only';
process.env.PAYME_MERCHANT_LOGIN = 'Paycom';
process.env.SUBSCRIPTION_DEMO_PAYMENTS = 'false';

let baseUrl = '';
let server: Server | undefined;

before(async () => {
  // Import only after the disposable environment is set so the app's config
  // module sees these values instead of requiring real merchant credentials.
  const { app } = await import('../src/app.js');
  const activeServer = app.listen(0, '127.0.0.1');
  server = activeServer;
  await new Promise<void>((resolve, reject) => {
    activeServer.once('error', reject);
    activeServer.once('listening', resolve);
  });
  const address = activeServer.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  const activeServer = server;
  if (!activeServer) return;
  await new Promise<void>((resolve, reject) => {
    activeServer.close((error?: Error) => (error ? reject(error) : resolve()));
  });
});

async function postJson(path: string, body: unknown, authorization?: string) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authorization ? { authorization } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}

test('local API health endpoint responds without a database connection', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json() as { data?: { status?: string; service?: string } };
  assert.equal(body.data?.status, 'ok');
  assert.equal(body.data?.service, 'eduflow-api');
});

test('Click callback route is mounted and rejects an unsupported action', async () => {
  const response = await postJson('/api/subscription-gateway/click', { action: '9' });
  assert.equal(response.status, 200);
  assert.equal(response.body.error, -3);
  assert.equal(response.body.error_note, 'Invalid action');
});

test('Click callback route rejects requests with missing required parameters', async () => {
  const response = await postJson('/api/subscription-gateway/click', { action: '0' });
  assert.equal(response.status, 200);
  assert.equal(response.body.error, -8);
  assert.equal(response.body.error_note, 'Required parameter is missing');
});

test('Click callback route rejects an invalid signature before reading an order', async () => {
  const response = await postJson('/api/subscription-gateway/click', {
    action: '0',
    click_trans_id: '1234567890',
    service_id: 'b5a-local-click-service',
    merchant_trans_id: 'B5A-LOCAL-ORDER',
    amount: '1000.00',
    sign_time: '2026-12-16 12:00:00',
    sign_string: '0'.repeat(32),
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.error, -1);
  assert.equal(response.body.error_note, 'SIGN CHECK FAILED');
});

test('Payme callback route rejects a missing or invalid Basic authorization header', async () => {
  const response = await postJson('/api/subscription-gateway/payme', {
    jsonrpc: '2.0', id: 1, method: 'CheckPerformTransaction', params: {},
  });
  assert.equal(response.status, 200);
  const error = response.body.error as { code?: number } | undefined;
  assert.equal(error?.code, -32504);
});

test('Payme callback route validates JSON-RPC after local Basic authorization', async () => {
  const authorization = `Basic ${Buffer.from('Paycom:b5a-local-payme-secret-only').toString('base64')}`;
  const response = await postJson('/api/subscription-gateway/payme', {
    jsonrpc: '1.0', id: 1, method: 'CheckPerformTransaction', params: {},
  }, authorization);
  assert.equal(response.status, 200);
  const error = response.body.error as { code?: number } | undefined;
  assert.equal(error?.code, -32600);
});

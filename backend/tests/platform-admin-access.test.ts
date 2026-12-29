import assert from 'node:assert/strict';
import test from 'node:test';
import { getPlatformAdminPeriodStart, isPlatformAdminUserId, isRealSubscriptionPaymentProvider } from '../src/lib/platform-admin-access.js';

test('platform admin user ID allowlist comparison trims values and requires an exact ID match', () => {
  assert.equal(isPlatformAdminUserId('  cmj8owner123  ', ['cmj8owner123']), true);
  assert.equal(isPlatformAdminUserId('cmj8owner123', [' other-id ', 'cmj8owner123']), true);
  assert.equal(isPlatformAdminUserId('CMJ8OWNER123', ['cmj8owner123']), false);
});

test('platform admin access is denied when the ID is missing or absent from the allowlist', () => {
  assert.equal(isPlatformAdminUserId('cmj8owner123', []), false);
  assert.equal(isPlatformAdminUserId('cmj8owner123', ['cmj8other456']), false);
  assert.equal(isPlatformAdminUserId('', ['cmj8owner123']), false);
  assert.equal(isPlatformAdminUserId(null, ['cmj8owner123']), false);
});

test('platform admin reporting periods return UTC-aligned ranges', () => {
  const now = new Date('2026-12-16T20:00:00.000Z');
  assert.equal(getPlatformAdminPeriodStart('30d', now).toISOString(), '2026-11-16T20:00:00.000Z');
  assert.equal(getPlatformAdminPeriodStart('90d', now).toISOString(), '2026-09-17T20:00:00.000Z');
  assert.equal(getPlatformAdminPeriodStart('12m', now).toISOString(), '2026-01-01T00:00:00.000Z');
});

test('only Click and Payme count as real subscription payment providers', () => {
  assert.equal(isRealSubscriptionPaymentProvider('CLICK'), true);
  assert.equal(isRealSubscriptionPaymentProvider('PAYME'), true);
  assert.equal(isRealSubscriptionPaymentProvider('DEMO'), false);
  assert.equal(isRealSubscriptionPaymentProvider(null), false);
});

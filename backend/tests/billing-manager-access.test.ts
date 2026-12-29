import test from 'node:test';
import assert from 'node:assert/strict';
import { canAssignBillingManager, isBillingManagerAllowedBaseUrl, isBillingManagerApiAccessAllowed } from '../src/lib/billing-manager-access.js';

test('Billing Manager can access only session and subscription API namespaces', () => {
  assert.equal(isBillingManagerAllowedBaseUrl('/api/auth'), true);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/subscription'), true);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/students'), false);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/payments'), false);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/team'), false);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/platform-admin'), false);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/subscription-gateway'), false);
  assert.equal(isBillingManagerAllowedBaseUrl('/api/subscription-extra'), false);
});

test('the API namespace gate denies Billing Manager access outside billing/session routers', () => {
  assert.equal(isBillingManagerApiAccessAllowed('BILLING_MANAGER', '/api/subscription'), true);
  assert.equal(isBillingManagerApiAccessAllowed('BILLING_MANAGER', '/api/auth'), true);
  assert.equal(isBillingManagerApiAccessAllowed('BILLING_MANAGER', '/api/students'), false);
  assert.equal(isBillingManagerApiAccessAllowed('BILLING_MANAGER', '/api/platform-admin'), false);
  assert.equal(isBillingManagerApiAccessAllowed('OWNER', '/api/students'), true);
  assert.equal(isBillingManagerApiAccessAllowed('ADMIN', '/api/team'), true);
});

test('only the organization owner can assign the Billing Manager role', () => {
  assert.equal(canAssignBillingManager('OWNER'), true);
  assert.equal(canAssignBillingManager('ADMIN'), false);
  assert.equal(canAssignBillingManager('MANAGER'), false);
  assert.equal(canAssignBillingManager('BILLING_MANAGER'), false);
});

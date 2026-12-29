import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma, SubscriptionOrderStatus } from '@prisma/client';
import {
  assessPaymeCancellation,
  clickAmountMatches,
  classifyPaymeTransactionReuse,
  createClickSignature,
  getPaymeOrderNumber,
  getPaymeOrderState,
  getPaymeTransactionId,
  isPaymeAuthorizationValid,
  isValidPaymeRequestId,
  paymeAmountMatches,
  safeStringEqual,
} from '../src/lib/subscription-gateway-security.js';

const paymeLogin = 'Paycom';
const paymeKey = 'sandbox-test-secret';

function makeClickPayload() {
  return {
    click_trans_id: '123456789',
    service_id: '55555',
    merchant_trans_id: 'EDU-ORDER-1001',
    amount: '150000.00',
    action: '0',
    sign_time: '2026-12-15 12:30:00',
  };
}

test('Click signature is deterministic and detects payload tampering', () => {
  const payload = makeClickPayload();
  const signature = createClickSignature(payload, '0', 'click-test-secret');
  assert.match(signature, /^[a-f0-9]{32}$/);
  assert.equal(safeStringEqual(signature, createClickSignature(payload, '0', 'click-test-secret')), true);

  const tampered = { ...payload, amount: '150000.01' };
  const tamperedSignature = createClickSignature(tampered, '0', 'click-test-secret');
  assert.equal(safeStringEqual(signature, tamperedSignature), false);
  assert.equal(safeStringEqual(signature, 'short'), false);

  const completePayload = { ...payload, action: '1', merchant_prepare_id: '1234567890123' };
  const completeSignature = createClickSignature(completePayload, '1', 'click-test-secret');
  assert.equal(safeStringEqual(completeSignature, createClickSignature(completePayload, '1', 'click-test-secret')), true);
  assert.equal(safeStringEqual(completeSignature, createClickSignature({ ...completePayload, merchant_prepare_id: '1234567890124' }, '1', 'click-test-secret')), false);
});

test('Click amount validation requires exact UZS decimal amount', () => {
  const expected = new Prisma.Decimal('150000.00');
  assert.equal(clickAmountMatches(expected, '150000'), true);
  assert.equal(clickAmountMatches(expected, '150000.00'), true);
  assert.equal(clickAmountMatches(expected, '150000.01'), false);
  assert.equal(clickAmountMatches(expected, '150000.000'), false);
  assert.equal(clickAmountMatches(expected, '-150000'), false);
  assert.equal(clickAmountMatches(expected, '1e5'), false);
});

test('Payme Basic authorization accepts only the configured login and key', () => {
  const validHeader = `Basic ${Buffer.from(`${paymeLogin}:${paymeKey}`).toString('base64')}`;
  assert.equal(isPaymeAuthorizationValid(validHeader, paymeLogin, paymeKey), true);
  assert.equal(isPaymeAuthorizationValid(validHeader, paymeLogin, 'wrong-key'), false);
  assert.equal(isPaymeAuthorizationValid(`Bearer ${paymeKey}`, paymeLogin, paymeKey), false);
  assert.equal(isPaymeAuthorizationValid(validHeader, paymeLogin, ''), false);
});

test('Payme request ID and order number validation rejects malformed input', () => {
  assert.equal(isValidPaymeRequestId(null), true);
  assert.equal(isValidPaymeRequestId('request-1'), true);
  assert.equal(isValidPaymeRequestId(42), true);
  assert.equal(isValidPaymeRequestId(Number.MAX_SAFE_INTEGER + 1), false);
  assert.equal(isValidPaymeRequestId(''), false);
  assert.equal(isValidPaymeRequestId('x'.repeat(129)), false);

  assert.equal(getPaymeOrderNumber({ account: { order_id: 'EDU-100' } }), 'EDU-100');
  assert.equal(getPaymeOrderNumber({ account: { order_id: '' } }), null);
  assert.equal(getPaymeOrderNumber({ account: [] }), null);
  assert.equal(getPaymeTransactionId({ id: '123456789012345678901234' }), '123456789012345678901234');
  assert.equal(getPaymeTransactionId({ id: 'too-short' }), null);
});

test('Payme amount validation checks integer tiyin exactly', () => {
  const order = { payableAmount: new Prisma.Decimal('150000') };
  assert.equal(paymeAmountMatches(order, 15000000), true);
  assert.equal(paymeAmountMatches(order, 15000001), false);
  assert.equal(paymeAmountMatches(order, 15000000.5), false);
  assert.equal(paymeAmountMatches(order, '15000000'), false);
  assert.equal(paymeAmountMatches(order, -15000000), false);
});

test('Payme duplicate transaction is replayed only for the same order', () => {
  assert.equal(classifyPaymeTransactionReuse(null, 'order-1'), 'new');
  assert.equal(classifyPaymeTransactionReuse(undefined, 'order-1'), 'new');
  assert.equal(classifyPaymeTransactionReuse('order-1', 'order-1'), 'same-order');
  assert.equal(classifyPaymeTransactionReuse('order-2', 'order-1'), 'different-order');
});

test('Payme cancellation policy is idempotent and distinguishes performed transactions', () => {
  const pending = assessPaymeCancellation(SubscriptionOrderStatus.PENDING, null);
  assert.deepEqual(pending, { kind: 'cancellable', wasPerformed: false, state: -1 });

  const paid = assessPaymeCancellation(SubscriptionOrderStatus.PAID, 123456n);
  assert.deepEqual(paid, { kind: 'cancellable', wasPerformed: true, state: -2 });

  const alreadyCancelled = assessPaymeCancellation(SubscriptionOrderStatus.CANCELLED, null);
  assert.deepEqual(alreadyCancelled, { kind: 'already-cancelled', wasPerformed: false, state: -1 });

  const alreadyCancelledAfterPerform = assessPaymeCancellation(SubscriptionOrderStatus.CANCELLED, 123456n);
  assert.deepEqual(alreadyCancelledAfterPerform, { kind: 'already-cancelled', wasPerformed: true, state: -2 });

  const failed = assessPaymeCancellation(SubscriptionOrderStatus.FAILED, null);
  assert.equal(failed.kind, 'not-cancellable');
});

test('Payme reported state matches the persisted order status', () => {
  assert.equal(getPaymeOrderState({ status: SubscriptionOrderStatus.PENDING, providerPerformedAt: null }), 1);
  assert.equal(getPaymeOrderState({ status: SubscriptionOrderStatus.PAID, providerPerformedAt: 123n }), 2);
  assert.equal(getPaymeOrderState({ status: SubscriptionOrderStatus.CANCELLED, providerPerformedAt: null }), -1);
  assert.equal(getPaymeOrderState({ status: SubscriptionOrderStatus.CANCELLED, providerPerformedAt: 123n }), -2);
});

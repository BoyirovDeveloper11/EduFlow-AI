import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SubscriptionOrderStatus,
  SubscriptionPaymentProvider,
  SubscriptionStatus,
} from '@prisma/client';
import { cancelPaymeSubscriptionOrder } from '../src/services/payme-cancellation.service.js';

function createCancellationFixture(status: string, providerPerformedAt: bigint | null) {
  const order: Record<string, any> = {
    id: 'order-1',
    organizationId: 'org-1',
    createdById: 'user-1',
    orderNumber: 'EDU-ORDER-1001',
    provider: SubscriptionPaymentProvider.PAYME,
    providerTransactionId: '123456789012345678901234',
    status,
    providerPerformedAt,
    providerCancelledAt: null,
    providerCancelReason: null,
    subscriptionId: status === SubscriptionOrderStatus.PAID ? 'subscription-1' : null,
  };
  const subscription: Record<string, any> = {
    id: 'subscription-1',
    organizationId: 'org-1',
    status: SubscriptionStatus.ACTIVE,
    cancelledAt: null,
  };
  let auditCount = 0;
  let subscriptionCancelCount = 0;

  const tx = {
    subscriptionOrder: {
      findUnique: async () => ({ ...order }),
      updateMany: async ({ where, data }: any) => {
        if (
          where.id !== order.id ||
          where.status !== order.status ||
          where.provider !== order.provider ||
          where.providerTransactionId !== order.providerTransactionId
        ) return { count: 0 };
        Object.assign(order, data);
        return { count: 1 };
      },
    },
    subscription: {
      updateMany: async ({ where, data }: any) => {
        if (where.id !== subscription.id || !where.status.in.includes(subscription.status)) return { count: 0 };
        Object.assign(subscription, data);
        subscriptionCancelCount += 1;
        return { count: 1 };
      },
    },
    auditLog: {
      create: async () => {
        auditCount += 1;
        return {};
      },
    },
  };

  return {
    tx: tx as any,
    getOrder: () => ({ ...order }),
    getSubscription: () => ({ ...subscription }),
    getAuditCount: () => auditCount,
    getSubscriptionCancelCount: () => subscriptionCancelCount,
  };
}

const request = {
  orderId: 'order-1',
  transactionId: '123456789012345678901234',
  reason: 3,
};

test('Payme cancellation updates a pending transaction once and is idempotent on retry', async () => {
  const fake = createCancellationFixture(SubscriptionOrderStatus.PENDING, null);
  const first = await cancelPaymeSubscriptionOrder(fake.tx, request);
  assert.equal(first.kind, 'cancelled');
  if (first.kind !== 'cancelled') return;
  assert.equal(first.state, -1);
  assert.equal(fake.getOrder().status, SubscriptionOrderStatus.CANCELLED);
  assert.equal(fake.getOrder().providerCancelReason, 3);
  assert.equal(fake.getAuditCount(), 1);
  assert.equal(fake.getSubscriptionCancelCount(), 0);

  const retry = await cancelPaymeSubscriptionOrder(fake.tx, request);
  assert.deepEqual(retry, first);
  assert.equal(fake.getAuditCount(), 1);
  assert.equal(fake.getSubscriptionCancelCount(), 0);
});

test('Payme cancellation after PerformTransaction also cancels the active subscription', async () => {
  const fake = createCancellationFixture(SubscriptionOrderStatus.PAID, 1765800000000n);
  const result = await cancelPaymeSubscriptionOrder(fake.tx, request);
  assert.equal(result.kind, 'cancelled');
  if (result.kind !== 'cancelled') return;
  assert.equal(result.state, -2);
  assert.equal(fake.getOrder().status, SubscriptionOrderStatus.CANCELLED);
  assert.equal(fake.getSubscription().status, SubscriptionStatus.CANCELLED);
  assert.equal(fake.getSubscriptionCancelCount(), 1);
  assert.equal(fake.getAuditCount(), 1);
});

test('Payme cancellation rejects a failed order and mismatched transaction', async () => {
  const failed = createCancellationFixture(SubscriptionOrderStatus.FAILED, null);
  const notCancellable = await cancelPaymeSubscriptionOrder(failed.tx, request);
  assert.deepEqual(notCancellable, { kind: 'not-cancellable' });
  assert.equal(failed.getAuditCount(), 0);

  const mismatch = await cancelPaymeSubscriptionOrder(failed.tx, {
    ...request,
    transactionId: '123456789012345678901235',
  });
  assert.deepEqual(mismatch, { kind: 'missing' });
});

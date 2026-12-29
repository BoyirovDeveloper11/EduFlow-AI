import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SubscriptionBillingCycle,
  SubscriptionOrderStatus,
  SubscriptionPaymentProvider,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@prisma/client';
import { finalizeProviderSubscriptionOrder } from '../src/services/subscription-billing.service.js';

function createFakeTransaction() {
  const order: Record<string, any> = {
    id: 'order-1',
    organizationId: 'org-1',
    createdById: 'user-1',
    subscriptionId: null,
    orderNumber: 'EDU-ORDER-1001',
    plan: SubscriptionPlan.PROFESSIONAL,
    billingCycle: SubscriptionBillingCycle.MONTHLY,
    provider: SubscriptionPaymentProvider.CLICK,
    status: SubscriptionOrderStatus.PENDING,
    regularAmount: 150000,
    discountPercent: 0,
    discountAmount: 0,
    payableAmount: 150000,
    providerTransactionId: null,
    providerPerformedAt: null,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    paidAt: null,
  };
  let subscription: Record<string, any> | null = null;
  const auditEntries: unknown[] = [];
  const quotaGrants: any[] = [];
  let subscriptionUpserts = 0;

  const applySubscriptionUpdate = (data: Record<string, any>) => {
    if (!subscription) throw new Error('SUBSCRIPTION_NOT_FOUND');
    for (const [key, value] of Object.entries(data)) {
      if (value && typeof value === 'object' && 'decrement' in value) {
        subscription[key] = Number(subscription[key] ?? 0) - Number((value as any).decrement);
      } else if (value && typeof value === 'object' && 'increment' in value) {
        subscription[key] = Number(subscription[key] ?? 0) + Number((value as any).increment);
      } else {
        subscription[key] = value;
      }
    }
    return { ...subscription };
  };

  const tx = {
    $queryRaw: async () => [{ locked: 1 }],
    subscriptionOrder: {
      findUnique: async () => ({ ...order }),
      findUniqueOrThrow: async () => ({ ...order }),
      updateMany: async ({ where, data }: any) => {
        if (where.id !== order.id || where.status !== order.status) return { count: 0 };
        Object.assign(order, data);
        return { count: 1 };
      },
      update: async ({ data }: any) => {
        Object.assign(order, data);
        return { ...order };
      },
    },
    subscription: {
      updateMany: async () => ({ count: 0 }),
      findUnique: async () => (subscription ? { ...subscription } : null),
      upsert: async ({ create, update }: any) => {
        subscriptionUpserts += 1;
        subscription = subscription ? { ...subscription, ...update } : {
          studentQuotaBalance: 0, groupQuotaBalance: 0, quotaPeriodsGranted: 0, quotaAnchorAt: null,
          ...create, id: 'subscription-1',
        };
        return { ...subscription };
      },
      update: async ({ data }: any) => applySubscriptionUpdate(data),
    },
    subscriptionQuotaGrant: {
      create: async ({ data }: any) => { const row = { id: `quota-${quotaGrants.length + 1}`, ...data }; quotaGrants.push(row); return row; },
    },
    auditLog: {
      create: async ({ data }: any) => {
        auditEntries.push(data);
        return data;
      },
    },
  };

  return {
    tx: tx as any,
    getOrder: () => ({ ...order }),
    getSubscription: () => (subscription ? { ...subscription } : null),
    getAuditCount: () => auditEntries.length,
    getUpsertCount: () => subscriptionUpserts,
    getQuotaGrants: () => [...quotaGrants],
  };
}

test('provider payment finalization is idempotent for a repeated identical transaction', async () => {
  const fake = createFakeTransaction();
  const input = {
    orderId: 'order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'click-tx-123',
  };

  const first = await finalizeProviderSubscriptionOrder(fake.tx, input);
  assert.equal(first.alreadyPaid, false);
  assert.equal(fake.getOrder().status, SubscriptionOrderStatus.PAID);
  assert.equal(fake.getOrder().providerTransactionId, 'click-tx-123');
  assert.equal(fake.getSubscription()?.status, SubscriptionStatus.ACTIVE);
  assert.equal(fake.getSubscription()?.studentQuotaBalance, 2_000);
  assert.equal(fake.getSubscription()?.groupQuotaBalance, 250);
  assert.equal(fake.getQuotaGrants().length, 1);
  assert.equal(fake.getAuditCount(), 1);
  assert.equal(fake.getUpsertCount(), 1);

  const duplicate = await finalizeProviderSubscriptionOrder(fake.tx, input);
  assert.equal(duplicate.alreadyPaid, true);
  assert.equal(fake.getAuditCount(), 1);
  assert.equal(fake.getUpsertCount(), 1);
});

test('a second provider transaction cannot pay an already paid order', async () => {
  const fake = createFakeTransaction();
  await finalizeProviderSubscriptionOrder(fake.tx, {
    orderId: 'order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'click-tx-123',
  });

  await assert.rejects(
    () => finalizeProviderSubscriptionOrder(fake.tx, {
      orderId: 'order-1',
      provider: SubscriptionPaymentProvider.CLICK,
      providerTransactionId: 'click-tx-456',
    }),
    /SUBSCRIPTION_ORDER_ALREADY_PAID/,
  );
  assert.equal(fake.getAuditCount(), 1);
  assert.equal(fake.getUpsertCount(), 1);
});

test('finalization rejects a provider mismatch and an expired order', async () => {
  const providerMismatch = createFakeTransaction();
  await assert.rejects(
    () => finalizeProviderSubscriptionOrder(providerMismatch.tx, {
      orderId: 'order-1',
      provider: SubscriptionPaymentProvider.PAYME,
      providerTransactionId: 'payme-tx-12345678901234567890',
    }),
    /SUBSCRIPTION_PROVIDER_MISMATCH/,
  );

  const expired = createFakeTransaction();
  const order = expired.getOrder();
  Object.assign(order, { status: SubscriptionOrderStatus.PENDING, expiresAt: new Date(Date.now() - 1000) });
  // The test fixture exposes the underlying model state through the update method.
  await expired.tx.subscriptionOrder.update({ data: { expiresAt: order.expiresAt } });
  await assert.rejects(
    () => finalizeProviderSubscriptionOrder(expired.tx, {
      orderId: 'order-1',
      provider: SubscriptionPaymentProvider.CLICK,
      providerTransactionId: 'click-tx-expired',
    }),
    /SUBSCRIPTION_ORDER_EXPIRED/,
  );
});

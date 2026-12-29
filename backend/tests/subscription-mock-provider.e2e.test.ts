import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Prisma,
  SubscriptionBillingCycle,
  SubscriptionOrderStatus,
  SubscriptionPaymentProvider,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@prisma/client';
import { simulateMockProviderPayment, type MockProvider } from './helpers/mock-subscription-provider.js';

interface FixtureOptions {
  provider?: MockProvider;
  amount?: number;
  expiresAt?: Date;
}

function createFixture(options: FixtureOptions = {}) {
  const order: Record<string, any> = {
    id: 'mock-order-1',
    organizationId: 'mock-org-1',
    createdById: 'mock-owner-1',
    subscriptionId: null,
    orderNumber: 'EF-MOCK-ORDER-1001',
    plan: SubscriptionPlan.PROFESSIONAL,
    billingCycle: SubscriptionBillingCycle.MONTHLY,
    provider: options.provider ?? SubscriptionPaymentProvider.CLICK,
    status: SubscriptionOrderStatus.PENDING,
    regularAmount: new Prisma.Decimal(options.amount ?? 150000),
    discountPercent: 0,
    discountAmount: new Prisma.Decimal(0),
    payableAmount: new Prisma.Decimal(options.amount ?? 150000),
    currency: 'UZS',
    providerTransactionId: null,
    providerPerformedAt: null,
    expiresAt: options.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
    paidAt: null,
  };

  let subscription: Record<string, any> | null = null;
  const auditEntries: any[] = [];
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

  const matches = (where: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(where)) {
      if (key === 'id' || key === 'status' || key === 'providerTransactionId') {
        if (order[key] !== value) return false;
      }
    }
    return true;
  };

  const tx = {
    $queryRaw: async () => [{ locked: 1 }],
    subscriptionOrder: {
      findUnique: async () => ({ ...order }),
      findUniqueOrThrow: async () => ({ ...order }),
      updateMany: async ({ where, data }: any) => {
        if (!matches(where)) return { count: 0 };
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
          ...create, id: 'mock-subscription-1',
        };
        return { ...subscription };
      },
      update: async ({ data }: any) => applySubscriptionUpdate(data),
    },
    subscriptionQuotaGrant: {
      create: async ({ data }: any) => { const row = { id: `mock-quota-${quotaGrants.length + 1}`, ...data }; quotaGrants.push(row); return row; },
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
    getAuditEntries: () => [...auditEntries],
    getSubscriptionUpsertCount: () => subscriptionUpserts,
    getQuotaGrants: () => [...quotaGrants],
  };
}

test('mock Click success completes the pending order and activates the subscription', async () => {
  const fixture = createFixture({ provider: SubscriptionPaymentProvider.CLICK });
  const result = await simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-0001',
    amount: '150000.00',
    outcome: 'SUCCESS',
  });

  assert.equal(result.alreadyPaid, false);
  assert.equal(fixture.getOrder().status, SubscriptionOrderStatus.PAID);
  assert.equal(fixture.getOrder().providerTransactionId, 'MOCK-CLICK-TX-0001');
  assert.equal(fixture.getSubscription()?.status, SubscriptionStatus.ACTIVE);
  assert.equal(fixture.getSubscription()?.plan, SubscriptionPlan.PROFESSIONAL);
  assert.equal(fixture.getSubscription()?.studentQuotaBalance, 2_000);
  assert.equal(fixture.getSubscription()?.groupQuotaBalance, 250);
  assert.equal(fixture.getQuotaGrants().length, 1);
  assert.equal(fixture.getAuditEntries().length, 1);
  assert.equal(fixture.getSubscriptionUpsertCount(), 1);
});

test('mock Payme success completes a yearly order and activates the subscription', async () => {
  const fixture = createFixture({ provider: SubscriptionPaymentProvider.PAYME });
  await fixture.tx.subscriptionOrder.update({ data: { billingCycle: SubscriptionBillingCycle.YEARLY } });

  const result = await simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.PAYME,
    providerTransactionId: 'MOCK-PAYME-TX-0001',
    amount: 150000,
    outcome: 'SUCCESS',
  });

  assert.equal(result.order.status, SubscriptionOrderStatus.PAID);
  assert.equal(fixture.getSubscription()?.billingCycle, SubscriptionBillingCycle.YEARLY);
  assert.equal(fixture.getSubscription()?.status, SubscriptionStatus.ACTIVE);
});

test('replaying the same mock provider transaction is idempotent', async () => {
  const fixture = createFixture();
  const input = {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-REPLAY',
    amount: 150000,
    outcome: 'SUCCESS' as const,
  };

  const first = await simulateMockProviderPayment(fixture.tx, input);
  const replay = await simulateMockProviderPayment(fixture.tx, input);
  assert.equal(first.alreadyPaid, false);
  assert.equal(replay.alreadyPaid, true);
  assert.equal(fixture.getSubscriptionUpsertCount(), 1);
  assert.equal(fixture.getAuditEntries().length, 1);
});

test('a second mock transaction cannot pay an already paid order', async () => {
  const fixture = createFixture();
  await simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-FIRST',
    amount: 150000,
    outcome: 'SUCCESS',
  });

  await assert.rejects(() => simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-SECOND',
    amount: 150000,
    outcome: 'SUCCESS',
  }), /SUBSCRIPTION_ORDER_ALREADY_PAID/);
  assert.equal(fixture.getSubscriptionUpsertCount(), 1);
});

test('mock provider rejects a mismatched amount without changing the order', async () => {
  const fixture = createFixture();
  await assert.rejects(() => simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-WRONG-AMOUNT',
    amount: '149999.99',
    outcome: 'SUCCESS',
  }), /MOCK_PROVIDER_AMOUNT_MISMATCH/);
  assert.equal(fixture.getOrder().status, SubscriptionOrderStatus.PENDING);
  assert.equal(fixture.getSubscription(), null);
  assert.equal(fixture.getAuditEntries().length, 0);
});

test('mock provider rejects a provider mismatch', async () => {
  const fixture = createFixture({ provider: SubscriptionPaymentProvider.CLICK });
  await assert.rejects(() => simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.PAYME,
    providerTransactionId: 'MOCK-PAYME-TX-WRONG-PROVIDER',
    amount: 150000,
    outcome: 'SUCCESS',
  }), /SUBSCRIPTION_PROVIDER_MISMATCH/);
  assert.equal(fixture.getOrder().status, SubscriptionOrderStatus.PENDING);
});

test('mock declined payment marks the order failed without activating a subscription', async () => {
  const fixture = createFixture();
  const result = await simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-DECLINED',
    amount: 150000,
    outcome: 'DECLINED',
  });
  assert.equal(result.order.status, SubscriptionOrderStatus.FAILED);
  assert.equal(fixture.getSubscription(), null);
  assert.equal(fixture.getAuditEntries()[0]?.action, 'SUBSCRIPTION_PAYMENT_MOCK_DECLINED');
});

test('mock cancelled payment marks the order cancelled without activating a subscription', async () => {
  const fixture = createFixture({ provider: SubscriptionPaymentProvider.PAYME });
  const result = await simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.PAYME,
    providerTransactionId: 'MOCK-PAYME-TX-CANCELLED',
    amount: 150000,
    outcome: 'CANCELLED',
  });
  assert.equal(result.order.status, SubscriptionOrderStatus.CANCELLED);
  assert.equal(fixture.getSubscription(), null);
  assert.equal(fixture.getAuditEntries()[0]?.action, 'SUBSCRIPTION_PAYMENT_MOCK_CANCELLED');
});

test('mock provider cannot complete an expired order', async () => {
  const fixture = createFixture({ expiresAt: new Date(Date.now() - 1000) });
  await assert.rejects(() => simulateMockProviderPayment(fixture.tx, {
    orderId: 'mock-order-1',
    provider: SubscriptionPaymentProvider.CLICK,
    providerTransactionId: 'MOCK-CLICK-TX-EXPIRED',
    amount: 150000,
    outcome: 'SUCCESS',
  }), /SUBSCRIPTION_ORDER_EXPIRED/);
  assert.equal(fixture.getOrder().status, SubscriptionOrderStatus.PENDING);
  assert.equal(fixture.getSubscription(), null);
});

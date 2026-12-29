import test from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionOrderStatus, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { synchronizeAllSubscriptionLifecycles } from '../src/services/subscription-billing.service.js';
import { resolveEffectiveSubscriptionPlan } from '../src/lib/subscription-limits.js';

const now = new Date('2026-12-16T16:00:00.000Z');

test('global lifecycle sweep expires overdue subscriptions and pending orders in one locked transaction', async () => {
  const calls: Array<{ model: string; args: any }> = [];
  const tx = {
    $queryRaw: async () => [{ acquired: true }],
    subscription: {
      findMany: async () => [],
      updateMany: async (args: any) => {
        calls.push({ model: 'subscription', args });
        return { count: 4 };
      },
    },
    subscriptionOrder: {
      updateMany: async (args: any) => {
        calls.push({ model: 'subscriptionOrder', args });
        return { count: 2 };
      },
    },
  };
  const db = {
    $transaction: async (callback: (client: typeof tx) => unknown) => callback(tx),
  } as any;

  const result = await synchronizeAllSubscriptionLifecycles(db, now);

  assert.deepEqual(result, { skipped: false, expiredSubscriptions: 4, expiredOrders: 2 });
  assert.deepEqual(calls, [
    {
      model: 'subscription',
      args: {
        where: {
          status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
          endsAt: { lte: now },
        },
        data: { status: SubscriptionStatus.EXPIRED },
      },
    },
    {
      model: 'subscriptionOrder',
      args: {
        where: { status: SubscriptionOrderStatus.PENDING, expiresAt: { lte: now } },
        data: { status: SubscriptionOrderStatus.EXPIRED },
      },
    },
  ]);
});

test('global lifecycle sweep safely skips when another server instance owns the advisory lock', async () => {
  let updateCalls = 0;
  const tx = {
    $queryRaw: async () => [{ acquired: false }],
    subscription: { findMany: async () => [], updateMany: async () => { updateCalls += 1; return { count: 0 }; } },
    subscriptionOrder: { updateMany: async () => { updateCalls += 1; return { count: 0 }; } },
  };
  const db = { $transaction: async (callback: (client: typeof tx) => unknown) => callback(tx) } as any;

  const result = await synchronizeAllSubscriptionLifecycles(db, now);

  assert.deepEqual(result, { skipped: true, expiredSubscriptions: 0, expiredOrders: 0 });
  assert.equal(updateCalls, 0);
});

test('expired, cancelled, missing, or elapsed subscriptions use Free limits immediately', () => {
  assert.equal(resolveEffectiveSubscriptionPlan(null, now), SubscriptionPlan.FREE);
  assert.equal(resolveEffectiveSubscriptionPlan({
    plan: SubscriptionPlan.BUSINESS,
    status: SubscriptionStatus.EXPIRED,
    endsAt: new Date('2026-12-20T00:00:00.000Z'),
  }, now), SubscriptionPlan.FREE);
  assert.equal(resolveEffectiveSubscriptionPlan({
    plan: SubscriptionPlan.PROFESSIONAL,
    status: SubscriptionStatus.CANCELLED,
    endsAt: new Date('2026-12-20T00:00:00.000Z'),
  }, now), SubscriptionPlan.FREE);
  assert.equal(resolveEffectiveSubscriptionPlan({
    plan: SubscriptionPlan.BUSINESS,
    status: SubscriptionStatus.ACTIVE,
    endsAt: new Date('2026-12-16T15:59:59.999Z'),
  }, now), SubscriptionPlan.FREE);
});

test('active paid subscriptions keep their paid plan until the exact expiry instant', () => {
  assert.equal(resolveEffectiveSubscriptionPlan({
    plan: SubscriptionPlan.PROFESSIONAL,
    status: SubscriptionStatus.ACTIVE,
    endsAt: new Date('2026-12-16T16:00:00.001Z'),
  }, now), SubscriptionPlan.PROFESSIONAL);
  assert.equal(resolveEffectiveSubscriptionPlan({
    plan: SubscriptionPlan.BUSINESS,
    status: SubscriptionStatus.GRACE_PERIOD,
    endsAt: new Date('2026-12-17T00:00:00.000Z'),
  }, now), SubscriptionPlan.BUSINESS);
});

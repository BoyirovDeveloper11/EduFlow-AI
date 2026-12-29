import test from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionBillingCycle, SubscriptionOrderStatus, SubscriptionStatus } from '@prisma/client';
import {
  addSubscriptionBillingPeriod,
  synchronizeOrganizationSubscriptionLifecycle,
} from '../src/services/subscription-billing.service.js';

test('monthly billing clamps January 31 to the last day of February and preserves UTC time', () => {
  const start = new Date('2026-01-31T14:25:36.789Z');
  const end = addSubscriptionBillingPeriod(start, SubscriptionBillingCycle.MONTHLY);
  assert.equal(end.toISOString(), '2026-02-28T14:25:36.789Z');
});

test('monthly billing keeps February 29 in a leap year', () => {
  const start = new Date('2024-01-31T08:00:00.000Z');
  const end = addSubscriptionBillingPeriod(start, SubscriptionBillingCycle.MONTHLY);
  assert.equal(end.toISOString(), '2024-02-29T08:00:00.000Z');
});

test('yearly billing clamps leap-day starts to February 28 in a non-leap year', () => {
  const start = new Date('2024-02-29T10:15:00.000Z');
  const end = addSubscriptionBillingPeriod(start, SubscriptionBillingCycle.YEARLY);
  assert.equal(end.toISOString(), '2025-02-28T10:15:00.000Z');
});

test('yearly billing preserves the calendar day and time for ordinary dates', () => {
  const start = new Date('2025-08-31T23:59:59.000Z');
  const end = addSubscriptionBillingPeriod(start, SubscriptionBillingCycle.YEARLY);
  assert.equal(end.toISOString(), '2026-08-31T23:59:59.000Z');
});

test('subscription lifecycle synchronization expires only elapsed active subscriptions and pending orders for one organization', async () => {
  const now = new Date('2026-12-16T12:00:00.000Z');
  const calls: Array<{ model: string; args: any }> = [];
  const fakeDb = {
    subscription: {
      updateMany: async (args: any) => {
        calls.push({ model: 'subscription', args });
        return { count: 2 };
      },
    },
    subscriptionOrder: {
      updateMany: async (args: any) => {
        calls.push({ model: 'subscriptionOrder', args });
        return { count: 3 };
      },
    },
  } as any;

  const result = await synchronizeOrganizationSubscriptionLifecycle(fakeDb, 'org-test', now);

  assert.deepEqual(result, { expiredSubscriptions: 2, expiredOrders: 3 });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], {
    model: 'subscription',
    args: {
      where: {
        organizationId: 'org-test',
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
        endsAt: { lte: now },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    },
  });
  assert.deepEqual(calls[1], {
    model: 'subscriptionOrder',
    args: {
      where: {
        organizationId: 'org-test',
        status: SubscriptionOrderStatus.PENDING,
        expiresAt: { lte: now },
      },
      data: { status: SubscriptionOrderStatus.EXPIRED },
    },
  });
});

test('billing period helper rejects an invalid start date', () => {
  assert.throws(
    () => addSubscriptionBillingPeriod(new Date(Number.NaN), SubscriptionBillingCycle.MONTHLY),
    /Invalid subscription start date/,
  );
});

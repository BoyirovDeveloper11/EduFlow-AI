import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSubscriptionPrice, SUBSCRIPTION_PLANS } from '../src/lib/subscription-pricing.js';
import { SUBSCRIPTION_PLAN_LIMITS } from '../src/lib/subscription-limits.js';

const paidPlans = ['HOBBY', 'STARTER', 'PROFESSIONAL', 'BUSINESS'] as const;

test('paid plans use monthly cumulative student/group quotas with no concurrent student cap', () => {
  const expected = {
    HOBBY: { students: 100, groups: 10 },
    STARTER: { students: 500, groups: 50 },
    PROFESSIONAL: { students: 2_000, groups: 250 },
    BUSINESS: { students: 50_000, groups: 10_000 },
  } as const;
  for (const key of paidPlans) {
    assert.deepEqual(SUBSCRIPTION_PLANS[key].monthlyQuotas, expected[key]);
    assert.equal(SUBSCRIPTION_PLAN_LIMITS[key].students, null);
  }
});

test('Free keeps a 50 active-student cap and no paid creation allowance', () => {
  assert.equal(SUBSCRIPTION_PLAN_LIMITS.FREE.students, 50);
  assert.deepEqual(SUBSCRIPTION_PLANS.FREE.monthlyQuotas, { students: 0, groups: 0 });
});

test('branch, staff, course and active group capacities remain unchanged', () => {
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.HOBBY, { branches: 1, students: null, staff: 2, courses: 5, groups: 10, aiAgent: false });
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.STARTER, { branches: 1, students: null, staff: 5, courses: 20, groups: 50, aiAgent: false });
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.PROFESSIONAL, { branches: 5, students: null, staff: 20, courses: 100, groups: 250, aiAgent: true });
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.BUSINESS, { branches: 50, students: null, staff: 500, courses: 2_000, groups: 10_000, aiAgent: true });
});

test('monthly and annual subscriptions receive the same per-month quotas; annual only discounts price', () => {
  for (const key of paidPlans) {
    const monthly = calculateSubscriptionPrice(key, 'MONTHLY', false);
    const yearly = calculateSubscriptionPrice(key, 'YEARLY', false);
    assert.deepEqual(SUBSCRIPTION_PLANS[key].monthlyQuotas, expectedQuota(key));
    assert.equal(yearly.regularAmount, monthly.regularAmount * 12);
    assert.equal(yearly.discountPercent, 20);
    assert.equal(yearly.payableAmount, monthly.regularAmount * 12 * 0.8);
  }
});

function expectedQuota(plan: typeof paidPlans[number]) {
  return {
    HOBBY: { students: 100, groups: 10 },
    STARTER: { students: 500, groups: 50 },
    PROFESSIONAL: { students: 2_000, groups: 250 },
    BUSINESS: { students: 50_000, groups: 10_000 },
  }[plan];
}

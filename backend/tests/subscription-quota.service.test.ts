import test from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionBillingCycle, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { calculateSubscriptionPrice, SUBSCRIPTION_PLANS } from '../src/lib/subscription-pricing.js';
import { SUBSCRIPTION_PLAN_LIMITS } from '../src/lib/subscription-limits.js';
import {
  addAnchoredMonthlyPeriod,
  getDueMonthlyQuotaPeriods,
  getNextQuotaGrantAt,
  grantDueSubscriptionQuotas,
  consumeSubscriptionCreationQuota,
} from '../src/services/subscription-quota.service.js';

const iso = (date: Date) => date.toISOString();

test('Hobby, Starter, Professional and Business prices use the revised UZS amounts', () => {
  assert.equal(SUBSCRIPTION_PLANS.HOBBY.monthlyAmount, 79_200);
  assert.equal(SUBSCRIPTION_PLANS.STARTER.monthlyAmount, 239_200);
  assert.equal(SUBSCRIPTION_PLANS.PROFESSIONAL.monthlyAmount, 399_200);
  assert.equal(SUBSCRIPTION_PLANS.BUSINESS.monthlyAmount, 1_192_000);
  assert.equal(SUBSCRIPTION_PLANS.FREE.monthlyAmount, 0);
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.HOBBY, { branches: 1, students: null, staff: 2, courses: 5, groups: 10, aiAgent: false });
  assert.deepEqual(SUBSCRIPTION_PLAN_LIMITS.BUSINESS, { branches: 50, students: null, staff: 500, courses: 2_000, groups: 10_000, aiAgent: true });
});

test('all paid plans grant a full monthly allowance and have no separate active-student cap', () => {
  assert.deepEqual(SUBSCRIPTION_PLANS.HOBBY.monthlyQuotas, { students: 100, groups: 10 });
  assert.deepEqual(SUBSCRIPTION_PLANS.STARTER.monthlyQuotas, { students: 500, groups: 50 });
  assert.deepEqual(SUBSCRIPTION_PLANS.PROFESSIONAL.monthlyQuotas, { students: 2_000, groups: 250 });
  assert.deepEqual(SUBSCRIPTION_PLANS.BUSINESS.monthlyQuotas, { students: 50_000, groups: 10_000 });
  for (const key of ['HOBBY', 'STARTER', 'PROFESSIONAL', 'BUSINESS'] as const) {
    assert.equal(SUBSCRIPTION_PLAN_LIMITS[key].students, null, `${key} must use monthly student quota rather than a concurrent active cap`);
  }
  assert.equal(SUBSCRIPTION_PLAN_LIMITS.FREE.students, 50, 'Free keeps its 50-student capacity limit');
});

test('yearly price gives the same monthly quota as monthly billing, with 20 percent discount', () => {
  const monthly = calculateSubscriptionPrice('PROFESSIONAL', 'MONTHLY', false);
  const yearly = calculateSubscriptionPrice('PROFESSIONAL', 'YEARLY', false);
  assert.equal(yearly.regularAmount, monthly.regularAmount * 12);
  assert.equal(yearly.payableAmount, 3_832_320);
  assert.equal(yearly.monthlyEquivalent, 319_360);
  assert.equal(calculateSubscriptionPrice('HOBBY', 'YEARLY', false).payableAmount, 760_320);
  assert.equal(calculateSubscriptionPrice('STARTER', 'YEARLY', false).payableAmount, 2_296_320);
  assert.equal(calculateSubscriptionPrice('BUSINESS', 'YEARLY', false).payableAmount, 11_443_200);
  assert.equal(calculateSubscriptionPrice('STARTER', 'MONTHLY', false).payableAmount, 215_280, 'first monthly purchase receives the 10% discount');
  assert.equal(calculateSubscriptionPrice('STARTER', 'MONTHLY', true).payableAmount, 239_200, 'subsequent monthly purchases use the regular price');
  assert.deepEqual(SUBSCRIPTION_PLANS.HOBBY.monthlyQuotas, { students: 100, groups: 10 });
  assert.deepEqual(SUBSCRIPTION_PLANS.STARTER.monthlyQuotas, { students: 500, groups: 50 });
  assert.deepEqual(SUBSCRIPTION_PLANS.PROFESSIONAL.monthlyQuotas, { students: 2_000, groups: 250 });
  assert.deepEqual(SUBSCRIPTION_PLANS.BUSINESS.monthlyQuotas, { students: 50_000, groups: 10_000 });
});

test('monthly anniversaries preserve the original day and UTC time without date drift', () => {
  const anchor = new Date('2027-01-31T14:30:25.123Z');
  assert.equal(iso(addAnchoredMonthlyPeriod(anchor, 1)), '2027-02-28T14:30:25.123Z');
  assert.equal(iso(addAnchoredMonthlyPeriod(anchor, 2)), '2027-03-31T14:30:25.123Z');
  assert.equal(iso(addAnchoredMonthlyPeriod(anchor, 3)), '2027-04-30T14:30:25.123Z');
});

test('a prepaid annual subscription receives 12 equal monthly grants, never a thirteenth', () => {
  const anchor = new Date('2027-01-31T14:30:25.123Z');
  const endsAt = new Date('2028-01-31T14:30:25.123Z');
  const due = getDueMonthlyQuotaPeriods(anchor, 0, endsAt, endsAt);
  assert.equal(due.length, 12);
  assert.equal(iso(due[0]), iso(anchor));
  assert.equal(iso(due[11]), '2027-12-31T14:30:25.123Z');
  assert.equal(due.some((period) => period.getTime() >= endsAt.getTime()), false);
});

test('late backend processing grants every elapsed month and reports the next anchored grant', () => {
  const anchor = new Date('2027-01-31T14:30:25.123Z');
  const endsAt = new Date('2028-01-31T14:30:25.123Z');
  const now = new Date('2027-04-01T00:00:00.000Z');
  const due = getDueMonthlyQuotaPeriods(anchor, 1, endsAt, now);
  assert.deepEqual(due.map(iso), [
    '2027-02-28T14:30:25.123Z',
    '2027-03-31T14:30:25.123Z',
  ]);
  assert.equal(iso(getNextQuotaGrantAt({ startsAt: anchor, endsAt, quotaAnchorAt: anchor, quotaPeriodsGranted: 3 })!), '2027-04-30T14:30:25.123Z');
});

function createQuotaFixture(plan: SubscriptionPlan = SubscriptionPlan.PROFESSIONAL) {
  const startsAt = new Date('2027-01-31T14:30:25.123Z');
  const subscription: Record<string, any> = {
    id: 'sub-1',
    organizationId: 'org-1',
    plan,
    billingCycle: SubscriptionBillingCycle.YEARLY,
    status: SubscriptionStatus.ACTIVE,
    startsAt,
    endsAt: new Date('2028-01-31T14:30:25.123Z'),
    quotaAnchorAt: null,
    quotaPeriodsGranted: 0,
    studentQuotaBalance: 0,
    groupQuotaBalance: 0,
  };
  const grants: any[] = [];
  const tx = {
    $queryRaw: async () => [{ locked: 1 }],
    subscription: {
      findUnique: async () => ({ ...subscription }),
      update: async ({ data }: any) => {
        for (const [key, value] of Object.entries(data)) {
          if (value && typeof value === 'object' && 'decrement' in value) {
            (subscription as any)[key] = Number((subscription as any)[key]) - Number((value as any).decrement);
          } else {
            (subscription as any)[key] = value;
          }
        }
        return { ...subscription };
      },
    },
    subscriptionQuotaGrant: {
      create: async ({ data }: any) => {
        if (grants.some((row) => row.periodStartsAt.getTime() === data.periodStartsAt.getTime())) {
          throw new Error('DUPLICATE_QUOTA_PERIOD');
        }
        const row = { id: `grant-${grants.length + 1}`, ...data };
        grants.push(row);
        return row;
      },
    },
  };
  return { tx: tx as any, subscription, grants };
}

test('unused monthly balances accumulate and a repeated lifecycle check does not duplicate a grant', async () => {
  const fixture = createQuotaFixture();
  const firstMonth = new Date('2027-01-31T14:30:25.123Z');
  await grantDueSubscriptionQuotas(fixture.tx, 'org-1', firstMonth);
  await grantDueSubscriptionQuotas(fixture.tx, 'org-1', firstMonth);
  assert.equal(fixture.grants.length, 1);
  assert.equal(fixture.subscription.studentQuotaBalance, 2_000);
  assert.equal(fixture.subscription.groupQuotaBalance, 250);

  await consumeSubscriptionCreationQuota(fixture.tx, 'org-1', 'students', firstMonth);
  assert.equal(fixture.subscription.studentQuotaBalance, 1_999);

  const secondMonth = new Date('2027-02-28T14:30:25.123Z');
  await grantDueSubscriptionQuotas(fixture.tx, 'org-1', secondMonth);
  await grantDueSubscriptionQuotas(fixture.tx, 'org-1', secondMonth);
  assert.equal(fixture.grants.length, 2);
  assert.equal(fixture.subscription.studentQuotaBalance, 3_999);
  assert.equal(fixture.subscription.groupQuotaBalance, 500);
});


test('all four paid plans grant their full monthly allowance on each of 12 annual periods, with no thirteenth grant', async () => {
  const plans = [
    SubscriptionPlan.HOBBY,
    SubscriptionPlan.STARTER,
    SubscriptionPlan.PROFESSIONAL,
    SubscriptionPlan.BUSINESS,
  ] as const;
  const startsAt = new Date('2027-01-31T14:30:25.123Z');
  const endsAt = new Date('2028-01-31T14:30:25.123Z');

  for (const plan of plans) {
    const fixture = createQuotaFixture(plan);
    const monthly = SUBSCRIPTION_PLANS[plan].monthlyQuotas;
    await grantDueSubscriptionQuotas(fixture.tx, 'org-1', startsAt);
    await grantDueSubscriptionQuotas(fixture.tx, 'org-1', endsAt);
    await grantDueSubscriptionQuotas(fixture.tx, 'org-1', endsAt);
    assert.equal(fixture.grants.length, 12, `${plan} must receive exactly 12 monthly grants`);
    assert.equal(fixture.subscription.studentQuotaBalance, monthly.students * 12, `${plan} student grants`);
    assert.equal(fixture.subscription.groupQuotaBalance, monthly.groups * 12, `${plan} group grants`);
    assert.equal(fixture.subscription.quotaPeriodsGranted, 12, `${plan} grant period count`);
  }
});

test('new student creation is rejected after the carried monthly allowance is exhausted', async () => {
  const fixture = createQuotaFixture();
  fixture.subscription.quotaAnchorAt = fixture.subscription.startsAt;
  fixture.subscription.quotaPeriodsGranted = 1;
  fixture.subscription.studentQuotaBalance = 0;
  fixture.subscription.groupQuotaBalance = 0;
  await assert.rejects(
    consumeSubscriptionCreationQuota(fixture.tx, 'org-1', 'students', new Date('2027-02-10T00:00:00.000Z')),
    (error: any) => error?.code === 'SUBSCRIPTION_MONTHLY_QUOTA_EXHAUSTED',
  );
});

import { Prisma, SubscriptionStatus } from '@prisma/client';
import { HttpError } from '../lib/http-error.js';
import { SUBSCRIPTION_PLANS } from '../lib/subscription-pricing.js';

export type QuotaResource = 'students' | 'groups';
async function lockOrganizationQuotaCycle(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$queryRaw<Array<{ locked: number }>>`
    WITH advisory_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(73104, hashtext(${organizationId}))
    )
    SELECT 1::int AS locked FROM advisory_lock
  `;
}

/** Returns the anchored monthly anniversary, clamping short months without drifting the original day. */
export function addAnchoredMonthlyPeriod(anchor: Date, monthOffset: number): Date {
  if (Number.isNaN(anchor.getTime()) || !Number.isInteger(monthOffset) || monthOffset < 0) {
    throw new TypeError('Invalid quota period anchor or offset');
  }
  const firstOfTargetMonth = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + monthOffset, 1));
  const lastDay = new Date(Date.UTC(firstOfTargetMonth.getUTCFullYear(), firstOfTargetMonth.getUTCMonth() + 1, 0)).getUTCDate();
  const targetDay = Math.min(anchor.getUTCDate(), lastDay);
  const result = new Date(anchor);
  result.setUTCFullYear(firstOfTargetMonth.getUTCFullYear(), firstOfTargetMonth.getUTCMonth(), targetDay);
  return result;
}

/** Calculates all due monthly grants after the number of periods already granted. */
export function getDueMonthlyQuotaPeriods(
  anchor: Date,
  periodsGranted: number,
  endsAt: Date,
  now: Date,
): Date[] {
  if (!Number.isInteger(periodsGranted) || periodsGranted < 0) throw new TypeError('Invalid quota period count');
  const due: Date[] = [];
  let periodNumber = periodsGranted + 1;
  // Subscriptions are at most yearly today; the bound protects against corrupted counters.
  while (periodNumber <= 240) {
    const periodStart = addAnchoredMonthlyPeriod(anchor, periodNumber - 1);
    if (periodStart >= endsAt || periodStart > now) break;
    due.push(periodStart);
    periodNumber += 1;
  }
  return due;
}

export function getNextQuotaGrantAt(subscription: {
  startsAt: Date;
  endsAt: Date;
  quotaAnchorAt: Date | null;
  quotaPeriodsGranted: number;
}): Date | null {
  const anchor = subscription.quotaAnchorAt ?? subscription.startsAt;
  const next = addAnchoredMonthlyPeriod(anchor, Math.max(0, subscription.quotaPeriodsGranted));
  return next < subscription.endsAt ? next : null;
}

/**
 * Grants the initial period and every elapsed monthly anniversary exactly once.
 * Unused student/group credits accumulate for the full subscription and are not
 * erased on monthly boundaries. Call inside a Prisma transaction.
 */
export async function grantDueSubscriptionQuotas(
  tx: Prisma.TransactionClient,
  organizationId: string,
  now = new Date(),
) {
  await lockOrganizationQuotaCycle(tx, organizationId);
  const subscription = await tx.subscription.findUnique({ where: { organizationId } });
  if (!subscription || (subscription.status !== SubscriptionStatus.ACTIVE && subscription.status !== SubscriptionStatus.GRACE_PERIOD)) return null;

  const anchor = subscription.quotaAnchorAt ?? subscription.startsAt;
  let periodsGranted = Math.max(0, subscription.quotaPeriodsGranted);
  const monthly = SUBSCRIPTION_PLANS[subscription.plan].monthlyQuotas;
  const due: Date[] = [];

  if (periodsGranted === 0 && anchor <= now && anchor < subscription.endsAt) {
    due.push(anchor);
    periodsGranted = 1;
  }

  const laterPeriods = getDueMonthlyQuotaPeriods(anchor, periodsGranted, subscription.endsAt, now);
  for (const periodStart of laterPeriods) {
    due.push(periodStart);
    periodsGranted += 1;
  }

  if (due.length === 0 && subscription.quotaAnchorAt) return subscription;

  let grantStudentBalance = subscription.studentQuotaBalance;
  let grantGroupBalance = subscription.groupQuotaBalance;
  let periodIndex = subscription.quotaPeriodsGranted;
  for (const periodStart of due) {
    periodIndex += 1;
    grantStudentBalance += monthly.students;
    grantGroupBalance += monthly.groups;
    await tx.subscriptionQuotaGrant.create({
      data: {
        subscriptionId: subscription.id,
        periodStartsAt: periodStart,
        studentsGranted: monthly.students,
        groupsGranted: monthly.groups,
        studentBalanceAfter: grantStudentBalance,
        groupBalanceAfter: grantGroupBalance,
      },
    });
  }

  return tx.subscription.update({
    where: { id: subscription.id },
    data: {
      quotaAnchorAt: anchor,
      quotaPeriodsGranted: periodIndex,
      studentQuotaBalance: grantStudentBalance,
      groupQuotaBalance: grantGroupBalance,
    },
  });
}

/** Consume one newly-created student/group credit. Existing record edits/reactivations do not call this. */
export async function consumeSubscriptionCreationQuota(
  tx: Prisma.TransactionClient,
  organizationId: string,
  resource: QuotaResource,
  now = new Date(),
) {
  await grantDueSubscriptionQuotas(tx, organizationId, now);
  const subscription = await tx.subscription.findUnique({ where: { organizationId } });
  if (
    !subscription ||
    (subscription.status !== SubscriptionStatus.ACTIVE && subscription.status !== SubscriptionStatus.GRACE_PERIOD) ||
    subscription.endsAt <= now
  ) {
    // No-subscription Free access remains capacity-based, with no paid monthly credits.
    return;
  }

  const balance = resource === 'students' ? subscription.studentQuotaBalance : subscription.groupQuotaBalance;
  if (balance <= 0) {
    const resourceLabel = resource === 'students' ? 'yangi o‘quvchi' : 'yangi guruh';
    throw new HttpError(
      403,
      `${resourceLabel} yaratish uchun oylik kvota tugadi. Keyingi oylik kvota ${getNextQuotaGrantAt(subscription)?.toLocaleString('uz-UZ') ?? 'obuna yangilanganda'} beriladi. Yig‘ilgan kvotalar saqlanadi.`,
      'SUBSCRIPTION_MONTHLY_QUOTA_EXHAUSTED',
    );
  }

  await tx.subscription.update({
    where: { id: subscription.id },
    data: resource === 'students'
      ? { studentQuotaBalance: { decrement: 1 } }
      : { groupQuotaBalance: { decrement: 1 } },
  });
}


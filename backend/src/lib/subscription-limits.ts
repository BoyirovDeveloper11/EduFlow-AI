import {
  OrgRole,
  Prisma,
  StudentStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@prisma/client';
import { HttpError } from './http-error.js';
import { prisma } from './prisma.js';

/**
 * Concurrent active resource limits for EduFlow AI plans.
 * Keep all plan caps in this one place so they can be adjusted without
 * changing route logic. Counts include active, non-archived records only.
 */
export const SUBSCRIPTION_PLAN_LIMITS = {
  FREE: {
    branches: 1,
    students: 50,
    staff: 2,
    courses: 5,
    groups: 5,
    aiAgent: false,
  },
  HOBBY: {
    branches: 1,
    students: null,
    staff: 2,
    courses: 5,
    groups: 10,
    aiAgent: false,
  },
  STARTER: {
    branches: 1,
    students: null,
    staff: 5,
    courses: 20,
    groups: 50,
    aiAgent: false,
  },
  PROFESSIONAL: {
    branches: 5,
    students: null,
    staff: 20,
    courses: 100,
    groups: 250,
    aiAgent: true,
  },
  BUSINESS: {
    branches: 50,
    students: null,
    staff: 500,
    courses: 2_000,
    groups: 10_000,
    aiAgent: true,
  },
} as const;

export type SubscriptionResource = 'branches' | 'students' | 'staff' | 'courses' | 'groups';
export type SubscriptionFeature = 'aiAgent';
type PlanDatabase = typeof prisma | Prisma.TransactionClient;

const RESOURCE_LABELS: Record<SubscriptionResource, string> = {
  branches: 'faol filiallar',
  students: 'faol va pauzadagi o‘quvchilar',
  staff: 'faol xodimlar',
  courses: 'faol kurslar',
  groups: 'faol guruhlar',
};

export function resolveEffectiveSubscriptionPlan(
  subscription: { plan: SubscriptionPlan; status: SubscriptionStatus; endsAt: Date } | null,
  now = new Date(),
): SubscriptionPlan {
  if (
    subscription &&
    (subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) &&
    subscription.endsAt > now
  ) {
    return subscription.plan;
  }

  // Organizations without an active paid subscription use the distinct Free limits.
  return SubscriptionPlan.FREE;
}

export async function getEffectiveSubscriptionPlan(
  organizationId: string,
  db: PlanDatabase = prisma,
): Promise<SubscriptionPlan> {
  const subscription = await db.subscription.findUnique({
    where: { organizationId },
    select: { plan: true, status: true, endsAt: true },
  });
  return resolveEffectiveSubscriptionPlan(subscription, new Date());
}

async function countResource(
  db: PlanDatabase,
  organizationId: string,
  resource: SubscriptionResource,
): Promise<number> {
  switch (resource) {
    case 'branches':
      return db.branch.count({ where: { organizationId, isActive: true } });
    case 'students':
      return db.student.count({
        where: {
          organizationId,
          archivedAt: null,
          status: { in: [StudentStatus.ACTIVE, StudentStatus.PAUSED] },
        },
      });
    case 'staff':
      return db.membership.count({
        where: {
          organizationId,
          isActive: true,
          role: { in: [OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER, OrgRole.ACCOUNTANT, OrgRole.BILLING_MANAGER] },
          user: { isActive: true },
        },
      });
    case 'courses':
      return db.course.count({ where: { organizationId, isActive: true } });
    case 'groups':
      return db.studyGroup.count({ where: { organizationId, isActive: true, archivedAt: null } });
  }
}

/**
 * Serializes active-capacity checks and resource creation for one organization. Call only inside
 * the transaction that creates the resource to avoid concurrent overbooking.
 */
async function lockOrganizationQuota(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$queryRaw<Array<{ locked: number }>>`
    WITH advisory_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(73105, hashtext(${organizationId}))
    )
    SELECT 1::int AS locked FROM advisory_lock
  `;
}

export async function assertSubscriptionResourceAvailable(
  tx: Prisma.TransactionClient,
  organizationId: string,
  resource: SubscriptionResource,
) {
  await lockOrganizationQuota(tx, organizationId);
  const plan = await getEffectiveSubscriptionPlan(organizationId, tx);
  const limit = SUBSCRIPTION_PLAN_LIMITS[plan][resource];
  // Paid plans meter new student creation through monthly rollover quotas, not a concurrent active-student cap.
  // Free still has a 50-student capacity limit.
  if (limit === null) return;
  const used = await countResource(tx, organizationId, resource);

  if (used >= limit) {
    throw new HttpError(
      403,
      `${RESOURCE_LABELS[resource]} limiti tugadi (${used}/${limit}). Davom etish uchun obunani yuqoriroq tarifga o‘zgartiring.`,
      'SUBSCRIPTION_LIMIT_REACHED',
    );
  }
}

export async function hasSubscriptionFeature(
  organizationId: string,
  feature: SubscriptionFeature,
  db: PlanDatabase = prisma,
): Promise<boolean> {
  const plan = await getEffectiveSubscriptionPlan(organizationId, db);
  return SUBSCRIPTION_PLAN_LIMITS[plan][feature];
}

export async function getSubscriptionUsage(organizationId: string) {
  const plan = await getEffectiveSubscriptionPlan(organizationId);
  const [branches, students, staff, courses, groups] = await Promise.all([
    countResource(prisma, organizationId, 'branches'),
    countResource(prisma, organizationId, 'students'),
    countResource(prisma, organizationId, 'staff'),
    countResource(prisma, organizationId, 'courses'),
    countResource(prisma, organizationId, 'groups'),
  ]);

  return {
    plan,
    limits: SUBSCRIPTION_PLAN_LIMITS[plan],
    usage: { branches, students, staff, courses, groups },
  };
}

import {
  Prisma,
  SubscriptionBillingCycle,
  SubscriptionOrderStatus,
  SubscriptionPaymentProvider,
  SubscriptionStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { grantDueSubscriptionQuotas } from './subscription-quota.service.js';

export async function lockOrganizationSubscription(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$queryRaw<Array<{ locked: number }>>`
    WITH advisory_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(73104, hashtext(${organizationId}))
    )
    SELECT 1::int AS locked FROM advisory_lock
  `;
}

export function addSubscriptionBillingPeriod(start: Date, cycle: SubscriptionBillingCycle) {
  if (Number.isNaN(start.getTime())) throw new TypeError('Invalid subscription start date');

  // Clamp the day for both monthly and yearly periods. Native setUTCFullYear()
  // alone rolls 29 February into 1 March in a non-leap year, which would give
  // a yearly subscription an unintended extra day.
  const targetYear = start.getUTCFullYear() + (cycle === SubscriptionBillingCycle.YEARLY ? 1 : 0);
  const targetMonth = start.getUTCMonth() + (cycle === SubscriptionBillingCycle.MONTHLY ? 1 : 0);
  const normalizedMonth = new Date(Date.UTC(targetYear, targetMonth, 1));
  const lastDayOfTargetMonth = new Date(Date.UTC(
    normalizedMonth.getUTCFullYear(),
    normalizedMonth.getUTCMonth() + 1,
    0,
  )).getUTCDate();
  const targetDay = Math.min(start.getUTCDate(), lastDayOfTargetMonth);

  const result = new Date(start);
  result.setUTCFullYear(normalizedMonth.getUTCFullYear(), normalizedMonth.getUTCMonth(), targetDay);
  return result;
}

export async function synchronizeOrganizationSubscriptionLifecycle(
  db: typeof prisma | Prisma.TransactionClient,
  organizationId: string,
  now = new Date(),
) {
  const expiredSubscriptions = await db.subscription.updateMany({
    where: {
      organizationId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
      endsAt: { lte: now },
    },
    data: { status: SubscriptionStatus.EXPIRED },
  });

  const expiredOrders = await db.subscriptionOrder.updateMany({
    where: {
      organizationId,
      status: SubscriptionOrderStatus.PENDING,
      expiresAt: { lte: now },
    },
    data: { status: SubscriptionOrderStatus.EXPIRED },
  });

  return {
    expiredSubscriptions: expiredSubscriptions.count,
    expiredOrders: expiredOrders.count,
  };
}

export async function finalizeProviderSubscriptionOrder(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    provider: typeof SubscriptionPaymentProvider.CLICK | typeof SubscriptionPaymentProvider.PAYME;
    providerTransactionId: string;
    providerPerformedAt?: bigint;
  },
) {
  const now = new Date();
  const order = await tx.subscriptionOrder.findUnique({ where: { id: input.orderId } });
  if (!order) throw new Error('SUBSCRIPTION_ORDER_NOT_FOUND');
  if (order.provider !== input.provider) throw new Error('SUBSCRIPTION_PROVIDER_MISMATCH');

  if (order.status === SubscriptionOrderStatus.PAID) {
    if (order.providerTransactionId === input.providerTransactionId) {
      const current = await tx.subscription.findUnique({ where: { organizationId: order.organizationId } });
      return { order, subscription: current, alreadyPaid: true };
    }
    throw new Error('SUBSCRIPTION_ORDER_ALREADY_PAID');
  }
  if (order.status !== SubscriptionOrderStatus.PENDING) throw new Error('SUBSCRIPTION_ORDER_NOT_PAYABLE');
  if (order.expiresAt <= now) throw new Error('SUBSCRIPTION_ORDER_EXPIRED');
  if (order.providerTransactionId && order.providerTransactionId !== input.providerTransactionId) {
    throw new Error('SUBSCRIPTION_PROVIDER_TRANSACTION_MISMATCH');
  }

  // Accrue every earned monthly quota before an elapsed subscription is marked expired.
  await grantDueSubscriptionQuotas(tx, order.organizationId, now);

  await tx.subscription.updateMany({
    where: {
      organizationId: order.organizationId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
      endsAt: { lte: now },
    },
    data: { status: SubscriptionStatus.EXPIRED },
  });

  const existingSubscription = await tx.subscription.findUnique({ where: { organizationId: order.organizationId } });
  if (
    existingSubscription &&
    (existingSubscription.status === SubscriptionStatus.ACTIVE || existingSubscription.status === SubscriptionStatus.GRACE_PERIOD) &&
    existingSubscription.endsAt > now
  ) {
    throw new Error('SUBSCRIPTION_ALREADY_ACTIVE');
  }

  const claim = await tx.subscriptionOrder.updateMany({
    where: { id: order.id, status: SubscriptionOrderStatus.PENDING },
    data: {
      status: SubscriptionOrderStatus.PAID,
      providerTransactionId: input.providerTransactionId,
      paidAt: now,
      ...(input.providerPerformedAt ? { providerPerformedAt: input.providerPerformedAt } : {}),
    },
  });
  if (claim.count !== 1) throw new Error('SUBSCRIPTION_ORDER_STATUS_CHANGED');

  const endsAt = addSubscriptionBillingPeriod(now, order.billingCycle);
  const subscription = await tx.subscription.upsert({
    where: { organizationId: order.organizationId },
    create: {
      organizationId: order.organizationId,
      plan: order.plan,
      billingCycle: order.billingCycle,
      status: SubscriptionStatus.ACTIVE,
      startsAt: now,
      endsAt,
      autoRenew: false,
      quotaAnchorAt: now,
      quotaPeriodsGranted: 0,
    },
    update: {
      plan: order.plan,
      billingCycle: order.billingCycle,
      status: SubscriptionStatus.ACTIVE,
      startsAt: now,
      endsAt,
      autoRenew: false,
      cancelledAt: null,
      quotaAnchorAt: now,
      quotaPeriodsGranted: 0,
    },
  });
  const subscriptionWithQuotas = await grantDueSubscriptionQuotas(tx, order.organizationId, now) ?? subscription;

  await tx.subscriptionOrder.update({ where: { id: order.id }, data: { subscriptionId: subscription.id } });
  await tx.auditLog.create({
    data: {
      organizationId: order.organizationId,
      userId: order.createdById,
      action: `SUBSCRIPTION_PAYMENT_CONFIRMED_${input.provider}`,
      entityType: 'SubscriptionOrder',
      entityId: order.id,
      metadata: {
        plan: order.plan,
        cycle: order.billingCycle,
        amount: Number(order.payableAmount),
        provider: input.provider,
        providerTransactionId: input.providerTransactionId,
      },
    },
  });

  const updatedOrder = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: order.id } });
  return { order: updatedOrder, subscription: subscriptionWithQuotas, alreadyPaid: false };
}



/**
 * Global lifecycle sweep used by the backend worker. A PostgreSQL advisory
 * lock prevents two server instances from processing the same sweep at once.
 * This only changes expired subscription/order statuses; it never deletes data
 * or performs a payment.
 */
export async function synchronizeAllSubscriptionLifecycles(
  db: typeof prisma = prisma,
  now = new Date(),
) {
  return db.$transaction(async (tx) => {
    const lockRows = await tx.$queryRaw<Array<{ acquired: boolean }>>`
      SELECT pg_try_advisory_xact_lock(73106, 2807) AS acquired
    `;
    if (!lockRows[0]?.acquired) {
      return { skipped: true, expiredSubscriptions: 0, expiredOrders: 0 };
    }

    const subscriptionsForQuotaAccrual = await tx.subscription.findMany({
      where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] } },
      select: { organizationId: true },
    });
    for (const item of subscriptionsForQuotaAccrual) {
      await grantDueSubscriptionQuotas(tx, item.organizationId, now);
    }

    const expiredSubscriptions = await tx.subscription.updateMany({
      where: {
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
        endsAt: { lte: now },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    });

    const expiredOrders = await tx.subscriptionOrder.updateMany({
      where: {
        status: SubscriptionOrderStatus.PENDING,
        expiresAt: { lte: now },
      },
      data: { status: SubscriptionOrderStatus.EXPIRED },
    });

    return {
      skipped: false,
      expiredSubscriptions: expiredSubscriptions.count,
      expiredOrders: expiredOrders.count,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 30_000 });
}

/** Starts a lightweight, idempotent subscription lifecycle worker. */
export function startSubscriptionLifecycleService() {
  let stopped = false;
  let running = false;

  const run = async () => {
    if (stopped || running) return;
    running = true;
    try {
      const result = await synchronizeAllSubscriptionLifecycles();
      if (!result.skipped && (result.expiredSubscriptions > 0 || result.expiredOrders > 0)) {
        console.info(
          `[Subscription Lifecycle] expired subscriptions=${result.expiredSubscriptions}, orders=${result.expiredOrders}`,
        );
      }
    } catch (error) {
      console.error('[Subscription Lifecycle]', error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => { void run(); }, 60_000);
  timer.unref();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

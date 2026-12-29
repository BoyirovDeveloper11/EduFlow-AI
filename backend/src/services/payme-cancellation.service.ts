import { Prisma, SubscriptionOrderStatus, SubscriptionPaymentProvider, SubscriptionStatus } from '@prisma/client';
import { assessPaymeCancellation } from '../lib/subscription-gateway-security.js';

export type PaymeCancellationResult =
  | { kind: 'missing' }
  | { kind: 'not-cancellable' }
  | { kind: 'cancelled'; transaction: string; cancelTime: number; state: -1 | -2 };

/**
 * Cancels a Payme payment while the caller holds the organization subscription
 * lock. Re-reading and conditionally updating inside the same transaction
 * keeps this operation atomic with PerformTransaction.
 */
export async function cancelPaymeSubscriptionOrder(
  tx: Prisma.TransactionClient,
  input: { orderId: string; transactionId: string; reason: number },
): Promise<PaymeCancellationResult> {
  const fresh = await tx.subscriptionOrder.findUnique({ where: { id: input.orderId } });
  if (
    !fresh ||
    fresh.provider !== SubscriptionPaymentProvider.PAYME ||
    fresh.providerTransactionId !== input.transactionId
  ) {
    return { kind: 'missing' };
  }

  const policy = assessPaymeCancellation(fresh.status, fresh.providerPerformedAt);
  if (policy.kind === 'already-cancelled') {
    return {
      kind: 'cancelled',
      transaction: fresh.orderNumber,
      cancelTime: Number(fresh.providerCancelledAt ?? 0n),
      state: policy.state,
    };
  }
  if (policy.kind === 'not-cancellable') return { kind: 'not-cancellable' };

  const cancelledAt = BigInt(Date.now());
  const updated = await tx.subscriptionOrder.updateMany({
    where: {
      id: fresh.id,
      status: fresh.status,
      provider: SubscriptionPaymentProvider.PAYME,
      providerTransactionId: input.transactionId,
    },
    data: {
      status: SubscriptionOrderStatus.CANCELLED,
      providerCancelledAt: cancelledAt,
      providerCancelReason: input.reason,
    },
  });
  if (updated.count !== 1) return { kind: 'not-cancellable' };

  if (policy.wasPerformed && fresh.subscriptionId) {
    await tx.subscription.updateMany({
      where: {
        id: fresh.subscriptionId,
        organizationId: fresh.organizationId,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
      },
      data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date(Number(cancelledAt)) },
    });
  }

  await tx.auditLog.create({
    data: {
      organizationId: fresh.organizationId,
      userId: fresh.createdById,
      action: 'SUBSCRIPTION_PAYMENT_CANCELLED_PAYME',
      entityType: 'SubscriptionOrder',
      entityId: fresh.id,
      metadata: {
        provider: 'PAYME',
        providerTransactionId: input.transactionId,
        reason: input.reason,
        wasPerformed: policy.wasPerformed,
      },
    },
  });

  return {
    kind: 'cancelled',
    transaction: fresh.orderNumber,
    cancelTime: Number(cancelledAt),
    state: policy.state,
  };
}

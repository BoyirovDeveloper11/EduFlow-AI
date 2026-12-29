import { Prisma, SubscriptionOrderStatus, SubscriptionPaymentProvider } from '@prisma/client';
import { finalizeProviderSubscriptionOrder } from '../../src/services/subscription-billing.service.js';

export type MockProvider =
  | typeof SubscriptionPaymentProvider.CLICK
  | typeof SubscriptionPaymentProvider.PAYME;

export type MockOutcome = 'SUCCESS' | 'DECLINED' | 'CANCELLED';

export interface MockPaymentInput {
  orderId: string;
  provider: MockProvider;
  providerTransactionId: string;
  amount: string | number;
  outcome: MockOutcome;
}

/**
 * Test-only provider simulator. It deliberately lives under tests/ and is not
 * imported by the application runtime. It exercises the same billing finalizer
 * used by the verified Click/Payme callback handlers without contacting a
 * payment network or moving money.
 */
export async function simulateMockProviderPayment(tx: any, input: MockPaymentInput) {
  if (!input.providerTransactionId || input.providerTransactionId.length > 120) {
    throw new Error('MOCK_PROVIDER_TRANSACTION_ID_INVALID');
  }

  const order = await tx.subscriptionOrder.findUnique({ where: { id: input.orderId } });
  if (!order) throw new Error('SUBSCRIPTION_ORDER_NOT_FOUND');
  if (order.provider !== input.provider) throw new Error('SUBSCRIPTION_PROVIDER_MISMATCH');

  let amount: Prisma.Decimal;
  try {
    amount = new Prisma.Decimal(String(input.amount));
  } catch {
    throw new Error('MOCK_PROVIDER_AMOUNT_INVALID');
  }
  if (!amount.isFinite() || amount.isNegative() || !amount.equals(order.payableAmount)) {
    throw new Error('MOCK_PROVIDER_AMOUNT_MISMATCH');
  }

  if (input.outcome === 'SUCCESS') {
    return finalizeProviderSubscriptionOrder(tx, {
      orderId: input.orderId,
      provider: input.provider,
      providerTransactionId: input.providerTransactionId,
    });
  }

  if (order.status === SubscriptionOrderStatus.PAID) {
    throw new Error('SUBSCRIPTION_ORDER_ALREADY_PAID');
  }
  if (order.status !== SubscriptionOrderStatus.PENDING) {
    throw new Error('SUBSCRIPTION_ORDER_NOT_PAYABLE');
  }
  if (order.expiresAt <= new Date()) throw new Error('SUBSCRIPTION_ORDER_EXPIRED');

  const nextStatus = input.outcome === 'DECLINED'
    ? SubscriptionOrderStatus.FAILED
    : SubscriptionOrderStatus.CANCELLED;
  const changed = await tx.subscriptionOrder.updateMany({
    where: { id: order.id, status: SubscriptionOrderStatus.PENDING },
    data: {
      status: nextStatus,
      providerTransactionId: input.providerTransactionId,
    },
  });
  if (changed.count !== 1) throw new Error('SUBSCRIPTION_ORDER_STATUS_CHANGED');

  await tx.auditLog.create({
    data: {
      organizationId: order.organizationId,
      userId: order.createdById,
      action: input.outcome === 'DECLINED' ? 'SUBSCRIPTION_PAYMENT_MOCK_DECLINED' : 'SUBSCRIPTION_PAYMENT_MOCK_CANCELLED',
      entityType: 'SubscriptionOrder',
      entityId: order.id,
      metadata: {
        provider: input.provider,
        providerTransactionId: input.providerTransactionId,
        mock: true,
      },
    },
  });

  return {
    order: await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: order.id } }),
    subscription: null,
    alreadyPaid: false,
  };
}

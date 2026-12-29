import { createHash, timingSafeEqual } from 'node:crypto';
import { Prisma, SubscriptionOrderStatus } from '@prisma/client';

export type ClickAction = '0' | '1';
export type PaymeParams = Record<string, unknown>;

export function safeStringEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createClickSignature(
  body: Record<string, unknown>,
  action: ClickAction,
  secretKey: string,
) {
  const clickTransId = String(body.click_trans_id ?? '');
  const serviceId = String(body.service_id ?? '');
  const merchantTransId = String(body.merchant_trans_id ?? '');
  const amount = String(body.amount ?? '');
  const signTime = String(body.sign_time ?? '');
  const prepareId = action === '1' ? String(body.merchant_prepare_id ?? '') : '';
  const raw = action === '0'
    ? `${clickTransId}${serviceId}${secretKey}${merchantTransId}${amount}${action}${signTime}`
    : `${clickTransId}${serviceId}${secretKey}${merchantTransId}${prepareId}${amount}${action}${signTime}`;
  return createHash('md5').update(raw).digest('hex');
}

export function clickAmountMatches(expected: Prisma.Decimal, received: string) {
  // Click sends UZS. Compare exact decimal values without Number rounding.
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(received)) return false;
  try {
    const amount = new Prisma.Decimal(received);
    return amount.isFinite() && amount.gt(0) && amount.equals(expected);
  } catch {
    return false;
  }
}

export function isPaymeAuthorizationValid(header: string, login: string, key: string) {
  if (!key || !header.startsWith('Basic ')) return false;
  const received = header.slice(6).trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(received)) return false;
  const expected = Buffer.from(`${login}:${key}`).toString('base64');
  return safeStringEqual(received, expected);
}

export function isValidPaymeRequestId(value: unknown) {
  return value === null ||
    (typeof value === 'string' && value.length > 0 && value.length <= 128) ||
    (typeof value === 'number' && Number.isSafeInteger(value));
}

export function getPaymeParams(value: unknown): PaymeParams | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as PaymeParams;
}

export function getPaymeOrderNumber(params: PaymeParams) {
  const account = getPaymeParams(params.account);
  return typeof account?.order_id === 'string' && account.order_id.length > 0 && account.order_id.length <= 128
    ? account.order_id
    : null;
}

export function getPaymeTransactionId(params: PaymeParams) {
  return typeof params.id === 'string' && params.id.length === 24 ? params.id : null;
}

export function paymeAmountMatches(order: { payableAmount: Prisma.Decimal }, amount: unknown) {
  // Payme sends tiyin. Require a safe integer and exact decimal equality.
  return typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0 && order.payableAmount.mul(100).equals(amount);
}

export function getPaymeOrderState(order: {
  status: SubscriptionOrderStatus;
  providerPerformedAt: bigint | null;
}) {
  if (order.status === SubscriptionOrderStatus.PAID) return 2;
  if (order.status === SubscriptionOrderStatus.CANCELLED || order.status === SubscriptionOrderStatus.EXPIRED || order.status === SubscriptionOrderStatus.FAILED) {
    return order.providerPerformedAt ? -2 : -1;
  }
  return 1;
}

export function classifyPaymeTransactionReuse(existingOrderId: string | null | undefined, requestedOrderId: string) {
  if (!existingOrderId) return 'new' as const;
  return existingOrderId === requestedOrderId ? 'same-order' as const : 'different-order' as const;
}

export function assessPaymeCancellation(
  status: SubscriptionOrderStatus,
  providerPerformedAt: bigint | null,
) {
  const wasPerformed = status === SubscriptionOrderStatus.PAID || Boolean(providerPerformedAt);
  const state = wasPerformed ? -2 as const : -1 as const;

  if (status === SubscriptionOrderStatus.CANCELLED) {
    return { kind: 'already-cancelled' as const, wasPerformed, state };
  }
  if (
    status !== SubscriptionOrderStatus.PENDING &&
    status !== SubscriptionOrderStatus.PAID &&
    status !== SubscriptionOrderStatus.EXPIRED
  ) {
    return { kind: 'not-cancellable' as const, wasPerformed, state };
  }
  return { kind: 'cancellable' as const, wasPerformed, state };
}

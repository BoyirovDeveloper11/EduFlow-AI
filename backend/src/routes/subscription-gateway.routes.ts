import { createHash } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import {
  Prisma,
  SubscriptionOrderStatus,
  SubscriptionPaymentProvider,
  SubscriptionStatus,
} from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import {
  clickAmountMatches,
  classifyPaymeTransactionReuse,
  createClickSignature,
  getPaymeOrderNumber,
  getPaymeOrderState,
  getPaymeParams,
  getPaymeTransactionId,
  isPaymeAuthorizationValid,
  isValidPaymeRequestId,
  paymeAmountMatches,
  safeStringEqual,
  type PaymeParams,
} from '../lib/subscription-gateway-security.js';
import {
  finalizeProviderSubscriptionOrder,
  lockOrganizationSubscription,
} from '../services/subscription-billing.service.js';
import { cancelPaymeSubscriptionOrder } from '../services/payme-cancellation.service.js';

const router = Router();

function clickOperationId(orderId: string, operation: 'prepare' | 'confirm') {
  // Keep stable IDs across provider retries, while using separate namespaces
  // for Prepare and Complete instead of deriving one ID by adding 1.
  const digest = createHash('sha256').update(`eduflow:click:${operation}:${orderId}`).digest();
  const value = (digest.readBigUInt64BE(0) % 9_000_000_000_000n) + 1_000_000_000_000n;
  return Number(value);
}

function clickReply(
  body: Record<string, unknown>,
  action: '0' | '1',
  error: number,
  errorNote: string,
  operationId?: number,
) {
  const clickTransId = Number(body.click_trans_id);
  const base: Record<string, unknown> = {
    click_trans_id: Number.isSafeInteger(clickTransId) && clickTransId > 0 ? clickTransId : 0,
    merchant_trans_id: String(body.merchant_trans_id ?? ''),
    error,
    error_note: errorNote,
  };
  if (action === '0' && operationId !== undefined) base.merchant_prepare_id = operationId;
  if (action === '1' && operationId !== undefined) base.merchant_confirm_id = operationId;
  return base;
}

router.post('/click', async (req: Request, res: Response) => {
  let responsePrepareId: number | undefined;
  let responseConfirmId: number | undefined;
  const body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {}) as Record<string, unknown>;
  const action = String(body.action ?? '') as '0' | '1';
  if (!env.CLICK_SERVICE_ID || !env.CLICK_SECRET_KEY) {
    res.status(200).json(clickReply(body, action === '1' ? '1' : '0', -8, 'Merchant is not configured'));
    return;
  }

  if (action !== '0' && action !== '1') {
    res.json(clickReply(body, '0', -3, 'Invalid action'));
    return;
  }
  const required = ['click_trans_id', 'service_id', 'merchant_trans_id', 'amount', 'sign_time', 'sign_string'];
  if (action === '1') required.push('merchant_prepare_id', 'error');
  if (required.some((key) => body[key] === undefined || body[key] === null || String(body[key]).length === 0)) {
    res.json(clickReply(body, action, -8, 'Required parameter is missing'));
    return;
  }
  const clickTransId = String(body.click_trans_id);
  const signTime = String(body.sign_time);
  const signString = String(body.sign_string);
  if (!/^[1-9]\d{0,17}$/.test(clickTransId) || !Number.isSafeInteger(Number(clickTransId)) ||
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(signTime) || !/^[a-fA-F0-9]{32}$/.test(signString)) {
    res.json(clickReply(body, action, -8, 'Invalid request parameters'));
    return;
  }
  if (action === '1') {
    const prepareId = String(body.merchant_prepare_id);
    const clickError = Number(body.error);
    if (!/^[1-9]\d{0,14}$/.test(prepareId) || !Number.isSafeInteger(Number(prepareId)) || !/^-?\d+$/.test(String(body.error)) || !Number.isSafeInteger(clickError)) {
      res.json(clickReply(body, action, -8, 'Invalid confirmation parameters'));
      return;
    }
  }
  if (String(body.service_id) !== env.CLICK_SERVICE_ID) {
    res.json(clickReply(body, action, -1, 'Invalid service_id'));
    return;
  }

  const expectedSignature = createClickSignature(body, action, env.CLICK_SECRET_KEY ?? '');
  if (!safeStringEqual(expectedSignature.toLowerCase(), String(body.sign_string).toLowerCase())) {
    res.json(clickReply(body, action, -1, 'SIGN CHECK FAILED'));
    return;
  }

  try {
    const order = await prisma.subscriptionOrder.findUnique({
      where: { orderNumber: String(body.merchant_trans_id) },
    });
    if (!order || order.provider !== SubscriptionPaymentProvider.CLICK) {
      res.json(clickReply(body, action, -5, 'User does not exist'));
      return;
    }

    const prepareId = clickOperationId(order.id, 'prepare');
    const confirmId = clickOperationId(order.id, 'confirm');
    responsePrepareId = prepareId;
    responseConfirmId = confirmId;
    if (!clickAmountMatches(order.payableAmount, String(body.amount))) {
      res.json(clickReply(body, action, -2, 'Incorrect amount', action === '0' ? undefined : confirmId));
      return;
    }

    if (action === '0') {
      if (order.status === SubscriptionOrderStatus.PAID) {
        res.json(clickReply(body, '0', -4, 'Already paid', prepareId));
        return;
      }
      if (order.status !== SubscriptionOrderStatus.PENDING || order.expiresAt <= new Date()) {
        res.json(clickReply(body, '0', -9, 'Transaction is not payable'));
        return;
      }

      // Reserve this order for the first Click transaction ID during Prepare.
      // Repeated Prepare requests for the same ID remain idempotent, while a
      // second payment attempt cannot charge the same order concurrently.
      const reservation = await prisma.$transaction(async (tx) => {
        await lockOrganizationSubscription(tx, order.organizationId);
        const fresh = await tx.subscriptionOrder.findUnique({ where: { id: order.id } });
        if (!fresh) return 'missing' as const;
        if (fresh.status === SubscriptionOrderStatus.PAID) return 'paid' as const;
        if (fresh.status !== SubscriptionOrderStatus.PENDING || fresh.expiresAt <= new Date()) return 'not-payable' as const;
        const activeSubscription = await tx.subscription.findUnique({ where: { organizationId: fresh.organizationId } });
        if (activeSubscription && (activeSubscription.status === SubscriptionStatus.ACTIVE || activeSubscription.status === SubscriptionStatus.GRACE_PERIOD) && activeSubscription.endsAt > new Date()) return 'active' as const;
        if (fresh.providerTransactionId && fresh.providerTransactionId !== String(body.click_trans_id)) return 'reserved' as const;
        if (!fresh.providerTransactionId) {
          const claimed = await tx.subscriptionOrder.updateMany({
            where: { id: fresh.id, status: SubscriptionOrderStatus.PENDING, providerTransactionId: null },
            data: {
              providerTransactionId: String(body.click_trans_id),
              expiresAt: new Date(Date.now() + 60 * 60 * 1000),
            },
          });
          if (claimed.count !== 1) return 'reserved' as const;
        }
        return 'ok' as const;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (reservation !== 'ok') {
        const code = reservation === 'missing' ? -5 : reservation === 'paid' ? -4 : -9;
        const note = reservation === 'missing' ? 'User does not exist' : reservation === 'paid' ? 'Already paid' : reservation === 'active' ? 'Subscription is already active' : 'Transaction is not payable';
        res.json(clickReply(body, '0', code, note, prepareId));
        return;
      }
      res.json(clickReply(body, '0', 0, 'Success', prepareId));
      return;
    }

    if (String(body.merchant_prepare_id ?? '') !== String(prepareId)) {
      res.json(clickReply(body, '1', -6, 'Transaction does not exist', confirmId));
      return;
    }

    if (order.providerTransactionId !== String(body.click_trans_id)) {
      res.json(clickReply(body, '1', -6, 'Transaction does not exist', confirmId));
      return;
    }

    // A repeated successful Complete must remain successful, even if a stale
    // provider retry carries an old error field.
    if (order.status === SubscriptionOrderStatus.PAID) {
      if (order.providerTransactionId === String(body.click_trans_id)) {
        res.json(clickReply(body, '1', 0, 'Success', confirmId));
      } else {
        res.json(clickReply(body, '1', -4, 'Already paid', confirmId));
      }
      return;
    }

    const clickError = Number(body.error);
    if (clickError !== 0) {
      const failureState = await prisma.$transaction(async (tx) => {
        await lockOrganizationSubscription(tx, order.organizationId);
        const fresh = await tx.subscriptionOrder.findUnique({ where: { id: order.id } });
        if (!fresh || fresh.provider !== SubscriptionPaymentProvider.CLICK || fresh.providerTransactionId !== String(body.click_trans_id)) return 'missing' as const;
        if (fresh.status === SubscriptionOrderStatus.PAID) return 'paid' as const;
        if (fresh.status !== SubscriptionOrderStatus.PENDING) return 'not-pending' as const;
        const updated = await tx.subscriptionOrder.updateMany({
          where: { id: fresh.id, status: SubscriptionOrderStatus.PENDING, providerTransactionId: String(body.click_trans_id) },
          data: { status: SubscriptionOrderStatus.FAILED },
        });
        if (updated.count !== 1) return 'not-pending' as const;
        await tx.auditLog.create({
          data: {
            organizationId: fresh.organizationId,
            userId: fresh.createdById,
            action: 'SUBSCRIPTION_PAYMENT_FAILED_CLICK',
            entityType: 'SubscriptionOrder',
            entityId: fresh.id,
            metadata: { provider: 'CLICK', providerTransactionId: String(body.click_trans_id), providerError: clickError },
          },
        });
        return 'failed' as const;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (failureState === 'paid') {
        res.json(clickReply(body, '1', 0, 'Success', confirmId));
      } else if (failureState === 'missing') {
        res.json(clickReply(body, '1', -6, 'Transaction does not exist', confirmId));
      } else {
        res.json(clickReply(body, '1', -9, 'Transaction cancelled', confirmId));
      }
      return;
    }

    await prisma.$transaction(async (tx) => {
      await lockOrganizationSubscription(tx, order.organizationId);
      await finalizeProviderSubscriptionOrder(tx, {
        orderId: order.id,
        provider: SubscriptionPaymentProvider.CLICK,
        providerTransactionId: String(body.click_trans_id),
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    res.json(clickReply(body, '1', 0, 'Success', confirmId));
  } catch (error) {
    const code = error instanceof Error ? error.message : 'CLICK_CALLBACK_FAILED';
    console.error('[Subscription Click callback]', code);
    const resultCode = code === 'SUBSCRIPTION_ORDER_EXPIRED' ? -9
      : code === 'SUBSCRIPTION_ORDER_ALREADY_PAID' ? -4
        : code === 'SUBSCRIPTION_ORDER_NOT_FOUND' ? -5
        : code === 'SUBSCRIPTION_ORDER_NOT_PAYABLE' || code === 'SUBSCRIPTION_ORDER_STATUS_CHANGED' || code === 'SUBSCRIPTION_ALREADY_ACTIVE' ? -9
          : code === 'SUBSCRIPTION_PROVIDER_TRANSACTION_MISMATCH' ? -6
            : -8;
    res.json(clickReply(body, action, resultCode, 'Could not complete subscription payment', action === '0' ? responsePrepareId : responseConfirmId));
  }
});

type PaymeRpcRequest = {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
};

function paymeMessage(uz: string, ru: string, en: string) {
  return { uz, ru, en };
}

function paymeSuccess(id: unknown, result: Record<string, unknown>) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function paymeError(id: unknown, code: number, message: ReturnType<typeof paymeMessage>, data?: string) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: { code, message, ...(data ? { data } : {}) },
  };
}

function paymeTransactionResult(order: {
  orderNumber: string;
  providerTransactionId: string | null;
  payableAmount: Prisma.Decimal;
  providerCreatedAt: bigint | null;
  providerMerchantCreatedAt: bigint | null;
  providerPerformedAt: bigint | null;
  providerCancelledAt: bigint | null;
  providerCancelReason: number | null;
  status: SubscriptionOrderStatus;
}) {
  return {
    id: order.providerTransactionId,
    time: Number(order.providerCreatedAt ?? 0n),
    amount: order.payableAmount.mul(100).toNumber(),
    account: { order_id: order.orderNumber },
    create_time: Number(order.providerMerchantCreatedAt ?? 0n),
    perform_time: Number(order.providerPerformedAt ?? 0n),
    cancel_time: Number(order.providerCancelledAt ?? 0n),
    transaction: order.orderNumber,
    state: getPaymeOrderState(order),
    reason: order.providerCancelReason,
  };
}

async function organizationHasActiveSubscription(organizationId: string) {
  const subscription = await prisma.subscription.findUnique({ where: { organizationId } });
  return Boolean(
    subscription &&
    (subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) &&
    subscription.endsAt > new Date(),
  );
}

async function expireTimedOutPaymeTransactions() {
  const now = new Date();
  await prisma.subscriptionOrder.updateMany({
    where: {
      provider: SubscriptionPaymentProvider.PAYME,
      status: SubscriptionOrderStatus.PENDING,
      providerCreatedAt: { not: null },
      expiresAt: { lte: now },
    },
    data: {
      status: SubscriptionOrderStatus.EXPIRED,
      providerCancelledAt: BigInt(now.getTime()),
      providerCancelReason: 4,
    },
  });
}

async function handlePaymeMethod(method: string, params: PaymeParams, id: unknown) {
  await expireTimedOutPaymeTransactions();
  if (method === 'CheckPerformTransaction') {
    const orderNumber = getPaymeOrderNumber(params);
    if (!orderNumber) return { error: paymeError(id, -31050, paymeMessage('Buyurtma raqami noto‘g‘ri.', 'Неверный номер заказа.', 'Invalid order number.'), 'order_id') };
    const order = await prisma.subscriptionOrder.findUnique({ where: { orderNumber } });
    if (!order || order.provider !== SubscriptionPaymentProvider.PAYME) {
      return { error: paymeError(id, -31050, paymeMessage('Buyurtma topilmadi.', 'Заказ не найден.', 'Order not found.'), 'order_id') };
    }
    if (!paymeAmountMatches(order, params.amount)) {
      return { error: paymeError(id, -31001, paymeMessage('To‘lov summasi noto‘g‘ri.', 'Неверная сумма платежа.', 'Incorrect payment amount.')) };
    }
    if (await organizationHasActiveSubscription(order.organizationId)) {
      return { error: paymeError(id, -31008, paymeMessage('Tashkilotda faol obuna mavjud.', 'У организации уже есть активная подписка.', 'The organization already has an active subscription.')) };
    }
    if (order.status !== SubscriptionOrderStatus.PENDING || order.expiresAt <= new Date()) {
      return { error: paymeError(id, -31008, paymeMessage('Buyurtma to‘lov uchun yaroqsiz.', 'Заказ недоступен для оплаты.', 'Order is not payable.')) };
    }
    return { result: paymeSuccess(id, { allow: true }) };
  }

  if (method === 'CreateTransaction') {
    const orderNumber = getPaymeOrderNumber(params);
    const transactionId = typeof params.id === 'string' ? params.id : '';
    const amount = params.amount;
    if (typeof params.time !== 'number' || !Number.isSafeInteger(params.time) || params.time <= 0) {
      return { error: paymeError(id, -32602, paymeMessage('Tranzaksiya vaqti noto‘g‘ri.', 'Некорректное время транзакции.', 'Invalid transaction time.')) };
    }
    if (!orderNumber) return { error: paymeError(id, -31050, paymeMessage('Buyurtma raqami noto‘g‘ri.', 'Неверный номер заказа.', 'Invalid order number.'), 'order_id') };
    if (transactionId.length !== 24) {
      return { error: paymeError(id, -32600, paymeMessage('Tranzaksiya ID noto‘g‘ri.', 'Некорректный ID транзакции.', 'Invalid transaction ID.')) };
    }
    const order = await prisma.subscriptionOrder.findUnique({ where: { orderNumber } });
    if (!order || order.provider !== SubscriptionPaymentProvider.PAYME) {
      return { error: paymeError(id, -31050, paymeMessage('Buyurtma topilmadi.', 'Заказ не найден.', 'Order not found.'), 'order_id') };
    }
    if (!paymeAmountMatches(order, amount)) {
      return { error: paymeError(id, -31001, paymeMessage('To‘lov summasi noto‘g‘ri.', 'Неверная сумма платежа.', 'Incorrect payment amount.')) };
    }
    const alreadyUsed = await prisma.subscriptionOrder.findFirst({
      where: { provider: SubscriptionPaymentProvider.PAYME, providerTransactionId: transactionId },
    });
    const reuse = classifyPaymeTransactionReuse(alreadyUsed?.id, order.id);
    if (reuse === 'different-order') {
      return { error: paymeError(id, -31008, paymeMessage('Tranzaksiya boshqa buyurtmaga bog‘langan.', 'Транзакция уже связана с другим заказом.', 'Transaction is already linked to another order.')) };
    }
    if (reuse === 'same-order' && alreadyUsed) {
      return { result: paymeSuccess(id, {
        create_time: Number(alreadyUsed.providerMerchantCreatedAt ?? 0n),
        transaction: alreadyUsed.orderNumber,
        state: getPaymeOrderState(alreadyUsed),
      }) };
    }

    if (await organizationHasActiveSubscription(order.organizationId)) {
      return { error: paymeError(id, -31008, paymeMessage('Tashkilotda faol obuna mavjud.', 'У организации уже есть активная подписка.', 'The organization already has an active subscription.')) };
    }

    if (order.status !== SubscriptionOrderStatus.PENDING || order.expiresAt <= new Date() || (order.providerTransactionId && order.providerTransactionId !== transactionId)) {
      return { error: paymeError(id, -31008, paymeMessage('Buyurtma uchun yangi tranzaksiya yaratib bo‘lmaydi.', 'Невозможно создать транзакцию для заказа.', 'Cannot create a transaction for this order.')) };
    }

    const createdAt = BigInt(Date.now());
    try {
      const result = await prisma.$transaction(async (tx) => {
        await lockOrganizationSubscription(tx, order.organizationId);
        const fresh = await tx.subscriptionOrder.findUnique({ where: { id: order.id } });
        if (!fresh) throw new Error('ORDER_NOT_FOUND');
        if (fresh.providerTransactionId === transactionId && fresh.providerMerchantCreatedAt) {
          return { createTime: Number(fresh.providerMerchantCreatedAt), state: getPaymeOrderState(fresh) };
        }
        if (fresh.status !== SubscriptionOrderStatus.PENDING || fresh.expiresAt <= new Date() || fresh.providerTransactionId) {
          throw new Error('ORDER_NOT_PAYABLE');
        }
        const activeSubscription = await tx.subscription.findUnique({ where: { organizationId: fresh.organizationId } });
        if (
          activeSubscription &&
          (activeSubscription.status === SubscriptionStatus.ACTIVE || activeSubscription.status === SubscriptionStatus.GRACE_PERIOD) &&
          activeSubscription.endsAt > new Date()
        ) {
          throw new Error('SUBSCRIPTION_ALREADY_ACTIVE');
        }
        await tx.subscriptionOrder.update({
          where: { id: fresh.id },
          data: {
            providerTransactionId: transactionId,
            providerCreatedAt: BigInt(params.time as number),
            providerMerchantCreatedAt: createdAt,
            expiresAt: new Date(Number(createdAt) + 12 * 60 * 60 * 1000),
          },
        });
        return { createTime: Number(createdAt), state: 1 };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return { result: paymeSuccess(id, { create_time: result.createTime, transaction: order.orderNumber, state: result.state }) };
    } catch (error) {
      console.error('[Subscription Payme CreateTransaction]', error instanceof Error ? error.message : error);
      return { error: paymeError(id, -31008, paymeMessage('Buyurtma uchun tranzaksiya yaratib bo‘lmadi.', 'Не удалось создать транзакцию заказа.', 'Could not create transaction for order.')) };
    }
  }

  if (method === 'PerformTransaction') {
    const transactionId = getPaymeTransactionId(params);
    if (!transactionId) return { error: paymeError(id, -32602, paymeMessage('Tranzaksiya ID noto‘g‘ri.', 'Некорректный ID транзакции.', 'Invalid transaction ID.')) };
    const order = await prisma.subscriptionOrder.findFirst({
      where: { provider: SubscriptionPaymentProvider.PAYME, providerTransactionId: transactionId },
    });
    if (!order) return { error: paymeError(id, -31003, paymeMessage('Tranzaksiya topilmadi.', 'Транзакция не найдена.', 'Transaction not found.')) };
    if (order.status === SubscriptionOrderStatus.PAID) {
      return { result: paymeSuccess(id, {
        perform_time: Number(order.providerPerformedAt ?? BigInt(order.paidAt?.getTime() ?? 0)),
        transaction: order.orderNumber,
        state: 2,
      }) };
    }
    if (order.status !== SubscriptionOrderStatus.PENDING || !order.providerCreatedAt || !order.providerMerchantCreatedAt || order.expiresAt <= new Date()) {
      return { error: paymeError(id, -31008, paymeMessage('Tranzaksiyani yakunlab bo‘lmaydi.', 'Невозможно завершить транзакцию.', 'Transaction cannot be completed.')) };
    }
    const performedAt = BigInt(Date.now());
    try {
      const final = await prisma.$transaction(async (tx) => {
        await lockOrganizationSubscription(tx, order.organizationId);
        return finalizeProviderSubscriptionOrder(tx, {
          orderId: order.id,
          provider: SubscriptionPaymentProvider.PAYME,
          providerTransactionId: transactionId,
          providerPerformedAt: performedAt,
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      const time = Number(final.order.providerPerformedAt ?? performedAt);
      return { result: paymeSuccess(id, { perform_time: time, transaction: order.orderNumber, state: 2 }) };
    } catch (error) {
      console.error('[Subscription Payme PerformTransaction]', error instanceof Error ? error.message : error);
      return { error: paymeError(id, -31008, paymeMessage('Tranzaksiyani yakunlab bo‘lmadi.', 'Не удалось завершить транзакцию.', 'Could not complete transaction.')) };
    }
  }

  if (method === 'CancelTransaction') {
    const transactionId = getPaymeTransactionId(params);
    if (!transactionId || typeof params.reason !== 'number' || !Number.isInteger(params.reason)) {
      return { error: paymeError(id, -32602, paymeMessage('Bekor qilish parametrlari noto‘g‘ri.', 'Некорректные параметры отмены.', 'Invalid cancellation parameters.')) };
    }
    const reason = params.reason;
    const order = await prisma.subscriptionOrder.findFirst({
      where: { provider: SubscriptionPaymentProvider.PAYME, providerTransactionId: transactionId },
    });
    if (!order) return { error: paymeError(id, -31003, paymeMessage('Tranzaksiya topilmadi.', 'Транзакция не найдена.', 'Transaction not found.')) };

    // Re-read and change the state while holding the same organization lock
    // used by PerformTransaction. This prevents a stale PENDING read from
    // cancelling the order after it has just been performed.
    const cancellation = await prisma.$transaction(async (tx) => {
      await lockOrganizationSubscription(tx, order.organizationId);
      return cancelPaymeSubscriptionOrder(tx, {
        orderId: order.id,
        transactionId,
        reason,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (cancellation.kind === 'missing') {
      return { error: paymeError(id, -31003, paymeMessage('Tranzaksiya topilmadi.', 'Транзакция не найдена.', 'Transaction not found.')) };
    }
    if (cancellation.kind === 'not-cancellable') {
      return { error: paymeError(id, -31007, paymeMessage('Tranzaksiyani bekor qilib bo‘lmaydi.', 'Невозможно отменить транзакцию.', 'Transaction cannot be cancelled.')) };
    }
    return { result: paymeSuccess(id, {
      transaction: cancellation.transaction,
      cancel_time: cancellation.cancelTime,
      state: cancellation.state,
    }) };
  }

  if (method === 'CheckTransaction') {
    const transactionId = getPaymeTransactionId(params);
    if (!transactionId) return { error: paymeError(id, -32602, paymeMessage('Tranzaksiya ID noto‘g‘ri.', 'Некорректный ID транзакции.', 'Invalid transaction ID.')) };
    const order = await prisma.subscriptionOrder.findFirst({
      where: { provider: SubscriptionPaymentProvider.PAYME, providerTransactionId: transactionId },
    });
    if (!order) return { error: paymeError(id, -31003, paymeMessage('Tranzaksiya topilmadi.', 'Транзакция не найдена.', 'Transaction not found.')) };
    return { result: paymeSuccess(id, {
      create_time: Number(order.providerMerchantCreatedAt ?? 0n),
      perform_time: Number(order.providerPerformedAt ?? 0n),
      cancel_time: Number(order.providerCancelledAt ?? 0n),
      transaction: order.orderNumber,
      state: getPaymeOrderState(order),
      reason: order.providerCancelReason,
    }) };
  }

  if (method === 'GetStatement') {
    const from = params.from;
    const to = params.to;
    if (typeof from !== 'number' || typeof to !== 'number' || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from > to) {
      return { error: paymeError(id, -32602, paymeMessage('Sana oralig‘i noto‘g‘ri.', 'Неверный период дат.', 'Invalid date interval.')) };
    }
    const orders = await prisma.subscriptionOrder.findMany({
      where: {
        provider: SubscriptionPaymentProvider.PAYME,
        providerTransactionId: { not: null },
        providerCreatedAt: { gte: BigInt(from), lte: BigInt(to) },
      },
      orderBy: { providerCreatedAt: 'asc' },
    });
    return {
      result: paymeSuccess(id, {
        transactions: orders.map((item) => paymeTransactionResult(item)),
      }),
    };
  }

  return { error: paymeError(id, -32601, paymeMessage('Metod topilmadi.', 'Метод не найден.', 'Method not found.')) };
}

router.post('/payme', async (req: Request, res: Response) => {
  const body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {}) as PaymeRpcRequest;
  const id = body.id ?? null;
  if (!env.PAYME_MERCHANT_ID || !env.PAYME_MERCHANT_KEY) {
    res.status(200).json(paymeError(id, -32400, paymeMessage('Payme merchant sozlamalari serverda mavjud emas.', 'Настройки Payme merchant отсутствуют.', 'Payme merchant configuration is missing.')));
    return;
  }
  if (!isPaymeAuthorizationValid(req.get('authorization') ?? '', env.PAYME_MERCHANT_LOGIN, env.PAYME_MERCHANT_KEY ?? '')) {
    res.status(200).json(paymeError(id, -32504, paymeMessage('Avtorizatsiya muvaffaqiyatsiz.', 'Ошибка авторизации.', 'Authorization failed.')));
    return;
  }
  if (body.jsonrpc !== '2.0' || typeof body.method !== 'string' || body.method.length > 64 || !/^[A-Za-z][A-Za-z0-9]*$/.test(body.method) || !isValidPaymeRequestId(body.id)) {
    res.status(200).json(paymeError(id, -32600, paymeMessage('JSON-RPC so‘rovi noto‘g‘ri.', 'Некорректный JSON-RPC запрос.', 'Invalid JSON-RPC request.')));
    return;
  }
  const params = getPaymeParams(body.params);
  if (!params) {
    res.status(200).json(paymeError(id, -32600, paymeMessage('So‘rov parametrlari noto‘g‘ri.', 'Некорректные параметры запроса.', 'Invalid request parameters.')));
    return;
  }
  try {
    const result = await handlePaymeMethod(body.method, params, id);
    res.status(200).json('error' in result ? result.error : result.result);
  } catch (error) {
    console.error('[Subscription Payme callback]', error instanceof Error ? error.message : error);
    res.status(200).json(paymeError(id, -32400, paymeMessage('Ichki billing xatosi.', 'Внутренняя ошибка биллинга.', 'Internal billing error.')));
  }
});

export default router;

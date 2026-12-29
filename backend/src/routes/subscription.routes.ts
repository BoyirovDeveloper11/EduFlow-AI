import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { OrgRole, Prisma, SubscriptionBillingCycle, SubscriptionOrderStatus, SubscriptionPaymentProvider, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { calculateSubscriptionPrice, PAID_SUBSCRIPTION_PLAN_KEYS, SUBSCRIPTION_PLANS } from '../lib/subscription-pricing.js';
import { getSubscriptionUsage, SUBSCRIPTION_PLAN_LIMITS } from '../lib/subscription-limits.js';
import { addSubscriptionBillingPeriod, lockOrganizationSubscription, synchronizeOrganizationSubscriptionLifecycle } from '../services/subscription-billing.service.js';
import { grantDueSubscriptionQuotas, getNextQuotaGrantAt } from '../services/subscription-quota.service.js';

const router = Router();
router.use(requireAuth, requirePermission('billing.manage'));

const createOrderSchema = z.object({
  plan: z.enum(['HOBBY', 'STARTER', 'PROFESSIONAL', 'BUSINESS']),
  cycle: z.nativeEnum(SubscriptionBillingCycle),
  provider: z.enum(['DEMO', 'CLICK', 'PAYME']).default('DEMO'),
});

function makeOrderNumber() {
  return `EF-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function providerConfiguration() {
  return {
    click: Boolean(env.CLICK_SERVICE_ID && env.CLICK_MERCHANT_ID && env.CLICK_SECRET_KEY),
    payme: Boolean(env.PAYME_MERCHANT_ID && env.PAYME_MERCHANT_KEY),
  };
}

function buildCheckoutUrl(order: { orderNumber: string; payableAmount: Prisma.Decimal }, provider: 'CLICK' | 'PAYME') {
  const returnUrl = env.allowedOrigins[0] || env.WEB_ORIGIN;
  if (provider === 'CLICK') {
    if (!env.CLICK_SERVICE_ID || !env.CLICK_MERCHANT_ID) throw new HttpError(503, 'Click merchant ma’lumotlari sozlanmagan.', 'CLICK_NOT_CONFIGURED');
    const checkout = new URL(env.CLICK_CHECKOUT_URL);
    checkout.searchParams.set('service_id', env.CLICK_SERVICE_ID);
    checkout.searchParams.set('merchant_id', env.CLICK_MERCHANT_ID);
    checkout.searchParams.set('amount', Number(order.payableAmount).toFixed(2));
    checkout.searchParams.set('transaction_param', order.orderNumber);
    checkout.searchParams.set('return_url', returnUrl);
    return checkout.toString();
  }

  if (!env.PAYME_MERCHANT_ID) throw new HttpError(503, 'Payme merchant ID sozlanmagan.', 'PAYME_NOT_CONFIGURED');
  const amountTiyin = Math.round(Number(order.payableAmount) * 100);
  const params = [
    `m=${env.PAYME_MERCHANT_ID}`,
    `ac.order_id=${order.orderNumber}`,
    `a=${amountTiyin}`,
    'l=uz',
    `c=${encodeURIComponent(returnUrl)}`,
    'ct=15000',
    'cr=860',
  ].join(';');
  return `${env.PAYME_CHECKOUT_URL.replace(/\/$/, '')}/${Buffer.from(params, 'utf8').toString('base64')}`;
}

function serializeOrder(order: {
  id: string;
  orderNumber: string;
  plan: SubscriptionPlan;
  billingCycle: SubscriptionBillingCycle;
  provider: SubscriptionPaymentProvider;
  status: SubscriptionOrderStatus;
  regularAmount: Prisma.Decimal;
  discountPercent: number;
  discountAmount: Prisma.Decimal;
  payableAmount: Prisma.Decimal;
  currency: string;
  checkoutUrl: string | null;
  paidAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    plan: order.plan,
    planName: SUBSCRIPTION_PLANS[order.plan].name,
    cycle: order.billingCycle,
    provider: order.provider,
    status: order.status,
    regularAmount: Number(order.regularAmount),
    discountPercent: order.discountPercent,
    discountAmount: Number(order.discountAmount),
    payableAmount: Number(order.payableAmount),
    currency: order.currency,
    checkoutUrl: order.checkoutUrl,
    paidAt: order.paidAt,
    expiresAt: order.expiresAt,
    createdAt: order.createdAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const now = new Date();

    await prisma.$transaction((tx) => grantDueSubscriptionQuotas(tx, organizationId, now));
    await synchronizeOrganizationSubscriptionLifecycle(prisma, organizationId, now);

    const [subscription, orders, successfulMonthlyPurchases, planUsage] = await Promise.all([
      prisma.subscription.findUnique({ where: { organizationId } }),
      prisma.subscriptionOrder.findMany({ where: { organizationId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.subscriptionOrder.count({
        where: { organizationId, billingCycle: SubscriptionBillingCycle.MONTHLY, status: SubscriptionOrderStatus.PAID },
      }),
      getSubscriptionUsage(organizationId),
    ]);

    res.json({
      data: {
        currentPlan: planUsage.plan,
        limits: planUsage.limits,
        usage: planUsage.usage,
        quota: subscription && (subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) && subscription.endsAt > now ? {
          monthlyQuotas: SUBSCRIPTION_PLANS[subscription.plan].monthlyQuotas,
          balance: { students: subscription.studentQuotaBalance, groups: subscription.groupQuotaBalance },
          nextGrantAt: getNextQuotaGrantAt(subscription),
          periodsGranted: subscription.quotaPeriodsGranted,
        } : null,
        subscription: subscription ? {
          plan: subscription.plan,
          planName: SUBSCRIPTION_PLANS[subscription.plan].name,
          cycle: subscription.billingCycle,
          status: subscription.status,
          startsAt: subscription.startsAt,
          endsAt: subscription.endsAt,
          autoRenew: subscription.autoRenew,
          daysRemaining: Math.max(0, Math.ceil((subscription.endsAt.getTime() - now.getTime()) / 86_400_000)),
          monthlyQuotas: SUBSCRIPTION_PLANS[subscription.plan].monthlyQuotas,
          quotaBalance: { students: subscription.studentQuotaBalance, groups: subscription.groupQuotaBalance },
          quotaPeriodsGranted: subscription.quotaPeriodsGranted,
          nextQuotaGrantAt: getNextQuotaGrantAt(subscription),
        } : null,
        canPurchase: !subscription || !(subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) || subscription.endsAt <= now,
        purchaseBlockedUntil: subscription && (subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) && subscription.endsAt > now ? subscription.endsAt : null,
        orders: orders.map(serializeOrder),
        pricing: PAID_SUBSCRIPTION_PLAN_KEYS.map((key) => {
          const plan = SUBSCRIPTION_PLANS[key];
          return {
            key,
            name: plan.name,
            monthlyAmount: plan.monthlyAmount,
            firstMonthlyAmount: Math.round(plan.monthlyAmount * 0.9),
            yearlyAmount: Math.round(plan.monthlyAmount * 12 * 0.8),
            yearlyRegularAmount: plan.monthlyAmount * 12,
            features: plan.features,
            limits: SUBSCRIPTION_PLAN_LIMITS[key],
            monthlyQuotas: plan.monthlyQuotas,
          };
        }),
        discountState: {
          firstMonthlyDiscountUsed: successfulMonthlyPurchases > 0,
          firstMonthlyDiscountPercent: 10,
          yearlyDiscountPercent: 20,
        },
        providers: {
          demo: env.NODE_ENV !== 'production' && env.SUBSCRIPTION_DEMO_PAYMENTS,
          click: {
            enabled: providerConfiguration().click,
            message: providerConfiguration().click ? 'Click merchant sozlamalari mavjud.' : 'Click merchant Service ID, Merchant ID va Secret Key talab qilinadi.',
          },
          payme: {
            enabled: providerConfiguration().payme,
            message: providerConfiguration().payme ? 'Payme merchant sozlamalari mavjud.' : 'Payme merchant ID va Merchant Key talab qilinadi.',
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post('/orders', async (req, res, next) => {
  try {
    const body = createOrderSchema.parse(req.body);
    const provider = body.provider as SubscriptionPaymentProvider;
    const configured = providerConfiguration();

    if (provider === SubscriptionPaymentProvider.DEMO && (env.NODE_ENV === 'production' || !env.SUBSCRIPTION_DEMO_PAYMENTS)) {
      throw new HttpError(503, 'Test to‘lov rejimi o‘chirilgan.', 'DEMO_PAYMENT_DISABLED');
    }
    if (provider === SubscriptionPaymentProvider.CLICK && !configured.click) {
      throw new HttpError(503, 'Click merchant sozlamalari to‘liq emas. Server administratoriga murojaat qiling.', 'CLICK_NOT_CONFIGURED');
    }
    if (provider === SubscriptionPaymentProvider.PAYME && !configured.payme) {
      throw new HttpError(503, 'Payme merchant sozlamalari to‘liq emas. Server administratoriga murojaat qiling.', 'PAYME_NOT_CONFIGURED');
    }

    const organizationId = req.auth!.organizationId;
    const createdById = req.auth!.userId;
    const now = new Date();
    const expiryHours = provider === SubscriptionPaymentProvider.PAYME ? 13 : provider === SubscriptionPaymentProvider.CLICK ? 1 : 0.5;
    const expiresAt = new Date(now.getTime() + expiryHours * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      await lockOrganizationSubscription(tx, organizationId);
      await grantDueSubscriptionQuotas(tx, organizationId, now);
      await synchronizeOrganizationSubscriptionLifecycle(tx, organizationId, now);
      const currentSubscription = await tx.subscription.findUnique({ where: { organizationId } });
      if (
        currentSubscription &&
        (currentSubscription.status === SubscriptionStatus.ACTIVE || currentSubscription.status === SubscriptionStatus.GRACE_PERIOD) &&
        currentSubscription.endsAt > now
      ) {
        throw new HttpError(
          409,
          `Sizda ${SUBSCRIPTION_PLANS[currentSubscription.plan].name} tarifi faol. Yangi obunani faqat ${currentSubscription.endsAt.toLocaleString('uz-UZ')} dan keyin sotib olishingiz mumkin.`,
          'SUBSCRIPTION_ALREADY_ACTIVE',
        );
      }

      const existingPending = await tx.subscriptionOrder.findFirst({
        where: { organizationId, status: SubscriptionOrderStatus.PENDING, expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
      });
      if (existingPending) {
        if (existingPending.plan === body.plan && existingPending.billingCycle === body.cycle && existingPending.provider === provider) {
          return { order: existingPending, reused: true };
        }
        throw new HttpError(409, 'Avval mavjud kutilayotgan buyurtmani yakunlang yoki bekor qiling.', 'PENDING_ORDER_EXISTS');
      }

      const successfulMonthlyPurchases = await tx.subscriptionOrder.count({
        where: { organizationId, billingCycle: SubscriptionBillingCycle.MONTHLY, status: SubscriptionOrderStatus.PAID },
      });
      const pricing = calculateSubscriptionPrice(body.plan, body.cycle, successfulMonthlyPurchases > 0);

      let order = await tx.subscriptionOrder.create({
        data: {
          organizationId,
          createdById,
          orderNumber: makeOrderNumber(),
          plan: body.plan,
          billingCycle: body.cycle,
          provider,
          status: SubscriptionOrderStatus.PENDING,
          regularAmount: new Prisma.Decimal(pricing.regularAmount),
          discountPercent: pricing.discountPercent,
          discountAmount: new Prisma.Decimal(pricing.discountAmount),
          payableAmount: new Prisma.Decimal(pricing.payableAmount),
          currency: 'UZS',
          expiresAt,
        },
      });

      if (provider === SubscriptionPaymentProvider.CLICK || provider === SubscriptionPaymentProvider.PAYME) {
        const checkoutUrl = buildCheckoutUrl(order, provider);
        order = await tx.subscriptionOrder.update({ where: { id: order.id }, data: { checkoutUrl } });
      }
      return { order, reused: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    res.status(result.reused ? 200 : 201).json({ data: { order: serializeOrder(result.order), reused: result.reused } });
  } catch (error) {
    next(error);
  }
});

router.post('/orders/:orderId/complete-demo', async (req, res, next) => {
  try {
    if (env.NODE_ENV === 'production' || !env.SUBSCRIPTION_DEMO_PAYMENTS) {
      throw new HttpError(404, 'Test to‘lov rejimi o‘chirilgan.', 'DEMO_PAYMENT_DISABLED');
    }

    const orderId = z.string().cuid().parse(req.params.orderId);
    const organizationId = req.auth!.organizationId;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      await lockOrganizationSubscription(tx, organizationId);
      await grantDueSubscriptionQuotas(tx, organizationId, now);
      await synchronizeOrganizationSubscriptionLifecycle(tx, organizationId, now);
      const order = await tx.subscriptionOrder.findFirst({ where: { id: orderId, organizationId } });
      if (!order) throw new HttpError(404, 'Buyurtma topilmadi.', 'ORDER_NOT_FOUND');
      if (order.provider !== SubscriptionPaymentProvider.DEMO) throw new HttpError(400, 'Bu buyurtma test to‘loviga tegishli emas.', 'INVALID_DEMO_ORDER');
      if (order.status === SubscriptionOrderStatus.PAID) {
        const current = await tx.subscription.findUnique({ where: { organizationId } });
        return { kind: 'completed' as const, order, subscription: current, alreadyPaid: true };
      }
      // Return from the transaction instead of throwing here: throwing would
      // roll back the EXPIRED status written by the lifecycle synchronizer.
      if (order.status === SubscriptionOrderStatus.EXPIRED || order.expiresAt <= now) {
        return { kind: 'expired' as const };
      }
      if (order.status !== SubscriptionOrderStatus.PENDING) throw new HttpError(409, 'Buyurtma endi to‘lovni qabul qila olmaydi.', 'ORDER_NOT_PAYABLE');

      const claimed = await tx.subscriptionOrder.updateMany({
        where: { id: order.id, organizationId, status: SubscriptionOrderStatus.PENDING },
        data: {
          status: SubscriptionOrderStatus.PAID,
          paidAt: now,
          providerTransactionId: `DEMO-${order.id}`,
        },
      });
      if (claimed.count !== 1) throw new HttpError(409, 'Buyurtma holati o‘zgargan. Sahifani yangilang.', 'ORDER_STATUS_CHANGED');

      const existingSubscription = await tx.subscription.findUnique({ where: { organizationId } });
      if (existingSubscription && (existingSubscription.status === SubscriptionStatus.ACTIVE || existingSubscription.status === SubscriptionStatus.GRACE_PERIOD) && existingSubscription.endsAt > now) {
        throw new HttpError(
          409,
          `Faol obunangiz ${existingSubscription.endsAt.toLocaleString('uz-UZ')} gacha amal qiladi. Shu muddat tugamaguncha yangi obuna faollashtirilmaydi.`,
          'SUBSCRIPTION_ALREADY_ACTIVE',
        );
      }

      const startsAt = now;
      const endsAt = addSubscriptionBillingPeriod(startsAt, order.billingCycle);
      const subscription = await tx.subscription.upsert({
        where: { organizationId },
        create: {
          organizationId,
          plan: order.plan,
          billingCycle: order.billingCycle,
          status: SubscriptionStatus.ACTIVE,
          startsAt,
          endsAt,
          autoRenew: false,
          quotaAnchorAt: startsAt,
          quotaPeriodsGranted: 0,
        },
        update: {
          plan: order.plan,
          billingCycle: order.billingCycle,
          status: SubscriptionStatus.ACTIVE,
          startsAt,
          endsAt,
          autoRenew: false,
          cancelledAt: null,
          quotaAnchorAt: startsAt,
          quotaPeriodsGranted: 0,
        },
      });
      const subscriptionWithQuotas = await grantDueSubscriptionQuotas(tx, organizationId, now) ?? subscription;
      await tx.subscriptionOrder.update({ where: { id: order.id }, data: { subscriptionId: subscription.id } });
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: req.auth!.userId,
          branchId: req.auth!.branchId,
          actorRole: req.auth!.role,
          action: 'SUBSCRIPTION_PAYMENT_CONFIRMED_DEMO',
          entityType: 'SubscriptionOrder',
          entityId: order.id,
          metadata: { plan: order.plan, cycle: order.billingCycle, amount: Number(order.payableAmount), provider: 'DEMO' },
        },
      });

      const updatedOrder = await tx.subscriptionOrder.findUniqueOrThrow({ where: { id: order.id } });
      return { kind: 'completed' as const, order: updatedOrder, subscription: subscriptionWithQuotas, alreadyPaid: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.kind === 'expired') {
      throw new HttpError(410, 'Buyurtma muddati tugagan. Yangi buyurtma yarating.', 'ORDER_EXPIRED');
    }

    res.json({
      data: {
        order: serializeOrder(result.order),
        subscription: result.subscription ? {
          plan: result.subscription.plan,
          planName: SUBSCRIPTION_PLANS[result.subscription.plan].name,
          cycle: result.subscription.billingCycle,
          status: result.subscription.status,
          startsAt: result.subscription.startsAt,
          endsAt: result.subscription.endsAt,
          autoRenew: result.subscription.autoRenew,
        } : null,
        alreadyPaid: result.alreadyPaid,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post('/orders/:orderId/cancel', async (req, res, next) => {
  try {
    const orderId = z.string().cuid().parse(req.params.orderId);
    const now = new Date();
    await prisma.$transaction((tx) => grantDueSubscriptionQuotas(tx, req.auth!.organizationId, now));
    await synchronizeOrganizationSubscriptionLifecycle(prisma, req.auth!.organizationId, now);
    const existing = await prisma.subscriptionOrder.findFirst({
      where: { id: orderId, organizationId: req.auth!.organizationId, status: SubscriptionOrderStatus.PENDING },
      select: { id: true, provider: true },
    });
    if (!existing) throw new HttpError(404, 'Bekor qilinadigan kutilayotgan buyurtma topilmadi.', 'PENDING_ORDER_NOT_FOUND');
    if (existing.provider !== SubscriptionPaymentProvider.DEMO) {
      throw new HttpError(409, 'Haqiqiy to‘lov provayderida ochilgan buyurtmani bu yerdan bekor qilib bo‘lmaydi. To‘lov muddati tugashini kuting yoki provayder orqali bekor qiling.', 'LIVE_PAYMENT_CANNOT_BE_CANCELLED_HERE');
    }
    const result = await prisma.subscriptionOrder.updateMany({
      where: {
        id: orderId,
        organizationId: req.auth!.organizationId,
        status: SubscriptionOrderStatus.PENDING,
      },
      data: { status: SubscriptionOrderStatus.CANCELLED },
    });
    if (result.count === 0) throw new HttpError(404, 'Bekor qilinadigan kutilayotgan buyurtma topilmadi.', 'PENDING_ORDER_NOT_FOUND');
    res.json({ data: { cancelled: true } });
  } catch (error) {
    next(error);
  }
});

export default router;

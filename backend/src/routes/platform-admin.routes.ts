import { Router, type NextFunction, type Request, type Response } from 'express';
import { Prisma, SubscriptionOrderStatus, SubscriptionPaymentProvider, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env.js';
import { isPlatformAdminUserId, isRealSubscriptionPaymentProvider, getPlatformAdminPeriodStart, type PlatformAdminPeriod } from '../lib/platform-admin-access.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const periodSchema = z.enum(['30d', '90d', '12m']).default('12m');
const orderStatusSchema = z.nativeEnum(SubscriptionOrderStatus);
const providerSchema = z.nativeEnum(SubscriptionPaymentProvider);

function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isPlatformAdminUserId(req.auth?.userId, env.platformAdminUserIds)) {
    res.status(403).json({ error: { code: 'PLATFORM_ADMIN_REQUIRED', message: 'SaaS boshqaruvi uchun ruxsat berilmagan.' } });
    return;
  }
  next();
}

function currencyTotals(rows: Array<{ currency: string; _sum: { payableAmount: Prisma.Decimal | null }; _count: { _all: number } }>) {
  return rows.map((row) => ({ currency: row.currency, amount: row._sum.payableAmount?.toNumber() ?? 0, count: row._count._all }));
}

function effectiveSubscription(subscription: { plan: SubscriptionPlan; status: SubscriptionStatus; endsAt: Date; latestPaidProvider: SubscriptionPaymentProvider | null } | null, now: Date) {
  if (!subscription) return { effectivePlan: SubscriptionPlan.FREE, effectiveStatus: 'FREE' as const };
  if ((subscription.status === SubscriptionStatus.ACTIVE || subscription.status === SubscriptionStatus.GRACE_PERIOD) && subscription.endsAt > now) {
    return { effectivePlan: subscription.plan, effectiveStatus: subscription.latestPaidProvider === SubscriptionPaymentProvider.DEMO ? 'DEMO' as const : subscription.status };
  }
  if (subscription.status === SubscriptionStatus.CANCELLED) return { effectivePlan: SubscriptionPlan.FREE, effectiveStatus: SubscriptionStatus.CANCELLED };
  return { effectivePlan: SubscriptionPlan.FREE, effectiveStatus: 'EXPIRED' as const };
}

router.get('/access', (req, res) => {
  res.json({ data: { enabled: isPlatformAdminUserId(req.auth?.userId, env.platformAdminUserIds) } });
});

router.use(requirePlatformAdmin);

router.get('/overview', async (req, res, next) => {
  try {
    const { period } = z.object({ period: periodSchema }).parse(req.query);
    const now = new Date();
    const from = getPlatformAdminPeriodStart(period as PlatformAdminPeriod, now);
    const sevenDays = new Date(now.getTime() + 7 * 86_400_000);
    const paidPeriodWhere: Prisma.SubscriptionOrderWhereInput = {
      status: SubscriptionOrderStatus.PAID,
      paidAt: { gte: from, lte: now },
    };
    const activeSubscriptionWhere: Prisma.SubscriptionWhereInput = {
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
      endsAt: { gt: now },
    };

    const [
      organizationsTotal,
      activeSubscriptionRows,
      expiredSubscriptions,
      pendingOrders,
      expiredPendingOrders,
      paidPeriodTotals,
      paidAllTimeTotals,
      demoPeriodTotals,
      failedOrCancelledOrders,
      providerDistributionRows,
      monthlyRevenueRows,
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.subscription.findMany({
        where: activeSubscriptionWhere,
        select: {
          plan: true,
          endsAt: true,
          orders: {
            where: { status: SubscriptionOrderStatus.PAID },
            orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
            take: 1,
            select: { provider: true },
          },
        },
      }),
      prisma.subscription.count({
        where: { OR: [
          { status: { in: [SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED] } },
          { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }, endsAt: { lte: now } },
        ] },
      }),
      prisma.subscriptionOrder.count({ where: { status: SubscriptionOrderStatus.PENDING, expiresAt: { gt: now } } }),
      prisma.subscriptionOrder.count({ where: { status: SubscriptionOrderStatus.EXPIRED } }),
      prisma.subscriptionOrder.groupBy({ by: ['currency'], where: { ...paidPeriodWhere, provider: { in: [SubscriptionPaymentProvider.CLICK, SubscriptionPaymentProvider.PAYME] } }, _sum: { payableAmount: true }, _count: { _all: true } }),
      prisma.subscriptionOrder.groupBy({ by: ['currency'], where: { status: SubscriptionOrderStatus.PAID, provider: { in: [SubscriptionPaymentProvider.CLICK, SubscriptionPaymentProvider.PAYME] } }, _sum: { payableAmount: true }, _count: { _all: true } }),
      prisma.subscriptionOrder.groupBy({ by: ['currency'], where: { ...paidPeriodWhere, provider: SubscriptionPaymentProvider.DEMO }, _sum: { payableAmount: true }, _count: { _all: true } }),
      prisma.subscriptionOrder.count({ where: { status: { in: [SubscriptionOrderStatus.FAILED, SubscriptionOrderStatus.CANCELLED] }, createdAt: { gte: from, lte: now } } }),
      prisma.subscriptionOrder.groupBy({ by: ['provider', 'currency'], where: { status: SubscriptionOrderStatus.PAID, paidAt: { gte: from, lte: now } }, _sum: { payableAmount: true }, _count: { _all: true } }),
      (async () => {
        const buckets = Array.from({ length: 12 }, (_, index) => {
          const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
          const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
          return { start, end, key: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}` };
        });
        return Promise.all(buckets.map(async (bucket) => {
          const rows = await prisma.subscriptionOrder.groupBy({
            by: ['currency'],
            where: { status: SubscriptionOrderStatus.PAID, provider: { in: [SubscriptionPaymentProvider.CLICK, SubscriptionPaymentProvider.PAYME] }, paidAt: { gte: bucket.start, lt: bucket.end } },
            _sum: { payableAmount: true },
            _count: { _all: true },
          });
          return { month: bucket.key, totals: currencyTotals(rows), orderCount: rows.reduce((sum, row) => sum + row._count._all, 0) };
        }));
      })(),
    ]);

    const realPaidActiveSubscriptions = activeSubscriptionRows.filter((subscription) =>
      isRealSubscriptionPaymentProvider(subscription.orders[0]?.provider),
    );
    const activePaidSubscriptions = realPaidActiveSubscriptions.length;
    const expiringWithin7Days = realPaidActiveSubscriptions.filter((subscription) => subscription.endsAt <= sevenDays).length;
    const planDistributionCounts = new Map<SubscriptionPlan, number>();
    for (const subscription of realPaidActiveSubscriptions) {
      planDistributionCounts.set(subscription.plan, (planDistributionCounts.get(subscription.plan) ?? 0) + 1);
    }
    const planDistributionRows = [...planDistributionCounts.entries()].map(([plan, count]) => ({ plan, count }));

    res.json({
      data: {
        generatedAt: now.toISOString(),
        period: { key: period, from: from.toISOString(), to: now.toISOString() },
        summary: {
          organizationsTotal,
          activePaidSubscriptions,
          organizationsWithoutPaidSubscription: Math.max(0, organizationsTotal - activePaidSubscriptions),
          expiringWithin7Days,
          expiredSubscriptions,
          pendingOrders,
          expiredPendingOrders,
          paidPeriodTotals: currencyTotals(paidPeriodTotals),
          paidAllTimeTotals: currencyTotals(paidAllTimeTotals),
          demoPeriodTotals: currencyTotals(demoPeriodTotals),
          failedOrCancelledOrders,
        },
        planDistribution: planDistributionRows.map((row) => ({ plan: row.plan, count: row.count })),
        providerDistribution: providerDistributionRows.map((row) => ({ provider: row.provider, ...currencyTotals([{ currency: row.currency, _sum: row._sum, _count: row._count }])[0] })),
        monthlyRevenue: monthlyRevenueRows,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/organizations', async (req, res, next) => {
  try {
    const query = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      search: z.string().trim().max(100).optional(),
      plan: z.nativeEnum(SubscriptionPlan).optional(),
      status: z.enum(['ACTIVE', 'EXPIRING', 'EXPIRED', 'FREE']).optional(),
    }).parse(req.query);
    const now = new Date();
    const sevenDays = new Date(now.getTime() + 7 * 86_400_000);
    const effectiveFreeFilter: Prisma.OrganizationWhereInput = { OR: [
      { subscription: null },
      { subscription: { is: { status: { in: [SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED] } } } },
      { subscription: { is: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }, endsAt: { lte: now } } } },
    ] };
    const filters: Prisma.OrganizationWhereInput[] = [];
    if (query.search) {
      filters.push({ OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { slug: { contains: query.search, mode: 'insensitive' } },
      ] });
    }
    if (query.plan === SubscriptionPlan.FREE) {
      filters.push(effectiveFreeFilter);
    } else if (query.plan) {
      filters.push({ subscription: { is: {
        plan: query.plan,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] },
        endsAt: { gt: now },
      } } });
    }
    if (query.status === 'ACTIVE') filters.push({ subscription: { is: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }, endsAt: { gt: now } } } });
    if (query.status === 'EXPIRING') filters.push({ subscription: { is: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }, endsAt: { gt: now, lte: sevenDays } } } });
    if (query.status === 'EXPIRED') filters.push({ subscription: { is: { OR: [
      { status: { in: [SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED] } },
      { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }, endsAt: { lte: now } },
    ] } } });
    if (query.status === 'FREE') filters.push(effectiveFreeFilter);
    const where: Prisma.OrganizationWhereInput = filters.length ? { AND: filters } : {};

    const [total, items] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true, name: true, slug: true, createdAt: true,
          _count: { select: { memberships: { where: { isActive: true, user: { isActive: true } } }, branches: { where: { isActive: true } } } },
          subscription: { select: {
            plan: true, billingCycle: true, status: true, startsAt: true, endsAt: true, autoRenew: true,
            orders: { where: { status: SubscriptionOrderStatus.PAID }, orderBy: { paidAt: 'desc' }, take: 1, select: { provider: true } },
          } },
          subscriptionOrders: {
            where: { status: SubscriptionOrderStatus.PAID },
            orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }], take: 1,
            select: { payableAmount: true, currency: true, paidAt: true, plan: true, provider: true },
          },
        },
      }),
    ]);

    res.json({
      data: {
        page: query.page, limit: query.limit, total, pages: Math.max(1, Math.ceil(total / query.limit)),
        items: items.map((item) => ({
          id: item.id, name: item.name, slug: item.slug, createdAt: item.createdAt,
          activeMemberships: item._count.memberships, activeBranches: item._count.branches,
          subscription: item.subscription ? {
            plan: item.subscription.plan, billingCycle: item.subscription.billingCycle, status: item.subscription.status,
            startsAt: item.subscription.startsAt, endsAt: item.subscription.endsAt, autoRenew: item.subscription.autoRenew,
            latestPaidProvider: item.subscription.orders[0]?.provider ?? null,
          } : null,
          ...effectiveSubscription(item.subscription ? { ...item.subscription, latestPaidProvider: item.subscription.orders[0]?.provider ?? null } : null, now),
          lastPaidOrder: item.subscriptionOrders[0] ? {
            amount: item.subscriptionOrders[0].payableAmount.toNumber(),
            currency: item.subscriptionOrders[0].currency,
            paidAt: item.subscriptionOrders[0].paidAt,
            plan: item.subscriptionOrders[0].plan,
            provider: item.subscriptionOrders[0].provider,
          } : null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    const query = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
      search: z.string().trim().max(100).optional(),
      status: orderStatusSchema.optional(),
      provider: providerSchema.optional(),
      period: periodSchema.default('12m'),
    }).parse(req.query);
    const now = new Date();
    const from = getPlatformAdminPeriodStart(query.period as PlatformAdminPeriod, now);
    const where: Prisma.SubscriptionOrderWhereInput = { createdAt: { gte: from, lte: now } };
    if (query.status) where.status = query.status;
    if (query.provider) where.provider = query.provider;
    if (query.search) {
      where.OR = [
        { orderNumber: { contains: query.search, mode: 'insensitive' } },
        { organization: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
        { organization: { is: { slug: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }
    const [total, items] = await Promise.all([
      prisma.subscriptionOrder.count({ where }),
      prisma.subscriptionOrder.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit,
        select: {
          id: true, orderNumber: true, plan: true, billingCycle: true, provider: true, status: true,
          regularAmount: true, discountPercent: true, discountAmount: true, payableAmount: true, currency: true,
          paidAt: true, expiresAt: true, createdAt: true,
          organization: { select: { id: true, name: true, slug: true } },
        },
      }),
    ]);
    res.json({
      data: {
        page: query.page, limit: query.limit, total, pages: Math.max(1, Math.ceil(total / query.limit)),
        items: items.map((item) => ({
          ...item, regularAmount: item.regularAmount.toNumber(), discountAmount: item.discountAmount.toNumber(), payableAmount: item.payableAmount.toNumber(),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

import { ExpenseCategory, ExpensePaymentMethod, OrgRole, PaymentStatus, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { resolveBranchId } from '../lib/branch-scope.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
const financeRoles = requirePermission('expenses.access');
const receivedStatuses = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID];

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Sana YYYY-MM-DD formatida bo‘lishi kerak.');

const overviewQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
  q: z.string().trim().max(100).optional(),
  category: z.nativeEnum(ExpenseCategory).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).superRefine((value, context) => {
  if (value.from > value.to) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.' });
  }
  const days = (Date.parse(`${value.to}T00:00:00.000Z`) - Date.parse(`${value.from}T00:00:00.000Z`)) / 86_400_000 + 1;
  if (days > 366) {
    context.addIssue({ code: 'custom', path: ['from'], message: 'Hisobot oralig‘i 366 kundan oshmasligi kerak.' });
  }
});

// Keep this as a separate schema because overviewQuerySchema has
// object-level refinements and cannot be safely narrowed after creation.
const branchComparisonQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
}).superRefine((value, context) => {
  if (value.from > value.to) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.' });
  }
  const days = (Date.parse(`${value.to}T00:00:00.000Z`) - Date.parse(`${value.from}T00:00:00.000Z`)) / 86_400_000 + 1;
  if (days > 366) {
    context.addIssue({ code: 'custom', path: ['from'], message: 'Hisobot oralig‘i 366 kundan oshmasligi kerak.' });
  }
});

const createExpenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory),
  description: z.string().trim().min(2).max(180),
  vendor: z.string().trim().max(120).optional().or(z.literal('')),
  amount: z.coerce.number().finite().positive().max(999_999_999_999.99),
  method: z.nativeEnum(ExpensePaymentMethod).default(ExpensePaymentMethod.CASH),
  spentAt: dateSchema,
  note: z.string().trim().max(600).optional().or(z.literal('')),
  repeatMonthly: z.boolean().optional().default(false),
});
const updateExpenseSchema = createExpenseSchema.omit({ repeatMonthly: true }).partial().refine((value) => Object.keys(value).length > 0, {
  message: 'Kamida bitta maydonni o‘zgartiring.',
});

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year), month: Number(values.month), day: Number(values.day),
    hour: Number(values.hour), minute: Number(values.minute), second: Number(values.second),
  };
}

function localMidnightToUtc(date: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day);
  const localParts = getZonedParts(new Date(utcGuess), timeZone);
  const representedUtc = Date.UTC(localParts.year, localParts.month - 1, localParts.day, localParts.hour, localParts.minute, localParts.second);
  return new Date(utcGuess - (representedUtc - utcGuess));
}

function money(value: Prisma.Decimal | number | null | undefined) {
  if (value == null) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

function localDateKey(value: Date, timeZone: string) {
  const parts = getZonedParts(value, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function serializeExpense<T extends { amount: Prisma.Decimal; spentAt: Date }>(item: T, timeZone: string) {
  return { ...item, amount: money(item.amount), spentDate: localDateKey(item.spentAt, timeZone) };
}

function nextMonthlyDateKey(currentKey: string, dayOfMonth: number) {
  const [year, month] = currentKey.split('-').map(Number);
  const nextMonthStart = new Date(Date.UTC(year, month, 1));
  const nextYear = nextMonthStart.getUTCFullYear();
  const nextMonth = nextMonthStart.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const day = Math.min(dayOfMonth, lastDay);
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

async function materializeDueRecurringExpenses(organizationId: string, branchId: string | null, timeZone: string) {
  const todayKey = localDateKey(new Date(), timeZone);
  const todayStart = localMidnightToUtc(todayKey, timeZone);
  const rules = await prisma.expenseRecurringRule.findMany({
    where: {
      organizationId,
      isActive: true,
      nextOccurrenceAt: { lte: todayStart },
      ...(branchId ? { branchId } : {}),
    },
    take: 100,
  });

  for (const rule of rules) {
    const dueDates: string[] = [];
    let currentKey = localDateKey(rule.nextOccurrenceAt, timeZone);
    while (currentKey <= todayKey && dueDates.length < 36) {
      dueDates.push(currentKey);
      currentKey = nextMonthlyDateKey(currentKey, rule.dayOfMonth);
    }
    if (!dueDates.length) continue;

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.expenseRecurringRule.updateMany({
        where: { id: rule.id, isActive: true, nextOccurrenceAt: rule.nextOccurrenceAt },
        data: { nextOccurrenceAt: localMidnightToUtc(currentKey, timeZone) },
      });
      if (claimed.count !== 1) return;
      await tx.expense.createMany({
        data: dueDates.map((date) => ({
          organizationId: rule.organizationId,
          branchId: rule.branchId,
          createdById: rule.createdById,
          category: rule.category,
          description: rule.description,
          vendor: rule.vendor,
          amount: rule.amount,
          currency: rule.currency,
          method: rule.method,
          spentAt: localMidnightToUtc(date, timeZone),
          recurringRuleId: rule.id,
          note: 'Oylik takrorlanuvchi xarajat avtomatik yaratildi.',
        })),
        skipDuplicates: true,
      });
    });
  }
}

router.get('/branch-comparison', financeRoles, async (req, res, next) => {
  try {
    const query = branchComparisonQuerySchema.parse(req.query);
    const { organizationId, branchId, role } = req.auth!;
    const compareAllBranches = role === OrgRole.OWNER;
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true, currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const start = localMidnightToUtc(query.from, organization.timezone);
    const end = localMidnightToUtc(addDays(query.to, 1), organization.timezone);
    const branches = await prisma.branch.findMany({
      where: { organizationId, isActive: true, ...(!compareAllBranches && branchId ? { id: branchId } : {}) },
      orderBy: { name: 'asc' }, select: { id: true, name: true }, take: 100,
    });
    if (!branches.length) throw new HttpError(404, 'Hisobot uchun faol filial topilmadi.', 'BRANCHES_NOT_FOUND');
    const rows = await Promise.all(branches.map(async (branch) => {
      const [payments, expenses, payroll] = await Promise.all([
        prisma.payment.aggregate({ where: { organizationId, status: { in: receivedStatuses }, currency: organization.currency, paidAt: { gte: start, lt: end }, student: { branchId: branch.id } }, _sum: { amount: true }, _count: { _all: true } }),
        prisma.expense.aggregate({ where: { organizationId, branchId: branch.id, currency: organization.currency, spentAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: { _all: true } }),
        prisma.expense.aggregate({ where: { organizationId, branchId: branch.id, currency: organization.currency, category: ExpenseCategory.SALARIES, spentAt: { gte: start, lt: end } }, _sum: { amount: true } }),
      ]);
      const revenue = money(payments._sum.amount); const expenseTotal = money(expenses._sum.amount);
      return { branchId: branch.id, branchName: branch.name, revenue, expenses: expenseTotal, payrollExpenses: money(payroll._sum.amount), netProfit: revenue - expenseTotal, paymentCount: payments._count._all, expenseCount: expenses._count._all };
    }));
    const unassigned = compareAllBranches ? await prisma.expense.aggregate({ where: { organizationId, branchId: null, currency: organization.currency, spentAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: { _all: true } }) : { _sum: { amount: null }, _count: { _all: 0 } };
    res.json({ data: {
      from: query.from, to: query.to, currency: organization.currency,
      branches: rows,
      totals: rows.reduce((total, row) => ({ revenue: total.revenue + row.revenue, expenses: total.expenses + row.expenses, netProfit: total.netProfit + row.netProfit, paymentCount: total.paymentCount + row.paymentCount, expenseCount: total.expenseCount + row.expenseCount }), { revenue: 0, expenses: 0, netProfit: 0, paymentCount: 0, expenseCount: 0 }),
      unassignedExpenses: { amount: money(unassigned._sum.amount), count: unassigned._count._all },
      scope: compareAllBranches ? 'ALL_BRANCHES' : 'BRANCH',
    } });
  } catch (error) { next(error); }
});

router.get('/overview', financeRoles, async (req, res, next) => {
  try {
    const query = overviewQuerySchema.parse(req.query);
    const { organizationId, branchId } = req.auth!;
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { timezone: true, currency: true },
    });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');

    await materializeDueRecurringExpenses(organizationId, branchId, organization.timezone);
    const start = localMidnightToUtc(query.from, organization.timezone);
    const end = localMidnightToUtc(addDays(query.to, 1), organization.timezone);
    const baseWhere: Prisma.ExpenseWhereInput = {
      organizationId,
      ...(branchId ? { branchId } : {}),
      spentAt: { gte: start, lt: end },
      currency: organization.currency,
    };
    const listWhere: Prisma.ExpenseWhereInput = {
      organizationId,
      ...(branchId ? { branchId } : {}),
      spentAt: { gte: start, lt: end },
      ...(query.category ? { category: query.category } : {}),
      ...(query.q ? {
        OR: [
          { description: { contains: query.q, mode: 'insensitive' } },
          { vendor: { contains: query.q, mode: 'insensitive' } },
          { note: { contains: query.q, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const paymentWhere: Prisma.PaymentWhereInput = {
      organizationId,
      status: { in: receivedStatuses },
      currency: organization.currency,
      paidAt: { gte: start, lt: end },
      ...(branchId ? { student: { branchId } } : {}),
    };

    const [expenseAggregate, categoryRows, items, total, paymentAggregate, paymentCount, recurringRules] = await Promise.all([
      prisma.expense.aggregate({ where: baseWhere, _sum: { amount: true }, _count: { _all: true } }),
      prisma.expense.groupBy({
        by: ['category'], where: baseWhere,
        _sum: { amount: true }, _count: { _all: true },
        orderBy: { _sum: { amount: 'desc' } },
      }),
      prisma.expense.findMany({
        where: listWhere,
        orderBy: [{ spentAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          branch: { select: { id: true, name: true } },
          createdBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.expense.count({ where: listWhere }),
      prisma.payment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
      prisma.payment.count({ where: paymentWhere }),
      prisma.expenseRecurringRule.findMany({
        where: { organizationId, isActive: true, ...(branchId ? { branchId } : {}) },
        orderBy: [{ nextOccurrenceAt: 'asc' }, { createdAt: 'desc' }],
        select: { id: true, category: true, description: true, vendor: true, amount: true, currency: true, method: true, nextOccurrenceAt: true, branch: { select: { id: true, name: true } } },
        take: 100,
      }),
    ]);

    const revenue = money(paymentAggregate._sum.amount);
    const expenses = money(expenseAggregate._sum.amount);
    res.json({
      data: {
        from: query.from,
        to: query.to,
        currency: organization.currency,
        summary: {
          revenue,
          expenses,
          netProfit: revenue - expenses,
          expenseCount: expenseAggregate._count._all,
          paymentCount,
        },
        recurringRules: recurringRules.map((item) => ({ ...item, amount: money(item.amount), nextOccurrenceDate: localDateKey(item.nextOccurrenceAt, organization.timezone) })),
        categories: categoryRows.map((item) => ({
          category: item.category,
          amount: money(item._sum.amount),
          count: item._count._all,
        })),
        items: items.map((item) => serializeExpense(item, organization.timezone)),
        meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
      },
    });
  } catch (error) { next(error); }
});

router.post('/', financeRoles, async (req, res, next) => {
  try {
    const body = createExpenseSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const userId = req.auth!.userId;
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true, currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const todayKey = localDateKey(new Date(), organization.timezone);
    if (body.spentAt > todayKey) throw new HttpError(400, 'Kelajak sanasiga xarajat kiritib bo‘lmaydi. Xarajat amalga oshgan sanani tanlang.', 'FUTURE_EXPENSE_DATE');
    const effectiveBranchId = await resolveBranchId(organizationId, req.auth!.branchId);
    const spentAt = localMidnightToUtc(body.spentAt, organization.timezone);
    const dayOfMonth = Number(body.spentAt.slice(8, 10));
    const created = await prisma.$transaction(async (tx) => {
      const rule = body.repeatMonthly ? await tx.expenseRecurringRule.create({
        data: {
          organizationId,
          branchId: effectiveBranchId,
          createdById: userId,
          category: body.category,
          description: body.description,
          vendor: body.vendor || null,
          amount: new Prisma.Decimal(body.amount.toFixed(2)),
          currency: organization.currency,
          method: body.method,
          dayOfMonth,
          nextOccurrenceAt: localMidnightToUtc(nextMonthlyDateKey(body.spentAt, dayOfMonth), organization.timezone),
        },
        select: { id: true },
      }) : null;
      const item = await tx.expense.create({
        data: {
          organizationId,
          branchId: effectiveBranchId,
          createdById: userId,
          category: body.category,
          description: body.description,
          vendor: body.vendor || null,
          amount: new Prisma.Decimal(body.amount.toFixed(2)),
          currency: organization.currency,
          method: body.method,
          spentAt,
          note: body.note || null,
          recurringRuleId: rule?.id ?? null,
        },
        include: {
          branch: { select: { id: true, name: true } },
          createdBy: { select: { id: true, fullName: true } },
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId, userId, branchId: item.branchId ?? req.auth!.branchId, actorRole: req.auth!.role,
          action: body.repeatMonthly ? 'RECURRING_EXPENSE_CREATED' : 'EXPENSE_CREATED',
          entityType: 'Expense', entityId: item.id,
          metadata: { amount: body.amount, category: body.category, branchId: item.branchId, repeatMonthly: body.repeatMonthly },
        },
      });
      return item;
    });
    res.status(201).json({ data: serializeExpense(created, organization.timezone) });
  } catch (error) { next(error); }
});

router.patch('/:id', financeRoles, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const body = updateExpenseSchema.parse(req.body);
    const { organizationId, branchId, userId } = req.auth!;
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const existing = await prisma.expense.findFirst({
      where: { id, organizationId, ...(branchId ? { branchId } : {}) },
      select: { id: true, payrollId: true },
    });
    if (!existing) throw new HttpError(404, 'Xarajat topilmadi.', 'EXPENSE_NOT_FOUND');
    if (existing.payrollId) throw new HttpError(409, 'Bu xarajat maosh to‘loviga bog‘langan. Uni maoshlar bo‘limidan boshqaring.', 'PAYROLL_EXPENSE_LOCKED');
    if (body.spentAt && body.spentAt > localDateKey(new Date(), organization.timezone)) {
      throw new HttpError(400, 'Kelajak sanasiga xarajat kiritib bo‘lmaydi. Xarajat amalga oshgan sanani tanlang.', 'FUTURE_EXPENSE_DATE');
    }
    const data: Prisma.ExpenseUpdateInput = {
      ...(body.category ? { category: body.category } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.vendor !== undefined ? { vendor: body.vendor || null } : {}),
      ...(body.amount !== undefined ? { amount: new Prisma.Decimal(body.amount.toFixed(2)) } : {}),
      ...(body.method ? { method: body.method } : {}),
      ...(body.spentAt ? { spentAt: localMidnightToUtc(body.spentAt, organization.timezone) } : {}),
      ...(body.note !== undefined ? { note: body.note || null } : {}),
    };
    const updated = await prisma.expense.update({
      where: { id }, data,
      include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
    });
    await prisma.auditLog.create({
      data: { organizationId, userId, branchId: updated.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'EXPENSE_UPDATED', entityType: 'Expense', entityId: id, metadata: { changedFields: Object.keys(body) } },
    });
    res.json({ data: serializeExpense(updated, organization.timezone) });
  } catch (error) { next(error); }
});

router.delete('/recurring/:id', financeRoles, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const { organizationId, branchId, userId } = req.auth!;
    const rule = await prisma.expenseRecurringRule.findFirst({
      where: { id, organizationId, isActive: true, ...(branchId ? { branchId } : {}) },
      select: { id: true, description: true, branchId: true },
    });
    if (!rule) throw new HttpError(404, 'Takrorlanuvchi xarajat topilmadi.', 'RECURRING_EXPENSE_NOT_FOUND');
    await prisma.$transaction([
      prisma.expenseRecurringRule.update({ where: { id }, data: { isActive: false } }),
      prisma.auditLog.create({ data: { organizationId, userId, branchId: rule.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'RECURRING_EXPENSE_STOPPED', entityType: 'ExpenseRecurringRule', entityId: id, metadata: { description: rule.description } } }),
    ]);
    res.json({ data: { id, stopped: true } });
  } catch (error) { next(error); }
});

router.delete('/:id', financeRoles, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const { organizationId, branchId, userId } = req.auth!;
    const existing = await prisma.expense.findFirst({
      where: { id, organizationId, ...(branchId ? { branchId } : {}) },
      select: { id: true, amount: true, category: true, description: true, branchId: true, payrollId: true },
    });
    if (!existing) throw new HttpError(404, 'Xarajat topilmadi.', 'EXPENSE_NOT_FOUND');
    if (existing.payrollId) throw new HttpError(409, 'Bu xarajat maosh to‘loviga bog‘langan. Uni maoshlar bo‘limidan boshqaring.', 'PAYROLL_EXPENSE_LOCKED');
    await prisma.$transaction([
      prisma.auditLog.create({
        data: {
          organizationId, userId, branchId: existing.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'EXPENSE_DELETED', entityType: 'Expense', entityId: id,
          metadata: { amount: money(existing.amount), category: existing.category, description: existing.description, branchId: existing.branchId },
        },
      }),
      prisma.expense.delete({ where: { id } }),
    ]);
    res.json({ data: { id, deleted: true } });
  } catch (error) { next(error); }
});

export default router;

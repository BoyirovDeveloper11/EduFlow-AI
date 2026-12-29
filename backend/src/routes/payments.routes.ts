import { EnrollmentStatus, OrgRole, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const financeRoles = requirePermission('payments.access');
const receivedStatuses = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID];
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Oy YYYY-MM formatida bo‘lishi kerak.');

const listQuerySchema = z.object({
  month: monthSchema.optional(),
  q: z.string().trim().max(100).optional(),
  status: z.nativeEnum(PaymentStatus).optional(),
  method: z.nativeEnum(PaymentMethod).optional(),
  groupId: z.string().cuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const monthQuerySchema = z.object({ month: monthSchema });
const debtsQuerySchema = z.object({ month: monthSchema, q: z.string().trim().max(100).optional(), groupId: z.string().cuid().optional() });
const summaryQuerySchema = z.object({ month: monthSchema.optional(), groupId: z.string().cuid().optional() });
const optionsQuerySchema = z.object({ q: z.string().trim().max(100).optional(), groupId: z.string().cuid().optional() });
const createPaymentSchema = z.object({
  studentId: z.string().cuid(),
  enrollmentId: z.string().cuid(),
  amount: z.coerce.number().finite().positive().max(999_999_999_999.99),
  method: z.nativeEnum(PaymentMethod),
  externalRef: z.string().trim().max(120).optional().or(z.literal('')),
  note: z.string().trim().max(500).optional().or(z.literal('')),
});

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function localMidnightToUtc(year: number, month: number, day: number, timeZone: string) {
  const utcGuess = Date.UTC(year, month - 1, day);
  const localParts = getZonedParts(new Date(utcGuess), timeZone);
  const representedUtc = Date.UTC(
    localParts.year,
    localParts.month - 1,
    localParts.day,
    localParts.hour,
    localParts.minute,
    localParts.second,
  );
  return new Date(utcGuess - (representedUtc - utcGuess));
}

function monthRange(month: string, timeZone: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  return {
    start: localMidnightToUtc(year, monthNumber, 1, timeZone),
    end: localMidnightToUtc(nextYear, nextMonth, 1, timeZone),
  };
}

function currentLocalMonth(timeZone: string) {
  const now = getZonedParts(new Date(), timeZone);
  return `${now.year}-${String(now.month).padStart(2, '0')}`;
}

function monthOrdinal(year: number, month: number) {
  return year * 12 + month - 1;
}

function monthOrdinalFromKey(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number);
  return monthOrdinal(year, month);
}

// A tuition period is charged once for every calendar month from the fee start date
// through the selected month, never beyond the current local month.
function countChargedMonths(billingStartedAt: Date, endedAt: Date | null, selectedMonth: string, timeZone: string) {
  const start = getZonedParts(billingStartedAt, timeZone);
  const currentMonth = currentLocalMonth(timeZone);
  const endOrdinal = Math.min(monthOrdinalFromKey(selectedMonth), monthOrdinalFromKey(currentMonth));
  const startOrdinal = monthOrdinal(start.year, start.month);
  const endedOrdinal = endedAt
    ? (() => {
        const end = getZonedParts(endedAt, timeZone);
        return monthOrdinal(end.year, end.month);
      })()
    : endOrdinal;
  const finalOrdinal = Math.min(endOrdinal, endedOrdinal);
  return Math.max(0, finalOrdinal - startOrdinal + 1);
}

function money(value: Prisma.Decimal | number | null | undefined) {
  if (value == null) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

async function getOrganizationSettings(organizationId: string) {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { timezone: true, currency: true },
  });
  if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
  return organization;
}

// Month overview: income today, income for the selected month, lifetime income,
// expected monthly tuition and the remaining balances for active enrollments.
router.get('/summary', financeRoles, async (req, res, next) => {
  try {
    const { month, groupId } = summaryQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const organization = await getOrganizationSettings(organizationId);
    const selectedMonth = month ?? currentLocalMonth(organization.timezone);
    const selectedRange = monthRange(selectedMonth, organization.timezone);
    const nowParts = getZonedParts(new Date(), organization.timezone);
    const todayStart = localMidnightToUtc(nowParts.year, nowParts.month, nowParts.day, organization.timezone);
    const nextLocalDate = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 1));
    const tomorrowStart = localMidnightToUtc(
      nextLocalDate.getUTCFullYear(),
      nextLocalDate.getUTCMonth() + 1,
      nextLocalDate.getUTCDate(),
      organization.timezone,
    );

    const paymentScope: Prisma.PaymentWhereInput = {
      organizationId,
      status: { in: receivedStatuses },
      currency: organization.currency,
      ...(groupId ? { enrollment: { is: { groupId } } } : {}),
      ...(req.auth!.branchId ? { student: { is: { branchId: req.auth!.branchId } } } : {}),
    };

    const [activeEnrollments, todayTotal, monthTotal, lifetimeTotal, monthCount] = await Promise.all([
      prisma.enrollment.findMany({
        where: {
          organizationId,
          status: EnrollmentStatus.ACTIVE,
          currency: organization.currency,
          ...(groupId ? { groupId } : {}),
          ...(req.auth!.branchId ? { student: { branchId: req.auth!.branchId } } : {}),
          startedAt: { lt: selectedRange.end },
          OR: [{ endedAt: null }, { endedAt: { gte: selectedRange.start } }],
        },
        select: { id: true, monthlyFee: true, currency: true, startedAt: true, billingStartedAt: true, endedAt: true },
      }),
      prisma.payment.aggregate({
        where: { ...paymentScope, paidAt: { gte: todayStart, lt: tomorrowStart } },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: { ...paymentScope, paidAt: { gte: selectedRange.start, lt: selectedRange.end } },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: paymentScope,
        _sum: { amount: true },
      }),
      prisma.payment.count({
        where: { organizationId, currency: organization.currency, ...(groupId ? { enrollment: { is: { groupId } } } : {}), ...(req.auth!.branchId ? { student: { is: { branchId: req.auth!.branchId } } } : {}), paidAt: { gte: selectedRange.start, lt: selectedRange.end } },
      }),
    ]);

    const enrollmentIds = activeEnrollments.map((item) => item.id);
    const billingStartByEnrollment = new Map<string, Date>(
      activeEnrollments.map((item): [string, Date] => [item.id, item.billingStartedAt]),
    );
    const paymentsThroughMonth = enrollmentIds.length
      ? await prisma.payment.findMany({
          where: {
            organizationId,
            enrollmentId: { in: enrollmentIds },
            status: { in: receivedStatuses },
            currency: organization.currency,
            paidAt: { lt: selectedRange.end },
          },
          select: { enrollmentId: true, amount: true, paidAt: true },
        })
      : [];
    const paidMap = new Map<string, number>();
    for (const payment of paymentsThroughMonth) {
      if (!payment.enrollmentId || !payment.paidAt) continue;
      const billingStartedAt = billingStartByEnrollment.get(payment.enrollmentId);
      if (!billingStartedAt || payment.paidAt < billingStartedAt) continue;
      paidMap.set(payment.enrollmentId, (paidMap.get(payment.enrollmentId) ?? 0) + money(payment.amount));
    }

    const billedEnrollments = activeEnrollments
      .map((item) => ({
        ...item,
        monthlyFeeValue: money(item.monthlyFee),
        chargedMonths: countChargedMonths(item.billingStartedAt, item.endedAt, selectedMonth, organization.timezone),
      }))
      .filter((item) => item.chargedMonths > 0);
    const expectedMonthly = billedEnrollments.reduce((sum, item) => sum + item.monthlyFeeValue, 0);
    const unpricedEnrollments = billedEnrollments.filter((item) => item.monthlyFeeValue <= 0).length;
    const outstanding = billedEnrollments.reduce((sum, item) => {
      const cumulativeExpected = item.monthlyFeeValue * item.chargedMonths;
      return sum + Math.max(0, cumulativeExpected - (paidMap.get(item.id) ?? 0));
    }, 0);

    res.json({
      data: {
        month: selectedMonth,
        currency: organization.currency,
        todayReceived: money(todayTotal._sum.amount),
        monthReceived: money(monthTotal._sum.amount),
        lifetimeReceived: money(lifetimeTotal._sum.amount),
        expectedMonthly,
        outstanding,
        activeEnrollments: billedEnrollments.length,
        unpricedEnrollments,
        paymentCount: monthCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Active students and their active enrollments for the payment form.
router.get('/options', financeRoles, async (req, res, next) => {
  try {
    const query = optionsQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const students = await prisma.student.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        archivedAt: null,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        ...(query.groupId ? { enrollments: { some: { organizationId, status: EnrollmentStatus.ACTIVE, groupId: query.groupId } } } : {}),
        ...(query.q ? {
          OR: [
            { fullName: { contains: query.q, mode: 'insensitive' } },
            { phone: { contains: query.q } },
          ],
        } : {}),
      },
      orderBy: { fullName: 'asc' },
      take: 300,
      select: {
        id: true,
        fullName: true,
        phone: true,
        enrollments: {
          where: { organizationId, status: EnrollmentStatus.ACTIVE, ...(query.groupId ? { groupId: query.groupId } : {}) },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            monthlyFee: true,
            currency: true,
            course: { select: { id: true, name: true } },
            group: { select: { id: true, name: true } },
          },
        },
      },
    });

    res.json({
      data: students.map((student) => ({
        ...student,
        enrollments: student.enrollments.map((enrollment) => ({
          ...enrollment,
          monthlyFee: money(enrollment.monthlyFee),
        })),
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Group options used by the finance filters. Includes inactive groups for historical review.
router.get('/groups', financeRoles, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const groups = await prisma.studyGroup.findMany({
      where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      take: 300,
      select: { id: true, name: true, isActive: true, course: { select: { name: true } } },
    });
    res.json({ data: groups });
  } catch (error) {
    next(error);
  }
});

// Outstanding balances accumulate from the enrollment start month through the selected month.
router.get('/debts', financeRoles, async (req, res, next) => {
  try {
    const { month, q, groupId } = debtsQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const organization = await getOrganizationSettings(organizationId);
    const range = monthRange(month, organization.timezone);
    const enrollments = await prisma.enrollment.findMany({
      where: {
        organizationId,
        status: EnrollmentStatus.ACTIVE,
        ...(groupId ? { groupId } : {}),
        startedAt: { lt: range.end },
        OR: [{ endedAt: null }, { endedAt: { gte: range.start } }],
        student: {
          status: 'ACTIVE',
          ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
          ...(q ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
            ],
          } : {}),
        },
      },
      orderBy: [{ student: { fullName: 'asc' } }, { createdAt: 'desc' }],
      select: {
        id: true,
        monthlyFee: true,
        currency: true,
        startedAt: true,
        billingStartedAt: true,
        endedAt: true,
        student: { select: { id: true, fullName: true, phone: true } },
        course: { select: { name: true } },
        group: { select: { id: true, name: true } },
      },
    });

    const ids = enrollments.map((item) => item.id);
    const billingStartByEnrollment = new Map<string, Date>(
      enrollments.map((item): [string, Date] => [item.id, item.billingStartedAt]),
    );
    const receiptsThroughMonth = ids.length
      ? await prisma.payment.findMany({
          where: {
            organizationId,
            enrollmentId: { in: ids },
            status: { in: receivedStatuses },
            paidAt: { lt: range.end },
          },
          select: { enrollmentId: true, amount: true, paidAt: true },
        })
      : [];
    const paidMap = new Map<string, number>();
    const paidThisMonthMap = new Map<string, number>();
    for (const payment of receiptsThroughMonth) {
      if (!payment.enrollmentId || !payment.paidAt) continue;
      const billingStartedAt = billingStartByEnrollment.get(payment.enrollmentId);
      if (!billingStartedAt || payment.paidAt < billingStartedAt) continue;
      const amount = money(payment.amount);
      paidMap.set(payment.enrollmentId, (paidMap.get(payment.enrollmentId) ?? 0) + amount);
      if (payment.paidAt >= range.start) {
        paidThisMonthMap.set(payment.enrollmentId, (paidThisMonthMap.get(payment.enrollmentId) ?? 0) + amount);
      }
    }

    res.json({
      data: enrollments.map((item) => {
        const monthlyFee = money(item.monthlyFee);
        const monthsCharged = countChargedMonths(item.billingStartedAt, item.endedAt, month, organization.timezone);
        const expected = monthlyFee * monthsCharged;
        const paid = paidMap.get(item.id) ?? 0;
        const paidThisMonth = paidThisMonthMap.get(item.id) ?? 0;
        const previousMonthsExpected = monthlyFee * Math.max(0, monthsCharged - 1);
        const carriedForward = Math.max(0, previousMonthsExpected - paid);
        const remaining = Math.max(0, expected - paid);
        return {
          enrollmentId: item.id,
          student: item.student,
          course: item.course,
          group: item.group,
          monthlyFee,
          currency: item.currency,
          monthsCharged,
          expected,
          paid,
          paidThisMonth,
          carriedForward,
          remaining,
          status: monthlyFee <= 0 ? 'UNPRICED' : remaining <= 0 ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID',
        };
      }).filter((item) => item.monthsCharged > 0),
    });
  } catch (error) {
    next(error);
  }
});

// Payment history for the selected month (or all months when month is omitted).
router.get('/', financeRoles, async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const organization = await getOrganizationSettings(organizationId);
    const selectedMonth = query.month;
    const range = selectedMonth ? monthRange(selectedMonth, organization.timezone) : null;
    const where: Prisma.PaymentWhereInput = {
      organizationId,
      ...(range ? { paidAt: { gte: range.start, lt: range.end } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.method ? { method: query.method } : {}),
      ...(query.groupId ? { enrollment: { is: { groupId: query.groupId } } } : {}),
      ...(query.q ? {
        student: {
          OR: [
            { fullName: { contains: query.q, mode: 'insensitive' } },
            { phone: { contains: query.q } },
          ],
          ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        },
      } : (req.auth!.branchId ? { student: { branchId: req.auth!.branchId } } : {})),
    };

    const [items, total] = await prisma.$transaction([
      prisma.payment.findMany({
        where,
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          student: { select: { id: true, fullName: true, phone: true } },
          enrollment: {
            select: {
              id: true,
              monthlyFee: true,
              course: { select: { name: true } },
              group: { select: { id: true, name: true } },
            },
          },
          receivedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.payment.count({ where }),
    ]);

    res.json({
      data: items.map((item) => ({
        ...item,
        amount: money(item.amount),
        enrollment: item.enrollment ? { ...item.enrollment, monthlyFee: money(item.enrollment.monthlyFee) } : null,
      })),
      meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    });
  } catch (error) {
    next(error);
  }
});

// Records money that has actually been received. Partial payments are tracked
// against the selected enrollment's monthly tuition for the payment month.
router.post('/', financeRoles, async (req, res, next) => {
  try {
    const body = createPaymentSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const receiverId = req.auth!.userId;
    const organization = await getOrganizationSettings(organizationId);

    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.student.findFirst({
        where: { id: body.studentId, organizationId, status: 'ACTIVE', ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
        select: { id: true },
      });
      if (!student) throw new HttpError(404, 'O‘quvchi topilmadi.', 'STUDENT_NOT_FOUND');

      const enrollment = await tx.enrollment.findFirst({
        where: {
          id: body.enrollmentId,
          organizationId,
          studentId: body.studentId,
          status: EnrollmentStatus.ACTIVE,
        },
        select: { id: true, monthlyFee: true, currency: true, billingStartedAt: true, endedAt: true },
      });
      if (!enrollment) {
        throw new HttpError(400, 'Tanlangan guruh/kurs ushbu o‘quvchining faol yozuvi emas.', 'INVALID_ENROLLMENT');
      }

      const monthlyFee = money(enrollment.monthlyFee);
      if (monthlyFee <= 0) {
        throw new HttpError(400, 'Ushbu kurs uchun oylik to‘lov belgilanmagan. Avval Guruhlar bo‘limida kurs narxini kiriting.', 'TUITION_NOT_SET');
      }

      const month = currentLocalMonth(organization.timezone);
      const range = monthRange(month, organization.timezone);
      const chargedMonths = countChargedMonths(enrollment.billingStartedAt, enrollment.endedAt, month, organization.timezone);
      if (chargedMonths <= 0) {
        throw new HttpError(400, 'O‘quvchining o‘qish boshlanish sanasi tanlangan hisob davridan keyin.', 'NO_BILLABLE_PERIOD');
      }
      const cumulativeExpected = monthlyFee * chargedMonths;
      const previousPayments = await tx.payment.aggregate({
        where: {
          organizationId,
          enrollmentId: enrollment.id,
          status: { in: receivedStatuses },
          currency: enrollment.currency,
          paidAt: { gte: enrollment.billingStartedAt, lt: range.end },
        },
        _sum: { amount: true },
      });
      const receivedBefore = money(previousPayments._sum.amount);
      const remaining = Math.max(0, cumulativeExpected - receivedBefore);
      if (remaining <= 0) {
        throw new HttpError(409, 'Bu o‘quvchining oldingi oylar va joriy oy bo‘yicha qarzi qolmagan. Yangi to‘lov kiritib bo‘lmaydi.', 'NO_OUTSTANDING_BALANCE');
      }
      if (body.amount > remaining) {
        throw new HttpError(400, `To‘lov summasi jami qolgan qarzdan oshmasligi kerak. Jami qarz: ${Math.round(remaining).toLocaleString('uz-UZ')} so‘m.`, 'PAYMENT_EXCEEDS_BALANCE');
      }

      const paidAt = new Date();
      const receivedSoFar = receivedBefore + body.amount;
      const status: PaymentStatus = receivedSoFar < cumulativeExpected ? PaymentStatus.PARTIALLY_PAID : PaymentStatus.PAID;

      const created = await tx.payment.create({
        data: {
          organizationId,
          studentId: body.studentId,
          enrollmentId: enrollment.id,
          receivedById: receiverId,
          amount: new Prisma.Decimal(body.amount),
          currency: enrollment.currency,
          status,
          method: body.method,
          externalRef: body.externalRef || null,
          note: body.note || null,
          paidAt,
        },
        include: {
          student: { select: { id: true, fullName: true, phone: true } },
          enrollment: {
            select: {
              id: true,
              monthlyFee: true,
              course: { select: { name: true } },
              group: { select: { id: true, name: true } },
            },
          },
          receivedBy: { select: { id: true, fullName: true } },
        },
      });

      return {
        ...created,
        amount: money(created.amount),
        enrollment: created.enrollment ? { ...created.enrollment, monthlyFee: money(created.enrollment.monthlyFee) } : null,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch((transactionError: unknown) => {
      if (transactionError instanceof Prisma.PrismaClientKnownRequestError && transactionError.code === 'P2034') {
        throw new HttpError(409, 'To‘lov boshqa so‘rov bilan bir vaqtda amalga oshirildi. Ma’lumotni yangilab, qayta urinib ko‘ring.', 'PAYMENT_CONFLICT');
      }
      throw transactionError;
    });

    res.status(201).json({ data: result });
  } catch (error) {
    next(error);
  }
});

export default router;

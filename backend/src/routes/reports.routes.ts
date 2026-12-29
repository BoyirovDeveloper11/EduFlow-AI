import {
  AttendanceStatus,
  EnrollmentStatus,
  OrgRole,
  PaymentStatus,
  Prisma,
  StudentStatus,
} from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.use(requirePermission('reports.read'));

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Sana YYYY-MM-DD formatida bo‘lishi kerak.');

const overviewQuerySchema = z.object({
  from: dateSchema,
  to: dateSchema,
  groupId: z.string().cuid().optional(),
  courseId: z.string().cuid().optional(),
  teacherId: z.string().cuid().optional(),
}).superRefine((value, context) => {
  if (value.from > value.to) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.' });
  }
  const days = (Date.parse(`${value.to}T00:00:00.000Z`) - Date.parse(`${value.from}T00:00:00.000Z`)) / 86_400_000 + 1;
  if (days > 366) {
    context.addIssue({ code: 'custom', path: ['from'], message: 'Hisobot oralig‘i 366 kundan oshmasligi kerak.' });
  }
});

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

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

function localMidnightToUtc(date: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number);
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

function monthOrdinal(year: number, month: number) {
  return year * 12 + month - 1;
}

function countChargedMonths(billingStartedAt: Date, endedAt: Date | null, selectedMonth: string, currentMonth: string, timeZone: string) {
  const start = getZonedParts(billingStartedAt, timeZone);
  const [selectedYear, selectedMonthNumber] = selectedMonth.split('-').map(Number);
  const [currentYear, currentMonthNumber] = currentMonth.split('-').map(Number);
  const [endedYear, endedMonth] = endedAt
    ? (() => {
        const parts = getZonedParts(endedAt, timeZone);
        return [parts.year, parts.month];
      })()
    : [selectedYear, selectedMonthNumber];
  const endOrdinal = Math.min(monthOrdinal(selectedYear, selectedMonthNumber), monthOrdinal(currentYear, currentMonthNumber));
  const finalOrdinal = Math.min(endOrdinal, monthOrdinal(endedYear, endedMonth));
  return Math.max(0, finalOrdinal - monthOrdinal(start.year, start.month) + 1);
}

function money(value: Prisma.Decimal | number | null | undefined) {
  if (value == null) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

const receivedStatuses = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID];

router.get('/overview', async (req, res, next) => {
  try {
    const query = overviewQuerySchema.parse(req.query);
    const { organizationId, role, userId } = req.auth!;
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { timezone: true, currency: true },
    });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');

    if (role === OrgRole.TEACHER && query.teacherId && query.teacherId !== userId) {
      throw new HttpError(403, 'O‘qituvchi faqat o‘z guruhlari bo‘yicha hisobot ko‘ra oladi.', 'TEACHER_SCOPE_ONLY');
    }
    const effectiveTeacherId = role === OrgRole.TEACHER ? userId : query.teacherId;
    if (query.teacherId && role !== OrgRole.TEACHER) {
      const teacherMembership = await prisma.membership.findFirst({
        where: { organizationId, userId: query.teacherId, isActive: true, ...(req.auth!.role === OrgRole.OWNER ? {} : { OR: [{ branchId: req.auth!.branchId ?? '__none__' }, { role: OrgRole.OWNER }] }), role: { in: [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER] }, user: { isActive: true } },
        select: { id: true },
      });
      if (!teacherMembership) throw new HttpError(400, 'Tanlangan o‘qituvchi ushbu markazga tegishli emas.', 'INVALID_TEACHER');
    }
    if (query.courseId) {
      const course = await prisma.course.findFirst({ where: { id: query.courseId, organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) }, select: { id: true } });
      if (!course) throw new HttpError(400, 'Tanlangan kurs ushbu markazga tegishli emas.', 'INVALID_COURSE');
    }

    const start = localMidnightToUtc(query.from, organization.timezone);
    const end = localMidnightToUtc(addDays(query.to, 1), organization.timezone);
    // Attendance.sessionDate is a PostgreSQL DATE (not a timestamp), so use UTC midnights.
    const attendanceStart = new Date(`${query.from}T00:00:00.000Z`);
    const attendanceEnd = new Date(`${addDays(query.to, 1)}T00:00:00.000Z`);
    const selectedMonth = query.to.slice(0, 7);
    const currentParts = getZonedParts(new Date(), organization.timezone);
    const currentMonth = `${currentParts.year}-${String(currentParts.month).padStart(2, '0')}`;

    const allGroups = await prisma.studyGroup.findMany({
      where: {
        organizationId,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        ...(role === OrgRole.TEACHER ? { teacherId: userId } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        isActive: true,
        courseId: true,
        teacherId: true,
        course: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        _count: { select: { enrollments: { where: { organizationId, status: EnrollmentStatus.ACTIVE, student: { status: StudentStatus.ACTIVE, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) } } } } },
      },
      take: 500,
    });

    const availableGroups = allGroups.filter((group) =>
      (!query.groupId || group.id === query.groupId)
      && (!query.courseId || group.courseId === query.courseId)
      && (!effectiveTeacherId || group.teacherId === effectiveTeacherId),
    );
    if (query.groupId && !allGroups.some((group) => group.id === query.groupId)) {
      throw new HttpError(404, 'Tanlangan guruh topilmadi yoki ruxsat yo‘q.', 'GROUP_NOT_FOUND');
    }

    const groupIds = availableGroups.map((group) => group.id);
    const scopedEnrollmentWhere: Prisma.EnrollmentWhereInput = {
      organizationId,
      status: EnrollmentStatus.ACTIVE,
      student: { status: StudentStatus.ACTIVE, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      groupId: { in: groupIds },
    };
    const filterUsesGroup = Boolean(query.groupId || query.courseId || effectiveTeacherId);
    const studentEnrollmentScope = filterUsesGroup ? { enrollments: { some: scopedEnrollmentWhere } } : {};
    const courseScope = query.courseId ? { courseId: query.courseId } : {};

    const attendanceWhere: Prisma.AttendanceWhereInput = {
      organizationId,
      sessionDate: { gte: attendanceStart, lt: attendanceEnd },
      groupId: { in: groupIds },
    };

    const paymentWhere: Prisma.PaymentWhereInput = {
      organizationId,
      status: { in: receivedStatuses },
      currency: organization.currency,
      paidAt: { gte: start, lt: end },
      enrollment: { is: { groupId: { in: groupIds } } },
    };

    const activeDebtEnrollmentsPromise = prisma.enrollment.findMany({
      where: {
        ...scopedEnrollmentWhere,
        currency: organization.currency,
        startedAt: { lt: end },
        OR: [{ endedAt: null }, { endedAt: { gte: start } }],
      },
      select: { id: true, groupId: true, monthlyFee: true, currency: true, billingStartedAt: true, endedAt: true },
    });

    const [
      totalStudents,
      newStudents,
      activeEnrollments,
      newLeads,
      convertedLeads,
      revenueAggregate,
      paymentCount,
      attendanceByStatus,
      attendanceByDayStatus,
      attendanceByGroupStatus,
      activeDebtEnrollments,
      courses,
    ] = await Promise.all([
      prisma.student.count({
        where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), status: StudentStatus.ACTIVE, ...studentEnrollmentScope },
      }),
      prisma.student.count({
        where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), status: StudentStatus.ACTIVE, joinedAt: { gte: start, lt: end }, ...studentEnrollmentScope },
      }),
      prisma.enrollment.count({ where: scopedEnrollmentWhere }),
      prisma.lead.count({
        where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), createdAt: { gte: start, lt: end }, ...courseScope },
      }),
      prisma.lead.count({
        where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), convertedAt: { gte: start, lt: end, not: null }, ...courseScope },
      }),
      prisma.payment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
      prisma.payment.count({ where: paymentWhere }),
      groupIds.length
        ? prisma.attendance.groupBy({ by: ['status'], where: attendanceWhere, _count: { _all: true } })
        : Promise.resolve([]),
      groupIds.length
        ? prisma.attendance.groupBy({ by: ['sessionDate', 'status'], where: attendanceWhere, _count: { _all: true } })
        : Promise.resolve([]),
      groupIds.length
        ? prisma.attendance.groupBy({ by: ['groupId', 'status'], where: attendanceWhere, _count: { _all: true } })
        : Promise.resolve([]),
      activeDebtEnrollmentsPromise,
      prisma.course.findMany({
        where: {
          organizationId,
          ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
          isActive: true,
          ...(role === OrgRole.TEACHER ? { groups: { some: { organizationId, teacherId: userId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) } } } : {}),
        },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
        take: 300,
      }),
    ]);

    const receivedByStatus = attendanceByStatus.reduce((acc, item) => {
      acc[item.status] = item._count._all;
      return acc;
    }, {} as Record<string, number>);
    const present = receivedByStatus.PRESENT ?? 0;
    const late = receivedByStatus.LATE ?? 0;
    const absent = receivedByStatus.ABSENT ?? 0;
    const excused = receivedByStatus.EXCUSED ?? 0;
    const attendanceDenominator = present + late + absent;
    const attendanceRate = attendanceDenominator > 0 ? Math.round(((present + late) / attendanceDenominator) * 1000) / 10 : 0;

    const enrollmentIds = activeDebtEnrollments.map((item) => item.id);
    const billingStartByEnrollment = new Map<string, Date>(activeDebtEnrollments.map((item) => [item.id, item.billingStartedAt] as const));
    const paymentsThroughEnd = enrollmentIds.length
      ? await prisma.payment.findMany({
          where: {
            organizationId,
            enrollmentId: { in: enrollmentIds },
            status: { in: receivedStatuses },
            currency: organization.currency,
            paidAt: { lt: end },
          },
          select: { enrollmentId: true, amount: true, paidAt: true },
        })
      : [];
    const cumulativePaid = new Map<string, number>();
    for (const payment of paymentsThroughEnd) {
      if (!payment.enrollmentId || !payment.paidAt) continue;
      const billingStartedAt = billingStartByEnrollment.get(payment.enrollmentId);
      if (!billingStartedAt || payment.paidAt < billingStartedAt) continue;
      cumulativePaid.set(payment.enrollmentId, (cumulativePaid.get(payment.enrollmentId) ?? 0) + money(payment.amount));
    }

    const debtByGroup = new Map<string, number>();
    let outstanding = 0;
    let cumulativeExpected = 0;
    let unpricedEnrollments = 0;
    for (const enrollment of activeDebtEnrollments) {
      const monthlyFee = money(enrollment.monthlyFee);
      const chargedMonths = countChargedMonths(enrollment.billingStartedAt, enrollment.endedAt, selectedMonth, currentMonth, organization.timezone);
      if (chargedMonths <= 0) continue;
      if (monthlyFee <= 0) {
        unpricedEnrollments += 1;
        continue;
      }
      const expected = monthlyFee * chargedMonths;
      const balance = Math.max(0, expected - (cumulativePaid.get(enrollment.id) ?? 0));
      cumulativeExpected += expected;
      outstanding += balance;
      if (enrollment.groupId) debtByGroup.set(enrollment.groupId, (debtByGroup.get(enrollment.groupId) ?? 0) + balance);
    }

    const paymentTrendRows = groupIds.length
      ? await prisma.$queryRaw<Array<{ day: string; amount: Prisma.Decimal; count: number }>>(Prisma.sql`
          SELECT
            TO_CHAR((p."paidAt" AT TIME ZONE ${organization.timezone})::date, 'YYYY-MM-DD') AS "day",
            COALESCE(SUM(p."amount"), 0) AS "amount",
            COUNT(*)::int AS "count"
          FROM "Payment" p
          INNER JOIN "Enrollment" e ON e."id" = p."enrollmentId"
          WHERE p."organizationId" = ${organizationId}
            AND p."status" IN ('PAID'::"PaymentStatus", 'PARTIALLY_PAID'::"PaymentStatus")
            AND p."currency" = ${organization.currency}
            AND p."paidAt" >= ${start}
            AND p."paidAt" < ${end}
            AND e."groupId" IN (${Prisma.join(groupIds)})
          GROUP BY 1
          ORDER BY 1
        `)
      : [];

    const paymentByGroupRows = groupIds.length
      ? await prisma.$queryRaw<Array<{ groupId: string; amount: Prisma.Decimal }>>(Prisma.sql`
          SELECT e."groupId" AS "groupId", COALESCE(SUM(p."amount"), 0) AS "amount"
          FROM "Payment" p
          INNER JOIN "Enrollment" e ON e."id" = p."enrollmentId"
          WHERE p."organizationId" = ${organizationId}
            AND p."status" IN ('PAID'::"PaymentStatus", 'PARTIALLY_PAID'::"PaymentStatus")
            AND p."currency" = ${organization.currency}
            AND p."paidAt" >= ${start}
            AND p."paidAt" < ${end}
            AND e."groupId" IN (${Prisma.join(groupIds)})
          GROUP BY e."groupId"
        `)
      : [];

    const paymentByGroup = new Map<string, number>(paymentByGroupRows.map((item) => [item.groupId, money(item.amount)] as const));
    const attendanceByGroup = new Map<string, Record<string, number>>();
    for (const item of attendanceByGroupStatus) {
      const current = attendanceByGroup.get(item.groupId) ?? {};
      current[item.status] = item._count._all;
      attendanceByGroup.set(item.groupId, current);
    }

    const attendanceTrend = new Map<string, { total: number; present: number }>();
    for (const item of attendanceByDayStatus) {
      const day = item.sessionDate.toISOString().slice(0, 10);
      const current = attendanceTrend.get(day) ?? { total: 0, present: 0 };
      current.total += item._count._all;
      if (item.status === AttendanceStatus.PRESENT || item.status === AttendanceStatus.LATE) current.present += item._count._all;
      attendanceTrend.set(day, current);
    }
    const paymentTrend = new Map<string, { amount: number; count: number }>(paymentTrendRows.map((item) => [item.day, { amount: money(item.amount), count: item.count }] as const));
    const trend: Array<{ date: string; revenue: number; paymentCount: number; attendanceCount: number; attendedCount: number }> = [];
    for (let date = query.from; date <= query.to; date = addDays(date, 1)) {
      const income = paymentTrend.get(date);
      const attendance = attendanceTrend.get(date);
      trend.push({
        date,
        revenue: income?.amount ?? 0,
        paymentCount: income?.count ?? 0,
        attendanceCount: attendance?.total ?? 0,
        attendedCount: attendance?.present ?? 0,
      });
    }

    const groups = availableGroups.map((group) => {
      const attendance = attendanceByGroup.get(group.id) ?? {};
      const groupPresent = attendance.PRESENT ?? 0;
      const groupLate = attendance.LATE ?? 0;
      const groupAbsent = attendance.ABSENT ?? 0;
      const groupDenominator = groupPresent + groupLate + groupAbsent;
      return {
        id: group.id,
        name: group.name,
        courseName: group.course.name,
        teacherName: group.teacher?.fullName ?? 'Biriktirilmagan',
        isActive: group.isActive,
        activeStudents: group._count.enrollments,
        revenue: paymentByGroup.get(group.id) ?? 0,
        outstanding: debtByGroup.get(group.id) ?? 0,
        attendanceCount: groupDenominator + (attendance.EXCUSED ?? 0),
        attendanceRate: groupDenominator > 0 ? Math.round(((groupPresent + groupLate) / groupDenominator) * 1000) / 10 : 0,
      };
    }).sort((a, b) => b.revenue - a.revenue || b.activeStudents - a.activeStudents);

    const filterGroups = allGroups.map((group) => ({
      id: group.id,
      name: group.name,
      courseId: group.courseId,
      courseName: group.course.name,
      teacherId: group.teacher?.id ?? null,
      teacherName: group.teacher?.fullName ?? null,
      isActive: group.isActive,
    }));
    const teachers = [...new Map(allGroups
      .filter((group) => group.teacher)
      .map((group) => [group.teacher!.id, { id: group.teacher!.id, fullName: group.teacher!.fullName }] as const)).values()]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz'));

    res.json({
      data: {
        from: query.from,
        to: query.to,
        currency: organization.currency,
        cards: {
          activeStudents: totalStudents,
          newStudents,
          activeGroups: availableGroups.filter((group) => group.isActive).length,
          activeEnrollments,
          newLeads,
          convertedLeads,
          revenue: money(revenueAggregate._sum.amount),
          paymentCount,
          outstanding,
          cumulativeExpected,
          unpricedEnrollments,
        },
        attendance: {
          present,
          late,
          absent,
          excused,
          total: present + late + absent + excused,
          rate: attendanceRate,
        },
        trend,
        groups,
        filters: {
          groups: filterGroups,
          courses,
          teachers,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

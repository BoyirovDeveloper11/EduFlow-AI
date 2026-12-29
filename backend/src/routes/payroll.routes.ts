import {
  ExpenseCategory,
  ExpensePaymentMethod,
  EnrollmentStatus,
  OrgRole,
  PaymentStatus,
  Prisma,
  TeacherPayrollStatus,
  TeacherSalaryType,
} from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const payrollAccess = requirePermission('payroll.read');
const writablePayrollAccess = requirePermission('payroll.manage');
const assignableTeacherRoles = [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER] as const;
const rateBasedSalaryTypes: TeacherSalaryType[] = [TeacherSalaryType.HOURLY, TeacherSalaryType.PER_LESSON, TeacherSalaryType.PER_STUDENT, TeacherSalaryType.REVENUE_PERCENT, TeacherSalaryType.BASE_PLUS_PERCENT];
const receivedPaymentStatuses: PaymentStatus[] = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID];
const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Davr YYYY-MM formatida bo‘lishi kerak.');
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Sana YYYY-MM-DD formatida bo‘lishi kerak.');

const salaryProfileSchema = z.object({
  salaryType: z.nativeEnum(TeacherSalaryType),
  monthlyAmount: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
  rate: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
  baseAmount: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
}).superRefine((value, context) => {
  const positiveRate = value.rate !== undefined && value.rate > 0;
  if (value.salaryType === TeacherSalaryType.FIXED_MONTHLY && !(value.monthlyAmount && value.monthlyAmount > 0)) {
    context.addIssue({ code: 'custom', path: ['monthlyAmount'], message: 'Oylik maosh 0 dan katta bo‘lishi kerak.' });
  }
  if (([TeacherSalaryType.HOURLY, TeacherSalaryType.PER_LESSON, TeacherSalaryType.PER_STUDENT] as TeacherSalaryType[]).includes(value.salaryType) && !positiveRate) {
    context.addIssue({ code: 'custom', path: ['rate'], message: 'Stavka 0 dan katta bo‘lishi kerak.' });
  }
  if (([TeacherSalaryType.REVENUE_PERCENT, TeacherSalaryType.BASE_PLUS_PERCENT] as TeacherSalaryType[]).includes(value.salaryType) && (!positiveRate || (value.rate ?? 0) > 100)) {
    context.addIssue({ code: 'custom', path: ['rate'], message: 'Foiz 0 dan katta va 100 dan oshmasligi kerak.' });
  }
  if (value.salaryType === TeacherSalaryType.BASE_PLUS_PERCENT && !(value.baseAmount && value.baseAmount > 0)) {
    context.addIssue({ code: 'custom', path: ['baseAmount'], message: 'Asosiy maosh 0 dan katta bo‘lishi kerak.' });
  }
});

const adjustmentSchema = z.object({
  bonus: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
  deduction: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
  note: z.string().trim().max(600).optional().or(z.literal('')),
}).refine((value) => Object.keys(value).length > 0, { message: 'Kamida bitta maydon kiriting.' });

const paySchema = z.object({
  method: z.nativeEnum(ExpensePaymentMethod),
  paidDate: dateSchema.optional(),
  note: z.string().trim().max(600).optional().or(z.literal('')),
});

function periodBounds(period: string) {
  const [year, month] = period.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startKey = `${period}-01`;
  const endKey = `${period}-${String(lastDay).padStart(2, '0')}`;
  const nextMonth = new Date(Date.UTC(year, month, 1));
  const nextStartKey = `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, '0')}-01`;
  return {
    startKey,
    endKey,
    nextStartKey,
    startDate: new Date(`${startKey}T00:00:00.000Z`),
    endDate: new Date(`${endKey}T00:00:00.000Z`),
    endExclusiveDate: new Date(`${nextStartKey}T00:00:00.000Z`),
  };
}

function localMidnightToUtc(date: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(utcGuess));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const representedUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
  return new Date(utcGuess - (representedUtc - utcGuess));
}

function decimal(value: number) {
  return new Prisma.Decimal(value.toFixed(2));
}

function toNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value == null) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

function decimalRound(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

type GroupScheduleSlot = { day: number; startTime: string; endTime: string };
function scheduledHours(scheduleValue: Prisma.JsonValue | null, date: Date) {
  if (!Array.isArray(scheduleValue)) return 0;
  const weekday = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
  const slot = (scheduleValue as unknown as GroupScheduleSlot[]).find((item) => item && item.day === weekday);
  if (!slot || typeof slot.startTime !== 'string' || typeof slot.endTime !== 'string') return 0;
  const [startHour, startMinute] = slot.startTime.split(':').map(Number);
  const [endHour, endMinute] = slot.endTime.split(':').map(Number);
  const minutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
  return minutes > 0 ? minutes / 60 : 0;
}

function serializeProfile(profile: {
  id: string; salaryType: TeacherSalaryType; currency: string; monthlyAmount: Prisma.Decimal | null;
  rate: Prisma.Decimal | null; baseAmount: Prisma.Decimal | null; isActive: boolean;
  createdAt: Date; updatedAt: Date;
}) {
  return {
    ...profile,
    monthlyAmount: profile.monthlyAmount ? toNumber(profile.monthlyAmount) : null,
    rate: profile.rate ? toNumber(profile.rate) : null,
    baseAmount: profile.baseAmount ? toNumber(profile.baseAmount) : null,
  };
}

function serializePayroll(payroll: any) {
  return {
    ...payroll,
    rateSnapshot: payroll.rateSnapshot ? toNumber(payroll.rateSnapshot) : null,
    baseAmount: toNumber(payroll.baseAmount),
    calculatedAmount: toNumber(payroll.calculatedAmount),
    bonus: toNumber(payroll.bonus),
    deduction: toNumber(payroll.deduction),
    totalAmount: toNumber(payroll.totalAmount),
  };
}

async function getEligibleMemberships(organizationId: string, branchId: string | null) {
  return prisma.membership.findMany({
    where: {
      organizationId,
      isActive: true,
      user: { isActive: true },
      AND: [
        {
          OR: [
            { role: OrgRole.TEACHER },
            { user: { taughtGroups: { some: { organizationId, ...(branchId ? { branchId } : {}) } } } },
          ],
        },
        ...(branchId ? [{ OR: [{ branchId }, { role: OrgRole.OWNER }] }] : []),
      ],
    },
    orderBy: { user: { fullName: 'asc' } },
    select: {
      id: true,
      role: true,
      branchId: true,
      user: { select: { id: true, fullName: true, email: true } },
    },
    take: 1000,
  });
}

router.get('/overview', payrollAccess, async (req, res, next) => {
  try {
    const period = periodSchema.parse(req.query.period);
    const { organizationId, branchId } = req.auth!;
    const bounds = periodBounds(period);
    const scopeKey = branchId ?? 'ALL';
    const [organization, memberships, profiles, payrolls] = await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true, timezone: true } }),
      getEligibleMemberships(organizationId, branchId),
      prisma.teacherSalaryProfile.findMany({ where: { organizationId, isActive: true } }),
      prisma.teacherPayroll.findMany({
        where: { organizationId, periodStart: bounds.startDate, scopeKey },
        orderBy: [{ status: 'asc' }, { teacherName: 'asc' }],
        include: {
          teacher: { select: { id: true, fullName: true, email: true } },
          branch: { select: { id: true, name: true } },
          approvedBy: { select: { id: true, fullName: true } },
          paidBy: { select: { id: true, fullName: true } },
          expense: { select: { id: true } },
        },
      }),
    ]);
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));
    const teachers = memberships.map((membership) => ({
      id: membership.user.id,
      fullName: membership.user.fullName,
      email: membership.user.email,
      role: membership.role,
      branchId: membership.branchId,
      profile: profileMap.has(membership.user.id) ? serializeProfile(profileMap.get(membership.user.id)!) : null,
    }));
    const serializedPayrolls = payrolls.map(serializePayroll);
    const summary = {
      teacherCount: teachers.length,
      configuredCount: teachers.filter((teacher) => teacher.profile).length,
      draftCount: payrolls.filter((item) => item.status === TeacherPayrollStatus.DRAFT).length,
      approvedCount: payrolls.filter((item) => item.status === TeacherPayrollStatus.APPROVED).length,
      paidCount: payrolls.filter((item) => item.status === TeacherPayrollStatus.PAID).length,
      draftTotal: payrolls.filter((item) => item.status === TeacherPayrollStatus.DRAFT && item.currency === organization.currency).reduce((sum, item) => sum + toNumber(item.totalAmount), 0),
      approvedTotal: payrolls.filter((item) => item.status === TeacherPayrollStatus.APPROVED && item.currency === organization.currency).reduce((sum, item) => sum + toNumber(item.totalAmount), 0),
      paidTotal: payrolls.filter((item) => item.status === TeacherPayrollStatus.PAID && item.currency === organization.currency).reduce((sum, item) => sum + toNumber(item.totalAmount), 0),
    };
    res.json({ data: { period, currency: organization.currency, teachers, payrolls: serializedPayrolls, summary } });
  } catch (error) { next(error); }
});

router.put('/profiles/:teacherId', writablePayrollAccess, async (req, res, next) => {
  try {
    const teacherId = z.string().cuid().parse(req.params.teacherId);
    const body = salaryProfileSchema.parse(req.body);
    const { organizationId, branchId, userId } = req.auth!;
    const membership = await prisma.membership.findFirst({
      where: {
        organizationId, userId: teacherId, isActive: true, user: { isActive: true },
        role: { in: [...assignableTeacherRoles] },
        ...(branchId ? { OR: [{ branchId }, { role: OrgRole.OWNER }] } : {}),
      },
      select: { id: true, user: { select: { fullName: true } } },
    });
    if (!membership) throw new HttpError(404, 'O‘qituvchi topilmadi yoki ushbu filialga biriktirilmagan.', 'TEACHER_NOT_FOUND');

    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const profile = await prisma.teacherSalaryProfile.upsert({
      where: { organizationId_userId: { organizationId, userId: teacherId } },
      create: {
        organizationId, userId: teacherId, salaryType: body.salaryType, currency: organization.currency,
        monthlyAmount: body.salaryType === TeacherSalaryType.FIXED_MONTHLY ? decimal(body.monthlyAmount ?? 0) : null,
        rate: rateBasedSalaryTypes.includes(body.salaryType) ? decimal(body.rate ?? 0) : null,
        baseAmount: body.salaryType === TeacherSalaryType.BASE_PLUS_PERCENT ? decimal(body.baseAmount ?? 0) : null,
      },
      update: {
        salaryType: body.salaryType,
        currency: organization.currency,
        monthlyAmount: body.salaryType === TeacherSalaryType.FIXED_MONTHLY ? decimal(body.monthlyAmount ?? 0) : null,
        rate: rateBasedSalaryTypes.includes(body.salaryType) ? decimal(body.rate ?? 0) : null,
        baseAmount: body.salaryType === TeacherSalaryType.BASE_PLUS_PERCENT ? decimal(body.baseAmount ?? 0) : null,
        isActive: true,
      },
    });
    await prisma.auditLog.create({ data: { organizationId, userId, branchId: req.auth!.branchId, actorRole: req.auth!.role, action: 'TEACHER_SALARY_PROFILE_SAVED', entityType: 'TeacherSalaryProfile', entityId: profile.id, metadata: { teacherId, salaryType: body.salaryType } } });
    res.json({ data: { teacherId, teacherName: membership.user.fullName, profile: serializeProfile(profile) } });
  } catch (error) { next(error); }
});

router.post('/calculate', writablePayrollAccess, async (req, res, next) => {
  try {
    const body = z.object({ period: periodSchema }).parse(req.body);
    const { organizationId, branchId, userId } = req.auth!;
    const bounds = periodBounds(body.period);
    const scopeKey = branchId ?? 'ALL';
    const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true, timezone: true } });
    if (!org) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const memberships = await getEligibleMemberships(organizationId, branchId);
    const eligibleIds = memberships.map((membership) => membership.user.id);
    const profiles = await prisma.teacherSalaryProfile.findMany({
      where: { organizationId, isActive: true, userId: { in: eligibleIds } },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!profiles.length) throw new HttpError(400, 'Avval kamida bitta o‘qituvchi uchun maosh turini sozlang.', 'NO_SALARY_PROFILES');

    const conflictScope = branchId ? 'ALL' : { not: 'ALL' };
    const results: Array<{ teacherId: string; teacherName: string; status: 'CREATED' | 'UPDATED' | 'SKIPPED'; reason?: string; totalAmount?: number }> = [];

    for (const profile of profiles) {
      const conflict = await prisma.teacherPayroll.findFirst({
        where: { organizationId, teacherId: profile.userId, periodStart: bounds.startDate, scopeKey: conflictScope },
        select: { id: true },
      });
      if (conflict) {
        results.push({ teacherId: profile.userId, teacherName: profile.user.fullName, status: 'SKIPPED', reason: 'Bu davr uchun boshqa filial doirasida hisob-kitob mavjud.' });
        continue;
      }

      const existing = await prisma.teacherPayroll.findUnique({
        where: { organizationId_teacherId_periodStart_scopeKey: { organizationId, teacherId: profile.userId, periodStart: bounds.startDate, scopeKey } },
        select: { id: true, status: true, bonus: true, deduction: true },
      });
      if (existing && existing.status !== TeacherPayrollStatus.DRAFT) {
        results.push({ teacherId: profile.userId, teacherName: profile.user.fullName, status: 'SKIPPED', reason: existing.status === TeacherPayrollStatus.PAID ? 'Maosh allaqachon to‘langan.' : 'Hisob-kitob tasdiqlangan; qayta hisoblanmadi.' });
        continue;
      }

      const groups = await prisma.studyGroup.findMany({
        where: { organizationId, teacherId: profile.userId, ...(branchId ? { branchId } : {}) },
        select: { id: true, name: true, branchId: true, schedule: true },
      });
      const groupIds = groups.map((group) => group.id);
      const groupStats = new Map(groups.map((group) => [group.id, { sessions: 0, hours: 0, students: 0, revenue: 0 }]));
      const warnings: string[] = [];

      if (groupIds.length) {
        const sessions = await prisma.attendance.groupBy({
          by: ['groupId', 'sessionDate'],
          where: { organizationId, groupId: { in: groupIds }, sessionDate: { gte: bounds.startDate, lt: bounds.endExclusiveDate } },
        });
        for (const session of sessions) {
          const group = groups.find((item) => item.id === session.groupId);
          const stats = groupStats.get(session.groupId);
          if (!group || !stats) continue;
          stats.sessions += 1;
          const hours = scheduledHours(group.schedule, session.sessionDate);
          stats.hours += hours;
          if (hours === 0) warnings.push(`${group.name}: ${session.sessionDate.toISOString().slice(0, 10)} uchun haftalik jadval topilmadi; soat hisobiga kiritilmadi.`);
        }

        const enrollmentPeriodStart = localMidnightToUtc(bounds.startKey, org.timezone);
        const enrollmentPeriodEnd = localMidnightToUtc(bounds.nextStartKey, org.timezone);
        const enrollments = await prisma.enrollment.findMany({
          where: {
            organizationId,
            groupId: { in: groupIds },
            status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
            startedAt: { lt: enrollmentPeriodEnd },
            OR: [{ endedAt: null }, { endedAt: { gte: enrollmentPeriodStart } }],
          },
          select: { groupId: true, studentId: true },
          distinct: ['groupId', 'studentId'],
        });
        for (const enrollment of enrollments) {
          if (enrollment.groupId) {
            const stats = groupStats.get(enrollment.groupId);
            if (stats) stats.students += 1;
          }
        }

        const paidStart = localMidnightToUtc(bounds.startKey, org.timezone);
        const paidEnd = localMidnightToUtc(bounds.nextStartKey, org.timezone);
        const paidPayments = await prisma.payment.findMany({
          where: {
            organizationId,
            status: { in: receivedPaymentStatuses },
            currency: profile.currency,
            paidAt: { gte: paidStart, lt: paidEnd },
            enrollment: { is: { organizationId, groupId: { in: groupIds } } },
          },
          select: { amount: true, enrollment: { select: { groupId: true } } },
        });
        for (const payment of paidPayments) {
          const groupId = payment.enrollment?.groupId;
          if (!groupId) continue;
          const stats = groupStats.get(groupId);
          if (stats) stats.revenue += toNumber(payment.amount);
        }
      } else {
        warnings.push('O‘qituvchiga biriktirilgan guruh topilmadi; o‘zgaruvchan hisob-kitob 0 bo‘lishi mumkin.');
      }

      const totals = [...groupStats.values()].reduce((acc, item) => ({
        sessions: acc.sessions + item.sessions,
        hours: acc.hours + item.hours,
        students: acc.students + item.students,
        revenue: acc.revenue + item.revenue,
      }), { sessions: 0, hours: 0, students: 0, revenue: 0 });
      const rate = profile.rate ? toNumber(profile.rate) : 0;
      let baseAmount = 0;
      let calculatedAmount = 0;
      switch (profile.salaryType) {
        case TeacherSalaryType.FIXED_MONTHLY:
          baseAmount = toNumber(profile.monthlyAmount);
          calculatedAmount = baseAmount;
          break;
        case TeacherSalaryType.HOURLY:
          calculatedAmount = totals.hours * rate;
          break;
        case TeacherSalaryType.PER_LESSON:
          calculatedAmount = totals.sessions * rate;
          break;
        case TeacherSalaryType.PER_STUDENT:
          calculatedAmount = totals.students * rate;
          break;
        case TeacherSalaryType.REVENUE_PERCENT:
          calculatedAmount = totals.revenue * rate / 100;
          break;
        case TeacherSalaryType.BASE_PLUS_PERCENT:
          baseAmount = toNumber(profile.baseAmount);
          calculatedAmount = baseAmount + totals.revenue * rate / 100;
          break;
      }
      calculatedAmount = decimalRound(calculatedAmount);
      const bonus = existing ? toNumber(existing.bonus) : 0;
      const deduction = existing ? toNumber(existing.deduction) : 0;
      const totalAmount = decimalRound(Math.max(0, calculatedAmount + bonus - deduction));
      const breakdown = {
        calculationVersion: 1,
        period: body.period,
        sourceRules: {
          sessions: 'Har bir guruh va sana uchun kamida bitta davomat yozuvi mavjud bo‘lsa, bitta dars deb olinadi.',
          hours: 'Davomat sessiyasi sanasiga mos guruh haftalik jadvalidagi dars davomiyligi olinadi.',
          students: 'Davr bilan kesishgan ACTIVE yoki COMPLETED enrollmentlar, guruh va o‘quvchi bo‘yicha takrorlanmasdan sanaladi.',
          revenue: 'PAID yoki PARTIALLY_PAID holatidagi, davr ichida amalda kelib tushgan va o‘qituvchi guruhiga bog‘langan to‘lov summalari olinadi.',
        },
        metrics: totals,
        groups: groups.map((group) => ({ id: group.id, name: group.name, branchId: group.branchId, ...groupStats.get(group.id)! })),
        warnings: [...new Set(warnings)],
      } satisfies Prisma.InputJsonObject;

      const payroll = await prisma.teacherPayroll.upsert({
        where: { organizationId_teacherId_periodStart_scopeKey: { organizationId, teacherId: profile.userId, periodStart: bounds.startDate, scopeKey } },
        create: {
          organizationId, teacherId: profile.userId, teacherName: profile.user.fullName,
          branchId, scopeKey, periodStart: bounds.startDate, periodEnd: bounds.endDate,
          salaryType: profile.salaryType, rateSnapshot: profile.rate, baseAmount: decimal(baseAmount),
          calculatedAmount: decimal(calculatedAmount), bonus: decimal(bonus), deduction: decimal(deduction),
          totalAmount: decimal(totalAmount), currency: profile.currency, status: TeacherPayrollStatus.DRAFT,
          breakdown,
        },
        update: {
          teacherName: profile.user.fullName, periodEnd: bounds.endDate,
          salaryType: profile.salaryType, rateSnapshot: profile.rate, baseAmount: decimal(baseAmount), currency: profile.currency,
          calculatedAmount: decimal(calculatedAmount), totalAmount: decimal(totalAmount), breakdown,
        },
      });
      results.push({ teacherId: profile.userId, teacherName: profile.user.fullName, status: existing ? 'UPDATED' : 'CREATED', totalAmount: toNumber(payroll.totalAmount) });
    }

    await prisma.auditLog.create({
      data: { organizationId, userId, branchId: req.auth!.branchId, actorRole: req.auth!.role, action: 'TEACHER_PAYROLL_CALCULATED', entityType: 'TeacherPayroll', metadata: { period: body.period, scopeKey, resultCount: results.length } },
    });
    res.json({ data: { period: body.period, results, createdOrUpdated: results.filter((item) => item.status !== 'SKIPPED').length, skipped: results.filter((item) => item.status === 'SKIPPED').length } });
  } catch (error) { next(error); }
});

router.patch('/:id', writablePayrollAccess, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const body = adjustmentSchema.parse(req.body);
    const { organizationId, branchId, userId } = req.auth!;
    const payroll = await prisma.teacherPayroll.findFirst({
      where: { id, organizationId, ...(branchId ? { branchId, scopeKey: branchId } : { scopeKey: 'ALL' }) },
      select: { id: true, status: true, calculatedAmount: true, bonus: true, deduction: true },
    });
    if (!payroll) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
    if (payroll.status !== TeacherPayrollStatus.DRAFT) throw new HttpError(409, 'Faqat qoralama hisob-kitobni tahrirlash mumkin.', 'PAYROLL_NOT_DRAFT');
    const bonus = body.bonus ?? toNumber(payroll.bonus);
    const deduction = body.deduction ?? toNumber(payroll.deduction);
    const totalAmount = decimalRound(toNumber(payroll.calculatedAmount) + bonus - deduction);
    if (totalAmount < 0) throw new HttpError(400, 'Ushlab qolish summasi maoshdan katta bo‘lishi mumkin emas.', 'PAYROLL_NEGATIVE_TOTAL');
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.teacherPayroll.updateMany({
        where: { id, organizationId, status: TeacherPayrollStatus.DRAFT, ...(branchId ? { branchId, scopeKey: branchId } : { scopeKey: 'ALL' }) },
        data: {
          ...(body.bonus !== undefined ? { bonus: decimal(bonus) } : {}),
          ...(body.deduction !== undefined ? { deduction: decimal(deduction) } : {}),
          ...(body.note !== undefined ? { note: body.note || null } : {}),
          totalAmount: decimal(totalAmount),
        },
      });
      if (changed.count !== 1) throw new HttpError(409, 'Hisob-kitob holati o‘zgargan. Sahifani yangilang.', 'PAYROLL_NOT_DRAFT');
      const item = await tx.teacherPayroll.findUnique({ where: { id } });
      if (!item) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
      await tx.auditLog.create({ data: { organizationId, userId, branchId: req.auth!.branchId, actorRole: req.auth!.role, action: 'TEACHER_PAYROLL_ADJUSTED', entityType: 'TeacherPayroll', entityId: id, metadata: { bonus, deduction, totalAmount } } });
      return item;
    });
    res.json({ data: serializePayroll(updated) });
  } catch (error) { next(error); }
});

router.post('/:id/approve', writablePayrollAccess, async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const { organizationId, branchId, userId } = req.auth!;
    const where = { id, organizationId, ...(branchId ? { branchId, scopeKey: branchId } : { scopeKey: 'ALL' }) };
    const payroll = await prisma.teacherPayroll.findFirst({ where, select: { id: true, status: true } });
    if (!payroll) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
    if (payroll.status !== TeacherPayrollStatus.DRAFT) throw new HttpError(409, 'Faqat qoralama hisob-kitobni tasdiqlash mumkin.', 'PAYROLL_NOT_DRAFT');
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.teacherPayroll.updateMany({
        where: { ...where, status: TeacherPayrollStatus.DRAFT },
        data: { status: TeacherPayrollStatus.APPROVED, approvedAt: new Date(), approvedById: userId },
      });
      if (changed.count !== 1) throw new HttpError(409, 'Hisob-kitob holati o‘zgargan. Sahifani yangilang.', 'PAYROLL_NOT_DRAFT');
      const item = await tx.teacherPayroll.findUnique({ where: { id } });
      if (!item) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
      await tx.auditLog.create({ data: { organizationId, userId, branchId: req.auth!.branchId, actorRole: req.auth!.role, action: 'TEACHER_PAYROLL_APPROVED', entityType: 'TeacherPayroll', entityId: id } });
      return item;
    });
    res.json({ data: serializePayroll(updated) });
  } catch (error) { next(error); }
});

router.post('/:id/pay', requirePermission('payroll.pay'), async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const body = paySchema.parse(req.body);
    const { organizationId, branchId, userId } = req.auth!;
    const org = await prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true } });
    if (!org) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const payroll = await prisma.teacherPayroll.findFirst({
      where: { id, organizationId, ...(branchId ? { branchId, scopeKey: branchId } : { scopeKey: 'ALL' }) },
    });
    if (!payroll) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
    if (payroll.status !== TeacherPayrollStatus.APPROVED) throw new HttpError(409, 'Avval maosh hisob-kitobini tasdiqlash kerak.', 'PAYROLL_NOT_APPROVED');
    if (toNumber(payroll.totalAmount) <= 0) throw new HttpError(400, '0 so‘mlik maosh to‘lov sifatida belgilanmaydi.', 'PAYROLL_ZERO_AMOUNT');
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const paidDate = body.paidDate ?? todayKey;
    if (paidDate > todayKey) throw new HttpError(400, 'Kelajak sanasiga maosh to‘lovi qayd etib bo‘lmaydi.', 'FUTURE_PAYROLL_PAYMENT_DATE');
    const spentAt = localMidnightToUtc(paidDate, org.timezone);
    const period = `${payroll.periodStart.getUTCFullYear()}-${String(payroll.periodStart.getUTCMonth() + 1).padStart(2, '0')}`;

    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.teacherPayroll.updateMany({
        where: { id, organizationId, status: TeacherPayrollStatus.APPROVED, ...(branchId ? { branchId, scopeKey: branchId } : { scopeKey: 'ALL' }) },
        data: {
          status: TeacherPayrollStatus.PAID,
          paidAt: spentAt,
          paidById: userId,
          paidMethod: body.method,
          ...(body.note !== undefined ? { note: body.note || null } : {}),
        },
      });
      if (changed.count !== 1) throw new HttpError(409, 'Maosh holati o‘zgargan yoki allaqachon to‘langan. Sahifani yangilang.', 'PAYROLL_NOT_APPROVED');
      await tx.expense.create({
        data: {
          organizationId,
          branchId: payroll.branchId,
          createdById: userId,
          payrollId: id,
          category: ExpenseCategory.SALARIES,
          description: `O‘qituvchi maoshi — ${payroll.teacherName} (${period})`,
          vendor: payroll.teacherName,
          amount: payroll.totalAmount,
          currency: payroll.currency,
          method: body.method,
          spentAt,
          note: body.note || `EduFlow AI maosh to‘lovi (${period}).`,
        },
      });
      const item = await tx.teacherPayroll.findUnique({ where: { id } });
      if (!item) throw new HttpError(404, 'Maosh hisob-kitobi topilmadi.', 'PAYROLL_NOT_FOUND');
      await tx.auditLog.create({ data: { organizationId, userId, branchId: req.auth!.branchId, actorRole: req.auth!.role, action: 'TEACHER_PAYROLL_PAID', entityType: 'TeacherPayroll', entityId: id, metadata: { amount: toNumber(payroll.totalAmount), method: body.method, spentAt: spentAt.toISOString() } } });
      return item;
    });
    res.json({ data: serializePayroll(updated) });
  } catch (error) { next(error); }
});

export default router;

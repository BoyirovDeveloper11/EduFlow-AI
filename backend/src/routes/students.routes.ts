import { Router } from 'express';
import { ActivityType, EnrollmentDiscountType, EnrollmentStatus, LeadStatus, OrgRole, Prisma, StudentStatus } from '@prisma/client';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { resolveBranchId } from '../lib/branch-scope.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { assertSubscriptionResourceAvailable } from '../lib/subscription-limits.js';
import { consumeSubscriptionCreationQuota } from '../services/subscription-quota.service.js';

const router = Router();
router.use(requireAuth);

const writeAccess = requirePermission('students.manage');

const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.nativeEnum(StudentStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(254).optional().or(z.literal('')),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(30).optional().nullable(),
  branchId: z.string().cuid().optional().nullable(),
  courseId: z.string().cuid().optional(),
  discountType: z.nativeEnum(EnrollmentDiscountType).optional(),
  discountValue: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
}).superRefine((body, context) => {
  if ((body.discountType === undefined) !== (body.discountValue === undefined)) {
    context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Chegirma turi va qiymatini birga kiriting.' });
  }
  if ((body.discountType || body.discountValue !== undefined) && !body.courseId) {
    context.addIssue({ code: 'custom', path: ['courseId'], message: 'Chegirma berish uchun kurs tanlang.' });
  }
  if (body.discountType === EnrollmentDiscountType.PERCENT && (body.discountValue ?? 0) > 100) {
    context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Foizli chegirma 100% dan oshmasligi kerak.' });
  }
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  email: z.string().trim().email().max(254).optional().nullable().or(z.literal('')),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(30).optional().nullable(),
  branchId: z.string().cuid().optional(),
  status: z.nativeEnum(StudentStatus).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'Kamida bitta maydon yuboring.',
});

const convertLeadSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal('')),
  guardianName: z.string().trim().max(120).optional().nullable(),
  guardianPhone: z.string().trim().max(30).optional().nullable(),
  branchId: z.string().cuid().optional().nullable(),
  monthlyFee: z.coerce.number().min(0).max(999_999_999_999.99).optional(),
});

const studentInclude = {
  branch: { select: { id: true, name: true } },
  enrollments: {
    orderBy: { createdAt: 'desc' as const },
    take: 10,
    include: {
      course: { select: { id: true, name: true, currency: true } },
      group: { select: { id: true, name: true } },
    },
  },
  _count: { select: { payments: true } },
};

async function assertBranchBelongsToOrganization(branchId: string | null | undefined, organizationId: string) {
  if (!branchId) return;
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, organizationId, isActive: true },
    select: { id: true },
  });
  if (!branch) {
    throw new HttpError(400, 'Tanlangan filial ushbu tashkilotga tegishli emas.', 'INVALID_BRANCH');
  }
}

router.get('/', requirePermission('students.read'), async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const where = {
      organizationId,
      archivedAt: null,
      ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' as const } },
              { phone: { contains: query.q } },
              { email: { contains: query.q, mode: 'insensitive' as const } },
              { guardianName: { contains: query.q, mode: 'insensitive' as const } },
              { guardianPhone: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.student.findMany({
        where,
        orderBy: { joinedAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: studentInclude,
      }),
      prisma.student.count({ where }),
    ]);

    res.json({
      data: items.map(({ _count, ...student }) => ({ ...student, paymentCount: _count.payments })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Lidni o‘quvchiga aylantirish. So‘rov takror yuborilsa, duplicate student yaratilmaydi.
router.post('/from-lead/:leadId', writeAccess, async (req, res, next) => {
  try {
    const body = convertLeadSchema.parse(req.body ?? {});
    const organizationId = req.auth!.organizationId;
    // Express 5 params may be typed as string | string[]; validate to a single string.
    const leadId = z.string().parse(req.params.leadId);

    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findFirst({
        where: { id: leadId, organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      });

      if (!lead) throw new HttpError(404, 'Lid topilmadi.', 'LEAD_NOT_FOUND');

      // Fetch the course separately so the conversion does not depend on a nested
      // Prisma relation type being present in a stale/generated client declaration.
      const leadCourse = lead.courseId
        ? await tx.course.findFirst({
            where: { id: lead.courseId, organizationId, branchId: lead.branchId },
            select: { id: true, name: true, price: true, currency: true },
          })
        : null;

      const existingStudent = await tx.student.findFirst({
        where: { sourceLeadId: lead.id, organizationId },
        select: { id: true, fullName: true },
      });
      if (existingStudent) {
        throw new HttpError(409, 'Bu lid avval o‘quvchiga aylantirilgan.', 'LEAD_ALREADY_CONVERTED');
      }
      await assertSubscriptionResourceAvailable(tx, organizationId, 'students');
      await consumeSubscriptionCreationQuota(tx, organizationId, 'students');

      const convertibleStatuses: LeadStatus[] = [LeadStatus.WON, LeadStatus.ENROLLED];
      if (!convertibleStatuses.includes(lead.status)) {
        throw new HttpError(400, 'O‘quvchiga aylantirishdan oldin lid bosqichini “To‘lov” yoki “Guruh”ga o‘tkazing.', 'LEAD_NOT_READY');
      }

      const requestedBranchId = req.auth!.branchId ?? body.branchId ?? lead.branchId;
      if (req.auth!.branchId && body.branchId && body.branchId !== req.auth!.branchId) throw new HttpError(403, 'Siz faqat o‘z filialingizga o‘quvchi biriktira olasiz.', 'BRANCH_SCOPE_FORBIDDEN');
      const branch = requestedBranchId
        ? await tx.branch.findFirst({ where: { id: requestedBranchId, organizationId, isActive: true }, select: { id: true } })
        : await tx.branch.findFirst({ where: { organizationId, isActive: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true } });
      if (!branch) throw new HttpError(400, 'Faol filial tanlanmagan. Avval faol filial yarating.', 'INVALID_BRANCH');
      const branchId = branch.id;

      const student = await tx.student.create({
        data: {
          organizationId,
          sourceLeadId: lead.id,
          fullName: body.fullName ?? lead.name,
          phone: body.phone ?? lead.phone,
          email: body.email || lead.email,
          guardianName: body.guardianName ?? null,
          guardianPhone: body.guardianPhone ?? null,
          branchId: branchId ?? null,
        },
      });

      let enrollment = null;
      if (leadCourse) {
        enrollment = await tx.enrollment.create({
          data: {
            organizationId,
            studentId: student.id,
            courseId: leadCourse.id,
            currency: leadCourse.currency,
            status: EnrollmentStatus.ACTIVE,
            monthlyFee: body.monthlyFee ?? Number(leadCourse.price),
            billingStartedAt: new Date(),
          },
          include: { course: { select: { id: true, name: true } } },
        });
      }

      await tx.lead.update({
        where: { id: lead.id },
        data: {
          status: LeadStatus.ENROLLED,
          convertedAt: lead.convertedAt ?? new Date(),
        },
      });

      await tx.leadActivity.create({
        data: {
          organizationId,
          leadId: lead.id,
          actorUserId: req.auth!.userId,
          type: ActivityType.SYSTEM,
          title: 'Lid o‘quvchiga aylantirildi',
          description: `${student.fullName} o‘quvchilar bazasiga qo‘shildi${leadCourse ? ` · ${leadCourse.name}` : ''}.`,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          userId: req.auth!.userId,
          branchId: student.branchId ?? req.auth!.branchId,
          actorRole: req.auth!.role,
          action: 'LEAD_CONVERTED_TO_STUDENT',
          entityType: 'Student',
          entityId: student.id,
          metadata: { leadId: lead.id, enrollmentId: enrollment?.id ?? null },
        },
      });

      return { student, enrollment };
    });

    res.status(201).json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.post('/', writeAccess, async (req, res, next) => {
  try {
    const body = createStudentSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    if (req.auth!.branchId && body.branchId && body.branchId !== req.auth!.branchId) throw new HttpError(403, 'Siz boshqa filialga o‘quvchi qo‘sha olmaysiz.', 'BRANCH_SCOPE_FORBIDDEN');
    const effectiveBranchId = await resolveBranchId(organizationId, req.auth!.branchId, body.branchId);
    await assertBranchBelongsToOrganization(effectiveBranchId, organizationId);

    const student = await prisma.$transaction(async (tx) => {
      await assertSubscriptionResourceAvailable(tx, organizationId, 'students');
      await consumeSubscriptionCreationQuota(tx, organizationId, 'students');
      const createdStudent = await tx.student.create({
        data: {
          organizationId,
          fullName: body.fullName,
          phone: body.phone,
          email: body.email || null,
          guardianName: body.guardianName || null,
          guardianPhone: body.guardianPhone || null,
          branchId: effectiveBranchId,
        },
      });

      if (body.courseId) {
        const course = await tx.course.findFirst({
          where: { id: body.courseId, organizationId, branchId: effectiveBranchId, isActive: true },
          select: { id: true, name: true, price: true, currency: true },
        });
        if (!course) throw new HttpError(400, 'Tanlangan kurs faol emas yoki topilmadi.', 'INVALID_COURSE');
        const baseFee = Number(course.price);
        const discountValue = body.discountValue ?? 0;
        const rawDiscountAmount = body.discountType === EnrollmentDiscountType.PERCENT
          ? baseFee * discountValue / 100
          : body.discountType === EnrollmentDiscountType.AMOUNT ? discountValue : 0;
        const discountAmount = Number(rawDiscountAmount.toFixed(2));
        if (discountAmount > baseFee) throw new HttpError(400, 'Chegirma kurs narxidan oshib ketmasligi kerak.', 'DISCOUNT_EXCEEDS_PRICE');
        const finalFee = Number(Math.max(0, baseFee - discountAmount).toFixed(2));

        await tx.enrollment.create({
          data: {
            organizationId,
            studentId: createdStudent.id,
            courseId: course.id,
            currency: course.currency,
            status: EnrollmentStatus.ACTIVE,
            monthlyFee: new Prisma.Decimal(finalFee),
            baseMonthlyFee: new Prisma.Decimal(baseFee),
            discountType: body.discountType ?? null,
            discountValue: body.discountValue !== undefined ? new Prisma.Decimal(body.discountValue) : null,
            discountAmount: new Prisma.Decimal(discountAmount),
            billingStartedAt: new Date(),
          },
        });
      }

      return tx.student.findUniqueOrThrow({ where: { id: createdStudent.id }, include: studentInclude });
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: req.auth!.userId,
        branchId: student.branchId ?? req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'STUDENT_CREATED',
        entityType: 'Student',
        entityId: student.id,
        metadata: { courseId: body.courseId ?? null, discountType: body.discountType ?? null, discountValue: body.discountValue ?? null },
      },
    });

    const { _count, ...studentData } = student;
    res.status(201).json({ data: { ...studentData, paymentCount: _count.payments } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', writeAccess, async (req, res, next) => {
  try {
    const body = updateStudentSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const studentId = z.string().parse(req.params.id);
    const existing = await prisma.student.findFirst({
      where: { id: studentId, organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true, status: true, branchId: true },
    });
    if (!existing) throw new HttpError(404, 'O‘quvchi topilmadi.', 'STUDENT_NOT_FOUND');

    if (req.auth!.branchId && body.branchId !== undefined && body.branchId !== req.auth!.branchId) throw new HttpError(403, 'O‘quvchini boshqa filialga ko‘chirish huquqingiz yo‘q.', 'BRANCH_SCOPE_FORBIDDEN');
    if (body.branchId !== undefined) await assertBranchBelongsToOrganization(body.branchId, organizationId);
    if (body.branchId !== undefined) {
      const activeGroupedEnrollments = await prisma.enrollment.count({
        where: { organizationId, studentId: existing.id, status: EnrollmentStatus.ACTIVE, groupId: { not: null } },
      });
      if (activeGroupedEnrollments > 0 && body.branchId !== existing.branchId) {
        throw new HttpError(409, 'O‘quvchi faol guruhga biriktirilgan. Avval uni guruhdan chiqaring, keyin filialini o‘zgartiring.', 'STUDENT_HAS_ACTIVE_GROUP');
      }
    }

    const student = await prisma.$transaction(async (tx) => {
      const wasCounted = existing.status === StudentStatus.ACTIVE || existing.status === StudentStatus.PAUSED;
      const nextStatus = body.status ?? existing.status;
      const willBeCounted = nextStatus === StudentStatus.ACTIVE || nextStatus === StudentStatus.PAUSED;
      if (willBeCounted && !wasCounted) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'students');
      }
      const result = await tx.student.update({
        where: { id: existing.id },
        data: {
          ...body,
          email: body.email === '' ? null : body.email,
          guardianName: body.guardianName === '' ? null : body.guardianName,
          guardianPhone: body.guardianPhone === '' ? null : body.guardianPhone,
        },
        include: studentInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: req.auth!.userId,
          branchId: result.branchId ?? req.auth!.branchId,
          actorRole: req.auth!.role,
          action: body.status && body.status !== existing.status ? 'STUDENT_STATUS_UPDATED' : 'STUDENT_UPDATED',
          entityType: 'Student',
          entityId: result.id,
          metadata: body.status && body.status !== existing.status ? { from: existing.status, to: body.status } : undefined,
        },
      });
      return result;
    });

    const { _count, ...studentData } = student;
    res.json({ data: { ...studentData, paymentCount: _count.payments } });
  } catch (error) {
    next(error);
  }
});


// O‘quvchini faol ro‘yxatdan arxivlaydi; moliyaviy, imtihon va davomat tarixi saqlanadi.
router.delete('/:id', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const studentId = z.string().cuid().parse(req.params.id);
    const student = await prisma.student.findFirst({
      where: { id: studentId, organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true, fullName: true, status: true, branchId: true },
    });
    if (!student) throw new HttpError(404, 'O‘quvchi topilmadi yoki avval arxivlangan.', 'STUDENT_NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      await tx.enrollment.updateMany({
        where: { organizationId, studentId, status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PAUSED] } },
        data: { status: EnrollmentStatus.CANCELLED, endedAt: new Date(), groupId: null },
      });
      await tx.student.update({ where: { id: studentId }, data: { archivedAt: new Date(), status: StudentStatus.LEFT } });
      await tx.auditLog.create({
        data: { organizationId, userId: req.auth!.userId, branchId: student.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'STUDENT_ARCHIVED', entityType: 'Student', entityId: studentId, metadata: { previousStatus: student.status } },
      });
    });

    res.json({ data: { archived: true, studentId } });
  } catch (error) { next(error); }
});

export default router;

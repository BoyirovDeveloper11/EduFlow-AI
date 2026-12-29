import { EnrollmentStatus, OrgRole, Prisma, StudentStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { resolveBranchId } from '../lib/branch-scope.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { assertSubscriptionResourceAvailable } from '../lib/subscription-limits.js';
import { consumeSubscriptionCreationQuota } from '../services/subscription-quota.service.js';

const router = Router();
router.use(requireAuth);

const writeAccess = requirePermission('groups.manage');
const assignableTeacherRoles: OrgRole[] = [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER];

const scheduleSlotSchema = z.object({
  day: z.number().int().min(1).max(7),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Boshlanish vaqti HH:mm formatida bo‘lishi kerak.'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Tugash vaqti HH:mm formatida bo‘lishi kerak.'),
}).refine((slot) => slot.endTime > slot.startTime, {
  message: 'Dars tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.',
  path: ['endTime'],
});

// Keep the base object schema separate from refinements. Zod 4 does not
// allow .partial() to be called after .superRefine() has been applied.
const groupObjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  courseId: z.string().cuid(),
  coursePrice: z.coerce.number().finite().min(0).max(999_999_999_999.99).optional(),
  branchId: z.string().cuid().nullable().optional(),
  teacherId: z.string().cuid().nullable().optional(),
  capacity: z.coerce.number().int().min(1).max(100).default(15),
  startsOn: z.string().date().nullable().optional(),
  endsOn: z.string().date().nullable().optional(),
  schedule: z.array(scheduleSlotSchema).max(21).default([]),
  isActive: z.boolean().optional(),
});

const createGroupSchema = groupObjectSchema.superRefine((value, context) => {
  if (value.startsOn && value.endsOn && value.endsOn < value.startsOn) {
    context.addIssue({ code: 'custom', path: ['endsOn'], message: 'Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.' });
  }
});

const updateGroupSchema = groupObjectSchema.partial().superRefine((value, context) => {
  if (value.startsOn && value.endsOn && value.endsOn < value.startsOn) {
    context.addIssue({ code: 'custom', path: ['endsOn'], message: 'Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.' });
  }
}).refine((value) => Object.keys(value).length > 0, {
  message: 'Kamida bitta maydon yuboring.',
});

const assignStudentSchema = z.object({
  studentId: z.string().cuid(),
  monthlyFee: z.coerce.number().min(0).max(999_999_999_999.99).optional(),
});

function groupInclude(branchId: string | null) {
  const enrollmentScope = {
    status: EnrollmentStatus.ACTIVE,
    ...(branchId ? { student: { branchId } } : {}),
  };
  return {
    course: { select: { id: true, name: true, price: true, currency: true } },
    branch: { select: { id: true, name: true } },
    teacher: { select: { id: true, fullName: true, email: true } },
    enrollments: {
      where: enrollmentScope,
      orderBy: { createdAt: 'asc' as const },
      include: { student: { select: { id: true, fullName: true, phone: true, status: true } } },
    },
    _count: { select: { enrollments: { where: enrollmentScope } } },
  } satisfies Prisma.StudyGroupInclude;
}

async function assertCourseBranchTeacher(
  input: { courseId?: string; branchId?: string | null; teacherId?: string | null },
  organizationId: string,
) {
  if (input.courseId) {
    const course = await prisma.course.findFirst({ where: { id: input.courseId, organizationId, branchId: input.branchId ?? null, isActive: true }, select: { id: true } });
    if (!course) throw new HttpError(400, 'Tanlangan kurs faol emas yoki ushbu tashkilotga tegishli emas.', 'INVALID_COURSE');
  }
  if (input.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: input.branchId, organizationId, isActive: true }, select: { id: true } });
    if (!branch) throw new HttpError(400, 'Tanlangan filial faol emas yoki ushbu tashkilotga tegishli emas.', 'INVALID_BRANCH');
  }
  if (input.teacherId) {
    const membership = await prisma.membership.findFirst({
      where: {
        organizationId,
        userId: input.teacherId,
        isActive: true,
        role: { in: assignableTeacherRoles },
        user: { isActive: true },
        ...(input.branchId ? { OR: [{ branchId: input.branchId }, { role: OrgRole.OWNER }] } : {}),
      },
      select: { id: true },
    });
    if (!membership) throw new HttpError(400, 'Tanlangan o‘qituvchi ushbu tashkilotning faol xodimi emas.', 'INVALID_TEACHER');
  }
}

function dateAtUtcMidnight(value: string | null | undefined) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function scheduleForDatabase(schedule: z.infer<typeof scheduleSlotSchema>[]): Prisma.InputJsonValue {
  return schedule.map((slot) => ({ day: slot.day, startTime: slot.startTime, endTime: slot.endTime }));
}

// Lookup data for the group form.
router.get('/options', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const [courses, branches, teachers] = await Promise.all([
      prisma.course.findMany({
        where: { organizationId, branchId: req.auth!.branchId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, price: true, currency: true },
        take: 200,
      }),
      prisma.branch.findMany({
        where: { organizationId, isActive: true, ...(req.auth!.branchId ? { id: req.auth!.branchId } : {}) },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
        take: 100,
      }),
      prisma.membership.findMany({
        where: { organizationId, isActive: true, role: { in: assignableTeacherRoles }, user: { isActive: true }, ...(req.auth!.branchId ? { OR: [{ branchId: req.auth!.branchId }, { role: OrgRole.OWNER }] } : {}) },
        orderBy: { user: { fullName: 'asc' } },
        select: { user: { select: { id: true, fullName: true, email: true } } },
        take: 200,
      }),
    ]);

    res.json({ data: { courses, branches, teachers: teachers.map((membership) => membership.user) } });
  } catch (error) {
    next(error);
  }
});

// Students eligible for the selected group's course. Students already placed in another group for that course are excluded.
router.get('/available-students', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const groupId = z.string().cuid().parse(req.query.groupId);
    const group = await prisma.studyGroup.findFirst({
      where: { id: groupId, organizationId, isActive: true, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true, courseId: true },
    });
    if (!group) throw new HttpError(404, 'Guruh topilmadi yoki faol emas.', 'GROUP_NOT_FOUND');

    const students = await prisma.student.findMany({
      where: { organizationId, status: StudentStatus.ACTIVE, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      orderBy: { fullName: 'asc' },
      take: 300,
      select: {
        id: true,
        fullName: true,
        phone: true,
        enrollments: {
          where: { organizationId, courseId: group.courseId, status: EnrollmentStatus.ACTIVE },
          select: { id: true, groupId: true },
          take: 2,
        },
      },
    });

    const eligible = students
      .filter((student) => !student.enrollments.some((enrollment) => enrollment.groupId && enrollment.groupId !== group.id))
      .filter((student) => !student.enrollments.some((enrollment) => enrollment.groupId === group.id))
      .map(({ enrollments, ...student }) => ({ ...student, hasCourseEnrollment: enrollments.length > 0 }));

    res.json({ data: eligible });
  } catch (error) {
    next(error);
  }
});

router.get('/', requirePermission('groups.read'), async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const role = req.auth!.role;
    const groups = await prisma.studyGroup.findMany({
      where: { organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), ...(role === OrgRole.TEACHER ? { teacherId: req.auth!.userId } : {}) },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: groupInclude(req.auth!.branchId),
      take: 200,
    });
    res.json({ data: groups.map((group) => ({ ...group, studentCount: group._count.enrollments })) });
  } catch (error) {
    next(error);
  }
});

router.post('/', writeAccess, async (req, res, next) => {
  try {
    const body = createGroupSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    if (req.auth!.branchId && body.branchId && body.branchId !== req.auth!.branchId) throw new HttpError(403, 'Siz faqat o‘zingizga biriktirilgan filialda guruh yarata olasiz.', 'BRANCH_SCOPE_FORBIDDEN');
    const effectiveBranchId = await resolveBranchId(organizationId, req.auth!.branchId, body.branchId);
    await assertCourseBranchTeacher({ ...body, branchId: effectiveBranchId }, organizationId);
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');

    const group = await prisma.$transaction(async (tx) => {
      if (body.isActive !== false) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'groups');
      }
      await consumeSubscriptionCreationQuota(tx, organizationId, 'groups');
      if (body.coursePrice !== undefined) {
        await tx.course.update({ where: { id: body.courseId }, data: { price: new Prisma.Decimal(body.coursePrice), currency: organization.currency } });
        if (body.coursePrice > 0) {
          await tx.enrollment.updateMany({
            where: { organizationId, courseId: body.courseId, status: EnrollmentStatus.ACTIVE, ...(effectiveBranchId ? { student: { branchId: effectiveBranchId } } : {}), monthlyFee: 0, baseMonthlyFee: null, discountType: null, discountValue: null },
            data: { monthlyFee: new Prisma.Decimal(body.coursePrice), currency: organization.currency, billingStartedAt: new Date() },
          });
        }
      }
      return tx.studyGroup.create({
        data: {
          organizationId,
          name: body.name,
          courseId: body.courseId,
          branchId: effectiveBranchId,
          teacherId: body.teacherId ?? null,
          capacity: body.capacity,
          startsOn: dateAtUtcMidnight(body.startsOn),
          endsOn: dateAtUtcMidnight(body.endsOn),
          schedule: scheduleForDatabase(body.schedule),
          isActive: body.isActive ?? true,
        },
        include: groupInclude(effectiveBranchId),
      });
    });

    await prisma.auditLog.create({
      data: { organizationId, userId: req.auth!.userId, branchId: group.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'GROUP_CREATED', entityType: 'StudyGroup', entityId: group.id },
    });
    res.status(201).json({ data: { ...group, studentCount: group._count.enrollments } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', writeAccess, async (req, res, next) => {
  try {
    const body = updateGroupSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const groupId = z.string().cuid().parse(req.params.id);
    const existing = await prisma.studyGroup.findFirst({
      where: { id: groupId, organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      include: { _count: { select: { enrollments: { where: { status: EnrollmentStatus.ACTIVE, ...(req.auth!.branchId ? { student: { branchId: req.auth!.branchId } } : {}) } } } } },
    });
    if (!existing) throw new HttpError(404, 'Guruh topilmadi.', 'GROUP_NOT_FOUND');

    if (body.capacity !== undefined && body.capacity < existing._count.enrollments) {
      throw new HttpError(400, `Guruh sig‘imini ${existing._count.enrollments} nafardan kam qilib bo‘lmaydi.`, 'CAPACITY_BELOW_ENROLLMENT');
    }
    if (body.branchId !== undefined && body.branchId !== existing.branchId && existing._count.enrollments > 0) {
      throw new HttpError(409, 'Guruhda faol o‘quvchilar bor. Filialni o‘zgartirishdan oldin o‘quvchilarni guruhdan chiqaring.', 'GROUP_HAS_ACTIVE_STUDENTS');
    }
    if (body.courseId && body.courseId !== existing.courseId && existing._count.enrollments > 0) {
      throw new HttpError(400, 'Guruhda faol o‘quvchilar bor. Kursni almashtirishdan oldin ularni guruhdan chiqaring.', 'COURSE_CHANGE_WITH_ENROLLMENTS');
    }
    if (req.auth!.branchId && body.branchId !== undefined && body.branchId !== req.auth!.branchId) throw new HttpError(403, 'Guruhni boshqa filialga ko‘chirish huquqingiz yo‘q.', 'BRANCH_SCOPE_FORBIDDEN');
    const nextBranchId = body.branchId !== undefined ? body.branchId : existing.branchId;
    await assertCourseBranchTeacher({ ...body, branchId: nextBranchId }, organizationId);
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');

    const group = await prisma.$transaction(async (tx) => {
      if (body.isActive === true && !existing.isActive) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'groups');
      }
      const targetCourseId = body.courseId ?? existing.courseId;
      if (body.coursePrice !== undefined) {
        await tx.course.update({ where: { id: targetCourseId }, data: { price: new Prisma.Decimal(body.coursePrice), currency: organization.currency } });
        if (body.coursePrice > 0) {
          await tx.enrollment.updateMany({
            where: { organizationId, courseId: targetCourseId, status: EnrollmentStatus.ACTIVE, ...(nextBranchId ? { student: { branchId: nextBranchId } } : {}), monthlyFee: 0, baseMonthlyFee: null, discountType: null, discountValue: null },
            data: { monthlyFee: new Prisma.Decimal(body.coursePrice), currency: organization.currency, billingStartedAt: new Date() },
          });
        }
      }
      return tx.studyGroup.update({
        where: { id: existing.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.courseId !== undefined ? { courseId: body.courseId } : {}),
          ...(body.branchId !== undefined ? { branchId: body.branchId } : {}),
          ...(body.teacherId !== undefined ? { teacherId: body.teacherId } : {}),
          ...(body.capacity !== undefined ? { capacity: body.capacity } : {}),
          ...(body.startsOn !== undefined ? { startsOn: dateAtUtcMidnight(body.startsOn) } : {}),
          ...(body.endsOn !== undefined ? { endsOn: dateAtUtcMidnight(body.endsOn) } : {}),
          ...(body.schedule !== undefined ? { schedule: scheduleForDatabase(body.schedule) } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: groupInclude(nextBranchId),
      });
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: req.auth!.userId,
        branchId: group.branchId ?? req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'GROUP_UPDATED',
        entityType: 'StudyGroup',
        entityId: group.id,
        metadata: { changedFields: Object.keys(body) },
      },
    });
    res.json({ data: { ...group, studentCount: group._count.enrollments } });
  } catch (error) {
    next(error);
  }
});


// Guruhni arxivlaydi: imtihon/davomat tarixi saqlanadi, faol yozilishlar esa guruhdan ajratiladi.
router.delete('/:id', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const groupId = z.string().cuid().parse(req.params.id);
    const group = await prisma.studyGroup.findFirst({
      where: { id: groupId, organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true, name: true, branchId: true },
    });
    if (!group) throw new HttpError(404, 'Guruh topilmadi yoki avval arxivlangan.', 'GROUP_NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      await tx.studyGroup.update({ where: { id: groupId }, data: { isActive: false, archivedAt: new Date() } });
      await tx.enrollment.updateMany({
        where: { organizationId, groupId, status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PAUSED] }, ...(group.branchId ? { student: { branchId: group.branchId } } : {}) },
        data: { groupId: null },
      });
      await tx.auditLog.create({
        data: { organizationId, userId: req.auth!.userId, branchId: group.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'GROUP_ARCHIVED', entityType: 'StudyGroup', entityId: groupId },
      });
    });
    res.json({ data: { archived: true, groupId } });
  } catch (error) { next(error); }
});

router.post('/:id/students', writeAccess, async (req, res, next) => {
  try {
    const body = assignStudentSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const groupId = z.string().cuid().parse(req.params.id);

    const enrollment = await prisma.$transaction(async (tx) => {
      const group = await tx.studyGroup.findFirst({
        where: { id: groupId, organizationId, isActive: true, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
        include: { course: { select: { id: true, price: true, currency: true } }, _count: { select: { enrollments: { where: { status: EnrollmentStatus.ACTIVE } } } } },
      });
      if (!group) throw new HttpError(404, 'Guruh topilmadi yoki faol emas.', 'GROUP_NOT_FOUND');

      const student = await tx.student.findFirst({
        where: { id: body.studentId, organizationId, status: StudentStatus.ACTIVE, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
        select: { id: true, fullName: true, branchId: true },
      });
      if (!student) throw new HttpError(404, 'Faol o‘quvchi topilmadi.', 'STUDENT_NOT_FOUND');
      if (group.branchId && student.branchId !== group.branchId) throw new HttpError(400, 'O‘quvchi va guruh bir filialga tegishli bo‘lishi kerak.', 'STUDENT_GROUP_BRANCH_MISMATCH');

      const existingEnrollment = await tx.enrollment.findFirst({
        where: { organizationId, studentId: student.id, courseId: group.courseId, status: EnrollmentStatus.ACTIVE },
      });
      if (existingEnrollment?.groupId === group.id) return existingEnrollment;
      if (existingEnrollment?.groupId) {
        throw new HttpError(409, 'O‘quvchi ushbu kurs bo‘yicha boshqa guruhga biriktirilgan.', 'STUDENT_ALREADY_IN_GROUP');
      }
      if (group._count.enrollments >= group.capacity) {
        throw new HttpError(409, 'Guruhda bo‘sh joy qolmagan.', 'GROUP_CAPACITY_REACHED');
      }

      if (existingEnrollment) {
        const configuredFee = body.monthlyFee ?? Number(group.course.price);
        // Preserve explicit enrollment pricing, especially a valid 100% discount (net fee = 0).
        // Only legacy enrollments without a saved base price/discount may inherit the course price.
        const hasSavedPricing = existingEnrollment.baseMonthlyFee !== null
          || existingEnrollment.discountType !== null
          || existingEnrollment.discountValue !== null;
        const shouldStartBilling = Number(existingEnrollment.monthlyFee) <= 0 && configuredFee > 0 && !hasSavedPricing;
        return tx.enrollment.update({
          where: { id: existingEnrollment.id },
          data: {
            groupId: group.id,
            ...(shouldStartBilling
              ? {
                  monthlyFee: new Prisma.Decimal(configuredFee),
                  currency: group.course.currency,
                  baseMonthlyFee: new Prisma.Decimal(Number(group.course.price)),
                  billingStartedAt: new Date(),
                }
              : {}),
          },
        });
      }

      return tx.enrollment.create({
        data: {
          organizationId,
          studentId: student.id,
          courseId: group.courseId,
          groupId: group.id,
          currency: group.course.currency,
          status: EnrollmentStatus.ACTIVE,
          monthlyFee: body.monthlyFee ?? Number(group.course.price),
          billingStartedAt: new Date(),
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: req.auth!.userId,
        branchId: req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'STUDENT_ASSIGNED_TO_GROUP',
        entityType: 'Enrollment',
        entityId: enrollment.id,
        metadata: { groupId, studentId: body.studentId },
      },
    });

    res.status(200).json({ data: enrollment });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id/students/:studentId', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const groupId = z.string().cuid().parse(req.params.id);
    const studentId = z.string().cuid().parse(req.params.studentId);
    const accessibleGroup = await prisma.studyGroup.findFirst({ where: { id: groupId, organizationId, archivedAt: null, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) }, select: { id: true } });
    if (!accessibleGroup) throw new HttpError(404, 'Guruh topilmadi.', 'GROUP_NOT_FOUND');
    const enrollment = await prisma.enrollment.findFirst({
      where: { organizationId, groupId, studentId, status: EnrollmentStatus.ACTIVE },
      select: { id: true },
    });
    if (!enrollment) throw new HttpError(404, 'Guruhdagi faol o‘quvchi topilmadi.', 'GROUP_STUDENT_NOT_FOUND');

    await prisma.enrollment.update({ where: { id: enrollment.id }, data: { groupId: null } });
    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: req.auth!.userId,
        branchId: req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'STUDENT_REMOVED_FROM_GROUP',
        entityType: 'Enrollment',
        entityId: enrollment.id,
        metadata: { groupId, studentId },
      },
    });
    res.json({ data: { removed: true, enrollmentId: enrollment.id } });
  } catch (error) {
    next(error);
  }
});

export default router;

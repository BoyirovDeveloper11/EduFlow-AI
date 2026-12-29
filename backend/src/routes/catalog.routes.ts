import { OrgRole, Prisma } from '@prisma/client';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { assertSubscriptionResourceAvailable } from '../lib/subscription-limits.js';

const router = Router();
router.use(requireAuth);
const readAccess = requirePermission('catalog.manage');
const writeAccess = requirePermission('catalog.manage');
const subjectIdsSchema = z.array(z.string().cuid()).max(50).default([]).refine((ids) => new Set(ids).size === ids.length, 'Bir xil fanni ikki marta tanlab bo‘lmaydi.');
const courseSchema = z.object({
  name: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce.number().finite().min(0).max(999_999_999_999.99),
  durationWeeks: z.coerce.number().int().min(1).max(520).optional().nullable(), subjectIds: subjectIdsSchema,
});
const subjectSchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).optional().nullable() });
const courseInclude = {
  subjects: { include: { subject: { select: { id: true, name: true, description: true, isActive: true, branchId: true } } } },
  _count: { select: { groups: true, enrollments: true } },
} satisfies Prisma.CourseInclude;

async function activeBranch(req: Request) {
  const auth = (req as any).auth as { organizationId: string; branchId: string | null } | undefined;
  if (!auth?.branchId) throw new HttpError(400, 'Avval yuqoridan filialni tanlang.', 'BRANCH_SELECTION_REQUIRED');
  const branch = await prisma.branch.findFirst({ where: { id: auth.branchId, organizationId: auth.organizationId, isActive: true }, select: { id: true } });
  if (!branch) throw new HttpError(403, 'Tanlangan filial faol emas yoki mavjud emas.', 'INVALID_BRANCH_CONTEXT');
  return branch.id;
}

async function assertSubjects(subjectIds: string[], organizationId: string, branchId: string) {
  if (!subjectIds.length) return;
  const subjects = await prisma.subject.findMany({ where: { id: { in: subjectIds }, organizationId, branchId, isActive: true }, select: { id: true } });
  if (subjects.length !== subjectIds.length) throw new HttpError(400, 'Tanlangan fanlardan biri faol emas yoki ushbu filialga tegishli emas.', 'INVALID_SUBJECT');
}

router.get('/courses', readAccess, async (req, res, next) => {
  try {
    const branchId = await activeBranch(req);
    const courses = await prisma.course.findMany({ where: { organizationId: req.auth!.organizationId, branchId }, orderBy: [{ isActive: 'desc' }, { name: 'asc' }], include: courseInclude, take: 500 });
    res.json({ data: courses.map(({ subjects, _count, ...course }) => ({ ...course, subjects: subjects.map((entry) => entry.subject), groupCount: _count.groups, enrollmentCount: _count.enrollments })) });
  } catch (error) { next(error); }
});

router.post('/courses', writeAccess, async (req, res, next) => {
  try {
    const body = courseSchema.parse(req.body); const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req);
    await assertSubjects(body.subjectIds, organizationId, branchId);
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true } });
    if (!organization) throw new HttpError(404, 'Tashkilot topilmadi.', 'ORGANIZATION_NOT_FOUND');
    const course = await prisma.$transaction(async (tx) => {
      await assertSubscriptionResourceAvailable(tx, organizationId, 'courses');
      const created = await tx.course.create({ data: { organizationId, branchId, name: body.name, description: body.description || null, price: new Prisma.Decimal(body.price), currency: organization.currency, durationWeeks: body.durationWeeks ?? null, subjects: { create: body.subjectIds.map((subjectId) => ({ subject: { connect: { id: subjectId } } })) } }, include: courseInclude });
      await tx.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId, actorRole: req.auth!.role, action: 'COURSE_CREATED', entityType: 'Course', entityId: created.id, metadata: { branchId } } });
      return created;
    });
    const { subjects, _count, ...data } = course;
    res.status(201).json({ data: { ...data, subjects: subjects.map((entry) => entry.subject), groupCount: _count.groups, enrollmentCount: _count.enrollments } });
  } catch (error) { next(error); }
});

router.patch('/courses/:id', writeAccess, async (req, res, next) => {
  try {
    const body = courseSchema.partial().extend({ subjectIds: subjectIdsSchema.optional(), isActive: z.boolean().optional() }).parse(req.body);
    if (!Object.keys(body).length) throw new HttpError(400, 'Kamida bitta maydon yuboring.', 'EMPTY_UPDATE');
    const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req); const courseId = z.string().cuid().parse(req.params.id);
    const existing = await prisma.course.findFirst({ where: { id: courseId, organizationId, branchId }, select: { id: true, isActive: true } });
    if (!existing) throw new HttpError(404, 'Kurs ushbu filialda topilmadi.', 'COURSE_NOT_FOUND');
    const organization = body.price !== undefined ? await prisma.organization.findUnique({ where: { id: organizationId }, select: { currency: true } }) : null;
    if (body.subjectIds) await assertSubjects(body.subjectIds, organizationId, branchId);
    const course = await prisma.$transaction(async (tx) => {
      if (body.isActive === true && !existing.isActive) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'courses');
      }
      if (body.subjectIds !== undefined) { await tx.courseSubject.deleteMany({ where: { courseId } }); if (body.subjectIds.length) await tx.courseSubject.createMany({ data: body.subjectIds.map((subjectId) => ({ courseId, subjectId })) }); }
      return tx.course.update({ where: { id: courseId }, data: { ...(body.name !== undefined ? { name: body.name } : {}), ...(body.description !== undefined ? { description: body.description || null } : {}), ...(body.price !== undefined ? { price: new Prisma.Decimal(body.price), ...(organization ? { currency: organization.currency } : {}) } : {}), ...(body.durationWeeks !== undefined ? { durationWeeks: body.durationWeeks ?? null } : {}), ...(body.isActive !== undefined ? { isActive: body.isActive } : {}) }, include: courseInclude });
    });
    await prisma.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId, actorRole: req.auth!.role, action: 'COURSE_UPDATED', entityType: 'Course', entityId: course.id, metadata: { changedFields: Object.keys(body), branchId } } });
    const { subjects, _count, ...data } = course;
    res.json({ data: { ...data, subjects: subjects.map((entry) => entry.subject), groupCount: _count.groups, enrollmentCount: _count.enrollments } });
  } catch (error) { next(error); }
});

router.delete('/courses/:id', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req); const courseId = z.string().cuid().parse(req.params.id);
    const course = await prisma.course.findFirst({ where: { id: courseId, organizationId, branchId }, select: { id: true } });
    if (!course) throw new HttpError(404, 'Kurs ushbu filialda topilmadi.', 'COURSE_NOT_FOUND');
    await prisma.course.update({ where: { id: courseId }, data: { isActive: false } });
    await prisma.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId, actorRole: req.auth!.role, action: 'COURSE_ARCHIVED', entityType: 'Course', entityId: courseId, metadata: { branchId } } });
    res.json({ data: { archived: true } });
  } catch (error) { next(error); }
});

router.get('/subjects', readAccess, async (req, res, next) => {
  try {
    const branchId = await activeBranch(req);
    const subjects = await prisma.subject.findMany({ where: { organizationId: req.auth!.organizationId, branchId }, orderBy: [{ isActive: 'desc' }, { name: 'asc' }], include: { _count: { select: { courses: true } } }, take: 500 });
    res.json({ data: subjects.map(({ _count, ...subject }) => ({ ...subject, courseCount: _count.courses })) });
  } catch (error) { next(error); }
});

router.post('/subjects', writeAccess, async (req, res, next) => {
  try {
    const body = subjectSchema.parse(req.body); const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req);
    const subject = await prisma.subject.create({ data: { organizationId, branchId, name: body.name, description: body.description || null } });
    await prisma.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId, actorRole: req.auth!.role, action: 'SUBJECT_CREATED', entityType: 'Subject', entityId: subject.id, metadata: { branchId } } });
    res.status(201).json({ data: { ...subject, courseCount: 0 } });
  } catch (error) { next(error); }
});

router.patch('/subjects/:id', writeAccess, async (req, res, next) => {
  try {
    const body = subjectSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);
    if (!Object.keys(body).length) throw new HttpError(400, 'Kamida bitta maydon yuboring.', 'EMPTY_UPDATE');
    const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req); const subjectId = z.string().cuid().parse(req.params.id);
    const existing = await prisma.subject.findFirst({ where: { id: subjectId, organizationId, branchId }, select: { id: true } });
    if (!existing) throw new HttpError(404, 'Fan ushbu filialda topilmadi.', 'SUBJECT_NOT_FOUND');
    const subject = await prisma.subject.update({ where: { id: subjectId }, data: { ...(body.name !== undefined ? { name: body.name } : {}), ...(body.description !== undefined ? { description: body.description || null } : {}), ...(body.isActive !== undefined ? { isActive: body.isActive } : {}) }, include: { _count: { select: { courses: true } } } });
    res.json({ data: { ...subject, courseCount: subject._count.courses } });
  } catch (error) { next(error); }
});

router.delete('/subjects/:id', writeAccess, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId; const branchId = await activeBranch(req); const subjectId = z.string().cuid().parse(req.params.id);
    const subject = await prisma.subject.findFirst({ where: { id: subjectId, organizationId, branchId }, select: { id: true } });
    if (!subject) throw new HttpError(404, 'Fan ushbu filialda topilmadi.', 'SUBJECT_NOT_FOUND');
    await prisma.subject.update({ where: { id: subjectId }, data: { isActive: false } });
    await prisma.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId, actorRole: req.auth!.role, action: 'SUBJECT_ARCHIVED', entityType: 'Subject', entityId: subjectId, metadata: { branchId } } });
    res.json({ data: { archived: true } });
  } catch (error) { next(error); }
});
export default router;

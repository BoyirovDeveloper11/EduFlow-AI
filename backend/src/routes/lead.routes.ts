import { Router } from 'express';
import { ActivityType, LeadSource, LeadStatus, OrgRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { resolveBranchId } from '../lib/branch-scope.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.use(requirePermission('leads.manage'));

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.nativeEnum(LeadStatus).optional(),
});

const createLeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(254).optional().or(z.literal('')),
  source: z.nativeEnum(LeadSource).default(LeadSource.MANUAL),
  status: z.nativeEnum(LeadStatus).default(LeadStatus.NEW),
  branchId: z.string().cuid().optional().nullable(),
  courseId: z.string().cuid().optional().nullable(),
  courseName: z.string().trim().min(2).max(120).optional(),
  assignedToId: z.string().cuid().optional().nullable(),
  campaignId: z.string().cuid().optional().nullable(),
  campaignName: z.string().trim().max(180).optional(),
  utmSource: z.string().trim().max(180).optional(),
  utmMedium: z.string().trim().max(180).optional(),
  utmCampaign: z.string().trim().max(180).optional(),
  utmContent: z.string().trim().max(180).optional(),
  utmTerm: z.string().trim().max(180).optional(),
  notes: z.string().trim().max(5000).optional(),
  potentialValue: z.coerce.number().min(0).max(1_000_000_000_000).optional(),
});

const updateLeadSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  email: z.string().trim().email().max(254).nullable().optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  branchId: z.string().cuid().optional(),
  courseId: z.string().cuid().nullable().optional(),
  courseName: z.string().trim().min(2).max(120).optional(),
  assignedToId: z.string().cuid().nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  potentialValue: z.coerce.number().min(0).max(1_000_000_000_000).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0, { message: 'Kamida bitta maydon yuboring.' });

const noteSchema = z.object({
  title: z.string().trim().min(2).max(160).default('Menejer izohi'),
  description: z.string().trim().min(1).max(5000),
});

async function assertRelationBelongsToOrganization(
  model: 'branch' | 'course' | 'campaign' | 'membership',
  id: string | null | undefined,
  organizationId: string,
  branchId?: string | null,
) {
  if (!id) return;
  let exists = false;
  if (model === 'branch') {
    exists = Boolean(await prisma.branch.findFirst({ where: { id, organizationId, isActive: true }, select: { id: true } }));
  } else if (model === 'course') {
    exists = Boolean(await prisma.course.findFirst({ where: { id, organizationId, branchId: branchId ?? null }, select: { id: true } }));
  } else if (model === 'campaign') {
    exists = Boolean(await prisma.campaign.findFirst({ where: { id, organizationId }, select: { id: true } }));
  } else {
    exists = Boolean(await prisma.membership.findFirst({
      where: {
        userId: id,
        organizationId,
        ...(branchId ? { branchId } : {}),
        isActive: true,
        role: { in: [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER] },
        user: { isActive: true },
      },
      select: { id: true },
    }));
  }
  if (!exists) throw new HttpError(400, 'Tanlangan bog‘langan ma’lumot ushbu tashkilotga tegishli emas.', 'INVALID_RELATION');
}

router.get('/', async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const where: Prisma.LeadWhereInput = {
      organizationId: req.auth!.organizationId,
      ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q ? {
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          { phone: { contains: query.q } },
          { email: { contains: query.q, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          course: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          assignee: { select: { id: true, fullName: true, email: true } },
          _count: { select: { activities: true } },
          activities: {
            orderBy: { createdAt: 'desc' },
            take: 20,
            include: { actor: { select: { id: true, fullName: true } } },
          },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    res.json({
      data: items,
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

router.post('/', async (req, res, next) => {
  try {
    const body = createLeadSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    if (req.auth!.branchId && body.branchId && body.branchId !== req.auth!.branchId) {
      throw new HttpError(403, 'Siz faqat o‘zingizga biriktirilgan filialga lid qo‘sha olasiz.', 'BRANCH_SCOPE_FORBIDDEN');
    }
    const effectiveBranchId = await resolveBranchId(organizationId, req.auth!.branchId, body.branchId);
    await Promise.all([
      assertRelationBelongsToOrganization('branch', effectiveBranchId, organizationId),
      assertRelationBelongsToOrganization('course', body.courseId, organizationId),
      assertRelationBelongsToOrganization('campaign', body.campaignId, organizationId),
      assertRelationBelongsToOrganization('membership', body.assignedToId, organizationId, effectiveBranchId),
    ]);

    const created = await prisma.$transaction(async (tx) => {
      let courseId = body.courseId ?? null;
      if (!courseId && body.courseName) {
        const courseBranchId = effectiveBranchId;
        if (!courseBranchId) {
          throw new HttpError(400, 'Kurs nomi orqali lid yaratish uchun avval filialni tanlang.', 'BRANCH_REQUIRED_FOR_COURSE');
        }
        const course = await tx.course.upsert({
          where: { organizationId_branchId_name: { organizationId, branchId: courseBranchId, name: body.courseName } },
          create: { organizationId, branchId: courseBranchId, name: body.courseName },
          update: {},
          select: { id: true },
        });
        courseId = course.id;
      }

      const lead = await tx.lead.create({
        data: {
          organizationId,
          name: body.name,
          phone: body.phone,
          email: body.email || null,
          source: body.source,
          status: body.status,
          branchId: effectiveBranchId,
          courseId,
          assignedToId: body.assignedToId ?? null,
          campaignId: body.campaignId ?? null,
          campaignName: body.campaignName,
          utmSource: body.utmSource,
          utmMedium: body.utmMedium,
          utmCampaign: body.utmCampaign,
          utmContent: body.utmContent,
          utmTerm: body.utmTerm,
          notes: body.notes,
          potentialValue: body.potentialValue,
        },
      });
      await tx.leadActivity.create({
        data: {
          organizationId,
          leadId: lead.id,
          actorUserId: req.auth!.userId,
          type: ActivityType.SYSTEM,
          title: 'Yangi lid yaratildi',
          description: 'Lid CRM tizimiga qo‘shildi.',
        },
      });
      return lead;
    });

    res.status(201).json({ data: created });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const body = updateLeadSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const assignableRoles: OrgRole[] = [
      OrgRole.OWNER,
      OrgRole.ADMIN,
      OrgRole.MANAGER,
    ];

    if (
      body.assignedToId !== undefined &&
      !assignableRoles.includes(req.auth!.role)
    ) {
      throw new HttpError(403, 'Lidga menejer biriktirish uchun ruxsatingiz yo‘q.', 'ASSIGNMENT_FORBIDDEN');
    }
    const existing = await prisma.lead.findFirst({ where: { id: req.params.id, organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) } });
    if (!existing) throw new HttpError(404, 'Lid topilmadi.', 'LEAD_NOT_FOUND');

    if (req.auth!.branchId && body.branchId !== undefined && body.branchId !== req.auth!.branchId) {
      throw new HttpError(403, 'Lidni boshqa filialga ko‘chirish huquqingiz yo‘q.', 'BRANCH_SCOPE_FORBIDDEN');
    }
    const targetBranchId = body.branchId !== undefined ? body.branchId : existing.branchId;
    const movingBranch = body.branchId !== undefined && body.branchId !== existing.branchId;
    const targetAssigneeId = body.assignedToId !== undefined ? body.assignedToId : (movingBranch ? null : existing.assignedToId);
    await Promise.all([
      assertRelationBelongsToOrganization('branch', targetBranchId, organizationId),
      assertRelationBelongsToOrganization('course', body.courseId, organizationId),
      assertRelationBelongsToOrganization('membership', targetAssigneeId, organizationId, targetBranchId),
    ]);

    const updated = await prisma.$transaction(async (tx) => {
      const { courseName, ...fields } = body;
      let courseId = fields.courseId;
      if (courseName) {
        const courseBranchId = targetBranchId;
        if (!courseBranchId) {
          throw new HttpError(400, 'Kurs nomini biriktirish uchun avval filialni tanlang.', 'BRANCH_REQUIRED_FOR_COURSE');
        }
        const course = await tx.course.upsert({
          where: { organizationId_branchId_name: { organizationId, branchId: courseBranchId, name: courseName } },
          create: { organizationId, branchId: courseBranchId, name: courseName },
          update: {},
          select: { id: true },
        });
        courseId = course.id;
      }

      const lead = await tx.lead.update({
        where: { id: existing.id },
        data: {
          ...fields,
          ...(movingBranch && body.assignedToId === undefined ? { assignedToId: null } : {}),
          ...(movingBranch && body.courseId === undefined ? { courseId: null } : {}),
          ...(courseId !== undefined ? { courseId } : {}),
          email: body.email === '' ? null : body.email,
          ...((body.status === LeadStatus.WON || body.status === LeadStatus.ENROLLED) && !existing.convertedAt ? { convertedAt: new Date() } : {}),
        },
      });

      if (body.status && body.status !== existing.status) {
        await tx.leadActivity.create({
          data: {
            organizationId,
            leadId: existing.id,
            actorUserId: req.auth!.userId,
            type: ActivityType.STAGE_CHANGED,
            title: 'Lid bosqichi o‘zgartirildi',
            description: `${existing.status} → ${body.status}`,
          },
        });
      }

      if (body.assignedToId !== undefined && body.assignedToId !== existing.assignedToId) {
        const [previousAssignee, nextAssignee] = await Promise.all([
          existing.assignedToId
            ? tx.user.findUnique({ where: { id: existing.assignedToId }, select: { fullName: true } })
            : Promise.resolve(null),
          body.assignedToId
            ? tx.user.findUnique({ where: { id: body.assignedToId }, select: { fullName: true } })
            : Promise.resolve(null),
        ]);

        await tx.leadActivity.create({
          data: {
            organizationId,
            leadId: existing.id,
            actorUserId: req.auth!.userId,
            type: ActivityType.SYSTEM,
            title: 'Mas’ul menejer o‘zgartirildi',
            description: `${previousAssignee?.fullName ?? 'Tayinlanmagan'} → ${nextAssignee?.fullName ?? 'Tayinlanmagan'}`,
          },
        });
      }
      return lead;
    });

    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const lead = await prisma.lead.findFirst({
      where: { id: req.params.id, organizationId: req.auth!.organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true },
    });
    if (!lead) throw new HttpError(404, 'Lid topilmadi.', 'LEAD_NOT_FOUND');

    await prisma.lead.delete({ where: { id: lead.id } });
    res.json({ data: { deleted: true, id: lead.id } });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/activities', async (req, res, next) => {
  try {
    const lead = await prisma.lead.findFirst({
      where: { id: req.params.id, organizationId: req.auth!.organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true },
    });
    if (!lead) throw new HttpError(404, 'Lid topilmadi.', 'LEAD_NOT_FOUND');

    const activities = await prisma.leadActivity.findMany({
      where: { leadId: lead.id, organizationId: req.auth!.organizationId },
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { id: true, fullName: true } } },
    });
    res.json({ data: activities });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/activities', async (req, res, next) => {
  try {
    const body = noteSchema.parse(req.body);
    const lead = await prisma.lead.findFirst({
      where: { id: req.params.id, organizationId: req.auth!.organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
      select: { id: true },
    });
    if (!lead) throw new HttpError(404, 'Lid topilmadi.', 'LEAD_NOT_FOUND');

    const activity = await prisma.leadActivity.create({
      data: {
        organizationId: req.auth!.organizationId,
        leadId: lead.id,
        actorUserId: req.auth!.userId,
        type: ActivityType.NOTE,
        title: body.title,
        description: body.description,
      },
    });
    res.status(201).json({ data: activity });
  } catch (error) {
    next(error);
  }
});

export default router;

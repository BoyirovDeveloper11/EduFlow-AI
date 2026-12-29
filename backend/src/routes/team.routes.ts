import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { OrgRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { assertSubscriptionResourceAvailable } from '../lib/subscription-limits.js';
import { canAssignBillingManager } from '../lib/billing-manager-access.js';

const router = Router();
router.use(requireAuth);

const managementAccess = requirePermission('team.manage');
const assignableRoles = [OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER, OrgRole.ACCOUNTANT, OrgRole.BILLING_MANAGER] as const;
const passwordSchema = z.string().min(10, 'Parol kamida 10 ta belgidan iborat bo‘lishi kerak.').refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Parol 72 baytdan oshmasligi kerak.',
);

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  role: z.enum(assignableRoles),
  branchId: z.string().cuid().optional(),
});

const updateMemberSchema = z.object({
  role: z.enum(assignableRoles).optional(),
  isActive: z.boolean().optional(),
  branchId: z.string().cuid().nullable().optional(),
}).refine((body) => Object.keys(body).length > 0, {
  message: 'Kamida bitta o‘zgarish kiriting.',
});

// Used by lead assignment controls. It intentionally returns only sales roles.
router.get('/members', requirePermission('team.members.read'), async (req, res, next) => {
  try {
    const members = await prisma.membership.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        isActive: true,
        role: { in: [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER] },
        user: { isActive: true },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        role: true,
        user: { select: { id: true, fullName: true } },
      },
    });

    res.json({
      data: members.map((member) => ({
        id: member.user.id,
        fullName: member.user.fullName,
        role: member.role,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Full team management is restricted to organization owners and administrators.
router.get('/manage', managementAccess, async (req, res, next) => {
  try {
    const members = await prisma.membership.findMany({
      where: { organizationId: req.auth!.organizationId, ...(req.auth!.role === OrgRole.OWNER ? {} : { branchId: req.auth!.branchId ?? '__none__' }) },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        role: true,
        isActive: true,
        branchId: true,
        branch: { select: { id: true, name: true } },
        createdAt: true,
        user: { select: { id: true, fullName: true, email: true, isActive: true } },
      },
      take: 300,
    });

    res.json({
      data: members.map((member) => ({
        id: member.user.id,
        membershipId: member.id,
        fullName: member.user.fullName,
        email: member.user.email,
        role: member.role,
        isActive: member.isActive && member.user.isActive,
        branchId: member.branchId,
        branch: member.branch,
        branchName: member.branch?.name ?? (member.role === OrgRole.BILLING_MANAGER ? 'Butun tashkilot bo‘yicha' : 'Belgilanmagan'),
        createdAt: member.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/manage', managementAccess, async (req, res, next) => {
  try {
    const body = createMemberSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const actorRole = req.auth!.role;
    const email = body.email.toLowerCase();
    const assignedBranchId = body.role === OrgRole.BILLING_MANAGER ? undefined : body.branchId;
    if (body.role !== OrgRole.BILLING_MANAGER && !assignedBranchId) {
      throw new HttpError(400, 'Xodim uchun filial tanlang.', 'BRANCH_REQUIRED');
    }
    const branch = assignedBranchId ? await prisma.branch.findFirst({
      where: { id: assignedBranchId, organizationId, isActive: true, ...(actorRole === OrgRole.OWNER ? {} : { id: req.auth!.branchId ?? '__none__' }) },
      select: { id: true, name: true },
    }) : null;
    if (assignedBranchId && !branch) throw new HttpError(400, 'Tanlangan filial faol emas yoki sizga biriktirilmagan.', 'INVALID_BRANCH');

    if (body.role === OrgRole.ADMIN && actorRole !== OrgRole.OWNER) {
      throw new HttpError(403, 'Yangi administratorni faqat markaz egasi tayinlay oladi.', 'ROLE_ASSIGNMENT_FORBIDDEN');
    }
    if (body.role === OrgRole.BILLING_MANAGER && !canAssignBillingManager(actorRole)) {
      throw new HttpError(403, 'Billing Manager rolini faqat markaz egasi tayinlay oladi.', 'ROLE_ASSIGNMENT_FORBIDDEN');
    }

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new HttpError(409, 'Bu email bilan EduFlow AI hisob qaydnomasi mavjud. Boshqa email kiriting.', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const member = await prisma.$transaction(async (tx) => {
      await assertSubscriptionResourceAvailable(tx, organizationId, 'staff');
      const user = await tx.user.create({
        data: { fullName: body.fullName, email, passwordHash },
        select: { id: true, fullName: true, email: true, isActive: true },
      });
      const membership = await tx.membership.create({
        data: { organizationId, userId: user.id, branchId: assignedBranchId ?? null, role: body.role, isActive: true },
        select: { id: true, role: true, branchId: true, isActive: true, createdAt: true },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: req.auth!.userId,
          branchId: membership.branchId ?? req.auth!.branchId,
          actorRole: req.auth!.role,
          action: 'TEAM_MEMBER_CREATED',
          entityType: 'Membership',
          entityId: membership.id,
          metadata: { memberUserId: user.id, role: body.role },
        },
      });
      return { user, membership };
    });

    res.status(201).json({
      data: {
        id: member.user.id,
        membershipId: member.membership.id,
        fullName: member.user.fullName,
        email: member.user.email,
        role: member.membership.role,
        isActive: member.membership.isActive,
        branchId: member.membership.branchId,
        branchName: branch?.name ?? (body.role === OrgRole.BILLING_MANAGER ? 'Butun tashkilot bo‘yicha' : '—'),
        createdAt: member.membership.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/manage/:userId', managementAccess, async (req, res, next) => {
  try {
    const userId = z.string().cuid().parse(req.params.userId);
    const body = updateMemberSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const actorRole = req.auth!.role;

    if (userId === req.auth!.userId) {
      throw new HttpError(400, 'O‘z hisobingizning rolini yoki faolligini shu oynadan o‘zgartira olmaysiz.', 'SELF_UPDATE_FORBIDDEN');
    }

    const target = await prisma.membership.findFirst({
      where: { organizationId, userId, ...(actorRole === OrgRole.OWNER ? {} : { branchId: req.auth!.branchId ?? '__none__' }) },
      select: { id: true, role: true, isActive: true, branchId: true, user: { select: { isActive: true } } },
    });
    if (!target) throw new HttpError(404, 'Xodim topilmadi.', 'TEAM_MEMBER_NOT_FOUND');

    if (target.role === OrgRole.OWNER) {
      throw new HttpError(403, 'Markaz egasining asosiy ruxsatlarini bu oynadan o‘zgartirib bo‘lmaydi.', 'OWNER_PROTECTED');
    }
    if (actorRole === OrgRole.ADMIN && (target.role === OrgRole.ADMIN || target.role === OrgRole.BILLING_MANAGER)) {
      throw new HttpError(403, 'Administrator boshqa administrator yoki Billing Manager hisobini boshqara olmaydi.', 'PRIVILEGED_MEMBER_PROTECTED');
    }
    const nextRole = body.role ?? target.role;
    if (nextRole === OrgRole.ADMIN && actorRole !== OrgRole.OWNER) {
      throw new HttpError(403, 'Administrator rolini faqat markaz egasi tayinlay oladi.', 'ROLE_ASSIGNMENT_FORBIDDEN');
    }
    if (nextRole === OrgRole.BILLING_MANAGER && !canAssignBillingManager(actorRole)) {
      throw new HttpError(403, 'Billing Manager rolini faqat markaz egasi tayinlay oladi.', 'ROLE_ASSIGNMENT_FORBIDDEN');
    }
    const nextBranchId = nextRole === OrgRole.BILLING_MANAGER
      ? null
      : body.branchId !== undefined
        ? body.branchId
        : target.branchId;
    if (nextRole !== OrgRole.BILLING_MANAGER && !nextBranchId) {
      throw new HttpError(400, 'Bu rol uchun faol filial biriktirilishi kerak.', 'BRANCH_REQUIRED');
    }
    if (nextBranchId && (body.branchId !== undefined || nextBranchId !== target.branchId)) {
      const branch = await prisma.branch.findFirst({
        where: { id: nextBranchId, organizationId, isActive: true, ...(actorRole === OrgRole.OWNER ? {} : { id: req.auth!.branchId ?? '__none__' }) },
        select: { id: true },
      });
      if (!branch) throw new HttpError(400, 'Tanlangan filial faol emas yoki sizga biriktirilmagan.', 'INVALID_BRANCH');
      if (nextBranchId !== target.branchId) {
        const assignedGroups = await prisma.studyGroup.count({
          where: { organizationId, teacherId: userId, isActive: true, branchId: { not: nextBranchId } },
        });
        if (assignedGroups > 0) {
          throw new HttpError(409, `Xodimga ${assignedGroups} ta boshqa filial guruhi biriktirilgan. Avval guruh o‘qituvchisini o‘zgartiring.`, 'MEMBER_HAS_GROUPS_IN_OTHER_BRANCH');
        }
      }
    }

    const countedStaffRoles: OrgRole[] = [OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER, OrgRole.ACCOUNTANT, OrgRole.BILLING_MANAGER];
    const currentlyCountsAsStaff = target.isActive && target.user.isActive && countedStaffRoles.includes(target.role);
    const nextMembershipActive = body.isActive ?? target.isActive;
    const willCountAsStaff = nextMembershipActive && target.user.isActive && countedStaffRoles.includes(nextRole);

    const updated = await prisma.$transaction(async (tx) => {
      if (willCountAsStaff && !currentlyCountsAsStaff) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'staff');
      }
      return tx.membership.update({
        where: { id: target.id },
        data: {
          ...(body.role !== undefined ? { role: body.role } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          branchId: nextBranchId,
        },
        include: { branch: { select: { id: true, name: true } }, user: { select: { id: true, fullName: true, email: true, isActive: true } } },
      });
    });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: req.auth!.userId,
        branchId: updated.branchId ?? req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'TEAM_MEMBER_UPDATED',
        entityType: 'Membership',
        entityId: updated.id,
        metadata: {
          memberUserId: userId,
          previousRole: target.role,
          role: updated.role,
          isActive: updated.isActive,
          previousBranchId: target.branchId,
          branchId: updated.branchId,
        },
      },
    });

    res.json({
      data: {
        id: updated.user.id,
        membershipId: updated.id,
        fullName: updated.user.fullName,
        email: updated.user.email,
        role: updated.role,
        isActive: updated.isActive && updated.user.isActive,
        branchId: updated.branchId,
        branch: updated.branch,
        branchName: updated.branch?.name ?? (updated.role === OrgRole.BILLING_MANAGER ? 'Butun tashkilot bo‘yicha' : 'Belgilanmagan'),
        createdAt: updated.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});


// Parol qayta ko‘rsatilmaydi (bazada faqat hash saqlanadi); admin bir martalik yangi parol yaratishi mumkin.
router.post('/manage/:userId/reset-password', managementAccess, async (req, res, next) => {
  try {
    const userId = z.string().cuid().parse(req.params.userId);
    const organizationId = req.auth!.organizationId;
    const actorRole = req.auth!.role;
    if (userId === req.auth!.userId) throw new HttpError(400, 'O‘z parolingizni bu bo‘limdan tiklay olmaysiz.', 'SELF_PASSWORD_RESET_FORBIDDEN');

    const target = await prisma.membership.findFirst({
      where: { organizationId, userId, ...(actorRole === OrgRole.OWNER ? {} : { branchId: req.auth!.branchId ?? '__none__' }) },
      select: { id: true, role: true, branchId: true, user: { select: { email: true, fullName: true } } },
    });
    if (!target) throw new HttpError(404, 'Xodim topilmadi.', 'TEAM_MEMBER_NOT_FOUND');
    if (target.role === OrgRole.OWNER) throw new HttpError(403, 'Markaz egasining parolini bu oynadan tiklab bo‘lmaydi.', 'OWNER_PROTECTED');
    if (actorRole === OrgRole.ADMIN && target.role === OrgRole.BILLING_MANAGER) throw new HttpError(403, 'Administrator Billing Manager parolini tiklay olmaydi.', 'PRIVILEGED_MEMBER_PROTECTED');
    if (actorRole === OrgRole.ADMIN && target.role === OrgRole.ADMIN) throw new HttpError(403, 'Administrator boshqa administrator hisobini boshqara olmaydi.', 'ADMIN_MEMBER_PROTECTED');

    const temporaryPassword = randomBytes(18).toString('base64url');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId: target.branchId ?? req.auth!.branchId, actorRole: req.auth!.role, action: 'TEAM_MEMBER_PASSWORD_RESET', entityType: 'User', entityId: userId } });
    });

    res.json({ data: { email: target.user.email, fullName: target.user.fullName, temporaryPassword } });
  } catch (error) { next(error); }
});

export default router;

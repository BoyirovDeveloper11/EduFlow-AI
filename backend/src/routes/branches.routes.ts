import { Router } from 'express';
import { OrgRole } from '@prisma/client';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { assertSubscriptionResourceAvailable } from '../lib/subscription-limits.js';

const router = Router();
router.use(requireAuth);

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().max(240).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
});
const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  address: z.string().trim().max(240).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Kamida bitta maydon kiriting.' });

router.get('/', requirePermission('branches.read'), async (req, res, next) => {
  try {
    const { organizationId, role, branchId } = req.auth!;
    const branches = await prisma.branch.findMany({
      where: { organizationId, ...(role === OrgRole.OWNER ? {} : { id: branchId ?? '__none__' }) },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true, name: true, address: true, phone: true, isActive: true, createdAt: true,
        _count: { select: { memberships: { where: { isActive: true } }, students: true, groups: true, leads: true } },
      },
      take: 200,
    });
    res.json({ data: branches.map(({ _count, ...branch }) => ({ ...branch, counts: _count })) });
  } catch (error) { next(error); }
});

router.post('/', requirePermission('branches.manage'), async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const branch = await prisma.$transaction(async (tx) => {
      await assertSubscriptionResourceAvailable(tx, organizationId, 'branches');
      const existing = await tx.branch.findFirst({ where: { organizationId, name: body.name }, select: { id: true } });
      if (existing) throw new HttpError(409, 'Bu nomdagi filial mavjud.', 'BRANCH_NAME_EXISTS');
      const created = await tx.branch.create({
        data: { organizationId, name: body.name, address: body.address || null, phone: body.phone || null },
        select: { id: true, name: true, address: true, phone: true, isActive: true, createdAt: true },
      });
      await tx.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId: created.id, actorRole: req.auth!.role, action: 'BRANCH_CREATED', entityType: 'Branch', entityId: created.id } });
      return created;
    });
    res.status(201).json({ data: branch });
  } catch (error) { next(error); }
});

router.patch('/:id', requirePermission('branches.manage'), async (req, res, next) => {
  try {
    const id = z.string().cuid().parse(req.params.id);
    const body = updateSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const existing = await prisma.branch.findFirst({ where: { id, organizationId }, select: { id: true, isActive: true } });
    if (!existing) throw new HttpError(404, 'Filial topilmadi.', 'BRANCH_NOT_FOUND');
    if (body.name) {
      const duplicate = await prisma.branch.findFirst({ where: { organizationId, name: body.name, id: { not: id } }, select: { id: true } });
      if (duplicate) throw new HttpError(409, 'Bu nomdagi filial allaqachon mavjud.', 'BRANCH_NAME_EXISTS');
    }
    if (body.isActive === false && existing.isActive) {
      const [activeBranches, activeMemberships] = await Promise.all([
        prisma.branch.count({ where: { organizationId, isActive: true } }),
        prisma.membership.count({ where: { organizationId, branchId: id, isActive: true, user: { isActive: true } } }),
      ]);
      if (activeBranches <= 1) throw new HttpError(409, 'Markazda kamida bitta faol filial qolishi kerak.', 'LAST_ACTIVE_BRANCH');
      if (activeMemberships > 0) {
        throw new HttpError(409, `Bu filialda ${activeMemberships} ta faol xodim bor. Avval ularni boshqa faol filialga ko‘chiring.`, 'BRANCH_HAS_ACTIVE_MEMBERS');
      }
    }
    const updated = await prisma.$transaction(async (tx) => {
      if (body.isActive === true && !existing.isActive) {
        await assertSubscriptionResourceAvailable(tx, organizationId, 'branches');
      }
      const result = await tx.branch.update({
        where: { id },
        data: { ...body, address: body.address === '' ? null : body.address, phone: body.phone === '' ? null : body.phone },
        select: { id: true, name: true, address: true, phone: true, isActive: true, updatedAt: true },
      });
      await tx.auditLog.create({ data: { organizationId, userId: req.auth!.userId, branchId: req.auth!.branchId ?? id, actorRole: req.auth!.role, action: 'BRANCH_UPDATED', entityType: 'Branch', entityId: id, metadata: body } });
      return result;
    });
    res.json({ data: updated });
  } catch (error) { next(error); }
});

export default router;

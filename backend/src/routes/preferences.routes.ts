import { OrgRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { hasOrgPermission } from '../lib/rbac.js';

const router = Router();
router.use(requireAuth);

const preferencesSchema = z.object({
  locale: z.enum(['uz', 'en', 'ru']).optional(),
  currency: z.enum(['UZS', 'USD', 'RUB']).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Kamida bitta sozlamani tanlang.' });

router.get('/', requirePermission('preferences.read'), async (req, res, next) => {
  try {
    const [user, organization] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.auth!.userId }, select: { locale: true } }),
      prisma.organization.findUnique({ where: { id: req.auth!.organizationId }, select: { currency: true } }),
    ]);
    if (!user || !organization) throw new HttpError(404, 'Sozlamalar topilmadi.', 'PREFERENCES_NOT_FOUND');
    res.json({ data: { locale: user.locale, currency: organization.currency } });
  } catch (error) { next(error); }
});

router.patch('/', requirePermission('preferences.read'), async (req, res, next) => {
  try {
    const body = preferencesSchema.parse(req.body);
    const { userId, organizationId, role } = req.auth!;
    if (body.currency && !hasOrgPermission(role, 'preferences.organization.manage')) {
      throw new HttpError(403, 'Asosiy valyutani faqat markaz egasi yoki administrator o‘zgartira oladi.', 'CURRENCY_PERMISSION_REQUIRED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.locale) await tx.user.update({ where: { id: userId }, data: { locale: body.locale } });
      const organization = body.currency
        ? await tx.organization.update({ where: { id: organizationId }, data: { currency: body.currency }, select: { currency: true } })
        : await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { currency: true } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { locale: true } });
      if (body.currency) {
        await tx.auditLog.create({
          data: {
            organizationId,
            userId,
            branchId: req.auth!.branchId,
            actorRole: req.auth!.role,
            action: 'ORGANIZATION_CURRENCY_CHANGED',
            entityType: 'Organization',
            entityId: organizationId,
            metadata: { newCurrency: body.currency, existingRecordsConverted: false },
          },
        });
      }
      return { locale: user.locale, currency: organization.currency };
    });
    res.json({ data: updated });
  } catch (error) { next(error); }
});

export default router;

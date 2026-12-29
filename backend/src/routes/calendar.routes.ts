import { CalendarSyncStatus, OrgRole } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { resolveBranchId } from '../lib/branch-scope.js';
import { deleteGoogleCalendarEvent, getGoogleConnection, syncCalendarEvent } from '../lib/google-calendar.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
const viewRoles = requirePermission('calendar.read');
const manageRoles = requirePermission('calendar.manage');

const createSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  location: z.string().trim().max(300).optional().nullable(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  branchId: z.string().cuid().optional().nullable(),
}).superRefine((value, context) => {
  if (value.endsAt <= value.startsAt) context.addIssue({ code: 'custom', path: ['endsAt'], message: 'Tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.' });
});


const updateSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  location: z.string().trim().max(300).optional().nullable(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Kamida bitta maydonni o‘zgartiring.' });

router.get('/events', viewRoles, async (req, res, next) => {
  try {
    const from = req.query.from ? z.coerce.date().parse(req.query.from) : new Date(Date.now() - 30 * 86400_000);
    const to = req.query.to ? z.coerce.date().parse(req.query.to) : new Date(Date.now() + 180 * 86400_000);
    const events = await prisma.calendarEvent.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        startsAt: { gte: from, lte: to },
      },
      orderBy: { startsAt: 'asc' }, take: 300,
      include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
    });
    const google = await getGoogleConnection(req.auth!.organizationId);
    res.json({ data: events, meta: { googleConnected: Boolean(google) } });
  } catch (error) { next(error); }
});

router.post('/events', manageRoles, async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    if (req.auth!.branchId && body.branchId && body.branchId !== req.auth!.branchId) {
      throw new HttpError(403, 'Siz faqat o‘zingizga biriktirilgan filial uchun hodisa yarata olasiz.', 'BRANCH_SCOPE_FORBIDDEN');
    }
    const branchId = await resolveBranchId(organizationId, req.auth!.branchId, body.branchId);
    if (branchId) {
      const validBranch = await prisma.branch.findFirst({ where: { id: branchId, organizationId, isActive: true }, select: { id: true } });
      if (!validBranch) throw new HttpError(400, 'Tanlangan filial mavjud emas yoki faol emas.', 'INVALID_BRANCH');
    }
    const google = await getGoogleConnection(organizationId);
    const created = await prisma.calendarEvent.create({
      data: {
        organizationId, branchId, createdById: req.auth!.userId,
        title: body.title, description: body.description || null, location: body.location || null,
        startsAt: body.startsAt, endsAt: body.endsAt,
        syncStatus: google ? CalendarSyncStatus.PENDING : CalendarSyncStatus.NOT_CONNECTED,
      },
      include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
    });
    if (google) {
      try {
        const result = await syncCalendarEvent(created.id, organizationId);
        const fresh = await prisma.calendarEvent.findUnique({ where: { id: created.id }, include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } } });
        res.status(201).json({ data: fresh ?? created, sync: result });
        return;
      } catch (error) {
        const fresh = await prisma.calendarEvent.findUnique({ where: { id: created.id }, include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } } });
        res.status(201).json({ data: fresh ?? created, warning: error instanceof Error ? error.message : 'Google bilan sinxronlash muvaffaqiyatsiz.' });
        return;
      }
    }
    res.status(201).json({ data: created });
  } catch (error) { next(error); }
});


router.patch('/events/:id', manageRoles, async (req, res, next) => {
  try {
    const eventId = z.string().parse(req.params.id);
    const body = updateSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const existing = await prisma.calendarEvent.findFirst({
      where: {
        id: eventId,
        organizationId,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
      },
    });
    if (!existing) throw new HttpError(404, 'Kalendar hodisasi topilmadi.', 'CALENDAR_EVENT_NOT_FOUND');

    const startsAt = body.startsAt ?? existing.startsAt;
    const endsAt = body.endsAt ?? existing.endsAt;
    if (endsAt <= startsAt) {
      throw new HttpError(400, 'Tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.', 'INVALID_EVENT_TIME_RANGE');
    }

    const google = await getGoogleConnection(organizationId);
    const updated = await prisma.calendarEvent.update({
      where: { id: existing.id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description || null } : {}),
        ...(body.location !== undefined ? { location: body.location || null } : {}),
        startsAt,
        endsAt,
        syncStatus: google ? CalendarSyncStatus.PENDING : (existing.googleEventId ? CalendarSyncStatus.ERROR : CalendarSyncStatus.NOT_CONNECTED),
        syncError: null,
      },
      include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
    });

    if (google) {
      try {
        const sync = await syncCalendarEvent(updated.id, organizationId);
        const fresh = await prisma.calendarEvent.findUnique({
          where: { id: updated.id },
          include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
        });
        res.json({ data: fresh ?? updated, sync });
        return;
      } catch (error) {
        const fresh = await prisma.calendarEvent.findUnique({
          where: { id: updated.id },
          include: { branch: { select: { id: true, name: true } }, createdBy: { select: { id: true, fullName: true } } },
        });
        res.json({ data: fresh ?? updated, warning: error instanceof Error ? error.message : 'Google bilan sinxronlash muvaffaqiyatsiz.' });
        return;
      }
    }

    res.json({
      data: updated,
      ...(existing.googleEventId ? { warning: 'EduFlow’dagi ma’lumot yangilandi, ammo Google Calendar sinxronlash uchun qayta ulanish kerak.' } : {}),
    });
  } catch (error) { next(error); }
});

router.post('/sync', manageRoles, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const connection = await getGoogleConnection(organizationId);
    if (!connection) throw new HttpError(409, 'Avval Google Calendar’ni ulang.', 'GOOGLE_NOT_CONNECTED');
    const events = await prisma.calendarEvent.findMany({
      where: { organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}), syncStatus: { in: [CalendarSyncStatus.PENDING, CalendarSyncStatus.ERROR, CalendarSyncStatus.NOT_CONNECTED] } },
      orderBy: { startsAt: 'asc' }, take: 100,
      select: { id: true },
    });
    let synced = 0;
    const errors: string[] = [];
    for (const event of events) {
      try { const result = await syncCalendarEvent(event.id, organizationId); if (result.synced) synced += 1; }
      catch (error) { errors.push(error instanceof Error ? error.message : 'Sinxronlash xatosi.'); }
    }
    res.json({ data: { total: events.length, synced, failed: errors.length, errors: errors.slice(0, 5) } });
  } catch (error) { next(error); }
});

router.delete('/events/:id', manageRoles, async (req, res, next) => {
  try {
    const event = await prisma.calendarEvent.findFirst({
      where: { id: z.string().parse(req.params.id), organizationId: req.auth!.organizationId, ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}) },
    });
    if (!event) throw new HttpError(404, 'Kalendar hodisasi topilmadi.', 'CALENDAR_EVENT_NOT_FOUND');
    await deleteGoogleCalendarEvent(event);
    await prisma.calendarEvent.delete({ where: { id: event.id } });
    res.json({ data: { deleted: true } });
  } catch (error) { next(error); }
});

export default router;

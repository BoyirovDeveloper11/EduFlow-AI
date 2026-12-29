import { OrgRole, Prisma } from '@prisma/client';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { auditAccessScope, auditActionFilter, csvSafeCell, sanitizeAuditMetadata } from '../lib/audit-security.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function isValidDateOnly(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  q: z.string().trim().max(100).optional(),
  action: z.string().trim().max(100).optional(),
  entityType: z.string().trim().max(80).optional(),
  branchId: z.string().cuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateOnly, 'Sana noto‘g‘ri.').optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateOnly, 'Sana noto‘g‘ri.').optional(),
});
type AuditQuery = z.infer<typeof querySchema>;

function scopeForRequest(req: Request) {
  const actor = req.auth!;
  const scope = auditAccessScope(actor.role, actor.branchId);
  if (scope === 'DENIED') throw new HttpError(403, 'Sizda faoliyat tarixini ko‘rish ruxsati yo‘q.', 'AUDIT_ACCESS_FORBIDDEN');
  return scope;
}

async function buildWhere(req: Request, query: AuditQuery): Promise<Prisma.AuditLogWhereInput> {
  const actor = req.auth!;
  const scope = scopeForRequest(req);
  const clauses: Prisma.AuditLogWhereInput[] = [{ organizationId: actor.organizationId }];

  if (scope === 'BRANCH' || scope === 'FINANCE') {
    if (!actor.branchId) throw new HttpError(403, 'Audit uchun faol filial biriktirilmagan.', 'AUDIT_BRANCH_REQUIRED');
    clauses.push({ branchId: actor.branchId });
  } else if (scope === 'ORGANIZATION' && query.branchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: query.branchId, organizationId: actor.organizationId },
      select: { id: true },
    });
    if (!branch) throw new HttpError(400, 'Tanlangan filial ushbu tashkilotga tegishli emas.', 'INVALID_BRANCH');
    clauses.push({ branchId: branch.id });
  }

  const actionFilter = auditActionFilter(scope);
  if (actionFilter) clauses.push(actionFilter);

  if (query.action) clauses.push({ action: { contains: query.action, mode: 'insensitive' } });
  if (query.entityType) clauses.push({ entityType: { contains: query.entityType, mode: 'insensitive' } });
  if (query.from || query.to) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) {
      const from = new Date(`${query.from}T00:00:00.000Z`);
      if (Number.isNaN(from.getTime())) throw new HttpError(400, 'Boshlanish sanasi noto‘g‘ri.', 'INVALID_AUDIT_DATE');
      createdAt.gte = from;
    }
    if (query.to) {
      const to = new Date(`${query.to}T00:00:00.000Z`);
      if (Number.isNaN(to.getTime())) throw new HttpError(400, 'Tugash sanasi noto‘g‘ri.', 'INVALID_AUDIT_DATE');
      to.setUTCDate(to.getUTCDate() + 1);
      createdAt.lt = to;
    }
    if (createdAt.gte && createdAt.lt && createdAt.gte >= createdAt.lt) {
      throw new HttpError(400, 'Sana oralig‘i noto‘g‘ri.', 'INVALID_AUDIT_RANGE');
    }
    clauses.push({ createdAt });
  }
  if (query.q) {
    clauses.push({ OR: [
      { action: { contains: query.q, mode: 'insensitive' } },
      { entityType: { contains: query.q, mode: 'insensitive' } },
      { entityId: { contains: query.q, mode: 'insensitive' } },
      { user: { is: { fullName: { contains: query.q, mode: 'insensitive' } } } },
    ] });
  }
  return { AND: clauses };
}

function serializeAudit(item: {
  id: string; action: string; entityType: string; entityId: string | null; actorRole: OrgRole | null;
  ipAddress: string | null; userAgent: string | null; metadata: Prisma.JsonValue | null; createdAt: Date;
  user: { id: string; fullName: string } | null;
  branch: { id: string; name: string } | null;
}) {
  return {
    id: item.id,
    action: item.action,
    entityType: item.entityType,
    entityId: item.entityId,
    actorRole: item.actorRole,
    actor: item.user ? { id: item.user.id, fullName: item.user.fullName } : null,
    branch: item.branch,
    ipAddress: item.ipAddress,
    userAgent: item.userAgent,
    metadata: sanitizeAuditMetadata(item.metadata),
    createdAt: item.createdAt,
  };
}

const includeAuditActor = {
  user: { select: { id: true, fullName: true } },
  branch: { select: { id: true, name: true } },
} as const;

router.get('/export', async (req, res, next) => {
  try {
    const query = querySchema.omit({ page: true, limit: true }).parse(req.query);
    const where = await buildWhere(req, { ...query, page: 1, limit: 100 });
    const items = await prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5000,
      include: includeAuditActor,
    });
    const header = ['Sana', 'Amal', 'Obyekt', 'Obyekt ID', 'Xodim', 'Rol', 'Filial', 'IP', 'Tafsilot'];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const item of items) {
      const row = serializeAudit(item);
      lines.push([
        row.createdAt.toISOString(), row.action, row.entityType, row.entityId,
        row.actor?.fullName ?? 'Tizim', row.actorRole, row.branch?.name,
        row.ipAddress, row.metadata,
      ].map(csvSafeCell).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eduflow-audit-logs.csv"');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const query = querySchema.parse(req.query);
    const where = await buildWhere(req, query);
    const [items, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: includeAuditActor,
      }),
      prisma.auditLog.count({ where }),
    ]);
    res.json({
      data: items.map(serializeAudit),
      meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

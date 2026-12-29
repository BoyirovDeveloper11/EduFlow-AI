import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { auditEventForMutation } from '../lib/audit-security.js';

const SENSITIVE_FIELD = /(password|passcode|token|secret|authorization|api.?key|cookie|refresh)/i;

/**
 * Captures successful mutations in modules that previously had no central
 * AuditLog writes. Payload values are never copied; only changed field names
 * and the route are retained. Existing modules with detailed transactional
 * audit entries keep their current behavior and are not duplicated here.
 */
export function auditUntrackedMutations(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return next();

  const pathname = req.path.split('?')[0];
  const event = auditEventForMutation(method, pathname);
  if (!event) return next();

  const changedFields = Object.keys((req.body ?? {}) as Record<string, unknown>)
    .filter((key) => !SENSITIVE_FIELD.test(key))
    .slice(0, 30);
  const startedAt = new Date();

  res.on('finish', () => {
    const actor = req.auth;
    if (!actor || res.statusCode < 200 || res.statusCode >= 400) return;

    void prisma.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        userId: actor.userId,
        branchId: actor.branchId,
        actorRole: actor.role,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        metadata: {
          source: 'API_MUTATION',
          method,
          path: pathname.slice(0, 240),
          statusCode: res.statusCode,
          changedFields,
          requestedAt: startedAt.toISOString(),
        },
        ipAddress: (req.ip || req.socket.remoteAddress || '').slice(0, 64) || null,
        userAgent: (req.get('user-agent') || '').slice(0, 512) || null,
      },
    }).catch((error: unknown) => {
      // Audit failures must not change the result of an already completed business action.
      console.error('[audit] Failed to persist API mutation event:', error instanceof Error ? error.message : 'unknown error');
    });
  });

  next();
}

import type { NextFunction, Request, Response } from 'express';
import { OrgRole } from '@prisma/client';
import { ACCESS_COOKIE, verifyAccessToken } from '../lib/auth-tokens.js';
import { prisma } from '../lib/prisma.js';
import { isBillingManagerApiAccessAllowed } from '../lib/billing-manager-access.js';
import { hasOrgPermission, type OrgPermission } from '../lib/rbac.js';
import { isValidBranchMembership } from '../lib/branch-scope.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const cookieToken = req.cookies?.[ACCESS_COOKIE] as string | undefined;
    const authorization = req.headers.authorization;
    const bearerToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Tizimga kirish talab qilinadi.' } });
      return;
    }

    const claims = verifyAccessToken(token);
    const membership = await prisma.membership.findFirst({
      where: {
        userId: claims.sub,
        organizationId: claims.organizationId,
        isActive: true,
        user: { isActive: true },
      },
      select: { role: true, branchId: true, branch: { select: { id: true, organizationId: true, isActive: true } }, user: { select: { email: true } } },
    });

    if (!membership) {
      res.status(401).json({ error: { code: 'SESSION_REVOKED', message: 'Sessiya faol emas. Qayta kiring.' } });
      return;
    }

    // Billing Manager is intentionally restricted at the API boundary, not only in React navigation.
    // The role can load its own session and access organization billing endpoints only.
    if (!isBillingManagerApiAccessAllowed(membership.role, req.baseUrl)) {
      void prisma.auditLog.create({
        data: {
          organizationId: claims.organizationId,
          userId: claims.sub,
          branchId: membership.branchId,
          actorRole: membership.role,
          action: 'ACCESS_DENIED',
          entityType: 'API',
          metadata: { reason: 'BILLING_MANAGER_SCOPE', method: req.method, path: req.originalUrl.split('?')[0].slice(0, 240) },
          ipAddress: (req.ip || req.socket.remoteAddress || '').slice(0, 64) || null,
          userAgent: (req.get('user-agent') || '').slice(0, 512) || null,
        },
      }).catch((error: unknown) => console.error('[audit] Failed to persist Billing Manager access-denied event:', error instanceof Error ? error.message : 'unknown error'));
      res.status(403).json({ error: { code: 'BILLING_MANAGER_SCOPE_FORBIDDEN', message: 'Billing Manager faqat ruxsat berilgan bo‘limlardan foydalanishi mumkin.' } });
      return;
    }

    if (membership.role !== OrgRole.OWNER && membership.role !== OrgRole.BILLING_MANAGER && !isValidBranchMembership(claims.organizationId, membership.branchId, membership.branch)) {
      res.status(403).json({ error: { code: 'BRANCH_ACCESS_DISABLED', message: 'Sizga biriktirilgan filial faol emas. Markaz egasi bilan bog‘laning.' } });
      return;
    }

    const requestedBranchId = req.header('X-EduFlow-Branch-Id')?.trim();
    // OWNER is organization-wide unless explicitly selecting one active branch.
    let effectiveBranchId = membership.role === OrgRole.OWNER ? null : membership.branchId;
    if (membership.role === OrgRole.OWNER && requestedBranchId) {
      const selectedBranch = await prisma.branch.findFirst({
        where: { id: requestedBranchId, organizationId: claims.organizationId, isActive: true },
        select: { id: true },
      });
      if (!selectedBranch) {
        res.status(403).json({ error: { code: 'INVALID_BRANCH_CONTEXT', message: 'Tanlangan filial mavjud emas yoki faol emas. Filiallar ro‘yxatidan boshqasini tanlang.' } });
        return;
      }
      effectiveBranchId = selectedBranch.id;
    } else if (membership.role !== OrgRole.OWNER && membership.role !== OrgRole.BILLING_MANAGER && requestedBranchId && requestedBranchId !== membership.branchId) {
      res.status(403).json({ error: { code: 'BRANCH_SCOPE_FORBIDDEN', message: 'Siz faqat o‘zingizga biriktirilgan filial ma’lumotlarini ko‘ra olasiz.' } });
      return;
    }

    req.auth = {
      userId: claims.sub,
      organizationId: claims.organizationId,
      branchId: effectiveBranchId,
      role: membership.role,
      email: membership.user.email,
    };
    next();
  } catch {
    res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'Sessiya yaroqsiz yoki muddati tugagan.' } });
  }
}

export function requireRoles(...allowedRoles: OrgRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Bu amal uchun ruxsatingiz yo‘q.' } });
      return;
    }
    next();
  };
}


/** Fine-grained organization permission guard backed by the central RBAC matrix. */
export function requirePermission(permission: OrgPermission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !hasOrgPermission(req.auth.role, permission)) {
      if (req.auth) {
        void prisma.auditLog.create({
          data: {
            organizationId: req.auth.organizationId,
            userId: req.auth.userId,
            branchId: req.auth.branchId,
            actorRole: req.auth.role,
            action: 'ACCESS_DENIED',
            entityType: 'API',
            metadata: { permission, method: req.method, path: req.originalUrl.split('?')[0].slice(0, 240) },
            ipAddress: (req.ip || req.socket.remoteAddress || '').slice(0, 64) || null,
            userAgent: (req.get('user-agent') || '').slice(0, 512) || null,
          },
        }).catch((error: unknown) => console.error('[audit] Failed to persist access-denied event:', error instanceof Error ? error.message : 'unknown error'));
      }
      res.status(403).json({ error: { code: 'PERMISSION_DENIED', permission, message: 'Bu amal uchun ruxsatingiz yo‘q.' } });
      return;
    }
    next();
  };
}

import { Router, type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { OrgRole } from '@prisma/client';
import { env } from '../config/env.js';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  cookieOptions,
  createRefreshToken,
  hashRefreshToken,
  persistRefreshToken,
  signAccessToken,
} from '../lib/auth-tokens.js';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'AUTH_RATE_LIMIT', message: 'Juda ko‘p urinish. 15 daqiqadan keyin qayta urinib ko‘ring.' } },
});

const passwordSchema = z.string().min(10).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
  message: 'Parol 72 baytdan oshmasligi kerak.',
});
const loginPasswordSchema = z.string().min(1).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
  message: 'Parol noto‘g‘ri formatda.',
});

function clearAuthCookies(res: Response) {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  } as const;
  res.clearCookie(ACCESS_COOKIE, options);
  res.clearCookie(REFRESH_COOKIE, options);
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  organizationName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: loginPasswordSchema,
});

function slugify(value: string) {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42) || 'organization';
  return `${base}-${randomUUID().slice(0, 8)}`;
}

async function writeAuthenticationAudit(input: {
  organizationId: string;
  userId: string;
  role: OrgRole;
  action: string;
  entityType?: string;
  entityId?: string | null;
  branchId?: string | null;
  req: Request;
  metadata?: Record<string, string | number | boolean | null>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        branchId: input.branchId ?? null,
        actorRole: input.role,
        action: input.action,
        entityType: input.entityType ?? 'Authentication',
        entityId: input.entityId ?? input.userId,
        ipAddress: (input.req.ip || input.req.socket.remoteAddress || '').slice(0, 64) || null,
        userAgent: (input.req.get('user-agent') || '').slice(0, 512) || null,
        metadata: input.metadata ?? {},
      },
    });
  } catch (error) {
    // Login and logout must remain available even if an audit write is temporarily unavailable.
    console.error('[audit] Failed to persist authentication event:', error instanceof Error ? error.message : 'unknown error');
  }
}

async function issueSession(
  res: Response,
  user: { id: string; email: string; fullName: string; locale: string },
  organizationId: string,
  role: OrgRole,
) {
  const refreshToken = createRefreshToken();
  await persistRefreshToken(user.id, organizationId, refreshToken);

  const accessToken = signAccessToken({
    sub: user.id,
    organizationId,
    role,
    email: user.email,
  });

  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(15 * 60 * 1000));
  res.cookie(
    REFRESH_COOKIE,
    refreshToken,
    cookieOptions(env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
  );

  return { user: { id: user.id, fullName: user.fullName, email: user.email, locale: user.locale }, organizationId, role };
}

async function registerOwner(req: Request, res: Response, next: NextFunction) {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new HttpError(409, 'Bu email bilan hisob mavjud. Boshqa email kiriting yoki rahbarlar kabinetiga kiring.', 'EMAIL_ALREADY_EXISTS');

    const passwordHash = await bcrypt.hash(body.password, 12);
    const created = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: body.organizationName,
          slug: slugify(body.organizationName),
        },
      });
      const user = await tx.user.create({
        data: { fullName: body.fullName, email, passwordHash },
      });
      await tx.membership.create({
        data: { organizationId: organization.id, userId: user.id, role: OrgRole.OWNER },
      });
      const branch = await tx.branch.create({
        data: { organizationId: organization.id, name: 'Asosiy filial' },
      });
      return { organization, user, branch };
    });

    const session = await issueSession(res, created.user, created.organization.id, OrgRole.OWNER);
    await writeAuthenticationAudit({
      organizationId: created.organization.id,
      userId: created.user.id,
      role: OrgRole.OWNER,
      branchId: created.branch.id,
      action: 'ORGANIZATION_CREATED',
      entityType: 'Organization',
      entityId: created.organization.id,
      req,
      metadata: { source: 'OWNER_SELF_REGISTRATION' },
    });
    res.status(201).json({ data: session });
  } catch (error) {
    next(error);
  }
}

// Self-service registration always creates a new organization and its first OWNER account.
router.post('/owner/register', authLimiter, registerOwner);
// Backward-compatible alias for older local builds.
router.post('/register', authLimiter, registerOwner);

function createLoginHandler(allowedRoles: OrgRole[], wrongPortalMessage: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = loginSchema.parse(req.body);
      const email = body.email.toLowerCase();
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          memberships: {
            where: { isActive: true, role: { in: allowedRoles } },
            orderBy: { createdAt: 'asc' },
            take: 1,
          },
        },
      });

      const passwordValid = Boolean(user && user.isActive && await bcrypt.compare(body.password, user.passwordHash));
      if (!passwordValid) {
        if (user) {
          const auditMembership = await prisma.membership.findFirst({
            where: { userId: user.id, isActive: true },
            select: { organizationId: true, role: true, branchId: true },
            orderBy: { createdAt: 'asc' },
          });
          if (auditMembership) await writeAuthenticationAudit({
            organizationId: auditMembership.organizationId,
            userId: user.id,
            role: auditMembership.role,
            branchId: auditMembership.branchId,
            action: 'AUTH_LOGIN_FAILED',
            req,
            metadata: { portal: allowedRoles.includes(OrgRole.OWNER) ? 'OWNER' : 'STAFF' },
          });
        }
        throw new HttpError(401, 'Email yoki parol noto‘g‘ri.', 'INVALID_CREDENTIALS');
      }

      const membership = user!.memberships[0];
      if (!membership) {
        const auditMembership = await prisma.membership.findFirst({
          where: { userId: user!.id, isActive: true },
          select: { organizationId: true, role: true, branchId: true },
          orderBy: { createdAt: 'asc' },
        });
        if (auditMembership) await writeAuthenticationAudit({
          organizationId: auditMembership.organizationId,
          userId: user!.id,
          role: auditMembership.role,
          branchId: auditMembership.branchId,
          action: 'AUTH_PORTAL_DENIED',
          req,
          metadata: { portal: allowedRoles.includes(OrgRole.OWNER) ? 'OWNER' : 'STAFF' },
        });
        throw new HttpError(403, wrongPortalMessage, 'WRONG_LOGIN_PORTAL');
      }

      await prisma.user.update({ where: { id: user!.id }, data: { lastLoginAt: new Date() } });
      const session = await issueSession(res, user!, membership.organizationId, membership.role);
      await writeAuthenticationAudit({
        organizationId: membership.organizationId,
        userId: user!.id,
        role: membership.role,
        branchId: membership.branchId,
        action: 'AUTH_LOGIN_SUCCESS',
        req,
        metadata: { portal: allowedRoles.includes(OrgRole.OWNER) ? 'OWNER' : 'STAFF' },
      });
      res.json({ data: session });
    } catch (error) {
      next(error);
    }
  };
}

const staffLogin = createLoginHandler(
  [OrgRole.ADMIN, OrgRole.MANAGER, OrgRole.TEACHER, OrgRole.ACCOUNTANT, OrgRole.BILLING_MANAGER],
  'Bu hisob xodimlar portaliga tegishli emas. Markaz rahbarlari kirish sahifasidan foydalaning.',
);
const ownerLogin = createLoginHandler(
  [OrgRole.OWNER],
  'Bu hisob markaz rahbari sifatida ro‘yxatdan o‘tmagan. Xodimlar kirish sahifasidan foydalaning.',
);

router.post('/staff/login', authLimiter, staffLogin);
router.post('/owner/login', authLimiter, ownerLogin);
// Backward-compatible login route now follows the employee portal rules.
router.post('/login', authLimiter, staffLogin);

router.post('/refresh', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!rawToken) throw new HttpError(401, 'Sessiya topilmadi. Qayta kiring.', 'REFRESH_TOKEN_MISSING');

    const tokenHash = hashRefreshToken(rawToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) throw new HttpError(401, 'Sessiya yaroqsiz. Qayta kiring.', 'INVALID_REFRESH_TOKEN');

    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new HttpError(401, 'Sessiya qayta ishlatilgani aniqlandi. Qayta kiring.', 'REFRESH_TOKEN_REUSE');
    }

    if (stored.expiresAt <= new Date() || !stored.user.isActive) {
      await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
      throw new HttpError(401, 'Sessiya muddati tugagan. Qayta kiring.', 'REFRESH_TOKEN_EXPIRED');
    }

    const membership = await prisma.membership.findFirst({
      where: { userId: stored.userId, organizationId: stored.organizationId, isActive: true },
    });
    if (!membership) throw new HttpError(401, 'Tashkilotga kirish ruxsati bekor qilingan.', 'MEMBERSHIP_REVOKED');

    const nextRefreshToken = createRefreshToken();
    const nextExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await prisma.$transaction(async (tx) => {
      const rotation = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (rotation.count !== 1) {
        throw new HttpError(401, 'Sessiya yangilanishi uchun qayta kiring.', 'REFRESH_TOKEN_REUSED');
      }
      await tx.refreshToken.create({
        data: {
          userId: stored.userId,
          organizationId: stored.organizationId,
          tokenHash: hashRefreshToken(nextRefreshToken),
          expiresAt: nextExpiresAt,
        },
      });
    });

    const accessToken = signAccessToken({
      sub: stored.user.id,
      organizationId: stored.organizationId,
      role: membership.role,
      email: stored.user.email,
    });
    res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(15 * 60 * 1000));
    res.cookie(REFRESH_COOKIE, nextRefreshToken, cookieOptions(env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000));
    res.json({ data: { refreshed: true } });
  } catch (error) {
    if (error instanceof HttpError && [
      'REFRESH_TOKEN_MISSING',
      'INVALID_REFRESH_TOKEN',
      'REFRESH_TOKEN_REUSE',
      'REFRESH_TOKEN_EXPIRED',
      'MEMBERSHIP_REVOKED',
      'REFRESH_TOKEN_REUSED',
    ].includes(error.code ?? '')) {
      clearAuthCookies(res);
    }
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  // Clear the client credentials first. A database outage must not leave the
  // current browser holding a live access/refresh cookie after logout.
  clearAuthCookies(res);

  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (rawToken) {
      const tokenHash = hashRefreshToken(rawToken);
      const storedToken = await prisma.refreshToken.findUnique({
        where: { tokenHash },
        select: { userId: true, organizationId: true },
      });
      if (storedToken) {
        const membership = await prisma.membership.findFirst({
          where: { userId: storedToken.userId, organizationId: storedToken.organizationId, isActive: true },
          select: { role: true, branchId: true },
        });
        if (membership) await writeAuthenticationAudit({
          organizationId: storedToken.organizationId,
          userId: storedToken.userId,
          role: membership.role,
          branchId: membership.branchId,
          action: 'AUTH_LOGOUT',
          req,
        });
      }
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ data: { loggedOut: true } });
  } catch (error) {
    // Cookies are already cleared above; surface the server-side revocation
    // failure so it is not silently mistaken for a confirmed database revoke.
    next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const membership = await prisma.membership.findFirst({
      where: { userId: req.auth!.userId, organizationId: req.auth!.organizationId, isActive: true },
      include: { organization: { select: { id: true, name: true, slug: true, timezone: true, currency: true } }, branch: { select: { id: true, name: true, isActive: true } } },
    });
    if (!membership) throw new HttpError(404, 'Tashkilot topilmadi.');
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.auth!.userId },
      select: { id: true, fullName: true, email: true, lastLoginAt: true, locale: true },
    });
    res.json({ data: { user, membership: { role: membership.role, branchId: membership.branchId, branch: membership.branch }, organization: membership.organization } });
  } catch (error) {
    next(error);
  }
});

export default router;

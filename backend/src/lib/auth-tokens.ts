import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';

export interface AuthClaims {
  sub: string;
  organizationId: string;
  role: string;
  email: string;
}

export const ACCESS_COOKIE = 'eduflow_access';
export const REFRESH_COOKIE = 'eduflow_refresh';

export function signAccessToken(claims: AuthClaims): string {
  return jwt.sign(claims, env.ACCESS_TOKEN_SECRET, {
    expiresIn: '15m',
    issuer: 'eduflow-api',
    audience: 'eduflow-web',
  });
}

export function verifyAccessToken(token: string): AuthClaims {
  const payload = jwt.verify(token, env.ACCESS_TOKEN_SECRET, {
    issuer: 'eduflow-api',
    audience: 'eduflow-web',
  });

  if (typeof payload === 'string' || !payload.sub || !payload.organizationId || !payload.role || !payload.email) {
    throw new Error('Invalid access token payload');
  }

  return {
    sub: payload.sub,
    organizationId: payload.organizationId,
    role: payload.role,
    email: payload.email,
  };
}

export function createRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function persistRefreshToken(userId: string, organizationId: string, token: string) {
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId,
      organizationId,
      tokenHash: hashRefreshToken(token),
      expiresAt,
    },
  });
  return expiresAt;
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge,
  } as const;
}

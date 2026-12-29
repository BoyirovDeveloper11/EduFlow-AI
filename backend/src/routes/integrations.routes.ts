import { Router } from 'express';
import { IntegrationProvider, IntegrationStatus, OrgRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { encryptSecret } from '../lib/secret-encryption.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

// OAuth callback is intentionally public; its signed, short-lived state binds it to the initiating owner.
router.get('/google/callback', async (req, res) => {
  const webBase = env.allowedOrigins[0] || 'http://localhost:8443';
  try {
    if (typeof req.query.error === 'string') throw new Error(req.query.error === 'access_denied' ? 'Google Calendar ruxsati bekor qilindi.' : 'Google OAuth avtorizatsiyasi yakunlanmadi.');
    const code = z.string().min(1).parse(req.query.code);
    const state = z.string().min(1).parse(req.query.state);
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new Error('Google OAuth sozlamalari serverda mavjud emas.');
    const claims = jwt.verify(state, env.ACCESS_TOKEN_SECRET, { issuer: 'eduflow-api', audience: 'eduflow-google-oauth' }) as unknown as jwt.JwtPayload;
    if (claims.purpose !== 'google-calendar' || typeof claims.sub !== 'string' || typeof claims.organizationId !== 'string') {
      throw new Error('Google OAuth holati yaroqsiz.');
    }

    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const tokenPayload = await tokenResponse.json().catch(() => ({})) as {
      access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error_description?: string;
    };
    if (!tokenResponse.ok || !tokenPayload.access_token) throw new Error(tokenPayload.error_description || 'Google token olishda xatolik.');

    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      signal: AbortSignal.timeout(15_000),
    });
    const profile = await profileResponse.json().catch(() => ({})) as { id?: string; email?: string };
    if (!profileResponse.ok || !profile.id) throw new Error('Google akkaunt ma’lumotini olib bo‘lmadi.');

    const organizationId = claims.organizationId;
    const membership = await prisma.membership.findFirst({
      where: { organizationId, userId: claims.sub, isActive: true, role: { in: [OrgRole.OWNER, OrgRole.ADMIN] }, user: { isActive: true } },
      select: { id: true },
    });
    if (!membership) throw new Error('Google Calendar ulashga ruxsat topilmadi.');
    const existing = await prisma.integrationConnection.findFirst({
      where: { organizationId, provider: IntegrationProvider.GOOGLE, externalAccountId: profile.id },
      orderBy: { updatedAt: 'desc' },
    });
    await prisma.integrationConnection.updateMany({
      where: { organizationId, provider: IntegrationProvider.GOOGLE },
      data: { status: IntegrationStatus.DISCONNECTED },
    });
    await prisma.integrationConnection.upsert({
      where: { organizationId_provider_externalAccountId: {
        organizationId, provider: IntegrationProvider.GOOGLE, externalAccountId: profile.id,
      } },
      create: {
        organizationId,
        connectedById: claims.sub,
        provider: IntegrationProvider.GOOGLE,
        externalAccountId: profile.id,
        encryptedAccessToken: encryptSecret(tokenPayload.access_token),
        encryptedRefreshToken: tokenPayload.refresh_token ? encryptSecret(tokenPayload.refresh_token) : existing?.encryptedRefreshToken,
        tokenExpiresAt: new Date(Date.now() + (tokenPayload.expires_in ?? 3600) * 1000),
        status: IntegrationStatus.ACTIVE,
        settings: { email: profile.email || null, calendarId: 'primary', scope: tokenPayload.scope || '' },
      },
      update: {
        connectedById: claims.sub,
        encryptedAccessToken: encryptSecret(tokenPayload.access_token),
        ...(tokenPayload.refresh_token ? { encryptedRefreshToken: encryptSecret(tokenPayload.refresh_token) } : {}),
        tokenExpiresAt: new Date(Date.now() + (tokenPayload.expires_in ?? 3600) * 1000),
        status: IntegrationStatus.ACTIVE,
        settings: { email: profile.email || null, calendarId: 'primary', scope: tokenPayload.scope || '' },
      },
    });
    res.redirect(`${webBase}/?integration=google-connected`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Calendar ulanmadi.';
    res.redirect(`${webBase}/?integration=google-error&message=${encodeURIComponent(message.slice(0, 180))}`);
  }
});

router.use(requireAuth);
router.use(requirePermission('integrations.manage'));

router.get('/', async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const connections = await prisma.integrationConnection.findMany({
      where: { organizationId, provider: { in: [IntegrationProvider.TELEGRAM, IntegrationProvider.GOOGLE] } },
      orderBy: { updatedAt: 'desc' },
    });
    const latest = (provider: IntegrationProvider) => connections.find((connection) => connection.provider === provider && connection.status !== IntegrationStatus.DISCONNECTED)
      ?? connections.find((connection) => connection.provider === provider);
    const telegram = latest(IntegrationProvider.TELEGRAM);
    const google = latest(IntegrationProvider.GOOGLE);
    const telegramSettings = telegram?.settings && typeof telegram.settings === 'object' && !Array.isArray(telegram.settings)
      ? telegram.settings as Record<string, unknown> : {};
    const googleSettings = google?.settings && typeof google.settings === 'object' && !Array.isArray(google.settings)
      ? google.settings as Record<string, unknown> : {};
    res.json({
      data: {
        telegram: {
          connected: telegram?.status === IntegrationStatus.ACTIVE,
          status: telegram?.status ?? IntegrationStatus.DISCONNECTED,
          botUsername: typeof telegramSettings.username === 'string' ? telegramSettings.username : null,
          lastSyncedAt: telegram?.lastSyncedAt ?? null,
        },
        google: {
          connected: google?.status === IntegrationStatus.ACTIVE,
          status: google?.status ?? IntegrationStatus.DISCONNECTED,
          email: typeof googleSettings.email === 'string' ? googleSettings.email : null,
          lastSyncedAt: google?.lastSyncedAt ?? null,
        },
        googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      },
    });
  } catch (error) { next(error); }
});

router.post('/telegram/connect', async (req, res, next) => {
  try {
    const { botToken } = z.object({ botToken: z.string().trim().min(20).max(250) }).parse(req.body);
    const getMeResponse = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, { signal: AbortSignal.timeout(15_000) });
    const getMe = await getMeResponse.json().catch(() => ({})) as { ok?: boolean; result?: { id: number; username?: string; first_name?: string }; description?: string };
    if (!getMeResponse.ok || !getMe.ok || !getMe.result?.id) throw new HttpError(400, getMe.description || 'Telegram bot token noto‘g‘ri.', 'TELEGRAM_TOKEN_INVALID');

    // Long polling is used for local development; clear any existing webhook before enabling polling.
    const webhookResponse = await fetch(`https://api.telegram.org/bot${botToken}/deleteWebhook`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ drop_pending_updates: false }), signal: AbortSignal.timeout(15_000),
    });
    const webhookResult = await webhookResponse.json().catch(() => ({})) as { ok?: boolean; description?: string };
    if (!webhookResponse.ok || !webhookResult.ok) {
      throw new HttpError(400, webhookResult.description || 'Telegram webhook holatini polling uchun o‘zgartirib bo‘lmadi.', 'TELEGRAM_WEBHOOK_RESET_FAILED');
    }

    const organizationId = req.auth!.organizationId;
    await prisma.integrationConnection.updateMany({
      where: { organizationId, provider: IntegrationProvider.TELEGRAM },
      data: { status: IntegrationStatus.DISCONNECTED },
    });
    const connection = await prisma.integrationConnection.upsert({
      where: { organizationId_provider_externalAccountId: {
        organizationId, provider: IntegrationProvider.TELEGRAM, externalAccountId: String(getMe.result.id),
      } },
      create: {
        organizationId,
        connectedById: req.auth!.userId,
        provider: IntegrationProvider.TELEGRAM,
        externalAccountId: String(getMe.result.id),
        encryptedAccessToken: encryptSecret(botToken),
        status: IntegrationStatus.ACTIVE,
        settings: { username: getMe.result.username || null, firstName: getMe.result.first_name || null, updateOffset: 0 },
      },
      update: {
        connectedById: req.auth!.userId,
        encryptedAccessToken: encryptSecret(botToken),
        status: IntegrationStatus.ACTIVE,
        settings: { username: getMe.result.username || null, firstName: getMe.result.first_name || null, updateOffset: 0 },
      },
    });
    res.status(201).json({ data: { connected: true, botUsername: getMe.result.username || null, connectionId: connection.id } });
  } catch (error) { next(error); }
});

router.delete('/telegram', async (req, res, next) => {
  try {
    await prisma.integrationConnection.updateMany({
      where: { organizationId: req.auth!.organizationId, provider: IntegrationProvider.TELEGRAM },
      data: { status: IntegrationStatus.DISCONNECTED, encryptedAccessToken: null },
    });
    res.json({ data: { disconnected: true } });
  } catch (error) { next(error); }
});

router.get('/google/connect-url', async (req, res, next) => {
  try {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new HttpError(503, 'Google OAuth hali sozlanmagan. GOOGLE_CLIENT_ID va GOOGLE_CLIENT_SECRET kerak.', 'GOOGLE_OAUTH_NOT_CONFIGURED');
    }
    const state = jwt.sign({
      sub: req.auth!.userId,
      organizationId: req.auth!.organizationId,
      purpose: 'google-calendar',
      nonce: randomUUID(),
    }, env.ACCESS_TOKEN_SECRET, { expiresIn: '10m', issuer: 'eduflow-api', audience: 'eduflow-google-oauth' });
    const url = new URL(GOOGLE_AUTH_URL);
    url.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      response_type: 'code',
      scope: 'openid email https://www.googleapis.com/auth/calendar.events',
      access_type: 'offline',
      prompt: 'consent',
      state,
      include_granted_scopes: 'true',
    }).toString();
    res.json({ data: { url: url.toString() } });
  } catch (error) { next(error); }
});

router.delete('/google', async (req, res, next) => {
  try {
    await prisma.integrationConnection.updateMany({
      where: { organizationId: req.auth!.organizationId, provider: IntegrationProvider.GOOGLE },
      data: { status: IntegrationStatus.DISCONNECTED, encryptedAccessToken: null, encryptedRefreshToken: null },
    });
    res.json({ data: { disconnected: true } });
  } catch (error) { next(error); }
});

export default router;

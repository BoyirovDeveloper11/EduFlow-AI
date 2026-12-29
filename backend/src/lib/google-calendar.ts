import { createHash } from 'node:crypto';
import type { IntegrationConnection } from '@prisma/client';
import { IntegrationProvider, IntegrationStatus, CalendarSyncStatus } from '@prisma/client';
import { HttpError } from './http-error.js';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { decryptSecret, encryptSecret } from './secret-encryption.js';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

async function readGoogleJson<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as T;
  if (!response.ok) {
    const errorValue = (payload as unknown as { error?: { message?: string } | string }).error;
    const message = typeof errorValue === 'string' ? errorValue : errorValue?.message;
    throw new Error(message || `Google API xatosi (${response.status}).`);
  }
  return payload;
}

export async function getGoogleConnection(organizationId: string) {
  return prisma.integrationConnection.findFirst({
    where: { organizationId, provider: IntegrationProvider.GOOGLE, status: IntegrationStatus.ACTIVE },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function getGoogleAccessToken(connection: IntegrationConnection) {
  if (!connection.encryptedAccessToken) throw new HttpError(409, 'Google Calendar qayta ulanishingiz kerak.', 'GOOGLE_TOKEN_MISSING');
  const tokenIsFresh = connection.tokenExpiresAt && connection.tokenExpiresAt.getTime() > Date.now() + 60_000;
  if (tokenIsFresh) return decryptSecret(connection.encryptedAccessToken);

  if (!connection.encryptedRefreshToken) {
    await prisma.integrationConnection.update({ where: { id: connection.id }, data: { status: IntegrationStatus.EXPIRED } });
    throw new HttpError(409, 'Google ruxsati tugagan. Google Calendar’ni qayta ulang.', 'GOOGLE_REAUTH_REQUIRED');
  }

  const refreshToken = decryptSecret(connection.encryptedRefreshToken);
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID || '',
    client_secret: env.GOOGLE_CLIENT_SECRET || '',
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  const response = await fetch(GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(20_000) });
  let tokenPayload: GoogleTokenResponse;
  try {
    tokenPayload = await readGoogleJson<GoogleTokenResponse>(response);
  } catch (error) {
    if (response.status === 400 || response.status === 401) {
      await prisma.integrationConnection.update({ where: { id: connection.id }, data: { status: IntegrationStatus.EXPIRED } });
    }
    throw error;
  }
  if (!tokenPayload.access_token) throw new Error(tokenPayload.error_description || 'Google access token qaytarmadi.');
  await prisma.integrationConnection.update({
    where: { id: connection.id },
    data: {
      encryptedAccessToken: encryptSecret(tokenPayload.access_token),
      tokenExpiresAt: new Date(Date.now() + (tokenPayload.expires_in ?? 3600) * 1000),
      status: IntegrationStatus.ACTIVE,
    },
  });
  return tokenPayload.access_token;
}

export async function syncCalendarEvent(eventId: string, organizationId: string) {
  const event = await prisma.calendarEvent.findFirst({ where: { id: eventId, organizationId } });
  if (!event) throw new HttpError(404, 'Kalendar hodisasi topilmadi.', 'CALENDAR_EVENT_NOT_FOUND');
  const connection = await getGoogleConnection(organizationId);
  if (!connection) {
    await prisma.calendarEvent.update({ where: { id: event.id }, data: { syncStatus: CalendarSyncStatus.NOT_CONNECTED, syncError: null } });
    return { synced: false, reason: 'Google Calendar ulanmagan.' };
  }

  try {
    const accessToken = await getGoogleAccessToken(connection);
    const stableGoogleEventId = event.googleEventId || `e${createHash('sha256').update(event.id).digest('hex')}`;
    const eventBody = {
      ...(!event.googleEventId ? { id: stableGoogleEventId } : {}),
      summary: event.title,
      description: event.description || undefined,
      location: event.location || undefined,
      start: { dateTime: event.startsAt.toISOString(), timeZone: 'Asia/Tashkent' },
      end: { dateTime: event.endsAt.toISOString(), timeZone: 'Asia/Tashkent' },
    };
    const endpoint = event.googleEventId
      ? `${GOOGLE_CALENDAR_API}/calendars/primary/events/${encodeURIComponent(event.googleEventId)}`
      : `${GOOGLE_CALENDAR_API}/calendars/primary/events`;
    const response = await fetch(endpoint, {
      method: event.googleEventId ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(eventBody),
      signal: AbortSignal.timeout(20_000),
    });
    let payload: { id?: string };
    if (response.status === 409 && !event.googleEventId) {
      const existingResponse = await fetch(`${GOOGLE_CALENDAR_API}/calendars/primary/events/${encodeURIComponent(stableGoogleEventId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15_000),
      });
      payload = await readGoogleJson<{ id?: string }>(existingResponse);
    } else {
      payload = await readGoogleJson<{ id?: string }>(response);
    }
    if (!payload.id && !event.googleEventId) throw new Error('Google Calendar event ID qaytarmadi.');
    const updated = await prisma.calendarEvent.update({
      where: { id: event.id },
      data: {
        googleEventId: payload.id || event.googleEventId,
        syncStatus: CalendarSyncStatus.SYNCED,
        syncedAt: new Date(),
        syncError: null,
      },
    });
    await prisma.integrationConnection.update({ where: { id: connection.id }, data: { lastSyncedAt: new Date() } });
    return { synced: true, event: updated };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Calendar bilan sinxronlashda xatolik.';
    await prisma.calendarEvent.update({ where: { id: event.id }, data: { syncStatus: CalendarSyncStatus.ERROR, syncError: message.slice(0, 500) } });
    throw error;
  }
}

export async function deleteGoogleCalendarEvent(event: { organizationId: string; googleEventId: string | null }) {
  if (!event.googleEventId) return;
  const connection = await getGoogleConnection(event.organizationId);
  if (!connection) throw new HttpError(409, 'Google Calendar’ni qayta ulang, keyin sinxronlangan hodisani o‘chiring.', 'GOOGLE_RECONNECT_REQUIRED');
  const accessToken = await getGoogleAccessToken(connection);
  const response = await fetch(`${GOOGLE_CALENDAR_API}/calendars/primary/events/${encodeURIComponent(event.googleEventId)}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok && response.status !== 404) await readGoogleJson(response);
}

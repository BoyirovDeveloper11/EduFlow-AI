import { apiRequest } from './api';

export interface IntegrationStatusItem {
  connected: boolean;
  status: 'ACTIVE' | 'EXPIRED' | 'ERROR' | 'DISCONNECTED';
  lastSyncedAt: string | null;
}

export interface IntegrationsOverview {
  telegram: IntegrationStatusItem & { botUsername: string | null };
  google: IntegrationStatusItem & { email: string | null };
  googleOAuthConfigured: boolean;
}

export async function fetchIntegrations() {
  const response = await apiRequest<{ data: IntegrationsOverview }>('/api/integrations');
  return response.data;
}

export async function connectTelegram(botToken: string) {
  const response = await apiRequest<{ data: { connected: boolean; botUsername: string | null } }>('/api/integrations/telegram/connect', {
    method: 'POST', body: JSON.stringify({ botToken }),
  });
  return response.data;
}

export async function disconnectTelegram() {
  return apiRequest('/api/integrations/telegram', { method: 'DELETE' });
}

export async function disconnectGoogleCalendar() {
  return apiRequest('/api/integrations/google', { method: 'DELETE' });
}

export async function requestGoogleCalendarUrl() {
  const response = await apiRequest<{ data: { url: string } }>('/api/integrations/google/connect-url');
  return response.data.url;
}

export type CalendarSyncStatus = 'NOT_CONNECTED' | 'PENDING' | 'SYNCED' | 'ERROR';

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  syncStatus: CalendarSyncStatus;
  syncError: string | null;
  syncedAt: string | null;
  googleEventId: string | null;
  branch: { id: string; name: string } | null;
  createdBy: { id: string; fullName: string } | null;
}

export interface CreateCalendarEventInput {
  title: string;
  description?: string;
  location?: string;
  startsAt: string;
  endsAt: string;
}

export async function fetchCalendarEvents() {
  const response = await apiRequest<{ data: CalendarEventItem[]; meta: { googleConnected: boolean } }>('/api/calendar/events');
  return response;
}

export async function createCalendarEvent(input: CreateCalendarEventInput) {
  const response = await apiRequest<{ data: CalendarEventItem; warning?: string }>('/api/calendar/events', {
    method: 'POST', body: JSON.stringify(input),
  });
  return response;
}

export async function updateCalendarEvent(id: string, input: CreateCalendarEventInput) {
  const response = await apiRequest<{ data: CalendarEventItem; warning?: string }>(`/api/calendar/events/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response;
}

export async function syncCalendarEvents() {
  const response = await apiRequest<{ data: { total: number; synced: number; failed: number; errors: string[] } }>('/api/calendar/sync', { method: 'POST' });
  return response.data;
}

export async function deleteCalendarEvent(id: string) {
  return apiRequest(`/api/calendar/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

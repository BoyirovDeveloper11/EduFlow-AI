import { apiDownloadBlob, apiRequest } from './api';

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  q?: string;
  action?: string;
  entityType?: string;
  branchId?: string;
  from?: string;
  to?: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorRole: string | null;
  actor: { id: string; fullName: string } | null;
  branch: { id: string; name: string } | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface AuditLogPage {
  items: AuditLogItem[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

function toQuery(filters: AuditLogFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') params.set(key, String(value));
  }
  return params.toString();
}

export async function fetchAuditLogs(filters: AuditLogFilters = {}) {
  const query = toQuery(filters);
  const response = await apiRequest<{ data: AuditLogItem[]; meta: { page: number; limit: number; total: number; pages: number } }>(
    `/api/audit-logs${query ? `?${query}` : ''}`,
  );
  return { items: response.data, ...response.meta };
}

export async function exportAuditLogs(filters: AuditLogFilters = {}) {
  const query = toQuery({ ...filters, page: undefined, limit: undefined });
  return apiDownloadBlob(`/api/audit-logs/export${query ? `?${query}` : ''}`);
}

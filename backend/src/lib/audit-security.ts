import { OrgRole, type Prisma } from '@prisma/client';

export type AuditAccessScope = 'ORGANIZATION' | 'BRANCH' | 'FINANCE' | 'BILLING' | 'DENIED';

export function auditAccessScope(role: OrgRole, branchId: string | null): AuditAccessScope {
  if (role === OrgRole.OWNER) return 'ORGANIZATION';
  if (role === OrgRole.ADMIN || role === OrgRole.MANAGER) return branchId ? 'BRANCH' : 'DENIED';
  if (role === OrgRole.ACCOUNTANT) return branchId ? 'FINANCE' : 'DENIED';
  if (role === OrgRole.BILLING_MANAGER) return 'BILLING';
  return 'DENIED';
}

const FINANCE_PREFIXES = ['PAYMENT_', 'EXPENSE_', 'RECURRING_EXPENSE_', 'TEACHER_PAYROLL_', 'TEACHER_SALARY_'];
const BILLING_PREFIXES = ['SUBSCRIPTION_'];

export function auditActionFilter(scope: AuditAccessScope): Prisma.AuditLogWhereInput | null {
  if (scope === 'FINANCE') return { OR: FINANCE_PREFIXES.map((prefix) => ({ action: { startsWith: prefix } })) };
  if (scope === 'BILLING') return { OR: [
    ...BILLING_PREFIXES.map((prefix) => ({ action: { startsWith: prefix } })),
    { entityType: { in: ['Subscription', 'SubscriptionOrder'] } },
  ] };
  return null;
}

export function isAuditActionVisible(scope: AuditAccessScope, action: string, entityType: string): boolean {
  if (scope === 'ORGANIZATION' || scope === 'BRANCH') return true;
  if (scope === 'FINANCE') return FINANCE_PREFIXES.some((prefix) => action.startsWith(prefix));
  if (scope === 'BILLING') {
    return BILLING_PREFIXES.some((prefix) => action.startsWith(prefix))
      || entityType === 'Subscription'
      || entityType === 'SubscriptionOrder';
  }
  return false;
}

const SECRET_KEY = /(password|passcode|token|secret|authorization|api.?key|access.?key|private.?key|cookie|refresh)/i;
const MAX_METADATA_DEPTH = 4;
const MAX_STRING_LENGTH = 320;

/** Remove credential-like fields before audit metadata is persisted or displayed. */
export function sanitizeAuditMetadata(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}…` : value;
  if (depth >= MAX_METADATA_DEPTH) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => sanitizeAuditMetadata(item, depth + 1));
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>).slice(0, 40)) {
      if (SECRET_KEY.test(key)) continue;
      output[key.slice(0, 80)] = sanitizeAuditMetadata(child, depth + 1);
    }
    return output;
  }
  return String(value).slice(0, MAX_STRING_LENGTH);
}

export interface AuditMutationEvent {
  entityType: string;
  action: string;
  entityId: string | null;
}

/** Map only known business mutations to precise, human-readable audit events. */
export function auditEventForMutation(method: string, pathname: string): AuditMutationEvent | null {
  const verb = method.toUpperCase();
  const path = pathname.split('?')[0].replace(/\/$/, '') || '/';
  const segments = path.split('/').filter(Boolean);
  const validEntityId = (value: string | undefined) => value && value.length <= 128 ? value : null;

  if (path === '/api/leads' && verb === 'POST') {
    return { entityType: 'Lead', action: 'LEAD_CREATED', entityId: null };
  }
  if (segments[0] === 'api' && segments[1] === 'leads' && segments[2]) {
    if (segments.length === 4 && segments[3] === 'activities' && verb === 'POST') {
      return { entityType: 'Lead', action: 'LEAD_ACTIVITY_ADDED', entityId: validEntityId(segments[2]) };
    }
    if (segments.length === 3 && verb === 'PATCH') {
      return { entityType: 'Lead', action: 'LEAD_UPDATED', entityId: validEntityId(segments[2]) };
    }
    if (segments.length === 3 && verb === 'DELETE') {
      return { entityType: 'Lead', action: 'LEAD_DELETED', entityId: validEntityId(segments[2]) };
    }
  }

  if (path === '/api/payments' && verb === 'POST') {
    return { entityType: 'Payment', action: 'PAYMENT_CREATED', entityId: null };
  }

  if (path === '/api/calendar/events' && verb === 'POST') {
    return { entityType: 'CalendarEvent', action: 'CALENDAR_EVENT_CREATED', entityId: null };
  }
  if (segments[0] === 'api' && segments[1] === 'calendar' && segments[2] === 'events' && segments[3]) {
    if (segments.length === 4 && verb === 'PATCH') {
      return { entityType: 'CalendarEvent', action: 'CALENDAR_EVENT_UPDATED', entityId: validEntityId(segments[3]) };
    }
    if (segments.length === 4 && verb === 'DELETE') {
      return { entityType: 'CalendarEvent', action: 'CALENDAR_EVENT_DELETED', entityId: validEntityId(segments[3]) };
    }
  }
  if (path === '/api/calendar/sync' && verb === 'POST') {
    return { entityType: 'CalendarIntegration', action: 'CALENDAR_SYNC_TRIGGERED', entityId: null };
  }

  if (path === '/api/integrations/telegram/connect' && verb === 'POST') {
    return { entityType: 'IntegrationConnection', action: 'INTEGRATION_CONNECTED', entityId: 'telegram' };
  }
  if ((path === '/api/integrations/telegram' || path === '/api/integrations/google') && verb === 'DELETE') {
    return { entityType: 'IntegrationConnection', action: 'INTEGRATION_DISCONNECTED', entityId: segments[2] ?? null };
  }

  if (path === '/api/automations/settings' && verb === 'PATCH') {
    return { entityType: 'AutomationSettings', action: 'AUTOMATION_SETTINGS_UPDATED', entityId: null };
  }
  if (segments[0] === 'api' && segments[1] === 'automations' && segments[2] === 'rules' && segments[3] && verb === 'PATCH') {
    return { entityType: 'AutomationRule', action: 'AUTOMATION_RULE_UPDATED', entityId: validEntityId(segments[3]) };
  }
  if (path === '/api/automations/run-now' && verb === 'POST') {
    return { entityType: 'AutomationRun', action: 'AUTOMATION_RUN_REQUESTED', entityId: null };
  }
  if (segments[0] === 'api' && segments[1] === 'automations' && segments[2] === 'runs' && segments[3] && verb === 'DELETE') {
    return { entityType: 'AutomationRun', action: 'AUTOMATION_RUN_HIDDEN', entityId: validEntityId(segments[3]) };
  }
  if (path === '/api/automations/test-telegram' && verb === 'POST') {
    return { entityType: 'Notification', action: 'TEST_NOTIFICATION_SENT', entityId: null };
  }

  if (path === '/api/ai-agent/settings' && verb === 'PATCH') {
    return { entityType: 'AiAgentSettings', action: 'AI_AGENT_SETTINGS_UPDATED', entityId: null };
  }
  return null;
}

export function csvSafeCell(value: unknown): string {
  const raw = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
  // Prevent spreadsheet formula injection in exported activity logs.
  const safe = /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

import { apiRequest } from './api';

export type AutomationRuleKey =
  | 'AUTO_ASSIGN_NEW_LEADS'
  | 'LEAD_FOLLOWUP_DIGEST'
  | 'PAYMENT_DEBT_DIGEST'
  | 'ATTENDANCE_ABSENCE_DIGEST';

export type AutomationRunStatus = 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'SKIPPED';

export interface AutomationRuleItem {
  id: string;
  key: AutomationRuleKey;
  title: string;
  description: string;
  enabled: boolean;
  lastExecutedAt: string | null;
}

export interface AutomationRunItem {
  id: string;
  ruleKey: AutomationRuleKey;
  status: AutomationRunStatus;
  channel: string;
  message: string;
  errorMessage: string | null;
  createdAt: string;
}

export interface AutomationOverview {
  rules: AutomationRuleItem[];
  settings: { telegramChatId: string; leadIdleHours: number };
  telegramConnected: boolean;
  runs: AutomationRunItem[];
}

export async function fetchAutomationOverview() {
  const response = await apiRequest<{ data: AutomationOverview }>('/api/automations');
  return response.data;
}

export async function updateAutomationSettings(input: AutomationOverview['settings']) {
  const response = await apiRequest<{ data: AutomationOverview['settings'] }>('/api/automations/settings', {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateAutomationRule(key: AutomationRuleKey, enabled: boolean) {
  const response = await apiRequest<{ data: AutomationRuleItem }>(`/api/automations/rules/${key}`, {
    method: 'PATCH', body: JSON.stringify({ enabled }),
  });
  return response.data;
}

export async function sendAutomationTestMessage() {
  return apiRequest<{ data: { sent: boolean } }>('/api/automations/test-telegram', { method: 'POST' });
}

export async function runAutomationsNow() {
  const response = await apiRequest<{ data: { processedRules: number; assignedLeads: number } }>('/api/automations/run-now', { method: 'POST' });
  return response.data;
}

export async function deleteAutomationRun(runId: string) {
  return apiRequest<{ data: { hidden: boolean } }>(`/api/automations/runs/${encodeURIComponent(runId)}`, { method: 'DELETE' });
}

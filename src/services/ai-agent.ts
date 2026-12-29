import { apiRequest } from './api';

export type AiAgentTone = 'FRIENDLY' | 'EXPERT' | 'CONCISE';

export interface AiAgentSettings {
  isEnabled: boolean;
  tone: AiAgentTone;
  autoCreateLead: boolean;
  askPhoneBeforePrice: boolean;
  handoffOnDiscountAsk: boolean;
  uzbekAndRussianAuto: boolean;
  faqText: string | null;
}

export interface AiAgentCourse {
  id: string;
  name: string;
  branchId: string | null;
  currency: string;
  price: number;
  durationWeeks: number | null;
  description: string | null;
}

export interface AiAgentOverview {
  settings: AiAgentSettings;
  openAiConfigured: boolean;
  openAiModel: string;
  openAiMonthlyBudgetUsd: number;
  openAiGlobalMonthlyBudgetUsd: number;
  platformBudgetReached: boolean;
  usageThisMonth: { requestCount: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number; budgetReached: boolean };
  telegramConnected: boolean;
  courses: AiAgentCourse[];
  branches: Array<{ id: string; name: string; address: string | null }>;
  stats: { conversations: number; qualified: number; leads: number; todayReplies: number };
}


export interface AiDemoConversationSummary {
  id: string;
  status: string;
  branchId: string | null;
  branchName: string | null;
  lastMessageAt: string;
  createdAt: string;
  messageCount: number;
}

export interface AiConversationMessage {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  createdAt: string;
}

export async function fetchAiAgentOverview() {
  const response = await apiRequest<{ data: AiAgentOverview }>('/api/ai-agent/overview');
  return response.data;
}

export async function updateAiAgentSettings(settings: Partial<AiAgentSettings>) {
  const response = await apiRequest<{ data: AiAgentSettings }>('/api/ai-agent/settings', {
    method: 'PATCH',
    body: JSON.stringify(settings),
  });
  return response.data;
}

export async function sendAiAgentMessage(input: { conversationId?: string; message: string }) {
  const response = await apiRequest<{ data: {
    conversationId: string;
    reply: string;
    mode: 'openai' | 'local';
    leadCreated: boolean;
    leadId: string | null;
    requestContact: boolean;
  } }>('/api/ai-agent/chat', { method: 'POST', body: JSON.stringify(input) });
  return response.data;
}

export async function testAiAgentConnection() {
  const response = await apiRequest<{ data: {
    ok: boolean;
    configured: boolean;
    model: string;
    message: string;
    usage?: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
  } }>('/api/ai-agent/test-connection', { method: 'POST', body: JSON.stringify({}) });
  return response.data;
}

export async function fetchAiConversation(conversationId: string) {
  const response = await apiRequest<{ data: { id: string; messages: AiConversationMessage[] } }>(`/api/ai-agent/conversations/${encodeURIComponent(conversationId)}`);
  return response.data;
}


export async function fetchAiConversations(limit = 30) {
  const response = await apiRequest<{ data: AiDemoConversationSummary[] }>(
    `/api/ai-agent/conversations?limit=${encodeURIComponent(String(limit))}`,
  );
  return response.data;
}

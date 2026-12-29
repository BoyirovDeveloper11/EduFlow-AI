import { getActiveIntlLocale } from '../i18n';
import { apiRequest } from './api';
import type { LeadItem, LeadStage } from '../data/mockData';

export type ApiLeadStatus = 'NEW' | 'CONTACTED' | 'TRIAL_SCHEDULED' | 'TRIAL_ATTENDED' | 'WON' | 'ENROLLED' | 'LOST';
export type ApiLeadSource =
  | 'META_ADS'
  | 'INSTAGRAM_ORGANIC'
  | 'TELEGRAM_ADS'
  | 'TELEGRAM_ORGANIC'
  | 'GOOGLE_SEARCH'
  | 'WEBSITE'
  | 'REFERRAL'
  | 'WALK_IN'
  | 'MANUAL'
  | 'OTHER';

interface ApiActivity {
  id: string;
  type: string;
  title: string;
  description: string | null;
  createdAt: string;
  actor?: { id: string; fullName: string } | null;
}

export interface TeamMember {
  id: string;
  fullName: string;
  role: 'OWNER' | 'ADMIN' | 'MANAGER';
}

export interface ApiLead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: ApiLeadSource;
  status: ApiLeadStatus;
  campaignName: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  notes: string | null;
  potentialValue: string | number | null;
  createdAt: string;
  course?: { id: string; name: string } | null;
  branch?: { id: string; name: string } | null;
  assignee?: { id: string; fullName: string; email: string } | null;
  activities?: ApiActivity[];
}

const statusToStage: Record<ApiLeadStatus, LeadStage> = {
  NEW: 'Yangi',
  CONTACTED: 'Aloqa',
  TRIAL_SCHEDULED: 'Bepul dars',
  TRIAL_ATTENDED: 'Bepul dars',
  WON: 'To‘lov',
  ENROLLED: 'Guruh',
  LOST: 'Yo‘qotilgan',
};

const stageToStatus: Record<LeadStage, ApiLeadStatus> = {
  Yangi: 'NEW',
  Aloqa: 'CONTACTED',
  'Bepul dars': 'TRIAL_SCHEDULED',
  'To‘lov': 'WON',
  Guruh: 'ENROLLED',
  'Yo‘qotilgan': 'LOST',
};

const sourceToLabel: Record<ApiLeadSource, LeadItem['source']> = {
  META_ADS: 'Meta Ads',
  INSTAGRAM_ORGANIC: 'Organik DM',
  TELEGRAM_ADS: 'Telegram Ads',
  TELEGRAM_ORGANIC: 'Telegram Ads',
  GOOGLE_SEARCH: 'Google Search',
  WEBSITE: 'Website',
  REFERRAL: 'Tavsiya',
  WALK_IN: 'Ofisga tashrif',
  MANUAL: 'Qo‘lda kiritildi',
  OTHER: 'Boshqa',
};

const sourceToApi: Record<LeadItem['source'], ApiLeadSource> = {
  'Meta Ads': 'META_ADS',
  'Instagram Reels': 'INSTAGRAM_ORGANIC',
  'Telegram Ads': 'TELEGRAM_ADS',
  'Google Search': 'GOOGLE_SEARCH',
  'Organik DM': 'INSTAGRAM_ORGANIC',
  Website: 'WEBSITE',
  Tavsiya: 'REFERRAL',
  'Ofisga tashrif': 'WALK_IN',
  'Qo‘lda kiritildi': 'MANUAL',
  Boshqa: 'OTHER',
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sana noma’lum';
  return new Intl.DateTimeFormat(getActiveIntlLocale(), {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(date);
}

export function fromApiLead(lead: ApiLead): LeadItem {
  const activities = lead.activities ?? [];
  return {
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    course: lead.course?.name ?? 'Kurs tanlanmagan',
    source: sourceToLabel[lead.source] ?? 'Boshqa',
    campaign: lead.campaignName ?? lead.utmCampaign ?? 'Kampaniya ko‘rsatilmagan',
    stage: statusToStage[lead.status] ?? 'Yangi',
    manager: lead.assignee?.fullName ?? 'Tayinlanmagan',
    assigneeId: lead.assignee?.id ?? null,
    createdAt: formatDate(lead.createdAt),
    createdAtIso: lead.createdAt,
    valueUzs: Number(lead.potentialValue ?? 0),
    aiQualified: false,
    aiSummary: lead.notes ?? 'Hozircha qo‘shimcha izoh yo‘q.',
    utmContent: lead.utmContent ?? 'UTM mavjud emas',
    timeline: activities.map((activity) => ({
      time: formatDate(activity.createdAt),
      title: activity.title,
      detail: activity.description ?? '',
      actor: activity.actor?.fullName ?? (activity.type === 'SYSTEM' ? 'Tizim' : 'Menejer'),
    })),
  };
}

export async function fetchLeads() {
  const response = await apiRequest<{ data: ApiLead[]; meta: { total: number; totalPages: number } }>(
    '/api/leads?page=1&limit=100',
  );
  return response.data.map(fromApiLead);
}

export async function createLead(input: {
  name: string;
  phone: string;
  courseName: string;
  source: LeadItem['source'];
}) {
  const response = await apiRequest<{ data: ApiLead }>('/api/leads', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      phone: input.phone,
      courseName: input.courseName,
      source: sourceToApi[input.source],
      status: 'NEW',
      campaignName: 'Qo‘lda kiritildi',
      utmContent: 'direct_admin_add',
      notes: 'Lid EduFlow CRM orqali qo‘lda yaratildi.',
    }),
  });
  return response.data;
}

export async function updateLeadStage(leadId: string, stage: LeadStage) {
  return apiRequest<{ data: ApiLead }>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: stageToStatus[stage] }),
  });
}


export async function updateLeadDetails(leadId: string, input: { name: string; phone: string; courseName: string }) {
  return apiRequest<{ data: ApiLead }>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function addLeadNote(leadId: string, note: string) {
  return apiRequest<{ data: ApiActivity }>(`/api/leads/${encodeURIComponent(leadId)}/activities`, {
    method: 'POST',
    body: JSON.stringify({ title: 'Menejer izohi', description: note }),
  });
}

export async function fetchTeamMembers() {
  const response = await apiRequest<{ data: TeamMember[] }>('/api/team/members');
  return response.data;
}

export async function updateLeadAssignee(leadId: string, assignedToId: string | null) {
  return apiRequest<{ data: ApiLead }>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ assignedToId }),
  });
}

export async function deleteLead(leadId: string) {
  return apiRequest<{ data: { deleted: boolean; id: string } }>(`/api/leads/${encodeURIComponent(leadId)}`, {
    method: 'DELETE',
  });
}

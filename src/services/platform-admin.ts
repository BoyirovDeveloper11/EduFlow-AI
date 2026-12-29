import { apiRequest } from './api';

export type PlatformAdminPeriod = '30d' | '90d' | '12m';
export type PlatformPlan = 'FREE' | 'HOBBY' | 'STARTER' | 'PROFESSIONAL' | 'BUSINESS';
export type PlatformSubscriptionStatus = 'ACTIVE' | 'GRACE_PERIOD' | 'EXPIRED' | 'CANCELLED' | 'FREE' | 'DEMO';
export type PlatformOrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED';
export type PlatformProvider = 'DEMO' | 'CLICK' | 'PAYME';

export interface CurrencyTotal {
  currency: string;
  amount: number;
  count: number;
}

export interface PlatformAdminOverview {
  generatedAt: string;
  period: { key: PlatformAdminPeriod; from: string; to: string };
  summary: {
    organizationsTotal: number;
    activePaidSubscriptions: number;
    expiringWithin7Days: number;
    expiredSubscriptions: number;
    organizationsWithoutPaidSubscription: number;
    pendingOrders: number;
    expiredPendingOrders: number;
    paidPeriodTotals: CurrencyTotal[];
    paidAllTimeTotals: CurrencyTotal[];
    demoPeriodTotals: CurrencyTotal[];
    failedOrCancelledOrders: number;
  };
  planDistribution: Array<{ plan: PlatformPlan; count: number }>;
  providerDistribution: Array<{ provider: PlatformProvider; currency: string; amount: number; count: number }>;
  monthlyRevenue: Array<{ month: string; totals: CurrencyTotal[]; orderCount: number }>;
}

export interface PlatformOrganizationItem {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  activeMemberships: number;
  activeBranches: number;
  effectivePlan: PlatformPlan;
  effectiveStatus: PlatformSubscriptionStatus;
  subscription: null | {
    plan: PlatformPlan;
    billingCycle: 'MONTHLY' | 'YEARLY';
    status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'GRACE_PERIOD';
    startsAt: string;
    endsAt: string;
    autoRenew: boolean;
    latestPaidProvider: PlatformProvider | null;
  };
  lastPaidOrder: null | { amount: number; currency: string; paidAt: string | null; plan: PlatformPlan; provider: PlatformProvider };
}

export interface PlatformOrderItem {
  id: string;
  orderNumber: string;
  plan: PlatformPlan;
  billingCycle: 'MONTHLY' | 'YEARLY';
  provider: PlatformProvider;
  status: PlatformOrderStatus;
  regularAmount: number;
  discountPercent: number;
  discountAmount: number;
  payableAmount: number;
  currency: string;
  paidAt: string | null;
  expiresAt: string;
  createdAt: string;
  organization: { id: string; name: string; slug: string };
}

export interface PaginatedResult<T> {
  page: number;
  limit: number;
  total: number;
  pages: number;
  items: T[];
}

export async function fetchPlatformAdminAccess() {
  const response = await apiRequest<{ data: { enabled: boolean } }>('/api/platform-admin/access');
  return response.data.enabled;
}

export async function fetchPlatformAdminOverview(period: PlatformAdminPeriod) {
  const response = await apiRequest<{ data: PlatformAdminOverview }>(`/api/platform-admin/overview?period=${period}`);
  return response.data;
}

export async function fetchPlatformOrganizations(input: {
  page: number;
  search?: string;
  plan?: PlatformPlan | '';
  status?: 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'FREE' | '';
}) {
  const params = new URLSearchParams({ page: String(input.page), limit: '20' });
  if (input.search?.trim()) params.set('search', input.search.trim());
  if (input.plan) params.set('plan', input.plan);
  if (input.status) params.set('status', input.status);
  const response = await apiRequest<{ data: PaginatedResult<PlatformOrganizationItem> }>(`/api/platform-admin/organizations?${params}`);
  return response.data;
}

export async function fetchPlatformOrders(input: {
  page: number;
  period: PlatformAdminPeriod;
  search?: string;
  status?: PlatformOrderStatus | '';
  provider?: PlatformProvider | '';
}) {
  const params = new URLSearchParams({ page: String(input.page), limit: '25', period: input.period });
  if (input.search?.trim()) params.set('search', input.search.trim());
  if (input.status) params.set('status', input.status);
  if (input.provider) params.set('provider', input.provider);
  const response = await apiRequest<{ data: PaginatedResult<PlatformOrderItem> }>(`/api/platform-admin/orders?${params}`);
  return response.data;
}

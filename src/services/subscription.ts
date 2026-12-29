import { apiRequest } from './api';

export type SubscriptionPlanKey = 'FREE' | 'HOBBY' | 'STARTER' | 'PROFESSIONAL' | 'BUSINESS';
export type SubscriptionCycle = 'MONTHLY' | 'YEARLY';
export type SubscriptionOrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED';
export type SubscriptionPaymentProvider = 'DEMO' | 'CLICK' | 'PAYME';

export interface SubscriptionPlanLimits {
  branches: number;
  students: number | null;
  staff: number;
  courses: number;
  groups: number;
  aiAgent: boolean;
}

export interface SubscriptionOrderItem {
  id: string;
  orderNumber: string;
  plan: SubscriptionPlanKey;
  planName: string;
  cycle: SubscriptionCycle;
  provider: SubscriptionPaymentProvider;
  status: SubscriptionOrderStatus;
  regularAmount: number;
  discountPercent: number;
  discountAmount: number;
  payableAmount: number;
  currency: string;
  checkoutUrl: string | null;
  paidAt: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface SubscriptionOverview {
  currentPlan: SubscriptionPlanKey;
  limits: SubscriptionPlanLimits;
  usage: { branches: number; students: number; staff: number; courses: number; groups: number };
  subscription: null | {
    plan: SubscriptionPlanKey;
    planName: string;
    cycle: SubscriptionCycle;
    status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'GRACE_PERIOD';
    startsAt: string;
    endsAt: string;
    autoRenew: boolean;
    daysRemaining: number;
    monthlyQuotas: { students: number; groups: number };
    quotaBalance: { students: number; groups: number };
    quotaPeriodsGranted: number;
    nextQuotaGrantAt: string | null;
  };
  quota: null | {
    monthlyQuotas: { students: number; groups: number };
    balance: { students: number; groups: number };
    nextGrantAt: string | null;
    periodsGranted: number;
  };
  canPurchase: boolean;
  purchaseBlockedUntil: string | null;
  orders: SubscriptionOrderItem[];
  pricing: Array<{
    key: SubscriptionPlanKey;
    name: string;
    monthlyAmount: number;
    firstMonthlyAmount: number;
    yearlyAmount: number;
    yearlyRegularAmount: number;
    features: string[];
    limits: SubscriptionPlanLimits;
    monthlyQuotas: { students: number; groups: number };
  }>;
  discountState: {
    firstMonthlyDiscountUsed: boolean;
    firstMonthlyDiscountPercent: number;
    yearlyDiscountPercent: number;
  };
  providers: {
    demo: boolean;
    click: { enabled: boolean; message: string };
    payme: { enabled: boolean; message: string };
  };
}

export async function fetchSubscriptionOverview() {
  const response = await apiRequest<{ data: SubscriptionOverview }>('/api/subscription');
  return response.data;
}

export async function createSubscriptionOrder(
  plan: SubscriptionPlanKey,
  cycle: SubscriptionCycle,
  provider: SubscriptionPaymentProvider = 'DEMO',
) {
  const response = await apiRequest<{ data: { order: SubscriptionOrderItem; reused: boolean } }>('/api/subscription/orders', {
    method: 'POST',
    body: JSON.stringify({ plan, cycle, provider }),
  });
  return response.data;
}

export async function completeDemoSubscriptionOrder(orderId: string) {
  const response = await apiRequest<{ data: { order: SubscriptionOrderItem; subscription: SubscriptionOverview['subscription']; alreadyPaid: boolean } }>(
    `/api/subscription/orders/${orderId}/complete-demo`,
    { method: 'POST' },
  );
  return response.data;
}

export async function cancelSubscriptionOrder(orderId: string) {
  await apiRequest(`/api/subscription/orders/${orderId}/cancel`, { method: 'POST' });
}

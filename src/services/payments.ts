import { apiRequest } from './api';

export type PaymentStatus = 'PENDING' | 'PAID' | 'PARTIALLY_PAID' | 'REFUNDED' | 'FAILED';
export type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'PAYME' | 'CLICK' | 'UZUM' | 'OTHER';

export interface PaymentSummary {
  month: string;
  currency: string;
  todayReceived: number;
  monthReceived: number;
  lifetimeReceived: number;
  expectedMonthly: number;
  outstanding: number;
  activeEnrollments: number;
  unpricedEnrollments: number;
  paymentCount: number;
}

export interface PaymentOptionEnrollment {
  id: string;
  monthlyFee: number;
  currency: string;
  course: { id: string; name: string };
  group: { id: string; name: string } | null;
}

export interface PaymentGroupOption {
  id: string;
  name: string;
  isActive: boolean;
  course: { name: string };
}

export interface PaymentStudentOption {
  id: string;
  fullName: string;
  phone: string;
  enrollments: PaymentOptionEnrollment[];
}

export interface PaymentItem {
  id: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod;
  externalRef: string | null;
  note: string | null;
  paidAt: string | null;
  createdAt: string;
  student: { id: string; fullName: string; phone: string };
  enrollment: {
    id: string;
    monthlyFee: number;
    course: { name: string };
    group: { id: string; name: string } | null;
  } | null;
  receivedBy: { id: string; fullName: string } | null;
}

export interface PaymentDebtItem {
  enrollmentId: string;
  student: { id: string; fullName: string; phone: string };
  course: { name: string };
  group: { id: string; name: string } | null;
  monthlyFee: number;
  currency: string;
  monthsCharged: number;
  expected: number;
  paid: number;
  paidThisMonth: number;
  carriedForward: number;
  remaining: number;
  status: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID' | 'UNPRICED';
}

export interface CreatePaymentInput {
  studentId: string;
  enrollmentId: string;
  amount: number;
  method: PaymentMethod;
  externalRef?: string;
  note?: string;
}

export async function fetchPaymentSummary(month: string, groupId = '') {
  const params = new URLSearchParams({ month, ...(groupId ? { groupId } : {}) });
  const response = await apiRequest<{ data: PaymentSummary }>(`/api/payments/summary?${params.toString()}`);
  return response.data;
}

export async function fetchPaymentGroups() {
  const response = await apiRequest<{ data: PaymentGroupOption[] }>('/api/payments/groups');
  return response.data;
}

export async function fetchPaymentOptions(groupId = '') {
  const params = new URLSearchParams(groupId ? { groupId } : {});
  const suffix = params.toString() ? `?${params.toString()}` : '';
  const response = await apiRequest<{ data: PaymentStudentOption[] }>(`/api/payments/options${suffix}`);
  return response.data;
}

export async function fetchPayments(month: string, q = '', groupId = '') {
  const params = new URLSearchParams({ month, limit: '100', ...(q ? { q } : {}), ...(groupId ? { groupId } : {}) });
  const response = await apiRequest<{ data: PaymentItem[]; meta: { total: number; totalPages: number } }>(`/api/payments?${params.toString()}`);
  return response.data;
}

export async function fetchPaymentDebts(month: string, q = '', groupId = '') {
  const params = new URLSearchParams({ month, ...(q ? { q } : {}), ...(groupId ? { groupId } : {}) });
  const response = await apiRequest<{ data: PaymentDebtItem[] }>(`/api/payments/debts?${params.toString()}`);
  return response.data;
}

export async function createPayment(input: CreatePaymentInput) {
  const response = await apiRequest<{ data: PaymentItem }>('/api/payments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return response.data;
}

import { apiRequest } from './api';

export type TeacherSalaryType =
  | 'FIXED_MONTHLY'
  | 'HOURLY'
  | 'PER_LESSON'
  | 'PER_STUDENT'
  | 'REVENUE_PERCENT'
  | 'BASE_PLUS_PERCENT';
export type TeacherPayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID';
export type ExpensePaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';

export interface TeacherSalaryProfile {
  id: string;
  salaryType: TeacherSalaryType;
  monthlyAmount: number | null;
  currency: string;
  rate: number | null;
  baseAmount: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollTeacher {
  id: string;
  fullName: string;
  email: string;
  role: string;
  branchId: string | null;
  profile: TeacherSalaryProfile | null;
}

export interface TeacherPayrollItem {
  id: string;
  teacherId: string | null;
  teacherName: string;
  branch: { id: string; name: string } | null;
  branchId: string | null;
  periodStart: string;
  periodEnd: string;
  salaryType: TeacherSalaryType;
  rateSnapshot: number | null;
  baseAmount: number;
  calculatedAmount: number;
  bonus: number;
  deduction: number;
  totalAmount: number;
  currency: string;
  status: TeacherPayrollStatus;
  breakdown: {
    period?: string;
    metrics?: { sessions: number; hours: number; students: number; revenue: number };
    groups?: Array<{ id: string; name: string; sessions: number; hours: number; students: number; revenue: number }>;
    warnings?: string[];
    sourceRules?: Record<string, string>;
  };
  note: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  paidMethod: ExpensePaymentMethod | null;
  approvedBy: { id: string; fullName: string } | null;
  paidBy: { id: string; fullName: string } | null;
  expense: { id: string } | null;
}

export interface PayrollOverview {
  period: string;
  currency: string;
  teachers: PayrollTeacher[];
  payrolls: TeacherPayrollItem[];
  summary: {
    teacherCount: number;
    configuredCount: number;
    draftCount: number;
    approvedCount: number;
    paidCount: number;
    draftTotal: number;
    approvedTotal: number;
    paidTotal: number;
  };
}

export async function fetchPayrollOverview(period: string) {
  const response = await apiRequest<{ data: PayrollOverview }>(`/api/payroll/overview?period=${encodeURIComponent(period)}`);
  return response.data;
}

export async function saveTeacherSalaryProfile(teacherId: string, input: {
  salaryType: TeacherSalaryType;
  monthlyAmount?: number;
  rate?: number;
  baseAmount?: number;
}) {
  const response = await apiRequest<{ data: { teacherId: string; teacherName: string; profile: TeacherSalaryProfile } }>(`/api/payroll/profiles/${encodeURIComponent(teacherId)}`, {
    method: 'PUT', body: JSON.stringify(input),
  });
  return response.data;
}

export async function calculateTeacherPayroll(period: string) {
  return apiRequest<{ data: { period: string; results: Array<{ teacherId: string; teacherName: string; status: 'CREATED' | 'UPDATED' | 'SKIPPED'; reason?: string; totalAmount?: number }>; createdOrUpdated: number; skipped: number } }>('/api/payroll/calculate', {
    method: 'POST', body: JSON.stringify({ period }),
  });
}

export async function updateTeacherPayroll(id: string, input: { bonus?: number; deduction?: number; note?: string }) {
  const response = await apiRequest<{ data: TeacherPayrollItem }>(`/api/payroll/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

export async function approveTeacherPayroll(id: string) {
  const response = await apiRequest<{ data: TeacherPayrollItem }>(`/api/payroll/${encodeURIComponent(id)}/approve`, { method: 'POST' });
  return response.data;
}

export async function payTeacherPayroll(id: string, input: { method: ExpensePaymentMethod; paidDate?: string; note?: string }) {
  const response = await apiRequest<{ data: TeacherPayrollItem }>(`/api/payroll/${encodeURIComponent(id)}/pay`, {
    method: 'POST', body: JSON.stringify(input),
  });
  return response.data;
}

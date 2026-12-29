import { apiRequest } from './api';

export type ExpenseCategory =
  | 'RENT'
  | 'SALARIES'
  | 'MARKETING'
  | 'UTILITIES'
  | 'EQUIPMENT'
  | 'SUPPLIES'
  | 'TAXES'
  | 'TRANSPORT'
  | 'OTHER';

export type ExpensePaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';

export interface ExpenseItem {
  id: string;
  category: ExpenseCategory;
  description: string;
  vendor: string | null;
  amount: number;
  method: ExpensePaymentMethod;
  spentAt: string;
  spentDate: string;
  note: string | null;
  branch: { id: string; name: string } | null;
  createdBy: { id: string; fullName: string } | null;
  recurringRuleId: string | null;
  payrollId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseOverview {
  from: string;
  to: string;
  currency: string;
  summary: {
    revenue: number;
    expenses: number;
    netProfit: number;
    expenseCount: number;
    paymentCount: number;
  };
  categories: Array<{ category: ExpenseCategory; amount: number; count: number }>;
  recurringRules: Array<{ id: string; category: ExpenseCategory; description: string; vendor: string | null; amount: number; method: ExpensePaymentMethod; nextOccurrenceAt: string; nextOccurrenceDate: string; branch: { id: string; name: string } | null }>;
  items: ExpenseItem[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface ExpenseFilters {
  from: string;
  to: string;
  q?: string;
  category?: ExpenseCategory | '';
  page?: number;
  limit?: number;
}

export interface ExpenseInput {
  category: ExpenseCategory;
  description: string;
  vendor?: string;
  amount: number;
  method: ExpensePaymentMethod;
  spentAt: string;
  note?: string;
  repeatMonthly?: boolean;
}

export async function fetchExpenseOverview(filters: ExpenseFilters) {
  const params = new URLSearchParams({
    from: filters.from,
    to: filters.to,
    page: String(filters.page ?? 1),
    limit: String(filters.limit ?? 50),
  });
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.category) params.set('category', filters.category);
  const response = await apiRequest<{ data: ExpenseOverview }>(`/api/expenses/overview?${params.toString()}`);
  return response.data;
}

export async function createExpense(input: ExpenseInput) {
  const response = await apiRequest<{ data: ExpenseItem }>('/api/expenses', {
    method: 'POST', body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateExpense(id: string, input: ExpenseInput) {
  const response = await apiRequest<{ data: ExpenseItem }>(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

export async function deleteExpense(id: string) {
  return apiRequest<{ data: { id: string; deleted: true } }>(`/api/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function stopRecurringExpense(id: string) {
  return apiRequest<{ data: { id: string; stopped: true } }>(`/api/expenses/recurring/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export interface BranchFinancialComparison {
  from: string; to: string; currency: string; scope: 'BRANCH' | 'ALL_BRANCHES';
  branches: Array<{ branchId: string; branchName: string; revenue: number; expenses: number; payrollExpenses: number; netProfit: number; paymentCount: number; expenseCount: number }>;
  totals: { revenue: number; expenses: number; netProfit: number; paymentCount: number; expenseCount: number };
  unassignedExpenses: { amount: number; count: number };
}

export async function fetchBranchFinancialComparison(from: string, to: string) {
  const params = new URLSearchParams({ from, to });
  const response = await apiRequest<{ data: BranchFinancialComparison }>(`/api/expenses/branch-comparison?${params.toString()}`);
  return response.data;
}

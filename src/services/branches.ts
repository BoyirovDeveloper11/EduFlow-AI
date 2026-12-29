import { apiRequest } from './api';

export interface BranchItem {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  counts?: { memberships: number; students: number; groups: number; leads: number };
}

export interface BranchInput {
  name: string;
  address?: string | null;
  phone?: string | null;
}

export async function fetchBranches() {
  const response = await apiRequest<{ data: BranchItem[] }>('/api/branches');
  return response.data;
}

export async function createBranch(input: BranchInput) {
  const response = await apiRequest<{ data: BranchItem }>('/api/branches', {
    method: 'POST', body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateBranch(id: string, input: Partial<BranchInput> & { isActive?: boolean }) {
  const response = await apiRequest<{ data: BranchItem }>(`/api/branches/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

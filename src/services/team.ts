import { apiRequest, type OrganizationRole } from './api';

export type ManagedTeamRole = Exclude<OrganizationRole, 'OWNER'>;

export interface ManagedTeamMember {
  id: string;
  membershipId: string;
  fullName: string;
  email: string;
  role: OrganizationRole;
  isActive: boolean;
  branchId: string | null;
  branchName: string;
  createdAt: string;
}

export interface CreateTeamMemberInput {
  fullName: string;
  email: string;
  password: string;
  role: ManagedTeamRole;
  branchId?: string;
}

export async function fetchManagedTeamMembers() {
  const response = await apiRequest<{ data: ManagedTeamMember[] }>('/api/team/manage');
  return response.data;
}

export async function createTeamMember(input: CreateTeamMemberInput) {
  const response = await apiRequest<{ data: ManagedTeamMember }>('/api/team/manage', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateTeamMember(
  userId: string,
  input: { role?: ManagedTeamRole; isActive?: boolean; branchId?: string | null },
) {
  const response = await apiRequest<{ data: ManagedTeamMember }>(`/api/team/manage/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function resetTeamMemberPassword(userId: string) {
  const response = await apiRequest<{ data: { email: string; fullName: string; temporaryPassword: string } }>(`/api/team/manage/${encodeURIComponent(userId)}/reset-password`, { method: 'POST' });
  return response.data;
}

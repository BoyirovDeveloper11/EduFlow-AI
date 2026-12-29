import { prisma } from './prisma.js';
import { HttpError } from './http-error.js';

/**
 * Resolve the only branch a request is allowed to use. A branch ID supplied
 * in a body/query must never be trusted without checking tenant ownership and
 * active status in the database.
 */
export function selectBranchIdForRequest(
  assignedBranchId: string | null,
  requestedBranchId?: string | null,
): string | null {
  const requested = requestedBranchId?.trim() || null;
  if (assignedBranchId && requested && requested !== assignedBranchId) {
    throw new HttpError(403, 'Siz faqat o‘zingizga biriktirilgan filialni tanlay olasiz.', 'BRANCH_SCOPE_FORBIDDEN');
  }
  return assignedBranchId ?? requested;
}

export function isValidBranchTarget(
  organizationId: string,
  branch: { id: string; organizationId: string; isActive: boolean } | null,
): boolean {
  return Boolean(branch && branch.organizationId === organizationId && branch.isActive);
}

export function isValidBranchMembership(
  organizationId: string,
  membershipBranchId: string | null,
  branch: { id: string; organizationId: string; isActive: boolean } | null,
): boolean {
  return Boolean(
    membershipBranchId
    && branch
    && branch.id === membershipBranchId
    && isValidBranchTarget(organizationId, branch),
  );
}

export async function resolveBranchId(
  organizationId: string,
  assignedBranchId: string | null,
  requestedBranchId?: string | null,
) {
  const selectedBranchId = selectBranchIdForRequest(assignedBranchId, requestedBranchId);

  if (selectedBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: selectedBranchId, organizationId, isActive: true },
      select: { id: true, organizationId: true, isActive: true },
    });
    if (!branch || !isValidBranchTarget(organizationId, branch)) {
      throw new HttpError(
        403,
        'Tanlangan filial ushbu tashkilotga tegishli emas yoki faol emas.',
        assignedBranchId ? 'BRANCH_ACCESS_DISABLED' : 'INVALID_BRANCH_CONTEXT',
      );
    }
    return branch.id;
  }

  const primary = await prisma.branch.findFirst({
    where: { organizationId, isActive: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });
  return primary?.id ?? null;
}

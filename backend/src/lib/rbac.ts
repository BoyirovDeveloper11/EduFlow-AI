import { OrgRole } from '@prisma/client';

/**
 * Organization-scoped permissions. PLATFORM_ADMIN is deliberately not an
 * organization role and remains governed by the separate user-ID allowlist.
 */
export const ORG_PERMISSIONS = [
  'branches.read', 'branches.manage',
  'team.members.read', 'team.manage',
  'leads.manage',
  'students.read', 'students.manage',
  'catalog.manage',
  'groups.read', 'groups.manage',
  'attendance.access',
  'calendar.read', 'calendar.manage',
  'payments.access', 'expenses.access',
  'payroll.read', 'payroll.manage', 'payroll.pay',
  'reports.read',
  'automations.read', 'automations.manage',
  'integrations.manage', 'ai.manage',
  'billing.manage',
  'audit.read', 'audit.read.finance', 'audit.read.billing',
  'preferences.read', 'preferences.organization.manage',
] as const;

export type OrgPermission = (typeof ORG_PERMISSIONS)[number];

const allOrganizationPermissions: ReadonlySet<OrgPermission> = new Set(ORG_PERMISSIONS);

const rolePermissions: Record<OrgRole, ReadonlySet<OrgPermission>> = {
  [OrgRole.OWNER]: allOrganizationPermissions,
  [OrgRole.ADMIN]: new Set<OrgPermission>([
    'branches.read', 'team.members.read', 'team.manage', 'leads.manage',
    'students.read', 'students.manage', 'catalog.manage', 'groups.read', 'groups.manage',
    'attendance.access', 'calendar.read', 'calendar.manage', 'payments.access', 'expenses.access', 'payroll.read', 'payroll.manage', 'payroll.pay',
    'reports.read', 'automations.read', 'automations.manage', 'integrations.manage', 'ai.manage',
    'preferences.read', 'preferences.organization.manage', 'audit.read',
  ]),
  [OrgRole.MANAGER]: new Set<OrgPermission>([
    'branches.read', 'team.members.read', 'leads.manage', 'students.read', 'students.manage',
    'catalog.manage', 'groups.read', 'groups.manage', 'attendance.access', 'calendar.read', 'calendar.manage',
'payments.access', 'expenses.access',
    'reports.read', 'ai.manage', 'preferences.read', 'audit.read',
  ]),
  [OrgRole.TEACHER]: new Set<OrgPermission>([
    'branches.read', 'groups.read', 'attendance.access', 'calendar.read',
'preferences.read',
  ]),
  [OrgRole.ACCOUNTANT]: new Set<OrgPermission>([
    'branches.read', 'payments.access', 'expenses.access', 'payroll.read', 'payroll.pay',
    'reports.read', 'preferences.read', 'audit.read.finance',
  ]),
  [OrgRole.BILLING_MANAGER]: new Set<OrgPermission>(['billing.manage', 'audit.read.billing']),
};

export function hasOrgPermission(role: OrgRole, permission: OrgPermission): boolean {
  return rolePermissions[role]?.has(permission) ?? false;
}

export function listOrgPermissions(role: OrgRole): OrgPermission[] {
  return [...(rolePermissions[role] ?? [])];
}

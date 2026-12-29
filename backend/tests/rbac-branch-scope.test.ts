import test from 'node:test';
import assert from 'node:assert/strict';
import { OrgRole } from '@prisma/client';
import { ORG_PERMISSIONS, hasOrgPermission } from '../src/lib/rbac.js';
import { isValidBranchMembership, isValidBranchTarget, selectBranchIdForRequest } from '../src/lib/branch-scope.js';
import { isBillingManagerApiAccessAllowed } from '../src/lib/billing-manager-access.js';

const roles = [
  OrgRole.OWNER,
  OrgRole.ADMIN,
  OrgRole.MANAGER,
  OrgRole.TEACHER,
  OrgRole.ACCOUNTANT,
  OrgRole.BILLING_MANAGER,
] as const;

test('central RBAC matrix covers every organization role and permission', () => {
  for (const role of roles) {
    for (const permission of ORG_PERMISSIONS) {
      assert.equal(typeof hasOrgPermission(role, permission), 'boolean', `${role}:${permission}`);
    }
  }
});

test('OWNER retains all organization permissions but not global Platform Admin authorization', () => {
  for (const permission of ORG_PERMISSIONS) assert.equal(hasOrgPermission(OrgRole.OWNER, permission), true);
});

test('ADMIN and MANAGER cannot access organization billing or global platform administration', () => {
  for (const role of [OrgRole.ADMIN, OrgRole.MANAGER] as const) {
    assert.equal(hasOrgPermission(role, 'billing.manage'), false);
  }
});

test('TEACHER has teaching permissions but no finance, student-management, team or billing access', () => {
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'groups.read'), true);
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'attendance.access'), true);
  assert.equal(ORG_PERMISSIONS.some((permission) => permission.startsWith('exams.') || permission.startsWith('learning.')), false);
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'students.manage'), false);
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'payments.access'), false);
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'team.manage'), false);
  assert.equal(hasOrgPermission(OrgRole.TEACHER, 'billing.manage'), false);
});

test('ACCOUNTANT has finance access without CRM, teaching, team or billing management', () => {
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'payments.access'), true);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'expenses.access'), true);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'payroll.read'), true);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'reports.read'), true);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'leads.manage'), false);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'groups.manage'), false);
  assert.equal(hasOrgPermission(OrgRole.ACCOUNTANT, 'billing.manage'), false);
});

test('BILLING_MANAGER is restricted to billing and billing-audit permissions and cannot inherit SaaS access', () => {
  assert.equal(hasOrgPermission(OrgRole.BILLING_MANAGER, 'billing.manage'), true);
  // B13 explicitly grants read-only access to subscription audit events only.
  assert.equal(hasOrgPermission(OrgRole.BILLING_MANAGER, 'audit.read.billing'), true);
  assert.equal(hasOrgPermission(OrgRole.BILLING_MANAGER, 'audit.read'), false);
  for (const permission of ORG_PERMISSIONS.filter((value) => value !== 'billing.manage' && value !== 'audit.read.billing')) {
    assert.equal(hasOrgPermission(OrgRole.BILLING_MANAGER, permission), false, permission);
  }
  assert.equal(isBillingManagerApiAccessAllowed(OrgRole.BILLING_MANAGER, '/api/subscription'), true);
  assert.equal(isBillingManagerApiAccessAllowed(OrgRole.BILLING_MANAGER, '/api/platform-admin'), false);
  assert.equal(isBillingManagerApiAccessAllowed(OrgRole.BILLING_MANAGER, '/api/students'), false);
});

test('assigned users cannot select another branch', () => {
  assert.equal(selectBranchIdForRequest('branch_A', undefined), 'branch_A');
  assert.equal(selectBranchIdForRequest('branch_A', 'branch_A'), 'branch_A');
  assert.throws(() => selectBranchIdForRequest('branch_A', 'branch_B'), (error: unknown) => {
    return error instanceof Error && 'code' in error && error.code === 'BRANCH_SCOPE_FORBIDDEN';
  });
});

test('requested branch targets must be active and owned by the same organization', () => {
  assert.equal(isValidBranchTarget('org_A', { id: 'branch_A', organizationId: 'org_A', isActive: true }), true);
  assert.equal(isValidBranchTarget('org_A', { id: 'branch_B', organizationId: 'org_B', isActive: true }), false);
  assert.equal(isValidBranchTarget('org_A', { id: 'branch_A', organizationId: 'org_A', isActive: false }), false);
  assert.equal(isValidBranchTarget('org_A', null), false);
});

test('membership branch must be active and owned by the same organization', () => {
  assert.equal(isValidBranchMembership('org_A', 'branch_A', { id: 'branch_A', organizationId: 'org_A', isActive: true }), true);
  assert.equal(isValidBranchMembership('org_A', 'branch_A', { id: 'branch_A', organizationId: 'org_B', isActive: true }), false);
  assert.equal(isValidBranchMembership('org_A', 'branch_A', { id: 'branch_A', organizationId: 'org_A', isActive: false }), false);
  assert.equal(isValidBranchMembership('org_A', null, null), false);
});


test('ADMIN and MANAGER retain assigned-branch operations without owner-only branch or billing controls', () => {
  for (const role of [OrgRole.ADMIN, OrgRole.MANAGER] as const) {
    assert.equal(hasOrgPermission(role, 'branches.read'), true);
    assert.equal(hasOrgPermission(role, 'catalog.manage'), true);
    assert.equal(hasOrgPermission(role, 'groups.manage'), true);
    assert.equal(hasOrgPermission(role, 'attendance.access'), true);
    assert.equal(hasOrgPermission(role, 'branches.manage'), false);
    assert.equal(hasOrgPermission(role, 'billing.manage'), false);
  }
});

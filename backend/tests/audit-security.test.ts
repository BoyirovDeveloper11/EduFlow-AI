import test from 'node:test';
import assert from 'node:assert/strict';
import { OrgRole } from '@prisma/client';
import { auditAccessScope, auditActionFilter, isAuditActionVisible, sanitizeAuditMetadata, csvSafeCell, auditEventForMutation } from '../src/lib/audit-security.js';

test('OWNER can read organization-wide audit history', () => {
  assert.equal(auditAccessScope(OrgRole.OWNER, null), 'ORGANIZATION');
  assert.equal(isAuditActionVisible('ORGANIZATION', 'STUDENT_CREATED', 'Student'), true);
});

test('ADMIN and MANAGER are restricted to their assigned branch context', () => {
  assert.equal(auditAccessScope(OrgRole.ADMIN, 'branch_1'), 'BRANCH');
  assert.equal(auditAccessScope(OrgRole.MANAGER, 'branch_1'), 'BRANCH');
  assert.equal(auditAccessScope(OrgRole.MANAGER, null), 'DENIED');
});

test('TEACHER cannot read organization audit history', () => {
  assert.equal(auditAccessScope(OrgRole.TEACHER, 'branch_1'), 'DENIED');
});

test('ACCOUNTANT sees financial entries only and requires a branch assignment', () => {
  assert.equal(auditAccessScope(OrgRole.ACCOUNTANT, 'branch_1'), 'FINANCE');
  assert.equal(auditAccessScope(OrgRole.ACCOUNTANT, null), 'DENIED');
  assert.equal(isAuditActionVisible('FINANCE', 'PAYMENT_CREATED', 'Payment'), true);
  assert.equal(isAuditActionVisible('FINANCE', 'RECURRING_EXPENSE_STOPPED', 'ExpenseRecurringRule'), true);
  assert.deepEqual(auditActionFilter('FINANCE'), { OR: [
    { action: { startsWith: 'PAYMENT_' } },
    { action: { startsWith: 'EXPENSE_' } },
    { action: { startsWith: 'RECURRING_EXPENSE_' } },
    { action: { startsWith: 'TEACHER_PAYROLL_' } },
    { action: { startsWith: 'TEACHER_SALARY_' } },
  ] });
  assert.equal(isAuditActionVisible('FINANCE', 'TEAM_MEMBER_UPDATED', 'Membership'), false);
});

test('BILLING_MANAGER sees subscription events only', () => {
  assert.equal(auditAccessScope(OrgRole.BILLING_MANAGER, null), 'BILLING');
  assert.equal(isAuditActionVisible('BILLING', 'SUBSCRIPTION_PAYMENT_CONFIRMED_DEMO', 'SubscriptionOrder'), true);
  assert.equal(isAuditActionVisible('BILLING', 'TEAM_MEMBER_CREATED', 'Membership'), false);
});

test('credential-like metadata properties are removed recursively', () => {
  const sanitized = sanitizeAuditMetadata({ role: 'ADMIN', password: 'do-not-store', nested: { accessToken: 'secret', changedFields: ['name'] } });
  assert.deepEqual(sanitized, { role: 'ADMIN', nested: { changedFields: ['name'] } });
});

test('metadata strings and collections are bounded', () => {
  const sanitized = sanitizeAuditMetadata({ note: 'x'.repeat(500), values: Array.from({ length: 40 }, (_, i) => i) }) as { note: string; values: number[] };
  assert.equal(sanitized.note.length, 321);
  assert.equal(sanitized.values.length, 30);
});

test('CSV cells neutralize spreadsheet formulas and escape quotes', () => {
  assert.equal(csvSafeCell('=1+1'), `"'=1+1"`);
  assert.equal(csvSafeCell('hello "world"'), `"hello ""world"""`);
});

test('known API mutations receive precise audit event names and entity references', () => {
  assert.deepEqual(auditEventForMutation('POST', '/api/payments'), { entityType: 'Payment', action: 'PAYMENT_CREATED', entityId: null });
  assert.deepEqual(auditEventForMutation('PATCH', '/api/leads/lead_123'), { entityType: 'Lead', action: 'LEAD_UPDATED', entityId: 'lead_123' });
  assert.deepEqual(auditEventForMutation('POST', '/api/leads/lead_123/activities'), { entityType: 'Lead', action: 'LEAD_ACTIVITY_ADDED', entityId: 'lead_123' });
  assert.deepEqual(auditEventForMutation('PATCH', '/api/automations/rules/daily-report'), { entityType: 'AutomationRule', action: 'AUTOMATION_RULE_UPDATED', entityId: 'daily-report' });
  assert.deepEqual(auditEventForMutation('DELETE', '/api/automations/runs/run_123'), { entityType: 'AutomationRun', action: 'AUTOMATION_RUN_HIDDEN', entityId: 'run_123' });
  assert.equal(auditEventForMutation('POST', '/api/ai-agent/chat'), null);
  assert.equal(auditEventForMutation('GET', '/api/leads'), null);
  assert.equal(auditEventForMutation('POST', '/api/students'), null);
});

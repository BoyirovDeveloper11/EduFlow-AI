# EduFlow AI — Phase28B B12: Advanced RBAC & Branch Isolation

## Goal
Strengthen server-side organization permissions and branch-level data boundaries without changing the B11 Billing Manager model or payment integrations.

## Central permission matrix
- Added `backend/src/lib/rbac.ts` as the canonical organization-role permission matrix.
- Added `requirePermission()` middleware and migrated protected API routers to semantic permission guards.
- Preserved existing access policy for OWNER, ADMIN, MANAGER, TEACHER, ACCOUNTANT, and BILLING_MANAGER.
- Billing Manager retains billing-only API access. Platform Admin remains a separate server-side User-ID allowlist and is not an organization permission.
- Organization currency changes remain restricted to OWNER and ADMIN.

## Branch and tenant isolation
- Auth now validates that a non-owner/non-billing membership's assigned branch exists, is active, and belongs to the authenticated organization.
- OWNER sessions are organization-wide by default; an explicitly selected branch is validated against the current organization and active state.
- `resolveBranchId()` no longer trusts a caller-provided branch ID. It enforces assigned-branch compatibility and checks tenant ownership plus active status in the database.
- Learning materials are filtered by branch through their group, course, and subject relations; cross-branch course/subject links are rejected when creating materials.
- Homework/progress, attendance rosters and aggregates, group enrollment summaries and archive operations, exam rosters/results, learning-material links, and AI demo conversation reads now apply the current branch context to nested related records.

## Database and provider impact
- No Prisma schema change or migration.
- No database records are changed by this phase.
- No `.env`, merchant credential, Click, Payme, DEMO payment, subscription pricing, or quota logic changes.
- No new npm dependency.

## Tests
- Added `tests/rbac-branch-scope.test.ts` for role permission grants/denials, Billing Manager isolation, branch selection, and membership/requested-branch ownership/activity (10 focused tests).
- Added `npm run test:rbac`.
- `npm run test:saas` now includes RBAC/branch-scope tests in addition to existing payment, Platform Admin, and Billing Manager suites.

## Validation caveat
This archive is prepared against the B11 source tree with the installed B11 role-select and dropdown Portal hotfixes layered in. Run dependency-based checks and the browser/API branch-isolation scenarios on the Windows development environment before treating B12 as verified.

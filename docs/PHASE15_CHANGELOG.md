# Phase 15 — Branch management

## Implemented
- Added `Membership.branchId` and the `Membership` ↔ `Branch` relation with an index.
- Added owner-only branch CRUD-like management (create, edit and activate/deactivate; branches are archived rather than deleted).
- Added branch cards with employee/student/group/lead counts.
- Added an Owner branch selector for all-branch or single-branch views.
- Added the `X-EduFlow-Branch-Id` context header. `requireAuth` validates selected branches against the current organization and refuses cross-branch context from non-owner accounts.
- Added branch assignment to employee create/edit in team management.
- Scoped the operational APIs for leads, students, groups, attendance, payments and reports by `req.auth.branchId`.
- Prevented deactivating a branch with active staff and prevented cross-branch operations that would split active group/student relationships.
- Added a transactional SQL backfill for legacy organizations and records.
- Preserved the Phase 14 subscription lifecycle, countdown and demo-payment setting.

## Database change
`Membership.branchId` is nullable so the Owner's membership can remain organization-wide. Run `npx prisma db push` and `npx prisma generate`, then run `backend/prisma/PHASE15_BRANCH_BACKFILL.sql` once as described in `PHASE15_INSTALL.txt`.

## Validation
- 19 changed TypeScript/TSX files passed TypeScript transpile syntax checks before the final doc/package pass; run a full backend typecheck and frontend build on the local machine.
- Full production build was not available in the packaging environment because `node_modules` is not installed.

# Phase27 — Branch Independence & Financial Reports

## Changes
- Added optional `branchId` ownership to Course and Subject and corresponding Branch relations.
- Changed course and subject catalog endpoints to require the authenticated active branch and filter every list/update/archive/create operation by organization + branch.
- Enforced branch ownership when attaching subjects to courses, choosing courses for groups, enrolling students, converting leads, and filtering report course selectors.
- Updated lead-created course upserts to use the organization/branch/name compound unique key.
- Added a branch comparison API to the existing Expenses routes and a comparison table inside the existing Xarajatlar va foyda page.
- Branch report revenue uses received PAID/PARTIALLY_PAID payments in the selected period. Unpaid balances are not revenue.
- Expenses include payroll expense records once; payroll is shown as a subset for visibility and is not added twice.
- Unassigned expenses are shown separately for owners and excluded from branch net-profit totals.
- Removed Exams and Homework/Learning Materials from sidebar navigation and role navigation. Existing database tables and historical records are preserved.

## Data migration
`backend/prisma/migrations/20261212_branch_catalog/migration.sql` is a one-time data migration to run after `prisma db push`. It retains original catalog IDs for the first branch, clones catalog entries for additional branches, and remaps existing group/lead/trial lesson/exam/enrollment/course-subject references.

## Verification
The source archive was inspected and patched, but dependency installation and Windows runtime tests were not available in the build environment. Run the install guide and verify TypeScript, Prisma, production build, and branch isolation against a backup before treating Phase27 as complete.

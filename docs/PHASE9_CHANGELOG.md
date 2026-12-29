# Phase 9 — Analytics & Reports

Date: 2026-12-05

## Backend
- Added authenticated `GET /api/reports/overview`.
- Data is scoped to the signed-in organization.
- Added `from`, `to`, `groupId`, `courseId`, and `teacherId` filters.
- Teacher accounts are restricted to their assigned groups.
- Aggregates active students/enrollments/groups, new students/leads, converted leads, real received payments, cumulative tuition balances, and attendance statuses.
- Added daily payment trend and group-level breakdowns.
- Reused Phase 8 cumulative billing start dates; no schema changes.

## Frontend
- Replaced the mock Marketing Analytics screen with live organization analytics.
- Replaced the demo Manager Reports screen with real reports.
- Added 7/30/90 day presets and manual date, group, course, and teacher filters.
- Added group performance table, attendance composition, daily revenue chart, CSV export, and browser Print / Save as PDF.
- Removed unsupported mock marketing spend / ROAS figures from the Analytics screen.

## Data rules
- Revenue includes `PAID` and `PARTIALLY_PAID` payments with `paidAt` inside the selected date range.
- Outstanding balance is calculated cumulatively through the selected end-date month, following Phase 8 billing rules.
- Attendance rate counts `PRESENT` and `LATE` as attended; `EXCUSED` is shown separately and excluded from the rate denominator.
- CSV uses UTF-8 BOM and semicolon separators for Excel compatibility.
- No Prisma schema, migrations, or database changes are included.

## Validation
- TypeScript/TSX transpile syntax check passed for all changed source files.
- Full npm build and Prisma-aware backend typecheck could not be run in the build container because npm registry DNS access failed (`EAI_AGAIN`). Run `npm run build` and `npm run typecheck` locally as listed in `PHASE9_INSTALL.txt`.

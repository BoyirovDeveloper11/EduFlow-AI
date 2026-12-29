# Phase 20 — Smart Analytics & Reports

## Added

- Independent vertical scrolling for sidebar navigation on desktop and mobile.
- Fixed-position sidebar regions for the logo, branch selector, AI status and
  user profile; only navigation items scroll.
- Deterministic, local insight cards on both Analytics and Reports. Signals are
  calculated from the existing report response and cover attendance, debt,
  missing enrollment prices, payment activity and lead movement.
- Expanded CSV totals for active enrollments, expected charges, unpriced
  enrollments and attendance statuses.

## API and data safety

- Reuses the existing authenticated and organization-scoped reports endpoint.
- No schema, migration, or new backend API changes.
- No OpenAI API calls are added. Smart insights are local calculations only.
- The AI Enrollment Agent, OpenAI configuration, and usage tracking are untouched.

## Installation note

Preserve the existing `backend/.env`. No Prisma command is required for Phase 20.

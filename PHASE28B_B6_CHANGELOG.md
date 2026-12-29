# EduFlow AI — Phase28B B6 changelog

## Changed
- Centralized organization-scoped subscription/order expiry synchronization in `backend/src/services/subscription-billing.service.ts`.
- Reused lifecycle synchronization in subscription overview, order creation, demo completion, and demo cancellation paths.
- Fixed demo order expiry persistence: the transaction now commits the EXPIRED status before the API returns the expired-order response.
- Hardened monthly/yearly billing period arithmetic by clamping month-end and leap-day dates consistently. Demo and provider settlement now share the same helper.

## Tests
- Added six lifecycle tests for month-end calculations, leap-year behavior, organization/status/deadline scoping, and invalid dates.
- Added `test:payments:lifecycle`; aggregate `test:payments` now includes the B6 suite.
- Expected aggregate: 35 passing tests (29 existing + 6 B6).

## Safety / scope
- No Prisma schema or migration changes.
- No `.env`, merchant credential, frontend, or production mock endpoint changes.
- No provider network calls or actual payment movements.
- Auto-renew remains disabled; B6 does not initiate recurring charges.

# EduFlow AI — Phase28B B8: SaaS Admin & Finance Dashboard

## Platform administration access
- Added a separate SaaS platform-admin view, distinct from an education-center OWNER's organization billing page.
- Access is restricted server-side to explicit database `User.id` values in `PLATFORM_ADMIN_USER_IDS`.
- The allowlist is empty by default; no user receives platform-admin privileges automatically.
- `GET /api/platform-admin/access` reports whether the authenticated user is allowlisted. All data endpoints apply authentication and the platform-admin guard.
- User-ID allowlisting is used instead of email allowlisting because email verification is not implemented in this project yet.

## Dashboard and read-only reporting
- Added SaaS overview cards: total organizations, active paid subscriptions, subscriptions expiring within 7 days, expired/cancelled subscriptions, organizations without active paid subscriptions, and pending orders.
- Added gross subscription receipts for a selected 30-day, 90-day, or 12-month period, plus all-time real-provider receipts.
- Added a 12-month UZS gross-receipts chart, plan distribution, provider distribution, demo totals, expired pending orders, and failed/cancelled order counts.
- Added searchable and filterable customer organization list with active staff/branch counts, effective plan/status, subscription end date, and latest real-provider payment.
- Added searchable and filterable subscription order history with provider, status, plan, cycle, amount, discount, and date.
- Demo payments are visibly separated and excluded from real Click/Payme receipts. Gross receipts are not represented as net settlements or profit.
- Fixed current paid subscription counting to use the provider on the latest successful order, preventing an old Click/Payme order from making a later demo subscription appear paid.
- Fixed the Starter plan filter so it also includes organizations with a currently active Starter subscription.

## Frontend
- Added the SaaS admin sidebar entry and dashboard page.
- Added API service types and calls for access, overview, organizations, and orders.
- Added English and Russian translations for the admin dashboard.
- The platform admin UI is read-only; it does not expose cross-tenant edit actions.

## Tests
- Added tests for exact User-ID allowlist behavior, empty/missing IDs, real payment provider classification, and UTC reporting period boundaries.
- Added `npm run test:platform-admin` and aggregate `npm run test:saas`.
- Expected aggregate: 39 existing payment/lifecycle tests + 4 platform-admin tests = 43 tests.

## Safety and compatibility
- No Prisma schema or migration changes.
- No new npm dependencies.
- Existing `.env` is not edited. The optional `PLATFORM_ADMIN_USER_IDS` setting is documented; if absent/empty, platform-admin access remains disabled.
- No existing organization records, subscription orders, payments, or integrations are modified.
- Click/Payme production and official sandbox connectivity remain separate and are not enabled by this dashboard.

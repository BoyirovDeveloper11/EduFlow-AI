# EduFlow AI — Phase28B B7: Subscription Automation & Renewal Management

## Backend lifecycle automation
- Added a global subscription lifecycle sweep that expires overdue `ACTIVE` / `GRACE_PERIOD` subscriptions and overdue `PENDING` subscription orders.
- Added a backend worker that runs on startup and every 60 seconds.
- Added a PostgreSQL transaction-scoped advisory lock so multiple API instances do not run the same sweep simultaneously.
- Worker failures are logged and do not stop the API process. The worker is stopped during graceful shutdown.

## Plan enforcement
- Extracted `resolveEffectiveSubscriptionPlan` as a testable policy function.
- An organization without a currently valid `ACTIVE` / `GRACE_PERIOD` paid subscription receives the existing Starter limits immediately, based on status and end date. The background worker additionally persists the `EXPIRED` status.
- Existing students, groups, payments, files and other organization data are not deleted or rewritten when a subscription expires. Existing B2A quota checks continue to block only disallowed new/reactivated resources.

## OWNER subscription page
- Added an in-app warning at 7 days and a more urgent warning within 24 hours of expiry.
- Added an expired-subscription notice explaining the Starter fallback and data retention.
- Added a shortcut to reselect the last successfully paid plan and billing cycle. It only preselects the plan; it does not create an order or charge a payment method.
- Improved payment history with paid-order count, sum for the latest 50 orders, and paid date (falling back to order date for unpaid orders).
- Added English and Russian translations for the new subscription lifecycle copy.

## Tests
- Added four tests for the global expiry sweep, advisory-lock skip behavior, Starter fallback, and active-plan retention up to the exact expiry instant.
- Added `test:payments:automation`.
- Included the new suite in aggregate `test:payments`.
- Expected aggregate: 39 passing tests (35 previous + 4 new).

## Safety / scope
- No Prisma schema or migration changes.
- No `.env` or merchant credential changes.
- No automatic card charge, auto-renew, provider requests, email messages, or Telegram notifications were added.
- Expiry reminders are in-app on the OWNER subscription page; they are not push notifications.
- Click/Payme official sandbox testing (B5B) remains pending merchant test credentials and a publicly reachable HTTPS backend.

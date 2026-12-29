# Phase 14 — Subscription Billing Foundation

## Added
- PostgreSQL/Prisma subscription enums and tables for one current organization subscription and its payment-order history.
- Owner-only `/api/subscription` overview endpoint.
- Server-calculated order pricing and discounts.
- 10% discount on the first successful monthly purchase only. Annual orders always receive 20%.
- Per-organization transaction lock during order creation, preventing parallel order requests from both claiming the first-month offer.
- Idempotent local demo payment confirmation and order cancellation.
- Expired pending-order and subscription status cleanup when the subscription overview is loaded.
- Owner-only dashboard page with current subscription, plan selector, order summary and payment history.
- Development-only demo payment switch. It is rejected in production.
- Additive SQL migration and Windows installation guide.

## Not enabled yet
- Live Click or Payme payment processing. Provider cards stay disabled until merchant enrollment, credentials and an approved integration are configured.
- Auto-renewing card charges. `autoRenew` remains false.
- Refunds, disputes, fiscal receipt handling, provider settlement/reconciliation and scheduled reminders.

## Database impact
- Adds `Subscription` and `SubscriptionOrder` tables and their enums.
- No existing tables or student/finance data are dropped or rewritten.


## Phase 14.1 hotfix
- Fixed Prisma `P2010` on subscription order creation. PostgreSQL advisory lock now runs in a materialized CTE and returns an integer row to Prisma instead of exposing the PostgreSQL `void` return type.
- No `.env`, pricing, subscription schema, or existing customer-data changes.


## Phase 14.2 — Single active subscription period
- Block new subscription orders while the organization has a subscription whose `endsAt` is still in the future.
- Enforce the same rule server-side on both order creation and demo-payment completion; an active plan cannot be replaced or stacked early.
- Serialize order creation and payment completion with the same per-organization PostgreSQL advisory lock to prevent concurrent purchase races.
- Start each new subscription at the actual payment confirmation time after the previous term has expired; no stacking or early renewal.
- Disable plan/cycle selection, new-order creation and payment confirmation in the OWNER page while the current subscription remains active.
- Automatically unlock plan selection in the open page when the stored expiration time passes; server-side checks remain authoritative.
- No Prisma schema or database migration changes are required.

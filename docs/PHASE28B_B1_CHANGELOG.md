# Phase28B B1 — Click and Payme subscription payments

## Scope

This increment connects the existing Phase14 subscription/order model to Click
SHOP API and Payme Merchant API. It does not replace the existing pricing,
discount, one-active-subscription, or order-history model.

## Backend changes

- Added Click and Payme merchant configuration fields to `backend/src/config/env.ts`.
- Added `/api/subscription-gateway/click` and `/api/subscription-gateway/payme`.
- Added `express.urlencoded()` parsing for Click's form-encoded callbacks.
- Added provider payment finalization service with organization-level advisory
  locking, idempotent order settlement, audit logging, and subscription activation.
- Added Payme metadata fields to `SubscriptionOrder` for provider time, merchant
  create time, perform/cancel times, and cancellation reason.
- Added migration SQL at
  `backend/prisma/migrations/20261214190000_phase28b_click_payme_metadata/`.
- Click Prepare reserves a PENDING order for one Click transaction ID to reduce
  duplicate/parallel charge risk.
- Payme implements CheckPerformTransaction, CreateTransaction,
  PerformTransaction, CancelTransaction, CheckTransaction, and GetStatement.
- Payme transactions that reach their 12-hour merchant transaction timeout are
  marked expired and returned as cancelled-before-perform in transaction state.
- Provider callbacks are public endpoints by necessity, but protected by Click
  signature verification or Payme HTTP Basic authentication. They never rely on
  a browser redirect to mark an order paid.

## Frontend changes

- Subscription page can select DEMO, Click, or Payme.
- Click/Payme options remain disabled until their backend merchant settings are
  configured.
- Live checkout redirects to provider checkout URLs and the order status is
  refreshed after returning to EduFlow.
- Pending live orders can resume checkout; users cannot cancel a live payment
  from the browser UI.

## Preserved rules

- First successful monthly purchase: 10% discount once.
- Later monthly purchases: no first-month discount.
- Every annual purchase: 20% discount.
- One active subscription per organization; no stacking.
- `autoRenew=false`; no automatic card charging.
- Demo payments are disabled in production.
- Existing data, `backend/.env`, Telegram AI, OpenAI, Google Calendar, finance,
  branches, and historical records are preserved.

## Not included in B1

- Paynet UWS connector is not planned; it was removed from the roadmap by the product owner.
- Google Pay (requires a supported payment processor/PSP; Google Pay itself is
  not a payment processor).
- Full plan quota enforcement and entitlement middleware (separate B2 work).
- Automated recurring card charges.
- Real merchant credentials or production merchant approval.

## Deployment caveats

- A public HTTPS API domain is required for provider callbacks.
- The merchant owner/authorized adult representative must obtain provider
  contracts, merchant IDs, keys and approve business/account requirements.
- Keep all provider secrets in backend environment variables only.
- Run the additive Prisma schema update and regenerate Prisma Client before
  starting the backend. Never accept a database reset prompt for this update.
- Full backend typecheck and frontend build must be run in the target Windows
  project, because this build environment did not contain project dependencies.

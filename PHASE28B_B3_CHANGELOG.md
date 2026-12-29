# EduFlow AI — Phase28B B3: Click + Payme Payment Security

## Scope
- Built on the uploaded, working Phase28B B2A project archive.
- No new npm dependencies.
- No Prisma schema, migration, `.env`, or database changes.
- Paynet is removed from the current roadmap. Click and Payme remain the planned subscription providers.

## Click hardening
- Reject malformed callback bodies and validate action-specific fields before signature processing.
- Validate Click transaction IDs, merchant prepare IDs, `sign_time` format, signature format, and integer `error` values.
- Compare Click UZS amounts using Prisma Decimal equality rather than floating-point tolerance.
- Generate stable, separate merchant Prepare and Complete response IDs.
- Re-read order state under the organization subscription lock before processing failed Complete callbacks.
- Keep duplicate successful Complete callbacks idempotent; a stale failure retry cannot downgrade a paid order.
- Write an audit entry when Click reports a failed transaction.
- Map known expired/not-payable/mismatched transaction outcomes to provider-specific callback errors.

## Payme hardening
- Validate Basic authorization header syntax before comparing credentials with a timing-safe comparison.
- Validate JSON-RPC request ID and method shape.
- Compare Payme tiyin amounts with exact Decimal arithmetic.
- Produce GetStatement amount values using Decimal arithmetic.
- Make CancelTransaction atomic with PerformTransaction by re-reading the order under the same organization lock and applying a conditional status transition.
- Preserve the first cancellation response on provider retries, cancel the active subscription only when the transaction had been performed, and audit the cancellation.

## Preserved behavior
- Click and Payme checkout URLs and callback paths remain unchanged.
- Subscription pricing, first-month/yearly discounts, plan limits, Telegram AI, branch behavior, and existing records are preserved.
- Browser redirects cannot mark a payment paid; only provider callbacks can activate a subscription.
- Provider secrets are not included in the archive.

## Database and deployment
- No database migration or `db push` is required for B3.
- Keep the existing backend `.env` file unchanged.
- Real provider transactions still require approved merchant credentials, public HTTPS callback URLs, and provider-side sandbox/production verification.

## Validation status
- TypeScript transpile/syntax checks are run for the changed backend source files before packaging.
- Full backend `npm run typecheck`, frontend `npm run build`, database-connected tests, and live Click/Payme sandbox transactions must be run in the user's Windows environment; they are not represented as completed in this package environment.

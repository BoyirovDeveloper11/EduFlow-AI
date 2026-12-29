# EduFlow AI — Phase28B B4: Automated Click + Payme Tests

## Scope
- Built on the uploaded working Phase28B B3 archive.
- No new npm dependency.
- No Prisma schema, migration, `.env`, or persistent database changes.
- Paynet remains out of the current roadmap; Click and Payme remain the planned subscription providers.

## Testable provider security helpers
- Extracted Click signature calculation, timing-safe string comparison, and exact Decimal amount validation into `backend/src/lib/subscription-gateway-security.ts`.
- Extracted Payme Basic Auth, request/order ID parsing, exact tiyin comparison, transaction reuse classification, and transaction-state mapping.
- Existing provider route handlers now call these shared helpers rather than duplicating the logic.

## Idempotency and cancellation services
- Added `backend/src/services/payme-cancellation.service.ts`.
- The Payme route still acquires the same organization subscription lock and calls the cancellation service inside a Serializable Prisma transaction.
- The cancellation service re-reads the order, checks provider/transaction identity, conditionally changes the order status, cancels the related active subscription only after a performed payment, and writes one audit entry.
- Repeated cancellation returns the stored cancellation result without repeating side effects.
- The existing subscription finalization service is tested for same-transaction retries and rejects a second provider transaction for an already-paid order.

## Automated tests
- `backend/tests/subscription-gateway.security.test.ts`
- `backend/tests/subscription-billing.idempotency.test.ts`
- `backend/tests/payme-cancellation.service.test.ts`
- `npm run test:payments` runs the suite through the already-installed `tsx` dev dependency.
- `npm run test:payments:typecheck` type-checks source and test files using `tsconfig.tests.json`.

## Preserved behavior
- Click and Payme callback URLs and checkout flows remain unchanged.
- Subscription pricing, discounts, quotas, Telegram lead capture, branch behavior, historical records, and existing DB contents are preserved.
- Browser redirects still cannot mark an order as paid; only authenticated provider callbacks can finalize a real provider order.
- Merchant secrets are not included in the archive.

## Database and deployment
- No Prisma schema change or migration is required.
- Keep the current backend `.env` and PostgreSQL data unchanged.
- Tests do not contact Click/Payme or transfer money. They use in-memory fake transaction objects for service tests.
- Real provider testing still requires approved merchant credentials, public HTTPS callback URLs, and provider sandbox validation.

## Validation status
- TypeScript transpilation/syntax checks passed for all changed/added TypeScript modules and tests in the package environment.
- 14/14 service/security tests also passed in a temporary local simulation using an in-memory Prisma client shim; this validates the test cases and business-logic flow but is not a substitute for running the suite against the project's generated Prisma client.
- Full dependency-backed backend typecheck/build and native test execution were not available in this packaging environment because the uploaded archive does not include `node_modules` and dependencies were not installed.
- Run the four backend commands and frontend build listed in `PHASE28B_B4_INSTALL.txt` in the user's Windows environment before considering B4 verified there.

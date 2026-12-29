# EduFlow AI — Phase28B B5A: Local Click + Payme HTTP Tests

## Scope
- Based on the uploaded and locally verified Phase28B B4 archive.
- Adds local HTTP-level smoke/contract tests for the actual Express callback routes.
- No new npm dependencies, Prisma schema changes, migrations, or `.env` changes.
- Paynet remains removed from the roadmap; Click and Payme remain the subscription providers.

## Added test file
- `backend/tests/subscription-gateway.local-http.test.ts`

The test starts the existing Express `app` on an ephemeral loopback port and validates:
1. `/health` is reachable.
2. Click callback route is mounted and rejects an unsupported action.
3. Click callback route rejects missing required parameters.
4. Click callback route rejects an invalid signature before querying an order.
5. Payme callback route rejects missing/invalid Basic Authorization.
6. Payme callback route validates JSON-RPC after local Basic Authorization.

## Test-only configuration
- Test sets disposable process-local values before dynamically importing the app.
- No real merchant values are needed.
- User `backend/.env` is not edited; process environment values take precedence over dotenv defaults.
- The test requests are local loopback HTTP requests only. No provider network calls are made.
- All tested rejection paths return before any Prisma order query; `/health` also does not query the database.

## Scripts
- Added `npm run test:payments:local` for the six local HTTP tests.
- Extended `npm run test:payments` to run the three B4 suites plus this B5A suite (14 prior tests + 6 new tests).
- Existing `npm run test:payments:typecheck` includes the new test through `tsconfig.tests.json`'s `tests/**/*.ts` include.

## Preserved
- Existing Click/Payme callback logic and endpoint paths.
- Subscription checkout and billing logic, quotas, discounts, Telegram lead capture, branch behavior, historic data.
- Existing database contents and `.env` file.
- Demo payment settings and production safeguards.

## Limitations
- These tests validate local HTTP routing and pre-database security/validation responses only.
- They do not perform a successful provider transaction, invoke the finalization service through HTTP, test database isolation/races, or call Click/Payme sandbox.
- B5B still requires official sandbox merchant credentials and a publicly reachable HTTPS callback URL.

## Validation performed while packaging
- New TypeScript test source syntax-transpiled with the globally available TypeScript compiler.
- Full dependency-backed typecheck, native `tsx --test`, and production build were not run in this packaging environment because the archive has no `node_modules` and dependency installation timed out.
- Run the Windows verification commands in `PHASE28B_B5A_INSTALL.txt` before marking B5A complete.

# EduFlow AI — Phase28B B5C changelog

## Added
- `backend/tests/helpers/mock-subscription-provider.ts`: test-only Click/Payme mock provider simulator. It validates provider, amount, expiry and transaction identifiers, and reuses the production billing finalizer for successful settlement.
- `backend/tests/subscription-mock-provider.e2e.test.ts`: nine in-memory lifecycle tests covering Click success, Payme yearly success, duplicate replay, second transaction rejection, amount mismatch, provider mismatch, decline, cancellation, and expired orders.
- `backend` npm scripts: `test:payments:mock`; aggregate `test:payments` now includes the B5C suite.

## Security / scope
- The mock is isolated under `backend/tests/`; no route or runtime payment bypass was added.
- No real provider network calls, merchant credentials, payment movements, database changes, Prisma migrations, or frontend changes.
- The tests use an in-memory fake transaction. They validate billing logic but do not replace a real PostgreSQL or official provider sandbox test.

## Baseline
- Built from the B5A full project archive with the successful B5A Hotfix 2 test file applied.

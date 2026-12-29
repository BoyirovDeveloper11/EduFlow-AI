# EduFlow AI — Phase28B B2A: Plan limits

## Base
- Built on the Phase28B B1 Click + Payme full project archive.
- No `.env`, `node_modules`, `dist`, or database files included.
- No Prisma schema or migration changes.
- Instagram integration was not reintroduced. AI Agent lead counters now include only Website and Telegram; historical Instagram-sourced CRM entries and Prisma enum values are retained for data integrity.

## Added
- Centralized plan quotas in `backend/src/lib/subscription-limits.ts`.
- Plan usage and quota metadata in the subscription overview API.
- Current plan usage display on the subscription page.
- Backend guards for creating branches, staff memberships, students, courses and groups.
- Guards for reactivating inactive branches, memberships, students, courses and groups, preventing quota bypass through update routes.
- AI Agent availability restricted by plan in both the authenticated API and Telegram polling service.
- Uzbek, English and Russian translations for the new quota UI.

## Initial quota values

| Resource | Starter | Professional | Business |
|---|---:|---:|---:|
| Active branches | 1 | 5 | 20 |
| Active/paused non-archived students | 500 | 2,000 | 10,000 |
| Active staff (owner excluded) | 5 | 20 | 100 |
| Active courses | 20 | 100 | 500 |
| Active non-archived groups | 50 | 250 | 1,500 |
| AI Agent | No | Yes | Yes |

These are starting values selected for this phase and are centralized for later adjustment.

## Existing data behavior
- No existing organization data is deleted when a plan is changed or expires.
- If usage exceeds the effective plan's cap, only new create/reactivation operations for that resource are blocked.
- Organizations without a currently active paid subscription fall back to Starter limits; this does not create a subscription or charge a payment.
- Quota checks are run inside creation/update transactions and serialized per organization using a PostgreSQL transaction-scoped advisory lock.

## Validation
- TypeScript syntax/transpile check passed for 12 modified TS/TSX files.
- Full project `npm run typecheck` and frontend `npm run build` have not been run in the build environment because dependency installation did not complete. Run both in the user's Windows project before continuing.
- No live Click/Payme transaction test was performed in this phase.

## Payment roadmap
- Paynet is removed from the current and planned EduFlow AI scope.
- Click and Payme remain the supported subscription payment providers.
- Google Pay may be reviewed later through a compatible payment processor/PSP.

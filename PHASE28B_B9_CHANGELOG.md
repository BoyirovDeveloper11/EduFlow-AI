# Phase28B B9 — SaaS Select Styling & Plan Quota Clarity

## UI
- Replaced all 5 native `<select>` elements in `PlatformAdminPage` with shared `AppSelect` controls.
- Kept all existing filter values, event behavior, pagination resets and query logic unchanged.
- Custom dropdown follows the shared theme, focus ring, spacing, option selection and keyboard behavior already used elsewhere in EduFlow.

## Plan cards and quota policy
- Added exact limits to all plan cards from the backend `pricing[].limits` response; no duplicated hard-coded limit numbers on the frontend.
- Starter: 1 branch, 500 active and paused non-archived students, 5 staff, 20 courses, 50 groups; AI Agent excluded.
- Professional: 5 branches, 2,000 active and paused non-archived students, 20 staff, 100 courses, 250 groups; AI Agent included.
- Business: 20 branches, 10,000 active and paused non-archived students, 100 staff, 500 courses, 1,500 groups; AI Agent included.
- Added explicit explanation that limits are maximum simultaneous active capacity, not monthly consumable credits. The same limit is available for every month of a yearly subscription. No rollover/accumulation.
- Kept Business finite rather than unlimited to protect predictable infrastructure, performance and support costs. Enterprise/custom caps can be considered if large customers require more.

## Access model
- Confirmed existing behavior: organization subscription routes use `requireAuth` + `requireRoles(OrgRole.OWNER)`. Frontend navigation/page rendering also only permits `OWNER`.
- Global Platform Admin remains a separate, environment allowlisted role for cross-organization data. It is not granted by a customer organization OWNER.
- No delegated organization billing-manager feature or schema migration was added.

## Safety and compatibility
- No Prisma schema or database changes.
- No `.env` changes.
- No changes to Click, Payme, Demo payment flow, payment callbacks, Telegram, AI Agent, or historical data.
- Existing finite quotas and enforcement in `subscription-limits.ts` unchanged.

# EduFlow AI — B13 QA hardening package

Date: 2026-12-27
Base: Phase28B B13 Audit Logs source + B13 TypeScript/RBAC hotfix.

## Included changes

### Authentication and session handling
- Added one shared access-token refresh flow for concurrent API requests in a browser tab.
- Added a browser Web Lock so multiple tabs coordinate refresh-token rotation instead of racing the one-time refresh token.
- After acquiring the cross-tab lock, the client checks `/api/auth/me` first. If another tab already rotated the shared cookies, it reuses that session rather than rotating again.
- Failed authenticated requests are retried once after refresh; repeated 401s emit `eduflow:session-expired` and clear in-memory application state.
- Logout clears the HTTP-only access and refresh cookies before database revocation work, so a database failure does not prevent the browser from receiving cookie-clearing headers.
- Invalid, expired, revoked, or missing refresh-token failures clear stale auth cookies. Transient database failures do not clear potentially valid credentials.

### URL routing and history
- Added stable URLs for the landing page, sign-in/register pages, and each dashboard section.
- Browser Back/Forward updates the active section and applies session/role guards.
- Deep links and page refreshes preserve the requested route when the session has access.
- Protected routes redirect to sign-in when the session is absent; disallowed roles are redirected to their default permitted section.
- Lazy-loaded page modules behind React Suspense to reduce the initial JS payload.

### Product-scope cleanup
- Removed the unused Homework/Learning and Exams frontend pages/services and their Express API routers.
- Removed the now-unused `learning.access` and `exams.*` organization permissions.
- Kept the existing Prisma models, database tables, and migration history. No student, group, assessment, or other database rows are deleted by this package.
- Removed the unused mock ReportsPage and demo manager KPI data; the active Reports page continues to use the analytics/reporting implementation.

### Audit Logs visibility
- Audit Logs is shown in the dashboard navigation and allowed by the frontend route guard only for OWNER.
- Backend audit role/branch scoping remains intact for server-side defense in depth and existing B13 billing/finance audit rules.

### Dashboard and AI
- Dashboard AI reply and qualification metrics now load from `/api/ai-agent/overview` instead of remaining permanently hard-coded as dashes.
- Today's AI reply count uses the organization's IANA timezone (defaults to `Asia/Tashkent`) rather than UTC midnight.
- AI budget checks reserve a conservative maximum request cost before sending a provider request, using a short PostgreSQL advisory-lock transaction shared by API instances.
- In-flight reservations count against the organization and platform caps. Successful calls replace the reservation with provider-reported token usage; definitive 4xx rejections release it. Ambiguous network/5xx failures retain the conservative reservation through the billing month to avoid undercounting a request that may have been processed upstream.
- Prompt reservation uses UTF-8 byte length as a deliberately conservative token upper-bound proxy, plus configured maximum output tokens.

### Telegram polling reliability
- Added a database-backed, per-connection polling lease with row-level locking and heartbeat renewal.
- Only one backend instance should own a given Telegram bot poll loop at a time.
- Offset persistence verifies lease ownership before saving the next Telegram update offset.

### Build and code quality
- Vite config now uses JSON import attributes and `import.meta.dirname` instead of the previous native-config-loader warning sources.
- Added additional timezone and AI-budget unit tests and included them in `npm run test:saas`.

## Not completed in this package

- Email verification and password reset are not implemented. The project currently has no configured transactional email provider or credentials. Adding a fake email workflow would create a misleading security feature. A real implementation needs a selected provider (for example SMTP or a transactional email API), sender identity, public application URL, token persistence/migration, rate limits, and end-to-end mail delivery tests.
- Real Click/Payme sandbox and production callbacks remain deferred until the core application QA is complete and merchant credentials/public HTTPS callbacks are available.
- Browser-based E2E, real Telegram bot polling, Google OAuth, and production deployment have not been run in this build environment.

## Database safety

- No Prisma schema was changed.
- No new migration is included or required for these code changes.
- No `db push`, `migrate deploy`, `db reset`, seed, or destructive data operation is required to install this package.
- Legacy Homework/Exams tables are retained intentionally for data preservation; only the app routes and active UI are removed.
- Keep the current `backend/.env` and PostgreSQL volume unchanged.

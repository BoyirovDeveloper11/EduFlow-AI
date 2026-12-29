# EduFlow AI — Phase28A (Telegram AI CRM)

This is the full EduFlow AI source package based on the Phase27 Branch Independence & Financial Reports Hotfix1 snapshot, updated with the working consent-first AI lead-capture service supplied for this project.

## Kept active in this phase
- Telegram bot integration and polling.
- AI Enrollment Agent, OpenAI integration and CRM lead capture with consent-first checks.
- Google Calendar OAuth and event synchronization.
- Existing finance, payroll, branch catalog and reporting functionality.

## Instagram decision
Instagram Direct has been intentionally deferred. Its UI, connect/disconnect API endpoints, Meta webhook routes, webhook worker and Meta-specific environment parser settings are removed from the active application for now. The database enum/migration history and historical `INSTAGRAM_ORGANIC` lead-source value are retained to avoid destructive database changes and to support a future reintroduction. Do not run a database reset.

## Installation
See `PHASE28A_INSTALL.txt`. Preserve the current `backend/.env` and PostgreSQL data.

## Technology
- Frontend: React, TypeScript, Vite, Tailwind CSS.
- Backend: Node.js, Express, TypeScript, Prisma 6.
- Database: PostgreSQL.

## Phase28B B5C — local mock payment test flow

The backend's `npm run test:payments:mock` command runs a test-only Click/Payme
mock provider simulator against the subscription billing finalizer. It uses
in-memory fixtures and does not expose a runtime endpoint, contact providers,
modify `.env`, or touch the database. See `PHASE28B_B5C_INSTALL.txt` and
`PHASE28B_B5C_CHANGELOG.md` for the exact scope and commands.

## Phase28B B6 — subscription lifecycle hardening

B6 centralizes expiry synchronization for subscription records and pending
orders, ensures expired demo orders are persisted before returning an error,
and corrects month-end/leap-day billing period calculations. It adds six
lifecycle tests. It does not alter Prisma schema, `.env`, frontend code, or
provider credentials. See `PHASE28B_B6_INSTALL.md` and
`PHASE28B_B6_CHANGELOG.md`.


## B13 QA hardening — 2026-12-27

The current maintained source snapshot is based on the B13 Audit Logs release plus the B13 TypeScript/RBAC hotfix. The latest QA hardening package adds session refresh coordination, URL-based dashboard routing, OWNER-only Audit Logs navigation, removal of the inactive Homework/Learning and Exams app surfaces (database history retained), live Dashboard AI statistics, conservative AI budget reservations, Telegram poller leases, route-level lazy loading, and additional tests.

See `QA_FIXES_CHANGELOG.md` for exact changes and known exclusions, and `QA_FIXES_INSTALL.md` for safe Windows installation. The real email verification/password-reset flow still requires an actual transactional email provider; it is not represented as active in this source.

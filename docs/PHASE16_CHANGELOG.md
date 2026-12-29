# Phase 16 — Telegram lead capture and Google Calendar

## Backend
- Added encrypted integration secret storage using AES-256-GCM.
- Added Telegram Bot API connection validation and background long-polling.
- Telegram private-chat contact sharing creates a `TELEGRAM_ORGANIC` Lead and a LeadActivity record.
- Telegram updates are stored with minimal metadata and de-duplicated by connection/update ID.
- Added Google OAuth start/callback, signed short-lived OAuth state, account validation and refresh-token storage.
- Added Google Calendar event insert/update/delete synchronization with stable Google event IDs.
- Added `CalendarEvent` and `CalendarSyncStatus` to the Prisma schema.
- Added role and branch scoped calendar APIs.

## Frontend
- Replaced the Integrations placeholder cards with live Telegram and Google connection controls.
- Added the Kalendar dashboard route and event management page.
- Added calendar visibility for OWNER, ADMIN, MANAGER and TEACHER; event management is limited to OWNER, ADMIN and MANAGER.
- Google OAuth returns the owner/admin to Settings -> Integrations with a connection result message.

## Configuration
- Telegram token is entered in the dashboard and encrypted before being persisted.
- Development can derive a fallback encryption key from `ACCESS_TOKEN_SECRET`; production requires a dedicated 32-byte hex `INTEGRATION_ENCRYPTION_KEY`.
- Google OAuth requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`.

## Scope notes
- Telegram uses long polling, so the backend must remain running; this does not require a public webhook URL.
- The Telegram bot currently captures a name and phone contact into the CRM; full AI conversation/qualification is a later phase.
- Calendar sync currently covers events created in the new Kalendar page. It does not automatically convert recurring group schedules or TrialLesson records.
- Meta Lead Ads and Instagram Direct are not implemented in this phase.

# EduFlow AI Agent — Phase 2A Changelog

## AI chat workspace
- Chat panel height is capped to the available desktop viewport so the composer remains visible without scrolling the whole page to reach it.
- Only the message transcript scrolls; the composer stays anchored at the bottom of the chat panel.
- Recent AI test conversations can be opened from a compact history drawer in the chat header.
- Starting a new test chat no longer makes earlier test conversations inaccessible; they remain in the database and can be reopened.
- Conversation history is scoped to the authenticated organization and optional branch.
- The new history endpoint returns only `DEMO` conversations. Live Telegram customer conversations are excluded.
- The list returns metadata only (date, branch, status, message count); it does not include message text or contact details.

## Database / configuration
- No Prisma schema changes.
- No database migration.
- No `.env` changes.
- Existing AI provider call path, model, budget reservations, CRM consent rules and Telegram poller are not modified.

## Not included
- Employee Telegram account linking and per-automation recipient routing. That is a separate Phase 2B backend feature and requires secure `/start <one-time-code>` linking plus recipient authorization.

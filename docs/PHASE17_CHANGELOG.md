# Phase 17 — AI Enrollment Agent and Calendar event editing

## Database
- Added `AiAgentTone`, `AiConversationChannel`, `AiConversationStatus` and `AiMessageRole` enums.
- Added organization-scoped `AiAgentSettings`.
- Added persisted `AiConversation` and `AiMessage` records, including optional branch/lead links and a Telegram chat identifier.
- Existing organization, branch and lead models expose the corresponding relations.

## AI Enrollment Agent
- Added authenticated routes for agent overview, settings, test chat and conversation retrieval. Dashboard chat requests are limited to 20 per minute per user.
- Added local rule-based replies using active course and branch data; no API key or paid API request is needed for this mode.
- Added optional server-side OpenAI Responses API calls with local fallback on errors. Phone numbers and the known visitor name are redacted from the transcript sent to the external model.
- Enforced the configured discount handoff and ask-phone-before-price rules even when the OpenAI mode is enabled.
- Added Uzbek/Russian language selection, course/price response context and manager handoff state.
- Added CRM lead creation/linking plus LeadActivity entries when automatic lead creation is enabled and name/phone details are available.
- Integrated AI text responses into the existing Telegram long-polling flow when the agent is enabled. The existing contact-sharing path remains available.
- Added dashboard settings, course context and a test conversation UI.

## Calendar
- Added authenticated `PATCH /api/calendar/events/:id` with organization/branch scope and date-range validation.
- Added an edit mode to the existing Kalendar form; existing values load into the form and save to PostgreSQL.
- Reuses the existing Google Calendar sync function so an already-linked remote event is updated as well.
- Existing create, list, delete and manual sync flows are retained.

## Configuration and scope
- Added optional `OPENAI_API_KEY` and `OPENAI_MODEL` variables. The API key remains on the backend only.
- Default OpenAI model is the lower-cost `gpt-6-luna`; no key is required for local mode.
- No third-party npm dependencies were added.
- Instagram Direct and Meta Lead Ads remain outside this phase.

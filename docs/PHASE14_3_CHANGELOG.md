# Phase 14.3 — Live subscription countdown

- Added a live days/hours/minutes/seconds countdown to the OWNER subscription page.
- Countdown derives from `subscription.endsAt` and updates every second.
- Refreshes data when the user returns to the tab/window.
- Keeps the existing expiry timeout and backend-side lock checks.
- No Prisma schema or database changes.

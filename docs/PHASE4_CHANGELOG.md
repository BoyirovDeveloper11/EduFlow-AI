# Phase 4 — Interactive CRM pipeline

## What changed

- Replaced the old “move to next stage” pipeline cards with a true drag-and-drop Kanban board.
- Added all six CRM stages: Yangi, Aloqa, Bepul dars, To‘lov, Guruh and Yo‘qotilgan.
- Added a per-card stage selector as a touch-friendly alternative to dragging.
- Persisted stage changes through the existing authenticated `PATCH /api/leads/:id` endpoint. No new API route or database migration is required.
- Added per-stage lead counts and potential-value totals, plus board-level active lead, total potential and unassigned lead summaries.
- Added loading and API error feedback to the Pipeline page.
- Included the already verified TypeScript role-array fix in `backend/src/routes/lead.routes.ts` so a fresh Phase 4 checkout passes the earlier `OrgRole` compile issue.

## Install in a new folder

1. Extract this archive to `D:\\EduFlow_AI_Phase4`.
2. Copy the existing environment files from Phase 3 so the API URL, database URL, cookie settings and token secrets stay consistent:
   - `D:\\EduFlow_AI_Phase3\\.env` → `D:\\EduFlow_AI_Phase4\\.env`
   - `D:\\EduFlow_AI_Phase3\\backend\\.env` → `D:\\EduFlow_AI_Phase4\\backend\\.env`
3. Install frontend and backend packages:

   ```powershell
   cd D:\\EduFlow_AI_Phase4
   npm i
   cd backend
   npm i
   npm run db:generate
   npm run typecheck
   npm run dev
   ```

4. In a second PowerShell window:

   ```powershell
   cd D:\\EduFlow_AI_Phase4
   npm run dev
   ```

5. Open `http://localhost:8443`.

The existing `eduflow-postgres` Docker container and its volume can be reused. Do not run `db:push`, `db:migrate` or reset the database for this phase; no schema change is included.

## Test

1. Sign in with the existing account.
2. Open **CRM / Voronka**.
3. Drag a lead from one column to another, for example **Yangi** → **Aloqa**.
4. Wait for the card to refresh in the destination column.
5. Refresh the browser and confirm it remains in the new stage.
6. Open the lead details and confirm the stage-change event appears in its activity history.
7. Try changing a stage with the dropdown selector too; this is the mobile/touch fallback.

Note: the app can display only the first 100 leads fetched by the existing Phase 3 frontend endpoint. Pagination/filtering improvements are a separate task.

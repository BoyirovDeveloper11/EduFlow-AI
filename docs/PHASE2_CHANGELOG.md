# EduFlow AI — Phase 2 changelog

## Delivered

- Connected the authenticated Leads screen to `GET /api/leads`.
- New leads are created through `POST /api/leads` and persisted in PostgreSQL.
- Course names are resolved to organization-scoped Course records (create or reuse).
- Lead details can be edited (name, phone, course) through `PATCH /api/leads/:id`.
- Pipeline stages are persisted through `PATCH /api/leads/:id`.
- The education funnel has a distinct `ENROLLED` state for the “Guruh” stage.
- Lead notes are stored as timeline activities.
- Lead deletion is organization-scoped and requires confirmation in the UI. Related activities are deleted by the configured database cascade.
- The dashboard's lead counts and conversion figures now come from the current organization's CRM records.
- AI and ad areas display integration-pending states instead of presenting demo metrics as live data.

## Apply the additive database change

From `backend/` in PowerShell, stop the running API with `Ctrl+C`, then run:

```powershell
npm run db:push
npm run db:generate
```

This adds the `ENROLLED` lead status needed by the funnel. It does not reset the database. Do not run `docker compose down -v` or delete the PostgreSQL volume.

## Local start

Terminal 1 (project root):

```powershell
docker compose up -d postgres
```

Terminal 2 (`backend/`):

```powershell
npm run dev
```

Terminal 3 (project root):

```powershell
npm run dev
```

## Not delivered yet

Meta Ads/Lead Ads, Instagram Direct, Telegram, Conversion API, real AI enrollment, payments, course/group administration, email verification, password recovery, full role/branch permission enforcement, production security hardening, tests, monitoring and backups remain future work.

# EduFlow AI — B10 Re-baseline Recovery Package

## Why this package exists

The live PostgreSQL schema was compared with the current Prisma datamodel using `prisma migrate diff`.
The diff contained only the final B10 additions: FREE/HOBBY enum values, four Subscription quota columns,
and SubscriptionQuotaGrant table/index/FK. Earlier Phase14, branch catalog, Instagram consent/FAQ,
and Click/Payme metadata schema objects are already present in the live database.

The database migration history is inconsistent: the applied `20261122180234_init` migration is missing
locally, while Phase14 is recorded as failed because SubscriptionPlan already exists. This package creates
one schema-only baseline from the verified live schema and one final B10 migration.

## Critical safety rules

- Do NOT run `db reset` or `db push`.
- Do NOT restore the old 2026-12-05 dump over the current database.
- Keep `backend/.env` unchanged.
- Do not run the history archive script until the full backup in step 1 is verified.
- The baseline is schema-only and contains no student, payment, organization, or other customer rows.

## 1. Stop services and create a fresh full backup

Keep Docker/PostgreSQL running. Stop backend and frontend dev servers with Ctrl+C.

Run in PowerShell:

```powershell
New-Item -ItemType Directory -Force D:\EduFlow_Backups | Out-Null
docker exec eduflow-postgres pg_dump -U eduflow -d eduflow -F c -f /tmp/eduflow_before_b10_rebaseline_final.dump
docker cp eduflow-postgres:/tmp/eduflow_before_b10_rebaseline_final.dump D:\EduFlow_Backups\eduflow_before_b10_rebaseline_final.dump
Get-Item D:\EduFlow_Backups\eduflow_before_b10_rebaseline_final.dump
docker exec eduflow-postgres pg_restore --list /tmp/eduflow_before_b10_rebaseline_final.dump | Select-Object -First 15
```

Confirm the file exists, has a non-zero size, and `pg_restore --list` prints the archive header/object list. If not, stop here.

## 2. Replace active migration files

Extract this package to a temporary folder, for example `D:\EduFlow_B10_Rebaseline_Package`.

1. In the existing project, rename:

   `D:\EduFlow_AI_Phase8_Financeackend\prisma\migrations`

   to:

   `D:\EduFlow_AI_Phase8_Financeackend\prisma\migrations_legacy_20261225`

2. Copy the package's `backend\prisma\migrations` folder into:

   `D:\EduFlow_AI_Phase8_Financeackend\prisma\migrations`

3. Copy the package's backend source and test files over the project. Do NOT overwrite `backend\.env`.
4. Keep the old migration folder as an archive; do not delete it.

The active `prisma\migrations` folder must contain only:

- `migration_lock.toml`
- `0_init\migration.sql`
- `20261225010000_phase28b_b10_monthly_rollover\migration.sql`

## 3. Archive and clear only Prisma migration bookkeeping

This is a controlled metadata operation. It archives the existing two migration rows in a separate schema,
then empties only `public._prisma_migrations`. Application tables and data are not touched.

Run:

```powershell
cd D:\EduFlow_AI_Phase8_Financeackend
docker cp .\B10_REBASELINE_ARCHIVE_HISTORY.sql eduflow-postgres:/tmp/B10_REBASELINE_ARCHIVE_HISTORY.sql
docker exec eduflow-postgres psql -U eduflow -d eduflow -v ON_ERROR_STOP=1 -f /tmp/B10_REBASELINE_ARCHIVE_HISTORY.sql
```

Then verify the public migration table is empty and the archive contains the previous rows:

```powershell
docker exec eduflow-postgres psql -U eduflow -d eduflow -c 'SELECT count(*) AS active_migration_rows FROM public."_prisma_migrations";'
docker exec eduflow-postgres psql -U eduflow -d eduflow -c 'SELECT migration_name, finished_at, rolled_back_at FROM prisma_migration_archive."_prisma_migrations_before_b10_rebaseline" ORDER BY started_at;'
```

Expected: `active_migration_rows = 0`; archive contains the prior `20261122180234_init` and failed `20261205180000_phase14_subscription_billing` records.

## 4. Register the schema baseline and apply B10

Run these commands in order:

```powershell
cd D:\EduFlow_AI_Phase8_Financeackend
npx prisma migrate resolve --applied 0_init
npm run db:deploy
npm run db:generate
npx prisma migrate status
```

Expected migration status: no pending migrations and no migration-history mismatch. `0_init` is marked applied without running its SQL against the existing database. `db:deploy` runs only the B10 monthly rollover migration.

## 5. Verify schema parity and tests

```powershell
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script --output B10_POST_MIGRATION_DIFF.sql
Get-Item .\B10_POST_MIGRATION_DIFF.sql
npm run test:payments:typecheck
npm run test:payments:quota
npm run test:payments:capacity
npm run test:payments
npm run test:platform-admin
npm run typecheck
npm run build
```

The schema diff should be empty (0 bytes or comments only). Expected tests: quota 9/9, capacity 4/4, combined payments 52/52, platform-admin 4/4.

Then at project root:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

## 6. Data and quota behavior

- Existing students, groups, courses, subjects, branches, payments, subscriptions and organizations are retained.
- Paid plans Hobby, Starter, Professional and Business receive full monthly student/group grants.
- Annual subscriptions receive the same monthly amounts for each of 12 periods; unused balances roll over.
- Paid plans have no separate concurrent active-student cap; new students are controlled by accumulated student credits.
- Groups use monthly group credits plus the existing active group capacity.
- Free retains its 50-student capacity and has no paid monthly grants.

Existing paid subscriptions have their first quota period initialized on the first billing/quota synchronization after migration. The service accrues all elapsed subscription months up to the current time, never a 13th period.

## Rollback

If any command fails after step 3, STOP. Do not run `migrate resolve` again, do not deploy again, and do not reset the database. Preserve the terminal output and the full backup. Restore must be planned from `eduflow_before_b10_rebaseline_final.dump`; do not run a blind restore over the live database.

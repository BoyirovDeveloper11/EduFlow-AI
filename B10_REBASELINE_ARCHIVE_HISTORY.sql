-- Archives Prisma's current migration bookkeeping outside the public schema,
-- then clears only public._prisma_migrations so the new baseline can be registered.
-- It does NOT modify application tables or customer records.
-- Run only after a fresh verified pg_dump backup and after replacing active migration files.
BEGIN;
CREATE SCHEMA IF NOT EXISTS prisma_migration_archive;
CREATE TABLE IF NOT EXISTS prisma_migration_archive."_prisma_migrations_before_b10_rebaseline"
  (LIKE public."_prisma_migrations" INCLUDING ALL);
INSERT INTO prisma_migration_archive."_prisma_migrations_before_b10_rebaseline"
SELECT * FROM public."_prisma_migrations"
ON CONFLICT (id) DO NOTHING;
DELETE FROM public."_prisma_migrations";
COMMIT;

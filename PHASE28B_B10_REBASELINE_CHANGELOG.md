# EduFlow AI — B10 Re-baseline Recovery Changelog

- Replaced the inconsistent historical migration chain with a schema-only baseline (`0_init`) derived from the user's verified live PostgreSQL schema.
- Excluded Prisma's internal `_prisma_migrations` table from the baseline; Prisma creates and manages that table itself.
- Archived the previous migration SQL files outside the active migrations directory for reference.
- Consolidated the final B10 monthly rollover schema change into one migration after the baseline.
- Applied the previously verified B10 Hotfix 1 source/test files (SubscriptionStatus narrowing and annual-price test correction).
- Retained the all-paid-plan monthly student/group rollover rules and current Hobby/Starter/Professional/Business pricing and capacity settings.
- Added an opt-in SQL script that archives existing Prisma migration bookkeeping in a separate schema and clears only `public._prisma_migrations`; it does not touch application tables or customer rows.
- No Prisma schema, model records, student records, group records, branches, payments, organizations, or subscriptions are dropped by the baseline or B10 migration.

## Verification basis

- User's live-to-Prisma SQL diff contains only B10 additions.
- User's live schema dump is schema-only and represents the pre-B10 current database.
- User's Windows run after Hotfix 1: quota suite 9/9, combined suite 52/52, typecheck and backend build pass; platform-admin 4/4 previously passed.
- This package's complete Windows migration/typecheck/build run still needs user-side confirmation.

-- Run AFTER `npm run db:push` has added Enrollment.billingStartedAt.
-- Existing enrollments that already had a positive fee are charged from their
-- original enrollment start. Zero-fee enrollments retain the migration-time
-- default and begin billing only when a positive fee is assigned later.
UPDATE "Enrollment"
SET "billingStartedAt" = "startedAt"
WHERE "monthlyFee" > 0;

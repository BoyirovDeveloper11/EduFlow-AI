-- Phase28B B10: monthly rollover quotas for all paid plans.
-- Existing live schema baseline contains all pre-B10 tables and constraints.
-- Monthly and annual billing receive identical monthly grants; unused balances roll over.

ALTER TYPE "SubscriptionPlan" ADD VALUE IF NOT EXISTS 'FREE';
ALTER TYPE "SubscriptionPlan" ADD VALUE IF NOT EXISTS 'HOBBY';

ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "studentQuotaBalance" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "groupQuotaBalance" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "quotaAnchorAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "quotaPeriodsGranted" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "SubscriptionQuotaGrant" (
  "id" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "periodStartsAt" TIMESTAMP(3) NOT NULL,
  "studentsGranted" INTEGER NOT NULL,
  "groupsGranted" INTEGER NOT NULL,
  "studentBalanceAfter" INTEGER NOT NULL,
  "groupBalanceAfter" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SubscriptionQuotaGrant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionQuotaGrant_subscriptionId_periodStartsAt_key"
  ON "SubscriptionQuotaGrant"("subscriptionId", "periodStartsAt");
CREATE INDEX IF NOT EXISTS "SubscriptionQuotaGrant_subscriptionId_createdAt_idx"
  ON "SubscriptionQuotaGrant"("subscriptionId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'SubscriptionQuotaGrant_subscriptionId_fkey'
      AND conrelid = '"SubscriptionQuotaGrant"'::regclass
  ) THEN
    ALTER TABLE "SubscriptionQuotaGrant"
      ADD CONSTRAINT "SubscriptionQuotaGrant_subscriptionId_fkey"
      FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

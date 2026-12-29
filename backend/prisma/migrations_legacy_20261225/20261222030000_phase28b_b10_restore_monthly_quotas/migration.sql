-- Phase28B B10 correction: restore cumulative monthly student/group creation quotas.
-- This follows the earlier add/remove B10 migrations so both upgrade paths converge safely.
-- Existing organization, student, group, staff, course, branch and payment data is untouched.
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
  CONSTRAINT "SubscriptionQuotaGrant_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SubscriptionQuotaGrant_subscriptionId_fkey"
    FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionQuotaGrant_subscriptionId_periodStartsAt_key"
  ON "SubscriptionQuotaGrant"("subscriptionId", "periodStartsAt");
CREATE INDEX IF NOT EXISTS "SubscriptionQuotaGrant_subscriptionId_createdAt_idx"
  ON "SubscriptionQuotaGrant"("subscriptionId", "createdAt");

-- Phase28B B10: add a distinct free fallback, Hobby plan, and cumulative monthly quota balances.
ALTER TYPE "SubscriptionPlan" ADD VALUE IF NOT EXISTS 'FREE';
ALTER TYPE "SubscriptionPlan" ADD VALUE IF NOT EXISTS 'HOBBY';

ALTER TABLE "Subscription"
  ADD COLUMN "studentQuotaBalance" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "groupQuotaBalance" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "quotaAnchorAt" TIMESTAMP(3),
  ADD COLUMN "quotaPeriodsGranted" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "SubscriptionQuotaGrant" (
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

CREATE UNIQUE INDEX "SubscriptionQuotaGrant_subscriptionId_periodStartsAt_key"
  ON "SubscriptionQuotaGrant"("subscriptionId", "periodStartsAt");
CREATE INDEX "SubscriptionQuotaGrant_subscriptionId_createdAt_idx"
  ON "SubscriptionQuotaGrant"("subscriptionId", "createdAt");

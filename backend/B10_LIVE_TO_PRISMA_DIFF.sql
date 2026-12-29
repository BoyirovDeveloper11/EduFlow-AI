-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SubscriptionPlan" ADD VALUE 'FREE';
ALTER TYPE "SubscriptionPlan" ADD VALUE 'HOBBY';

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "groupQuotaBalance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "quotaAnchorAt" TIMESTAMP(3),
ADD COLUMN     "quotaPeriodsGranted" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "studentQuotaBalance" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "SubscriptionQuotaGrant" (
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

-- CreateIndex
CREATE INDEX "SubscriptionQuotaGrant_subscriptionId_createdAt_idx" ON "SubscriptionQuotaGrant"("subscriptionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionQuotaGrant_subscriptionId_periodStartsAt_key" ON "SubscriptionQuotaGrant"("subscriptionId", "periodStartsAt");

-- AddForeignKey
ALTER TABLE "SubscriptionQuotaGrant" ADD CONSTRAINT "SubscriptionQuotaGrant_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

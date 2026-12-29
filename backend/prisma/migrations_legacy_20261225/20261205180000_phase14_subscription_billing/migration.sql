CREATE TYPE "SubscriptionPlan" AS ENUM ('STARTER', 'PROFESSIONAL', 'BUSINESS');
CREATE TYPE "SubscriptionBillingCycle" AS ENUM ('MONTHLY', 'YEARLY');
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED', 'GRACE_PERIOD');
CREATE TYPE "SubscriptionOrderStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED');
CREATE TYPE "SubscriptionPaymentProvider" AS ENUM ('DEMO', 'CLICK', 'PAYME');

CREATE TABLE "Subscription" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "plan" "SubscriptionPlan" NOT NULL,
  "billingCycle" "SubscriptionBillingCycle" NOT NULL,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "autoRenew" BOOLEAN NOT NULL DEFAULT false,
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubscriptionOrder" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "subscriptionId" TEXT,
  "orderNumber" TEXT NOT NULL,
  "plan" "SubscriptionPlan" NOT NULL,
  "billingCycle" "SubscriptionBillingCycle" NOT NULL,
  "provider" "SubscriptionPaymentProvider" NOT NULL,
  "status" "SubscriptionOrderStatus" NOT NULL DEFAULT 'PENDING',
  "regularAmount" DECIMAL(14,0) NOT NULL,
  "discountPercent" INTEGER NOT NULL DEFAULT 0,
  "discountAmount" DECIMAL(14,0) NOT NULL,
  "payableAmount" DECIMAL(14,0) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'UZS',
  "providerTransactionId" TEXT,
  "checkoutUrl" TEXT,
  "paidAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SubscriptionOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subscription_organizationId_key" ON "Subscription"("organizationId");
CREATE INDEX "Subscription_status_endsAt_idx" ON "Subscription"("status", "endsAt");
CREATE UNIQUE INDEX "SubscriptionOrder_orderNumber_key" ON "SubscriptionOrder"("orderNumber");
CREATE UNIQUE INDEX "SubscriptionOrder_provider_providerTransactionId_key" ON "SubscriptionOrder"("provider", "providerTransactionId");
CREATE INDEX "SubscriptionOrder_organizationId_status_createdAt_idx" ON "SubscriptionOrder"("organizationId", "status", "createdAt");
CREATE INDEX "SubscriptionOrder_organizationId_billingCycle_status_idx" ON "SubscriptionOrder"("organizationId", "billingCycle", "status");
CREATE INDEX "SubscriptionOrder_expiresAt_status_idx" ON "SubscriptionOrder"("expiresAt", "status");

ALTER TABLE "Subscription"
  ADD CONSTRAINT "Subscription_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SubscriptionOrder"
  ADD CONSTRAINT "SubscriptionOrder_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "SubscriptionOrder_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "SubscriptionOrder_subscriptionId_fkey"
  FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

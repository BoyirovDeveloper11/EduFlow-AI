ALTER TABLE "SubscriptionOrder"
  ADD COLUMN "providerCreatedAt" BIGINT,
  ADD COLUMN "providerMerchantCreatedAt" BIGINT,
  ADD COLUMN "providerPerformedAt" BIGINT,
  ADD COLUMN "providerCancelledAt" BIGINT,
  ADD COLUMN "providerCancelReason" INTEGER;

CREATE INDEX "SubscriptionOrder_provider_providerCreatedAt_idx"
  ON "SubscriptionOrder"("provider", "providerCreatedAt");

CREATE INDEX "SubscriptionOrder_provider_status_expiresAt_idx"
  ON "SubscriptionOrder"("provider", "status", "expiresAt");

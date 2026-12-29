-- Phase28A: Instagram Direct + explicit CRM data consent + verified FAQ text.
ALTER TYPE "AiConversationChannel" ADD VALUE IF NOT EXISTS 'INSTAGRAM';

ALTER TABLE "AiConversation"
  ADD COLUMN IF NOT EXISTS "dataConsentAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "dataConsentDeclinedAt" TIMESTAMP(3);

ALTER TABLE "AiAgentSettings"
  ADD COLUMN IF NOT EXISTS "faqText" VARCHAR(5000);

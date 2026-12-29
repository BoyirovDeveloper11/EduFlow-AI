-- Hide an AutomationRun from the user-facing history without deleting its
-- dedupe record. This preserves idempotency and prevents a deleted digest
-- from being sent again by the minute scheduler.
ALTER TABLE "AutomationRun" ADD COLUMN "hiddenAt" TIMESTAMP(3);

CREATE INDEX "AutomationRun_organizationId_hiddenAt_createdAt_idx"
ON "AutomationRun"("organizationId", "hiddenAt", "createdAt");

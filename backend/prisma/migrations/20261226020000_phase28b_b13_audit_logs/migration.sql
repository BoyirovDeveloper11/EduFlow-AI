-- B13: extend the existing organization audit log with branch and actor context.
ALTER TABLE "AuditLog"
  ADD COLUMN "branchId" TEXT,
  ADD COLUMN "actorRole" "OrgRole",
  ADD COLUMN "ipAddress" VARCHAR(64),
  ADD COLUMN "userAgent" VARCHAR(512);

CREATE INDEX "AuditLog_organizationId_branchId_createdAt_idx"
  ON "AuditLog"("organizationId", "branchId", "createdAt");
CREATE INDEX "AuditLog_organizationId_action_createdAt_idx"
  ON "AuditLog"("organizationId", "action", "createdAt");

ALTER TABLE "AuditLog"
  ADD CONSTRAINT "AuditLog_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "Branch"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

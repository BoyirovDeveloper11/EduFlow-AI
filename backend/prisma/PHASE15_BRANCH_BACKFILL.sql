-- Phase 15: add a primary branch for legacy organizations and assign existing records.
-- Run only AFTER `npx prisma db push` has added Membership.branchId and its relation.
BEGIN;

INSERT INTO "Branch" ("id", "organizationId", "name", "isActive", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), o."id", 'Asosiy filial', TRUE, NOW(), NOW()
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Branch" b WHERE b."organizationId" = o."id"
);

-- Ensure every legacy organization has at least one active branch.
WITH oldest_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "Branch" b
SET "isActive" = TRUE, "updatedAt" = NOW()
FROM oldest_branches o
WHERE b."id" = o."id"
  AND NOT EXISTS (
    SELECT 1 FROM "Branch" active
    WHERE active."organizationId" = o."organizationId" AND active."isActive" = TRUE
  );

WITH primary_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  WHERE "isActive" = TRUE
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "Membership" m
SET "branchId" = p."id"
FROM primary_branches p
WHERE m."organizationId" = p."organizationId"
  AND m."role" <> 'OWNER'::"OrgRole"
  AND m."branchId" IS NULL;

WITH primary_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  WHERE "isActive" = TRUE
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "Lead" x SET "branchId" = p."id"
FROM primary_branches p
WHERE x."organizationId" = p."organizationId" AND x."branchId" IS NULL;

WITH primary_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  WHERE "isActive" = TRUE
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "Student" x SET "branchId" = p."id"
FROM primary_branches p
WHERE x."organizationId" = p."organizationId" AND x."branchId" IS NULL;

WITH primary_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  WHERE "isActive" = TRUE
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "StudyGroup" x SET "branchId" = p."id"
FROM primary_branches p
WHERE x."organizationId" = p."organizationId" AND x."branchId" IS NULL;

WITH primary_branches AS (
  SELECT DISTINCT ON ("organizationId") "organizationId", "id"
  FROM "Branch"
  WHERE "isActive" = TRUE
  ORDER BY "organizationId", "createdAt", "id"
)
UPDATE "TrialLesson" x SET "branchId" = p."id"
FROM primary_branches p
WHERE x."organizationId" = p."organizationId" AND x."branchId" IS NULL;

COMMIT;

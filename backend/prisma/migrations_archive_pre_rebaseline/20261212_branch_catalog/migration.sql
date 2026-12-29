-- Phase27: convert the old organization-wide catalog into branch-owned catalogs.
-- Run AFTER `npx prisma db push` has added nullable branchId columns.
-- Existing course/subject IDs are retained for their first branch; additional branches receive clones.
BEGIN;

CREATE TEMP TABLE _course_branch_usage ON COMMIT DROP AS
SELECT c.id AS old_course_id, c."organizationId", x."branchId"
FROM "Course" c
JOIN LATERAL (
  SELECT g."branchId" FROM "StudyGroup" g WHERE g."courseId" = c.id AND g."branchId" IS NOT NULL
  UNION SELECT l."branchId" FROM "Lead" l WHERE l."courseId" = c.id AND l."branchId" IS NOT NULL
  UNION SELECT t."branchId" FROM "TrialLesson" t WHERE t."courseId" = c.id AND t."branchId" IS NOT NULL
  UNION SELECT e."branchId" FROM "Exam" e WHERE e."courseId" = c.id AND e."branchId" IS NOT NULL
  UNION SELECT COALESCE(g."branchId", st."branchId") FROM "Enrollment" en
    JOIN "Student" st ON st.id = en."studentId"
    LEFT JOIN "StudyGroup" g ON g.id = en."groupId"
    WHERE en."courseId" = c.id AND COALESCE(g."branchId", st."branchId") IS NOT NULL
) x ON TRUE;

INSERT INTO _course_branch_usage
SELECT c.id, c."organizationId", b.id
FROM "Course" c
JOIN LATERAL (SELECT id FROM "Branch" WHERE "organizationId" = c."organizationId" AND "isActive" = TRUE ORDER BY "createdAt", id LIMIT 1) b ON TRUE
WHERE NOT EXISTS (SELECT 1 FROM _course_branch_usage u WHERE u.old_course_id = c.id);

CREATE TEMP TABLE _course_map ON COMMIT DROP AS
SELECT old_course_id, "organizationId", "branchId",
       ROW_NUMBER() OVER (PARTITION BY old_course_id ORDER BY "branchId") AS rn,
       CASE WHEN ROW_NUMBER() OVER (PARTITION BY old_course_id ORDER BY "branchId") = 1
            THEN old_course_id
            ELSE 'c' || SUBSTRING(MD5(old_course_id || ':' || "branchId" || ':' || clock_timestamp()::text), 1, 24) END AS new_course_id
FROM _course_branch_usage;

UPDATE "Course" c SET "branchId" = m."branchId"
FROM _course_map m WHERE m.old_course_id = c.id AND m.rn = 1;

INSERT INTO "Course" (id, "organizationId", "branchId", name, description, price, currency, "durationWeeks", "isActive", "createdAt", "updatedAt")
SELECT m.new_course_id, c."organizationId", m."branchId", c.name, c.description, c.price, c.currency, c."durationWeeks", c."isActive", c."createdAt", NOW()
FROM _course_map m JOIN "Course" c ON c.id = m.old_course_id WHERE m.rn > 1;

UPDATE "StudyGroup" g SET "courseId" = m.new_course_id
FROM _course_map m WHERE g."courseId" = m.old_course_id AND g."branchId" = m."branchId";
UPDATE "Lead" l SET "courseId" = m.new_course_id
FROM _course_map m WHERE l."courseId" = m.old_course_id AND l."branchId" = m."branchId";
UPDATE "TrialLesson" t SET "courseId" = m.new_course_id
FROM _course_map m WHERE t."courseId" = m.old_course_id AND t."branchId" = m."branchId";
UPDATE "Exam" e SET "courseId" = m.new_course_id
FROM _course_map m WHERE e."courseId" = m.old_course_id AND e."branchId" = m."branchId";
UPDATE "Enrollment" en SET "courseId" = m.new_course_id
FROM _course_map m, "Student" st
WHERE en."courseId" = m.old_course_id AND en."studentId" = st.id
  AND COALESCE((SELECT g."branchId" FROM "StudyGroup" g WHERE g.id = en."groupId"), st."branchId") = m."branchId";

CREATE TEMP TABLE _subject_branch_usage ON COMMIT DROP AS
SELECT DISTINCT cs."subjectId" AS old_subject_id, c."organizationId", cm."branchId"
FROM "CourseSubject" cs JOIN _course_map cm ON cm.old_course_id = cs."courseId"
JOIN "Course" c ON c.id = cs."courseId";
INSERT INTO _subject_branch_usage
SELECT s.id, s."organizationId", b.id
FROM "Subject" s
JOIN LATERAL (SELECT id FROM "Branch" WHERE "organizationId" = s."organizationId" AND "isActive" = TRUE ORDER BY "createdAt", id LIMIT 1) b ON TRUE
WHERE NOT EXISTS (SELECT 1 FROM _subject_branch_usage u WHERE u.old_subject_id = s.id);

CREATE TEMP TABLE _subject_map ON COMMIT DROP AS
SELECT old_subject_id, "organizationId", "branchId",
       ROW_NUMBER() OVER (PARTITION BY old_subject_id ORDER BY "branchId") AS rn,
       CASE WHEN ROW_NUMBER() OVER (PARTITION BY old_subject_id ORDER BY "branchId") = 1
            THEN old_subject_id
            ELSE 'c' || SUBSTRING(MD5(old_subject_id || ':' || "branchId" || ':' || clock_timestamp()::text), 1, 24) END AS new_subject_id
FROM _subject_branch_usage;
UPDATE "Subject" s SET "branchId" = m."branchId"
FROM _subject_map m WHERE m.old_subject_id = s.id AND m.rn = 1;
INSERT INTO "Subject" (id, "organizationId", "branchId", name, description, "isActive", "createdAt", "updatedAt")
SELECT m.new_subject_id, s."organizationId", m."branchId", s.name, s.description, s."isActive", s."createdAt", NOW()
FROM _subject_map m JOIN "Subject" s ON s.id = m.old_subject_id WHERE m.rn > 1;

CREATE TEMP TABLE _new_course_subjects ON COMMIT DROP AS
SELECT cm.new_course_id AS "courseId", sm.new_subject_id AS "subjectId", cs."createdAt"
FROM "CourseSubject" cs
JOIN _course_map cm ON cm.old_course_id = cs."courseId"
JOIN _subject_map sm ON sm.old_subject_id = cs."subjectId" AND sm."branchId" = cm."branchId";
DELETE FROM "CourseSubject";
INSERT INTO "CourseSubject" ("courseId", "subjectId", "createdAt")
SELECT "courseId", "subjectId", "createdAt" FROM _new_course_subjects;

COMMIT;

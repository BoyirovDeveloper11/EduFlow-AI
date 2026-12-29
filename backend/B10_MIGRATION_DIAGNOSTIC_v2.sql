-- READ-ONLY B10 migration diagnostic. This script does not change the database.

-- 1) Existing subscription-related enum types and labels.
SELECT t.typname AS enum_name, string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS values
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
  AND t.typname IN ('SubscriptionPlan', 'SubscriptionBillingCycle', 'SubscriptionStatus', 'SubscriptionOrderStatus', 'SubscriptionPaymentProvider', 'AiConversationChannel')
GROUP BY t.typname
ORDER BY t.typname;

-- 2) Relevant tables.
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('Subscription', 'SubscriptionOrder', 'SubscriptionQuotaGrant', 'Branch', 'Course', 'Subject', 'CourseSubject')
ORDER BY table_name;

-- 3) Relevant columns.
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('Subscription', 'SubscriptionOrder', 'Branch', 'Course', 'Subject')
ORDER BY table_name, ordinal_position;

-- 4) B10 quota ledger columns/table existence.
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Subscription' AND column_name='studentQuotaBalance') AS has_student_quota_balance,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Subscription' AND column_name='groupQuotaBalance') AS has_group_quota_balance,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Subscription' AND column_name='quotaAnchorAt') AS has_quota_anchor,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Subscription' AND column_name='quotaPeriodsGranted') AS has_quota_periods_granted,
  to_regclass('public."SubscriptionQuotaGrant"') IS NOT NULL AS has_quota_grant_table;

-- 5) Branch catalog prerequisites and null counts.
-- to_jsonb(row) avoids referencing a branchId column if that migration has not run yet.
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Course' AND column_name='branchId') AS course_has_branch_id,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='Subject' AND column_name='branchId') AS subject_has_branch_id,
  (SELECT count(*) FROM "Course" c WHERE to_jsonb(c) ? 'branchId' AND to_jsonb(c)->>'branchId' IS NULL) AS courses_without_branch,
  (SELECT count(*) FROM "Subject" s WHERE to_jsonb(s) ? 'branchId' AND to_jsonb(s)->>'branchId' IS NULL) AS subjects_without_branch;

-- 6) Existing relevant migration records.
SELECT migration_name, started_at, finished_at, rolled_back_at, logs
FROM public."_prisma_migrations"
ORDER BY started_at;

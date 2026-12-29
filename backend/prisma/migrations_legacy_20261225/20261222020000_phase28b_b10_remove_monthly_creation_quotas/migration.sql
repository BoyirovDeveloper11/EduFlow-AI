-- Phase28B B10 correction: monthly student/group creation quotas are not part of plan entitlements.
-- Remove only the quota ledger and counters introduced by the preceding B10 migration.
-- Student, group, staff, course, branch, subscription and payment records are not deleted.
DROP TABLE IF EXISTS "SubscriptionQuotaGrant";

ALTER TABLE "Subscription"
  DROP COLUMN IF EXISTS "studentQuotaBalance",
  DROP COLUMN IF EXISTS "groupQuotaBalance",
  DROP COLUMN IF EXISTS "quotaAnchorAt",
  DROP COLUMN IF EXISTS "quotaPeriodsGranted";

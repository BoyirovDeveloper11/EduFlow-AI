# Phase 18 — Smart Automation Center

## Added
- Organization-level automation settings, rule configuration and run history in Prisma.
- Dashboard page for automation rules, Telegram notification configuration, test delivery, manual execution and recent run history.
- Automatic assignment of unassigned NEW leads to eligible active team members using current lead workload as a balancing signal.
- Daily staff Telegram digests for stale leads, outstanding cumulative tuition and today's absent attendance records.
- Telegram `/chatid` and `/id` commands to help staff configure the private notification destination.
- Background worker started/stopped with the API server and checking enabled rules every 60 seconds.

## Safety and behavior
- Every automation rule is disabled by default.
- Only OWNER/ADMIN can open the organization-wide Automation Center and change rules or notification settings.
- Notifications are delivered only to the staff chat ID explicitly configured by the organization.
- Automated digests contain aggregate counts/amounts and do not include student names or phone numbers.
- The absence digest does not message students or parents.
- Payment debt totals follow the existing cumulative monthly tuition rules in the Finance module.
- Daily digests are deduplicated by organization, rule and local calendar date.

## Database changes
- Added `AutomationRuleKey` and `AutomationRunStatus` enums.
- Added `AutomationSettings`, `AutomationRule` and `AutomationRun` models.
- Added the corresponding relations on `Organization`.

## Validation note
- The archive includes the existing Phase 17 code and the Phase 18 additions.
- Dependency installation was not available in the build environment, so a full Prisma generation, backend typecheck and Vite production build could not be run here. Run the commands in `PHASE18_INSTALL.txt` on the Windows development machine.

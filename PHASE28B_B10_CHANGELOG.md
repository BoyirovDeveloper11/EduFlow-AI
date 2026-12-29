# Phase28B B10 — Monthly Rollover Quotas for All Paid Plans

## Business rules
- Re-enabled monthly student and group creation allowances for all paid tiers: Hobby, Starter, Professional and Business.
- Monthly and yearly subscriptions receive the same full monthly allowance. Annual subscriptions receive 12 monthly grants over their paid term; no 13th grant.
- Unused student/group credits roll over without monthly reset or expiry during the paid subscription.
- Grants are anchored to the exact subscription start date/time, with month-end clamping and no calendar drift.
- The global subscription lifecycle worker accrues elapsed monthly grants idempotently, including after a delayed process restart.
- Paid tiers do not have a separate concurrent active-student limit; new student records (including lead conversion) are restricted by the accumulated student-credit balance.
- Free retains a 50 active/paused non-archived student capacity and does not receive paid monthly quotas.
- Groups use both a monthly creation quota and the existing concurrent active-group capacity.
- Branch, staff and course capacities remain concurrent limits, not monthly consumable credits.

## Monthly quotas
| Plan | New students / month | New groups / month |
|---|---:|---:|
| Hobby | 100 | 10 |
| Starter | 500 | 50 |
| Professional | 2,000 | 250 |
| Business | 50,000 | 10,000 |
| Free | 0 | 0 |

## Pricing retained
- Hobby 79,200 UZS/month; 760,320 UZS/year.
- Starter 239,200 UZS/month; 2,296,320 UZS/year.
- Professional 399,200 UZS/month; 3,832,320 UZS/year.
- Business 1,192,000 UZS/month; 11,443,200 UZS/year.
- First successful monthly purchase discount remains 10%; annual discount remains 20%.

## Capacity retained
- Free: 1 branch, 50 students, 2 staff, 5 courses, 5 active groups.
- Hobby: 1 branch, no separate paid active-student cap, 2 staff, 5 courses, 10 active groups.
- Starter: 1 branch, no separate paid active-student cap, 5 staff, 20 courses, 50 active groups.
- Professional: 5 branches, no separate paid active-student cap, 20 staff, 100 courses, 250 active groups.
- Business: 50 branches, no separate paid active-student cap, 500 staff, 2,000 courses, 10,000 active groups.

## Code changes
- Restored the monthly quota service and quota grant ledger.
- Restored quota consumption on student creation, lead-to-student conversion and group creation.
- Added/retained owner Subscription page and public Landing page displays for monthly quotas, balances and next grant date.
- Updated plan capacity types so paid student counts are controlled by monthly cumulative credits, while Free remains capacity based.
- Added a safe follow-up migration `20261222030000_phase28b_b10_restore_monthly_quotas` to re-add quota columns/table after the historic add/remove migrations.
- Added coverage for all paid plans' 12 annual monthly grants and ensured the main payment test script includes both quota and capacity test suites.
- Prisma Student/StudyGroup/Organization/payment records are not deleted or reset.

## Tests
- Quota service suite: 9 tests.
- Capacity suite: 4 tests.
- Combined payment/lifecycle/quota/capacity suite: 52 tests expected.
- Platform Admin suite remains 4 tests.
- Full Windows test/typecheck/build still needs local confirmation.

# Phase 8 — Payments & Finance

- Added organization-scoped payment endpoints for summary, student/enrollment options, payment history, monthly debts and payment creation.
- Added server-side role checks for OWNER, ADMIN, MANAGER and ACCOUNTANT.
- Added student/enrollment-linked payment entry with cash, card, bank transfer, Payme, Click, Uzum and other methods.
- Added automatic PAID/PARTIALLY_PAID classification based on the active enrollment's monthly fee.
- Added daily, selected-month and lifetime income totals, monthly expected tuition and outstanding balances.
- Added a printable payment receipt view.
- The original Phase 8 payment module reused the existing Prisma Payment model and enums. The cumulative-debt update below adds one billing-start field to Enrollment.


## Finance hardening and usability update
- Added course monthly-price editing to the Groups form. A positive course price fills active enrollments for the same course that previously had a zero monthly fee; custom non-zero student fees remain unchanged.
- Added group-based filters to finance summaries, payment history, monthly debt views and the payment-form student list. Added quick debt-status filters.
- Payments require an active student and active enrollment with a configured positive monthly fee and a remaining cumulative balance. The API rejects zero-fee, already-settled and over-balance payments even if a request bypasses the UI, and serializes concurrent collections to avoid overpayment races.
- Large currency values wrap inside summary cards and amount cells; select controls share a consistent dashboard style.
- Existing payment records are retained. The cumulative-debt update requires an additive `Enrollment.billingStartedAt` schema update; it does not reset or recreate the database.

## Cumulative monthly debt rollover
- Monthly tuition now accrues from `Enrollment.billingStartedAt` through the selected month (not before the current month).
- Payments linked to an enrollment are summed cumulatively through the selected month, so unpaid previous-month balances remain in the total outstanding amount.
- The debt table now shows monthly fee, number of charged months, remaining previous-period debt, total received to date, receipts received in the selected month and total outstanding.
- New enrollments start billing when they are created. Existing zero-fee enrollments start billing when a positive course price is first assigned; existing priced enrollments are backfilled to their original enrollment start date.
- The `Enrollment.billingStartedAt` field is additive. Apply the updated Prisma schema once; no table or payment history is reset or deleted.
- Monthly charge periods are calculated from `billingStartedAt`; individual received payment rows remain in the existing Payment table. The monthly debt is reconstructed from the billing period and receipts rather than materialized as a separate invoice record.

## Phase 9 — Analytics & Reports (2026-12-05)
- Added authenticated `/api/reports/overview` endpoint backed by PostgreSQL records for active students, new students, active groups/enrollments, leads, received payments, cumulative outstanding tuition, and attendance status summaries.
- Added date-range, group, course, and teacher filters. Teacher accounts are scoped to their assigned groups; organization data is scoped by the authenticated organization.
- Replaced mock analytics and manager report screens with live report views, group-level summary tables, CSV export (Excel-compatible), and browser print / Save as PDF.
- Marketing spend and ROAS remain intentionally absent until a real ad-platform spend integration exists; the report does not invent those values.
- No Prisma schema or database migration changes were made in Phase 9.

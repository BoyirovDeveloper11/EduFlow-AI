# Phase23 — Teacher Salary & Payroll

## Added
- Six salary methods: fixed monthly, hourly, per lesson, per student, revenue percentage, and fixed base plus revenue percentage.
- Teacher salary profiles scoped to the organization.
- Monthly payroll calculation using attendance sessions, group schedule duration, overlapping active/completed enrollments, and received PAID/PARTIALLY_PAID payments linked to the teacher's groups.
- Payroll draft adjustments for bonuses, deductions, and notes.
- Draft → approved → paid workflow with audit log events. OWNER/ADMIN configure, calculate, and approve; ACCOUNTANT can review and record approved payments.
- Successful payroll payment creates one linked `SALARIES` expense, so Phase22 net-profit reporting includes paid teacher payroll.
- Payroll expenses are protected from generic expense edit/delete actions.
- Branch-aware payroll views and branch-scoped generation, with cross-scope duplicate prevention.

## Calculation rules
- One lesson is counted per group/date that has one or more attendance records.
- Hourly pay uses the scheduled duration for that weekday; a missing schedule slot generates a warning and contributes no hours.
- Per-student pay counts distinct group/student enrollment pairs with an ACTIVE or COMPLETED status and an enrollment date range overlapping the selected month.
- Revenue percentage is based on `PAID` or `PARTIALLY_PAID` payments actually received in the selected month and linked through `enrollmentId` to one of the teacher's groups. Pending, failed, and refunded payments are excluded.
- A recalculation updates DRAFT payroll only. APPROVED and PAID records are immutable snapshots.

## Preserved
- Existing AI Agent and OpenAI API integration were not changed and the Phase23 UI does not invoke the AI API.
- Existing groups, attendance, payments, expenses, branches, and all previously completed phases remain in the project.
- Existing `.env` files are not included; keep the local `.env` files unchanged.

# EduFlow AI — 30-phase roadmap

The project is maintained as one integrated application. Each phase extends the full project archive and preserves existing modules.

## Completed
1. Project architecture and base UI.
2. Authentication and organization setup.
3. Lead management.
4. Student management.
5. Course and enrollment foundation.
6. Study groups and student assignment.
7. Attendance.
8. Finance and cumulative debt.
9. Analytics and reports.
10. Multi-role permissions.
11. Separate staff and owner login portals.
12. Premium public landing page.
13. Theme, scroll animations and pricing presentation.
14. Subscription plans, discounts, order history, expiry lock and countdown.
15. Branch management, staff assignment and branch-level data access.
16. Telegram lead capture and Google Calendar integration.
17. AI Enrollment Agent, CRM lead qualification and calendar event editing.
18. Smart Automation Center: lead assignment, follow-up digests, debt reminders and attendance alerts.
19. Real AI provider API integration, usage tracking and budget visibility.
20. Smart Analytics, expanded reports and independent sidebar scrolling.
21. Skipped by product decision: separate student/parent portals were judged too burdensome for center onboarding.
22. Expense management, branch-aware expense history, recurring costs and net financial result.
23. Teacher payroll and payment calculations.
24. Exams, assessments and grading (legacy history; Exams API/UI is no longer active in the current product scope).

## In progress
28B. Click/Payme payment preparation — B4 automated tests, B5A local HTTP tests, and B5C local mock-provider flow passed in the user's Windows environment. B6 subscription lifecycle hardening is prepared and awaiting Windows verification. B5B official provider sandbox verification remains pending merchant sandbox credentials and a publicly reachable HTTPS callback domain.

## Next planned phases
25. Homework, learning materials and progress tracking (deferred/removed from the active product scope by product decision; historical schema/data retained).
26. Advanced notification engine for in-app, Telegram, SMS and email events.
27. Security hardening, data retention, automated backups and restore drills.
28. Monitoring, performance, reliability and deployment automation.
29. Production launch, onboarding and PWA/mobile experience.
30. Operational readiness and post-launch improvements.

Each planned phase remains subject to provider availability, legal/commercial onboarding and testing. External integrations must not be presented as live until official credentials and verified end-to-end flows are configured.

## Prepared for local validation
28B B11. Organization-scoped Billing Manager role: restricted billing-only access, OWNER-only assignment, staff-seat accounting, and separate Platform Admin authorization. Windows migration, backend checks, and browser role tests passed.

28B B12. Advanced RBAC and branch isolation: canonical role-permission matrix, server-side permission guards, membership-to-branch integrity, tenant-validated branch selection, and branch filters for nested education/AI data. Prepared for Windows validation; no schema migration required.


## Latest QA hardening (2026-12-27)
- B13 Audit Logs technical test baseline: 78/78 passed in the user's Windows environment; backend typecheck/build and frontend build completed successfully.
- QA hardening source update: shared access-token refresh (including cross-tab Web Locks), session-expiry handling, URL/history routing, OWNER-only Audit Logs navigation, inactive Homework/Exams API removal while retaining database history, live AI overview metrics, organization-timezone day boundary, AI budget reservation locking, Telegram per-bot distributed poll lease, and Vite route-level code splitting.
- Added `QA_FIXES_CHANGELOG.md` and `QA_FIXES_INSTALL.md`. The new QA hardening changes still need validation on the user's Windows environment.
- Email verification and password reset remain pending a real email provider configuration and end-to-end delivery verification.

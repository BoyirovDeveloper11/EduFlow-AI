# EduFlow AI — Phase28B B9 Install Guide

## Included changes

- Replaced every native dropdown in the global SaaS Platform Admin page with the shared themed `AppSelect` component. The filters now match the product's custom dropdown styles and dark theme.
- Added exact resource limits to each Starter, Professional and Business plan card: branches, active students, staff, courses and groups.
- Clarified that these are concurrent active-capacity limits, not consumable monthly credits. The same capacity applies throughout a monthly subscription, or each month of a yearly subscription for the full 12-month term. Unused capacity does not accumulate.
- Preserved the existing finite Business limits. Existing records are retained on downgrade/expiry; only new additions/reactivations are checked against the current effective plan.
- No Prisma schema, database, `.env`, payment callback, payment provider or subscription pricing calculation changes.

## Access model clarification

- Organization `OWNER` is the only organization role allowed to access the organization's own Subscription & Plans page. The backend route is protected by `requireRoles(OrgRole.OWNER)` as well as frontend navigation.
- Organization `ADMIN`, `MANAGER`, `TEACHER` and `ACCOUNTANT` do not see that page and cannot call its API successfully.
- Global SaaS Platform Admin is a separate cross-organization control panel and remains protected by `PLATFORM_ADMIN_USER_IDS`. An education-center OWNER must not automatically receive global access to every customer's organization, and must not be able to grant that global access to an employee.
- Delegation of organization-scoped billing management to a trusted employee is not added in B9. If needed later, it should be a separate `billing manager` permission restricted to that one organization, never the global Platform Admin role.

## Install

1. Stop frontend and backend dev servers with `Ctrl+C`.
2. Make a backup of the current project and PostgreSQL data.
3. Extract `EduFlow_AI_Phase28B_B9` and copy its contents over `D:\EduFlow_AI_Phase8_Finance`.
4. Preserve your existing `backend\.env`; do not replace it.
5. Do not run `prisma db push`, migrations or database reset for B9.

## Verify on Windows

Backend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:payments
npm run test:platform-admin
npm run typecheck
npm run build
```

Frontend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

Then sign in as the platform allowlisted user to inspect SaaS filters, and as an organization OWNER to inspect plan cards. Verify that ADMIN and other staff roles do not see the organization's Subscription & Plans page.

## Business plan limits retained

- 20 active branches
- 10,000 active and paused non-archived students
- 100 active staff memberships
- 500 active courses
- 1,500 active non-archived groups
- AI Agent included

Student counts include ACTIVE and PAUSED non-archived students; staff counts exclude the organization OWNER. These are high finite limits, not unlimited resources.

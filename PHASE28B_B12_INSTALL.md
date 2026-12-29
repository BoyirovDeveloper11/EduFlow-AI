# EduFlow AI — B12 Advanced RBAC & Branch Isolation Installation

## What changes
- Centralized organization-role permission matrix and server-side permission middleware.
- Stronger membership-to-branch and requested-branch validation.
- Branch filters for nested education and AI records where branch context applies.
- No Prisma schema change, migration, `db push`, or `db reset` is required.

## Before installation
1. Keep Docker/PostgreSQL running.
2. Stop backend and frontend dev servers with `Ctrl+C`.
3. Create a fresh PostgreSQL backup and copy of the project folder.
4. Extract this archive to a temporary folder.
5. Keep `backend/.env`, `node_modules`, and local database backups. Do not replace or delete them.

## Copy source files
The archive contains a folder named `EduFlow_AI_Phase28B_B12_Advanced_RBAC`.

```powershell
$Package = "D:\EduFlow_B12_Extracted\EduFlow_AI_Phase28B_B12_Advanced_RBAC"
$Project = "D:\EduFlow_AI_Phase8_Finance"

if (!(Test-Path "$Package\backend\src\lib\rbac.ts")) {
    throw "B12 permission matrix is missing. Stop."
}
if (!(Test-Path "$Project\backend\.env")) {
    throw "Existing backend .env is missing. Stop and restore it before copying."
}

robocopy "$Package" "$Project" /E /XD node_modules dist .git coverage .next .turbo /XF .env .env.local .env.production *.log /R:1 /W:1
if ($LASTEXITCODE -ge 8) {
    throw "Source copy failed. Check the robocopy output."
}
```

This keeps the existing `.env`, installed dependencies, and database files. The copy does not delete destination-only files.

## Backend checks

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:rbac
npm run test:saas
npm run typecheck
npm run build
```

`test:saas` includes:
- 52 payment/lifecycle tests
- 4 Platform Admin tests
- 3 Billing Manager tests
- 10 RBAC/branch-scope tests

Expected total: 69 passing tests.

## Frontend build

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

## Functional security checks
1. Sign in as OWNER. Confirm all organization modules remain accessible and a selected branch header only scopes data to a branch belonging to the same organization.
2. Sign in as ADMIN or MANAGER assigned to Branch A. Confirm branch lists, students, leads, groups, attendance, payments/expenses/reports, learning materials, exam rosters/results, calendar events, and AI demo conversation reads cannot return Branch B records.
3. Attempt to send Branch B's ID in `X-EduFlow-Branch-Id` or in branch-bearing create payloads while signed in as a Branch A user. The API must reject it.
4. Confirm a membership whose assigned branch is inactive or belongs to another organization cannot establish a branch-scoped session.
5. Confirm TEACHER remains limited to teaching modules and assigned groups; ACCOUNTANT remains limited to finance/reporting; BILLING_MANAGER remains billing-only.
6. Confirm `/api/platform-admin/*` continues to depend on the separate `PLATFORM_ADMIN_USER_IDS` allowlist. An organization role does not grant global Platform Admin access.
7. Confirm OWNER/Admin restrictions for staff, billing, integrations, and organization settings remain unchanged.

## Important
- Do not run `prisma migrate reset`, `prisma db push`, or restore an old dump.
- B12 has no database migration. Do not create one manually.
- Click/Payme and all real merchant sandbox work remain deferred.
- If any build, test, or functional security check fails, stop and share the full error/output (without `.env` contents or credentials).

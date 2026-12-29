# EduFlow AI — B11 Billing Manager Installation

## Before installation
1. Keep the existing PostgreSQL container and database running.
2. Stop backend and frontend dev servers with `Ctrl+C`.
3. Create a fresh PostgreSQL backup and a copy of the project folder.
4. Extract this archive to a temporary folder.
5. Do not replace or remove `backend/.env`.

## Copy the updated source
The archive contains a folder named `EduFlow_AI_Phase28B_B11_Billing_Manager`.

PowerShell example:

```powershell
$Package = "D:\EduFlow_B11_Extracted\EduFlow_AI_Phase28B_B11_Billing_Manager"
$Project = "D:\EduFlow_AI_Phase8_Finance"

if (!(Test-Path "$Package\backend\prisma\migrations\20261226010000_phase28b_b11_billing_manager_role\migration.sql")) {
    throw "B11 migration not found. Stop."
}
if (!(Test-Path "$Project\backend\.env")) {
    throw "Existing backend .env is missing. Stop and restore it before copying."
}

robocopy "$Package" "$Project" /E /XD node_modules dist .git coverage .next .turbo /XF .env .env.local .env.production *.log /R:1 /W:1
if ($LASTEXITCODE -ge 8) {
    throw "Source copy failed. Check the robocopy output."
}
```

This preserves the existing `.env`, installed dependencies, generated `dist`, and database files. The archive does not contain credentials or `node_modules`. The copy command does not delete destination-only files; it only copies the packaged B11 project files.

## Apply the new Prisma migration
Run from the backend folder:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npx prisma migrate status
npm run db:deploy
npm run db:generate
npx prisma migrate status
```

Expected: the migration `20261226010000_phase28b_b11_billing_manager_role` is applied and the database is up to date.

Do not run `prisma migrate reset`, `prisma db push`, or delete Docker volumes. If `migrate deploy` fails, stop and share the full error output before running later commands.

## Backend checks

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:saas
npm run typecheck
npm run build
```

The combined `test:saas` script runs the 52 payment/lifecycle tests, 4 Platform Admin tests, and 3 Billing Manager authorization tests (59 total).

## Frontend build

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

## Functional test checklist
1. Sign in as OWNER.
2. Open **Sozlamalar → Xodimlar va ruxsatlar**.
3. Add a team member and choose **Billing Manager**. No branch assignment is required for this role.
4. Share the temporary login credentials using a secure private channel.
5. Sign out and sign in with that account through the **Xodimlar** login portal.
6. Confirm the only organization navigation item is **Obuna va tariflar**.
7. Confirm Billing Manager can load billing overview/order history and use the allowed subscription purchase flow.
8. Attempt direct API access to `/api/students`, `/api/team/manage`, `/api/payments`, and `/api/platform-admin/access`; each must return HTTP 403 with `BILLING_MANAGER_SCOPE_FORBIDDEN`.
9. Confirm OWNER retains all existing access and SaaS Platform Admin continues to depend only on the server-side `PLATFORM_ADMIN_USER_IDS` allowlist. A Billing Manager membership does not expose the SaaS Admin menu, even if a user ID is separately present in that allowlist.

## Role policy
- OWNER: full organization owner access; only OWNER can assign or manage Billing Manager.
- ADMIN: cannot assign or manage Billing Manager.
- BILLING_MANAGER: organization Billing only; no student, staff, branch, student-payment, payroll, expense, reporting, settings, integrations, or SaaS Admin access. Provider callback endpoints remain public and use their separate Click/Payme signature or Basic Auth checks.
- PLATFORM_ADMIN: a separate server-side global allowlist authorization, not an organization membership role.

# EduFlow AI — B13 QA hardening installation

This package is based on the B13 Audit Logs source and includes the B13 typecheck/RBAC hotfix plus the QA fixes listed in `QA_FIXES_CHANGELOG.md`.

## Important safety notes

1. Stop the frontend and backend dev servers before copying files.
2. Make a fresh PostgreSQL backup before replacing the working source. Do not delete the current database or Docker volume.
3. Keep your existing `backend/.env` file. This package intentionally contains only `.env.example`; never replace your real `.env` with the example.
4. Do not run `prisma migrate reset`, `prisma db push`, `prisma migrate deploy`, or any seed/cleanup command for this package. No Prisma schema or migration is changed here.
5. Remove/rename the old source folder only after verifying the copied project and backup.

## Recommended safe backup (PowerShell)

```powershell
$Project = "D:\EduFlow_AI_Phase8_Finance"
$BackupDir = "D:\EduFlow_Backups\QA_Hardening_2026-12-27"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Preserve backend environment configuration separately.
Copy-Item "$Project\backend\.env" "$BackupDir\backend.env" -Force

# Database backup from the running PostgreSQL container.
docker exec eduflow-postgres pg_dump -U eduflow -d eduflow -Fc -f /tmp/eduflow_pre_qa_hardening.dump
docker cp eduflow-postgres:/tmp/eduflow_pre_qa_hardening.dump "$BackupDir\eduflow_pre_qa_hardening.dump"
Get-FileHash "$BackupDir\eduflow_pre_qa_hardening.dump" -Algorithm SHA256
```

If Docker or PostgreSQL is not running, do not continue with a destructive replacement. Start Docker Desktop and confirm the database container is healthy first.

## Install (safe folder replacement)

The ZIP contains one project folder: `EduFlow_AI_QA_Hardening_2026-12-27`. The commands below assume the ZIP is in your Windows Downloads folder.

1. Stop both Vite and backend terminals. Ensure the database backup step above completed.
2. Extract the archive to `D:\`:

```powershell
$Zip = "$env:USERPROFILE\Downloads\EduFlow_AI_QA_Hardening_2026-12-27.zip"
Expand-Archive -LiteralPath $Zip -DestinationPath "D:\" -Force
$NewSource = "D:\EduFlow_AI_QA_Hardening_2026-12-27"
$Project = "D:\EduFlow_AI_Phase8_Finance"
$BackupProject = "D:\EduFlow_Backups\EduFlow_AI_Phase8_Finance_before_QA_2026-12-27"
```

3. Make a full copy of the current project and copy your real `.env` into the extracted source:

```powershell
Copy-Item $Project $BackupProject -Recurse -Force
Copy-Item "$Project\backend\.env" "$NewSource\backend\.env" -Force
```

4. Confirm the extracted project has the complete source before switching folders:

```powershell
Test-Path "$NewSource\src\App.tsx"
Test-Path "$NewSource\backend\src\server.ts"
Test-Path "$NewSource\backend\.env"
```

All three commands should return `True`. Then switch the folder names:

```powershell
Rename-Item $Project "EduFlow_AI_Phase8_Finance_previous"
Rename-Item $NewSource "EduFlow_AI_Phase8_Finance"
```

The old source remains at `D:\EduFlow_AI_Phase8_Finance_previous` and a full copy is also in the backup directory. The PostgreSQL Docker volume is unchanged.

5. Install dependencies from the supplied lockfiles:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm ci

cd D:\EduFlow_AI_Phase8_Finance\backend
npm ci
```

6. Regenerate Prisma Client. This does not change database schema or rows:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run db:generate
```

7. Run the backend checks and frontend build shown below. Do not run database migrations or reset commands for this package.

## Manual QA checklist

### Session and routing
- Log in as OWNER; refresh the page and confirm the current route remains open.
- Keep the app open in two tabs. Wait until the access token expires (15 minutes) and perform a protected action in both tabs close together. Both should remain authenticated without invalidating each other's refresh token.
- Log out; confirm cookies are cleared and the landing page opens.
- Copy a protected URL, log out, then open that URL in a new tab. It must redirect to sign-in rather than expose dashboard data.
- Navigate between at least three app sections; use Back and Forward, then refresh a deep URL.
- Repeat protected-route tests with ADMIN, MANAGER, TEACHER, ACCOUNTANT, and BILLING_MANAGER.

### Product scope and roles
- Confirm Homework/Learning and Exams are absent from the navigation and no longer served by `/api/learning` or `/api/exams`.
- Confirm Audit Logs appears only in the OWNER navigation and non-OWNER direct navigation redirects.
- Confirm normal billing and finance permissions remain unchanged.

### Dashboard and AI budget
- Confirm Dashboard AI statistics load and respond to actual AI conversations/messages.
- Check the count changes at the organization's local day boundary (for example Asia/Tashkent).
- With a low test budget in a safe test environment, run concurrent AI test requests and confirm the configured organization/platform caps are not exceeded.
- Do not test budget caps against a production OpenAI key without an approved spend limit.

### Telegram
- If two backend instances are intentionally run against the same database, confirm only one instance polls a given Telegram bot at a time.
- Confirm updates are processed once and the stored offset advances.

### Build and UI
- Confirm each page loads its lazy chunk once and browser navigation does not return to Google or an unrelated external page.
- Review browser Console and Network for 401 loops, missing chunks, and API errors.

## Verification status in the package-preparation environment

- TypeScript/TSX parser scan: 119 files checked, zero syntax parse errors.
- Focused AI-budget and timezone unit tests: 8/8 passed when the TypeScript sources/tests were transpiled and run with Node.
- Full npm dependency installation timed out in this environment; therefore the full backend typecheck/build, frontend build, and aggregate SaaS test suite have not been rerun against this QA package. Re-run the PowerShell commands above on the Windows project before considering this package verified.

## Known remaining dependency

Email verification/password reset still needs a transactional email provider and its secrets. Do not claim those flows are active until a real provider is configured and a delivery test succeeds.

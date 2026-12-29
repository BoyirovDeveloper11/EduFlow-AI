# EduFlow AI — Phase27 install

## Included
- Branch-owned course and subject catalogs (API-enforced, not UI-only).
- Branch-aware course validation for groups, student enrollment, leads, and reports.
- Branch revenue/expense/net-profit comparison inside the existing **Xarajatlar va foyda** page.
- Payroll is shown as a subset of expenses and is not double-counted.
- Unassigned expenses are shown separately for owners; unpaid debt is not included in revenue.
- Removes Exams and Homework/Learning Materials navigation entries while preserving historical database tables and records.

## Safe installation
1. Stop frontend/backend processes.
2. Make a PostgreSQL backup before installing.
3. Copy the project files over the existing project. Keep `backend/.env` unchanged.
4. In `backend`, run:

```powershell
npx prisma db push
npx prisma generate
```

5. Run the data migration **once** after `db push`. Copy the SQL file into the PostgreSQL container:

```powershell
docker cp "D:\EduFlow_AI_Phase8_Finance\backend\prisma\migrations\20261212_branch_catalog\migration.sql" eduflow-postgres:/tmp/phase27_branch_catalog.sql
docker exec -it eduflow-postgres psql -U eduflow -d eduflow -v ON_ERROR_STOP=1 -f /tmp/phase27_branch_catalog.sql
```

The SQL keeps the existing course/subject IDs for their first branch and creates branch-specific copies for other branches. It remaps groups, leads, trial lessons, exams, enrollments, and course-subject links. It does not delete course, subject, or historical finance records.

6. Verify:

```powershell
npm run typecheck
npm run dev
```

In a second terminal:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
npm run dev
```

## Notes
- Do not update Prisma major versions during this phase.
- Do not replace `.env` or reset the database.
- OWNER sees the all-branch comparison in the finance page. Other roles see only their authorized branch.
- If `db push` reports a destructive change, stop and share the exact warning before confirming it.

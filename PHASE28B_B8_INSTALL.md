# EduFlow AI — Phase28B B8: SaaS Admin & Finance Dashboard

## 1. Backup and install

1. Stop the backend and frontend development servers with `Ctrl + C`.
2. Make a backup of the project folder and PostgreSQL database.
3. Extract `EduFlow_AI_Phase28B_B8_SaaS_Admin_Dashboard.zip`.
4. Copy the contents of `EduFlow_AI_Phase28B_B8` into `D:\EduFlow_AI_Phase8_Finance`, allowing the listed source files to be replaced.
5. **Keep your existing `backend\.env` file. Do not replace it.**

No Prisma schema change, migration, `db push`, `db reset`, or new npm dependency is required.

## 2. Enable the platform admin account (optional)

The dashboard is hidden until an exact backend User ID is explicitly allowlisted. The list is empty by default, so access stays disabled until you configure it.

1. Make sure Docker and the `eduflow-postgres` container are running.
2. In PowerShell, run:

```powershell
docker exec eduflow-postgres psql -U eduflow -d eduflow -c 'SELECT id, email FROM "User" ORDER BY "createdAt" DESC;'
```

3. Find the account that should be the trusted EduFlow platform operator and copy its `id` value. Do not use a customer’s account.
4. Open `D:\EduFlow_AI_Phase8_Finance\backend\.env` and add this line without removing or replacing existing variables:

```env
PLATFORM_ADMIN_USER_IDS=PASTE_TRUSTED_USER_ID_HERE
```

For multiple trusted platform operators, use comma-separated IDs. Do not add an email address here; this setting expects immutable database User IDs.

The platform admin panel can view cross-organization subscription and payment information. Only explicitly authorized platform operators should be allowlisted. Keep `.env` private and never commit it to Git.

## 3. Run checks

Backend terminal:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:platform-admin
npm run test:saas
npm run typecheck
npm run build
```

Frontend terminal:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

`test:saas` runs the existing payment/lifecycle suites and the platform-admin access tests. Expected: 39 payment/lifecycle tests plus 4 platform-admin tests.

## 4. Open the dashboard

1. Start the backend and frontend using the project's normal `npm run dev` commands.
2. Refresh the browser or sign out and sign in again after changing `PLATFORM_ADMIN_USER_IDS`.
3. Sign in with the allowlisted account. The sidebar should show **SaaS boshqaruvi**.

If the menu is not visible, check that the ID belongs to the account currently signed in, that the `.env` line has no extra spaces/newlines, and that the backend was restarted.

## Scope and safety

- The dashboard is read-only: it does not modify customer organizations, subscriptions, orders, or payment records.
- Organization, subscription, and order data are returned only after backend authentication and User-ID allowlist authorization. Hiding the menu in React is not the security boundary; every data endpoint has its own server-side admin guard.
- Revenue figures are gross paid subscription-order totals for Click and Payme. They do not include provider fees, bank settlement adjustments, or refunds because those records are not currently modeled. Demo payments are shown separately and excluded from real-provider receipts.
- The admin account allowlist is server-only. An empty list disables the panel.
- No changes are made to `.env`, existing PostgreSQL data, Telegram integration, or Click/Payme callback behavior by the ZIP itself.

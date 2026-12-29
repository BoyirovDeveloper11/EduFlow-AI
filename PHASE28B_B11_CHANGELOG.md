# EduFlow AI — Phase28B B11: Billing Manager

## Scope
- Adds the organization membership role `BILLING_MANAGER`.
- The role is visible in Team Management and can be assigned, changed, deactivated, or have its password reset only by the organization OWNER.
- Billing Manager signs in through the existing staff login portal.
- Billing Manager's default landing page and only organization route are **Obuna va tariflar** (`/subscription`).
- Billing Manager can read the organization's subscription overview and order history, create subscription orders, complete enabled DEMO orders, and cancel pending orders through the existing subscription endpoints.
- Billing Manager membership is organization-wide and does not require a branch assignment.

## Server-side authorization
- The auth middleware allows a Billing Manager only on the `/api/subscription` and `/api/auth` router namespaces (`/api/auth` is needed for `/me` session restoration).
- All other authenticated organization API namespaces are denied by the middleware, regardless of frontend route or direct HTTP requests.
- The subscription router explicitly allows only OWNER and BILLING_MANAGER.
- Platform Admin remains separate and is not granted by this membership role. The Billing Manager route gate blocks `/api/platform-admin`; the SaaS Admin menu is also hidden for this membership even if its user ID is separately allowlisted.
- Admins cannot assign, edit, deactivate, or reset the password of a Billing Manager. Only OWNER can manage this role.
- Billing Manager counts as one staff seat for subscription capacity enforcement.

## Database
- Adds `BILLING_MANAGER` to Prisma `OrgRole`.
- Adds migration `20261226010000_phase28b_b11_billing_manager_role`.
- No existing records are rewritten or deleted. Existing memberships retain their current role.

## Validation status
- Added focused tests for API namespace enforcement and OWNER-only role assignment (3 tests).
- Full dependency-based TypeScript checks, tests, Prisma generation, and Vite build must be run on the target Windows project after installation. They were not run in this packaging environment because the npm dependency install did not complete.

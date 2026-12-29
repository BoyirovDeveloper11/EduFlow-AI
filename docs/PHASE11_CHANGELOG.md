# Phase 11 — Separate Authentication Portals

## Public-facing flows
- Employee sign-in: `staff-login` route.
- Center owner sign-in: `owner-login` route.
- New center onboarding: `owner-register` route.
- Landing page navigation clearly separates these destinations.

## API
- `POST /api/auth/staff/login`: accepts active `ADMIN`, `MANAGER`, `TEACHER`, or `ACCOUNTANT` memberships only.
- `POST /api/auth/owner/login`: accepts active `OWNER` memberships only.
- `POST /api/auth/owner/register`: creates an organization, its first OWNER user/membership, and the default `Asosiy filial` atomically.
- Legacy `/api/auth/login` and `/api/auth/register` aliases are retained (staff login and owner registration respectively).

## Compatibility and safety
- No Prisma schema changes or database migration required.
- Existing data is unchanged.
- All authentication endpoints continue using the shared rate limiter and existing cookie/refresh-token session mechanism.
- Public owner registration still needs email verification, stronger abuse controls, and terms/privacy consent before production launch.

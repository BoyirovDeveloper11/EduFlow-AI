# EduFlow API

Node.js + TypeScript + Express 5 + Prisma + PostgreSQL API foundation.

## Requirements

- Node.js 20.19+ or 22.12+
- PostgreSQL 16 (or Docker for local PostgreSQL)

## Local setup

```bash
cp .env.example .env
npm install
npm run db:push
npm run db:generate
npm run dev
```

In another terminal, from the project root, start the database with `docker compose up -d postgres`.

## Endpoints

- `GET /health`
- `POST /api/auth/register` — `{ "fullName": "...", "organizationName": "...", "email": "...", "password": "..." }`
- `POST /api/auth/login` — `{ "email": "...", "password": "..." }`
- `POST /api/auth/refresh` — rotates the HTTP-only refresh cookie
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/leads?page=1&limit=20&q=...&status=NEW`
- `POST /api/leads`
- `PATCH /api/leads/:id` — update lead name, phone, course, status or notes
- `DELETE /api/leads/:id` — permanently delete a lead and its activity timeline
- `GET /api/leads/:id/activities`
- `POST /api/leads/:id/activities` — `{ "title": "...", "description": "..." }`

Lead enum values:

- Status: `NEW`, `CONTACTED`, `TRIAL_SCHEDULED`, `TRIAL_ATTENDED`, `WON`, `ENROLLED`, `LOST`
- Source: `META_ADS`, `INSTAGRAM_ORGANIC`, `TELEGRAM_ADS`, `TELEGRAM_ORGANIC`, `GOOGLE_SEARCH`, `WEBSITE`, `REFERRAL`, `WALK_IN`, `MANUAL`, `OTHER`

## Session security

- Passwords are hashed with bcrypt (cost factor 12).
- Access JWT is stored in an HTTP-only cookie (15 minutes).
- Refresh tokens are random opaque values; only SHA-256 hashes are stored in the database and tokens rotate on refresh.
- Refresh tokens are revoked on logout.
- Auth endpoints have a rate limiter.
- CORS and mutation origin checks use `WEB_ORIGIN`.
- Protected endpoints resolve active organization membership from the database.

This is a foundation, not a production launch. Email verification, password recovery, MFA, full role/branch-level permission enforcement, CSRF/deployment review, external token encryption/key management, webhook signatures, background jobs, automated tests, monitoring and backups must be added before real customer data is used.

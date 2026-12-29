# EduFlow AI — Product & Technical Specification

**Document status:** foundational specification, version 0.1  
**Product:** multi-tenant SaaS CRM and education-center management platform  
**Primary market:** education centers, language schools, IT academies and course providers in Uzbekistan  
**Primary language:** Uzbek (Latin); architecture should allow later localization.

## 1. Product vision

EduFlow AI connects the entire journey from the first advertising touchpoint to a student's enrollment, attendance and payments. It combines:

1. Education CRM and lead pipeline.
2. Marketing attribution and campaign analytics.
3. Unified conversations and AI enrollment assistance.
4. Trial lessons, courses, groups and attendance.
5. Payments, debt tracking and management reports.
6. Workflow automation and organization-level administration.

The product must not present demo metrics, fictitious customer logos, testimonials or performance claims as real proof. Demo data must be visibly labelled until replaced by verified customer data.

## 2. Product principles

- **Real data first:** dashboard metrics must be computed from persisted records, not hard-coded mock values.
- **Tenant isolation:** every customer organization can access only its own records. Tenant scoping is enforced in backend queries, not just hidden in the UI.
- **Role-based permissions:** owner, admin, manager, teacher, accountant and Billing Manager have distinct permissions. Billing Manager is limited server-side to its own organization's subscription and billing endpoints; SaaS Platform Admin remains a separate server allowlist.
- **Auditability:** changes to lead status, assignments, payments, integrations and user access must be traceable.
- **Human handoff:** AI must be able to hand a conversation to a human and must not fabricate course prices, schedules or payment confirmations.
- **Idempotent integrations:** duplicate webhooks or events must not create duplicate leads, payments or conversion events.
- **Privacy by design:** collect only information required for the education business; protect credentials and integration tokens; provide deletion/export workflows.

## 3. Roles and permissions

| Capability | Owner | Admin | Manager | Teacher | Accountant | Billing Manager |
|---|---:|---:|---:|---:|---:|
| Organization billing/settings | Full | Limited | No | No | Read billing reports | Billing only |
| Invite/deactivate members | Full | Yes | No | No | No | No |
| View all branches | Full | Configurable | Assigned branches | Assigned classes | Assigned branches | No |
| Manage leads | Full | Yes | Assigned/team leads | No | Read only if permitted | No |
| Assign leads | Full | Yes | Team scope | No | No | No |
| Manage courses/groups | Full | Yes | Read/limited | Assigned classes | Read | No |
| Record attendance | Full | Yes | Yes | Assigned classes | No | No |
| Record/view payments | Full | Yes | Limited | No | Full finance scope | No (subscription orders only) |
| View marketing analytics | Full | Yes | Limited | No | Finance-related reports | No |
| Manage integrations/AI | Full | Yes | Limited | No | No | No |

Implementation note: the first backend release has the role enum and a basic role guard. Fine-grained branch-level authorization and permission overrides are a later security milestone and must be completed before a public multi-customer launch.

## 4. Main navigation / modules

### 4.1 Public website
- Home / product positioning.
- Features and use cases for education centers.
- Product walkthrough/demo.
- Pricing and plan comparison.
- FAQ, contact and legal pages.
- Login, registration and password recovery.

### 4.2 CRM and sales
- Leads list with search, filters, source, campaign, course, branch, owner and status.
- Lead detail with contact information, attribution, activity timeline, notes and tasks.
- Pipeline stages: New → Contacted → Trial scheduled → Trial attended → Won / Lost.
- Assignment and reassignment, duplicate detection, import/export and bulk actions.
- Conversion of a won lead into a student, preserving the original lead attribution.

### 4.3 Education operations
- Students and parent/guardian contacts.
- Courses, price, duration and active status.
- Branches and classrooms (classroom model to be added when scheduling is built).
- Study groups, teacher assignment, timetable and capacity.
- Trial lessons and attendance.
- Enrollments, monthly fees, payment history and outstanding balances.

### 4.4 Marketing attribution
- Capture UTM source, medium, campaign, content and term.
- Store Meta campaign, ad set and ad identifiers where supplied by a valid integration.
- Track spend, impressions and clicks from connected ad accounts.
- Attribute lead → trial → enrollment → paid transaction.
- Calculate CPL, cost per trial, cost per enrollment, CAC, revenue and ROAS using clearly documented formulas.
- Send eligible downstream events to Meta Conversions API only after consent/permission and deduplication rules are implemented.

### 4.5 Unified inbox and AI Enrollment Agent
- Connect Instagram professional accounts and Telegram bots through supported official APIs.
- Store conversations, messages, channel identity, contact mapping and delivery status.
- AI knowledge base with course details, policies, prices, branch addresses and schedules.
- Allowed-topic rules, Uzbek tone, escalation conditions and human takeover.
- Never invent prices, discounts, seats, teacher availability or payment status. When data is missing, ask a staff member or route to a human.
- Maintain a message/audit history and clear AI-generated labels.

### 4.6 Automation builder
- Trigger: new lead, new message, status changed, trial approaching, payment overdue, enrollment created.
- Conditions: source, course, branch, status, tags, time window and assigned manager.
- Actions: assign manager, create task, send approved message, notify Telegram group, update status, call external webhook.
- Include retries, idempotency, execution logs, pause/disable and failure notifications.

### 4.7 Analytics and reports
- Overview by date range and branch.
- Funnel counts and conversion rates by stage.
- Campaign/ad performance and source attribution.
- Manager response time, contact rate, trial attendance and enrollment conversion.
- Finance: payments received, outstanding debt, refunds and revenue by course/branch.
- Export CSV/XLSX/PDF after authorization and with tenant filters.

## 5. Current starter-code assessment

The supplied Figma export contains a React 19 + TypeScript + Vite + Tailwind 4 frontend. Existing screens include landing, login/register, dashboard, leads, AI Agent, analytics, CRM funnel, reports and settings.

Current implementation is a frontend prototype:
- `src/App.tsx` uses local React state to switch pages and store leads.
- `src/data/mockData.ts` contains sample leads, campaign values and manager statistics.
- Login/register now call the new `/api/auth` endpoints and use HTTP-only session cookies when the backend is running.
- The leads list and dashboard still use local mock data; the new leads API exists but has not yet been connected to those screens.
- AI chat, Telegram, Meta, CRM integrations and reports are still demo interfaces, not connected services.
- Demo testimonials, customer counts and unverified performance claims were removed from the landing page; demo dashboard figures and draft pricing are labelled as samples.

The frontend visual direction is retained. Backend integration will replace mock data incrementally rather than rebuilding the UI from scratch.

## 6. Selected initial architecture

### Frontend
- React 19, TypeScript, Vite and Tailwind CSS 4 (existing project).
- Add React Router for URL-based navigation when auth integration begins.
- Typed API client with `credentials: 'include'` for secure HTTP-only cookies.
- Server state should be managed through a query/cache layer; avoid duplicating backend data in ad-hoc component state.

### Backend
- Node.js + TypeScript + Express 5.
- Prisma ORM and PostgreSQL 16.
- Zod request validation.
- bcrypt password hashing, short-lived signed access cookies and rotating opaque refresh tokens.
- Helmet, strict CORS allow-list, login/register rate limiting and tenant-scoped data access.
- Background jobs (Redis + BullMQ) will be introduced for webhooks, messaging, scheduled reports and conversion events.

### Data and tenancy
- One `Organization` is one customer workspace.
- Users join organizations through `Membership` with an `OrgRole`. `BILLING_MANAGER` is organization-wide (no branch assignment), counts toward the staff seat limit, and is authorized only for `/api/auth` session endpoints and `/api/subscription`; the API authorization middleware denies all other organization namespaces. Only `OWNER` can assign or manage this role. It is distinct from the global `PLATFORM_ADMIN` allowlist.
- Business entities include `organizationId`; every query must scope by the authenticated organization.
- `Branch` allows branch-based separation. Branch-level row permissions are a required follow-up before launch.
- Integration access tokens are stored only encrypted at rest. The initial schema reserves encrypted token fields; encryption/key management is not implemented in this scaffold.

## 7. Initial database entities

The Prisma schema includes:
- Organization, User, Membership, RefreshToken.
- Branch, Course, Lead, LeadActivity.
- Student, TrialLesson, StudyGroup, Attendance, Enrollment, Payment.
- Campaign, IntegrationConnection, WebhookEvent, AuditLog.

Important relationships:
- An organization has multiple branches, courses, users and CRM records.
- A lead can be assigned to a user, linked to a course/branch/campaign, and have an activity timeline.
- A won lead can be converted into a student while preserving source attribution.
- Students join courses/groups through enrollments; payments are linked to students and optionally enrollments.
- A trial lesson can be associated with a lead before conversion or a student afterwards.

## 8. Initial API contract

Base URL in development: `http://localhost:4000`

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/health` | Health check | No |
| POST | `/api/auth/register` | Create organization + owner account | No |
| POST | `/api/auth/login` | Sign in | No |
| POST | `/api/auth/refresh` | Rotate refresh token | Refresh cookie |
| POST | `/api/auth/logout` | Revoke refresh token and clear cookies | Optional session |
| GET | `/api/auth/me` | Current user, membership and organization | Yes |
| GET | `/api/team/members` | Active assignable members in the current organization | Yes |
| GET | `/api/leads` | Search/filter/paginate organization leads | Yes |
| POST | `/api/leads` | Create a lead and its initial activity | Yes |
| PATCH | `/api/leads/:id` | Update lead and record status changes | Yes |
| GET | `/api/leads/:id/activities` | Read lead timeline | Yes |
| POST | `/api/leads/:id/activities` | Add a note to the timeline | Yes |

API responses use `{ data: ... }` on success and `{ error: { code, message, details? } }` on failure. Pagination metadata is returned in `meta`.

## 9. Security requirements before public launch

- Confirm email ownership and implement password reset with a trusted email provider.
- Add MFA for organization owners/admins.
- Complete RBAC for every route and branch-level access.
- Review all tenant-owned lookups and write operations for cross-tenant IDOR risks.
- Encrypt third-party tokens using managed key storage; never return tokens to the frontend.
- Verify Meta/Telegram webhook signatures and make webhook processing idempotent.
- Add audit events for sensitive operations.
- Add CSRF protection appropriate to the final deployment domains and cookie configuration.
- Add backups, restore tests, monitoring, structured logs and alerting.
- Add privacy notices, retention/deletion policies and consent handling for marketing events.
- Do not store bank card PAN/CVV. Use payment-provider references only.

## 10. Delivery roadmap

### Phase 1 — foundation (current)
- Backend package and environment configuration.
- PostgreSQL/Prisma schema.
- Organization registration and owner account.
- Login, logout, refresh-token rotation and current-session endpoint.
- Connect the existing login/register form and session restoration to the API.
- Tenant-scoped leads CRUD basics and activity timeline.
- Health check and local development instructions.

### Phase 2 — connect existing frontend
- Replace demo login/register behavior with API calls.
- Add auth session restoration and protected routes.
- Replace `INITIAL_LEADS` with API-backed data.
- Connect lead create/update/note operations.
- Add loading, empty, validation and server-error states.

### Phase 3 — education operations
- Students, courses, groups, trial lessons, attendance, enrollments and payments APIs/UI.

### Phase 4 — integrations
- Meta Lead Ads webhook, campaign insights, Instagram messaging, Telegram bot and verified webhook processing.

### Phase 5 — AI and automation
- Knowledge base ingestion, human handoff, safe response generation, workflow builder and async jobs.

### Phase 6 — SaaS readiness
- Plans, billing provider, quotas, tenant/branch permissions, audit/monitoring, backups and security review.

## 11. Definition of done for Phase 1

- Database schema validates and Prisma client generates.
- A user can register a new organization and owner account.
- Passwords are stored as hashes, never as plaintext.
- Login returns HTTP-only access and refresh cookies.
- Refresh rotates the token; logout revokes it.
- `/api/auth/me` returns only the current user's membership/organization.
- A tenant cannot list, read or change another tenant's leads.
- Lead create/update/note endpoints persist data in PostgreSQL.
- API builds and passes type checking.
- Existing frontend login/register connects to the API and no longer grants dashboard access without a valid session.

## 12. Known limitations of this scaffold

This is a development foundation, not a production-ready release. The source code was syntax-transpiled in the preparation environment, but dependency installation and Prisma validation could not be run there because package-registry DNS was unavailable. Re-run install, Prisma validation/generation, type checking and build in the developer environment. Email verification, password recovery, OAuth, fine-grained permissions, encryption/key management for external tokens, webhook signature verification, background jobs, tests, monitoring and deployment hardening are still to be implemented. Do not connect real customer data until those requirements and a security review are complete.

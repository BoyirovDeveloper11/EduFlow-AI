# Phase 10 — Multi-Role System & Permissions

## Added
- Real team management API under `/api/team/manage` for organization OWNER/ADMIN.
- Create employee accounts with unique email, bcrypt-hashed initial password and a Membership role.
- Change non-owner member roles and activate/deactivate organization memberships.
- Audit logs for team member creation and updates.
- Team management UI in Settings → Jamoa va ruxsatlar.
- Role-specific application navigation and default landing pages.
- Teacher access to only assigned groups (`StudyGroup.teacherId`) in the groups API.
- Teacher group page skips manager-only group-form options.

## Permission policy
- OWNER: all application modules and full team administration.
- ADMIN: all application modules; may manage MANAGER, TEACHER and ACCOUNTANT, but not OWNER or another ADMIN.
- MANAGER: operational CRM, students, groups, attendance, finance and reports; no team administration.
- TEACHER: assigned groups and attendance only. Reports API is not available to teachers in this phase.
- ACCOUNTANT: finance and reports only.

## API enforcement
- Leads endpoints require OWNER, ADMIN or MANAGER.
- Student listing requires OWNER, ADMIN or MANAGER.
- Group options and student assignment lookup require OWNER, ADMIN or MANAGER.
- Group listing is restricted to OWNER, ADMIN, MANAGER or TEACHER; teacher results are scoped by `teacherId`.
- Reports endpoints require OWNER, ADMIN, MANAGER or ACCOUNTANT.
- Attendance retains its existing per-group teacher scope.
- Team management endpoints require OWNER or ADMIN.

## Database
- No Prisma schema changes.
- No migration or `db push` required.
- Existing records and historical data are preserved.
- Team access is controlled through the existing `Membership.isActive` field; no hard delete is performed.

## Known limitations
- Staff invitation email is not implemented; OWNER/ADMIN sets an initial password and shares it securely.
- Password self-service change/reset is not included in this phase.
- Branch-level permissions are not implemented yet.
- Some dashboard and AI Agent areas still contain demo content.

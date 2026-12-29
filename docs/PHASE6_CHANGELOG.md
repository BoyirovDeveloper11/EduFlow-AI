# EduFlow AI — Phase 6 changelog

## Education operations: groups, teachers and schedules

### Backend
- Added tenant-scoped `GET /api/groups` with course, branch, teacher and active enrollment details.
- Added `GET /api/groups/options` for active courses, branches and organization staff eligible to teach.
- Added `GET /api/groups/available-students?groupId=...` for students eligible for a group's course.
- Added `POST /api/groups` and `PATCH /api/groups/:id` for group creation and maintenance.
- Added `POST /api/groups/:id/students` to attach an active student to a group, creating an active course enrollment when one does not yet exist.
- Added `DELETE /api/groups/:id/students/:studentId` to remove a student from a group without deleting the course enrollment.
- Added role restrictions, organization-scoped relationship checks, capacity validation, schedule validation and audit events.
- Uses the existing `StudyGroup`, `Course`, `Branch`, `Membership`, `Student`, `Enrollment` and `AuditLog` Prisma models. No schema migration is introduced.

### Frontend
- Added the “Guruhlar va jadval” navigation entry and management page.
- Added group search, active/inactive filters, capacity summaries and schedule display.
- Added group create/edit form with course, teacher, branch, dates, capacity and weekly day/time selection.
- Added student assignment and removal controls.
- Refreshes the students page data after group enrollment changes.

### Compatibility fix carried forward
- Includes the corrected `students.routes.ts` from the Phase 5 setup, resolving Express 5 `req.params` typing and separately loading a lead's course by `courseId`.

### Verification
- TypeScript/TSX parser syntax checks passed for all changed source files.
- Full dependency-based build and `tsc --noEmit` could not be run in the preparation container because package installation timed out. Run the commands in `PHASE6_INSTALL.txt` on the development machine.

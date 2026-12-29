# Phase 7 — Attendance

- Added authenticated, organization-scoped attendance endpoints.
- Added role-aware group listing; teachers only see groups where they are assigned.
- Added group/date roster retrieval, including saved historical attendance records.
- Added transactional upsert for attendance and optional notes.
- Added audit log entry after session save.
- Added daily, Monday-to-Sunday weekly and monthly attendance summaries.
- Added Attendance page to the dashboard sidebar and route handling.
- Reused the existing Prisma Attendance model and AttendanceStatus enum; no schema migration.
- Updated historical enrollment date filtering so students are included only during their enrollment period, while previously saved attendance remains visible.

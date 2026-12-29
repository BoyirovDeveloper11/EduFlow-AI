# Phase 5 — Students and lead conversion

## Backend
- Added tenant-scoped `GET /api/students` with search and status filtering.
- Added `POST /api/students` for manually creating a student.
- Added `PATCH /api/students/:id` for contact, guardian, branch and lifecycle-status updates.
- Added `POST /api/students/from-lead/:leadId` for converting a WON/ENROLLED lead into a student.
- Conversion is transactional: it creates the Student, creates an active Enrollment when the lead has a course, moves the lead to ENROLLED, records a lead activity and an AuditLog entry.
- Duplicate conversions are rejected; the Student `sourceLeadId` unique constraint is used as a second line of protection.
- Student reads and writes are scoped to the authenticated organization. Writes are limited to OWNER, ADMIN and MANAGER.
- No Prisma schema change was required. Existing Student, Enrollment, Course, Lead, LeadActivity and AuditLog models are reused.

## Frontend
- Added the O‘quvchilar navigation item and Students page.
- Added search, status filters, summary counts, mobile layout and a student create/edit form.
- Added the "O‘quvchiga aylantirish" action to eligible lead details (To‘lov / Guruh stages).
- Added conversion state handling and refresh of both Leads and Students after a successful conversion.

## Important behaviour
- Conversion only creates an enrollment when the lead already references a course.
- The course's configured price is copied into the enrollment monthly fee by default. This is not a payment record and does not claim that money was received.
- Students created manually do not automatically receive an enrollment; group and payment management are later phases.

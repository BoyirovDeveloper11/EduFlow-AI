# Phase 3 — Lead manager assignment

- Added `GET /api/team/members`, scoped to the authenticated organization.
- Only active OWNER, ADMIN and MANAGER memberships are assignable.
- Added manager assignment control to the lead detail drawer.
- Reassignment and unassignment are persisted through the existing `PATCH /api/leads/:id` endpoint.
- Manager changes are written to the lead activity timeline.
- Assignment attempts by other roles are rejected by the API.
- No Prisma schema change or database migration is required; Phase 2 already had `Lead.assignedToId` and its relation.

## Test

1. Sign in and open **Lidlar**.
2. Open a lead and find **Mas’ul menejer**.
3. Assign the lead to an active manager (the organization owner is available in a new organization).
4. Refresh the page and confirm the manager remains assigned.
5. Check **Muloqot va harakatlar tarixi** for the reassignment event.
6. Select **Tayinlanmagan** to remove the assignment and confirm it persists after refresh.

Note: This phase lists current organization members. Adding/inviting new staff accounts is a separate team-management feature.

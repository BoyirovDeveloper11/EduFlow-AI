# B12 Validation Status

## Implemented in this package
- Central permission matrix and `requirePermission` guard.
- Protected organization routers migrated to semantic permissions.
- Branch membership integrity check in authentication.
- Owner branch selection validation retained and clarified.
- Database validation for requested branch IDs in `resolveBranchId`.
- Branch filtering for learning materials and linked course/subject resources.
- Branch filtering for nested homework/progress, attendance, group enrollment summaries, exam result records, and AI demo conversation retrieval.
- Ten focused RBAC/branch-scope tests.
- B11 role-selection and dropdown Portal hotfixes are included in the source tree.

## Verified in the package-preparation environment
- TypeScript syntax/transpilation check: 114 `.ts`/`.tsx` files, zero transpilation diagnostics. This is not a semantic typecheck.
- Focused RBAC/branch-scope unit suite: 10/10 passed in an isolated Node test runtime using a minimal mocked Prisma client for the pure permission and validation helpers.
- ZIP content/CRC verification is performed at packaging time.

## Not yet verified here
- Full backend TypeScript typecheck/build using the project's exact installed dependencies.
- Full `npm run test:saas` execution with the actual generated Prisma Client.
- Full frontend Vite build.
- Live database/API authorization checks against two organizations and two branches. These must be completed on Windows using the commands and manual checklist in `PHASE28B_B12_INSTALL.md` before treating B12 as fully verified.

Run the commands and functional checklist in `PHASE28B_B12_INSTALL.md` on Windows before marking B12 verified.

# EduFlow AI — Phase 12: Premium Marketing Website

## Scope
- Added a persistent light/dark theme toggle to the public landing page only.
- Scoped all dark-theme styling under `.marketing-site[data-theme='dark']`; dashboard and staff/owner authentication screens retain their existing visual design.
- Removed the `Demo kabinet` action from the landing-page navbar.
- Refined public landing-page typography, purple/gold accents, hover transitions, hero entrance/gradient animation, and ambient glow animation.
- Reworked public pricing to more accessible indicative prices and made annual totals explicit.

## Public pricing shown
| Plan | Monthly | Annual upfront | Annual monthly equivalent |
|---|---:|---:|---:|
| Starter | 390,000 UZS | 3,900,000 UZS | 325,000 UZS |
| Professional | 790,000 UZS | 7,900,000 UZS | 658,000 UZS (rounded) |
| Business | 1,490,000 UZS | 14,900,000 UZS | 1,241,667 UZS |

Annual billing is presented as two months free compared with twelve monthly payments. These are public display prices; payment/subscription enforcement is not changed in this phase.

## Database
- No Prisma schema or database changes.
- No migration, db push, or data reset required.

## Validation
- `LandingPage.tsx` passed TypeScript transpilation/syntax validation.
- Full Vite production build was not run in this environment because project dependencies are not installed here. Run `npm run build` locally after extracting.

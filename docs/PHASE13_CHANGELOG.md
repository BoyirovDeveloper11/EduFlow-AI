# Phase 13 — Scroll Reveal, Unified Dark Mode & Correct Pricing

## Included
- Landing-page headings, descriptions, feature cards and list items reveal as they enter the viewport.
- Each reveal target animates once per page mount. A fresh page load/refresh creates a fresh reveal cycle.
- A single saved theme preference is shared by the landing page, staff/owner login and dashboard.
- Dark/light theme toggle is available in the landing header, authentication header and dashboard top bar.
- Added a reusable UZS pricing calculator with integer-so‘m calculations.
- Monthly price display explains the one-time 10% first-month offer and the normal price for following months.
- Annual prices are calculated at 20% off the full 12-month price, with both discounted annual total and regular total visible.
- Reduced-motion preferences are respected for scroll reveal animations.

## Exact displayed amounts
| Plan | Regular monthly | First monthly purchase (10% off) | Annual total (20% off) |
|---|---:|---:|---:|
| Starter | 390,000 UZS | 351,000 UZS | 3,744,000 UZS |
| Professional | 790,000 UZS | 711,000 UZS | 7,584,000 UZS |
| Business | 1,490,000 UZS | 1,341,000 UZS | 14,304,000 UZS |

## Important billing scope
This phase implements and verifies the displayed price calculations only. The current project does not yet have a subscription checkout, payment-provider callback, or persisted subscription purchase history. Therefore the 10% first-month eligibility and 20% annual discount are not yet enforced against actual paid transactions. That requires the subscription ledger and Click/Payme (or another provider) integration in a later phase. No payment will be charged by this phase.

## Database
- No Prisma schema changes.
- No migration, `db push`, reset, or database deletion is required.

## Validation
- 28 frontend TypeScript/TSX files passed a TypeScript transpilation/syntax check.
- The pricing helper was executed against all three plans; first-month, renewal and annual totals matched the expected values.
- A full Vite build was not run in this workspace because the project archive does not include `node_modules`. Run `npm run build` after installing dependencies on the Windows project machine.

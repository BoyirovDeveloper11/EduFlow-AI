# Phase 22 — Expenses & Net Profit Control

## Added

- Dedicated expense management page for OWNER, ADMIN, MANAGER and ACCOUNTANT.
- Expense categories for rent, salaries, marketing, utilities, equipment,
  supplies, taxes, transport and other operating costs.
- Expense creation, editing, deletion, date/category/text filtering and paging.
- Category breakdown and date-range finance cards.
- Monthly recurring expense rules with automatic due-entry creation on the next
  Expenses overview request, plus a stop action that preserves prior entries.
- Branch- and organization-scoped API routes and audit log events. Owner-created
  expenses use the selected branch; in all-branches mode they default to the first
  active branch, consistent with existing CRM behavior.

## Financial rules

- Revenue includes only `PAID` and `PARTIALLY_PAID` payments whose `paidAt` is
  inside the selected period.
- Net financial result equals received revenue minus recorded expenses.
- Unpaid student balances do not count as revenue.
- Search and category filters apply to the list only; summary totals always use
  all expenses in the selected date range.

## AI and data safety

- No OpenAI calls or AI Agent behavior changes are introduced.
- Existing API key configuration, usage tracking and integrations are retained.
- The Prisma change is additive: two new models and two enum types, with
  supporting relations and indexes. Existing business records are not reset.
- Preserve the existing `backend/.env` during installation.

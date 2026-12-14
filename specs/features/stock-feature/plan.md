# Stock Feature Implementation Plan

## Approach

Implement the stock rules and persistence first, then add a small desk screen for authorized stock operations. Keep stock calculations in `lib/ration-desk.ts`, persistence outside that module, and UI/server actions in `app/`.

Existing stock business rules already exist in `lib/ration-desk.ts`, including the five items, safe stock initialization, package quantities, low-stock thresholds, and `addStock`, `getStock`, and `getLowStockItems`. The implementation should preserve those contracts and fix or complete only the integration gaps: persistence, UI, and server-side handling.

## 1. Verify and Preserve Domain Rules

- Review the existing `ITEMS`, `makeDefaultStock`, `LOW_STOCK_LIMIT`, small package, and large package definitions.
- Preserve `addStock`, `getStock`, and `getLowStockItems` public signatures and result shapes.
- Confirm that every stock quantity is a safe integer and remains non-negative.
- Keep overflow protection for additions.
- Keep package and low-stock values as centralized business constants.
- Do not move React, Next.js server actions, local storage, or database code into `lib/ration-desk.ts`.

## 2. Add Persistent Stock Storage

Create a stock-store module under `lib/`, following the existing `family-store.ts` pattern:

- Open SQLite using Node’s built-in `node:sqlite`.
- Reuse `RATION_DESK_DB_PATH` and the default `data/ration-desk.sqlite` location.
- Add a stock table or equivalent storage for the five items.
- Initialize missing item rows at zero.
- Add database constraints for non-negative whole-number quantities.
- Read saved data and pass it through `createRationDesk(savedData)`.
- Return only in-memory operation results after a successful SQLite transaction.
- Roll back on any database or validation failure.
- Close the database connection after each server operation or manage it with an existing repository pattern if one is added.

Database reads and writes must not expose a full desk state if the public stock operations do not require it.

## 3. Add Server Actions

Add stock server actions in `app/` or an appropriately named existing actions module:

- Accept the item name and quantity from form data.
- Convert form input to an explicit item string and numeric quantity.
- Open the stock store, call the existing desk operation, and close the store.
- Revalidate the stock page or inventory section after success.
- Return clear success or failure messages.
- Prevent unknown items and invalid quantities from reaching a partial database update.

Authorization is a later dependency. Until role authentication exists:

- Keep stock write actions disabled in production.
- Display only a development-only notice in the same way as the existing family registration boundary.
- Do not expose unauthenticated stock actions publicly.
- Preserve hooks for server-side role checks once authentication is implemented.

## 4. Add the Stock Interface

Update `app/page.tsx` or add a dedicated stock page if that better follows the app structure:

- Show all five items and their current quantities.
- Add a simple form for item and whole-number quantity.
- Mark low-stock items clearly without relying on color alone.
- Use clear success and error messages.
- Keep the interface suitable for fast desk use.
- Do not display any family CNIC or distribution details.

Use existing global CSS patterns. Avoid a new component system or external UI package unless the project gains a repository-wide dependency.

## 5. Wire Future Distribution Safely

Do not implement distribution in this feature. When distribution work begins:

- It must read package requirements from the existing business-rule module.
- It must check every item for the selected package before changing stock.
- It must use a transaction so stock and distribution records change together.
- This feature must continue to protect stock from negative quantities.

## Suggested Files

- `lib/ration-desk.ts` — preserve stock rules and public contracts.
- `lib/stock-store.ts` — new SQLite stock persistence helper.
- `app/actions.ts` — stock server action if existing action organization is retained.
- `app/stock-form.tsx` — stock-addition interface, if separate from the main page.
- `app/page.tsx` — inventory view and stock feature entry point.
- `app/globals.css` — existing styling extension only when needed.
- `tests/stock/stock.test.ts` — domain and persistence tests.
- `tests/stock/persistence.test.ts` — optional focused reload and database transaction tests.

## Implementation Sequence

1. Confirm or add domain tests for stock initialization, additions, package quantities, and low-stock output.
2. Add SQLite stock persistence and database constraints.
3. Add stock server actions with validation and rollback behavior.
4. Add the stock inventory and addition UI.
5. Run the focused stock tests.
6. Run the complete Vitest suite and production build.
7. Review the diff for unrelated changes and confirm only stock files changed.

## Dependencies and Open Decisions

- Authentication and role permissions remain deferred until their project phase.
- A separate stock page or an inventory section on the existing page should follow the project’s established Next.js App Router structure.
- The client has not defined whether low-stock warnings are also sent to an alert area or shown only inline. This plan uses inline warnings.
- This feature does not define a stock correction, restocking method, stock removal, or audit history. Those behaviors require separate approval.

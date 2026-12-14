# Distribution Feature Implementation Plan

## Approach

Implement distribution on top of the completed family and stock rules. The existing `distribute(cnic, date)` contract is the domain authority and must remain in `lib/ration-desk.ts`. Persistent SQLite operations, server actions, and UI belong outside the business-rule module.

The implementation must prove atomicity: family eligibility, duplicate-month history, stock, distribution records, and the next slip number must change together or not at all.

## 1. Preserve and Verify Domain Rules

- Preserve `distribute(cnic, date)` and its existing result shape:
  - Success: `{ ok: true, slip, package }`
  - Failure: `{ ok: false, error }`
- Preserve package selection: 1-4 members use the small package and 5 or more members use the large package.
- Keep exact date validation and duplicate calendar-month detection in `lib/ration-desk.ts`.
- Keep order-independent stock safety: validate every required package item before subtracting any stock.
- Keep the full CNIC in storage only. UI and action results must use `maskCnic()`.
- Do not add React, browser storage, server actions, or database code to `lib/ration-desk.ts`.

## 2. Add Persistent Distribution Storage

Create `lib/distribution-store.ts` following the existing family and stock store patterns.

- Reuse `RATION_DESK_DB_PATH` or the default `data/ration-desk.sqlite`.
- Add persistent distribution and slip data to the same SQLite database.
- Store the family CNIC, distribution date, package quantities, and unique slip number.
- Read families and stock from their existing tables before invoking domain operations.
- Enforce a unique distribution key for `(cnic, YYYY-MM)` or equivalent database protection against a second distribution in the same month.
- Enforce one unique slip number per successful distribution.
- Rebuild the existing desk state and call `createRationDesk(savedData).distribute(...)` inside a write transaction.
- Persist stock and the distribution record only after every domain check succeeds.
- Roll back on validation failure or any database exception.
- Increment or derive the slip counter only when the distribution commit succeeds.
- Expose the returned slip and package quantities to the server action, but mask the CNIC in display responses.

Database constraints must defend the rules if application code is bypassed, particularly duplicate monthly distributions and negative stock.

## 3. Add Distribution Server Actions

Add a distribution action in `app/actions.ts` or a clearly named distribution action module.

- Accept the CNIC and distribution date.
- Validate inputs before opening or changing stored data.
- Call the distribution store in one server-side operation.
- Revalidate the distribution and stock views after success.
- Return clear success or refusal messages.
- Never return a full CNIC.
- Never expose stack traces or database internals.

Until staff authentication exists:

- Keep distribution writes disabled in production.
- Return the same clear staff sign-in boundary used by family registration and stock writes.
- Add server-side authorization hooks for the later role system; do not rely on hidden UI controls.

## 4. Add the Distribution Interface

Update `app/page.tsx` or add a dedicated distribution view that follows the existing Next.js App Router structure.

- Provide CNIC and date inputs.
- Show package requirements for the selected family when that family is registered and eligible.
- Show one clear result for:
  - unregistered CNIC,
  - pending review,
  - not eligible,
  - duplicate monthly distribution,
  - insufficient stock,
  - success.
- On success, show the masked CNIC, slip number, package quantities, and remaining low-stock items.
- Never render an unmasked CNIC.
- Use text and clear wording in addition to any status styling.

Do not add family-editing or stock-correction controls in this feature.

## 5. Supervisor Review Boundary

The existing data model has no confirmed supervisor decision fields or workflow. This feature must:

- Continue to block `review` families by their existing status.
- Keep approval/rejection decisions out of `distribute()` and out of successful distribution transactions.
- Defer supervisor write actions and review data to the confirmed Phase 5 role workflow unless the client supplies a separate, explicit review contract.

If the client later approves review outcomes, the review decision must become an atomic status change and must not change stock or create a distribution.

## Suggested Files

- `lib/ration-desk.ts` — preserve distribution and package rules.
- `lib/distribution-store.ts` — SQLite distribution, stock, and slip transaction.
- `app/actions.ts` — distribution server action.
- `app/page.tsx` or a distribution component — desk distribution interface.
- `app/globals.css` — existing styling extension only.
- `tests/distribution/distribution.test.ts` — domain and atomicity tests.
- `tests/distribution/persistence.test.ts` — database, slip, reload, and concurrency tests.

## Implementation Sequence

1. Confirm or add domain tests for all refusal paths and package sizes.
2. Add the distribution SQLite schema and transaction helper.
3. Add the server action and production-write boundary.
4. Add the distribution interface.
5. Run focused distribution tests.
6. Run `npm test` and `npm run build`.
7. Review the diff for privacy and unrelated changes.

## Dependencies and Open Decisions

- Role authentication is Phase 5; this phase must not expose unauthenticated distribution writes in production.
- The exact approval/rejection workflow for `review` families is unresolved and is not part of successful distribution.
- The client must confirm whether a day date is the only required distribution input or whether time or staff identity must be recorded.
- Slip format `RD-000001` is the current existing contract and should remain unchanged unless the client explicitly changes it.
- Persisting staff identity requires authentication and is deferred.

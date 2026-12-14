# Monthly Report Feature Implementation Plan

## Approach

Implement the monthly report after family, stock, and distribution data are available. Domain reporting rules remain in `lib/ration-desk.ts`; persistence reads stay in store modules and UI/export code stay outside the business-rule module.

The report must be derived only from successful persisted distributions. It must not infer or recalculate distribution success from stock changes.

## 1. Preserve and Verify Domain Contracts

- Preserve `getMonthlyReport(month)` on the public `RationDesk` contract.
- Month input remains exact `YYYY-MM` format.
- Preserve `MonthlyReport` output shape:
  - `familiesServed`
  - `byArea`
  - `stockUsed`
  - `notServed`
- Preserve all five areas in `byArea`, including zero values.
- Preserve all five stock items in `stockUsed`, including zero values.
- Preserve registration order for eligible families with no successful distribution in the selected month.
- Return masked CNIC values for user-facing report output where CNIC text is required.
- Do not move React, Next.js, browser storage, CSV creation, or database code into `lib/ration-desk.ts`.

## 2. Verify Persistent Distribution Data

Use the existing SQLite family and distribution records as report sources.

- Load families and successful distributions through the appropriate store or one focused report-store module.
- Rebuild a `createRationDesk(savedData)` instance for domain report calculation.
- Reject invalid saved family, area, distribution, package, or month data with clear storage errors.
- Do not mutate stock or distributions while producing a report.
- Keep report reads separate from distribution write transactions.
- Use `RATION_DESK_DB_PATH` or `data/ration-desk.sqlite` consistently.

An optional `lib/report-store.ts` may provide persistence reads, but no report logic should be duplicated outside `lib/ration-desk.ts`.

## 3. Add the Month Report UI

Update `app/page.tsx` or add a dedicated report view that follows the existing Next.js App Router structure.

- Provide a month input in `YYYY-MM` form.
- Display:
  - total families served,
  - families served for each of Naya Nazimabad, Orangi, Korangi, Lyari, and Malir,
  - flour, rice, sugar, oil, and daal usage,
  - eligible families that did not receive ration in the selected month.
- Use masked CNIC values in family lists.
- Show a clear month validation error for invalid input.
- Keep reports read-only.
- Keep empty areas and items visible with zero totals.

Until role authentication exists:

- Hide management-only report data in public production UI.
- Add server-side authorization hooks for the management role rather than relying on hidden controls.
- Do not expose family self-service or unauthorized distribution history.

## 4. Add CSV Export

Add a server-generated CSV export for the selected month.

- Export the same totals shown in the report.
- Include the five area counts.
- Include the five item usage totals.
- Include eligible families not served and mask all CNIC values.
- Use a stable header row and simple one-record-per-row or section format agreed in the implementation.
- Escape CSV values containing commas, double quotes, or line breaks.
- Use `.csv` or download-friendly response headers.
- Do not include full CNIC values, passwords, phone numbers, family incomes, or unrelated family details.

The CSV format must be documented in the implementation and tested against exact values.

## 5. Suggested Files

- `lib/ration-desk.ts` — preserve report totals and public contracts.
- `lib/report-store.ts` — optional persisted report reads.
- `app/actions.ts` — month validation and CSV export server action if needed.
- `app/page.tsx` or a monthly report component — month selection and report display.
- `app/globals.css` — existing styling extension only.
- `tests/report/report.test.ts` — domain totals and month boundary tests.
- `tests/report/persistence.test.ts` — persisted distribution reads and reload tests.
- `tests/report/csv.test.ts` — CSV headers, escaping, totals, and privacy tests.

## Implementation Sequence

1. Confirm or add domain tests for month validation, totals, zero areas/items, and unserved eligible families.
2. Add persistent report reads or confirm distribution-store data can feed `getMonthlyReport()`.
3. Add the month report UI and management access boundary.
4. Add CSV serialization and download behavior.
5. Run focused report tests.
6. Run `npm test` and `npm run build`.
7. Review the diff for privacy and unrelated changes.

## Dependencies and Open Decisions

- Phase 5 authentication determines management-only access and family privacy enforcement.
- CSV section layout is not yet specified; choose a clear stable format and test it.
- The report uses successful distribution records only. Cancelled or deleted distributions do not exist in scope.
- Staff identity is deferred and is not a required report field.

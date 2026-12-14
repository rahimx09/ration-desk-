# Monthly Report Feature Validation Rules

## Month and Input Validation

| Value | Required validation | Invalid cases |
|---|---|---|
| Month | Exact `YYYY-MM` format with month 01-12. | Missing, wrong format, impossible month, surrounding spaces, extra characters. |
| Selected report month | Existing persisted family/distribution data must be available or return a clear storage error. | Invalid saved state or database read failure. |
| Export month | Same validation as report month. | Export must not run for an invalid month. |

## Month Domain Rule

The existing domain contract throws:

```text
RangeError("Month must be in YYYY-MM format.")
```

when a month does not match `/^\d{4}-(0[1-9]|1[0-2])$/`.

UI/server actions must translate this to a clear user-facing message and must not attempt a CSV download for invalid input.

## Distribution Count Validation

- Filter successful distribution records by `distribution.date.slice(0, 7) === month`.
- Count records using `familiesServed = distributions.length`.
- Do not count failed actions, stock additions, family registrations, or review decisions.
- If a persisted distribution references an unknown family, report generation must reject invalid saved data.

## Area Validation

Initialize every area to zero:

- Naya Nazimabad
- Orangi
- Korangi
- Lyari
- Malir

For each distribution:

1. Find the registered family by CNIC.
2. Verify the family area is one of the five allowed areas.
3. Increment exactly that family’s area.

Any invalid saved area or unknown family is a storage-integrity error and must not produce a partial report.

## Item Usage Validation

Initialize flour, rice, sugar, oil, and daal usage to zero.

For each successful distribution in the selected month:

- add `distribution.package.flour` to flour,
- add `distribution.package.rice` to rice,
- add `distribution.package.sugar` to sugar,
- add `distribution.package.oil` to oil,
- add `distribution.package.daal` to daal.

No item may be missing from the result. Usage is a sum of distribution package quantities, not current remaining stock.

## Not-Served Validation

Create the served CNIC set from successful distributions in the selected month.

Then:

- filter the registered family list to status `eligible`,
- exclude CNICs in the served set,
- preserve registration order,
- return one CNIC per family,
- mask CNIC values before UI or CSV display.

Review and not-eligible families must not be included.

## Persistence Validation

- Read the selected month report after closing and reopening the SQLite store.
- Verify persisted successful distributions are included.
- Verify persisted family areas determine area totals.
- Verify persisted family statuses determine not-served entries.
- Verify report reads make no writes to families, stock, distributions, or slip state.
- Verify invalid saved distribution references fail safely.
- Verify invalid saved package quantities fail safely.
- Verify the default database path remains `data/ration-desk.sqlite` unless `RATION_DESK_DB_PATH` overrides it.

## CSV Validation

The CSV export must include all required report values:

- month
- families served
- each area count
- each item usage total
- eligible not-served families

Additional CSV formatting rules:

- Use one stable header row.
- Escape commas, double quotes, and line breaks.
- Use UTF-8 text.
- Return a `.csv` filename based on the selected month.
- Return clear errors for invalid months or failed report reads.
- Never include full CNIC values.

Recommended filename:

```text
ration-report-YYYY-MM.csv
```

## Privacy Validation

- Use `maskCnic()` for every report CNIC.
- Do not expose full CNIC values in the UI, CSV, server action result, logs, or test snapshots.
- Do not include phone numbers or incomes in report output.
- Test data must use made-up names, CNICs, and phone numbers.
- Keep report access unavailable without later management authorization in production.

## Test Cases

Add focused Vitest coverage for:

1. An invalid month is rejected by `getMonthlyReport()`.
2. A valid month with no distributions returns zero families served.
3. A valid month with no distributions returns all five area counts at zero.
4. A valid month with no distributions returns all five item usage totals at zero.
5. One successful distribution in the selected month increments families served.
6. Two successful distributions in different areas increment the correct areas.
7. A distribution outside the selected month is excluded.
8. Area totals include all five areas, including zero areas.
9. Small-package distribution usage is totaled exactly.
10. Large-package distribution usage is totaled exactly.
11. Multiple distributions sum each stock item correctly.
12. An item never used in the selected month totals zero.
13. Eligible not-served families are listed in registration order.
14. Review families are excluded from not-served results.
15. Not-eligible families are excluded from not-served results.
16. An eligible family served in the selected month is excluded from not-served results.
17. An eligible family served in another month is listed for the selected month.
18. Reported not-served CNIC values are masked at the UI/API boundary.
19. Report generation does not change stock or distribution data.
20. Reloaded persisted distributions produce the same report totals.
21. An unknown family in saved distribution data rejects report generation.
22. An invalid saved family area rejects report generation.
23. Invalid saved package values reject report generation.
24. CSV contains month and families-served totals.
25. CSV contains all five area counts.
26. CSV contains all five item usage totals.
27. CSV contains eligible not-served families.
28. CSV escapes a double quote or comma if present in exported text.
29. CSV contains no full CNIC.
30. Production report access is disabled until management authorization exists.

## Regression Validation

Run the smallest relevant command first:

- `npx vitest run tests/report/report.test.ts`
- `npx vitest run tests/report/persistence.test.ts`
- `npx vitest run tests/report/csv.test.ts`

Then run:

- `npm test`
- `npm run build`

Expected result:

- Focused report tests pass.
- Existing family, stock, and distribution tests continue to pass.
- The complete Vitest suite passes.
- The Next.js production build passes.
- Report totals match successful distribution records.
- CSV output has stable headers and no full CNIC values.

## Success Criteria

The monthly report feature is complete when:

- **RPT-AC-01** through **RPT-AC-16** pass.
- Public names and `MonthlyReport` shape remain compatible with hidden tests.
- The report is derived from persisted successful distributions.
- Every area and item appears, including zero totals.
- Eligible not-served families are accurate and ordered.
- CSV export matches the displayed report and protects CNIC privacy.
- Public production report access waits for management authorization.

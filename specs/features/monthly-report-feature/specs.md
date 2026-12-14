# Monthly Report Feature Specification

## Purpose

Produce an accurate operational summary for a selected calendar month: families served, area counts, ration item usage, and eligible families that did not receive ration.

## Users

- **Management:** View monthly totals and download the CSV report.
- **Supervisors:** May see permitted operational oversight only after role permissions are implemented.
- **Volunteers:** May enter distribution operations but do not receive management report access.
- **Families:** Must not access aggregate reports or another family's record.

Role permissions are deferred to Phase 5. Until authentication exists, management report views and exports must remain disabled or unavailable in production.

## Public Report Contract

`getMonthlyReport(month)` remains a public function in `lib/ration-desk.ts`.

The month argument must match exact `YYYY-MM` format, for example `2026-12`.

The result shape remains:

```text
{
  familiesServed: number,
  byArea: {
    "Naya Nazimabad": number,
    "Orangi": number,
    "Korangi": number,
    "Lyari": number,
    "Malir": number
  },
  stockUsed: {
    flour: number,
    rice: number,
    sugar: number,
    oil: number,
    daal: number
  },
  notServed: string[]
}
```

`notServed` contains masked or raw CNIC values only according to the chosen public interface boundary. The domain contract currently contains CNICs from stored family records; screen/API/report layers must mask them before display or export.

## Month Validation

- Accept exact `YYYY-MM` strings.
- Reject missing values, extra characters, surrounding spaces, impossible years, or invalid months.
- Valid months are `2000-01` through `9999-12` if the four-digit year pattern and domain date rules permit.
- Invalid input throws `RangeError("Month must be in YYYY-MM format.")` in the existing domain contract.
- UI/server actions must catch or prevent this and show a clear month-format error.

## Families Served

`familiesServed` is the number of successful distributions in the selected month.

- Count each successful distribution record once.
- The Phase 3 duplicate-month rule means this is also one served family count for each eligible CNIC.
- No unregistered or failed distribution record should be counted.
- A family cannot contribute more than once to the selected month.

## Area Totals

Count served families by their registered area:

- Naya Nazimabad
- Orangi
- Korangi
- Lyari
- Malir

Every area must appear in `byArea`, including an area with zero distributions.

## Stock Usage

Total all package quantities from successful distributions in the selected month.

Every item must appear:

- flour
- rice
- sugar
- oil
- daal

Missing usage is reported as zero. Usage is the sum of the package quantities in successful distribution records, not a derived subtraction from current stock.

## Eligible Families Not Served

`notServed` lists eligible families with no successful distribution in the selected month.

- Include only families whose status is `eligible`.
- Exclude `review` and `not_eligible` families.
- Exclude eligible families that received one successful distribution in the month.
- Preserve family registration order.
- Keep one entry per eligible CNIC.
- Mask the CNIC in all reports, screens, and CSV exports.

## Persistence

Report data must come from persisted family and distribution records.

- Successful distributions survive reload through SQLite.
- Family areas and eligibility status survive reload through SQLite.
- Report reads must not update stock, distributions, slip counters, or family records.
- Invalid saved distribution references or invalid saved areas must reject report generation with a storage-error result or thrown domain error.

## CSV Export

The selected month's CSV must contain the report values:

- month,
- families served,
- Naya Nazimabad served,
- Orangi served,
- Korangi served,
- Lyari served,
- Malir served,
- flour used,
- rice used,
- sugar used,
- oil used,
- daal used,
- eligible not-served families.

The export is read-only and must not change saved data.

CSV privacy rules:

- Never export a full CNIC.
- Never export family phone numbers or income.
- Never export another family's unrelated record.
- Mask CNIC values with `maskCnic()`.

## UI Behavior

The report UI must:

- accept a selected month,
- show all required totals,
- show areas and items with zero values,
- show eligible not-served families or an explicit empty result,
- export the same report as CSV,
- show clear invalid-month and storage-error messages,
- remain read-only.

## Access Boundary

Until role-based authentication is implemented:

- Report reads and CSV downloads must not be publicly available in production.
- Management-only access must be enforced on the server as well as the UI.
- Supervisors, volunteers, and families must not gain report access outside their later role permissions.

## Out of Scope

- Distribution processing.
- Editing or deleting families or distributions.
- Stock adjustments.
- Printing or print-only layouts.
- SMS or WhatsApp.
- Authentication implementation in this feature.
- Family self-service.
- Per-distribution staff or device audit fields.
- Custom report date ranges.
- Cancelled, rejected, or failed distributions.

## Acceptance Criteria

- **RPT-AC-01:** A valid month produces the correct families-served total.
- **RPT-AC-02:** Only successful distribution records count for the selected month.
- **RPT-AC-03:** Every one of the five areas appears with a count.
- **RPT-AC-04:** All five stock items appear in usage totals.
- **RPT-AC-05:** Usage totals are sums of successful package quantities.
- **RPT-AC-06:** An area with no distributions returns zero.
- **RPT-AC-07:** An item with no usage returns zero.
- **RPT-AC-08:** Eligible families not served are listed in registration order.
- **RPT-AC-09:** Review and not-eligible families are excluded from not-served results.
- **RPT-AC-10:** Invalid month values return a clear validation error.
- **RPT-AC-11:** Report totals survive application reload.
- **RPT-AC-12:** Report generation makes no stock or distribution changes.
- **RPT-AC-13:** CSV export includes all required report values.
- **RPT-AC-14:** CSV export uses no full CNIC values.
- **RPT-AC-15:** CSV export and report UI contain only made-up test data.
- **RPT-AC-16:** Production report access remains disabled until management authorization exists.

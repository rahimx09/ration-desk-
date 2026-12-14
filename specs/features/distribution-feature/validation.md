# Distribution Feature Validation Rules

## Domain and Input Validation

| Value | Required validation | Invalid cases |
|---|---|---|
| CNIC | Exact registered-family CNIC format `^\d{5}-\d{7}-\d$`. | Missing, malformed, unknown CNIC, or unregistered family. |
| Date | Real date in exact `YYYY-MM-DD` format. | Missing date, wrong format, impossible date, or normalized date. |
| Family status | Must be `eligible`. | `review` or `not_eligible`. |
| Family members | Registered family size must be an integer from 1 through 20. | Invalid or missing family size. |
| Stock item | A package item must be one of flour, rice, sugar, oil, daal. | Unknown item or missing saved stock row. |
| Stock quantity | Each stock quantity must remain a non-negative safe integer. | Negative, fractional, unsafe, or non-numeric stock. |

## Eligibility Validation

- Reject unregistered CNIC values first with `This CNIC is not registered.`
- Reject `review` status with `This family needs supervisor review before receiving ration.`
- Reject `not_eligible` status with `This family is not eligible for ration.`
- Do not change a family’s status in a successful distribution.

## Date Validation

Accept only an exact, real calendar date:

- `2026-12-14` is valid.
- `2026-2-14`, `2026-12-32`, `2026-02-29` in a non-leap year, and surrounding spaces are invalid.
- A leap-day such as `2028-02-29` is valid.
- The month for duplicate checking is the first seven characters, `YYYY-MM`.

## Package Validation

For family members:

- 1-4: flour 10, rice 5, sugar 2, oil 2, daal 2.
- 5-20: flour 20, rice 10, sugar 4, oil 4, daal 4.

All required quantities must be available before any stock is reduced.

## Monthly Duplicate Validation

Determine the selected month from the valid date.

- Reject a second distribution whose CNIC and selected month match an existing distribution.
- Return `This family has already received ration this month.`
- Keep the existing distribution, stock, and slip counter unchanged.
- Allow the same family in a different month when eligible and stocked.

## Insufficient-Stock Validation

Check items in order:

1. flour
2. rice
3. sugar
4. oil
5. daal

For the first insufficient item, return `Not enough <item> in stock to prepare this family's package.`:

- Any missing stock item rejects the operation.
- A stock quantity exactly equal to the package requirement is sufficient.
- A stock quantity below the requirement is insufficient.
- Validate all items before subtracting any item.

## Slip Validation

- The first success returns `RD-000001`.
- The next success returns `RD-000002`, and the sequence continues numerically.
- The slip counter starts at 1 when no saved distributions exist.
- A rollback must not increment the saved slip counter.
- Database slip values must be unique.
- A loaded saved state must reject duplicate slips or an invalid next-slip value.

## Persistence Validation

Distribution persistence must:

- Read the existing family and stock data before a transaction.
- Use `RATION_DESK_DB_PATH` or `data/ration-desk.sqlite` consistently.
- Insert a distribution with CNIC, date, slip, and package quantities.
- Update stock and insert the distribution in one transaction.
- Commit only after both operations succeed.
- Roll back stock and distribution records on every validation or database failure.
- Recreate the distribution view after closing and reopening the store.
- Prevent one family from having two distribution rows for the same month at the database level.
- Preserve package quantities and stock totals exactly after reload.

## Atomicity and Error Behavior

For every distribution:

1. Begin `BEGIN IMMEDIATE`.
2. Read and validate families and stock.
3. Call `distribute(cnic, date)`.
4. If refused, roll back and return the existing clear domain error.
5. Insert the distribution and unique monthly constraint data.
6. Update the five stock quantities.
7. Commit once.
8. Return the slip and package only after commit.

No partial state is allowed. Unexpected persistence errors must return a clear storage error and must not expose database internals or secrets.

## Privacy Validation

- UI, action responses, and success messages must show only `maskCnic(cnic)`.
- Full CNIC values must not appear in server logs, browser text, or test snapshots.
- Test families must use only made-up names, CNICs, and phone numbers.
- Distribution tests must not inspect or display full CNIC values in UI assertions unless that value is checked only against private server state.

## Test Cases

Add focused Vitest coverage for:

1. An eligible 4-member family succeeds with the small package.
2. An eligible 5-member family succeeds with the large package.
3. An unregistered CNIC is refused.
4. A `review` family is refused.
5. A `not_eligible` family is refused.
6. Missing and malformed distribution dates are refused.
7. Impossible and non-normalized dates are refused.
8. A valid leap-day date is accepted.
9. A family is refused a second distribution in the same month.
10. A family may receive ration in a new month.
11. Insufficient flour refuses the complete distribution.
12. Insufficient rice refuses the complete distribution even if all other items are available.
13. Insufficient sugar, oil, or daal refuses the complete distribution.
14. A quantity exactly equal to the package requirement succeeds.
15. Every failed distribution leaves all stock quantities unchanged.
16. Every failed distribution leaves distribution history unchanged.
17. Every failed distribution leaves the next slip unchanged.
18. A successful distribution reduces every package item exactly.
19. A successful distribution does not reduce items outside the package.
20. The first success is `RD-000001`, and successive successes are sequential.
21. Reopening the distribution store restores stock and distribution history.
22. A rolled-back insert leaves stock unchanged.
23. A rolled-back stock update leaves distribution history unchanged.
24. Concurrent duplicate-month requests produce only one success.
25. A duplicate-slip database write is rejected.
26. Negative and fractional saved stock is rejected.
27. A display result contains only the masked CNIC.
28. Production distribution writes are disabled until staff authentication exists.

## Regression Validation

Run the smallest relevant command first:

- `npx vitest run tests/distribution/distribution.test.ts`
- `npx vitest run tests/distribution/persistence.test.ts`

Then run:

- `npm test`
- `npm run build`

Expected result:

- Focused distribution tests pass.
- Existing family and stock tests continue to pass.
- The complete Vitest suite passes.
- The Next.js production build passes.
- Failed distributions make no persisted or in-memory changes.
- No full CNIC appears in UI or distribution responses.

## Success Criteria

The distribution feature is complete when:

- **DIS-AC-01** through **DIS-AC-18** pass.
- Existing public names and signatures remain unchanged in `lib/ration-desk.ts`.
- Stock and distribution records commit or roll back together.
- The database prevents duplicate monthly distributions even under concurrent requests.
- Reloaded data has accurate stock, distribution history, and slip sequence.
- Production writes require a later-confirmed staff authorization check.

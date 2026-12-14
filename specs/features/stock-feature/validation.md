# Stock Feature Validation Rules

## Domain and Input Validation

| Value | Required validation | Invalid cases |
|---|---|---|
| Item | Must exactly match `flour`, `rice`, `sugar`, `oil`, or `daal`. | Missing item, unknown item, surrounding spaces, or wrong casing. |
| Quantity | Must be a JavaScript safe integer above zero. | Missing, zero, negative, fractional, non-numeric, Infinity, or unsafe integer. |
| Safe addition | Existing quantity plus quantity must not exceed `Number.MAX_SAFE_INTEGER`. | Overflow or unsafe result. |
| Saved quantity | Each item must remain a non-negative safe integer. | Negative, fractional, non-numeric, or unsafe saved quantity. |
| Package family size | Must be an integer from 1 through 20 for registered families. | Invalid family size is handled by family validation and must not change stock. |

## Stock Rules

- Starting stock is zero for flour, rice, sugar, oil, and daal.
- A successful valid addition changes only the selected item.
- A failed addition does not change any item or saved data.
- No stock operation may make an item negative.
- A family with 1-4 members uses:
  - Flour 10
  - Rice 5
  - Sugar 2
  - Oil 2
  - Daal 2
- A family with 5 or more members uses:
  - Flour 20
  - Rice 10
  - Sugar 4
  - Oil 4
  - Daal 4
- The package size does not need to be tested while adding stock, but the low-stock thresholds and package constants must remain consistent with distribution rules.

## Low-Stock Thresholds

An item is low when its quantity is below the corresponding small-package amount:

| Item | Low-stock threshold |
|---|---:|
| Flour | Below 10 |
| Rice | Below 5 |
| Sugar | Below 2 |
| Oil | Below 2 |
| Daal | Below 2 |

At exactly the threshold, the item is not low. Above the threshold, it is not low.

## Persistence Validation

- Verify that opening a new store initializes all five stock items at zero.
- Verify that a successful quantity addition survives closing and reopening the SQLite store.
- Verify that failed additions survive reopening as unchanged stock.
- Verify that database constraints reject negative quantities or unsafe changes.
- Verify that a stock update is atomic and that an unexpected database error leaves no partial update.
- Verify that the stock store reads existing values and never resets them merely because the app restarted.
- Verify that the default database path is `data/ration-desk.sqlite` unless `RATION_DESK_DB_PATH` overrides it.
- Verify that the test database is isolated and no test data is committed to the repository.

## Atomicity and Save Behavior

For each stock addition:

1. Validate item and quantity.
2. Re-read or hold the current persisted quantity.
3. Validate the resulting safe integer.
4. Update only the selected item in one transaction.
5. Commit and return success.

Any validation or database failure must roll back the transaction and return a clear failure. Do not report success unless the database commit succeeds.

## Error Messages

Required checks should identify the problem clearly:

- Invalid item: `"Choose a valid stock item."`
- Invalid quantity: `"Stock quantity must be a whole number above 0."`
- Overflow: `"Stock quantity is too large."`
- Unexpected persistence failure: a clear generic storage-error message; do not expose database internals or secrets.
- Production stock write: a clear message that staff sign-in and role authorization are required.

## Test Cases

Add focused Vitest coverage for:

1. Initial stock is zero for flour, rice, sugar, oil, and daal.
2. A valid positive whole-number addition updates the chosen item once.
3. Successful additions leave every other item unchanged.
4. Zero, negative, fractional, non-numeric, and unsafe quantities are rejected.
5. `-1`, `0`, `1.5`, `NaN`, `Infinity`, and `Number.MAX_SAFE_INTEGER + 1` do not change stock.
6. Every unknown item name is rejected.
7. An addition exactly at the safe-integer boundary works only if the result is valid.
8. An addition that would overflow `Number.MAX_SAFE_INTEGER` returns failure and unchanged stock.
9. Low-stock list includes all and only the items below their thresholds.
10. Items exactly at their low-stock thresholds are not included.
11. Quantities greater than thresholds are not included.
12. Small package contains 10 flour, 5 rice, 2 sugar, 2 oil, and 2 daal.
13. Large package contains 20 flour, 10 rice, 4 sugar, 4 oil, and 4 daal.
14. Stock persists after closing and reopening the SQLite store.
15. Failed additions persist no partial update.
16. Saved stock cannot be negative or fractional.
17. Database transaction failure does not partially update stock.
18. Stock UI shows all five items and labels low stock clearly.
19. Production stock writes remain disabled until authorization is configured.
20. Family CNIC and distribution details are not exposed by stock views or responses.

## Regression Validation

Run the smallest relevant test command first:

- `npx vitest run tests/stock/stock.test.ts`
- `npx vitest run tests/stock/persistence.test.ts` if persistence tests are separated

Then run:

- `npm test`
- `npm run build`

Expected result:

- Focused stock tests pass.
- The complete Vitest suite passes.
- The Next.js production build passes.
- No full CNIC or unauthorized family/distribution data appears in stock output.
- Git diff contains only the stock feature files and directly related implementation files.

## Success Criteria

The stock feature is complete when:

- **STK-AC-01** through **STK-AC-13** all pass.
- Invalid additions produce no saved change.
- The database and domain agree on valid stock quantities.
- Reloaded stock is accurate.
- Low-stock warnings match package thresholds.
- Package quantities remain ready for future distribution implementation.
- No public production stock write is available without role authorization.

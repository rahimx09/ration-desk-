# Stock Feature Specification

## Purpose

Maintain accurate quantities for the five ration items and make stock data available to distribution operations. This feature is the second delivery stage and must prevent negative quantities or invalid inventory changes.

## Users

- **Volunteers or authorized desk staff:** Add incoming stock and view current stock and low-stock warnings.
- **Supervisors:** View stock and low-stock status for distribution oversight.
- **Management:** Monitor stock as part of operational oversight.
- **Families:** Do not receive stock-management access.

Role permissions are not implemented yet. Until authentication exists, stock-management actions must not be made publicly available in production. The UI and server action should enforce permissions as part of the later role system and must also validate authorization on the server.

## Stock Data

The stock record contains exactly these items:

| Item | Initial quantity |
|---|---:|
| Flour | 0 |
| Rice | 0 |
| Sugar | 0 |
| Oil | 0 |
| Daal | 0 |

Quantities are whole numbers in the application’s existing safe-integer range. No item may have a negative quantity.

## Incoming Stock

- An incoming stock operation requires a valid item and a quantity.
- The quantity must be a whole number greater than zero.
- The quantity must be valid in the JavaScript safe-integer range.
- Adding quantity must not overflow `Number.MAX_SAFE_INTEGER`.
- A failed item or quantity check leaves the saved stock unchanged.
- Successful additions persist and add only to the selected item.
- Invalid items include unrecognized names and missing values.

## Package Quantities

The package size is determined by the registered family size:

| Family size | Package | Flour | Rice | Sugar | Oil | Daal |
|---|---|---:|---:|---:|---:|---:|
| 1-4 members | Small | 10 | 5 | 2 | 2 | 2 |
| 5 or more members | Large | 20 | 10 | 4 | 4 | 4 |

The package values are the current fixed rules and must remain in the business-rule module. The stock feature must expose package requirements accurately for later distribution work.

## Low-Stock Warnings

- An item is low when its available quantity is below the item quantity in the small package.
- The warning thresholds are:
  - Flour: quantity below 10
  - Rice: quantity below 5
  - Sugar: quantity below 2
  - Oil: quantity below 2
  - Daal: quantity below 2
- `getLowStockItems()` returns only items with a quantity below the threshold.
- Stock at zero is low.
- All five items remain represented in the stock result, including items at zero.
- The exact warning wording belongs in the UI, but the warning set must come from the existing business rule.

## Persistence

Stock must survive application reloads. The SQLite implementation must:

- Initialize all five items at zero when no stock row exists.
- Use one persistent stock record or equivalent five-item storage.
- Avoid negative quantities through both application checks and database constraints or transaction checks.
- Update and read stock atomically.
- Keep stock in the same database used by the desktop data layer, not in browser storage.
- Restore only valid, non-negative whole-number quantities when loading saved stock.

## Public Contracts

Implementation must preserve these existing names and shapes in `lib/ration-desk.ts`:

- `ITEMS`
- `addStock(item, quantity)`
- `getStock()`
- `getLowStockItems()`

New persistent-store helpers may be added outside `lib/ration-desk.ts`, but business rules and package values must remain in `lib/ration-desk.ts`. React components, browser storage, and database access must not be placed in the business-rule module.

## Error and Save Behavior

- Invalid stock additions return a clear failure with no saved stock change.
- Invalid item names return a clear item-selection error.
- Invalid quantities return a clear whole-number-above-zero error.
- Overflow attempts return a clear stock-too-large error.
- Successful additions report success and return the updated persistent stock view.
- Any unexpected database failure must reject the operation and leave the stock unchanged; partial updates are not allowed.

## Out of Scope

- Removing or spending stock manually.
- Editing an existing stock quantity directly.
- Negative stock adjustments.
- Distribution processing.
- Monthly reporting.
- Authentication implementation.
- CSV export.
- Role account creation.
- Package customization or changing threshold values.

## Acceptance Criteria

- **STK-AC-01:** All five stock items initialize at zero.
- **STK-AC-02:** A whole-number quantity above zero can be added to a valid item.
- **STK-AC-03:** The selected item increases by exactly the submitted quantity and no other item changes.
- **STK-AC-04:** Zero, negative, fractional, non-numeric, and unsafe quantities are rejected without changing stock.
- **STK-AC-05:** An unknown item is rejected without changing stock.
- **STK-AC-06:** Adding a quantity that would exceed the safe-integer limit is rejected without changing stock.
- **STK-AC-07:** Saved stock remains unchanged after a failed addition.
- **STK-AC-08:** A 1-4 member family requires the small package quantities.
- **STK-AC-09:** A family with 5 or more members requires the large package quantities.
- **STK-AC-10:** Every item below its small-package threshold is listed by `getLowStockItems()`.
- **STK-AC-11:** Stock quantities and low-stock warnings survive application reload.
- **STK-AC-12:** No stock operation can produce a negative item quantity.
- **STK-AC-13:** The stock interface exposes only the intended inventory view and does not expose family or distribution details.

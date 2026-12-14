# Distribution Feature Specification

## Purpose

Allow authorized desk staff to distribute one eligible family package at a time while guaranteeing that eligibility, monthly limits, stock, distribution history, and slip numbers remain consistent.

## Users

- **Volunteers:** Look up a family, verify eligibility, and submit a distribution.
- **Supervisors:** Review distribution operations and pending review cases, but their review actions are not enabled until role authentication and the review workflow are confirmed.
- **Management:** Monitor distributions through the later monthly-report feature.
- **Families:** Do not access distribution screens or another family’s distribution history.

Role enforcement is a later dependency. Until staff authentication is implemented, distribution writes must remain disabled in production.

## Public Distribution Contract

`distribute(cnic, date)` remains a public function in `lib/ration-desk.ts`.

Success:

```text
{ ok: true, slip: "RD-000001", package: { flour, rice, sugar, oil, daal } }
```

Failure:

```text
{ ok: false, error: "clear distribution refusal" }
```

No distribution result may expose the full CNIC.

## Eligibility and Registration Checks

Before a distribution is attempted:

1. The distribution date must use a real calendar date in `YYYY-MM-DD` format.
2. The CNIC must match a registered family.
3. The family status must be `eligible`.
4. The family must not already have a distribution in the selected calendar month.

Refusals must be explicit:

- Unregistered: `This CNIC is not registered.`
- Pending review: `This family needs supervisor review before receiving ration.`
- Not eligible: `This family is not eligible for ration.`
- Invalid date: `Distribution date must be a valid date in YYYY-MM-DD format.`
- Duplicate month: `This family has already received ration this month.`

## Package Selection

Package quantities are fixed in `lib/ration-desk.ts`:

| Family members | Flour | Rice | Sugar | Oil | Daal |
|---|---:|---:|---:|---:|---:|
| 1-4 | 10 | 5 | 2 | 2 | 2 |
| 5 or more, up to 20 | 20 | 10 | 4 | 4 | 4 |

The full package requirement is calculated from the registered family size. If the family size is invalid, the family data is invalid and cannot be distributed.

## Stock Availability

All five required items must have a sufficient quantity before any item is reduced.

If an item is insufficient, distribution returns:

```text
Not enough <item> in stock to prepare this family's package.
```

The first insufficient item is checked in this order: flour, rice, sugar, oil, daal.

A failed stock check changes no:

- stock quantity,
- distribution record,
- family history,
- slip counter.

## Monthly Distribution Rule

A family may receive at most one ration package per calendar month.

The month is derived from the first seven characters of the valid distribution date, for example `2026-12`.

Same-family distributions on different months are allowed if the family remains eligible and stock is sufficient.

The database must enforce the monthly rule because two server requests could otherwise evaluate the same family concurrently.

## Successful Distribution

A successful distribution must:

- reduce exactly the package quantities for all five items,
- leave every item at a non-negative whole-number quantity,
- create one distribution record,
- create a unique sequential slip beginning at `RD-000001`,
- persist the CNIC, date, package quantities, and slip,
- commit stock and distribution changes in the same database transaction,
- return the slip and package quantities.

The slip sequence must continue across application restarts and must not reuse or skip a number due to a rolled-back transaction.

## Atomicity

The distribution transaction must follow this order:

1. Begin an immediate write transaction.
2. Read the current families and stock.
3. Call the existing distribution rule.
4. If refused, roll back and return the domain error.
5. Insert the distribution and its unique monthly key.
6. Update all five stock quantities.
7. Commit once.

If the database insert or stock update fails, roll back every distribution and stock change.

## Persistence

Distribution data must survive application reloads through SQLite.

The distribution table or equivalent storage must contain:

- family CNIC,
- date,
- slip,
- all five package quantities,
- a unique monthly distribution key or equivalent constraint.

The same database file and `RATION_DESK_DB_PATH` environment override used by family and stock stores must remain authoritative.

## Privacy

- Never display or return a full CNIC in UI, API, logs, or success messages.
- Use `maskCnic()` for all screen display.
- Distribution history must not be exposed to unauthorized families or public users.
- Family CNIC storage remains server-side and uses the validated CNIC format.

## Production Boundary

Until staff authentication is implemented:

- `distribute()` remains available to in-process domain tests.
- Distribution writes must be disabled in production through the server action.
- A clear message must say staff sign-in and role authorization are required.
- Volunteer, supervisor, and management permissions are implemented in the later role phase, not as UI-only hiding.

## Supervisor Review Cases

The distribution feature does not permit a `review` family to receive ration.

Approval or rejection of review cases is not currently specified as a public domain contract. A supervisor action must not reduce stock or create a slip while changing a review decision. Implementation awaits a confirmed review workflow.

## Out of Scope

- Editing or deleting families.
- Editing or correcting stock outside stock feature operations.
- Editing or deleting successful distributions.
- Printing or print-only layouts.
- SMS or WhatsApp notifications.
- Authentication, account creation, or family self-service.
- Monthly reporting and CSV export.
- Recording staff identity or distribution devices.
- Backdated changes to an earlier distribution.

## Acceptance Criteria

- **DIS-AC-01:** A valid eligible family receives a successful distribution and a slip.
- **DIS-AC-02:** 1-4 member families receive the small package.
- **DIS-AC-03:** 5-20 member families receive the large package.
- **DIS-AC-04:** Unregistered CNIC returns a clear refusal and no saved change.
- **DIS-AC-05:** Pending `review` families are refused and no saved change occurs.
- **DIS-AC-06:** `not_eligible` families are refused and no saved change occurs.
- **DIS-AC-07:** Invalid distribution dates are refused and no saved change occurs.
- **DIS-AC-08:** A second distribution for the same family and month is refused.
- **DIS-AC-09:** A distribution in a later month is allowed if the family is eligible and stock is sufficient.
- **DIS-AC-10:** Insufficient stock for any one package item refuses the complete distribution.
- **DIS-AC-11:** Failed distributions leave stock, distribution records, and the slip counter unchanged.
- **DIS-AC-12:** Successful distributions reduce all and only required package quantities.
- **DIS-AC-13:** Successful distributions receive a unique sequential `RD-` slip.
- **DIS-AC-14:** Distribution and stock changes survive application reloads together.
- **DIS-AC-15:** Concurrent attempts cannot create two distributions for one family in one month.
- **DIS-AC-16:** Database or transaction failure leaves both stock and distribution data unchanged.
- **DIS-AC-17:** UI and API responses mask CNIC values.
- **DIS-AC-18:** Production distribution writes remain disabled until staff authorization exists.

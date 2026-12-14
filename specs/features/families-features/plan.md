# Families Feature Implementation Plan

## Approach

Implement and test the family rules first, then connect them to the registration interface and persistent data layer. Keep business decisions in `lib/ration-desk.ts`; keep UI and persistence concerns outside that module.

## Data and Rules

- Use the existing `FamilyInput`, `Family`, `Status`, `AREAS`, `maskCnic`, and `createRationDesk` contracts in `lib/ration-desk.ts`; preserve their public names and shapes.
- Validate the complete input before changing desk data.
- Reject duplicate CNICs before inserting a family. Enforce uniqueness in the persistent database as well as in the domain operation to protect against concurrent requests.
- Derive the status from total household income and member count without rounding the calculated per-person amount.
- Do not allow a `review` family to proceed to distribution while review is pending.
- Keep the full CNIC in protected storage only where required for matching; render only `maskCnic` output in user interfaces and responses intended for display.
- Store family data persistently in local SQLite using Node’s built-in `node:sqlite` module. Keep database access in `lib/family-store.ts`, not in `lib/ration-desk.ts`.

## Interface and Access

- Add a family registration form with the six required fields.
- Present field-specific validation errors and a clear duplicate-CNIC message.
- Show the assigned eligibility status after successful registration.
- Apply role authorization on the server, not only by hiding interface controls.
- Keep family self-service disabled until account enrollment and family-to-account linking are designed.
- Disable registration in production until staff sign-in and role authorization are implemented.
- Leave supervisor review decision outcomes unresolved until the client defines their effect on eligibility.

## Suggested Files

Follow the repository’s existing structure and reuse existing components if available:

- `lib/ration-desk.ts` — family validation, duplicate handling, eligibility calculation, and CNIC masking.
- `lib/family-store.ts` — SQLite persistence and database-level CNIC uniqueness.
- `app/` — registration UI and server action.
- `tests/families/` — focused family rule and persistence tests.

The local database file is stored under `data/` by default and is excluded from Git. Node.js 22.5 or later is required for the built-in SQLite API. No database or authentication package was added.

## Test Plan

Add focused Vitest coverage for:

- Valid registration and each required field’s invalid cases.
- CNIC and phone format boundaries; accepted areas only.
- Member counts at 1 and 20, and values outside the allowed range.
- Non-negative whole-number income validation.
- Eligibility boundaries at, below, and above Rs 8,000 and Rs 12,000 per person.
- Duplicate CNIC rejection with no partial state change.
- CNIC masking and ensuring the full value is not displayed.
- Pending `review` cases being blocked from distribution.
- Persistence after reopening the SQLite database.
- Production registration remains disabled until authentication exists; authorization and family self-service tests belong to the later authentication work.

Run the narrow family test file first, then `npm test` and `npm run build` when the feature implementation is complete.

## Dependencies and Open Decisions

- Authentication must provide a trustworthy family-account-to-family-record association before family self-service is enabled.
- The client must define the supervisor review decision and its effect on distribution eligibility.
- This feature must preserve the client’s prohibition on editing and deleting families.
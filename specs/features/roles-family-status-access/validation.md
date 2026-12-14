# Roles and Family Status Access Validation Rules

## Authentication and Provisioning

- Verify valid username/password sign-in creates a session; invalid credentials are rejected.
- Verify public signup is denied.
- Verify protected requests with missing/invalid sessions fail closed.
- Verify first-management bootstrap requires a configured secret of at least 32 characters, rejects a bad token, and prevents a second bootstrap account.
- Verify management can provision staff and supervisors can link a verified family; unauthorized roles cannot.
- Verify temporary-password users can change their password but cannot use other capabilities first.
- Verify no plaintext password, session token, or bootstrap secret is stored or emitted.

## Permission Matrix and Entry Points

Test every capability for volunteer, supervisor, management, and family roles against `specs.md`.
Exercise direct requests, not only hidden UI controls, for:

- family registration, stock mutation, distribution, and report server actions;
- staff account creation, family account linking, and review decisions;
- monthly report CSV route;
- Better Auth signup/login/logout handlers and the initial-management bootstrap route.

Unauthenticated and wrong-role requests must be rejected before persistence or business operations run. Client-submitted role fields must never override the authenticated principal.

## Family Privacy and Status

- Link a fake authenticated account to one made-up registered family.
- Verify status/history is derived from the account link and includes no full CNIC, phone, income, or review reason.
- Verify a second valid family's identifier submitted by a caller does not change which record is returned.
- Verify family views do not mutate family, stock, distribution, review, report, or account data.
- Verify eligible/unserved, eligible/already-served, review, not-eligible, and missing-link cases.
- Verify only masked CNIC values are returned in family status and reports/CSV.

## Review Decisions

- Verify supervisor/management approval sets `eligible`, and rejection with a reason sets `not_eligible`.
- Verify missing rejection reason, invalid decision, non-pending case, duplicate decision, and unauthorized actor do not change state.
- Verify audit data records actor, decision, timestamp, and rejection reason.
- Verify decisions do not change stock, distributions, or slip numbering.

## Persistence and Regression

- Verify family-link uniqueness and valid role/family-link constraints.
- Verify account setup preserves existing operational tables and records.
- Use made-up identities and credentials only.
- Run focused tests first, then `npm test` and `npm run build`.
- Confirm the full test suite and production build pass before marking Phase 5 complete.

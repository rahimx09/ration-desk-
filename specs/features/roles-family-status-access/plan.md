# Roles and Family Status Access Implementation Plan

## Confirmed Decisions

- Use Better Auth username/password sign-in with server-validated sessions.
- Disable public signup. Provision the first management account through a one-time deployment secret; management creates other staff accounts.
- A supervisor verifies a family in person, creates its account link, and shares one-time credentials. Families can read their own details only; they cannot edit them.
- Temporary credentials require a password change at first sign-in. Online recovery is out of scope; handle lost credentials in person.
- Supervisor approval is final and sets status to `eligible`. Rejection is final, requires a reason, and sets status to `not_eligible`.
- Volunteers register families, add stock, and distribute ration.
- Supervisors can perform volunteer operations, review cases, view reports, and link family access; they cannot administer staff roles/accounts.
- Management can perform staff operations, view reports, link family access, and administer staff accounts.
- Family accounts can view only their own status, masked identity, monthly history, and availability.

## Implementation

1. Use Better Auth with Node's SQLite driver, username plugin, server sessions, and disabled public signup.
2. Keep application roles, family links, and temporary-password flags in a separate SQLite authorization table.
3. Add a one-time, bearer-secret-protected endpoint for initial management provisioning. Require a secret of at least 32 characters and remove it after setup.
4. Provision staff and family accounts through server actions. Generate one-time credentials except for the initial management credentials supplied during bootstrap.
5. Centralize role capability checks and resolve the principal from the authenticated session on the server.
6. Gate every existing mutation, report action, and CSV endpoint; render only role-appropriate views.
7. Implement family-scoped status/history using the family link from the principal, never a browser-supplied identity.
8. Implement transactional, final review decisions with actor, timestamp, decision, and rejection reason audit.
9. Keep the public function contracts in `lib/ration-desk.ts` stable; add only the confirmed review decision behavior.
10. Document environment configuration, provisioning, privacy expectations, and account-recovery limitations.
11. Add focused auth, authorization, privacy, route, persistence, and review tests; run the full suite and production build.

## Security and Compatibility Notes

- All protected operations must validate session and permissions server-side. UI controls are not an authorization boundary.
- Missing or invalid session, role, or family link fails closed.
- A family cannot choose another family by submitting an ID or CNIC.
- Passwords are hashed by Better Auth; no credential, token, or secret is logged or committed.
- Preserve existing family, stock, distribution, slip, and report data in the shared SQLite database.
- Use made-up data in tests.

## Completion Checklist

- [x] Better Auth login, logout, session checks, signup denial, and temporary-password change work.
- [x] First-management bootstrap and staff/family account provisioning work.
- [x] Every role-operation pair and direct protected entry point is tested.
- [x] Family data is isolated and private fields remain masked/omitted.
- [x] Supervisor decisions are final, audited, and independent of stock/distribution changes.
- [x] Existing feature tests, full Vitest suite, and production build pass.
- [x] README, environment example, technical stack, validation rules, and roadmap reflect implementation.

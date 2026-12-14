# Neon, Vercel, and Instructor Demo Validation Rules

## PostgreSQL Migration and Persistence

- Run integration tests against an isolated PostgreSQL database, never the instructor assessment database.
- Verify application and Better Auth schemas initialize successfully and can be initialized repeatedly.
- Verify a family, stock update, distribution, review decision, report, and account remain available across separate database connections.
- Verify duplicate family registration and duplicate monthly distribution are rejected by database constraints.
- Verify a failed or insufficient-stock distribution leaves both stock and distribution records unchanged.
- Verify concurrent distribution attempts cannot issue multiple monthly distributions or overdraw stock.
- Verify migration/schema initialization uses the direct database URL and ordinary application queries use the pooled URL.
- Verify deployed behavior does not depend on the local SQLite file or Vercel filesystem persistence.
- Confirm no SQLite records are imported unless an explicit future requirement changes that scope.

## Demo Provisioning and Credentials

- Verify the trusted demo provisioning process can create fabricated families, stock, and accounts for all four roles.
- Verify the family demo account is linked to exactly one fabricated family and cannot access a different family's record.
- Verify demo account credentials remain usable after sign-out/sign-in and do not trigger a mandatory first-login password change.
- Verify ordinary staff and family accounts still require changing temporary passwords.
- Verify provisioning is limited to the dedicated assessment database and is not exposed as an unauthenticated HTTP endpoint.
- Verify the operator-controlled reset restores fabricated demo records and role accounts without affecting another environment.
- Inspect README/instructor instructions to confirm they contain only the public assessment URL and demo login credentials.
- Confirm instructions do not contain database URLs, `BETTER_AUTH_SECRET`, `BOOTSTRAP_MANAGEMENT_SECRET`, or non-demo credentials.

## Vercel Deployment

- Verify Vercel build and deployment complete with environment values configured in the provider, not source control.
- Verify `BETTER_AUTH_URL` matches the canonical HTTPS assessment URL and authentication cookies work in production.
- Bootstrap management once using the temporary secret, confirm success, then remove the secret and redeploy or otherwise ensure it is no longer configured.
- Verify application data remains after a new request and across separate serverless invocations.
- Verify no deployed workflow reads or writes `data/ration-desk.sqlite`.
- Verify provider logs and responses do not disclose secrets, passwords, or full CNIC values.

## Role and User-Flow Smoke Tests

Use the published demo accounts and fabricated identities only:

- Management can sign in, perform allowed staff operations, view reports, and manage accounts.
- Supervisor can review cases, view reports, link family access, and perform volunteer operations, but cannot administer staff accounts.
- Volunteer can register families, add stock, and distribute ration, but cannot use supervisor or management capabilities.
- Family can sign in and view only its linked family's allowed status and history; direct requests for another family are denied.
- Anonymous and wrong-role direct action/API requests are denied, independently of UI controls.
- Verify sign-in, sign-out, forced temporary-password change for normal accounts, and CSV export where authorized.
- Confirm every displayed/exported CNIC is masked.

## Regression and Completion

- Run relevant focused tests, PostgreSQL integration tests, deployed smoke tests, `npm test`, and `npm run build`.
- Record the exact command and outcome for each validation run.
- Do not update the roadmap to complete until all required checks pass.

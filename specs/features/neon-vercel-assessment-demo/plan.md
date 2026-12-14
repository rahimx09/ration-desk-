# Neon, Vercel, and Instructor Demo Implementation Plan

## Confirmed Decisions

- Keep the application on Neon PostgreSQL for persistent application data and Better Auth.
- Start the Neon application database clean. Do not copy records from the local SQLite database unless that scope is explicitly changed.
- Deploy the Next.js application to Vercel and configure credentials through Vercel environment variables, never Git.
- Use a separate assessment deployment/database containing fabricated data only.
- Provide stable instructor logins for management, supervisor, volunteer, and family roles. These are intentionally public demo credentials, not private or operational accounts.
- Never publish database URLs, auth secrets, bootstrap secrets, or credentials for any non-demo environment.
- Keep ordinary provisioned accounts' forced password change behavior unchanged. Only the isolated demo accounts may have stable credentials that do not require a first-login password change.

## Implementation

1. Review the in-progress PostgreSQL changes and preserve unrelated worktree changes. Complete work on the requested feature branch.
2. Verify all production application entry points use PostgreSQL stores and Better Auth; keep SQLite persistence helpers limited to the existing isolated tests.
3. Add PostgreSQL integration coverage against an isolated test database. Cover schema initialization, persistence across connections, constraints, transactional distribution behavior, and relevant authorization flows. Never run these tests against the instructor demo database.
4. Confirm the application schema and Better Auth schema initialize safely on the Neon branch, using the direct connection for schema migrations and the pooled connection for application queries.
5. Add a controlled, repeatable demo-provisioning process that creates fabricated families, stock, and role accounts, including a family account linked to a fabricated family.
6. Ensure demo provisioning is run only by a trusted operator for the dedicated assessment database; do not expose an unauthenticated seed or reset endpoint.
7. Keep stable demo account credentials separate from production secrets. Document the Vercel URL and role-specific demo logins in the README or a clearly linked instructor-access document, marked public and demo-only.
8. Configure and deploy the app on Vercel with the required environment variables. The assessment database already has a seeded management account, so do not configure a bootstrap secret for this deployment.
9. Smoke-test sign-in, permissions, family isolation, persistence, and core workflows on the deployed assessment environment. All four role sign-ins are verified; direct wrong-role/family-isolation requests and deployed write workflows remain to be checked.
10. Connect the repository to Vercel Git integration so future pushes deploy automatically; this is blocked until the Vercel account has a GitHub Login Connection.
11. Update the roadmap only after relevant tests and the production build pass.

## Security and Compatibility Notes

- Never put a Neon connection string, `BETTER_AUTH_SECRET`, `BOOTSTRAP_MANAGEMENT_SECRET`, or any non-demo password in documentation or Git.
- Demo users must have no access to real family or welfare data. Treat all records in the assessment database as fabricated and disposable.
- Public demo credentials allow anyone with the URL to operate the demo. Isolate that database from all other environments and provide a trusted reset/reseed procedure.
- Keep server-side role checks and family identity derivation unchanged. A family account must access only its linked fabricated family.
- Preserve temporary-password enforcement for normal staff and family account provisioning.
- Do not rely on Vercel local filesystem persistence or SQLite for deployed application state.
- Do not mark the feature complete until database-backed tests, role smoke tests, `npm test`, and `npm run build` pass.

## Completion Checklist

- [x] PostgreSQL persistence and authentication are verified against an isolated database.
- [x] PostgreSQL integration tests cover schema, persistence, constraints, and transactional behavior.
- [x] The Neon schema and Better Auth initialization work on the intended assessment branch.
- [x] The assessment deployment uses only fabricated data and has a controlled demo provisioning process.
- [x] Stable instructor credentials exist for management, supervisor, volunteer, and family roles; all four sign-ins work on the deployment.
- [x] Instructor access instructions are documented without exposing infrastructure secrets.
- [x] Vercel production environment configuration and deployment are complete; no bootstrap secret is configured because the management account was pre-seeded.
- [ ] Direct wrong-role/family-isolation requests and deployed write workflows are smoke-tested.
- [ ] GitHub automatic deployments are connected; Vercel currently requires an account-level GitHub Login Connection.
- [x] `npm test` and `npm run build` pass before the roadmap is updated.

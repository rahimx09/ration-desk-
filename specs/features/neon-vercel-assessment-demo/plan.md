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
8. Configure and deploy the app on Vercel with the required environment variables. Bootstrap the initial management account with a one-time secret, then remove that secret after success.
9. Smoke-test sign-in, permissions, family isolation, persistence, and core workflows on the deployed assessment environment.
10. Update the roadmap only after relevant tests and the production build pass.

## Security and Compatibility Notes

- Never put a Neon connection string, `BETTER_AUTH_SECRET`, `BOOTSTRAP_MANAGEMENT_SECRET`, or any non-demo password in documentation or Git.
- Demo users must have no access to real family or welfare data. Treat all records in the assessment database as fabricated and disposable.
- Public demo credentials allow anyone with the URL to operate the demo. Isolate that database from all other environments and provide a trusted reset/reseed procedure.
- Keep server-side role checks and family identity derivation unchanged. A family account must access only its linked fabricated family.
- Preserve temporary-password enforcement for normal staff and family account provisioning.
- Do not rely on Vercel local filesystem persistence or SQLite for deployed application state.
- Do not mark the feature complete until database-backed tests, role smoke tests, `npm test`, and `npm run build` pass.

## Completion Checklist

- [ ] PostgreSQL persistence and authentication are verified against an isolated database.
- [ ] PostgreSQL integration tests cover schema, persistence, constraints, and transactional behavior.
- [ ] The Neon schema and Better Auth initialization work on the intended assessment branch.
- [ ] The assessment deployment uses only fabricated data and has a controlled demo provisioning process.
- [ ] Stable instructor credentials exist for management, supervisor, volunteer, and family roles.
- [ ] Instructor access instructions are documented without exposing infrastructure secrets.
- [ ] Vercel environment configuration and deployment are complete; the bootstrap secret is removed after setup.
- [ ] Each role's deployed access and restrictions are smoke-tested.
- [ ] `npm test` and `npm run build` pass before the roadmap is updated.

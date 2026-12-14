# Neon, Vercel, and Instructor Demo Specification

## Purpose

Finish the SQLite-to-Neon PostgreSQL application migration, deploy Ration Desk to Vercel, and give an instructor straightforward access to an isolated assessment demo with role-specific accounts.

## Current Project State

- Application code has PostgreSQL stores for families, stock, distributions, reports, reviews, family status, and authorization.
- Better Auth is configured to use PostgreSQL in the running application.
- SQLite persistence modules remain for isolated persistence tests.
- The local SQLite database is not copied to Neon; the target Neon application database starts clean.
- Existing tests and a successful build do not by themselves prove PostgreSQL behavior or a live Vercel deployment.

## Database and Runtime Requirements

- All deployed application records and authentication data persist in Neon PostgreSQL.
- Use the pooled `DATABASE_URL` for application queries and the direct `DATABASE_URL_UNPOOLED` for schema migrations.
- Initialize application and Better Auth schemas safely and idempotently.
- Preserve transaction guarantees for distributions, stock changes, and account provisioning.
- Do not use deployed local files or SQLite as the source of truth.
- Automated PostgreSQL integration tests use an isolated test database and must not mutate the instructor demo database.

## Assessment Deployment

- Deploy the Next.js application to Vercel and configure required values in Vercel environment settings:
  - `DATABASE_URL` (pooled)
  - `DATABASE_URL_UNPOOLED` (direct)
  - `BETTER_AUTH_SECRET`
  - `BETTER_AUTH_URL` (the assessment deployment's canonical HTTPS URL)
  - `BOOTSTRAP_MANAGEMENT_SECRET` only during initial management setup
- The initial management account is created through the protected bootstrap flow. Remove the bootstrap secret from the deployment environment after successful setup.
- The assessment deployment uses a dedicated Neon database/branch, isolated from other environments.
- Seed only fabricated families and operational data. Never load real welfare data or personal information.

For the current assessment deployment, the management account was already provisioned by the trusted demo seeder, so `BOOTSTRAP_MANAGEMENT_SECRET` is not configured in Vercel. The production URL is public so instructors can reach the app login without a Vercel account; preview deployments remain protected.

The current deployment was created from the local CLI because Vercel reports that the account needs a GitHub Login Connection before the repository can be linked. Automatic deployments on future pushes remain pending that connection.

## Instructor Accounts and Demo Data

- Provide one stable demo account for each application role: `management`, `supervisor`, `volunteer`, and `family`.
- The family demo account is linked server-side to a fabricated family record; it cannot select another family.
- Stable credentials are for this dedicated public demo only. Their first sign-in must not force a password change that invalidates the published instructor login.
- Normal staff and family accounts created through the application keep their existing temporary-password behavior.
- Provision demo data through a trusted, repeatable process. Do not expose a public unauthenticated seed or database-reset endpoint.
- Put the assessment URL and role-specific demo usernames/passwords in the README or a clearly linked instructor-access document. Label the credentials as public, demo-only, and limited to fabricated data.
- Never document or publish database URLs, provider secrets, bootstrap secrets, or credentials for non-demo environments.
- Provide an operator-controlled way to restore the demo data and credentials if assessment use changes them.

## Authorization and Privacy

- Preserve existing server-side capability enforcement for every page, action, and route.
- Volunteers retain volunteer capabilities only; supervisors retain supervisor capabilities but cannot administer staff accounts; management retains management capabilities.
- Family users can access only their linked fabricated family's approved status and history.
- Do not expose full CNICs in screens, responses, logs, or exports.
- Public demo access is not a security boundary: anyone with the URL and published demo credentials may use the assessment dataset. The dataset must therefore contain no sensitive or real information.

## Acceptance Criteria

- **DEMO-AC-01:** Deployed application records and Better Auth accounts persist in Neon across requests and serverless instances.
- **DEMO-AC-02:** The app uses the pooled URL for regular queries and the direct URL for schema migrations.
- **DEMO-AC-03:** Application and Better Auth schema initialization is safe to repeat and covered by PostgreSQL integration tests.
- **DEMO-AC-04:** PostgreSQL tests verify persistence, database constraints, and atomic distribution/stock behavior without using the assessment database.
- **DEMO-AC-05:** The local SQLite database is not silently imported; the assessment database is seeded only with fabricated records.
- **DEMO-AC-06:** Vercel environment variables are configured securely and no infrastructure secret is committed or documented.
- **DEMO-AC-07:** The initial management account can be bootstrapped once, and the bootstrap secret is removed after setup.
- **DEMO-AC-08:** Instructor instructions provide the deployment URL and stable demo credentials for management, supervisor, volunteer, and family roles.
- **DEMO-AC-09:** Demo account credentials are explicitly marked public/demo-only and are isolated from every non-demo database.
- **DEMO-AC-10:** Demo provisioning and reset are operator-controlled; no public unauthenticated reset or seed endpoint exists.
- **DEMO-AC-11:** Deployed role permissions match the existing permission matrix, and family access remains restricted to its linked record.
- **DEMO-AC-12:** Existing CNIC masking and family privacy requirements remain intact.
- **DEMO-AC-13:** `npm test`, PostgreSQL integration tests, deployed role smoke tests, and `npm run build` pass before completion.

## Out of Scope

- Copying existing local SQLite records into Neon.
- Public signup, password recovery, or changing the normal account provisioning policy.
- Using real families, CNICs, phone numbers, or welfare records in the assessment environment.
- Publishing database credentials or private deployment secrets.
- Building a general-purpose public database reset or seed API.

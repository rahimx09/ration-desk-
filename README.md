# Ration Desk

Ration Desk is a welfare desk application for managing family eligibility, ration inventory, monthly distributions, and operational reports. It replaces paper-based tracking with a persistent record and role-based access for management, supervisors, volunteers, and linked family users.

## Features

- Register families and classify eligibility; cases that need review are held for a supervisor decision.
- Track flour, rice, sugar, oil, and daal stock, with package sizes based on family size and low-stock warnings.
- Distribute ration only to eligible families, once per calendar month, after validating all required stock.
- Record a unique distribution slip and keep stock and distribution writes consistent.
- View monthly totals by area and item, including eligible families not yet served; export CSV.
- Let supervisors and management make final review decisions: approval makes a family eligible; rejection requires a reason and makes the family not eligible.
- Give a linked family account read-only access to that family's masked identity, status, monthly distribution history, and availability.
- Enforce account roles on the server for actions and routes, not only in the interface.

## Roles

| Role | Permissions |
|---|---|
| Volunteer | Register families, view/add stock, and distribute ration. |
| Supervisor | Volunteer permissions, review cases, view reports and CSV exports, and link verified family accounts. Cannot administer staff accounts. |
| Management | All staff operations, reports, family-account linking, and staff-account provisioning. |
| Family | View only the linked family's status and distribution history. No operational or editing access. |

## Instructor Assessment Demo

**Deployment URL:** https://ration-desk-assessment-demo.vercel.app

**Status:** live on Vercel Production with the dedicated Neon assessment database. The site is publicly reachable without a Vercel account, and sign-in has been verified for all four roles.

These are intentionally public, demo-only credentials for an isolated database containing fabricated data. Anyone with them can modify the assessment demo.

| Role | Username | Password |
|---|---|---|
| Management | `demo_manager` | `DemoManager-Assessment-2026!` |
| Supervisor | `demo_supervisor` | `DemoSupervisor-Assessment-2026!` |
| Volunteer | `demo_volunteer` | `DemoVolunteer-Assessment-2026!` |
| Family | `demo_family` | `DemoFamily-Assessment-2026!` |

Never use these credentials with real welfare data. Do not use or publish credentials for any non-demo environment. The old local SQLite demo account is retired and is not an account in Neon.

### Prepare or reset the assessment demo

The seed command requires a dedicated Neon branch named `ration-desk-assessment-demo` and a database named `ration_desk_assessment`. Configure these values locally in ignored `.env.local`; never commit the connection strings:

```text
ASSESSMENT_DEMO_DATABASE_URL=<pooled URL>
ASSESSMENT_DEMO_DATABASE_URL_UNPOOLED=<direct URL>
ASSESSMENT_DEMO_BRANCH=ration-desk-assessment-demo
ASSESSMENT_DEMO_SEED_CONFIRMATION=SEED_ONLY_THE_ISOLATED_PUBLIC_ASSESSMENT_DATABASE
```

For local sign-in, also set `DATABASE_URL` to the same pooled assessment URL and `DATABASE_URL_UNPOOLED` to the same direct assessment URL. The app uses these standard variables for authentication and application queries; the `ASSESSMENT_DEMO_*` variables are only for the seeder. Restart `npm run dev` after changing the URLs. These demo accounts do not exist on the migration database or other environments.

First create the initial management account through `POST /api/bootstrap-management`, using the `demo_manager` username and password above. Keep the bootstrap secret private and remove it after the request succeeds. Then run:

```sh
npm run seed:assessment-demo
```

To restore the synthetic records and demo role accounts after someone changes them, add `ASSESSMENT_DEMO_RESET_CONFIRMATION=I_CONFIRM_RESET_OF_PUBLIC_ASSESSMENT_DEMO` locally and run:

```sh
npm run seed:assessment-demo -- --reset
```

The command refuses other branch/database names, checks that the database contains no non-demo records, and does not provide a public seed or reset endpoint.

## Requirements

- Node.js 22.5 or later.
- npm.
- A Neon PostgreSQL project, or another PostgreSQL server reachable from the app.

## Install and Run

```sh
npm install
npm run dev
```

Set `DATABASE_URL` to the Neon **pooled** connection string, `DATABASE_URL_UNPOOLED` to its **direct** connection string, and `BETTER_AUTH_SECRET` to a random secret of at least 32 characters in `.env.local`. Neon CLI can link an existing project and pull both connection settings; this repository is linked to the `ration-desk-migration-2026-12-14` branch. Then run the commands above and open [http://localhost:3000](http://localhost:3000). The app creates its PostgreSQL tables automatically on the first request, using the direct URL for schema migrations and the pooled URL for normal app traffic.

Neon URLs should use `sslmode=verify-full`. If Neon CLI provides `sslmode=require`, replace it with `verify-full` to keep strict certificate verification and avoid a `pg-connection-string` deprecation warning. Do not use the pooled URL for schema migrations. Do not commit `.env.local`.

## Simple Account Setup

For a fresh non-assessment environment, there are no ready-made usernames or passwords. Set up accounts in this order:

### 1. Create the first management account

Do this once when the app is new:

1. Make a file named `.env.local` in the project folder. Add:

   ```text
   DATABASE_URL=paste-your-neon-pooled-connection-string
   DATABASE_URL_UNPOOLED=paste-your-neon-direct-connection-string
   BETTER_AUTH_SECRET=paste-a-random-secret-at-least-32-characters-long
   BETTER_AUTH_URL=http://localhost:3000
   BOOTSTRAP_MANAGEMENT_SECRET=another-random-secret-at-least-32-characters-long
   ```

   Neon CLI can populate both database URLs for the linked branch. Replace the example text with your own private random secrets. Do not share or commit this file.
2. Start the app with `npm run dev`.
3. Use an API client (such as Postman) to send a `POST` request to `http://localhost:3000/api/bootstrap-management`.
4. Add this request header: `Authorization: Bearer <your BOOTSTRAP_MANAGEMENT_SECRET>`.
5. Set the request body to JSON and enter the management person's details:

   ```json
   {
     "name": "Manager Name",
     "username": "choose_a_username",
     "password": "choose_a_private_password"
   }
   ```

   Choose a password with at least 12 characters. A successful request returns status `201`.
6. Remove the `BOOTSTRAP_MANAGEMENT_SECRET` line from `.env.local` and restart the app. The initial management account has now been created; this setup request cannot be reused.
7. Open `http://localhost:3000` and sign in with the username and password you chose.

For Vercel, add `DATABASE_URL` (the pooled URL), `DATABASE_URL_UNPOOLED` (the direct URL used for schema migrations), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (your production HTTPS URL), and the one-time `BOOTSTRAP_MANAGEMENT_SECRET` to the Production environment. Deploy the app, create the first manager through the bootstrap endpoint, then remove `BOOTSTRAP_MANAGEMENT_SECRET` from Vercel and redeploy. Keep secrets in provider environment settings, never in the repository.

### 2. Create supervisor and volunteer accounts

1. While signed in as management, find **Create staff account** on the home page.
2. Enter the person's name, choose **Supervisor** or **Volunteer**, then submit.
3. Copy the generated username and temporary password immediately. The app shows them only once.
4. Give those credentials privately to that person. They sign in and choose a new password before using the app.
5. Repeat for each staff member. Management can use this same form to create additional managers if needed.

### 3. Create a family account

1. A staff member first registers the family in Ration Desk.
2. A supervisor or management member checks the family's identity in person.
3. They use **Create family status access**, enter the CNIC of that already-registered family, and submit.
4. Copy the generated username and temporary password immediately and give them privately to the family member.
5. The family signs in and changes the temporary password. They can then see only their own status and ration history.

**Keep it simple:** Management creates staff accounts. A supervisor or management creates family access after in-person identity checks. Temporary passwords are shown once, must be changed at first sign-in, and cannot be recovered online. Lost access must be handled in person by management.

## Tests and Build

```sh
npm test
npm run build
```

The PostgreSQL integration test is opt-in and requires a separate, disposable database. Set `RATION_DESK_POSTGRES_TEST_DATABASE_URL` to its pooled URL, `RATION_DESK_POSTGRES_TEST_MIGRATION_DATABASE_URL` to its direct URL, and `RATION_DESK_POSTGRES_TEST_CONFIRMATION=I_CONFIRM_ISOLATED_POSTGRES_TEST_DATABASE`, then run:

```sh
npm test -- tests/postgres/persistence.test.ts
```

## Data and Deployment Notes

- Business rules live in `lib/ration-desk.ts`; PostgreSQL persistence and authentication are kept in separate modules.
- Application persistence and Better Auth now use PostgreSQL, including on Vercel. The existing local SQLite file is left untouched and its records are not copied to Neon.
- `DATABASE_URL` should be Neon’s pooled connection string for application traffic. Use the direct `DATABASE_URL_UNPOOLED` for migrations and administrative operations.
- SQLite persistence modules are retained for isolated persistence tests; the running application uses the PostgreSQL store modules.
- Keep `.env.local` and database credentials out of Git. Use made-up identities and credentials in development and tests.
- CNIC values must remain masked in user-facing screens, responses, and report exports.
- Family-account recovery is not available online; contact management in person.

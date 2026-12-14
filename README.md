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

## Accounts and Credentials

There are **no default usernames or passwords** for any role. Real credentials must not be written into this README, source code, or version control.

| Role | How its account is created | Credential handling |
|---|---|---|
| Management | The first management account is created once through the bootstrap endpoint. The administrator chooses its name, username, and password. | Keep the chosen password private. It is not generated or recoverable by the application. |
| Volunteer | Created by management from the staff account form. | A generated username and temporary password are shown once; the user must change the password at first sign-in. |
| Supervisor | Created by management from the staff account form. | A generated username and temporary password are shown once; the user must change the password at first sign-in. |
| Family | Created by a supervisor or management after verifying the family in person and linking its registered record. | A generated username and temporary password are shared with the family in person; the user must change the password at first sign-in. |

Passwords must be at least 12 characters. Better Auth stores password hashes; the application does not provide online password recovery. Lost credentials must be handled in person by management.

## Requirements

- Node.js 22.5 or later.
- npm.
- A persistent local filesystem for SQLite when running the application.

## Install and Run

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `RATION_DESK_DB_PATH` to use a different SQLite file; otherwise the application uses `data/ration-desk.sqlite`. The database file is ignored by Git and should be backed up securely.

## Authentication Setup

Set these variables in an untracked `.env.local` file for local development or in the deployment's secure environment configuration:

| Variable | Required value |
|---|---|
| `BETTER_AUTH_SECRET` | Random secret of at least 32 characters. |
| `BETTER_AUTH_URL` | Application base URL, such as `http://localhost:3000` locally or the HTTPS deployment URL. |
| `BOOTSTRAP_MANAGEMENT_SECRET` | Random secret of at least 32 characters; needed only to create the first management account. |
| `RATION_DESK_DB_PATH` | Optional SQLite path; defaults to `data/ration-desk.sqlite`. |

Generate independent random secrets locally, for example:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Create the initial management account by sending a `POST` request to `/api/bootstrap-management`, with the configured bootstrap secret as a bearer token. Supply `name`, `username`, and `password` in the JSON body. PowerShell example (replace the placeholders locally):

```powershell
curl.exe --request POST http://localhost:3000/api/bootstrap-management --header "Authorization: Bearer $env:BOOTSTRAP_MANAGEMENT_SECRET" --header "Content-Type: application/json" --data-raw '{"name":"Desk Manager","username":"<CHOOSE_USERNAME>","password":"<CHOOSE_PRIVATE_PASSWORD>"}'
```

Use a private terminal and replace placeholders locally; do not commit real values or paste them into shared logs or chats. Avoid saving the command with real credentials in shell history. Use HTTPS for a deployed setup. After the first successful bootstrap, remove `BOOTSTRAP_MANAGEMENT_SECRET` from the environment. The endpoint only permits one initial management account.

After signing in, management can create volunteer, supervisor, and additional management accounts. Supervisors can create family access after in-person verification. Share generated one-time credentials privately and have each new user change their password immediately.

## Tests and Build

```sh
npm test
npm run build
```

## Data and Deployment Notes

- Business rules live in `lib/ration-desk.ts`; SQLite persistence and authentication are kept in separate modules.
- The current SQLite setup is intended for a single Node.js instance with persistent disk. Multi-instance hosting needs a shared database and a reviewed migration plan.
- Keep database files and `.env.local` out of Git. Use made-up identities and credentials in development and tests.
- CNIC values must remain masked in user-facing screens, responses, and report exports.
- Family-account recovery is not available online; contact management in person.

# Ration Desk Tech Stack

## Application Framework

- **Next.js with App Router:** Provides the web application routes and server capabilities.
- **React:** Builds the desk's interactive screens.
- **TypeScript:** Defines types and catches implementation errors during development and builds.

## Business Rules

- Keep core ration rules in `lib/ration-desk.ts`.
- Do not place React components, browser storage, or database code inside the business-rule module.
- Preserve the existing public function names and input/output contracts used by hidden tests:
  - `maskCnic`
  - `createRationDesk`
  - `registerFamily`
  - `getFamily`
  - `addStock`
  - `getStock`
  - `getLowStockItems`
  - `distribute`
  - `getMonthlyReport`
  - `getData`

## Database

- Use a persistent database for families, stock, distributions, review decisions, and role accounts.
- Use database constraints or transactions for duplicate CNIC prevention and month-based ration limits.
- Use transactions for distributions so stock reduction and distribution/slip creation succeed or fail together.
- A relational database is appropriate because the data has clear relationships and operations need consistency.
- Development database: SQLite using Node.js's built-in `node:sqlite` API. The app requires Node.js 22.5 or later and writes to `data/ration-desk.sqlite` by default. Override the location with `RATION_DESK_DB_PATH`.
- Recommended hosted setup: PostgreSQL on the deployment platform.

The database implementation should not move the existing business rules out of `lib/ration-desk.ts`.
The family feature currently uses local SQLite. The production database and migration approach still need to be selected before deployment.

## Authentication and Authorization

- Implement role-based login for management, supervisors, volunteers, and families.
- Store passwords using a secure password hashing library; never store plain-text passwords.
- Protect routes and server actions on both the UI and server.
- Define permissions per role and keep family access restricted to the authenticated family's own record.
- Mask CNIC values in all views and APIs.
- Until staff authentication is implemented, family registration must remain disabled in production. Do not expose the unauthenticated development form publicly.

The final authentication provider can be selected from a Next.js-compatible library or framework; it must support secure sessions and server-side authorization.

## Styling

- Use the existing Next.js global CSS and React components.
- Keep the interface simple, clear, and suitable for fast desk operations.
- Use clear success and error messages for validation and distribution refusals.
- Display masked CNIC values only.

## Testing

- **Vitest:** Runs unit and integration tests.
- Tests for the business rules belong in `tests/` and should cover all client requirements.
- Test cases should include:
  - CNIC, phone, area, members, and income validation
  - eligibility boundaries
  - duplicate CNICs
  - CNIC masking
  - stock initialization and additions
  - low-stock behavior
  - package quantities
  - duplicate monthly distributions
  - insufficient-stock atomicity
  - monthly report totals and zero-area totals
  - CSV export
  - role authorization

## Commands

- Install dependencies: `npm install`
- Start development: `npm run dev`
- Run tests: `npm test`
- Create a production build: `npm run build`
- Start production locally: `npm start`

## Deployment

- Deploy the Next.js application to a Node.js-compatible hosting platform.
- Store environment variables securely and never commit database credentials or secrets.
- Use HTTPS in production.
- Persist database data; do not rely on browser local storage as the source of truth.
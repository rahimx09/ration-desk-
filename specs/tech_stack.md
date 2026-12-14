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
- Application database: Neon PostgreSQL, accessed through the `pg` driver. Use the pooled `DATABASE_URL` for application queries and the direct `DATABASE_URL_UNPOOLED` for automatic schema migrations and administrative work.
- Application schemas are versioned and initialized on the first server request. Better Auth applies its own PostgreSQL schema migrations during authentication setup.
- SQLite persistence modules remain available to isolate existing persistence tests; the running application uses the PostgreSQL store modules.

The database implementation should not move the existing business rules out of `lib/ration-desk.ts`.
The existing local SQLite database is not copied automatically. New Neon branches start with no Ration Desk families, stock, distributions, or staff accounts; bootstrap the first management account separately.

## Authentication and Authorization

- **Better Auth:** Username/password authentication with server-side sessions and Next.js App Router integration.
- Public signup is disabled. The initial management account is provisioned once through the secret-protected bootstrap endpoint; management creates other staff accounts.
- Supervisors verify families in person and link the account. Temporary credentials are shown once and must be changed at first sign-in.
- Passwords are hashed by Better Auth. Never store or log plain-text passwords, session secrets, or credentials.
- Enforce capabilities in every server action and route handler, not only in the UI.
- Volunteers register families, add stock, and distribute ration. Supervisors can do those tasks plus review cases, view reports, and link family access. Management can perform staff operations, view reports, link family access, and manage staff accounts. Families can view only their own status and history.
- Family identity is derived from the authenticated account link. Mask CNIC values in views and responses.
- `BETTER_AUTH_SECRET` must be at least 32 characters. Set `BETTER_AUTH_URL` to the deployment base URL. Use `BOOTSTRAP_MANAGEMENT_SECRET` only for first setup, then remove it.
- Online account recovery is not implemented. Lost credentials require in-person handling by management.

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
- Set `DATABASE_URL` to the Neon pooled URL and configure Better Auth secrets in the deployment environment.
- Persist application records in PostgreSQL; do not rely on local files or browser storage as the source of truth.
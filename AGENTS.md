# Ration Desk Agent Rules

## 1. About the project
Ration Desk supports welfare desk operations for registering families, managing ration stock, and recording monthly distributions.
Management, supervisors, volunteers, and linked family users have different server-enforced permissions.

## 2. Tech and folders
- Next.js App Router with TypeScript; Vitest tests.
- `app/` contains pages, UI components, server actions, and route handlers.
- `lib/` contains business rules, SQLite persistence, authentication, and authorization helpers.
- `tests/` contains business-rule, persistence, authentication, and route tests.
- `specs/` contains the product mission, technical decisions, roadmap, and feature plans.

## 3. Commands
- Install: `npm install`
- Run the app: `npm run dev`, then open http://localhost:3000
- Run tests: `npm test`
- Check the build: `npm run build`

## 4. How we work
- Read the relevant mission, feature spec, and validation rules before changing behavior.
- Keep changes within the requested feature and preserve existing behavior.
- Do not mark a feature complete until the relevant tests and production build pass.

## 5. Code rules
- Keep business rules in `lib/ration-desk.ts`; keep React, auth, and database code out of it.
- Enforce authentication and role permissions on the server for every action and route.
- Derive family access from the authenticated account, never from client-provided family identity.
- Show masked CNICs only; do not log credentials or secrets.

## 6. Testing rules
- Add focused Vitest coverage for new behavior and authorization boundaries.
- Use made-up identities and credentials only.
- Do not delete or skip tests to make a change pass.
- Run `npm test` and `npm run build` before declaring a feature complete.

## 7. Git rules
- Work on the feature branch requested for the task.
- Do not commit, push, or delete branches unless explicitly requested.
- Preserve unrelated existing worktree changes.

## 8. Safety and data
- Never commit real personal data, passwords, database credentials, or bootstrap secrets.
- Ask before installing packages or deleting files.
- Do not expose a full CNIC in a user-facing response, API response, or export.

## 9. A task is done when
- The requested implementation and directly related documentation are complete.
- Relevant tests, the full test suite, and the production build pass.
- The roadmap is updated only after those checks pass.

## 10. Function names (do not change)
The lead's tests use these names in `lib/ration-desk.ts`.
- Preserve `maskCnic`, `createRationDesk`, `registerFamily`, `getFamily`, `addStock`, `getStock`, `getLowStockItems`, `distribute`, `decideReview`, `getMonthlyReport`, and `getData` inputs and outputs.
- `decideReview(cnic, decision, reason?)` allows a final approval or rejection; rejection requires a reason.
- `lib/ration-desk.ts` holds rules only. No React, localStorage, or database code belongs there.
- If a feature adds a new input, document it here and preserve existing public contracts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

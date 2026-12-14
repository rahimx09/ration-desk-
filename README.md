# Ration Desk

## What it does

Ration Desk is a web app for welfare desk operations. It supports family registration and eligibility review, stock management, ration distribution, monthly reports, role-based staff access, and family status self-service.

## Features
- [x] Feature 1: Families (registration and eligibility)
- [x] Feature 2: Stock
- [x] Feature 3: Distribution day
- [x] Feature 4: Monthly report
- [x] Feature 5: Roles and family status access
- [x] Optional level 2: database (local SQLite)
- [x] Optional level 3: login

## How to run it
```
npm install
npm run dev
```
Use Node.js 22.5 or later, then open http://localhost:3000. Local family records are stored in `data/ration-desk.sqlite`; set `RATION_DESK_DB_PATH` to use another file.

## Authentication setup

Set `BETTER_AUTH_SECRET` to a random secret of at least 32 characters and set `BETTER_AUTH_URL` to the application's base URL. The first management account is created once through `POST /api/bootstrap-management`, using the `BOOTSTRAP_MANAGEMENT_SECRET` bearer token and a JSON body containing `name`, `username`, and `password`. Use HTTPS for deployed setup, then remove `BOOTSTRAP_MANAGEMENT_SECRET` immediately after the endpoint returns success. Do not share the bootstrap request or credentials publicly.

Management can provision staff accounts. A supervisor verifies a family in person before linking the family's account and providing one-time credentials. New accounts must change their temporary password at first sign-in. Lost credentials must be handled in person by management until a dedicated recovery flow is implemented.

## How to run the tests
```
npm test
```

## Current limitations

- Family account recovery is not available online; users should contact management in person.
- SQLite is suitable for a single persistent Node.js deployment. Multi-instance hosting needs a shared database and a reviewed migration plan.

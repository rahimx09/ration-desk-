# Ration Desk

## What it does

Ration Desk is a web app for welfare desk operations. The current implementation supports family registration, eligibility classification, and local SQLite persistence. Staff authentication is not yet configured, so registration is available only in local development.

## Features
- [x] Feature 1: Families (registration and eligibility)
- [ ] Feature 2: Stock
- [ ] Feature 3: Distribution day
- [ ] Feature 4: Monthly report
- [x] Optional level 2: database (local SQLite)
- [ ] Optional level 3: login

## How to run it
```
npm install
npm run dev
```
Use Node.js 22.5 or later, then open http://localhost:3000. Local family records are stored in `data/ration-desk.sqlite`; set `RATION_DESK_DB_PATH` to use another file.

## How to run the tests
```
npm test
```

## Current limitations

- Staff sign-in and role permissions are not implemented. Registration is disabled in production until they are added.
- Family self-service and supervisor review decisions are not implemented.

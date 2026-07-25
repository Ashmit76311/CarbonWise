# CarbonWise

CarbonWise is a full-stack carbon footprint calculator and climate analytics dashboard built to support a polished SDG 13 portfolio project.

This repository demonstrates a complete MVP with:
- a modern TypeScript/Vite frontend,
- a Node.js/Express backend,
- PostgreSQL persistence,
- JWT authentication,
- user-specific footprint history and completed actions,
- data export, analytics, and responsive UI.

## Table of contents

- [Features](#features)
- [Live demo](#live-demo)
- [Tech stack](#tech-stack)
- [Phase roadmap](#phase-roadmap)
- [Getting started](#getting-started)
- [Backend API](#backend-api)
- [Database](#database)
- [Authentication](#authentication)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Future enhancements](#future-enhancements)
- [SDG impact](#sdg-impact)

## Features

- Daily carbon footprint calculator across transport, food, energy, and waste
- Category breakdown, largest emission source detection, and monthly goal tracking
- Interactive custom SVG trend chart and analytics dashboard
- User authentication with email/password and JWT tokens
- PostgreSQL-backed persistence for footprint entries and completed climate actions
- Local persistence fallback for unauthenticated users
- JSON and CSV export of footprint history
- Responsive accessible UI with keyboard support and dark theme toggling
- Server-side auth guard and protected API routes
- Action completion sync and analytics-driven recommendations

## Live demo

> Add your public deployment link here once available.

## Tech stack

- Frontend: Vite, TypeScript, HTML5, CSS3
- Backend: Node.js, Express, JWT authentication, bcrypt password hashing
- Database: PostgreSQL with `pg`
- Testing: Vitest, Playwright
- Local persistence: browser Local Storage for client-side state

## Phase roadmap

1. **Phase 1 — Backend cleanup**
   - Remove duplicate route registration
   - Ensure Express app and API routing are stable

2. **Phase 2 — Authentication UI**
   - Add login/register modal to the client
   - Wire frontend auth state with backend JWT login/register
   - Persist session token in Local Storage

3. **Phase 3 — Backend persistence**
   - Save daily footprint entries per authenticated user
   - Sync completed action IDs with PostgreSQL
   - Support protected routes for entries and action state

4. **Phase 4 — Tests, docs, deployment**
   - Add unit and E2E tests for frontend/backend flows
   - Document install, run, and production workflows
   - Deploy to a live GitHub Pages / Vercel / Heroku production target

## Getting started

### Prerequisites

- Node.js 18+ / npm
- PostgreSQL database
- Optional: Python 3 for report generation and static preview

### Clone repository

```bash
git clone https://github.com/<your-username>/carbonwise.git
cd carbonwise
```

### Install dependencies

```bash
npm install
cd server
npm install
cd ..
```

### Configure environment

Copy the example env file and set your values:

```bash
cd server
copy .env.example .env
```

Then set:

- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — secure random secret for signing tokens
- `PORT` — backend port (default `3001`)
- `EM_API_KEY` — optional emissions.dev API key
- `EM_API_URL` — optional emissions API base URL

### Initialize the database

```bash
cd server
npm run migrate
```

This creates the required tables for users, footprint entries, and completed actions.

### Run locally

From the project root:

```bash
npm run dev
```

Then open the frontend at the Vite development URL.

Alternatively, run the backend separately:

```bash
cd server
npm run dev
```

## Backend API

### Auth routes

- `POST /auth/register` — register a new account
- `POST /auth/login` — login with email and password
- `GET /auth/me` — return current user profile using JWT

### Footprint routes

- `GET /api/entries` — fetch authenticated user entries
- `POST /api/entries` — save or update a daily footprint entry
- `DELETE /api/entries/:id` — delete a saved entry

### Actions routes

- `GET /api/entries/actions` — fetch completed action IDs
- `POST /api/entries/actions` — save completed action IDs

All `/api/entries` routes require JWT authentication.

## Database

The backend uses PostgreSQL with the following core tables:

- `users` — email, password hash, created timestamp
- `footprint_entries` — user-specific daily footprint data
- `completed_actions` — recorded action IDs for user progress tracking

The server also supports upsert logic for daily footprint entries, so the same date can be safely overwritten.

## Authentication

Authentication is implemented with:

- JWT tokens signed in `server/middleware/auth.js`
- Protected routes using `requireAuth`
- Password hashing with `bcryptjs`
- Client token storage in Local Storage
- Auth-aware fetch wrapper in `src/client/utils/api.ts`

The frontend presents a modal login/register experience and shows user status in the top bar.

## Testing

### Frontend unit tests

```bash
npm run test:unit
```

### End-to-end tests

```bash
npm run test:e2e
```

### Backend migration

```bash
cd server
npm run migrate
```

## Project structure

```text
CarbonWise/
  README.md
  package.json
  tsconfig.json
  vite.config.ts
  src/
    client/
      app.ts
      index.html
      components/
      styles/
      utils/
    metrics.ts
  server/
    index.js
    db.js
    migrate.js
    routes/
      auth.js
      entries.js
    middleware/
      auth.js
    package.json
    schema.sql
  e2e/
    playwright.config.js
    tests/
  test/
    metrics.spec.ts
  requirements.txt
  build_report.py
```

## Deployment

A finished CarbonWise deployment should include:

- frontend build served via Vite or static host
- Node.js/Express backend running with `server/index.js`
- PostgreSQL database connected through `DATABASE_URL`
- secure `JWT_SECRET`
- env-based `VITE_API_URL` for production API calls

Recommended deployment platforms:

- Vercel for the frontend
- Render, Fly.io, or Railway for the backend and PostgreSQL database

## Future enhancements

- Add region-specific emissions factor configuration
- Improve goal tracking with weekly and annual projections
- Add social sharing for climate action reports
- Add role-based accounts and saved preferences
- Improve analytics with graphs for category trends and savings
- Add more tests and CI coverage across backend auth flows

## SDG impact

CarbonWise supports United Nations SDG 13 by helping users understand and reduce their daily carbon emissions. The app turns the abstract concept of climate impact into measurable daily behavior and action-based progress.

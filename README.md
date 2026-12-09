# Playing Penguins Primary School

Full-stack web platform for **Playing Penguins Primary School** (Grades RR–7, Mshadza Trust, Phola, Hazyview), including a public school site, 3-step online learner admissions, a role-based Parent/Teacher/Principal portal, real file uploads, and an FAQ/Gemini Parent Assistant.

## Stack

- **Frontend:** React 18 + Vite (`client/`)
- **Backend:** Express + PostgreSQL (`server/`)
- **Tests:** Built-in Node test runner (`node --test`)

## Prerequisites

- Node.js 20+
- PostgreSQL 14+

## Setup

1. Configure `server/.env` (default local config already targets `postgresql://postgres:5432@localhost:5432/playing_penguins_db`).
   Optional: add `GEMINI_API_KEY` in `server/.env` to enable live Gemini responses in the Parent Assistant (falls back automatically to the PostgreSQL `school_faq` matcher when unset).
2. Create the database, apply `server/schema.sql`, and seed demo accounts & records:

```bash
npm run db:setup
npm run db:seed
```

3. Start the backend and frontend in separate terminals:

```bash
npm run dev:server
npm run dev:client
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

## Demo Accounts (Development Only)

All demo accounts use password `Demo1234!`:

| Role | Name | Email |
| :--- | :--- | :--- |
| Principal / Admin | Mrs. Thandi Nkosi | `admin@playingpenguins.co.za` |
| Teacher (Grade 1) | Miss Lerato Mokoena | `grade1@playingpenguins.co.za` |
| Teacher (Grade R) | Mr. Sipho Dlamini | `grader@playingpenguins.co.za` |
| Parent | Mrs. Zanele Khumalo | `parent@demo.co.za` |

> Before going live, remove `client/src/demo.js` (and its demo-bar references), update `client/src/content/schoolInfo.js` with confirmed school contact/banking details, and set `SHOW_PLACEHOLDER_NOTICE = false`.

## Scripts

- `npm run db:setup` — Create `playing_penguins_db` (if missing) and apply schema
- `npm run db:seed` — Seed demo users, learners, homework, fees, admissions, and FAQs (idempotent)
- `npm run build` — Production Vite build for `client/`
- `npm test` — Run client unit tests and server API integration tests

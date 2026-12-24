# Emitrace: carbon emissions management platform

A web app that helps Indian cement plants track emissions intensity against their Carbon Credit Trading Scheme (CCTS) targets. It projects the carbon credits each plant will earn or owe, produces a compliance summary, and keeps a tamper-evident, hash-linked audit trail of every data change.

**Stack:** React 19 + Vite · Node.js + Express 5 · PostgreSQL · email/password and Google sign-in · deploys to Vercel.

## Features

- **Organizations and roles:** each company is its own organization. Admins manage the team and settings, editors enter data, verifiers have read-only access and record sign-offs.
- **Sign-in:** email and password (bcrypt, httpOnly session cookie) and Sign in with Google.
- **Dashboard:** company intensity, projected net credits and their value, monthly chart per plant, emissions by source.
- **Plant data:** monthly figures per plant, corrections, CSV import (all rows or none), undo of the last save.
- **Audit trail:** every save is SHA-256 fingerprinted and chained; the server re-checks the chain and flags any stored value that no longer matches. Monthly Merkle roots are ready to anchor on a blockchain.
- **Compliance report:** per-plant summary, evidence for verifiers, sign-off history, copyable text.
- **Settings:** credit price, exchange rate, emission factors, plants and their targets.

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env          # then set JWT_SECRET (see the comment in the file)

# Start PostgreSQL, either:
npm run db:local              # embedded Postgres, no Docker needed (leave it running in its own terminal)
# or:
docker compose up -d

npm run db:migrate            # create tables
npm run db:seed               # optional: demo organization with sample data
npm run dev                   # API on :3001 and the site on http://localhost:5173
```

Seeded accounts (password `change-me-please`): `admin@example.com`, `editor@example.com`, `verifier@example.com`.

Or create your own organization at http://localhost:5173/register and tick "Start with three sample cement plants".

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (with auto-restart) and Vite dev server together |
| `npm run build` | Production build of the frontend into `dist/` |
| `npm start` | Run the API only (`SERVE_STATIC=true` also serves `dist/`) |
| `npm run db:local` | Embedded local PostgreSQL on port 5433 |
| `npm run db:migrate` | Apply `server/schema.sql` (safe to re-run) |
| `npm run db:seed` | Create the demo organization and three users |
| `npm run lint` | oxlint |

## Deploy to Vercel with managed Postgres

1. **Create a database.** The production database is the Supabase project **CarbonProject** (Mumbai, `ap-south-1`), and its tables are already created. In Supabase, open the project, click **Connect**, and copy the **Transaction pooler** connection string (port 6543), with your database password filled in. Vercel functions are pinned to Mumbai (`bom1`) in `vercel.json`, next to the database.
2. **Create the tables** (already done for CarbonProject; needed only for a new database). From your computer, run once:
   ```bash
   DATABASE_URL="<your production connection string>" npm run db:migrate
   ```
3. **Import the repo** at vercel.com/new. Vercel reads `vercel.json`: it builds the site with Vite and serves `api/index.js` (the Express app) for every `/api/*` request.
4. **Set environment variables** in Project Settings > Environment Variables:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | Production connection string |
   | `JWT_SECRET` | Long random string (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
   | `APP_URL` | Your site URL, for example `https://carbonproject.vercel.app` |
   | `GOOGLE_CLIENT_ID` | From step 5 (optional) |
   | `DEMO_MODE` | `false` for customers, `true` to show the tamper demo to admins |

5. **Google sign-in (optional).** In Google Cloud Console > APIs & Services > Credentials, create an OAuth client ID of type *Web application*. Add your site URL (and `http://localhost:5173` for development) under *Authorized JavaScript origins*. No redirect URI is needed. Put the client ID in `GOOGLE_CLIENT_ID`.
6. **Redeploy** so the variables take effect.

## Project structure

```
api/index.js              Vercel serverless entry, exports the Express app
server/
  app.js                  Express app: security headers, origin check, routes, errors
  auth.js                 sessions (JWT cookie), passwords, roles, Google token check
  db.js                   PostgreSQL pool and transactions
  ledger.js               server-side ledger: append (locked per organization), load, verify
  orgs.js                 organization creation and sample data
  routes/auth.js          /api/auth: register, login, google, logout, me, password
  routes/data.js          /api: workspace, entries, import, revert, verifications, org, plants, demo
  routes/users.js         /api/users: team management (admins)
  schema.sql              tables
  migrate.js, seed.js     database scripts
scripts/dev-db.js         embedded local PostgreSQL
src/
  App.jsx                 routes
  auth.jsx                session context and role helpers
  api.js                  fetch wrapper
  pages/                  Home, Login, Register, AppShell (signed-in layout)
  components/             Dashboard, DataEntry, AuditTrail, Report, Users, Settings, Account, charts
  lib/                    calculations, ledger hashing (shared with the server), formatting
  data/sample.js          field definitions, default factors, sample plants
```

## How it works

**Calculation.** For each plant and month: emissions = clinker × process factor + coal × coal factor + petcoke × petcoke factor + diesel × diesel factor + grid electricity × grid factor. Intensity = emissions ÷ cement produced. Projected credits = (target − year-to-date intensity) × projected annual cement.

**Audit trail.** Each save appends a ledger row with the SHA-256 hash of the values, the previous row's hash and its own hash, inside the same transaction as the data change. The organization row is locked while appending, so the chain never forks. `GET /api/workspace` re-verifies the whole chain and compares every stored entry with its latest recorded hash.

**Security.** Passwords are hashed with bcrypt (cost 12). Sessions are signed JWTs in httpOnly, SameSite=Lax cookies (Secure in production). State-changing requests from other origins are rejected when `APP_URL` is set. Auth endpoints are rate-limited. Every query is scoped to the signed-in user's organization, and roles are re-read from the database on each request.

## Before real customers

- Replace the illustrative emission factors with BEE's official values.
- Set `DEMO_MODE=false`.
- Add email delivery for invitations and password resets.
- Anchor monthly Merkle roots on a permissioned blockchain (for example Hyperledger Besu).
- Add automated tests and a CI workflow.

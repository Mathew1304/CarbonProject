# Notes for Claude Code

- Frontend: React 19 + Vite + react-router, plain JavaScript (JSX). No UI or chart libraries.
- Backend: Express 5 in `server/`, PostgreSQL via `pg` with plain SQL (no ORM). `api/index.js` exports the app for Vercel.
- Schema changes go in `server/schema.sql` and must stay safe to re-run (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).
- Every query must be scoped to `req.user.org_id`. Check roles with `requireRole` on every write route.
- Any change to `entries` must append a ledger record in the same transaction (`appendLedger` in `server/ledger.js`). The only exception is the `DEMO_MODE` tamper route.
- Hashing and calculations live in `src/lib/` and are shared by the browser and the server. Keep them free of React and Node-only APIs.
- Signed-in screens get data from `useOutletContext()` (provided by `src/pages/AppShell.jsx`) and change it through its `actions`.
- Styles are in `src/styles.css` using CSS variables with `light-dark()`.
- Before committing: `npm run lint` and `npm run build`. For an end-to-end check, run `npm run db:local`, `npm run db:migrate`, `npm run db:seed` and `npm run dev`.

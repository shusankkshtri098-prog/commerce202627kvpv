# SHUSANK — 2026–27 Commerce Batch Memory Website

A responsive, dark-premium memory book website made for the 12th Commerce 2026–27 batch at KV Pragati Vihar, backed by Neon Postgres so every visitor sees the shared message wall.

## Files
- `index.html` — page structure and content
- `style.css` — design and responsive layout
- `script.js` — mobile navigation and shared memory wall client
- `server.js` — Node.js HTTP server serving static assets and `/api/memories`
- `db/schema.sql` — Postgres table schema for `memories`
- `db/migrate.js` — idempotent migration script

## Local setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your Neon Postgres connection string.
3. Apply the database schema:
   ```bash
   npm run db:migrate
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open `http://localhost:3000`.

## API
- `GET /api/health` — checks Postgres connectivity
- `GET /api/memories?limit=50&offset=0` — fetches shared memories (newest first)
- `POST /api/memories` — saves `{ name, message }` to Postgres

## Hosting note
- **Vercel:** Configured via `vercel.json`, `scripts/build.js` (outputs static assets into `public/`), and serverless functions in `api/health.js` and `api/memories.js` (using `pg` + `@vercel/functions`). Add `DATABASE_URL` in **Vercel → Project Settings → Environment Variables**.
- **Node.js hosts:** Run `npm start` with `DATABASE_URL` set in environment variables to serve the site and API via `server.js`.
- **GitHub Pages:** Static-only; it cannot execute `server.js` or `api/*`.

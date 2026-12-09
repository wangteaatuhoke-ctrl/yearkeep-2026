# YearKeep 2026 — your year, kept

A year-in-review you build yourself. Add the moments that mattered in 2026 —
shipped, learned, survived, celebrated — save, and share one link. Come back
in 2027: your year is still there, because it lives in **Netlify Database**,
not in your browser.

Built 8 Dec 2026 for **Netlify Unwrapped, Week 2** (Track 2: year in review ·
primitive: Netlify Database).

## Why the database is the product

- Saving writes your recap **and every moment** to managed Postgres through a
  Netlify Function (`POST /api/recaps`).
- The share page (`/r/<slug>`) and the "Recent years, kept" wall read back
  from the database on every visit (`GET /api/recaps`, `GET /api/recaps/:slug`).
- No account needed. The browser that creates a recap gets a one-time edit
  token (only its SHA-256 hash is stored) and is the only one that can delete it.

## Stack

| Piece | What |
|---|---|
| Front end | Vanilla HTML/CSS/JS in `public/` — no build step, no framework |
| API | Netlify Functions in `netlify/functions/` (`recaps.mjs`, `recap.mjs`) |
| Data | Netlify Database via `@netlify/database` (`getDatabase()`), schema in `netlify/database/migrations/` |
| Local dev | `server.mjs` serves the site + the same Function handlers; without `NETLIFY_DB_URL` the data layer (`lib/store.mjs`) falls back to an in-memory store, and the UI labels itself "Local demo mode" |

## Run locally (no account)

```bash
npm install   # only dependency: @netlify/database (also triggers provisioning on Netlify)
npm run dev   # http://localhost:8888
npm test      # smoke test: create → read back → wall → delete-permission checks
```

Local saves are in-memory and vanish on restart. On Netlify they persist.

## Deploy (free plan is enough)

1. Push this folder to a GitHub repo.
2. In Netlify: **Add new site → Import an existing project** → pick the repo.
   Build settings come from `netlify.toml` (publish `public`, functions
   `netlify/functions`) — no build command needed.
3. Deploy. Because `@netlify/database` is in `package.json`, Netlify
   provisions the database and applies the migration automatically.
   `NETLIFY_DB_URL` is injected at runtime; there are no keys to configure.
4. Open the site, save a recap, refresh — it reads back from the database.
   The status line under the hero should read "Live on Netlify Database".

Credit notes (free plan, 300 credits/month): a production deploy is ~15
credits; database compute is 10 credits per compute unit and sleeps after
5 minutes idle on Free. A handful of deploys plus judging traffic fits
comfortably. Do not add a card or buy credits — the hard limit protects you.

## Privacy

Recaps are public by link and listed on the wall. Don't put anything in a
moment you wouldn't post publicly. Drafts autosave only in your browser
until you press **Save & get my link**.

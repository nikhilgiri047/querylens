# Architecture

## Modules

- `src/cli.js` — `serve`, `seed`.
- `src/db.js` — SQLite lifecycle, demo seed, uploads, metadata store.
- `src/engine.js` — algorithms and DB introspection.
- `src/server.js` — HTTP routing, JSON bodies, static assets, security headers.
- `static/app.js` — browser UI state, API calls, rendering, keyboard shortcuts.

## Data flow

1. Browser sends SQL to `/api/query`, `/api/explain`, or `/api/advise`.
2. Server opens (or reuses) the selected SQLite database.
3. Engine runs the statement and returns rows, plan tree, or advice.
4. For advice, candidate indexes are tried in transactions and rolled back.
5. Results are rendered in the browser; history/saved queries persist in
   `data/querylens.db`.

## Storage

- `data/demo.db` — seeded 2000 customers, 300 products, 5000 orders, items, payments.
- `data/querylens.db` — history, saved queries, registered uploads.
- `data/uploads/*` — user-provided SQLite files.

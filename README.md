# QueryLens

**Offline SQLite query workbench.** Run SQL, visualize `EXPLAIN QUERY PLAN` as an animated tree, profile tables, and trial candidate indexes ephemerally — with automatic rollback so the database file is never changed.

![QueryLens dashboard](docs/screenshots/overview.png)

![tests](https://img.shields.io/badge/tests-13%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

One Node process. Zero npm dependencies. Zero network calls.

## World-first capability

**Ephemeral index trials for SQLite.** Infer candidate indexes from a query, create each one inside a transaction, run again and measure the plan, then roll back, and rank the results — without persisting any index.

Comparable tools visualize a plan (DB4S, SQLite Lab, Beekeeper Studio) or suggest indexes (Mongrel), and PostgreSQL tools use hypothetical indexes (`hypopg`). QueryLens brings the trial loop to SQLite files on your own machine. See [`docs/PRIOR_ART.md`](docs/PRIOR_ART.md) and [`docs/DESIGN.md`](docs/DESIGN.md).

## Features

- SQL editor with **Run**, **Explain**, and **Advise** modes.
- EXPLAIN QUERY PLAN rendered as a tree, with scan/search/temp classification.
- Candidate index generation from predicates, joins, GROUP BY, and ORDER BY.
- Ephemeral trials with before/after bytecode and timing, rolled back.
- Table preview and column profiling.
- Saved queries and query history.
- CSV and JSON export.
- Light and dark themes, keyboard shortcuts, 360px layout, strict CSP.

## Quick start

```bash
cd querylens
npm test          # 13 tests, node --test
npm run lint      # syntax check
npm start         # http://127.0.0.1:8130
```

Open a database with **Open .db**, or use the seeded `demo.db`. Then switch to **Explain** and run a query.

Or run with Docker:

```bash
docker compose up --build
```

## Project layout

```
src/        server.js · cli.js · db.js · engine.js
static/     index.html · styles.css · app.js (no CDN, strict CSP)
tests/      engine and API tests
scripts/    benchmark.js
docs/       DESIGN.md · ARCHITECTURE.md · API.md · PRIOR_ART.md · BENCHMARKS.md
```

## Docs

- [`docs/DESIGN.md`](docs/DESIGN.md) — problem, prior art, and trade-offs
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — engine and UI modules
- [`docs/API.md`](docs/API.md) — HTTP endpoints
- [`docs/PRIOR_ART.md`](docs/PRIOR_ART.md) — what exists and where the gap is
- [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) — measured numbers and method

## License

MIT — see [LICENSE](LICENSE).

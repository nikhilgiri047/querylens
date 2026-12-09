# QueryLens

**Offline SQLite query workbench.** Run SQL, visualize `EXPLAIN QUERY PLAN` as an
animated tree, profile tables, and trial candidate indexes ephemerally — with
automatic rollback so the database file is never changed. One Node process, zero
network, zero dependencies.

```
$ querylens serve
# open http://127.0.0.1:8130
```

## World-first

Ephemeral index trials for SQLite: infer candidate indexes from a query, create
each one inside a transaction, re-run and measure the plan, then roll back, and
rank the results — without persisting any index. Comparable tools visualize a plan
(DB4S, SQLite Lab, Beekeeper Studio) or suggest indexes (Mongrel), and PostgreSQL
tools use hypothetical indexes (`hypopg`); QueryLens brings the trial loop to
SQLite files on your own machine. See `docs/PRIOR_ART.md` and `docs/DESIGN.md`.

## Quickstart

```bash
cd querylens
npm test          # 13 tests
npm run lint      # node --check
npm start         # http://127.0.0.1:8130
```

Open a database with **Open .db**, or use the seeded `demo.db`.

## Features

- SQL editor with Run / Explain / Advise modes.
- EXPLAIN QUERY PLAN rendered as a tree with scan/search/temp classification.
- Candidate index generation from predicates, joins, GROUP BY, ORDER BY.
- Ephemeral trials with before/after bytecode and timing, rolled back.
- Table preview and column profiling.
- Saved queries and query history.
- CSV/JSON export.
- Light/dark themes, keyboard shortcuts, 360px layout, strict CSP.

## Docker

```bash
docker compose up --build
```

## Docs

- `docs/DESIGN.md`
- `docs/ARCHITECTURE.md`
- `docs/API.md`
- `docs/PRIOR_ART.md`
- `docs/BENCHMARKS.md`

## License

MIT.

# Design

## Problem

SQLite is everywhere in local development, embedded apps, tests, and small services,
but its query plans are usually inspected by reading `EXPLAIN QUERY PLAN` text or by
creating and dropping real indexes by hand. That is slow and risky: a bad index is
easy to leave behind, and comparing plans means juggling SQL snippets.

## World-first capability

**Ephemeral index trials for SQLite.** QueryLens takes a query, infers candidate
indexes from its predicates, joins, GROUP BY and ORDER BY, then for each candidate:

1. records the base plan (EXPLAIN QUERY PLAN tree, bytecode instruction count,
   measured execution time);
2. opens a transaction, creates the candidate index, re-runs EXPLAIN QUERY PLAN and
   the query, and measures again;
3. rolls the transaction back so the database file is byte-identical to before.

The result is a ranked before/after report with the best candidate and the exact
`CREATE INDEX` statement to run, if the user wants to keep it. No index is ever
persisted by the advisor.

This is scoped honestly: SQLite has no hypothetical-index extension, so QueryLens
uses real (transactional, rolled-back) index creation. On a very large database a
trial can take as long as a real `CREATE INDEX`; trials are capped at 12 candidates
and run one at a time. The measured numbers are for the specific query and data
distribution, not a general guarantee.

## Architecture

- `src/db.js` — data directory, SQLite open/cache, demo database seeding, upload
  validation, app-level metadata (history, saved queries, registered databases).
- `src/engine.js` — SQL safety classification, query execution, EXPLAIN QUERY PLAN
  parsing/tree building, schema introspection, table profiling, candidate inference,
  ephemeral trials, advice ranking.
- `src/server.js` — HTTP API and static file serving with strict CSP.
- `static/` — three-pane UI (schema browser, SQL editor/results, plan/advisor).

## Safety

- SQL is classified by first keyword. Read statements run directly; write/DDL
  statements require `allowWrites=true`.
- Only one statement per request (semicolons rejected).
- Uploaded files are validated by opening them as SQLite before registration.
- Index trials run inside `BEGIN ... ROLLBACK`; the database file is not modified.
- No network access; no CDN; strict CSP.

## Research inputs

See `docs/PRIOR_ART.md` for citations. SQLite planner behaviour:
- `EXPLAIN QUERY PLAN` and the query planner: https://www.sqlite.org/eqp.html
- How indexing works: https://www.sqlite.org/queryplanner.html
- Next-generation query planner: https://www.sqlite.org/queryplanner-ng.html

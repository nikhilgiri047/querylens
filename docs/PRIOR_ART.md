# Prior art

QueryLens is an offline SQLite query workbench. Leading comparable tools and the gaps
QueryLens targets:

- DB Browser for SQLite (DB4S) — full SQLite GUI: browse/edit tables, run SQL, inspect
  schema, create indexes, import/export. Gap: no interactive EXPLAIN QUERY PLAN tree
  annotation and no what-if index trials. (sqlitebrowser.org)
- SQLite Lab / "SQLite Query Plan Explorer" — browser tool that renders EXPLAIN QUERY
  PLAN as a hierarchy with plain-language explanations. Gap: works on a single pasted
  query/DB in the browser; no candidate generation or ephemeral index trials.
  (sqlitelab.com/query-plan)
- Simon Willison "SQLite Query Explainer" — runs SQL in the browser via Pyodide and
  annotates EXPLAIN and EXPLAIN QUERY PLAN output. Gap: educational single-query tool;
  no schema browser, history, or index advice. (tools.simonwillison.net/sqlite-query-explainer)
- Beekeeper Studio "Explain Visualizer" plugin — interactive EXPLAIN diagrams for
  PostgreSQL/MySQL/MariaDB/SQLite. Gap: visualizes a plan; does not generate or test
  candidate indexes. (beekeeperstudio.io/plugins/explain-visualizer)
- Mongrel index advisor — turns EXPLAIN QUERY PLAN into CREATE INDEX suggestions for
  SQLite. Gap: suggestions only; no ephemeral trial or before/after comparison.
  (visorcraft.com/sqlite)
- PostgreSQL `hypopg` + tools (pganalyze, Postgres MCP Pro, Seqora) — hypothetical
  indexes for PostgreSQL: test an index without creating it. Gap: PostgreSQL-only;
  SQLite has no hypothetical-index extension, so SQLite users must create/drop real
  indexes by hand. (postgresql.org/about/news; pganalyze.com)
- SQL Server Database Engine Tuning Advisor / Oracle SQL Tuning Advisor — workload
  index recommendations. Gap: server-side, enterprise, not an offline SQLite tool.

## What the state of the art does and why we differ

The strongest SQLite-specific tools visualize a plan or suggest an index, but none
combine (a) candidate index generation from the query text, (b) an ephemeral trial
that creates the index inside a transaction, re-runs EXPLAIN QUERY PLAN and the query,
and rolls the change back, and (c) a ranked before/after report — all without leaving
the local machine or persisting changes. QueryLens adds that loop and scopes it to
SQLite files the user already has.

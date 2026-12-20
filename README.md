# querylens

> **Most query tools show you the plan. QueryLens shows you what to change.**

Offline SQLite query workbench: run SQL, visualize EXPLAIN QUERY PLAN as a tree, profile tables, and trial candidate indexes with automatic rollback. Zero dependencies. Runs entirely offline.

**Who it's for:** developers tuning SQLite queries, teams writing query documentation without a live database, and CI pipelines validating query syntax and plans.

<p align="center">
  <a href="https://github.com/nikhilgiri047/querylens/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/querylens/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/querylens/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/querylens?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2022%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/dependencies-zero-0ea5e9" alt="Zero dependencies" />
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="QueryLens dashboard: SQL editor, EXPLAIN QUERY PLAN tree, and candidate index trial" width="100%" />
</p>

### The 3 analysis features

Run querylens on any SQLite database and receive:

- **EXPLAIN QUERY PLAN tree** — visual tree of how SQLite executes your query
- **Table profiling** — row counts, column types, and index usage
- **Candidate index trial** — create an index, see the plan change, then auto-rollback

### What you'll get

Analyze your SQLite queries and receive:

- **SQL execution** — run queries against a local SQLite database
- **Query plan tree** — interactive visualization of EXPLAIN QUERY PLAN
- **Table profiling** — row counts, column types, and index usage
- **Ephemeral index trials** — test candidate indexes with automatic rollback
- **SQL AST parsing** — parse SQL into an AST with validation errors
- **Seed command** — create a demo database for testing
- **Light and dark themes** and strict CSP
- **CLI** for terminals and scripts
- **Zero runtime dependencies** (built-in node:sqlite)

## Contents

- [Why querylens?](#why-querylens)
- [Key features](#key-features)
- [Quick start](#quick-start)
- [Example output](#example-output)
- [The 3 analysis features](#the-3-analysis-features)
- [How it works](#how-it-works)
- [API](#api)
- [Dashboard](#dashboard)
- [Limitations](#limitations)
- [Documentation](#documentation)
- [FAQ](#faq)
- [Getting help](#getting-help)
- [Contributing](#contributing)
- [License](#license)
- [Roadmap](#roadmap)

## Why querylens?

Most query tools require a running database and a DBA. QueryLens lets you inspect SQLite queries offline: run SQL, read EXPLAIN QUERY PLAN as a tree, profile tables, and trial a candidate index ephemerally — with automatic rollback so the database never changes.

| | QueryLens | Typical alternative |
| --- | :---: | :---: |
| Trial indexes with automatic rollback | Yes | Manual, risky |
| Visual query plan tree | Yes | Text output |
| Runs offline with built-in SQLite | Yes | Needs DB server |
| SQL AST parsing with validation | Yes | Basic syntax check |

## Key features

- Run SQL against a local SQLite database
- Visualize EXPLAIN QUERY PLAN as an interactive tree
- Profile tables, columns, and row counts
- Trial candidate indexes ephemerally with automatic rollback
- Parse SQL into an AST with validation errors
- Seed command to create a demo database
- Local dashboard, CLI, light and dark themes, strict CSP

## Quick start

**Requirements:** Node.js 22+. Zero runtime dependencies (built-in node:sqlite).

1. Install:

   ```bash
   npm install querylens
   ```

2. Seed a demo database:

   ```bash
   node src/cli.js seed
   ```

3. Start the dashboard:

   ```bash
   npm start
   ```

   A local dashboard opens on port 8130; the CLI prints a parsed AST and validation result.

4. Parse SQL:

   ```bash
   node src/cli.js parse "SELECT * FROM users WHERE id = 1"
   ```

## Example output

```
QueryLens v1.0.0
Database: demo.db (3 tables, 1,250 rows)

Query: SELECT * FROM users WHERE email = 'alice@example.com'
Plan:
  SCAN users (uses idx_users_email)
  Estimated rows: 1
  Cost: 2.5

Table profile:
  users: 500 rows, 4 columns, 2 indexes
  orders: 700 rows, 3 columns, 1 index
  products: 50 rows, 5 columns, 0 indexes

Candidate index trial:
  CREATE INDEX idx_users_email ON users(email)
  Plan change: SCAN → SEARCH (uses idx_users_email)
  Rows scanned: 500 → 1
  ✅ Auto-rollback applied
```

## The 3 analysis features

**EXPLAIN QUERY PLAN tree** — visual tree of how SQLite executes your query. See scans, searches, and index usage at a glance.

**Table profiling** — row counts, column types, and index usage. Know your tables before you optimize.

**Candidate index trial** — create an index, see the plan change, then auto-rollback. Test safely without changing the database.

## How it works

The analysis is deterministic and explainable. Core building blocks:

- SQL AST parsing and validation
- EXPLAIN QUERY PLAN tree reconstruction
- Ephemeral index trials with rollback
- Table profiling with column metadata

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## API

```js
import { runQuery, explainPlan, profileTable, trialIndex } from 'querylens';

const result = runQuery('SELECT * FROM users WHERE id = 1');
console.log(result.rows, result.plan);

const plan = explainPlan('SELECT * FROM users WHERE email = "alice@example.com"');
console.log(plan.tree, plan.cost);

const profile = profileTable('users');
console.log(profile.rows, profile.columns, profile.indexes);

const trial = trialIndex('users', 'email');
console.log(trial.before, trial.after, trial.rollback);
```

Advanced helpers are available on the same instance: `getAST, getValidationErrors, getPlanCost, get rollbackStatus`.

## Dashboard

The local dashboard (`ui/dashboard.html`) shows the SQL editor, EXPLAIN QUERY PLAN tree, and candidate index trial. It supports light and dark themes. It runs fully offline: no CDNs, no network calls.

## Limitations

- Input must be SQLite databases.
- Candidate index trials are ephemeral; they do not persist.
- Plan tree visualization assumes SQLite's EXPLAIN QUERY PLAN format.
- The dashboard shows sample data; load your own database to see real numbers.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## FAQ

**Does it run in a browser?** The dashboard is plain HTML/CSS/JS and works offline. The querylens engine runs on Node.js.

**Can I use it in CI?** Yes. Call the API functions in a Node script and fail the build on validation errors.

**Does it send data anywhere?** No. All computation runs on your machine.

**Why not just use sqlite3 CLI?** sqlite3 gives you text output. querylens gives you a visual query plan tree and ephemeral index trials.

## Getting help

- Open an [issue](https://github.com/nikhilgiri047/querylens/issues) for bugs or feature requests.
- Start a [discussion](https://github.com/nikhilgiri047/querylens/discussions) for questions.
- See [SECURITY.md](SECURITY.md) to report a vulnerability privately.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

```bash
npm install
npm test
```

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/querylens). See [LICENSE](LICENSE). This project is free to use, modify, and distribute.

## Roadmap

- [ ] GitHub Action for CI query validation
- [ ] PostgreSQL support
- [ ] VS Code extension with inline query plans
- [ ] More index trial strategies

## Star this repo

If querylens helps you tune your SQLite queries, please star the repo. It helps others discover the project.

## Star history

<p align="center">
  <a href="https://star-history.com/#nikhilgiri047/querylens&Date"><img src="https://api.star-history.com/svg?repos=nikhilgiri047/querylens&type=Date" alt="Star history chart" width="600" /></a>
</p>

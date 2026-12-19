<div align="center">
  <img src="docs/banner.svg" alt="QueryLens banner" width="100%" />
</div>

<p align="center">
  <a href="https://github.com/nikhilgiri047/querylens/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/querylens/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/querylens/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/querylens?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2022%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+" />
  <a href="https://github.com/nikhilgiri047/querylens/stargazers"><img src="https://img.shields.io/github/stars/nikhilgiri047/querylens?style=social" alt="GitHub stars" /></a>
</p>

<h3 align="center">Run SQL, visualize EXPLAIN QUERY PLAN, and test indexes — then roll everything back.</h3>

<p align="center">Offline SQLite query workbench: run SQL, visualize EXPLAIN QUERY PLAN as a tree, profile tables, and trial candidate indexes with automatic rollback.</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#key-features"><strong>Features</strong></a> &middot;
  <a href="#how-it-works"><strong>How it works</strong></a> &middot;
  <a href="https://github.com/nikhilgiri047/querylens/discussions"><strong>Discussions</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="QueryLens dashboard" width="100%" />
</p>

## Why QueryLens?

Most query tools require a running database and a DBA. QueryLens lets you inspect SQLite queries offline: run SQL, read EXPLAIN QUERY PLAN as a tree, profile tables, and trial a candidate index ephemerally — with automatic rollback so the database never changes.

| | QueryLens | Typical alternative |
| --- | :---: | :---: |
| Trial indexes with automatic rollback | Yes | Manual, risky |
| Visual query plan tree | Yes | Text output |
| Runs offline with built-in SQLite | Yes | Needs DB server |

## Who it's for

- Developers tuning SQLite queries
- Teams writing query documentation without a live database
- CI pipelines validating query syntax and plans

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

```bash
npm install
npm start
node src/cli.js parse "SELECT * FROM users WHERE id = 1"
```

A local dashboard opens on port 8130; the CLI prints a parsed AST and validation result.

## Usage

```bash
node src/cli.js serve --port 8130
node src/cli.js seed
```

## How it works

The analysis is deterministic and explainable. Core building blocks:

- SQL AST parsing and validation
- EXPLAIN QUERY PLAN tree reconstruction
- Ephemeral index trials with rollback

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/querylens). See [LICENSE](LICENSE).

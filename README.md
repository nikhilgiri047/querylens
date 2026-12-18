# QueryLens

Offline query language analyzer. Built for developers who need to parse, validate, and explain SQL-like queries without running them against a database.

![tests](https://img.shields.io/badge-tests-?%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

Offline query language analyzer. Parse SQL-like queries, validate syntax, and explain query plans — all without connecting to a database engine.

## Quickstart

```bash
npm install
npm start
# or: node src/cli.js parse "SELECT * FROM users WHERE id = 1"
```

Expected: a parsed result showing AST, validation errors, or query plan explanation.

## Why it exists

Most query tools require a running database. QueryLens lets you analyze queries offline — before you deploy, in CI, or when you can't access the database. Great for linting, documentation, and learning how queries work.

## Who it's for

- Developers linting SQL before committing
- Teams writing query documentation without running queries
- CI pipelines validating query syntax
- Anyone who needs offline query analysis

## Key features

- Parse SQL-like queries into AST
- Validate syntax with clear error messages
- Explain query plans and structure
- Support SELECT, INSERT, UPDATE, DELETE statements
- Light and dark themes, strict CSP, no CDNs

## Badges

![tests](https://img.shields.io/badge/tests-?%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

## Documentation

- `docs/` — query syntax reference, AST guide, plan explanation

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).


## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nikhilgiri047/querylens&type=Date)](https://star-history.com/#nikhilgiri047/querylens&Date)

## License

MIT
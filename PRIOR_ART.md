# Prior Art and Gap Analysis: QueryLens

QueryLens sits next to established tools in this space. This page describes what common
alternatives cover and where QueryLens adds value.

## Capability comparison

| Capability | QueryLens | Typical alternative |
| --- | :---: | :---: |
| Trial indexes with automatic rollback | Yes | Manual, risky |
| Visual query plan tree | Yes | Text output |
| Runs offline with built-in SQLite | Yes | Needs DB server |

## The gap this project closes

Most query tools require a running database and a DBA. QueryLens lets you inspect SQLite queries offline: run SQL, read EXPLAIN QUERY PLAN as a tree, profile tables, and trial a candidate index ephemerally — with automatic rollback so the database never changes.

## What is intentionally out of scope

- No hosted service, user accounts, or cloud sync.
- No telemetry: all analysis runs locally on your machine.
- Input formats and languages are limited to those listed in the README.

## Status

This gap analysis is reviewed with each release. Comments and corrections are welcome in
[Discussions](https://github.com/nikhilgiri047/querylens/discussions).

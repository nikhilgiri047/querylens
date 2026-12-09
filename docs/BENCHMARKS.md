# Benchmarks

Machine: Windows 11 (MINGW64), Node v22.23.2, x64, 8 logical CPUs.
Database: seeded demo.db (2000 customers, 300 products, 5000 orders, ~22k order items).

Query measured:
`SELECT customer_id, count(*) AS n, sum(total) AS s FROM orders WHERE status = 'paid' GROUP BY customer_id ORDER BY s DESC LIMIT 20`

| Metric | Value |
|---|---:|
| Median (20 runs) | 1.343 ms |
| Mean | 1.389 ms |
| Min | 1.107 ms |
| Max | 1.827 ms |
| Full advise() call | 15.657 ms (3 candidates) |

Method: `scripts/benchmark.js` uses `performance.now()` around `runQuery` and `advise`;
one warm-up run first. Numbers are for this machine and data set; not a claim about
other hardware.

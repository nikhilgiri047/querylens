# API

Base path `/api`. JSON request/response.

- `GET /api/health` — `{ status, version }`
- `GET /api/dbs` — list databases.
- `POST /api/dbs/upload` — `{ name, dataBase64 }` → registered database.
- `DELETE /api/dbs/:id` — delete uploaded database.
- `GET /api/dbs/:id/schema` — tables, columns, indexes, foreign keys, row counts.
- `GET /api/dbs/:id/tables/:table?limit=&offset=` — preview rows.
- `GET /api/dbs/:id/profile?table=` — column profiles.
- `POST /api/query` — `{ dbId, sql, limit?, allowWrites? }` → rows + timing.
- `POST /api/explain` — `{ dbId, sql }` → `{ rows, plan, bytecodeCount }`.
- `POST /api/advise` — `{ dbId, sql }` → base plan, candidates, trials, recommendation.
- `POST /api/trial` — `{ dbId, sql, indexSql }` → before/after trial.
- `GET/DELETE /api/history`
- `GET/POST/DELETE /api/saved`

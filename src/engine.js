import crypto from 'node:crypto';

export function classifySql(sql) {
  const raw = String(sql || '').trim();
  if (!raw) throw new Error('empty SQL');
  // strip a single trailing semicolon
  const statement = raw.endsWith(';') ? raw.slice(0, -1).trim() : raw;
  if (!statement) throw new Error('empty SQL');
  // reject multiple statements
  if (statement.includes(';')) throw new Error('multiple statements are not allowed');
  const first = statement.split(/\s+/)[0].toUpperCase();
  const safeRead = ['SELECT', 'WITH', 'EXPLAIN', 'PRAGMA', 'VALUES'].includes(first);
  const isWrite = ['INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'REINDEX', 'VACUUM', 'ATTACH', 'DETACH', 'REPLACE'].includes(first);
  return { statement, first, safeRead, isWrite };
}

export function buildPlanTree(rows) {
  const nodes = rows.map(r => ({
    id: r.id,
    parent: r.parent,
    detail: r.detail,
    notused: r.notused,
    children: [],
    scanType: classifyScan(r.detail),
    estimatedRows: parseRows(r.detail)
  }));
  const byId = new Map(nodes.map(n => [n.id, n]));
  const roots = [];
  for (const n of nodes) {
    const parent = byId.get(n.parent);
    if (parent && n.parent !== 0 && n.parent !== n.id) parent.children.push(n);
    else roots.push(n);
  }
  if (roots.length === 0 && nodes.length) roots.push(nodes[0]);
  return { roots, nodes, flat: nodes };
}

function classifyScan(detail) {
  const d = String(detail || '').toUpperCase();
  if (d.startsWith('SCAN')) return 'scan';
  if (d.startsWith('SEARCH')) return 'search';
  if (d.includes('TEMP B-TREE')) return 'temp';
  if (d.includes('USE TEMP')) return 'temp';
  return 'other';
}

function parseRows(detail) {
  const m = String(detail || '').match(/~\s*(\d+)\s*rows?/i) || String(detail || '').match(/(\d+)\s*rows/i);
  return m ? Number(m[1]) : null;
}

export function eqpRows(db, sql) {
  const { statement } = classifySql(sql);
  const q = /^\s*EXPLAIN\s+QUERY\s+PLAN/i.test(statement) ? statement : `EXPLAIN QUERY PLAN ${statement}`;
  return db.prepare(q).all();
}

export function bytecodeCount(db, sql) {
  try {
    const { statement } = classifySql(sql);
    const q = /^\s*EXPLAIN\b/i.test(statement) ? statement : `EXPLAIN ${statement}`;
    return db.prepare(q).all().length;
  } catch {
    return null;
  }
}

export function runQuery(db, sql, { limit = 200, allowWrites = false } = {}) {
  const { statement, safeRead, isWrite } = classifySql(sql);
  if (isWrite && !allowWrites) throw new Error('write statements require allowWrites=true');
  const started = performance.now();
  const stmt = db.prepare(statement);
  let rows = [];
  let columns = [];
  if (safeRead || !isWrite) {
    const all = stmt.all();
    rows = all.slice(0, Math.min(limit, 5000));
    columns = all.length ? Object.keys(all[0]) : (stmt.columns ? stmt.columns().map(c => c.name) : []);
  } else {
    const info = stmt.run();
    rows = [{ changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) }];
    columns = ['changes', 'lastInsertRowid'];
  }
  const durationMs = performance.now() - started;
  return { columns, rows, rowCount: rows.length, durationMs, bytecodeCount: bytecodeCount(db, statement) };
}

export function schemaInfo(db) {
  const tables = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const views = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='view' ORDER BY name").all();
  const out = [];
  for (const t of tables) {
    const cols = db.prepare(`PRAGMA table_info(${quoteIdent(t.name)})`).all();
    const idxs = db.prepare(`PRAGMA index_list(${quoteIdent(t.name)})`).all();
    const indexes = idxs.map(ix => ({
      name: ix.name,
      unique: !!ix.unique,
      origin: ix.origin,
      columns: db.prepare(`PRAGMA index_info(${quoteIdent(ix.name)})`).all().map(c => c.name)
    }));
    const fk = db.prepare(`PRAGMA foreign_key_list(${quoteIdent(t.name)})`).all();
    let rowCount = null;
    try { rowCount = db.prepare(`SELECT count(*) AS c FROM ${quoteIdent(t.name)}`).get().c; } catch {}
    out.push({
      name: t.name,
      sql: t.sql,
      columns: cols.map(c => ({ name: c.name, type: c.type, notnull: !!c.notnull, pk: !!c.pk, dflt: c.dflt_value })),
      indexes,
      foreignKeys: fk,
      rowCount
    });
  }
  return { tables: out, views: views.map(v => ({ name: v.name, sql: v.sql })) };
}

export function profileTable(db, tableName, limitCols = 24) {
  const info = schemaInfo(db);
  const table = info.tables.find(t => t.name === tableName);
  if (!table) throw new Error('table not found');
  const cols = table.columns.slice(0, limitCols);
  const profiles = [];
  for (const c of cols) {
    const q = `SELECT count(*) AS n, count(${quoteIdent(c.name)}) AS nonnull, count(DISTINCT ${quoteIdent(c.name)}) AS distinct_count, min(${quoteIdent(c.name)}) AS minv, max(${quoteIdent(c.name)}) AS maxv FROM ${quoteIdent(tableName)}`;
    try {
      const r = db.prepare(q).get();
      profiles.push({ column: c.name, type: c.type, rows: r.n, nonNull: r.nonnull, nulls: r.n - r.nonnull, distinct: r.distinct_count, min: r.minv, max: r.maxv });
    } catch (e) {
      profiles.push({ column: c.name, type: c.type, error: e.message });
    }
  }
  return { table: tableName, rowCount: table.rowCount, profiles };
}

export function candidateIndexes(sql, db) {
  const { statement } = classifySql(sql);
  const schema = schemaInfo(db);
  const tableNames = schema.tables.map(t => t.name);
  const tablesInQuery = tableNames.filter(t => new RegExp(`\\b${escapeRegex(t)}\\b`, 'i').test(statement));
  // fallback: if none detected, use all tables
  const targetTables = tablesInQuery.length ? tablesInQuery : tableNames;

  const eqCols = new Set();
  const rangeCols = new Set();
  const orderCols = new Set();
  const groupCols = new Set();
  const joinCols = new Set();

  // equality predicates col = (not col = col join handled separately)
  for (const m of statement.matchAll(/\b([A-Za-z_]\w*)\s*=\s*[^=]/g)) {
    eqCols.add(m[1]);
  }
  // join predicates a.col = b.col
  for (const m of statement.matchAll(/\bON\s+(?:\w+\.)?([A-Za-z_]\w*)\s*=\s*(?:\w+\.)?([A-Za-z_]\w*)/gi)) {
    joinCols.add(m[1]); joinCols.add(m[2]);
  }
  for (const m of statement.matchAll(/\b([A-Za-z_]\w*)\s*(?:>=|<=|>|<)\b/g)) {
    rangeCols.add(m[1]);
  }
  for (const m of statement.matchAll(/\bBETWEEN\s+/gi)) {}
  // BETWEEN col
  for (const m of statement.matchAll(/\b([A-Za-z_]\w*)\s+BETWEEN\b/gi)) rangeCols.add(m[1]);

  const orderMatch = statement.match(/\bORDER\s+BY\s+(.+?)(?:\bLIMIT\b|\bOFFSET\b|$)/i);
  if (orderMatch) for (const part of orderMatch[1].split(',')) {
    const c = part.trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_]/g, '');
    if (c) orderCols.add(c);
  }
  const groupMatch = statement.match(/\bGROUP\s+BY\s+(.+?)(?:\bHAVING\b|\bORDER\b|\bLIMIT\b|$)/i);
  if (groupMatch) for (const part of groupMatch[1].split(',')) {
    const c = part.trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_]/g, '');
    if (c) groupCols.add(c);
  }

  const candidates = [];
  const seen = new Set();
  function add(table, cols) {
    const clean = cols.filter(Boolean).filter(c => schema.tables.find(t => t.name === table)?.columns.some(col => col.name === c));
    if (!clean.length) return;
    const key = `${table}:${clean.join(',')}`;
    if (seen.has(key)) return;
    seen.add(key);
    const idxName = `ql_trial_${crypto.createHash('sha1').update(key).digest('hex').slice(0, 8)}`;
    candidates.push({ table, columns: clean, sql: `CREATE INDEX ${idxName} ON ${quoteIdent(table)} (${clean.map(quoteIdent).join(', ')})` });
  }

  for (const table of targetTables) {
    const cols = schema.tables.find(t => t.name === table)?.columns.map(c => c.name) || [];
    const relevant = new Set([...eqCols, ...rangeCols, ...orderCols, ...groupCols, ...joinCols].filter(c => cols.includes(c)));
    // single-column
    for (const c of relevant) add(table, [c]);
    // composite: equality first, then range/order
    const eq = [...relevant].filter(c => eqCols.has(c) || joinCols.has(c));
    const rest = [...relevant].filter(c => !eq.includes(c));
    if (eq.length && rest.length) add(table, [...eq.slice(0, 2), rest[0]]);
    if (eq.length >= 2) add(table, eq.slice(0, 3));
  }

  // cap
  return candidates.slice(0, 12);
}

export function trialIndex(db, sql, indexSql) {
  const { statement } = classifySql(sql);
  // validate indexSql
  const idxStmt = String(indexSql || '').trim();
  if (!/^\s*CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(idxStmt)) throw new Error('indexSql must be a CREATE INDEX statement');
  if (idxStmt.includes(';')) throw new Error('semicolon not allowed in indexSql');

  const beforeEqp = eqpRows(db, statement);
  const beforeTree = buildPlanTree(beforeEqp);
  const beforeBytes = bytecodeCount(db, statement);
  const beforeStarted = performance.now();
  try { db.prepare(statement).all(); } catch {}
  const beforeMs = performance.now() - beforeStarted;

  let afterEqp = null, afterTree = null, afterBytes = null, afterMs = null, error = null;
  db.exec('BEGIN');
  try {
    db.exec(idxStmt);
    afterEqp = eqpRows(db, statement);
    afterTree = buildPlanTree(afterEqp);
    afterBytes = bytecodeCount(db, statement);
    const s = performance.now();
    try { db.prepare(statement).all(); } catch {}
    afterMs = performance.now() - s;
  } catch (e) {
    error = e.message;
  } finally {
    try { db.exec('ROLLBACK'); } catch {}
  }

  const improved = error ? false : (
    (afterBytes != null && beforeBytes != null && afterBytes < beforeBytes) ||
    (afterMs != null && beforeMs != null && afterMs < beforeMs * 0.9)
  );

  return {
    indexSql: idxStmt,
    before: { plan: beforeTree, bytecodeCount: beforeBytes, durationMs: beforeMs },
    after: error ? null : { plan: afterTree, bytecodeCount: afterBytes, durationMs: afterMs },
    error,
    improved,
    bytecodeDelta: (error || afterBytes == null || beforeBytes == null) ? null : (afterBytes - beforeBytes),
    durationDeltaMs: (error || afterMs == null || beforeMs == null) ? null : (afterMs - beforeMs)
  };
}

export function advise(db, sql) {
  const { statement } = classifySql(sql);
  const baseEqp = eqpRows(db, statement);
  const baseTree = buildPlanTree(baseEqp);
  const baseBytes = bytecodeCount(db, statement);
  const scans = baseTree.flat.filter(n => n.scanType === 'scan').map(n => n.detail);
  const cands = candidateIndexes(statement, db);
  const trials = [];
  for (const c of cands) {
    try {
      const t = trialIndex(db, statement, c.sql);
      trials.push({ candidate: c, ...t });
    } catch (e) {
      trials.push({ candidate: c, error: e.message, improved: false });
    }
  }
  const improved = trials.filter(t => t.improved).sort((a, b) => {
    const ad = a.bytecodeDelta ?? 0;
    const bd = b.bytecodeDelta ?? 0;
    if (ad !== bd) return ad - bd;
    return (a.durationDeltaMs ?? 0) - (b.durationDeltaMs ?? 0);
  });
  const best = improved[0] || null;
  let recommendation = null;
  if (best) {
    recommendation = {
      indexSql: best.candidate.sql,
      reason: `Trial reduced bytecode from ${best.before.bytecodeCount} to ${best.after.bytecodeCount} and ${best.before.durationMs.toFixed(2)}ms to ${best.after.durationMs.toFixed(2)}ms without persisting changes.`,
      scan: best.candidate
    };
  } else {
    recommendation = {
      indexSql: null,
      reason: scans.length ? 'No candidate index improved the measured plan; consider query rewrite or composite indexes not inferred.' : 'No full table scans detected; current plan already uses indexes.'
    };
  }
  return {
    base: { plan: baseTree, bytecodeCount: baseBytes, scans },
    candidates: cands,
    trials,
    best: best ? { candidate: best.candidate, bytecodeDelta: best.bytecodeDelta, durationDeltaMs: best.durationDeltaMs } : null,
    recommendation
  };
}

function quoteIdent(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

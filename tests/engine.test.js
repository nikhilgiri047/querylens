import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { classifySql, buildPlanTree, eqpRows, bytecodeCount, runQuery, schemaInfo, profileTable, candidateIndexes, trialIndex, advise } from '../src/engine.js';

function tempDb() {
  const dir = mkdtempSync(path.join(tmpdir(), 'ql-'));
  const p = path.join(dir, 't.db');
  const db = new DatabaseSync(p);
  db.exec('CREATE TABLE t(id INTEGER PRIMARY KEY, name TEXT, score INTEGER);');
  db.exec("INSERT INTO t VALUES (1,'a',10),(2,'b',20),(3,'c',30);");
  db.exec('CREATE TABLE u(id INTEGER PRIMARY KEY, t_id INTEGER, val REAL);');
  db.exec('INSERT INTO u VALUES (1,1,1.5),(2,2,2.5);');
  return { db, dir };
}

test('classifySql rejects multiple statements', () => {
  assert.throws(() => classifySql('SELECT 1; SELECT 2'), /multiple statements/);
  assert.throws(() => classifySql(''), /empty/);
  const c = classifySql('SELECT * FROM t;');
  assert.equal(c.statement, 'SELECT * FROM t');
  assert.equal(c.safeRead, true);
});

test('buildPlanTree parses eqp rows', () => {
  const rows = [
    { id: 2, parent: 0, notused: 0, detail: 'SCAN t' },
    { id: 3, parent: 2, notused: 0, detail: 'SEARCH u USING INDEX i (t_id=?)' }
  ];
  const tree = buildPlanTree(rows);
  assert.equal(tree.flat.length, 2);
  assert.equal(tree.roots.length, 1);
  assert.equal(tree.roots[0].children.length, 1);
});

test('runQuery and schemaInfo', () => {
  const { db, dir } = tempDb();
  const r = runQuery(db, 'SELECT * FROM t WHERE score > 15', { limit: 10 });
  assert.equal(r.rowCount, 2);
  assert.ok(r.durationMs >= 0);
  const s = schemaInfo(db);
  assert.equal(s.tables.length, 2);
  assert.ok(s.tables[0].columns.length >= 3);
  const prof = profileTable(db, 't');
  assert.equal(prof.profiles.length, 3);
  try { db.close(); } catch {}
  rmSync(dir, { recursive: true, force: true });
});

test('candidateIndexes and trialIndex', () => {
  const { db, dir } = tempDb();
  db.exec('CREATE INDEX idx_t_score ON t(score);');
  const cands = candidateIndexes('SELECT * FROM t WHERE score > 15 ORDER BY score', db);
  assert.ok(Array.isArray(cands));
  // trial a new index on u
  const res = trialIndex(db, 'SELECT * FROM u WHERE t_id = 1', 'CREATE INDEX idx_u_tid ON u(t_id)');
  assert.equal(res.error, null);
  assert.ok(res.before);
  assert.ok(res.after);
  try { db.close(); } catch {}
  rmSync(dir, { recursive: true, force: true });
});

test('advise returns recommendation', () => {
  const { db, dir } = tempDb();
  const a = advise(db, 'SELECT * FROM t WHERE score > 15');
  assert.ok(a.base);
  assert.ok(Array.isArray(a.trials));
  assert.ok(a.recommendation);
  try { db.close(); } catch {}
  rmSync(dir, { recursive: true, force: true });
});

test('eqpRows and bytecodeCount', () => {
  const { db, dir } = tempDb();
  const rows = eqpRows(db, 'SELECT * FROM t');
  assert.ok(rows.length >= 1);
  const bc = bytecodeCount(db, 'SELECT * FROM t');
  assert.ok(typeof bc === 'number');
  try { db.close(); } catch {}
  rmSync(dir, { recursive: true, force: true });
});

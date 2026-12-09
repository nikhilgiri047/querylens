import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ensureDirs, seedDemo, listDatabases, registerDatabase, removeDatabase, getDb,
  writeUpload, recordHistory, listHistory, clearHistory, listSaved, saveQuery, deleteSaved, closeAll
} from './db.js';
import { classifySql, runQuery, eqpRows, buildPlanTree, schemaInfo, profileTable, advise, trialIndex, bytecodeCount } from './engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC = path.resolve(__dirname, '..', 'static');

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req, max = 60_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > max) { reject(new Error('request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  const filePath = path.join(STATIC, url);
  if (!filePath.startsWith(STATIC)) { send(res, 403, 'forbidden', 'text/plain'); return; }
  fs.readFile(filePath, (err, buf) => {
    if (err) { send(res, 404, 'not found', 'text/plain'); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
    res.writeHead(200, {
      'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': CSP
    });
    res.end(buf);
  });
}

function routeId(url) {
  const m = url.match(/^\/api\/dbs\/([^/]+)(?:\/(.*))?$/);
  return m ? { id: decodeURIComponent(m[1]), rest: m[2] || '' } : null;
}

export function createServer() {
  ensureDirs();
  seedDemo();
  return http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    const method = req.method;
    try {
      if (url === '/favicon.ico') { res.writeHead(204, { 'Content-Security-Policy': CSP }); res.end(); return; }
      if (url === '/api/health' && method === 'GET') return send(res, 200, { status: 'ok', version: '1.0.0' });

      if (url === '/api/dbs' && method === 'GET') return send(res, 200, { databases: listDatabases() });
      if (url === '/api/dbs/upload' && method === 'POST') {
        const b = await readBody(req);
        if (!b.dataBase64) return send(res, 400, { error: 'dataBase64 required' });
        const { filePath, size, safeName } = writeUpload(b.name || 'upload.db', b.dataBase64);
        const db = registerDatabase(b.name || safeName, filePath);
        return send(res, 200, { database: { ...db, size } });
      }

      const dbRoute = routeId(url);
      if (dbRoute) {
        const { id, rest } = dbRoute;
        if (rest === '' && method === 'DELETE') {
          const ok = removeDatabase(id);
          if (!ok) return send(res, 404, { error: 'not found or protected' });
          return send(res, 200, { deleted: true });
        }
        if (rest === 'schema' && method === 'GET') {
          const db = getDb(id);
          return send(res, 200, schemaInfo(db));
        }
        if (rest.startsWith('tables/') && method === 'GET') {
          const table = decodeURIComponent(rest.slice('tables/'.length));
          const u = new URL(req.url, 'http://x');
          const limit = Math.min(500, parseInt(u.searchParams.get('limit') || '50', 10));
          const offset = Math.max(0, parseInt(u.searchParams.get('offset') || '0', 10));
          const db = getDb(id);
          const schema = schemaInfo(db);
          const t = schema.tables.find(x => x.name === table);
          if (!t) return send(res, 404, { error: 'table not found' });
          const rows = db.prepare(`SELECT * FROM ${quoteIdent(table)} LIMIT ? OFFSET ?`).all(limit, offset);
          const cols = rows.length ? Object.keys(rows[0]) : t.columns.map(c => c.name);
          return send(res, 200, { table, columns: cols, rows, limit, offset, rowCount: t.rowCount });
        }
        if (rest.startsWith('profile') && method === 'GET') {
          const u = new URL(req.url, 'http://x');
          const table = u.searchParams.get('table');
          if (!table) return send(res, 400, { error: 'table required' });
          const db = getDb(id);
          return send(res, 200, profileTable(db, table));
        }
      }

      if (url === '/api/query' && method === 'POST') {
        const b = await readBody(req);
        const db = getDb(b.dbId);
        const allowWrites = !!b.allowWrites;
        const result = runQuery(db, b.sql, { limit: b.limit, allowWrites });
        recordHistory(b.dbId, b.sql, 'run', 'ok', result.durationMs, result.rowCount);
        return send(res, 200, result);
      }
      if (url === '/api/explain' && method === 'POST') {
        const b = await readBody(req);
        const db = getDb(b.dbId);
        const { statement } = classifySql(b.sql);
        const rows = eqpRows(db, statement);
        const tree = buildPlanTree(rows);
        const bc = bytecodeCount(db, statement);
        recordHistory(b.dbId, b.sql, 'explain', 'ok', 0, tree.flat.length);
        return send(res, 200, { rows, plan: tree, bytecodeCount: bc });
      }
      if (url === '/api/advise' && method === 'POST') {
        const b = await readBody(req);
        const db = getDb(b.dbId);
        const result = advise(db, b.sql);
        recordHistory(b.dbId, b.sql, 'advise', 'ok', 0, result.trials.length);
        return send(res, 200, result);
      }
      if (url === '/api/trial' && method === 'POST') {
        const b = await readBody(req);
        const db = getDb(b.dbId);
        const result = trialIndex(db, b.sql, b.indexSql);
        return send(res, 200, result);
      }
      if (url === '/api/history' && method === 'GET') return send(res, 200, { history: listHistory() });
      if (url === '/api/history' && method === 'DELETE') { clearHistory(); return send(res, 200, { cleared: true }); }
      if (url === '/api/saved' && method === 'GET') return send(res, 200, { saved: listSaved() });
      if (url === '/api/saved' && method === 'POST') {
        const b = await readBody(req);
        if (!b.name || !b.sql) return send(res, 400, { error: 'name and sql required' });
        const saved = saveQuery(b.name, b.dbId, b.sql);
        return send(res, 200, { saved });
      }
      if (url.startsWith('/api/saved/') && method === 'DELETE') {
        const id = url.split('/').pop();
        deleteSaved(Number(id));
        return send(res, 200, { deleted: true });
      }

      return serveStatic(req, res);
    } catch (e) {
      try { recordHistorySafe(req.url); } catch {}
      return send(res, 500, { error: e.message });
    }
  });
}

function recordHistorySafe() {}

function quoteIdent(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

export function start(port = 8130, host = '127.0.0.1') {
  const server = createServer();
  server.listen(port, host, () => console.log(`QueryLens listening on http://${host}:${port}`));
  process.on('SIGINT', () => { closeAll(); process.exit(0); });
  process.on('SIGTERM', () => { closeAll(); process.exit(0); });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = parseInt(process.env.PORT || '', 10) || 8130;
  start(port);
}

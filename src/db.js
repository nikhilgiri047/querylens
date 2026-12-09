import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(process.env.QUERYLENS_DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const APP_DB_PATH = path.join(DATA_DIR, 'querylens.db');
const DEMO_DB_PATH = path.join(DATA_DIR, 'demo.db');

const dbCache = new Map();

export function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function appDb() {
  ensureDirs();
  if (dbCache.has('app')) return dbCache.get('app');
  const db = new DatabaseSync(APP_DB_PATH);
  db.exec('PRAGMA journal_mode=WAL;');
  db.exec(`CREATE TABLE IF NOT EXISTS query_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    db_id TEXT NOT NULL,
    sql TEXT NOT NULL,
    mode TEXT NOT NULL,
    status TEXT NOT NULL,
    duration_ms REAL,
    row_count INTEGER,
    error TEXT,
    created_at TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS saved_queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    db_id TEXT NOT NULL,
    sql TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS databases (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`);
  dbCache.set('app', db);
  return db;
}

export function seedDemo() {
  ensureDirs();
  if (fs.existsSync(DEMO_DB_PATH)) {
    try {
      const db = new DatabaseSync(DEMO_DB_PATH, { readOnly: true });
      db.prepare('SELECT count(*) c FROM customers').get();
      db.close();
      return;
    } catch (e) {
      try { fs.rmSync(DEMO_DB_PATH); } catch {}
    }
  }
  const db = new DatabaseSync(DEMO_DB_PATH);
  db.exec('PRAGMA journal_mode=DELETE;');
  db.exec(`
    CREATE TABLE customers (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      country TEXT,
      tier TEXT,
      created_at TEXT
    );
    CREATE TABLE products (
      id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      price REAL NOT NULL,
      stock INTEGER NOT NULL
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL,
      total REAL NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE order_items (
      id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      qty INTEGER NOT NULL,
      unit_price REAL NOT NULL
    );
    CREATE TABLE payments (
      id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      method TEXT NOT NULL,
      amount REAL NOT NULL,
      paid_at TEXT
    );
  `);

  const tiers = ['free', 'pro', 'enterprise'];
  const countries = ['US', 'DE', 'IN', 'JP', 'BR', 'GB', 'FR', 'CA'];
  const statuses = ['paid', 'shipped', 'cancelled', 'refunded'];
  const methods = ['card', 'paypal', 'bank', 'crypto'];
  const categories = ['tools', 'books', 'hardware', 'software', 'services'];

  const insC = db.prepare('INSERT INTO customers (id,name,email,country,tier,created_at) VALUES (?,?,?,?,?,?)');
  const insP = db.prepare('INSERT INTO products (id,sku,name,category,price,stock) VALUES (?,?,?,?,?,?)');
  const insO = db.prepare('INSERT INTO orders (id,customer_id,status,total,created_at) VALUES (?,?,?,?,?)');
  const insI = db.prepare('INSERT INTO order_items (id,order_id,product_id,qty,unit_price) VALUES (?,?,?,?,?)');
  const insPay = db.prepare('INSERT INTO payments (id,order_id,method,amount,paid_at) VALUES (?,?,?,?,?)');

  db.exec('BEGIN');
  for (let i = 1; i <= 2000; i++) {
    insC.run(i, `Customer ${i}`, `c${i}@example.com`, countries[i % countries.length], tiers[i % tiers.length], `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
  }
  for (let i = 1; i <= 300; i++) {
    insP.run(i, `SKU-${i}`, `Product ${i}`, categories[i % categories.length], Math.round((10 + (i * 7.3 % 490)) * 100) / 100, (i * 13) % 100);
  }
  let itemId = 1;
  let payId = 1;
  for (let i = 1; i <= 5000; i++) {
    const cid = (i * 37 % 2000) + 1;
    const status = statuses[i % statuses.length];
    const total = Math.round((50 + (i * 19.7 % 950)) * 100) / 100;
    const created = `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`;
    insO.run(i, cid, status, total, created);
    const nItems = (i % 4) + 1;
    for (let j = 0; j < nItems; j++) {
      const pid = ((i + j) * 11 % 300) + 1;
      const qty = (j % 5) + 1;
      const up = Math.round((5 + (pid * 3.1 % 95)) * 100) / 100;
      insI.run(itemId++, i, pid, qty, up);
    }
    if (i % 3 !== 0) {
      insPay.run(payId++, i, methods[i % methods.length], total, created);
    }
  }
  db.exec('COMMIT');

  // A couple of intentional indexes to make plans interesting; leave some scans.
  db.exec('CREATE INDEX idx_orders_customer ON orders(customer_id);');
  db.exec('CREATE INDEX idx_order_items_order ON order_items(order_id);');
  db.exec('CREATE INDEX idx_products_category ON products(category);');
  db.close();
}

export function listDatabases() {
  const app = appDb();
  const rows = app.prepare('SELECT id,name,path,size,created_at FROM databases ORDER BY created_at DESC').all();
  const out = [{ id: 'demo', name: 'demo.db', path: DEMO_DB_PATH, size: safeSize(DEMO_DB_PATH), kind: 'demo' }];
  for (const r of rows) out.push({ id: r.id, name: r.name, path: r.path, size: r.size, kind: 'uploaded', created_at: r.created_at });
  return out;
}

function safeSize(p) {
  try { return fs.statSync(p).size; } catch { return 0; }
}

export function registerDatabase(name, filePath) {
  const app = appDb();
  const id = crypto.randomUUID();
  const size = safeSize(filePath);
  app.prepare('INSERT INTO databases (id,name,path,size,created_at) VALUES (?,?,?,?,?)').run(id, name, filePath, size, new Date().toISOString());
  return { id, name, path: filePath, size, kind: 'uploaded' };
}

export function removeDatabase(id) {
  const app = appDb();
  const row = app.prepare('SELECT path FROM databases WHERE id=?').get(id);
  if (!row) return false;
  try { fs.rmSync(row.path); } catch {}
  app.prepare('DELETE FROM databases WHERE id=?').run(id);
  closeDb(id);
  return true;
}

export function getDb(id) {
  if (id === 'demo') {
    seedDemo();
    return openDb(DEMO_DB_PATH, 'demo');
  }
  const app = appDb();
  const row = app.prepare('SELECT path FROM databases WHERE id=?').get(id);
  if (!row) throw new Error('database not found');
  return openDb(row.path, id);
}

function openDb(filePath, cacheKey) {
  if (dbCache.has(cacheKey)) return dbCache.get(cacheKey);
  const db = new DatabaseSync(filePath);
  dbCache.set(cacheKey, db);
  return db;
}

export function closeDb(key) {
  const db = dbCache.get(key);
  if (db) {
    try { db.close(); } catch {}
    dbCache.delete(key);
  }
}

export function closeAll() {
  for (const [k, db] of dbCache) {
    try { db.close(); } catch {}
  }
  dbCache.clear();
}

export function writeUpload(name, base64) {
  ensureDirs();
  const buf = Buffer.from(base64, 'base64');
  if (buf.length === 0) throw new Error('empty file');
  if (buf.length > 50 * 1024 * 1024) throw new Error('file too large (max 50MB)');
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'upload.db';
  const filePath = path.join(UPLOAD_DIR, `${crypto.randomUUID()}-${safe}`);
  fs.writeFileSync(filePath, buf);
  // validate
  let db;
  try {
    db = new DatabaseSync(filePath, { readOnly: true });
    db.prepare('SELECT 1').get();
    db.close();
  } catch (e) {
    try { fs.rmSync(filePath); } catch {}
    throw new Error('not a valid SQLite database: ' + e.message);
  }
  return { filePath, size: buf.length, safeName: safe };
}

export function recordHistory(dbId, sql, mode, status, durationMs, rowCount, error = null) {
  const app = appDb();
  app.prepare('INSERT INTO query_history (db_id,sql,mode,status,duration_ms,row_count,error,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(dbId, sql, mode, status, durationMs, rowCount, error, new Date().toISOString());
  // trim
  app.exec('DELETE FROM query_history WHERE id NOT IN (SELECT id FROM query_history ORDER BY id DESC LIMIT 200)');
}

export function listHistory(limit = 100) {
  const app = appDb();
  return app.prepare('SELECT id,db_id,sql,mode,status,duration_ms,row_count,error,created_at FROM query_history ORDER BY id DESC LIMIT ?').all(limit);
}

export function clearHistory() {
  appDb().exec('DELETE FROM query_history');
}

export function listSaved() {
  return appDb().prepare('SELECT id,name,db_id,sql,created_at FROM saved_queries ORDER BY id DESC').all();
}

export function saveQuery(name, dbId, sql) {
  appDb().prepare('INSERT INTO saved_queries (name,db_id,sql,created_at) VALUES (?,?,?,?)').run(name, dbId, sql, new Date().toISOString());
  return listSaved()[0];
}

export function deleteSaved(id) {
  appDb().prepare('DELETE FROM saved_queries WHERE id=?').run(id);
}

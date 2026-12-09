import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer } from '../src/server.js';
import { closeAll } from '../src/db.js';

let server;
let port;

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });
});

test.after(() => {
  server.close();
  closeAll();
});

function req(path, opts = {}) {
  return new Promise((resolve, reject) => {
    const data = opts.body ? JSON.stringify(opts.body) : '';
    const r = http.request({ hostname: '127.0.0.1', port, path, method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } }, (res) => {
      let buf = '';
      res.on('data', c => buf += c);
      res.on('end', () => {
        let json = {};
        try { json = JSON.parse(buf); } catch {}
        resolve({ status: res.statusCode, body: json, headers: res.headers });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

test('health', async () => {
  const r = await req('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
});

test('list databases includes demo', async () => {
  const r = await req('/api/dbs');
  assert.equal(r.status, 200);
  assert.ok(r.body.databases.some(d => d.id === 'demo'));
});

test('query run', async () => {
  const r = await req('/api/query', { method: 'POST', body: { dbId: 'demo', sql: 'SELECT count(*) AS c FROM customers' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.rows[0].c, 2000);
});

test('explain', async () => {
  const r = await req('/api/explain', { method: 'POST', body: { dbId: 'demo', sql: 'SELECT * FROM orders WHERE customer_id = 5' } });
  assert.equal(r.status, 200);
  assert.ok(r.body.plan.flat.length >= 1);
});

test('advise', async () => {
  const r = await req('/api/advise', { method: 'POST', body: { dbId: 'demo', sql: 'SELECT * FROM orders WHERE customer_id = 5' } });
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.trials));
});

test('upload invalid', async () => {
  const r = await req('/api/dbs/upload', { method: 'POST', body: { name: 'x.db', dataBase64: Buffer.from('nope').toString('base64') } });
  assert.equal(r.status, 500);
});

test('history', async () => {
  const r = await req('/api/history');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.history));
});

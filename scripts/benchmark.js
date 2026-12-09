import { seedDemo, getDb } from '../src/db.js';
import { runQuery, advise } from '../src/engine.js';

seedDemo();
const db = getDb('demo');

const sql = 'SELECT customer_id, count(*) AS n, sum(total) AS s FROM orders WHERE status = ? GROUP BY customer_id ORDER BY s DESC LIMIT 20';
const params = ['paid'];

function time(fn) {
  const t0 = performance.now();
  const r = fn();
  return { ms: performance.now() - t0, r };
}

// warmup
runQuery(db, sql.replace('?', "'paid'"), { limit: 100 });
advise(db, sql.replace('?', "'paid'"));

const runs = [];
for (let i = 0; i < 20; i++) {
  const q = time(() => runQuery(db, sql.replace('?', "'paid'"), { limit: 100 }));
  runs.push(q.ms);
}
const adv = time(() => advise(db, sql.replace('?', "'paid'")));

runs.sort((a, b) => a - b);
const median = runs[Math.floor(runs.length / 2)];
const avg = runs.reduce((a, b) => a + b, 0) / runs.length;
console.log(JSON.stringify({
  machine: process.version,
  query: sql,
  iterations: runs.length,
  median_ms: Number(median.toFixed(3)),
  mean_ms: Number(avg.toFixed(3)),
  min_ms: Number(runs[0].toFixed(3)),
  max_ms: Number(runs[runs.length - 1].toFixed(3)),
  advise_ms: Number(adv.ms.toFixed(3)),
  advice_candidates: adv.r.trials.length
}, null, 2));

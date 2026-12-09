const state = {
  dbId: 'demo',
  mode: 'run',
  theme: localStorage.getItem('ql_theme') || 'light',
  lastResult: null,
  lastPlan: null,
  lastAdvisor: null
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
}
applyTheme();

const els = {
  dbSelect: $('#dbSelect'),
  fileInput: $('#fileInput'),
  sqlEditor: $('#sqlEditor'),
  runBtn: $('#runBtn'),
  clearBtn: $('#clearBtn'),
  saveBtn: $('#saveBtn'),
  statusText: $('#statusText'),
  timingText: $('#timingText'),
  results: $('#results'),
  planView: $('#planView'),
  advisorView: $('#advisorView'),
  profileView: $('#profileView'),
  schemaTree: $('#schemaTree'),
  savedList: $('#savedList'),
  allowWrites: $('#allowWrites'),
  helpBtn: $('#helpBtn'),
  helpDialog: $('#helpDialog'),
  closeHelp: $('#closeHelp'),
  themeBtn: $('#themeBtn'),
  uploadBtn: $('#uploadBtn'),
  refreshSchema: $('#refreshSchema'),
  exportCsv: $('#exportCsv'),
  exportJson: $('#exportJson')
};

function setStatus(text, timing = '') {
  els.statusText.textContent = text;
  els.timingText.textContent = timing;
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function loadDatabases() {
  const data = await api('/api/dbs');
  els.dbSelect.innerHTML = '';
  for (const db of data.databases) {
    const opt = document.createElement('option');
    opt.value = db.id;
    opt.textContent = `${db.name} (${db.kind})`;
    if (db.id === state.dbId) opt.selected = true;
    els.dbSelect.appendChild(opt);
  }
  if (!data.databases.some(d => d.id === state.dbId) && data.databases.length) {
    state.dbId = data.databases[0].id;
    els.dbSelect.value = state.dbId;
  }
}

async function loadSchema() {
  els.schemaTree.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const schema = await api(`/api/dbs/${encodeURIComponent(state.dbId)}/schema`);
    els.schemaTree.innerHTML = '';
    for (const t of schema.tables) {
      const card = document.createElement('div');
      card.className = 'table-card';
      card.innerHTML = `
        <h3>${escapeHtml(t.name)} <span class="count">${t.rowCount ?? '?'} rows</span></h3>
        <div class="col-list">${t.columns.map(c => `<span class="${c.pk ? 'pk' : ''}" title="${escapeHtml(c.type)}">${escapeHtml(c.name)}</span>`).join('')}</div>
        <div class="actions-row">
          <button class="btn ghost small" data-action="preview" data-table="${escapeAttr(t.name)}">Preview</button>
          <button class="btn ghost small" data-action="profile" data-table="${escapeAttr(t.name)}">Profile</button>
        </div>
      `;
      els.schemaTree.appendChild(card);
    }
    if (!schema.tables.length) els.schemaTree.innerHTML = '<div class="empty">No tables</div>';
    els.schemaTree.querySelectorAll('button[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const table = btn.dataset.table;
        if (btn.dataset.action === 'preview') previewTable(table);
        else profileTable(table);
      });
    });
  } catch (e) {
    els.schemaTree.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}

async function previewTable(table) {
  try {
    const data = await api(`/api/dbs/${encodeURIComponent(state.dbId)}/tables/${encodeURIComponent(table)}?limit=100`);
    renderResult(data.columns, data.rows);
    setStatus(`Preview ${table}`, `${data.rows.length} rows`);
  } catch (e) { setStatus('Error: ' + e.message); }
}

async function profileTable(table) {
  els.profileView.innerHTML = '<div class="empty">Profiling…</div>';
  try {
    const data = await api(`/api/dbs/${encodeURIComponent(state.dbId)}/profile?table=${encodeURIComponent(table)}`);
    let html = `<h3>Profile: ${escapeHtml(table)}</h3><table><thead><tr><th>Column</th><th>Type</th><th>Rows</th><th>Nulls</th><th>Distinct</th><th>Min</th><th>Max</th></tr></thead><tbody>`;
    for (const p of data.profiles) {
      html += `<tr><td>${escapeHtml(p.column)}</td><td>${escapeHtml(p.type || '')}</td><td>${p.rows ?? ''}</td><td>${p.nulls ?? ''}</td><td>${p.distinct ?? ''}</td><td>${escapeHtml(String(p.min ?? ''))}</td><td>${escapeHtml(String(p.max ?? ''))}</td></tr>`;
    }
    html += '</tbody></table>';
    els.profileView.innerHTML = html;
  } catch (e) {
    els.profileView.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}

function renderResult(columns, rows) {
  if (!columns || !columns.length) {
    els.results.innerHTML = '<div class="empty">No columns</div>';
    return;
  }
  let html = '<table><thead><tr>' + columns.map(c => `<th>${escapeHtml(c)}</th>`).join('') + '</tr></thead><tbody>';
  for (const row of rows) {
    html += '<tr>' + columns.map(c => `<td>${escapeHtml(formatCell(row[c]))}</td>`).join('') + '</tr>';
  }
  html += '</tbody></table>';
  if (!rows.length) html = '<div class="empty">No rows</div>';
  els.results.innerHTML = html;
  state.lastResult = { columns, rows };
}

function formatCell(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeAttr(s) {
  return String(s).replace(/"/g, '&quot;');
}

async function runQuery() {
  const sql = els.sqlEditor.value.trim();
  if (!sql) return;
  setModeUI('run');
  setStatus('Running…');
  const t0 = performance.now();
  try {
    const data = await api('/api/query', { method: 'POST', body: { dbId: state.dbId, sql, limit: 500, allowWrites: els.allowWrites.checked } });
    renderResult(data.columns, data.rows);
    setStatus('OK', `${data.rowCount} rows · ${data.durationMs.toFixed(1)} ms · ${data.bytecodeCount ?? '?'} bytecode`);
    state.lastResult = data;
  } catch (e) {
    setStatus('Error: ' + e.message);
  }
}

async function explainQuery() {
  const sql = els.sqlEditor.value.trim();
  if (!sql) return;
  setStatus('Explaining…');
  try {
    const data = await api('/api/explain', { method: 'POST', body: { dbId: state.dbId, sql } });
    renderPlan(data.plan, data.bytecodeCount);
    setStatus('Plan ready', `${data.plan.flat.length} nodes · ${data.bytecodeCount ?? '?'} bytecode`);
    state.lastPlan = data;
  } catch (e) {
    setStatus('Error: ' + e.message);
  }
}

function renderPlan(plan, bytecodeCount) {
  els.planView.innerHTML = '';
  const header = document.createElement('div');
  header.className = 'advisor-card';
  header.innerHTML = `<h3>Query plan</h3><div class="meta">${plan.flat.length} nodes · ${bytecodeCount ?? '?'} bytecode instructions</div>`;
  els.planView.appendChild(header);

  function renderNode(node, depth) {
    const div = document.createElement('div');
    div.className = `plan-node ${node.scanType}`;
    div.style.marginLeft = `${depth * 14}px`;
    const pct = node.estimatedRows ? Math.min(100, Math.max(4, node.estimatedRows / 10)) : 18;
    div.innerHTML = `
      <div class="detail">${escapeHtml(node.detail)}</div>
      <div class="meta">
        <span>${node.scanType.toUpperCase()}</span>
        ${node.estimatedRows != null ? `<span>~${node.estimatedRows} rows</span>` : ''}
        <span>id ${node.id}</span>
      </div>
      <div class="bar"><span style="width:${pct}%"></span></div>
    `;
    els.planView.appendChild(div);
    for (const c of node.children) renderNode(c, depth + 1);
  }
  for (const r of plan.roots) renderNode(r, 0);
}

async function adviseQuery() {
  const sql = els.sqlEditor.value.trim();
  if (!sql) return;
  setStatus('Advising…');
  els.advisorView.innerHTML = '<div class="empty">Analyzing indexes…</div>';
  try {
    const data = await api('/api/advise', { method: 'POST', body: { dbId: state.dbId, sql } });
    renderAdvisor(data);
    setStatus('Advice ready', `${data.trials.length} candidates · ${data.base.scans.length} scans`);
    state.lastAdvisor = data;
  } catch (e) {
    els.advisorView.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
    setStatus('Error: ' + e.message);
  }
}

function renderAdvisor(data) {
  els.advisorView.innerHTML = '';
  const base = document.createElement('div');
  base.className = 'advisor-card';
  base.innerHTML = `<h3>Base plan</h3>
    <div class="meta">${data.base.bytecodeCount ?? '?'} bytecode · ${data.base.scans.length} table scans</div>
    ${data.base.scans.map(s => `<div class="empty" style="padding:4px 0;text-align:left">${escapeHtml(s)}</div>`).join('')}`;
  els.advisorView.appendChild(base);

  const rec = document.createElement('div');
  rec.className = 'advisor-card';
  const improved = data.trials.filter(t => t.improved);
  rec.innerHTML = `<h3>Recommendation</h3>
    <span class="badge ${improved.length ? 'good' : 'warn'}">${improved.length ? 'Improvement found' : 'No improvement'}</span>
    <p>${escapeHtml(data.recommendation.reason)}</p>
    ${data.recommendation.indexSql ? `<code class="sql">${escapeHtml(data.recommendation.indexSql)}</code>
      <button class="btn primary small" id="applyBestBtn" type="button">Trial best</button>` : ''}`;
  els.advisorView.appendChild(rec);

  if (data.recommendation.indexSql) {
    els.advisorView.querySelector('#applyBestBtn')?.addEventListener('click', async () => {
      try {
        const r = await api('/api/trial', { method: 'POST', body: { dbId: state.dbId, sql: els.sqlEditor.value.trim(), indexSql: data.recommendation.indexSql } });
        const box = document.createElement('div');
        box.className = 'advisor-card';
        box.innerHTML = `<h3>Ephemeral trial</h3>
          <span class="badge ${r.improved ? 'good' : 'bad'}">${r.improved ? 'Improved' : 'No improvement'}</span>
          <div class="meta">bytecode ${r.before.bytecodeCount} → ${r.after ? r.after.bytecodeCount : 'n/a'} · ${r.before.durationMs.toFixed(1)}ms → ${r.after ? r.after.durationMs.toFixed(1) : 'n/a'}ms</div>
          <p>Changes rolled back automatically. No data persisted.</p>`;
        els.advisorView.appendChild(box);
      } catch (e) { setStatus('Error: ' + e.message); }
    });
  }

  const list = document.createElement('div');
  list.className = 'advisor-card';
  list.innerHTML = `<h3>Candidates (${data.trials.length})</h3>`;
  for (const t of data.trials) {
    const row = document.createElement('div');
    row.style.cssText = 'padding:6px 0;border-bottom:1px solid var(--line)';
    row.innerHTML = `
      <code class="sql">${escapeHtml(t.candidate.sql)}</code>
      <div class="meta">
        <span class="badge ${t.improved ? 'good' : 'bad'}">${t.improved ? 'improved' : 'no gain'}</span>
        ${t.error ? `<span>${escapeHtml(t.error)}</span>` : `<span>${t.before.bytecodeCount} → ${t.after ? t.after.bytecodeCount : '?'}</span>`}
      </div>`;
    list.appendChild(row);
  }
  els.advisorView.appendChild(list);
}

async function loadSaved() {
  try {
    const data = await api('/api/saved');
    els.savedList.innerHTML = '';
    for (const s of data.saved) {
      const item = document.createElement('div');
      item.className = 'saved-item';
      item.innerHTML = `<span>${escapeHtml(s.name)}</span><button class="icon-btn" data-id="${s.id}" aria-label="delete">×</button>`;
      item.addEventListener('click', (e) => {
        if (e.target.dataset.id) return;
        els.sqlEditor.value = s.sql;
        state.dbId = s.db_id;
        els.dbSelect.value = state.dbId;
        loadSchema();
      });
      item.querySelector('button').addEventListener('click', async (e) => {
        e.stopPropagation();
        await api(`/api/saved/${e.target.dataset.id}`, { method: 'DELETE' });
        loadSaved();
      });
      els.savedList.appendChild(item);
    }
    if (!data.saved.length) els.savedList.innerHTML = '<div class="empty">No saved queries</div>';
  } catch (e) {
    els.savedList.innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}

async function saveCurrent() {
  const name = prompt('Name this query:');
  if (!name) return;
  await api('/api/saved', { method: 'POST', body: { name, dbId: state.dbId, sql: els.sqlEditor.value } });
  loadSaved();
}

function setModeUI(mode) {
  state.mode = mode;
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
}

async function runByMode() {
  if (state.mode === 'run') await runQuery();
  else if (state.mode === 'explain') await explainQuery();
  else if (state.mode === 'advise') await adviseQuery();
}

function exportData(format) {
  if (!state.lastResult) return;
  const { columns, rows } = state.lastResult;
  let content, mime, ext;
  if (format === 'csv') {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    content = [columns.map(esc).join(','), ...rows.map(r => columns.map(c => esc(r[c])).join(','))].join('\n');
    mime = 'text/csv'; ext = 'csv';
  } else {
    content = JSON.stringify({ columns, rows }, null, 2);
    mime = 'application/json'; ext = 'json';
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `querylens-result.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

// events
els.dbSelect.addEventListener('change', () => {
  state.dbId = els.dbSelect.value;
  loadSchema();
  els.profileView.innerHTML = '';
});
els.uploadBtn.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', async () => {
  const file = els.fileInput.files[0];
  if (!file) return;
  setStatus('Uploading…');
  const buf = await file.arrayBuffer();
  const base64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
  try {
    const data = await api('/api/dbs/upload', { method: 'POST', body: { name: file.name, dataBase64: base64 } });
    await loadDatabases();
    state.dbId = data.database.id;
    els.dbSelect.value = state.dbId;
    await loadSchema();
    setStatus('Database opened', file.name);
  } catch (e) {
    setStatus('Error: ' + e.message);
  }
  els.fileInput.value = '';
});
els.refreshSchema.addEventListener('click', loadSchema);
els.runBtn.addEventListener('click', runByMode);
els.clearBtn.addEventListener('click', () => { els.sqlEditor.value = ''; els.results.innerHTML = ''; els.planView.innerHTML = ''; els.advisorView.innerHTML = ''; setStatus('Ready'); });
els.saveBtn.addEventListener('click', saveCurrent);
els.themeBtn.addEventListener('click', () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('ql_theme', state.theme);
  applyTheme();
});
els.helpBtn.addEventListener('click', () => els.helpDialog.showModal());
els.closeHelp.addEventListener('click', () => els.helpDialog.close());
els.exportCsv.addEventListener('click', () => exportData('csv'));
els.exportJson.addEventListener('click', () => exportData('json'));
$$('.tab').forEach(t => t.addEventListener('click', () => setModeUI(t.dataset.mode)));

// keyboard
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (els.helpDialog.open) els.helpDialog.close();
    else document.activeElement?.blur();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runByMode(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); setModeUI('explain'); explainQuery(); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') { e.preventDefault(); setModeUI('advise'); adviseQuery(); }
  if (!e.ctrlKey && !e.metaKey && e.key === 't' && document.activeElement?.tagName !== 'TEXTAREA') {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('ql_theme', state.theme);
    applyTheme();
  }
  if (e.key === '?' && document.activeElement?.tagName !== 'TEXTAREA') els.helpDialog.showModal();
});

// init
(async function init() {
  await loadDatabases();
  await loadSchema();
  await loadSaved();
  setStatus('Ready');
})();

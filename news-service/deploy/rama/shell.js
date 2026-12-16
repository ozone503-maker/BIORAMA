// Biorama site — Rama chat shell. Built strictly against bowl/agent/chat-protocol.md v1 (Claude, Team 3).
// The shell shows, Rama decides: it renders what Rama sends and sends what the owner taps or types.
// Every bowl-sourced value is put on the page as text (textContent). Never innerHTML.

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; };
export const bowlIdFromDomain = (d) => String(d || '').toLowerCase().split('.')[0].replace(/[^a-z0-9-]/g, '').slice(0, 63) || 'bowl';

// ---------- transports ----------
class HttpTransport {
  constructor(base) { this.base = base.replace(/\/$/, ''); this.mode = 'service'; }
  url(bowl, a) { return `${this.base}/v1/bowls/${encodeURIComponent(bowl)}/${a}`; }
  async post(bowl, a, body) {
    const r = await fetch(this.url(bowl, a), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: 'bad response' }));
    if (!r.ok) throw Object.assign(new Error(j.error || ('HTTP ' + r.status)), { http: r.status });
    return j;
  }
  handoff(bowl, p) { const { _placeholders, ...body } = p; return this.post(bowl, 'handoff', body); }
  message(bowl, m) { return this.post(bowl, 'messages', m); }
  async state(bowl) { const r = await fetch(this.url(bowl, 'state'), { credentials: 'include' }); return r.json(); }
  events(bowl, cb) { try { const es = new EventSource(this.url(bowl, 'events'), { withCredentials: true }); es.addEventListener('status', (e) => { try { cb(JSON.parse(e.data)); } catch {} }); return () => es.close(); } catch { return () => {}; } }
  async files() { return null; } // the service doesn't expose bowl files to the browser
}

class DemoTransport {
  constructor() { this.mode = 'demo'; this.sessions = new Map(); this.listeners = new Set(); }
  async load() {
    if (this.mods) return this.mods;
    const [r, p, m, t] = await Promise.all([import('./engine/src/rama.js'), import('./engine/src/planner.js'), import('./engine/src/backends/memory.js'), import('./demo-template.js')]);
    return (this.mods = { Rama: r.Rama, MemoryLedger: r.MemoryLedger, ScriptedPlanner: p.ScriptedPlanner, MemoryRepo: m.MemoryRepo, TEMPLATE: t.TEMPLATE });
  }
  // Mirrors the engine's own demo mode (server.js openBowl with RAMA_DEMO=1): template files with the six placeholders substituted.
  async handoff(bowl, h) {
    const { Rama, MemoryLedger, ScriptedPlanner, MemoryRepo, TEMPLATE } = await this.load();
    const v = h._placeholders || {};
    const vars = { '{{OWNER_NAME}}': h.owner_name || 'Friend', '{{OWNER_TAGLINE}}': v.OWNER_TAGLINE || '', '{{OWNER_BIO}}': v.OWNER_BIO || '', '{{BOWL_DOMAIN}}': h.bowl_domain || `${bowl}.space`, '{{BOWL_PUBLIC_KEY}}': 'demo-key', '{{CREATED_DATE}}': v.CREATED_DATE || new Date().toISOString().slice(0, 10) };
    const files = {};
    for (const [path, text] of Object.entries(TEMPLATE)) { let t = text; for (const [k, val] of Object.entries(vars)) { const r = /\.json$/.test(path) ? JSON.stringify(String(val)).slice(1, -1) : val; t = t.split(k).join(r); } files[path] = t; }
    const repo = new MemoryRepo(files);
    const rama = new Rama({ bowlId: bowl, repo, planner: new ScriptedPlanner(), ledger: new MemoryLedger(), watchLive: () => new Promise((res) => setTimeout(() => res(true), 900)), onEvent: (ev) => this.listeners.forEach((f) => f(ev)) });
    this.sessions.set(bowl, { rama, repo });
    const { _placeholders, ...payload } = h;
    return rama.handoff(payload);
  }
  async message(bowl, m) { const s = this.sessions.get(bowl); if (!s) throw Object.assign(new Error('no session for this bowl. Send the handoff first.'), { http: 404 }); return s.rama.message(m); }
  async state(bowl) { const s = this.sessions.get(bowl); return s ? (await s.rama.result([])).state : null; }
  events(bowl, cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  async files(bowl) { const s = this.sessions.get(bowl); if (!s) return null; const out = {}; for (const p of await s.repo.listFiles('')) { const c = await s.repo.readFile(p); if (typeof c === 'string') out[p] = c; } return out; }
}

export function makeTransport() {
  const ep = window.BIORAMA_RAMA && window.BIORAMA_RAMA.endpoint;
  return ep ? new HttpTransport(ep) : new DemoTransport();
}

// ---------- the shell ----------
export class RamaShell {
  constructor(root, { transport = makeTransport(), onFiles = null } = {}) {
    this.t = transport; this.onFiles = onFiles; this.bowl = null; this.pendingId = null; this.adjusting = null; this.last = null;
    this.statusLines = new Map(); this.lastApplied = null; this.queue = Promise.resolve();
    root.textContent = ''; root.classList.add('rshell');
    const label = el('div', 'rs-label', this.t.mode === 'demo' ? 'Demo bowl — offline mode: Rama runs in your browser on an example bowl; nothing is saved or sent.' : 'Demo bowl — Rama is live (Grok brain), editing an example bowl stored by Biorama. No real repo, domain or GitHub yet.');
    const bar = el('div', 'rs-bar');
    this.bucketBtn = el('button', 'rs-chip', '— of 150 actions used'); this.bucketBtn.type = 'button'; this.bucketBtn.title = 'Tap for details';
    this.modeChip = el('span', 'rs-chip dim', '');
    this.protChip = el('span', 'rs-chip dim', '');
    const tasteBtn = el('button', 'rs-chip', 'Taste'); tasteBtn.type = 'button';
    const bBtn = el('button', 'rs-chip', 'Boundaries'); bBtn.type = 'button';
    bar.append(this.bucketBtn, this.modeChip, this.protChip, tasteBtn, bBtn);
    this.log = el('div', 'rs-log'); this.log.setAttribute('aria-live', 'polite');
    this.panel = el('div', 'rs-panel'); this.panel.hidden = true;
    const form = el('form', 'rs-input');
    this.undoBtn = el('button', 'rs-undo', '↶ Undo that'); this.undoBtn.type = 'button';
    this.input = el('input'); this.input.placeholder = 'Talk to Rama…'; this.input.setAttribute('aria-label', 'Message Rama'); this.input.maxLength = 2000;
    const send = el('button', 'rs-send', 'Send'); send.type = 'submit';
    form.append(this.undoBtn, this.input, send);
    root.append(label, bar, this.log, this.panel, form);
    this.bucketBtn.onclick = () => this.send({ type: 'bucket.get' }, null);
    tasteBtn.onclick = () => this.send({ type: 'taste.get' }, null);
    bBtn.onclick = () => this.send({ type: 'boundaries.get' }, null);
    this.undoBtn.onclick = () => this.send({ type: 'undo' }, 'Undo that');
    form.onsubmit = (e) => { e.preventDefault(); const text = this.input.value.trim(); if (!text) return; this.input.value = '';
      if (this.adjusting) { const id = this.adjusting; this.adjusting = null; this.input.placeholder = 'Talk to Rama…'; this.send({ type: 'adjust', proposal_id: id, text }, text); }
      else this.send({ type: 'say', text }, text); };
    this.setEnabled(false);
  }
  setEnabled(on) { this.root && 0; [this.input, this.undoBtn].forEach((x) => (x.disabled = !on)); }

  async handoff(payload) {
    this.bowl = bowlIdFromDomain(payload.bowl_domain);
    if (this.stopEvents) this.stopEvents();
    this.stopEvents = this.t.events(this.bowl, (ev) => this.status(ev));
    this.log.textContent = '';
    return this.run(() => this.t.handoff(this.bowl, payload));
  }
  send(msg, mine) { if (!this.bowl) return; if (mine) this.mine(mine); this.last = msg; return this.run(() => this.t.message(this.bowl, msg)); }
  run(fn) {
    this.queue = this.queue.then(async () => {
      const typing = this.ramaBubble('…'); typing.classList.add('typing');
      try { const env = await fn(); typing.remove(); (env.messages || []).forEach((m) => this.render(m)); this.state(env.state); this.setEnabled(true); }
      catch (e) { typing.remove(); this.httpError(e); }
      if (this.onFiles) { const f = await this.t.files(this.bowl); if (f) this.onFiles(f); }
    });
    return this.queue;
  }
  scroll() { this.log.scrollTop = this.log.scrollHeight; }
  mine(text) { const m = el('div', 'rs-msg me'); m.append(el('div', 'rs-bubble', text)); this.log.append(m); this.scroll(); }
  ramaBubble(text) { const m = el('div', 'rs-msg rama'); m.append(el('span', 'rs-who', 'Rama'), el('div', 'rs-bubble', text)); this.log.append(m); this.scroll(); return m; }
  btn(label, fn, primary) { const b = el('button', primary ? 'rs-btn primary' : 'rs-btn', label); b.type = 'button'; b.onclick = () => { if (navigator.vibrate) try { navigator.vibrate(10); } catch {} fn(b); }; return b; }

  state(s) {
    if (!s) return;
    if (s.bucket) this.bucketBtn.textContent = s.bucket.text;
    this.modeChip.textContent = s.show_before_apply ? 'Showing changes first' : 'Just doing it';
    this.protChip.textContent = s.protections === 'ok' ? 'Repo protected ✓' : s.protections === 'missing' ? 'Repo protections missing' : 'Protections unchecked';
    this.pendingId = s.pending_proposal_id || null;
    this.log.querySelectorAll('[data-proposal]').forEach((row) => { if (row.dataset.proposal !== this.pendingId) { row.classList.add('stale'); row.querySelectorAll('button').forEach((b) => (b.disabled = true)); } });
  }

  status(ev) { const line = this.statusLines.get(ev.commit); if (!line) return; const order = ['saved', 'deploying', 'live']; const i = order.indexOf(ev.state);
    line.querySelectorAll('span').forEach((s, k) => s.classList.toggle('on', k <= i)); if (ev.state === 'slow') line.lastChild.textContent = 'Slow, still saved'; if (ev.state === 'live' && ev.url) line.title = ev.url; }

  render(msg) {
    const m = this.ramaBubble(msg.text || '');
    const add = (n) => { m.append(n); this.scroll(); };
    switch (msg.type) {
      case 'proposal': {
        if (msg.note) add(el('div', 'rs-note', msg.note));
        if (Array.isArray(msg.changes) && msg.changes.length) { const d = el('details', 'rs-details'); d.append(el('summary', null, 'Details')); const ul = el('ul'); msg.changes.forEach((c) => { const li = el('li', null, (c.plain || '') + ' '); li.append(el('code', null, c.path || '')); ul.append(li); }); d.append(ul); add(d); }
        const row = el('div', 'rs-row'); row.dataset.proposal = msg.proposal_id;
        const L = { approve: 'Approve', adjust: 'Adjust', cancel: 'Cancel' };
        (msg.buttons || []).forEach((k) => {
          if (k === 'approve') row.append(this.btn(L[k], () => this.send({ type: 'approve', proposal_id: msg.proposal_id }, 'Approve'), true));
          else if (k === 'adjust') row.append(this.btn(L[k], () => { this.adjusting = msg.proposal_id; this.input.placeholder = 'What should Rama do instead?'; this.input.focus(); }));
          else if (k === 'cancel') row.append(this.btn(L[k], () => this.send({ type: 'cancel', proposal_id: msg.proposal_id }, 'Cancel')));
          else row.append(this.btn(k, () => {})); // unknown button key: shown as-is, inert (flagged)
        });
        if (msg.cost && msg.cost.actions != null) row.append(el('span', 'rs-cost', `${msg.cost.actions} action${msg.cost.actions === 1 ? '' : 's'}`));
        add(row); break;
      }
      case 'applied': {
        const line = el('div', 'rs-status'); ['Saved', 'Deploying', 'Live ✓'].forEach((s, i) => { const sp = el('span', i === 0 && msg.status === 'saved' ? 'on' : '', s); line.append(sp); });
        this.statusLines.set(msg.commit, line); add(line);
        if (this.lastApplied) this.lastApplied.remove();
        const row = el('div', 'rs-row');
        row.append(this.btn('↶ Undo that', () => this.send({ type: 'undo' }, 'Undo that'), true), this.btn('Never do this again', () => this.send({ type: 'boundary.add', words: 'Never do this again' }, 'Never do this again')));
        this.lastApplied = row; add(row);
        if (msg.bucket) this.bucketBtn.textContent = msg.bucket.text; break;
      }
      case 'taste': this.tastePanel(msg); break;
      case 'boundaries': this.boundaryList(msg.boundaries || []); break;
      case 'boundary': {
        if (msg.boundary && msg.boundary.words) m.children[1].after(el('div', 'rs-quote', `“${msg.boundary.words}”`));
        if ((msg.buttons || []).length) { const row = el('div', 'rs-row');
          (msg.buttons).forEach((k) => { if (k === 'confirm_scope') row.append(this.btn('Yes, that covers it', (b) => { row.querySelectorAll('button').forEach((x) => (x.disabled = true)); this.send({ type: 'boundary.scope', boundary_id: msg.boundary.id }, 'Yes, that covers it'); }, true));
            else if (k === 'skip_scope') row.append(this.btn('Skip', () => row.querySelectorAll('button').forEach((x) => (x.disabled = true)))); });
          add(row); }
        break;
      }
      case 'error': this.error(msg, m, add); break;
      default: break; // say, bucket, reverted: the text is the message
    }
  }

  error(msg, m, add) {
    if (msg.question) setTimeout(() => this.input.focus(), 50);
    const row = el('div', 'rs-row');
    switch (msg.code) {
      case 'undo_conflict': row.append(this.btn('Undo anyway', () => this.send({ type: 'undo', force: true }, 'Undo anyway'), true)); break;
      case 'boundary_hit': row.append(this.btn('Show my boundaries', () => this.send({ type: 'boundaries.get' }, null))); break;
      case 'backend_failure': if (this.last) { const again = this.last; row.append(this.btn('Try again', () => this.send(again, null))); } break;
      case 'unprotected_repo': row.append(el('span', 'rs-cost', 'Show me how → setup steps page not built yet (flagged)')); break;
      case 'bucket_empty': row.append(el('span', 'rs-cost', 'Top-up link: not decided yet (flagged). Undo and export still work.')); break;
      case 'no_proposal': this.log.querySelectorAll('[data-proposal]').forEach((r) => r.querySelectorAll('button').forEach((b) => (b.disabled = true))); break;
      case 'bad_taste': case 'bad_boundary': if (this.panelErr) this.panelErr.textContent = msg.text || ''; break;
      default: break;
    }
    if (row.childNodes.length) add(row);
    if (msg.detail) console.warn('Rama', msg.code, msg.detail);
  }

  httpError(e) { const b = this.ramaBubble(e.http === 404 ? 'No session for this bowl yet. Start from the claim flow, step 5.' : e.http === 403 ? "You're not signed in as this bowl's owner." : e.http === 401 ? 'The site could not reach Rama (site key).' : "I couldn't reach Rama just now. Nothing was changed."); b.classList.add('err'); if (this.last) { const again = this.last; const row = el('div', 'rs-row'); row.append(this.btn('Try again', () => this.send(again, null))); b.append(row); } }

  openPanel(title) { this.panel.textContent = ''; this.panel.hidden = false; const h = el('div', 'rs-ph'); h.append(el('strong', null, title)); const x = this.btn('Close', () => (this.panel.hidden = true)); h.append(x); this.panel.append(h); this.panelErr = el('p', 'rs-perr'); return this.panel; }

  tastePanel(msg) {
    const p = this.openPanel('Your taste'); const f = msg.fields || {}, schema = msg.schema || {}; const inputs = {};
    Object.keys(schema).forEach((k) => { const s = schema[k] || {}; const wrap = el('label', 'rs-field'); wrap.append(el('span', 'rs-fk', k.replace(/_/g, ' ')));
      if (s.hint) wrap.append(el('span', 'rs-hint', s.hint));
      let inp;
      if (s.type === 'text') { inp = el('input'); inp.maxLength = 200; inp.value = f[k] || ''; }
      else if (s.type === 'scale') { inp = el('span', 'rs-scale'); const r = el('input'); r.type = 'range'; r.min = 1; r.max = 5; r.step = 1; const lab = el('span', null, f[k] == null ? 'not set' : String(f[k])); const clr = this.btn('not set', () => { r.dataset.unset = '1'; lab.textContent = 'not set'; });
        if (f[k] == null) r.dataset.unset = '1'; else r.value = f[k]; r.oninput = () => { delete r.dataset.unset; lab.textContent = r.value; }; inp.append(r, lab, clr); inp.read = () => (r.dataset.unset ? null : Number(r.value)); }
      else if (s.type === 'bool') { inp = el('input'); inp.type = 'checkbox'; inp.checked = !!f[k]; inp.read = () => inp.checked; }
      else { inp = el('span', 'rs-ro', Array.isArray(f[k]) ? (f[k].join(', ') || '—') : String(f[k] ?? '—')); inp.read = null; }
      if (!inp.read && inp.read !== null) inp.read = () => inp.value;
      inputs[k] = inp; wrap.append(inp); p.append(wrap); });
    p.append(this.panelErr);
    p.append(this.btn('Save', () => { const changed = {}; Object.keys(inputs).forEach((k) => { const i = inputs[k]; if (!i.read) return; const v = i.read(); if (JSON.stringify(v) !== JSON.stringify(f[k] ?? (schema[k].type === 'text' ? '' : null))) changed[k] = v; });
      if (!Object.keys(changed).length) { this.panel.hidden = true; return; } this.send({ type: 'taste.set', fields: changed }, 'Save taste'); this.panel.hidden = true; }, true));
  }

  boundaryList(list) {
    const p = this.openPanel('Your boundaries');
    if (!list.length) p.append(el('p', 'rs-hint', 'None yet.'));
    list.forEach((b) => { const row = el('div', 'rs-brow'); row.append(el('span', 'rs-quote', `“${b.words}”`)); if (b.about) row.append(el('span', 'rs-hint', b.about));
      row.append(this.btn('Delete', () => { this.send({ type: 'boundary.forget', boundary_id: b.id }, 'Forget that boundary'); row.remove(); })); p.append(row); });
    const add = el('input'); add.placeholder = 'Never … (your exact words)'; add.maxLength = 300; p.append(add);
    p.append(this.btn('Add boundary', () => { const w = add.value.trim(); if (w) { this.send({ type: 'boundary.add', words: w }, w); add.value = ''; } }, true));
    p.append(this.panelErr);
  }
}

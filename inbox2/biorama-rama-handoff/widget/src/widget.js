// Rama, the drop-in. One script tag puts the goldfish on any page.
//
//   <script src="rama.js" defer></script>
//
// Visitor mode (default): works anywhere with no server. Rama greets visitors and
// answers Biorama questions from his notes: the bowl's own agent/neighborhood.md
// when the page is a bowl, otherwise the copy bundled into this file.
//
// Owner mode: add data-endpoint="https://biorama.space/api/rama" and data-bowl="kai".
// If the person viewing is the signed-in owner (the site's session cookie), Rama
// switches to editing and speaks the chat protocol. Anyone else gets visitor mode.
//
// Options (data- attributes on the script tag):
//   data-endpoint   owner mode: the Biorama site's proxy to the Rama service
//   data-bowl       owner mode: the bowl's id
//   data-knowledge  where to read Rama's notes (default: agent/neighborhood.md, then built-in)
//   data-side       "right" (default) or "left"
//   data-open       "true" to start open
//
// Everything Rama shows is put on the page as text. He never runs anything from his notes.

/* __KNOWLEDGE_JS__ */

const BUNDLED_NOTES = /* __NOTES__ */ '';
const CLAIM_URL = 'https://brobots.space/biorama';

(function () {
  if (window.__ramaWidget) return;
  window.__ramaWidget = true;

  const script = document.currentScript || document.querySelector('script[src*="rama"]');
  const cfg = {
    endpoint: script && script.dataset.endpoint ? script.dataset.endpoint.replace(/\/$/, '') : null,
    bowl: script && script.dataset.bowl ? script.dataset.bowl : null,
    knowledge: script && script.dataset.knowledge ? script.dataset.knowledge : 'agent/neighborhood.md',
    side: script && script.dataset.side === 'left' ? 'left' : 'right',
    open: script && script.dataset.open === 'true'
  };

  let sections = parseKnowledge(BUNDLED_NOTES);
  let ownerName = null;
  let mode = 'visitor';
  let pendingId = null;
  let adjusting = null;

  // ---------- shell ----------
  const host = document.createElement('div');
  host.id = 'rama-widget';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
:host { all: initial; }
* { box-sizing: border-box; }
.wrap { position: fixed; ${cfg.side}: max(16px, env(safe-area-inset-${cfg.side}, 0px)); bottom: max(16px, env(safe-area-inset-bottom, 0px)); z-index: 2147483000;
  font: 15px/1.45 "Atkinson Hyperlegible", "Segoe UI", system-ui, -apple-system, sans-serif; color: #eef3ef; }
.fab { width: 60px; height: 60px; border-radius: 50%; border: 2px solid #fcae4c; background: #0a1214; cursor: pointer; padding: 0;
  display: grid; place-items: center; box-shadow: 0 8px 24px rgba(0,0,0,.35); margin-${cfg.side === 'right' ? 'left' : 'right'}: auto; }
.fab:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid #fcae4c; outline-offset: 2px; }
.panel { width: min(370px, calc(100vw - 32px)); height: min(560px, calc(100vh - 110px)); background: #0a1214; border: 1px solid rgba(155,199,204,.22);
  border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; margin-bottom: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.45); }
.panel[hidden] { display: none; }
.head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; background: #101d20; border-bottom: 1px solid rgba(155,199,204,.16); }
.head b { display: block; font: 800 1.05rem/1.1 "Bricolage Grotesque", "Avenir Next", system-ui, sans-serif; }
.head small { color: #8fa9ab; font-size: .78rem; }
.head .x { margin-left: auto; background: none; border: 0; color: #8fa9ab; font-size: 1.4rem; cursor: pointer; line-height: 1; padding: 4px 8px; }
.chip { font: 600 .7rem/1 ui-monospace, Menlo, monospace; color: #fcae4c; border: 1px solid rgba(252,174,76,.4); border-radius: 999px; padding: 4px 7px; white-space: nowrap; }
.log { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.msg { max-width: 90%; display: flex; flex-direction: column; gap: 6px; }
.rama { align-self: flex-start; }
.me { align-self: flex-end; }
.bubble { padding: 9px 12px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
.rama .bubble { background: #15272b; border-top-left-radius: 4px; }
.me .bubble { background: #2aa7a7; color: #031414; font-weight: 700; border-top-right-radius: 4px; }
.bubble a { color: #fcae4c; }
.note { color: #ffcf7a; font-size: .85rem; }
.row { display: flex; flex-wrap: wrap; gap: 6px; }
.btn { border: 1px solid rgba(155,199,204,.22); background: #0a1214; color: #eef3ef; border-radius: 10px; padding: 7px 11px; font: 700 .85rem/1.2 inherit; cursor: pointer; }
.btn.go { background: #fcae4c; border-color: #fcae4c; color: #241503; }
.btn:disabled { opacity: .4; cursor: default; }
.status { font: 600 .7rem ui-monospace, Menlo, monospace; color: #8fa9ab; }
.try { display: flex; gap: 6px; overflow-x: auto; padding: 8px 12px; border-top: 1px solid rgba(155,199,204,.16); }
.try button { flex: none; background: none; border: 1px dashed rgba(155,199,204,.3); color: #8fa9ab; border-radius: 999px; padding: 5px 10px; font: .8rem inherit; cursor: pointer; }
form { display: flex; gap: 8px; padding: 10px 12px 12px; border-top: 1px solid rgba(155,199,204,.16); background: #101d20; }
input { flex: 1; min-width: 0; background: #0a1214; border: 1px solid rgba(155,199,204,.22); border-radius: 12px; padding: 9px 11px; color: #eef3ef; font: inherit; }
input::placeholder { color: #8fa9ab; }
@media (prefers-reduced-motion: no-preference) { .msg { animation: rise .18s ease-out both; } @keyframes rise { from { transform: translateY(4px); opacity: .4; } } }
</style>
<div class="wrap">
  <section class="panel" hidden role="dialog" aria-label="Chat with Rama">
    <div class="head">
      ${fishSvg(34)}
      <div><b>Rama</b><small class="sub">Biorama caretaker</small></div>
      <span class="chip" hidden></span>
      <button class="x" type="button" aria-label="Close">×</button>
    </div>
    <div class="log" role="log" aria-live="polite"></div>
    <div class="try"></div>
    <form>
      <button class="btn undo" type="button" hidden>Undo</button>
      <input placeholder="Ask Rama" aria-label="Message to Rama" autocomplete="off">
      <button class="btn go" type="submit">Send</button>
    </form>
  </section>
  <button class="fab" type="button" aria-label="Ask Rama" aria-expanded="false">${fishSvg(40)}</button>
</div>`;

  const q = (sel) => root.querySelector(sel);
  const panel = q('.panel'), log = q('.log'), input = q('input'), fab = q('.fab');

  function fishSvg(size) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="50" r="40" fill="#004e57" stroke="#9bc7cc" stroke-width="4"/><path d="M24 52 Q40 38 58 47 Q66 51 70 52 Q66 56 58 57 Q40 66 24 52 Z" fill="#fcae4c"/><path d="M24 52 L14 44 L14 60 Z" fill="#fcae4c"/><circle cx="60" cy="50" r="2.6" fill="#0b3a42"/></svg>`;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }

  // Text with links made clickable, safely: only http(s) and email, built as elements.
  function richText(text) {
    const frag = document.createDocumentFragment();
    const re = /(https?:\/\/[^\s)]+|[a-z0-9.-]+\.(?:space|com)\/[a-z0-9/._-]*|[\w.+-]+@[\w-]+\.[\w.]+)/gi;
    let last = 0, m;
    while ((m = re.exec(text))) {
      frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      let raw = m[0].replace(/[.,]$/, '');
      const a = document.createElement('a');
      a.textContent = raw;
      a.href = raw.includes('@') && !raw.includes('/') ? `mailto:${raw}` : (/^https?:/.test(raw) ? raw : `https://${raw}`);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      frag.appendChild(a);
      last = m.index + raw.length;
    }
    frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function bubble(who, text) {
    const m = el('div', `msg ${who}`);
    const b = el('div', 'bubble');
    b.appendChild(richText(text || ''));
    m.appendChild(b);
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }

  function button(label, cls, onClick) {
    const b = el('button', `btn${cls ? ' ' + cls : ''}`, label);
    b.type = 'button';
    b.addEventListener('click', () => onClick(b));
    return b;
  }

  function setTry(items) {
    const box = q('.try');
    box.textContent = '';
    items.forEach((t) => {
      const b = el('button', null, t);
      b.type = 'button';
      b.addEventListener('click', () => handle(t));
      box.appendChild(b);
    });
  }

  // ---------- visitor mode ----------
  const EDITY = /\b(make|change|move|hide|add|remove|delete|post|pin|share|set ?up|decorate|undo|write)\b/i;

  function visitorAnswer(text) {
    const t = text.trim();
    if (/\b(who owns|whose bowl|who'?s bowl|owner of this)\b/i.test(t)) {
      return ownerName
        ? `${ownerName}. The deed's in their name: their repo, their domain, their hosting. I just keep the water clean.`
        : "This page doesn't have a bowl ID card, so I can't tell you whose it is.";
    }
    const hit = findAnswer(t, sections);
    if (hit && (looksLikeQuestion(t) || hit.score >= 2 || !EDITY.test(t))) return hit.answer;
    if (EDITY.test(t)) {
      return ownerName
        ? `Only ${ownerName} can change this bowl, by talking to me themselves. Want a bowl of your own? ${CLAIM_URL}`
        : `Only a bowl's owner can change it. Want a bowl of your own? ${CLAIM_URL}`;
    }
    if (/^(hi|hey|hello|aloha|yo)\b/i.test(t)) return 'Aloha! Ask me anything about Biorama: how bowls work, who owns them, how to get one.';
    return `I don't have that in my notes, so I won't guess. BroBots can answer it: brobots.space@gmail.com`;
  }

  function enterVisitor(note) {
    mode = 'visitor';
    q('.sub').textContent = ownerName ? `Caretaker of ${ownerName}'s bowl` : 'Biorama caretaker';
    q('.chip').hidden = true;
    q('.undo').hidden = true;
    input.placeholder = 'Ask Rama';
    bubble('rama', ownerName
      ? `Aloha, I'm Rama. I look after ${ownerName}'s bowl. The bowl is theirs, I just keep the water clean. Ask me anything about Biorama.`
      : "Aloha, I'm Rama, the Biorama caretaker. Ask me how bowls work, who owns them, or how to get one.");
    if (note) bubble('rama', note);
    setTry(['How do I get my own bowl?', 'Who owns this bowl?', 'Can BroBots delete a bowl?', 'What if BroBots disappears?', 'How does the board work?', 'Who can see posts?']);
  }

  // ---------- owner mode (speaks agent/chat-protocol.md) ----------
  async function call(path, body) {
    const res = await fetch(`${cfg.endpoint}/v1/bowls/${encodeURIComponent(cfg.bowl)}/${path}`, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) { const e = new Error(String(res.status)); e.status = res.status; throw e; }
    return res.json();
  }

  function applyState(state) {
    if (!state) return;
    const chip = q('.chip');
    chip.hidden = false;
    chip.textContent = state.bucket.text;
    pendingId = state.pending_proposal_id;
    root.querySelectorAll('[data-proposal]').forEach((r) => {
      if (r.dataset.proposal !== pendingId) r.querySelectorAll('button').forEach((b) => (b.disabled = true));
    });
  }

  const statusLines = new Map();
  function renderOwner(msg) {
    const m = bubble('rama', msg.text || '');
    if (msg.type === 'proposal') {
      if (msg.note) m.insertBefore(el('div', 'note', msg.note), m.firstChild);
      const row = el('div', 'row');
      row.dataset.proposal = msg.proposal_id;
      row.appendChild(button('Approve', 'go', () => send({ type: 'approve', proposal_id: msg.proposal_id }, 'Approve')));
      row.appendChild(button('Adjust', '', () => { adjusting = msg.proposal_id; input.placeholder = 'What should Rama do instead?'; input.focus(); }));
      row.appendChild(button('Cancel', '', () => send({ type: 'cancel', proposal_id: msg.proposal_id }, 'Cancel')));
      m.appendChild(row);
    }
    if (msg.type === 'applied') {
      const s = el('div', 'status', 'Saved');
      statusLines.set(msg.commit, s);
      m.appendChild(s);
      const row = el('div', 'row');
      row.appendChild(button('Undo that', '', () => send({ type: 'undo' }, 'Undo that')));
      row.appendChild(button('Never do this again', '', () => send({ type: 'boundary.add', words: 'Never do this again' }, 'Never do this again')));
      m.appendChild(row);
    }
    if (msg.type === 'error' && msg.code === 'undo_conflict') {
      m.appendChild(button('Undo anyway', '', () => send({ type: 'undo', force: true }, 'Undo anyway')));
    }
    if (msg.type === 'boundary' && msg.buttons && msg.buttons.length) {
      const row = el('div', 'row');
      row.appendChild(button('Yes, block those', 'go', (b) => { row.querySelectorAll('button').forEach((x) => (x.disabled = true)); send({ type: 'boundary.scope', boundary_id: msg.boundary.id }, 'Yes, block those'); }));
      row.appendChild(button('Just keep the words', '', () => row.querySelectorAll('button').forEach((x) => (x.disabled = true))));
      m.appendChild(row);
    }
  }

  async function send(msg, shown) {
    bubble('me', shown || msg.text);
    try {
      const res = await call('messages', msg);
      res.messages.forEach(renderOwner);
      applyState(res.state);
    } catch (e) {
      bubble('rama', e.status === 401 || e.status === 403
        ? 'You need to be signed in as this bowl\'s owner to make changes. Sign in on the Biorama site and come back.'
        : "I can't reach my tools right now, so nothing changed. Try again in a minute.");
    }
  }

  function listenForStatus() {
    try {
      const es = new EventSource(`${cfg.endpoint}/v1/bowls/${encodeURIComponent(cfg.bowl)}/events`, { withCredentials: true });
      es.addEventListener('status', (ev) => {
        const data = JSON.parse(ev.data);
        const line = statusLines.get(data.commit);
        if (line) line.textContent = { saved: 'Saved', deploying: 'Saved · Deploying', live: 'Saved · Deploying · Live ✓', slow: 'Saved · still deploying' }[data.state] || data.state;
      });
    } catch { /* status lines just stay at Saved */ }
  }

  async function tryOwner() {
    if (!cfg.endpoint || !cfg.bowl) return false;
    try {
      const state = await call('state');
      mode = 'owner';
      q('.sub').textContent = ownerName ? `${ownerName}'s caretaker` : 'Your caretaker';
      q('.undo').hidden = false;
      input.placeholder = 'Tell Rama what you want';
      applyState(state);
      bubble('rama', `Aloha${ownerName ? ' ' + ownerName : ''}, it's Rama. Tell me what you'd like changed. I'll show you first while that's on, and "undo that" always works.`);
      setTry(['Make the background darker', 'Move the guestbook to the top', 'Pin a note on the board: "come by"', 'just do it', 'How many actions do I have left?']);
      listenForStatus();
      return true;
    } catch {
      return false;
    }
  }

  // ---------- input ----------
  function handle(text) {
    if (mode === 'owner') {
      if (adjusting) { const id = adjusting; adjusting = null; input.placeholder = 'Tell Rama what you want'; return send({ type: 'adjust', proposal_id: id, text }, text); }
      return send({ type: 'say', text });
    }
    bubble('me', text);
    setTimeout(() => bubble('rama', visitorAnswer(text)), 220);
  }

  q('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) return;
    input.value = '';
    handle(t);
  });
  q('.undo').addEventListener('click', () => send({ type: 'undo' }, 'Undo that'));

  let started = false;
  async function openPanel() {
    panel.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    if (!started) {
      started = true;
      await loadContext();
      if (!(await tryOwner())) enterVisitor();
    }
    input.focus();
  }
  function closePanel() { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); fab.focus(); }
  fab.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  q('.x').addEventListener('click', closePanel);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) closePanel(); });

  // The page's own bowl ID card and Rama's notes, if the page is a bowl.
  async function loadContext() {
    try {
      const r = await fetch(new URL('.well-known/biorama.json', document.baseURI), { cache: 'no-cache' });
      if (r.ok) { const card = await r.json(); ownerName = card && card.bowl && typeof card.bowl.owner === 'string' && !/\{\{/.test(card.bowl.owner) ? card.bowl.owner : null; }
    } catch { /* not a bowl */ }
    try {
      const r = await fetch(new URL(cfg.knowledge, document.baseURI), { cache: 'no-cache' });
      if (r.ok) {
        const own = parseKnowledge(await r.text());
        if (own.length) sections = own;
      }
    } catch { /* keep the built-in notes */ }
  }

  (document.body || document.documentElement).appendChild(host);
  if (cfg.open) openPanel();
})();

// Rama's HTTP service. Grok's chat shell talks to this; agent/chat-protocol.md
// describes every request and response.
//
//   node src/server.js            (GitHub mode: needs the app's id and key)
//   RAMA_DEMO=1 node src/server.js (demo mode: in-memory bowls from ../bowl)
//
// Environment:
//   PORT                      default 8787
//   RAMA_SITE_KEY             shared secret the site sends as "Authorization: Bearer ..."
//   RAMA_SITE_ORIGIN          the site's origin, for CORS (e.g. https://brobots.space)
//   GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY_PATH   the Rama GitHub App
//   RAMA_MODEL_PROVIDER       anthropic | openai-compatible (optional; scripted rules if unset)
//   RAMA_MODEL_KEY, RAMA_MODEL, RAMA_MODEL_BASE_URL
//   RAMA_DATA_DIR             where the action ledger is kept (default ./data)

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Rama, BUCKET_TOTAL } from './rama.js';
import { ScriptedPlanner } from './planner.js';
import { ModelPlanner } from './model.js';
import { MemoryRepo } from './backends/memory.js';
import { GitHubRepo, appJwt } from './backends/github.js';

const env = process.env;
const PORT = Number(env.PORT || 8787);
const DEMO = env.RAMA_DEMO === '1';
const DATA = env.RAMA_DATA_DIR || join(process.cwd(), 'data');

// ---- action ledger: the one piece of state the service keeps ----
class FileLedger {
  constructor(dir) {
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'ledger.json');
    this.data = existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : {};
  }
  async get(bowl) { return { used: this.data[bowl] || 0, total: BUCKET_TOTAL + (this.data[`${bowl}:topup`] || 0) }; }
  async add(bowl, n = 1) { this.data[bowl] = (this.data[bowl] || 0) + n; writeFileSync(this.file, JSON.stringify(this.data, null, 2)); return this.get(bowl); }
}
const ledger = new FileLedger(DATA);

function planner() {
  const scripted = new ScriptedPlanner();
  if (!env.RAMA_MODEL_PROVIDER) return scripted;
  return new ModelPlanner({ provider: env.RAMA_MODEL_PROVIDER, apiKey: env.RAMA_MODEL_KEY, model: env.RAMA_MODEL, baseUrl: env.RAMA_MODEL_BASE_URL, fallback: scripted });
}

// Confirms a change is actually being served at the bowl's own domain.
async function watchLive(domain, path, expected, { tries = 36, waitMs = 5000 } = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`https://${domain}/${path}?rama=${Date.now()}`, { cache: 'no-store' });
      if (res.ok && (await res.text()) === expected) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, waitMs));
  }
  return false;
}

function templateFiles(vars) {
  const root = fileURLToPath(new URL('../../bowl/', import.meta.url));
  const out = {};
  const walk = (d) => readdirSync(d).forEach((n) => {
    const f = join(d, n);
    if (statSync(f).isDirectory()) return walk(f);
    let t = readFileSync(f, 'utf8');
    for (const [k, v] of Object.entries(vars)) t = t.split(k).join(v);
    out[relative(root, f).split('\\').join('/')] = t;
  });
  walk(root);
  return out;
}

// ---- sessions ----
const bowls = new Map(); // bowlId -> { rama, owner, listeners:Set }

async function installationAccount(installationId) {
  const jwt = appJwt(env.GITHUB_APP_ID, readFileSync(env.GITHUB_APP_PRIVATE_KEY_PATH, 'utf8'));
  const res = await fetch(`https://api.github.com/app/installations/${installationId}`, { headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error('installation not found');
  return (await res.json()).account.login;
}

async function openBowl(bowlId, h) {
  let repo;
  if (DEMO) {
    repo = new MemoryRepo(templateFiles({
      '{{OWNER_NAME}}': h.owner_name || 'Friend', '{{OWNER_TAGLINE}}': '', '{{OWNER_BIO}}': '',
      '{{BOWL_DOMAIN}}': h.bowl_domain || `${bowlId}.space`, '{{BOWL_PUBLIC_KEY}}': 'demo-key', '{{CREATED_DATE}}': new Date().toISOString()
    }));
  } else {
    if (!h.repo || !h.installation_id) throw Object.assign(new Error('handoff needs repo and installation_id'), { status: 400 });
    const account = await installationAccount(h.installation_id);
    if (h.owner_github && account.toLowerCase() !== String(h.owner_github).toLowerCase()) {
      throw Object.assign(new Error('That installation belongs to a different GitHub account.'), { status: 403 });
    }
    repo = new GitHubRepo({
      appId: env.GITHUB_APP_ID, privateKey: readFileSync(env.GITHUB_APP_PRIVATE_KEY_PATH, 'utf8'),
      installationId: h.installation_id, owner: h.repo.owner, repo: h.repo.name
    });
  }
  const session = { owner: h.owner_github || null, listeners: new Set() };
  session.rama = new Rama({
    bowlId, repo, planner: planner(), ledger,
    watchLive: DEMO ? async () => true : watchLive,
    onEvent: (ev) => session.listeners.forEach((send) => send(ev))
  });
  bowls.set(bowlId, session);
  return session;
}

// ---- http ----
function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', ...cors() });
  res.end(JSON.stringify(body));
}
function cors() {
  return env.RAMA_SITE_ORIGIN ? {
    'access-control-allow-origin': env.RAMA_SITE_ORIGIN,
    'access-control-allow-headers': 'authorization, content-type, x-owner-github',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-credentials': 'true'
  } : {};
}
async function body(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 1e6) throw Object.assign(new Error('too big'), { status: 413 }); }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, cors()); return res.end(); }
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') return send(res, 200, { ok: true, demo: DEMO });

    // EventSource can't set headers, so the events stream also accepts ?key=
    const key = (req.headers.authorization || '').replace(/^Bearer /, '') || url.searchParams.get('key');
    if (env.RAMA_SITE_KEY && key !== env.RAMA_SITE_KEY) return send(res, 401, { error: 'unauthorized' });

    const m = url.pathname.match(/^\/v1\/bowls\/([a-z0-9-]{1,63})\/(handoff|messages|events|state)$/);
    if (!m) return send(res, 404, { error: 'not found' });
    const [, bowlId, action] = m;
    const owner = req.headers['x-owner-github'] || null;

    if (action === 'handoff' && req.method === 'POST') {
      const h = await body(req);
      const session = await openBowl(bowlId, { ...h, owner_github: h.owner_github || owner });
      return send(res, 200, await session.rama.handoff(h));
    }

    const session = bowls.get(bowlId);
    if (!session) return send(res, 404, { error: 'no session for this bowl. Send the handoff first.' });
    if (session.owner && owner && session.owner.toLowerCase() !== String(owner).toLowerCase()) return send(res, 403, { error: 'not this bowl\'s owner' });

    if (action === 'messages' && req.method === 'POST') return send(res, 200, await session.rama.message(await body(req)));
    if (action === 'state' && req.method === 'GET') return send(res, 200, (await session.rama.result([])).state);
    if (action === 'events' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive', ...cors() });
      const push = (ev) => res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
      session.listeners.add(push);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); session.listeners.delete(push); });
      return;
    }
    return send(res, 405, { error: 'method not allowed' });
  } catch (e) {
    return send(res, e.status || 500, { error: e.status ? e.message : 'server error' });
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, () => console.log(`Rama is listening on :${PORT}${DEMO ? ' (demo mode, in-memory bowls)' : ''}`));
}

export { server };

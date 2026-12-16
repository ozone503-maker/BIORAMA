// Rebuilds a Rama (Claude's engine, unchanged) from a stored document, and serializes it back.
// Bowl repo = the engine's MemoryRepo (demo backend), its commit history stored as per-commit deltas.
import { Rama, BUCKET_TOTAL } from '../engine/src/rama.js';
import { ScriptedPlanner } from '../engine/src/planner.js';
import { ModelPlanner } from '../engine/src/model.js';
import { MemoryRepo } from '../engine/src/backends/memory.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const enc = (v) => (v instanceof Uint8Array ? { __b64: Buffer.from(v).toString('base64') } : v);
const dec = (v) => (v && typeof v === 'object' && v.__b64 ? new Uint8Array(Buffer.from(v.__b64, 'base64')) : v);

export function planner() {
  const scripted = new ScriptedPlanner();
  if (!env.RAMA_MODEL_PROVIDER) return scripted;
  return new ModelPlanner({ provider: env.RAMA_MODEL_PROVIDER, apiKey: env.RAMA_MODEL_KEY, model: env.RAMA_MODEL, baseUrl: env.RAMA_MODEL_BASE_URL, fallback: scripted });
}

export function templateFiles(vars) {
  const root = fileURLToPath(new URL('../bowl/', import.meta.url));
  const out = {};
  const walk = (d) => readdirSync(d).forEach((n) => { const f = join(d, n); if (statSync(f).isDirectory()) return walk(f);
    let t = readFileSync(f, 'utf8'); for (const [k, v] of Object.entries(vars)) t = t.split(k).join(v); out[relative(root, f).split('\\').join('/')] = t; });
  walk(root);
  return out;
}

class DocLedger {
  constructor(doc) { this.doc = doc; }
  async get() { return { used: this.doc.used || 0, total: BUCKET_TOTAL + (this.doc.topup || 0) }; }
  async add(_b, n = 1) { this.doc.used = (this.doc.used || 0) + n; return this.get(); }
}

function repoFromDoc(doc) {
  const repo = Object.create(MemoryRepo.prototype);
  repo._protections = { nonFastForward: true, deletion: true, defaultBranch: 'main' };
  repo.commits = [];
  let files = {};
  for (const c of doc.commits) {
    files = { ...files };
    for (const [p, v] of Object.entries(c.delta)) { if (v === null) delete files[p]; else files[p] = dec(v); }
    repo.commits.push({ sha: c.sha, parent: c.parent, message: c.message, author: c.author, paths: c.paths, date: c.date, files });
  }
  return repo;
}

function repoToDoc(repo) {
  const out = []; let prev = {};
  for (const c of repo.commits) {
    const delta = {};
    for (const p of Object.keys(c.files)) if (prev[p] !== c.files[p]) delta[p] = enc(c.files[p]);
    for (const p of Object.keys(prev)) if (!(p in c.files)) delta[p] = null;
    out.push({ sha: c.sha, parent: c.parent, message: c.message, author: c.author, paths: c.paths, date: c.date, delta });
    prev = c.files;
  }
  return out;
}

export function newDoc(bowlId, h) {
  const repo = new MemoryRepo(templateFiles({
    '{{OWNER_NAME}}': h.owner_name || 'Friend', '{{OWNER_TAGLINE}}': '', '{{OWNER_BIO}}': '',
    '{{BOWL_DOMAIN}}': h.bowl_domain || `${bowlId}.space`, '{{BOWL_PUBLIC_KEY}}': 'demo-key', '{{CREATED_DATE}}': new Date().toISOString()
  }));
  return { v: 1, demo: true, bowl: bowlId, owner: h.owner_github, created: new Date().toISOString(), used: 0, commits: repoToDoc(repo), rama: {}, events: [], evn: 0 };
}

// Build a live Rama from the doc; events emitted during this invocation are appended to doc.events.
export function hydrate(doc) {
  const repo = repoFromDoc(doc);
  const rama = new Rama({
    bowlId: doc.bowl, repo, planner: planner(), ledger: new DocLedger(doc),
    watchLive: async () => true, // demo backend: no host to watch; a real bowl uses the domain check from server.js
    onEvent: (ev) => { doc.evn = (doc.evn || 0) + 1; doc.events.push({ n: doc.evn, t: Date.now(), ev }); doc.events = doc.events.slice(-40); }
  });
  const s = doc.rama || {};
  rama.pending = s.pending ?? null; rama.pendingScope = s.pendingScope ?? null;
  rama.protectionsOk = s.protectionsOk ?? null; rama.protectionsCheckedAt = s.protectionsCheckedAt || 0;
  if (s.bowlDomain) rama.bowlDomain = s.bowlDomain;
  return { rama, repo };
}

export function dehydrate(doc, { rama, repo }) {
  doc.commits = repoToDoc(repo);
  doc.rama = { pending: rama.pending, pendingScope: rama.pendingScope, protectionsOk: rama.protectionsOk, protectionsCheckedAt: rama.protectionsCheckedAt, bowlDomain: rama.bowlDomain };
  doc.updated = new Date().toISOString();
  return doc;
}

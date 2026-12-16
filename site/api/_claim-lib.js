// Shared code for the bowl claim flow (TEST MODE ONLY).
// Nothing here can charge a real card or buy a real domain:
//  - payments are either Stripe test mode (key must start sk_test_ or rk_test_) or a built-in fake checkout
//  - the .space domain registration is simulated: a record is written, nothing is bought
//  - the bowl itself is really built from bowl-template/ and served at /test-bowls/<name>/
// The whole flow is off unless BIORAMA_CLAIM_MODE=test, so merging this changes nothing on a site without that env var.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const PRICE_CENTS = 9900;
export const RENEWAL_NOTE = 'about $22 a year after the first year';
export const PENDING_HOLD_MS = 30 * 60 * 1000;

// ---------- config ----------
export function config(env = process.env) {
  const mode = env.BIORAMA_CLAIM_MODE === 'test' ? 'test' : 'off';
  const key = env.STRIPE_SECRET_KEY || '';
  let payments = 'fake';
  let problem = null;
  if (key) {
    if (/^(sk|rk)_test_/.test(key)) payments = 'stripe-test';
    else { payments = 'blocked'; problem = 'STRIPE_SECRET_KEY is not a test key. The claim flow only runs in test mode, so it refuses live keys'; }
  }
  const store = env.BLOB_READ_WRITE_TOKEN ? 'blob' : 'memory';
  if (store === 'memory' && env.VERCEL && !problem) { payments = 'blocked'; problem = 'BLOB_READ_WRITE_TOKEN is missing, so test claims would not be saved'; }
  return { mode, payments, problem, stripeKey: payments === 'stripe-test' ? key : '', webhookSecret: env.STRIPE_WEBHOOK_SECRET || '', store };
}

// ---------- names ----------
const RESERVED = new Set(['www', 'api', 'admin', 'root', 'mail', 'email', 'support', 'help', 'biorama', 'brobots', 'brobot', 'rama', 'claim', 'test', 'bowl', 'bowls', 'board', 'directory', 'money', 'news', 'setup', 'fruitypuppy', 'flashtown', 'login', 'signup', 'billing', 'security', 'abuse', 'postmaster', 'hostmaster', 'webmaster']);
// Simulated registry: in test mode these .space names act as already owned by someone else.
const SIM_TAKEN = new Set(['google', 'facebook', 'meta', 'amazon', 'apple', 'microsoft', 'tesla', 'nasa', 'spacex', 'openai', 'anthropic', 'tiktok', 'youtube', 'twitter', 'x', 'instagram', 'netflix', 'space', 'hello', 'home', 'my']);
let botSlugs = null;
async function brobotSlugs() {
  if (botSlugs) return botSlugs;
  botSlugs = new Set();
  try {
    const d = JSON.parse(await readSiteFile('data/brobots.json'));
    for (const b of d.bots || []) if (b.slug) { botSlugs.add(b.slug); botSlugs.add(b.slug.replace(/-/g, '')); }
  } catch { /* directory file missing: no bot names reserved */ }
  return botSlugs;
}

export function normalizeName(raw) {
  return String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.space$/, '');
}

// Returns null when the name is well formed, otherwise a plain reason.
export function nameProblem(name) {
  if (!name) return 'Type a name first';
  if (name.length < 2) return 'Use at least 2 characters';
  if (name.length > 63) return 'Keep it to 63 characters or fewer';
  if (!/^[a-z0-9-]+$/.test(name)) return 'Use only letters, numbers and hyphens';
  if (name.startsWith('-') || name.endsWith('-')) return "A name can't start or end with a hyphen";
  if (name.slice(2, 4) === '--') return "A name can't have two hyphens in the third and fourth spots";
  return null;
}

export async function checkName(store, raw, now = Date.now()) {
  const name = normalizeName(raw);
  const domain = name + '.space';
  const bad = nameProblem(name);
  if (bad) return { name, domain, available: false, reason: bad };
  if (RESERVED.has(name)) return { name, domain, available: false, reason: 'That name is kept for Biorama itself' };
  if ((await brobotSlugs()).has(name)) return { name, domain, available: false, reason: 'A BroBot already lives at that name' };
  if (SIM_TAKEN.has(name)) return { name, domain, available: false, reason: 'Someone else already owns that .space name (simulated registry)' };
  const c = await store.getClaim(name);
  if (c && (c.status === 'paid' || (c.status === 'pending' && now - Date.parse(c.created_at) < PENDING_HOLD_MS))) {
    return { name, domain, available: false, reason: c.status === 'paid' ? 'That bowl has already been claimed' : 'Someone is checking out with that name right now' };
  }
  return { name, domain, available: true, reason: null };
}

// ---------- ids ----------
export const newClaimId = () => randomBytes(18).toString('hex');
export const refOf = (id) => createHash('sha256').update(String(id)).digest('hex');
export function sameRef(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------- storage (Vercel Blob in deploys, memory locally) ----------
// Records hold no email, card or address: Stripe keeps those. Only the claim ref (a hash) is stored, never the claim id.
const mem = new Map();
export function memoryStore() {
  return {
    kind: 'memory',
    async getClaim(n) { return mem.has('c/' + n) ? JSON.parse(mem.get('c/' + n)) : null; },
    async putClaim(c) { mem.set('c/' + c.name, JSON.stringify(c)); },
    async getBowl(n) { return mem.has('b/' + n) ? JSON.parse(mem.get('b/' + n)) : null; },
    async putBowl(n, files) { mem.set('b/' + n, JSON.stringify(files)); },
    _reset() { mem.clear(); },
  };
}
export function blobStore() {
  const P = (k, n) => `claims-test/${k}/${n}.json`;
  async function get(path) {
    const { head, BlobNotFoundError } = await import('@vercel/blob');
    try {
      const meta = await head(path);
      const r = await fetch(meta.url + '?v=' + Date.parse(meta.uploadedAt), { cache: 'no-store' });
      if (!r.ok) throw new Error('blob ' + r.status);
      return await r.json();
    } catch (e) { if (e instanceof BlobNotFoundError) return null; throw e; }
  }
  async function put(path, data) {
    const { put } = await import('@vercel/blob');
    await put(path, JSON.stringify(data), { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  }
  return {
    kind: 'blob',
    getClaim: (n) => get(P('claims', n)),
    putClaim: (c) => put(P('claims', c.name), c),
    getBowl: (n) => get(P('bowls', n)),
    putBowl: (n, files) => put(P('bowls', n), files),
  };
}
export const storeFor = (cfg) => (cfg.store === 'blob' ? blobStore() : memoryStore());

// ---------- template + bowl build (same rules as bowlkit.js) ----------
export const BOWL_FILES = ['index.html', 'theme.css', 'feed.json', 'content/posts/welcome.md', 'board-pin.json', 'guestbook.html', '.well-known/biorama.json', 'agent/persona.md', 'agent/standing-orders.md', 'agent/takes.md', 'agent/sources.md', 'README.md'];
const PLACEHOLDERS = ['OWNER_NAME', 'OWNER_TAGLINE', 'OWNER_BIO', 'BOWL_DOMAIN', 'BOWL_PUBLIC_KEY', 'CREATED_DATE'];
let siteRoot = process.cwd();
export function setSiteRoot(p) { siteRoot = p; }
async function readSiteFile(rel, origin) {
  try { return await readFile(join(siteRoot, rel), 'utf8'); }
  catch (e) {
    if (!origin) throw e;
    const r = await fetch(new URL('/' + rel, origin), { cache: 'no-store' });
    if (!r.ok) throw new Error(rel + ' ' + r.status);
    return r.text();
  }
}
export async function loadTemplate(origin) {
  const out = {};
  for (const f of BOWL_FILES) out[f] = await readSiteFile('bowl-template/' + f, origin);
  return out;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function substitute(files, vals) {
  const out = {};
  for (const [f, text] of Object.entries(files)) {
    let t = text;
    for (const k of PLACEHOLDERS) {
      const v = vals[k] == null ? '' : String(vals[k]);
      const r = /\.html$/.test(f) ? esc(v) : /\.json$/.test(f) ? JSON.stringify(v).slice(1, -1) : v;
      t = t.split('{{' + k + '}}').join(r);
    }
    out[f] = t;
  }
  return out;
}
const clip = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
export function cleanDetails(d = {}) {
  return { owner_name: clip(d.owner_name, 60), tagline: clip(d.tagline, 140), bio: clip(d.bio, 1200), feel: clip(d.feel, 140) };
}
export function bowlValues(claim) {
  const d = claim.details || {};
  return {
    OWNER_NAME: d.owner_name || 'Your Name',
    OWNER_TAGLINE: d.tagline || 'Your tagline',
    OWNER_BIO: d.bio || (d.feel ? 'I want it to feel like ' + d.feel : 'A room of my own'),
    BOWL_DOMAIN: claim.domain,
    BOWL_PUBLIC_KEY: 'TEST-MODE-KEY-NOT-REAL',
    CREATED_DATE: (claim.paid_at || claim.created_at).slice(0, 10),
  };
}

// ---------- simulated domain registration ----------
// Mirrors Jessie's plan: BroBots registers the first year, then moves the domain into the owner's own Vercel account.
export function simulateDomain(claim, now = new Date()) {
  const exp = new Date(now); exp.setUTCFullYear(exp.getUTCFullYear() + 1);
  return {
    domain: claim.domain,
    simulated: true,
    registrar: 'Simulated registry (test mode, nothing bought)',
    registrant: claim.details?.owner_name || 'Bowl owner',
    registered_at: now.toISOString(),
    expires_at: exp.toISOString(),
    first_year: 'included in the $99',
    renewal: RENEWAL_NOTE,
    dns: [{ type: 'A', name: '@', value: '76.76.21.21' }, { type: 'CNAME', name: 'www', value: 'cname.vercel-dns.com' }],
    next_in_live_mode: 'Move the domain into the owner\'s own Vercel account',
  };
}

// ---------- provisioning (idempotent) ----------
export async function provision(store, claim, { origin, payment } = {}) {
  if (claim.status === 'paid' && claim.bowl) return claim;
  const now = new Date();
  claim.status = 'paid';
  claim.paid_at = claim.paid_at || now.toISOString();
  if (payment) claim.payment = payment;
  claim.registration = claim.registration || simulateDomain(claim, now);
  await buildBowl(store, claim, origin);
  claim.repo = { status: 'skipped in test mode', note: 'In live mode the bowl goes into a repo on the owner\'s GitHub and a project on their Vercel' };
  await store.putClaim(claim);
  return claim;
}
export async function buildBowl(store, claim, origin) {
  const files = substitute(await loadTemplate(origin), bowlValues(claim));
  await store.putBowl(claim.name, files);
  claim.bowl = { url: `/test-bowls/${claim.name}/`, built_at: new Date().toISOString(), files: Object.keys(files).length };
  return files;
}

// What the browser may see about a claim
export function publicClaim(c) {
  if (!c) return null;
  return { name: c.name, domain: c.domain, status: c.status, created_at: c.created_at, paid_at: c.paid_at || null, details: c.details, registration: c.registration || null, bowl: c.bowl || null, repo: c.repo || null, payment: c.payment ? { provider: c.payment.provider, test: true } : null, test_mode: true };
}

// ---------- Stripe (test mode only, plain REST, no SDK) ----------
export async function stripeCreateSession(cfg, claim, origin, fetchImpl = fetch) {
  if (cfg.payments !== 'stripe-test') throw new Error('Stripe test mode is not configured');
  const p = new URLSearchParams({
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(PRICE_CENTS),
    'line_items[0][price_data][product_data][name]': `Biorama bowl: ${claim.domain}`,
    'line_items[0][price_data][product_data][description]': 'One-time. Includes the .space domain for the first year and setup. Test mode',
    client_reference_id: claim.name,
    'metadata[bowl]': claim.name,
    'metadata[claim_ref]': claim.ref,
    'metadata[biorama_test]': '1',
    'payment_intent_data[metadata][bowl]': claim.name,
    success_url: `${origin}/claim?step=4&bowl=${claim.name}&paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/claim?step=3&bowl=${claim.name}&cancelled=1`,
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60),
  });
  const r = await fetchImpl('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${cfg.stripeKey}`, 'content-type': 'application/x-www-form-urlencoded' }, body: p.toString() });
  const s = await r.json();
  if (!r.ok) throw new Error('Stripe said: ' + (s.error?.message || r.status));
  if (s.livemode) throw new Error('Stripe returned a live session. Refusing');
  return s;
}
export async function stripeGetSession(cfg, id, fetchImpl = fetch) {
  if (!/^cs_test_[A-Za-z0-9]+$/.test(id)) throw new Error('not a test checkout session');
  const r = await fetchImpl('https://api.stripe.com/v1/checkout/sessions/' + id, { headers: { authorization: `Bearer ${cfg.stripeKey}` } });
  const s = await r.json();
  if (!r.ok) throw new Error('Stripe said: ' + (s.error?.message || r.status));
  return s;
}
// Stripe-Signature: t=<unix>,v1=<hex>[,v1=...]
export function verifyStripeSignature(payload, header, secret, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  let t = null; const sigs = [];
  for (const kv of String(header).split(',')) { const [k, v] = kv.split('='); if (k === 't') t = Number(v); else if (k === 'v1' && v) sigs.push(v); }
  if (!t || !sigs.length || Math.abs(nowSec - t) > toleranceSec) return false;
  const want = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return sigs.some((s) => sameRef(s, want));
}

// Checks a completed Stripe session against the stored claim, then provisions
export async function settleStripeSession(store, session, origin) {
  if (session.livemode) return { ok: false, status: 400, error: 'Live payments are refused in test mode' };
  const name = session.metadata?.bowl, ref = session.metadata?.claim_ref;
  if (!name || !ref) return { ok: false, status: 400, error: 'That checkout is not a Biorama claim' };
  if (session.payment_status !== 'paid') return { ok: false, status: 402, error: 'That checkout is not paid yet' };
  const claim = await store.getClaim(name);
  if (!claim || !sameRef(claim.ref, ref)) return { ok: false, status: 409, error: 'That checkout does not match a claim we have' };
  await provision(store, claim, { origin, payment: { provider: 'stripe-test', session: session.id, amount: session.amount_total } });
  return { ok: true, claim };
}

// ---------- small http helpers ----------
export const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const hits = new Map();
export function limited(req, max = 60, windowMs = 60_000) {
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const now = Date.now(); const arr = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return arr.length > max;
}
export const _resetLimits = () => hits.clear();

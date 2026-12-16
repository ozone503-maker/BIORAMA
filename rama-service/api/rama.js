// Rama service on Vercel Functions (Fluid compute). Protocol: bowl/agent/chat-protocol.md v1.
// Security: RAMA_SITE_KEY is REQUIRED (no key configured = refuse to serve). The key is accepted ONLY in
// the Authorization header — never from ?key= — so it can only come from the site's server-side proxy.
import { timingSafeEqual } from 'node:crypto';
import { load, save } from '../lib/store.js';
import { newDoc, hydrate, dehydrate } from '../lib/session.js';
import { checkLimits, rateLimitEnabled } from '../lib/ratelimit.js';

const env = process.env;
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

function keyOk(req) {
  const want = env.RAMA_SITE_KEY || '';
  const got = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!want || want.length < 24 || !got) return false;
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readBody(req) {
  const raw = await req.text();
  if (raw.length > 64_000) throw Object.assign(new Error('too large'), { status: 413 });
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

async function withSession(owner, bowl, fn, { create = null } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let cur = await load(owner, bowl);
    let doc, etag = null, old = [];
    if (create) { doc = create(); etag = cur ? cur.etag : null; old = cur ? cur.old : []; }
    else { if (!cur) return json(404, { error: 'no session for this bowl. Send the handoff first.' }); doc = cur.doc; etag = cur.etag; old = cur.old; }
    const live = hydrate(doc);
    const result = await fn(live.rama);
    dehydrate(doc, live);
    try { await save(owner, bowl, doc, etag, old); return json(200, result); }
    catch (e) { console.error('save failed', attempt, e && e.message); if (e && e.conflict) continue; throw e; }
  }
  return json(409, { error: 'busy, try again' });
}

async function handle(req) {
  const url = new URL(req.url);
  if (url.pathname === '/healthz' || url.searchParams.get('action') === 'healthz') return json(env.RAMA_SITE_KEY ? 200 : 503, { ok: !!env.RAMA_SITE_KEY, demo: true, model: env.RAMA_MODEL || null, storage: 'vercel-blob', ratelimit: rateLimitEnabled });
  if (!env.RAMA_SITE_KEY) return json(503, { error: 'Rama is not configured (RAMA_SITE_KEY missing). Refusing to serve.' });
  if (url.searchParams.has('key')) return json(400, { error: 'keys are never accepted in the URL' });
  if (!keyOk(req)) return json(401, { error: 'unauthorized' });

  const bowl = url.searchParams.get('bowl') || '', action = url.searchParams.get('action') || '';
  if (!/^[a-z0-9-]{1,63}$/.test(bowl) || !['handoff', 'messages', 'events', 'state'].includes(action)) return json(404, { error: 'not found' });
  const owner = (req.headers.get('x-owner-github') || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(owner)) return json(403, { error: 'owner required' });
  if (action !== 'events') {
    const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const lim = await checkLimits({ ip, owner, bowl, write: action === 'handoff' || action === 'messages' });
    if (lim) return json(429, { error: 'Slow down a little — try again in a minute.', scope: lim.scope }, { 'retry-after': String(lim.retryAfter) });
  }

  if (action === 'handoff' && req.method === 'POST') {
    const h = await readBody(req);
    if (h.owner_github && h.owner_github.toLowerCase() !== owner.toLowerCase()) return json(403, { error: "not this bowl's owner" });
    return withSession(owner, bowl, (rama) => rama.handoff(h), { create: () => newDoc(bowl, { ...h, owner_github: owner }) });
  }
  if (action === 'messages' && req.method === 'POST') { const m = await readBody(req); return withSession(owner, bowl, (rama) => rama.message(m)); }
  if (action === 'state' && req.method === 'GET') {
    const cur = await load(owner, bowl); if (!cur) return json(404, { error: 'no session for this bowl. Send the handoff first.' });
    return json(200, (await hydrate(cur.doc).rama.result([])).state);
  }
  if (action === 'events' && req.method === 'GET') {
    // Functions are stateless, so the stream replays status events stored with the session since Last-Event-ID,
    // then closes; EventSource reconnects after `retry`. State in every reply remains the source of truth.
    const cur = await load(owner, bowl); if (!cur) return json(404, { error: 'no session for this bowl. Send the handoff first.' });
    const last = Number(req.headers.get('last-event-id') || url.searchParams.get('since') || 0);
    const recent = (cur.doc.events || []).filter((e) => e.n > last && (last > 0 || Date.now() - e.t < 120000));
    const body = 'retry: 15000\n\n' + recent.map((e) => `id: ${e.n}\nevent: ${e.ev.type}\ndata: ${JSON.stringify(e.ev)}\n\n`).join('');
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
  }
  return json(405, { error: 'method not allowed' });
}

async function run(req) {
  try { return await handle(req); }
  catch (e) { console.error('rama error', e && e.stack || e); return json(e.status || 500, { error: e.status ? e.message : 'server error' }); }
}
export const GET = run;
export const POST = run;

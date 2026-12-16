// /api/rama — the site's server-side proxy to the Rama service (chat-protocol.md §1).
// Adds Authorization: Bearer <RAMA_SITE_KEY> and X-Owner-Github. The key never reaches a browser.
// DEMO identity: until site sign-in exists, each browser gets a random demo owner id (HttpOnly cookie),
// so every visitor gets their own demo bowl. Basic per-IP rate limit + request size limit.
import { randomBytes } from 'node:crypto';

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 60_000, MAX_PER_WINDOW = 40; // per IP, per warm instance (basic; not global)
const hits = new Map();

function limited(ip) {
  const now = Date.now(); const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  return arr.length > MAX_PER_WINDOW;
}
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

async function handle(req) {
  const base = process.env.RAMA_SERVICE_URL, key = process.env.RAMA_SITE_KEY;
  if (!base || !key) return json(503, { error: 'Rama is not configured on this site.' });
  const url = new URL(req.url);
  const bowl = url.searchParams.get('bowl') || '', action = url.searchParams.get('action') || '';
  if (!/^[a-z0-9-]{1,63}$/.test(bowl) || !['handoff', 'messages', 'events', 'state'].includes(action)) return json(404, { error: 'not found' });
  const okMethod = (action === 'handoff' || action === 'messages') ? 'POST' : 'GET';
  if (req.method !== okMethod) return json(405, { error: 'method not allowed' });
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return json(403, { error: 'cross-site request refused' });

  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (action !== 'events' && limited(ip)) return json(429, { error: 'Slow down a little and try again in a minute' }, { 'retry-after': '60' });

  let body;
  if (okMethod === 'POST') {
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX_BODY) return json(413, { error: 'too large' });
    body = await req.text();
    if (body.length > MAX_BODY) return json(413, { error: 'too large' });
  }

  const cookie = req.headers.get('cookie') || '';
  let id = (cookie.match(/(?:^|;\s*)bv=([a-z0-9]{20})/) || [])[1];
  // Only the handoff mints a demo identity, so parallel requests (e.g. the events stream) can't race it.
  if (!id && action !== 'handoff') return json(404, { error: 'no session for this bowl. Send the handoff first.' });
  const setCookie = id ? null : (id = randomBytes(10).toString('hex'), `bv=${id}; Path=/api/rama; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`);

  const headers = { authorization: `Bearer ${key}`, 'x-owner-github': `demo-${id}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const last = req.headers.get('last-event-id'); if (last) headers['last-event-id'] = last;

  const r = await fetch(`${base.replace(/\/$/, '')}/v1/bowls/${bowl}/${action}`, { method: okMethod, headers, body, signal: AbortSignal.timeout(115_000) });
  const out = new Headers({ 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
  if (setCookie) out.append('set-cookie', setCookie);
  // Pass Rama's Retry-After through on 429 so the browser can back off correctly.
  if (r.status === 429) {
    const ra = r.headers.get('retry-after');
    if (ra) out.set('retry-after', ra);
  }
  return new Response(r.body, { status: r.status, headers: out });
}

async function run(req) {
  try { return await handle(req); }
  catch (e) { console.error('rama proxy error', e && e.message); return json(502, { error: "Couldn't reach Rama just now." }); }
}
export const GET = run;
export const POST = run;

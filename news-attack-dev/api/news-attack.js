// POST /api/news-attack {url} — Shark attack on one news story.
// Cost controls: cache first (each story is attacked once, later clicks are free), a global daily
// cap on NEW attacks (NEWS_ATTACK_DAILY_CAP, default 20), a per-IP daily limit plus a per-minute
// throttle, ONE xAI call with one search round and a tight token cap, and no retries. If xAI
// says credits/billing (401/402/403) the shark "rests" for a few hours without calling again.
import { head, put, BlobNotFoundError } from '@vercel/blob';
import { createHash } from 'node:crypto';
import { normPost } from './_news-lib.js';
import { ATTACK_DEFAULTS, attackRequestBody, parseAttack, usageMeta, isRestingError, keyOf, mockResponse } from './_attack-lib.js';
import { PATH as DIGEST } from './news.js';
export const maxDuration = 60;

const env = process.env;
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };
const PROD = env.VERCEL_ENV === 'production';
const ROOT = PROD ? 'news/attack/' : 'news/attack-preview/';           // preview never touches the prod cache
const MOCK = !PROD && env.NEWS_ATTACK_MOCK === '1';                      // mock is refused on production
const CAP = int(env.NEWS_ATTACK_DAILY_CAP, 20);
const PER_IP = int(env.NEWS_ATTACK_PER_IP, 4);                           // new attacks per IP per day
const USD_CAP = parseFloat(env.NEWS_ATTACK_DAILY_USD || '0') || 0;       // optional dollar backstop, 0 = off
const REST_HOURS = int(env.NEWS_ATTACK_REST_HOURS, 6);

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const dayHST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Honolulu', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

async function readJSON(path) {
  try { const m = await head(path); const r = await fetch(m.url + '?v=' + Date.parse(m.uploadedAt), { cache: 'no-store' }); return r.ok ? await r.json() : null; }
  catch (e) { if (!(e instanceof BlobNotFoundError)) console.error('blob read', path, e && e.message); return null; }
}
const writeJSON = (path, data) => put(path, JSON.stringify(data), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });

// Simple per-instance throttle on all requests (cache hits included): 12 per minute per IP.
const hits = new Map();
function throttled(ip) {
  const now = Date.now(), w = (hits.get(ip) || []).filter((t) => now - t < 6e4); w.push(now); hits.set(ip, w);
  if (hits.size > 5000) hits.clear();
  return w.length > 12;
}
const inflight = new Map();

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown').split(',')[0].trim();
  if (throttled(ip)) return json(429, { state: 'slow' });
  let body = {}; try { body = await req.json(); } catch {}
  const post = normPost(body.url);
  if (!post) return json(400, { state: 'error', error: 'bad story url' });
  const key = keyOf(post.url), cachePath = `${ROOT}cache/${key}.json`;

  if (MOCK && ['resting', 'full', 'slow'].includes(body.mockState)) return json(200, { state: body.mockState, mock: true });

  if (!MOCK) { const hit = await readJSON(cachePath); if (hit && hit.attack) return json(200, { state: 'ok', cached: true, ...hit }); }

  const digest = await readJSON(DIGEST);
  let story = null;
  for (const s of (digest && digest.sections) || []) for (const it of s.items || []) if ((it.urls || []).some((u) => (normPost(u) || {}).id === post.id)) story = story || it;
  if (!story && MOCK && body.headline) story = { headline: String(body.headline).slice(0, 160), summary: String(body.summary || '').slice(0, 240), handle: post.handle, urls: [post.url] };
  if (!story) return json(404, { state: 'gone' });
  story = { headline: story.headline, summary: story.summary, handle: story.handle, urls: (story.urls || []).map(normPost).filter(Boolean).map((p) => p.url) };

  if (MOCK) {
    const attack = parseAttack(mockResponse(story), story);
    return json(200, { state: 'ok', mock: true, url: post.url, story: { headline: story.headline, handle: story.handle }, attacked: new Date().toISOString(), attack });
  }

  const apiKey = env.XAI_API_KEY;
  if (!apiKey) return json(200, { state: 'resting', why: 'no key' });
  const rest = await readJSON(`${ROOT}resting.json`);
  if (rest && Date.parse(rest.until) > Date.now()) return json(200, { state: 'resting', until: rest.until });

  // Daily budget: reserve a slot BEFORE calling, release it if the call fails.
  const day = dayHST(), dayPath = `${ROOT}days/${day}.json`;
  const ipKey = createHash('sha256').update((env.CRON_SECRET || 'biorama') + ip).digest('hex').slice(0, 12);
  const count = (await readJSON(dayPath)) || { day, n: 0, usd: 0, ips: {} };
  if (count.n >= CAP || (USD_CAP && count.usd >= USD_CAP)) return json(200, { state: 'full', cap: CAP });
  if ((count.ips[ipKey] || 0) >= PER_IP) return json(429, { state: 'slow' });
  if (inflight.has(key)) return json(200, await inflight.get(key));

  const run = (async () => {
    count.n++; count.ips[ipKey] = (count.ips[ipKey] || 0) + 1; await writeJSON(dayPath, count);
    const release = async () => { const c = (await readJSON(dayPath)) || count; c.n = Math.max(0, c.n - 1); c.ips[ipKey] = Math.max(0, (c.ips[ipKey] || 1) - 1); await writeJSON(dayPath, c); };
    const opts = { model: env.NEWS_ATTACK_MODEL || ATTACK_DEFAULTS.model, maxTurns: int(env.NEWS_ATTACK_MAX_TURNS, ATTACK_DEFAULTS.maxTurns),
      maxOutputTokens: int(env.NEWS_ATTACK_MAX_TOKENS, ATTACK_DEFAULTS.maxOutputTokens) };
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 55000);
    let r, txt;
    try {
      r = await fetch('https://api.x.ai/v1/responses', { method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify(attackRequestBody(story, opts)) });
      txt = await r.text();
    } catch (e) { clearTimeout(t); await release(); console.error('attack fetch', e && e.message); return { state: 'error' }; }
    clearTimeout(t);
    if (!r.ok) {
      await release(); console.error('attack xAI', r.status, txt.slice(0, 300));
      if (isRestingError(r.status, txt)) { const until = new Date(Date.now() + REST_HOURS * 36e5).toISOString(); await writeJSON(`${ROOT}resting.json`, { until, status: r.status }); return { state: 'resting', until }; }
      return { state: r.status === 429 ? 'slow' : 'error' };
    }
    let resp, attack;
    try { resp = JSON.parse(txt); attack = parseAttack(resp, story); }
    catch (e) { console.error('attack parse', e && e.message); const c = (await readJSON(dayPath)) || count; c.usd = +(c.usd + (usageMeta(resp && resp.usage).cost_usd || 0)).toFixed(4); await writeJSON(dayPath, c); return { state: 'error' }; }
    const meta = usageMeta(resp.usage);
    const entry = { v: 1, key, url: post.url, story: { headline: story.headline, handle: story.handle }, attacked: new Date().toISOString(), model: opts.model, attack, meta };
    await writeJSON(cachePath, entry);
    const c = (await readJSON(dayPath)) || count; c.usd = +((c.usd || 0) + (meta.cost_usd || 0)).toFixed(4); await writeJSON(dayPath, c);
    return { state: 'ok', cached: false, ...entry };
  })();
  inflight.set(key, run);
  try { return json(200, await run); } finally { inflight.delete(key); }
}

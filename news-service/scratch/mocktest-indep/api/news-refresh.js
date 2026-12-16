// GET /api/news-refresh — run by Vercel Cron (vercel.json "crons", once a day). Builds a fresh
// digest with ONE xAI X-search call and saves it to Blob. Requires Authorization: Bearer <CRON_SECRET>.
// If the call fails or returns too little, the last good digest stays in place. No retries.
// Three sections (Current, Ancient, Future); legacy-media items are dropped before saving.
import { head, put } from '@vercel/blob';
import { buildDigest, DEFAULTS } from './_news-lib.js';
import { PATH } from './news.js';
export const maxDuration = 300;
const json = (status, body) => new Response(JSON.stringify(body, null, 1), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json(401, { error: 'unauthorized' });
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return json(503, { error: 'XAI_API_KEY is not set' });
  let prev = null;
  try { const m = await head(PATH); prev = await (await fetch(m.url + '?v=' + Date.parse(m.uploadedAt), { cache: 'no-store' })).json(); } catch {}
  const { digest, report, meta } = await buildDigest({ apiKey, prev,
    model: process.env.NEWS_MODEL || DEFAULTS.model,
    maxTurns: int(process.env.NEWS_MAX_TURNS, DEFAULTS.maxTurns),
    maxOutputTokens: int(process.env.NEWS_MAX_OUTPUT_TOKENS, DEFAULTS.maxOutputTokens),
    searchBudget: int(process.env.NEWS_SEARCH_BUDGET, DEFAULTS.searchBudget) });
  const total = digest.sections.reduce((n, s) => n + s.items.length, 0);
  const freshItems = digest.sections.filter((s) => s.fresh).reduce((n, s) => n + s.items.length, 0);
  if (meta.error || freshItems < 5 || total < 5) return json(502, { saved: false, reason: 'too little fresh news, kept the previous digest', meta, report });
  await put(PATH, JSON.stringify(digest), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
  return json(200, { saved: true, generated: digest.generated, total, meta, report });
}

// GET /api/news-refresh — run by Vercel Cron (vercel.json "crons"). Builds a fresh digest with
// xAI X search and saves it to Blob. Requires Authorization: Bearer <CRON_SECRET>.
import { head, put } from '@vercel/blob';
import { buildDigest } from './_news-lib.js';
import { PATH } from './news.js';
export const maxDuration = 600;
const json = (status, body) => new Response(JSON.stringify(body, null, 1), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json(401, { error: 'unauthorized' });
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return json(503, { error: 'XAI_API_KEY is not set' });
  let prev = null;
  try { const m = await head(PATH); prev = await (await fetch(m.url + '?v=' + Date.parse(m.uploadedAt), { cache: 'no-store' })).json(); } catch {}
  const { digest, report } = await buildDigest({ apiKey, model: process.env.NEWS_MODEL || 'grok-4.7', prev });
  const total = digest.sections.reduce((n, s) => n + s.items.length, 0);
  const freshCount = report.filter((r) => r.ok && r.n).length;
  if (!freshCount || total < 5) return json(502, { saved: false, reason: 'too little fresh news, kept the previous digest', report });
  await put(PATH, JSON.stringify(digest), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
  return json(200, { saved: true, generated: digest.generated, total, report });
}

// GET /api/news — the latest news digest (written to Vercel Blob by /api/news-refresh on a cron).
// Every read is scrubbed with cleanDigest so items from legacy/corporate media (handle, link
// domain or outlet name) vanish from the page, including ones saved in older cached digests.
import { head, BlobNotFoundError } from '@vercel/blob';
import { cleanDigest } from './_news-lib.js';
export const PATH = 'news/latest.json';
const json = (status, body, cache) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache, 'access-control-allow-origin': '*' } });

export async function GET() {
  try {
    const meta = await head(PATH);
    const r = await fetch(meta.url + '?v=' + Date.parse(meta.uploadedAt), { cache: 'no-store' });
    if (!r.ok) throw new Error('blob ' + r.status);
    return json(200, cleanDigest(await r.json()), 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600');
  } catch (e) {
    const missing = e instanceof BlobNotFoundError;
    if (!missing) console.error('news read failed', e);
    return json(missing ? 404 : 502, { error: missing ? 'No news yet. The first update has not run.' : 'News is unavailable right now.' }, 'no-store');
  }
}

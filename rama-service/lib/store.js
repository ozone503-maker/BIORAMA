// Session store on Vercel Blob (private). Append-only versions per (owner, bowl):
//   sessions/<owner>/<bowl>/<seq>.json   (seq zero-padded; each version written once, never overwritten)
// Load = list the prefix (consistent API) and read the newest version (immutable path, so no stale cache).
// Save = write seq+1 with allowOverwrite:false; if another invocation already wrote it, we retry (optimistic lock).
import { put, get, list, del } from '@vercel/blob';

const prefix = (owner, bowl) => `sessions/${encodeURIComponent(owner)}/${bowl}/`;
const pad = (n) => String(n).padStart(9, '0');

export async function load(owner, bowl) {
  const { blobs } = await list({ prefix: prefix(owner, bowl), limit: 1000 });
  if (!blobs.length) return null;
  const seqOf = (b) => Number(b.pathname.slice(prefix(owner, bowl).length).replace('.json', '')) || 0;
  blobs.sort((a, b) => seqOf(b) - seqOf(a));
  const newest = blobs[0];
  const r = await get(newest.pathname, { access: 'private' });
  if (!r || r.statusCode !== 200) return null;
  const doc = JSON.parse(await new Response(r.stream).text());
  return { doc, etag: seqOf(newest), old: blobs.slice(3).map((b) => b.url) };
}

export async function save(owner, bowl, doc, seq, old = []) {
  const body = JSON.stringify(doc);
  if (body.length > 3_000_000) throw Object.assign(new Error('bowl session too large'), { status: 413 });
  const next = (seq || 0) + 1;
  try {
    await put(prefix(owner, bowl) + pad(next) + '.json', body, { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false });
  } catch (e) {
    if (/already exists|exists/i.test(String(e && e.message))) throw Object.assign(new Error('precondition: concurrent write'), { conflict: true });
    throw e;
  }
  if (old.length) del(old).catch(() => {});
  return next;
}

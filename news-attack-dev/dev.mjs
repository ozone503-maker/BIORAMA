// Local preview server: static news-attack + /api/news (fixture digest) + /api/news-attack via the REAL
// handler with an in-memory blob and a mocked xAI response. No network calls to xAI.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = '/workspace/biorama/news-attack';
for (const f of ['_news-lib.js', '_attack-lib.js', 'news.js', 'news-attack.js']) { fs.mkdirSync('./api', { recursive: true }); fs.copyFileSync(ROOT + '/api/' + f, './api/' + f); }
const store = globalThis.__BLOB = new Map();
const P = (h, id) => `https://x.com/${h}/status/${id}`;
const fixture = JSON.parse(fs.readFileSync('fixture-digest.json', 'utf8'));
store.set('news/latest.json', JSON.stringify(fixture));
const mock = JSON.parse(fs.readFileSync('fixture-xai.json', 'utf8'));
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u.startsWith('https://blob.test/')) { const p = u.slice(18).split('?')[0]; return new Response(store.get(p) || '', { status: store.has(p) ? 200 : 404 }); }
  if (u.startsWith('https://api.x.ai/')) { await new Promise((r) => setTimeout(r, +process.env.MOCK_DELAY || 1500));
    if (process.env.MOCK_XAI === 'credits') return new Response('{"code":"forbidden","error":"Your team does not have any credits or licenses"}', { status: 403 });
    return new Response(JSON.stringify(mock), { status: 200 }); }
  return realFetch(u, o);
};
process.env.XAI_API_KEY = 'mock'; process.env.VERCEL_ENV = 'development';
const H = await import('./api/news-attack.js');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4' };
http.createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/api/news') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(fixture)); }
  if (p === '/api/news-attack') { let b = ''; for await (const c of q) b += c;
    const res = await H.POST(new Request('http://localhost' + q.url, { method: 'POST', headers: { 'x-forwarded-for': '127.0.0.1', 'content-type': 'application/json' }, body: b }));
    r.writeHead(res.status, { 'content-type': 'application/json' }); return r.end(await res.text()); }
  const f = path.join(ROOT, p === '/' ? 'news.html' : p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
}).listen(+process.env.PORT || 8790, () => console.log('dev on', process.env.PORT || 8790));

// /api/test-bowl — serves bowls built by the TEST MODE claim flow at /test-bowls/<name>/
// ?file=__all returns every file as JSON, for the "download your bowl" zip
import { config, storeFor, normalizeName, BOWL_FILES, json } from './_claim-lib.js';

const TYPES = { html: 'text/html', css: 'text/css', json: 'application/json', md: 'text/markdown' };

const banner = (domain) => `<div style="position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#111;color:#fcae4c;font:600 14px/1.4 system-ui,sans-serif;text-align:center;padding:8px 12px;border-top:2px solid #fcae4c">Test mode bowl<br>In live mode this room lives at ${domain}</div>`;

export async function handle(req, env = process.env, deps = {}) {
  const cfg = config(env);
  if (cfg.mode !== 'test') return json(404, { error: 'not found' });
  const url = new URL(req.url);
  const name = normalizeName(url.searchParams.get('name'));
  const file = (url.searchParams.get('file') || 'index.html').replace(/^\/+/, '') || 'index.html';
  const files = await (deps.store || storeFor(cfg)).getBowl(name);
  if (!files) return new Response('No test bowl with that name', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const common = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' };
  if (file === '__all') return json(200, { name, files }, { 'x-robots-tag': 'noindex' });
  if (!BOWL_FILES.includes(file) || files[file] == null) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', ...common } });
  let body = files[file];
  if (file.endsWith('.html')) body = body.replace(/<\/body>/i, banner(name + '.space') + '</body>');
  const ext = file.split('.').pop();
  return new Response(body, { status: 200, headers: { 'content-type': (TYPES[ext] || 'text/plain') + '; charset=utf-8', ...common } });
}

export async function GET(req) {
  try { return await handle(req); }
  catch (e) { console.error('test bowl error', e && e.message); return new Response('Something went wrong', { status: 500 }); }
}

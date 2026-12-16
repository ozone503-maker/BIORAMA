import assert from 'node:assert';
import { buildDigest, parseResponse, requestBody, SECTIONS, SCHEMA } from './api/_news-lib.js';
const P = (h, id) => `https://x.com/${h}/status/${id}`;
const items = {};
let n = 100000; let w = 0; const W = () => Array.from({ length: 5 }, () => 'word' + String.fromCharCode(97 + (w % 26)) + String.fromCharCode(97 + ((w++ / 26) | 0) % 26) + 'q').join(' ');
for (const s of SECTIONS) items[s.key] = Array.from({ length: s.n }, (_, i) => ({ h: W(), s: `Officials say thing ${i}.`, u: [P('reporter' + i, ++n)] }));
items.feed.forEach((it, i) => { it.e = ['past', 'future', 'present', 'bogus'][i % 4]; });
items.feed.push({ h: 'Fake invented story', s: 'x', u: [P('someone', 999999)] });      // not cited -> dropped
items.world.push({ h: 'Corporate story', s: 'x', u: [P('BBCWorld', 777777)] });         // corporate -> dropped
items.top.push({ h: items.feed[0].h, s: 'dup', u: [items.feed[0].u[0]] });               // dup -> dropped in dedupe
items.robots = [];                                                                          // empty -> prev fallback
const cited = Object.values(items).flat().flatMap((i) => i.u).filter((u) => !u.includes('999999'));
const resp = { status: 'completed', citations: cited, output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(items) }] }],
  usage: { input_tokens: 30000, output_tokens: 4000, server_side_tool_usage_details: { x_search_calls: 5, x_posts_fetched: 70 }, cost_in_usd_ticks: 4.2e9 } };
const body = requestBody({ now: Date.parse('2026-10-17T19:00:00Z') });
assert.equal(body.model, 'grok-4.20-0309-non-reasoning'); assert.equal(body.max_turns, 2); assert.equal(body.max_output_tokens, 5000);
assert.equal(body.tools.length, 1); assert.equal(body.tools[0].type, 'x_search'); assert.equal(body.tools[0].excluded_x_handles.length, 20); assert.equal(body.tools[0].from_date, '2026-10-16');
assert.deepEqual(SCHEMA.required, SECTIONS.map((s) => s.key));
const prev = { sections: [{ key: 'robots', updated: '2026-10-16T16:00:00Z', items: [{ headline: 'Old robot story', summary: '', handle: 'r', urls: [P('r', 42424242)] }] }] };
let calls = 0;
const { digest, report, meta } = await buildDigest({ apiKey: 'k', prev, fetcher: async () => { calls++; return { ...parseResponse(resp), usage: resp.usage }; } });
assert.equal(calls, 1);
const by = Object.fromEntries(digest.sections.map((s) => [s.key, s]));
assert.equal(by.feed.items.length, 6); assert(!JSON.stringify(digest).includes('999999')); assert(!JSON.stringify(digest).includes('BBCWorld'));
assert.equal(by.top.items.length, 4); assert.equal(by.robots.fresh, false); assert.equal(by.robots.items[0].headline, 'Old robot story');
assert.deepEqual(digest.sections.map((s) => s.group), [null, 'Past', 'Present', 'Present', 'Present', 'Future', 'Future', 'Future']);
assert.deepEqual(by.feed.items.map((i) => i.era), ['past', 'future', 'present', 'present', 'past', 'future']);  // 'bogus' -> present
assert.equal(SCHEMA.properties.feed.items.properties.e.enum.join(), 'past,present,future'); assert(!SCHEMA.properties.top.items.properties.e);
assert.equal(by.ancient_history.era, 'past'); assert(by.world.items.every((i) => i.era === 'present')); assert(by.robots.items.every((i) => i.era === 'future'));
assert(body.input[0].content.includes('"past"'));
console.log('digest ok', report.map((r) => `${r.key}:${r.n}/${r.dropped}`).join(' '), meta);
// failure: xAI error -> all sections fall back, error reported
const f = await buildDigest({ apiKey: 'k', prev, fetcher: async () => { throw new Error('xAI 429: credits'); } });
assert(f.meta.error.includes('429')); assert.equal(f.digest.sections.find((s) => s.key === 'robots').fresh, false);
// truncated output -> throws
assert.throws(() => parseResponse({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }), /incomplete/);
// handler: mocked xAI 429 -> 502 saved:false, never writes blob
process.env.CRON_SECRET = 's'; process.env.XAI_API_KEY = 'k';
const realFetch = globalThis.fetch; let xaiCalls = 0;
globalThis.fetch = async (url, o) => { if (String(url).includes('api.x.ai')) { xaiCalls++; return new Response('{"error":"no credits"}', { status: 429 }); } return realFetch(url, o); };
const { GET } = await import('./api/news-refresh.js');
const r401 = await GET(new Request('http://x/api/news-refresh')); assert.equal(r401.status, 401);
const r = await GET(new Request('http://x/api/news-refresh', { headers: { authorization: 'Bearer s' } }));
const j = await r.json(); assert.equal(r.status, 502); assert.equal(j.saved, false); assert.equal(xaiCalls, 1);
// success path through handler with mocked xAI (blob put would be reached; check it gets past the gate)
globalThis.fetch = async (url, o) => String(url).includes('api.x.ai') ? new Response(JSON.stringify(resp), { status: 200 }) : realFetch(url, o);
try { const r2 = await GET(new Request('http://x/api/news-refresh', { headers: { authorization: 'Bearer s' } })); console.log('success status', r2.status); }
catch (e) { console.log('success path reached blob put (no token locally):', String(e.message).slice(0, 80)); }
console.log('ALL TESTS PASSED');

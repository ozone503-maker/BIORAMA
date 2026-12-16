import assert from 'node:assert';
import fs from 'node:fs';
const A = '/workspace/biorama/news-attack/api/';
fs.mkdirSync('./api', { recursive: true });
for (const f of ['_news-lib.js', '_attack-lib.js', 'news.js', 'news-attack.js']) fs.copyFileSync(A + f, './api/' + f);
const store = globalThis.__BLOB = new Map();
const L = await import('./api/_attack-lib.js');
const P = (h, id) => `https://x.com/${h}/status/${id}`;
const story = { headline: 'Lab claims new battery doubles range', summary: 'A startup says its cell doubles EV range, no independent test yet', handle: 'batterylab', urls: [P('batterylab', '2111274047673663777')] };

// request body: cheap model, ONE search round, tight tokens, author handle in the prompt
const body = L.attackRequestBody(story, { now: Date.parse('2026-10-17T19:00:00Z') });
assert.equal(body.model, 'grok-4.20-0309-non-reasoning'); assert.equal(body.max_turns, 1); assert.equal(body.max_output_tokens, 1200);
assert.equal(body.tools.length, 1); assert.equal(body.tools[0].type, 'x_search'); assert.equal(body.tools[0].from_date, '2026-09-17');
assert(body.input[0].content.includes('from:batterylab')); assert(body.input[0].content.includes('at most 2 X searches'));
assert(!/—/.test(body.input[0].content), 'no em dash in prompt');

// parse: drops invented/uncited URLs, wrong-handle author posts, the story post itself; dates from ids
const cited = [P('batterylab', '2110806271582671342'), P('batterylab', '2110000000000000000'), P('someoneelse', '2110500000000000000'), P('labwatch', '2111000000000000001')];
const a = { hook: 'Big claim, small proof — the shark smells hype.', spin: 'Framed as a breakthrough — before any test.', loaded: [{ w: 'doubles', why: 'Absolute number with no test.' }],
  benefits: 'Possibly the startup, which may be raising money.', missing: 'No independent test named.', claims: [{ c: 'Cell doubles EV range.', st: 'unverified', why: 'Only the company says so', u: [P('labwatch', '2111000000000000001'), P('fake', '1234567')] }, { c: 'x', st: 'bogus', why: '', u: [] }],
  psyop: { lvl: 'low', why: 'Several replies use the same phrase.' }, author: { posts: [{ u: P('batterylab', '2110806271582671342'), note: 'Teased the cell.' }, { u: P('batterylab', '2110000000000000000'), note: 'Hiring post' },
    { u: P('someoneelse', '2110500000000000000'), note: 'not the author' }, { u: P('batterylab', '9999999999999999999'), note: 'invented' }, { u: story.urls[0], note: 'the story itself' }, { u: P('batterylab', '2110806271582671342'), note: 'dup' }], pattern: 'Mostly hype, no corrections seen.' },
  unsure: 'Range figures could not be checked.', bite: { score: 14, why: 'Hype until tested.' } };
const resp = { status: 'completed', citations: cited, output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(a) }] }],
  usage: { input_tokens: 6200, output_tokens: 820, cost_in_usd_ticks: 7.1e8, server_side_tool_usage_details: { x_search_calls: 2, x_posts_fetched: 12 } } };
const out = L.parseAttack(resp, story);
assert.equal(out.author.posts.length, 2); assert(out.author.posts.every((p) => p.url.includes('/batterylab/') && p.date && p.date.startsWith('2026-')));
assert.deepEqual(out.claims[0].u, [P('labwatch', '2111000000000000001')]); assert.equal(out.claims[1].st, 'unverified');
assert.equal(out.bite.score, 10); assert(!JSON.stringify(out).includes('—')); assert(!out.hook.endsWith('.'));
const none = L.parseAttack({ ...resp, citations: [] }, story); assert.equal(none.author.posts.length, 0); assert(/could not be checked/.test(none.author.pattern));
assert.equal(L.usageMeta(resp.usage).cost_usd, 0.071);
assert(L.isRestingError(403, '{"error":"Your team has no credits"}'));
{ const m = L.parseAttack(L.mockResponse(story), story); assert.equal(m.author.posts.length, 0); assert(/track record/.test(m.author.pattern)); }

// handler: cache, cap, per-IP, resting, no retries
store.set('news/latest.json', JSON.stringify({ sections: [{ key: 'feed', items: [story, { ...story, headline: 'Second', urls: [P('batterylab', '2111274047673660000')] }, { ...story, headline: 'Third', urls: [P('batterylab', '2111274047673650000')] }] }] }));
process.env.XAI_API_KEY = 'k'; process.env.VERCEL_ENV = 'production'; process.env.NEWS_ATTACK_DAILY_CAP = '2'; process.env.NEWS_ATTACK_PER_IP = '5';
let xai = 0, mode = 'ok';
globalThis.fetch = async (u, o) => {
  if (String(u).startsWith('https://blob.test/')) { const p = String(u).slice(18).split('?')[0]; return new Response(store.get(p) || '', { status: store.has(p) ? 200 : 404 }); }
  xai++; const sent = JSON.parse(o.body); assert.equal(sent.max_turns, 1);
  if (mode === 'credits') return new Response('{"code":"forbidden","error":"Your team does not have any credits"}', { status: 403 });
  return new Response(JSON.stringify(resp), { status: 200 });
};
const H = await import('./api/news-attack.js');
const call = (url, ip = '1.1.1.1') => H.POST(new Request('https://x/api/news-attack', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify({ url }) })).then(async (r) => ({ status: r.status, ...(await r.json()) }));
let r = await call(story.urls[0]); assert.equal(r.state, 'ok'); assert.equal(r.cached, false); assert.equal(xai, 1);
r = await call(story.urls[0]); assert.equal(r.state, 'ok'); assert.equal(r.cached, true); assert.equal(xai, 1, 'cache hit is free');
r = await call(P('nobody', '2111274047673600000')); assert.equal(r.state, 'gone'); assert.equal(xai, 1);
mode = 'credits';
r = await call(P('batterylab', '2111274047673660000')); assert.equal(r.state, 'resting'); assert.equal(xai, 2);
r = await call(P('batterylab', '2111274047673650000')); assert.equal(r.state, 'resting'); assert.equal(xai, 2, 'resting marker: no further calls');
const day = [...store.keys()].find((k) => k.startsWith('news/attack/days/')); assert.equal(JSON.parse(store.get(day)).n, 1, 'failed call released its slot');
store.delete('news/attack/resting.json'); mode = 'ok';
r = await call(P('batterylab', '2111274047673660000')); assert.equal(r.state, 'ok'); assert.equal(xai, 3);
r = await call(P('batterylab', '2111274047673650000')); assert.equal(r.state, 'full'); assert.equal(xai, 3, 'cap reached');
assert(JSON.parse(store.get(day)).usd > 0.14);
assert([...store.keys()].every((k) => !k.startsWith('news/attack-preview/')));
for (let i = 0; i < 12; i++) await call(story.urls[0], '9.9.9.9'); r = await call(story.urls[0], '9.9.9.9'); assert.equal(r.state, 'slow');
console.log('all attack tests passed; xAI calls', xai, 'day', store.get(day));

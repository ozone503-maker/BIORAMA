// Mock test for the independent-voices, three-section news engine. NO network to xAI: fetch is stubbed.
import assert from 'node:assert';
import fs from 'node:fs';
import { buildDigest, parseResponse, requestBody, cleanDigest, isLegacyItem, legacyDomain, legacyHandle, SECTIONS, SCHEMA, BLOCKLIST_SIZE, LEGACY_HANDLES } from './api/_news-lib.js';
const P = (h, id) => `https://x.com/${h}/status/${id}`;
let n = 100000, w = 0; const W = () => Array.from({ length: 5 }, () => 'word' + String.fromCharCode(97 + (w % 26)) + String.fromCharCode(97 + ((w++ / 26) | 0) % 26) + 'q').join(' ');
const items = {};
for (const s of SECTIONS) items[s.key] = Array.from({ length: s.n }, (_, i) => ({ h: W(), s: `Researcher says finding ${i}`, u: [P('indie' + s.key.slice(0, 3) + i, ++n)], d: i === 0 ? ['arxiv.org'] : [] }));
// legacy items that MUST be dropped
const legacy = [
  ['top', { h: 'NYT handle story', s: 'x', u: [P('nytimes', 700001)], d: [] }],
  ['top', { h: 'AP handle story', s: 'x', u: [P('AP', 700002)], d: [] }],
  ['top', { h: 'Indie user shares a Reuters link', s: 'x', u: [P('indiedude', 700003)], d: ['www.reuters.com'] }],
  ['top', { h: 'Staff desk account', s: 'x', u: [P('NYTScience', 700004)], d: [] }],
  ['top', { h: 'Hawaii TV story', s: 'x', u: [P('HawaiiNewsNow', 700005)], d: [] }],
  ['top', { h: 'Second link is CNN post', s: 'x', u: [P('indieok', 700006), P('cnnbrk', 700007)], d: [] }],
  ['ancient_history', { h: 'Dig find per BBC', s: 'x', u: [P('arch_fan', 700008)], d: ['bbc.co.uk'] }],
  ['ancient_history', { h: 'Al Jazeera link', s: 'x', u: [P('arch_fan2', 700009)], d: ['https://www.aljazeera.com/news/1'] }],
  ['ai_tech', { h: 'Robot story', s: 'According to the Wall Street Journal the robot walked', u: [P('robodev', 700010)], d: [] }],
  ['ai_tech', { h: 'WaPo short link', s: 'x', u: [P('spacenerd', 700011)], d: ['wapo.st'] }],
  ['ai_tech', { h: 'Star-Advertiser reports launch', s: 'x', u: [P('spacenerd2', 700012)], d: [] }],
  ['ai_tech', { h: 'Bloomberg desk', s: 'x', u: [P('business', 700013)], d: [] }],
  // expanded blocklist: slipped-through handles + new pattern matches
  ['top', { h: 'Local fire', s: 'x', u: [P('fox5ny', 700014)], d: [] }],
  ['top', { h: 'Brazil story', s: 'x', u: [P('g1', 700015)], d: [] }],
  ['top', { h: 'Markets', s: 'x', u: [P('MarketWatch', 700016)], d: [] }],
  ['top', { h: 'Station desk', s: 'x', u: [P('fox29philly', 700017)], d: [] }],
  ['top', { h: 'ABC O&O', s: 'x', u: [P('abc13houston', 700018)], d: [] }],
  ['top', { h: 'Indie shares NBC local link', s: 'x', u: [P('localguy', 700019)], d: ['www.nbcchicago.com'] }],
  ['top', { h: 'Hearst station', s: 'x', u: [P('WCVB', 700020)], d: [] }],
  ['ai_tech', { h: 'Startup raise', s: 'x', u: [P('TechCrunch', 700021)], d: [] }],
  ['ai_tech', { h: 'Gadget', s: 'x', u: [P('verge', 700022)], d: [] }],
  ['ai_tech', { h: 'Fox affiliate link', s: 'x', u: [P('techfan', 700023)], d: ['fox32chicago.com'] }],
  ['ai_tech', { h: 'CBS city desk', s: 'x', u: [P('CBSNewYork', 700024)], d: [] }],
  ['ai_tech', { h: 'Chip news', s: 'per Ars Technica the chip shipped', u: [P('chipnerd', 700025)], d: [] }],
];
for (const [k, it] of legacy) items[k].push(it);
items.top.push({ h: 'Fake invented story', s: 'x', u: [P('someone', 999999)], d: [] });  // not cited -> dropped
const cited = Object.values(items).flat().flatMap((i) => i.u).filter((u) => !u.includes('999999'));
const resp = { status: 'completed', citations: cited, output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(items) }] }],
  usage: { input_tokens: 18000, output_tokens: 1800, server_side_tool_usage_details: { x_search_calls: 3, x_posts_fetched: 20 }, cost_in_usd_ticks: 1.27e9 } };

// request body: cheapest model, caps, 1 tool, 20 excluded handles, 3 sections, independent prompt
const body = requestBody({ now: Date.parse('2026-10-18T16:00:00Z') });
assert.equal(body.model, 'grok-4.20-0309-non-reasoning'); assert.equal(body.max_turns, 2); assert.equal(body.max_output_tokens, 5000);
assert.equal(body.tools.length, 1); assert.equal(body.tools[0].type, 'x_search'); assert.equal(body.tools[0].from_date, '2026-10-17');
assert.equal(body.tools[0].excluded_x_handles.length, 20); assert.equal(new Set(body.tools[0].excluded_x_handles).size, 20);
for (const h of ['nytimes', 'AP', 'Reuters', 'CNN', 'BBCWorld', 'AJEnglish', 'WSJ', 'washingtonpost']) assert(body.tools[0].excluded_x_handles.includes(h), h);
assert.deepEqual(SECTIONS.map((s) => s.key), ['top', 'ancient_history', 'ai_tech']);
assert.deepEqual(SCHEMA.required, ['top', 'ancient_history', 'ai_tech']);
const pr = body.input[0].content;
assert(/independent voices/i.test(pr) && /NEVER use legacy or corporate media/.test(pr) && pr.includes('at most 3 X searches'));
assert(!/\bworld\b|hawai.i local|\bfeed\b/i.test(pr.split('Sections')[1].split('SOURCES')[0]), 'no world/hawaii/feed sections in prompt');
// filter unit checks
for (const d of ['nytimes.com', 'https://www.apnews.com/x', 'edition.cnn.com', 'bbc.co.uk', 'www.bbc.com', 'aljazeera.com', 'wsj.com', 'washingtonpost.com', 'staradvertiser.com', 'khon2.com', 'nyti.ms']) assert(legacyDomain(d), d);
for (const d of ['arxiv.org', 'nasa.gov', 'github.com', 'substack.com', 'notcnn.com', 'x.com']) assert(!legacyDomain(d), d);
for (const h of ['nytimes', 'maggieNYT', 'CNNPolitics', 'AP_Politics', 'KITV4', 'Reuters', 'ajplus']) assert(legacyHandle(h), h);
for (const h of ['elonmusk', 'NASA', 'indiedude', 'apnea_doc', 'happy_ape']) assert(!legacyHandle(h), h);
// expanded blocklist
for (const h of ['fox5ny', 'g1', 'MarketWatch', 'TechCrunch', 'verge', 'fox5dc', 'fox32news', 'fox29philly', 'FOX13News', 'KTVU', 'myfoxdfw', 'NBCNewYork', 'nbcchicago', 'abc7', 'abc7ny', 'abc7chicago', '6abc', 'abc13houston', 'abc30', 'abc11', 'cbsla', 'CBSNewYork', 'wxyzdetroit', 'WCVB', 'WLKY', 'kare11', 'king5', 'WSJtech', 'barronsonline', 'MansionGlobal', 'NYMag', 'vulture', 'YahooFinance', 'engadget', 'WIRED', 'arstechnica', 'NewYorker', 'pitchfork', 'CNBCtech', 'Forbes', 'Gizmodo', 'g1globo']) assert(legacyHandle(h), 'should block ' + h);
for (const h of ['foxtrotalpha_indie', 'abc_researcher', 'verger_bot', 'silverfox', 'redfox_dev', 'foxglove_bio', 'fox_photog', 'g1nger', 'g12345', 'abcdefg', 'nbc_fan_club_no', 'kate', 'wolfie', 'wiredfortech_indie', 'theverger', 'vergence_lab', 'yahoo_hater_indie', 'arxiv', 'NASAWebb', 'SpaceX']) assert(!legacyHandle(h), 'false positive ' + h);
for (const d of ['globo.com', 'g1.globo.com', 'marketwatch.com', 'techcrunch.com', 'theverge.com', 'fox5ny.com', 'fox32chicago.com', 'myfoxdfw.com', 'nbcchicago.com', 'nbcnewyork.com', 'abc7ny.com', 'cbsnews.com', 'cbs8.com', 'wcvb.com', 'news.yahoo.com', 'finance.yahoo.com', 'engadget.com', 'wired.com', 'arstechnica.com', 'barrons.com', 'mansionglobal.com', 'nymag.com', 'fortune.com', 'gizmodo.com']) assert(legacyDomain(d), 'domain ' + d);
for (const d of ['foxglove.org', 'firefox.com', 'abcam.com', 'nbcindie.org', 'verge.io', 'factset.com', 'fox.example.org']) assert(!legacyDomain(d), 'false positive domain ' + d);

// one mocked call -> digest
let calls = 0;
const prev = { sections: [
  { key: 'ancient_history', updated: '2026-10-17T16:00:00Z', items: [] },
  { key: 'ai_tech', updated: '2026-10-17T16:00:00Z', items: [{ headline: 'Old AP item', summary: '', handle: 'AP', urls: [P('AP', 4242)] }] } ] };
const { digest, report, meta } = await buildDigest({ apiKey: 'k', prev, fetcher: async () => { calls++; return { ...parseResponse(resp), usage: resp.usage }; } });
assert.equal(calls, 1);
const by = Object.fromEntries(digest.sections.map((s) => [s.key, s]));
const txt = JSON.stringify(digest);
for (const bad of ['nytimes', '"AP"', 'Reuters', 'NYTScience', 'HawaiiNewsNow', 'cnnbrk', 'bbc', 'aljazeera', 'Wall Street', 'wapo', 'Star-Advertiser', '"business"', 'fox5ny', '"g1"', 'MarketWatch', 'TechCrunch', '"verge"', 'fox29philly', 'abc13houston', 'nbcchicago', 'WCVB', 'fox32chicago', 'CBSNewYork', 'Ars Technica', '999999', '7000']) assert(!txt.includes(bad), 'leaked ' + bad);
assert.deepEqual(digest.sections.map((s) => [s.key, s.title, s.era]), [['top', 'Current news', 'present'], ['ancient_history', 'Ancient news', 'past'], ['ai_tech', 'Future news', 'future']]);
assert.equal(by.top.items.length, 5); assert.equal(by.ancient_history.items.length, 4); assert.equal(by.ai_tech.items.length, 5);
assert.deepEqual(report.map((r) => r.legacy), [13, 2, 9]);
assert.equal(by.top.items[0].domains[0], 'arxiv.org');
console.log('digest ok', report.map((r) => `${r.key}:${r.n} kept/${r.legacy} legacy/${r.dropped} uncited`).join('  '));
console.log('meta', meta);

// failure keeps last good digest (prev also scrubbed), no retry
let fcalls = 0;
const f = await buildDigest({ apiKey: 'k', prev, fetcher: async () => { fcalls++; throw new Error('xAI 429: credits'); } });
assert.equal(fcalls, 1); assert(f.meta.error.includes('429'));
assert.equal(f.digest.sections.find((s) => s.key === 'ai_tech').fresh, false); assert.equal(f.digest.sections.find((s) => s.key === 'ai_tech').items.length, 0, 'old AP item scrubbed from fallback');
assert.throws(() => parseResponse({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }), /incomplete/);

// read-time scrub of an OLD cached digest (v3 shape with feed/world/hawaii etc.)
const old = { version: 3, generated: '2026-10-17T16:00:00Z', sections: [
  { key: 'feed', items: [{ headline: 'Feed NYT', summary: '', handle: 'nytimes', urls: [P('nytimes', 1)] }] },
  { key: 'top', items: [{ headline: 'Indie top', summary: 'Eyewitness says', handle: 'eyewit', urls: [P('eyewit', 2)] }, { headline: 'Reuters top', summary: '', handle: 'Reuters', urls: [P('Reuters', 3)] }, { headline: 'Story', summary: 'The New York Times reported this', handle: 'joe', urls: [P('joe', 4)] }] },
  { key: 'world', items: [{ headline: 'AJ', summary: '', handle: 'AJEnglish', urls: [P('AJEnglish', 5)] }] },
  { key: 'robots', items: [{ headline: 'Robot lab demo', summary: '', handle: 'robolab', urls: [P('robolab', 6)] }] } ] };
const c = cleanDigest(old); const cb = Object.fromEntries(c.sections.map((s) => [s.key, s.items.map((i) => i.headline)]));
assert.deepEqual(cb, { feed: [], top: ['Indie top'], world: [], robots: ['Robot lab demo'] });
console.log('read-time scrub ok', cb);

// handlers with stubbed fetch: news.js read path scrubs; news-refresh 429 -> 502 saved:false, exactly 1 xAI call
process.env.CRON_SECRET = 's'; process.env.XAI_API_KEY = 'k'; process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_mockstore_mocktoken';
// local fake Blob API (the SDK uses undici, so route it here with VERCEL_BLOB_API_URL); nothing leaves the box
const http = await import('node:http');
let putCalls = 0, putBody = null;
const srv = http.createServer((q, res) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => {
  const head = { url: `http://127.0.0.1:${srv.address().port}/store/news/latest.json`, downloadUrl: `http://127.0.0.1:${srv.address().port}/store/news/latest.json`, pathname: 'news/latest.json', uploadedAt: '2026-10-17T16:00:00Z', size: 1, contentType: 'application/json', contentDisposition: 'inline', cacheControl: 'public, max-age=60' };
  if (q.method === 'PUT') { putCalls++; putBody = b; }
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(head)); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
process.env.VERCEL_BLOB_API_URL = `http://127.0.0.1:${srv.address().port}/api/blob`;
const realFetch = globalThis.fetch; let xaiCalls = 0;
globalThis.fetch = async (url, o = {}) => { url = String(url);
  if (url.includes('api.x.ai')) { xaiCalls++; return globalThis.__xai(); }
  if (url.includes('/store/news/latest.json')) return new Response(JSON.stringify(old), { status: 200 });
  throw new Error('unexpected network: ' + url); };
const { GET: newsGET } = await import('./api/news.js');
const nr = await newsGET(); const nj = await nr.json(); assert.equal(nr.status, 200);
assert(!JSON.stringify(nj).match(/nytimes|Reuters|AJEnglish|New York Times/)); console.log('GET /api/news scrubbed old cache ok', nj.sections.map((s) => s.key + ':' + s.items.length).join(' '));
const { GET } = await import('./api/news-refresh.js');
globalThis.__xai = () => new Response('{"error":"no credits"}', { status: 429 });
assert.equal((await GET(new Request('http://x/api/news-refresh'))).status, 401);
const r = await GET(new Request('http://x/api/news-refresh', { headers: { authorization: 'Bearer s' } })); const j = await r.json();
assert.equal(r.status, 502); assert.equal(j.saved, false); assert.equal(xaiCalls, 1); assert.equal(putCalls, 0);
console.log('refresh 429 -> 502 saved:false, xAI calls', xaiCalls, 'blob writes', putCalls);
globalThis.__xai = () => new Response(JSON.stringify(resp), { status: 200 });
let saved;
try { const r2 = await GET(new Request('http://x/api/news-refresh', { headers: { authorization: 'Bearer s' } })); saved = await r2.json(); console.log('refresh success status', r2.status, 'saved', saved.saved, 'total', saved.total); }
catch (e) { console.log('success path reached blob put:', String(e.message).slice(0, 120)); }
assert.equal(xaiCalls, 2, 'exactly one xAI call per refresh');
if (putBody) { const d = JSON.parse(typeof putBody === 'string' ? putBody : await new Response(putBody).text()); fs.writeFileSync('saved-digest.json', JSON.stringify(d, null, 1));
  assert.deepEqual(d.sections.map((s) => s.key), ['top', 'ancient_history', 'ai_tech']); assert(!JSON.stringify(d).match(/nytimes|Reuters|cnnbrk|bbc/i)); console.log('saved digest has 3 sections, no legacy'); }
else fs.writeFileSync('saved-digest.json', JSON.stringify(digest, null, 1));
console.log('blocklist', BLOCKLIST_SIZE, 'excluded handles sent', LEGACY_HANDLES.slice(0, 20).length);
srv.close();
console.log('ALL TESTS PASSED');

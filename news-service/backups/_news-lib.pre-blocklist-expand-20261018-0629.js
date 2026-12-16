// Shared news logic for /api/news and /api/news-refresh.
// ONE xAI Responses call per refresh (x_search only) returns every section as structured JSON.
// Cost levers: cheap non-reasoning model, 1-day date window, max_turns cap, a small search
// budget in the prompt, legacy-media handles excluded, tight max_output_tokens, short keys.
// Only X post URLs that the search actually returned (response citations) survive, and a strict
// legacy-media filter (handles, link domains, outlet names) runs on write AND on read.
//
// Three sections only. Keys match what news.html reads: it builds "Current news" from `top`,
// "Ancient news" from `ancient_history` and "Future news" from `ai_tech`/`robots`/`science_space`
// (merged). The engine fills Future under `ai_tech` alone (AI, tech, robots, science and space).
// No main feed: news.html no longer renders one. World and Hawaiʻi are no longer generated.
export const SECTIONS = [
  { key: 'top', group: 'Present', title: 'Current news', n: 5, brief: 'the biggest breaking or developing news right now, any topic, anywhere' },
  { key: 'ancient_history', group: 'Past', title: 'Ancient news', n: 4, brief: 'archaeology finds, ancient civilizations, fossils, new discoveries about the ancient past' },
  { key: 'ai_tech', group: 'Future', title: 'Future news', n: 5, brief: 'AI, technology, robots and robotics, science research results, space missions and launches' },
];

// ---- Legacy / corporate media blocklist -------------------------------------------------------
// Jessie: keep X as the source, no legacy media at all. The first 20 handles go to x_search
// (API max 20); everything below is enforced after the fact, on write and again on read.
export const LEGACY_HANDLES = [
  // sent to x_search as excluded_x_handles (max 20), highest-volume first
  'nytimes', 'AP', 'Reuters', 'CNN', 'cnnbrk', 'BBCWorld', 'BBCBreaking', 'AJEnglish', 'WSJ', 'washingtonpost',
  'NBCNews', 'CBSNews', 'ABC', 'FoxNews', 'NPR', 'business', 'guardian', 'axios', 'politico', 'USATODAY',
  // post-filter only
  'BBCNews', 'bbcnews', 'BBCSport', 'BBCScienceNews', 'AP_Politics', 'APEntertainment', 'APSports', 'ReutersWorld', 'ReutersBiz', 'ReutersScience', 'ReutersTech',
  'CNNPolitics', 'CNNBusiness', 'CNNInternational', 'nytimesworld', 'NYTScience', 'nytpolitics', 'nytimesbusiness', 'NYTnational', 'nytopinion',
  'WashPostWorld', 'postpolitics', 'WSJPolitics', 'WSJmarkets', 'FoxBusiness', 'foxnewspolitics', 'NBCNewsWorld', 'NBCPolitics', 'ABCWorldNews', 'ABCPolitics',
  'CBSEveningNews', 'CBSPolitics', 'MSNBC', 'NewsHour', 'PBS', 'nprpolitics', 'NPRWorld', 'BloombergTV', 'Bloomberg', 'markets', 'BloombergAsia', 'technology',
  'GuardianNews', 'guardianworld', 'guardianscience', 'AJArabic', 'ajplus', 'AlJazeera', 'politicoeurope', 'axiosnews',
  'AFP', 'AFPnews', 'SkyNews', 'SkyNewsBreak', 'nypost', 'latimes', 'TIME', 'Newsweek', 'thehill', 'FT', 'TheEconomist', 'CNBC', 'dwnews', 'France24_en',
  'Telegraph', 'Independent', 'USATODAYnews', 'CBC', 'cbcnews', 'ABCaustralia', 'abcnews', 'globalnews', 'CTVNews', 'euronews', 'VOANews', 'RFERL',
  'HawaiiNewsNow', 'KHONnews', 'KHON2News', 'KITV4', 'KITV', 'StarAdvertiser', 'staradvertiser', 'CivilBeat', 'KHNLNews', 'KGMB', 'HawaiiPublicRadio', 'HPR',
];
const HANDLE_SET = new Set(LEGACY_HANDLES.map((h) => h.toLowerCase()));
// Outlet branding inside a handle (desk and staff accounts such as @NYTScience, @maggieNYT, @CNNPolitics).
const HANDLE_RE = /(nytimes|reuters|cnn|bbc|wsj|washpost|wapo|aljazeera|ajenglish|ajarabic|ajplus|foxnews|foxbusiness|nbcnews|cbsnews|abcnews|abcworld|bloomberg|politico|axios|usatoday|msnbc|newshour|guardiannews|theguardian|skynews|hawaiinewsnow|khon2|khonnews|kitv|staradvertiser|civilbeat|khnl)|(^nyt|nyt$|^npr|npr$|^pbs|pbs$|^ap_|_ap$|^afp|afp$)/i;

export const LEGACY_DOMAINS = [
  'nytimes.com', 'nyti.ms', 'apnews.com', 'ap.org', 'apne.ws', 'reuters.com', 'reut.rs', 'cnn.com', 'cnn.it', 'bbc.co.uk', 'bbc.com', 'bbc.in',
  'aljazeera.com', 'aljazeera.net', 'aje.io', 'wsj.com', 'on.wsj.com', 'washingtonpost.com', 'wapo.st', 'nbcnews.com', 'nbcnews.to', 'nbc.com', 'msnbc.com',
  'cbsnews.com', 'cbsn.ws', 'cbs.com', 'abcnews.go.com', 'abcnews.com', 'abc.com', 'abcn.ws', 'go.com', 'foxnews.com', 'foxbusiness.com', 'fxn.ws', 'fox.com',
  'npr.org', 'n.pr', 'pbs.org', 'bloomberg.com', 'bloom.bg', 'theguardian.com', 'guardian.co.uk', 'gu.com', 'axios.com', 'politico.com', 'politico.eu', 'politi.co',
  'usatoday.com', 'usat.ly', 'hawaiinewsnow.com', 'khon2.com', 'kitv.com', 'staradvertiser.com', 'civilbeat.org',
  'afp.com', 'news.sky.com', 'sky.com', 'nypost.com', 'latimes.com', 'time.com', 'newsweek.com', 'thehill.com', 'ft.com', 'economist.com', 'cnbc.com', 'cnb.cx',
  'dw.com', 'france24.com', 'telegraph.co.uk', 'independent.co.uk', 'cbc.ca', 'abc.net.au', 'globalnews.ca', 'ctvnews.ca', 'euronews.com', 'voanews.com', 'rferl.org',
  'businessinsider.com', 'insider.com', 'forbes.com', 'theatlantic.com', 'newyorker.com', 'vox.com', 'huffpost.com', 'yahoo.com', 'msn.com',
];
const DOMAIN_SET = new Set(LEGACY_DOMAINS);
// Outlet names in a headline or summary ("NYT reports…", "according to Reuters") count as citing them.
const NAME_RE = /\b(new york times|nytimes|nyt|associated press|reuters|cnn|bbc|al ?jazeera|wall street journal|wsj|washington post|wapo|nbc news|nbc|cbs news|cbs|abc news|fox news|fox business|msnbc|npr|pbs|bloomberg news|bloomberg|the guardian|axios|politico|usa today|hawai[ʻ'‘]?i news now|khon2?|kitv4?|star[- ]advertiser|civil beat|financial times|sky news|afp|agence france)\b/i;

export const BLOCKLIST_SIZE = { handles: HANDLE_SET.size, domains: DOMAIN_SET.size };

const hostOf = (v) => { let s = String(v || '').trim().toLowerCase(); if (!s) return '';
  try { if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = 'https://' + s; return new URL(s).hostname.replace(/^(www|m|mobile|amp|edition|lite|text)\./, '').replace(/\.$/, ''); } catch { return ''; } };
export function legacyDomain(v) { const h = hostOf(v); if (!h) return false; const p = h.split('.');
  for (let i = 0; i < p.length - 1; i++) if (DOMAIN_SET.has(p.slice(i).join('.'))) return true; return false; }
export const legacyHandle = (h) => { h = String(h || '').replace(/^@/, ''); return !!h && (HANDLE_SET.has(h.toLowerCase()) || HANDLE_RE.test(h)); };
// Any hit drops the whole item: author handle, any linked post's handle, any link domain, or an outlet named in the text.
export function isLegacyItem(it) {
  if (!it) return true;
  const urls = [...(it.urls || []), ...(it.u || [])], domains = [...(it.domains || []), ...(it.d || [])];
  if (legacyHandle(it.handle)) return true;
  for (const u of urls) { const p = normPost(u); if (p ? legacyHandle(p.handle) : legacyDomain(u)) return true; }
  if (domains.some(legacyDomain)) return true;
  return NAME_RE.test(`${it.headline || it.h || ''} ${it.summary || it.s || ''}`);
}
// Read-time scrub for any digest (also old cached ones): drop legacy items, keep the rest as-is.
export function cleanDigest(d) {
  if (!d || !Array.isArray(d.sections)) return d;
  return { ...d, sections: d.sections.map((s) => ({ ...s, items: (s.items || []).filter((it) => !isLegacyItem(it)) })) };
}

export const DEFAULTS = { model: 'grok-4.20-0309-non-reasoning', maxTurns: 2, maxOutputTokens: 5000, searchBudget: 3 };

export const ERAS = ['past', 'present', 'future'];
export const eraOf = (v, fallback = 'present') => (ERAS.includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : fallback);
const secEra = (sec) => sec.group.toLowerCase();

// d = domains of any external (non-X) links inside the posts used, so link-shares of legacy articles get caught.
const ITEM = { type: 'object', additionalProperties: false, required: ['h', 's', 'u', 'd'],
  properties: { h: { type: 'string' }, s: { type: 'string' }, u: { type: 'array', items: { type: 'string' } }, d: { type: 'array', items: { type: 'string' } } } };
export const SCHEMA = { type: 'object', additionalProperties: false, required: SECTIONS.map((s) => s.key),
  properties: Object.fromEntries(SECTIONS.map((s) => [s.key, { type: 'array', items: ITEM }])) };

export function prompt(searchBudget = DEFAULTS.searchBudget) {
  const list = SECTIONS.map((s) => `- ${s.key} (~${s.n}): ${s.brief}`).join('\n');
  return `You write for the desk of Autonomous Antinews, a BroBot news analyst ("Cut through the noise"; "No fluff, no filters, no network paymasters"; "I don't do spin—I unspool it"), on Biorama, a small community site in Hawaiʻi.

Use X search to find what independent voices are posting on X in the last 24 hours, then fill every section below in ONE JSON object.
Search budget: at most ${searchBudget} X searches in total. Make broad keyword searches that cover several sections at once and run them together in one round. Do not look up user profiles or fetch threads.

Sections (key, target count, topic):
${list}

SOURCES, the most important rule: use ONLY X posts by independent voices: independent journalists, citizen reporters and people on the ground, eyewitnesses, researchers, scientists, engineers, builders and founders, and primary sources posting first-hand (the person, lab, agency or company the story is about).
NEVER use legacy or corporate media in any form: no posts from outlet accounts or their staff desk accounts, no posts that just share or quote their articles, and never name them in h or s. That covers the NYT, AP, Reuters, CNN, BBC, Al Jazeera, WSJ, Washington Post, NBC, CBS, ABC, Fox, MSNBC, NPR, PBS, Bloomberg, The Guardian, Axios, Politico, USA Today, AFP, Sky, Hawaii News Now, KHON, KITV, the Star-Advertiser and any similar network, newspaper or wire service. If a story is only covered by them, skip it.

Each item: {"h": headline, "s": summary, "u": [post URLs], "d": [link domains]}
- h: plain, factual, max 80 chars, no trailing period, no clickbait, emoji or hashtags
- s: 1 sentence, max 160 chars, no trailing period, Antinews voice: direct, no spin. Say who claims what and keep claims apart from confirmed facts; flag what is unknown or disputed. Never joke about deaths, violence, disasters, illness or victims. Add nothing that is not in the posts
- u: 1-2 URLs https://x.com/<handle>/status/<id>, ONLY ones your X search returned. Never invent or reconstruct a URL or id
- d: the domains of any non-X links inside those posts (e.g. "arxiv.org"), or [] if none. Be honest: this is checked
- Skip rumors, spam, adult content, hate, gore and pure opinion
- A story appears in only one section
- If a section has no real posts from independent voices, return an empty array for it rather than inventing anything or falling back to legacy media`;
}

const POST_RE = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})/;
export function normPost(u) {
  const m = POST_RE.exec(String(u || '').trim());
  return m ? { url: `https://x.com/${m[1]}/status/${m[2]}`, handle: m[1], id: m[2] } : null;
}
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim().replace(/[.。]+$/, ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

export function collectCited(resp) {
  const ids = new Set();
  const add = (u) => { const p = normPost(typeof u === 'string' ? u : u && u.url); if (p) ids.add(p.id); };
  (resp.citations || []).forEach(add);
  for (const o of resp.output || []) for (const c of o.content || []) for (const a of c.annotations || []) add(a.url);
  return ids;
}

export function requestBody({ model = DEFAULTS.model, maxTurns = DEFAULTS.maxTurns, maxOutputTokens = DEFAULTS.maxOutputTokens, searchBudget = DEFAULTS.searchBudget, now = Date.now() } = {}) {
  return {
    model, input: [{ role: 'user', content: prompt(searchBudget) }],
    tools: [{ type: 'x_search', from_date: new Date(now - 864e5).toISOString().slice(0, 10), excluded_x_handles: LEGACY_HANDLES.slice(0, 20) }],
    max_turns: maxTurns, max_output_tokens: maxOutputTokens,
    text: { format: { type: 'json_schema', name: 'antinews_digest', schema: SCHEMA, strict: true } },
  };
}

// Turn a raw xAI response into per-section results (pure; used by tests with a mocked response).
export function parseResponse(resp) {
  if (resp.status && resp.status !== 'completed') throw new Error('xAI response ' + resp.status + (resp.incomplete_details ? ' ' + JSON.stringify(resp.incomplete_details) : ''));
  const msg = (resp.output || []).filter((o) => o.type === 'message').pop();
  const out = msg && (msg.content || []).find((c) => c.type === 'output_text');
  if (!out) throw new Error('no output_text');
  const parsed = JSON.parse(out.text);
  const cited = collectCited(resp);
  const results = {};
  for (const sec of SECTIONS) {
    const items = []; let dropped = 0, legacy = 0;
    for (const it of parsed[sec.key] || []) {
      const seen = new Set();
      if (isLegacyItem(it)) { legacy++; continue; }   // any legacy handle, link or outlet name drops the whole item
      const urls = (it.u || []).map(normPost).filter((p) => p && cited.has(p.id) && !seen.has(p.id) && seen.add(p.id)).slice(0, 2);
      const headline = clip(it.h, 100), summary = clip(it.s, 200);
      if (!urls.length || !headline) { dropped++; continue; }
      const domains = [...new Set((it.d || []).map(hostOf).filter(Boolean))].slice(0, 4);
      items.push({ headline, summary, handle: urls[0].handle, urls: urls.map((p) => p.url), domains, era: secEra(sec) });
    }
    results[sec.key] = { key: sec.key, ok: true, items: items.slice(0, sec.n + 2), dropped, legacy };
  }
  return { results, cited: cited.size };
}

export async function fetchAll({ apiKey, timeoutMs = 280000, ...opts }) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify(requestBody(opts)),
    });
    const txt = await r.text();
    if (!r.ok) throw new Error(`xAI ${r.status}: ${txt.slice(0, 300)}`);
    const resp = JSON.parse(txt);
    return { ...parseResponse(resp), usage: resp.usage || null };
  } finally { clearTimeout(t); }
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3);
function similar(a, b) { const A = new Set(norm(a)), B = norm(b); if (!A.size || !B.length) return false; const hit = B.filter((w) => A.has(w)).length; return hit / Math.min(A.size, B.length) >= 0.6; }

// Build a whole digest from one call. prev = last good digest (sections that come back empty keep
// their previous items). fetcher is injectable for tests.
export async function buildDigest({ apiKey, prev, fetcher = fetchAll, ...opts }) {
  const prevSec = Object.fromEntries(((prev && prev.sections) || []).map((s) => [s.key, s]));
  const t0 = Date.now();
  let res, error = null;
  try { res = await fetcher({ apiKey, ...opts }); } catch (e) { error = String(e && e.message || e).slice(0, 300); res = { results: {}, cited: 0, usage: null }; }
  const usedIds = new Set(), usedHeads = [];
  const sections = SECTIONS.map((sec) => {
    const r = res.results[sec.key];
    let items, fresh = true, updated = new Date().toISOString();
    if (r && r.items.length) items = r.items;
    else if (prevSec[sec.key]) { items = (prevSec[sec.key].items || []).filter((it) => !isLegacyItem(it)); fresh = false; updated = prevSec[sec.key].updated; }
    else items = [];
    items = items.filter((it) => {
      const ids = it.urls.map((u) => (normPost(u) || {}).id).filter(Boolean);
      if (!ids.length || ids.some((id) => usedIds.has(id)) || usedHeads.some((h) => similar(h, it.headline))) return false;
      ids.forEach((id) => usedIds.add(id)); usedHeads.push(it.headline); return true;
    }).slice(0, sec.n).map((it) => ({ ...it, era: secEra(sec) }));
    return { key: sec.key, group: sec.group, era: secEra(sec), title: sec.title, updated, fresh, items };
  });
  const report = SECTIONS.map((sec) => { const r = res.results[sec.key]; return { key: sec.key, ok: !!r, n: r ? r.items.length : 0, dropped: r && r.dropped, legacy: r && r.legacy }; });
  const u = res.usage || {}, d = u.server_side_tool_usage_details || {};
  const meta = { calls: 1, error, cited: res.cited, secs: Math.round((Date.now() - t0) / 1000), x_search_calls: d.x_search_calls, x_posts_fetched: d.x_posts_fetched,
    input_tokens: u.input_tokens, output_tokens: u.output_tokens, cost_usd: u.cost_in_usd_ticks != null ? u.cost_in_usd_ticks / 1e10 : undefined };
  return { digest: { version: 4, generated: new Date().toISOString(), model: opts.model || DEFAULTS.model, source: 'X posts by independent voices, found with xAI X search (no legacy media)', sections }, report, meta };
}

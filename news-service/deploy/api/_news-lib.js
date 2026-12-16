// Shared news logic for /api/news and /api/news-refresh.
// ONE xAI Responses call per refresh (x_search only) returns every section as structured JSON.
// Cost levers: cheap non-reasoning model, 1-day date window, max_turns cap, a small search
// budget in the prompt, corporate-media handles excluded, tight max_output_tokens, short keys.
// Only X post URLs that the search actually returned (response citations) survive.
export const SECTIONS = [
  { key: 'feed', group: null, title: 'The feed', n: 6, brief: 'the biggest stories on X right now, any topic' },
  { key: 'ancient_history', group: 'Past', title: 'Ancient history & archaeology', n: 4, brief: 'archaeology finds, ancient civilizations, new discoveries about the ancient past' },
  { key: 'top', group: 'Present', title: 'Top stories', n: 4, brief: 'major breaking or developing news' },
  { key: 'world', group: 'Present', title: 'World', n: 4, brief: 'international affairs and major events around the globe' },
  { key: 'hawaii', group: 'Present', title: 'Hawaiʻi', n: 4, brief: 'Hawaiʻi local news, weather, ocean and surf, community, culture, ʻāina' },
  { key: 'ai_tech', group: 'Future', title: 'AI & tech', n: 4, brief: 'artificial intelligence and technology' },
  { key: 'robots', group: 'Future', title: 'Robots', n: 3, brief: 'robots and robotics: humanoids, industrial and home robots, labs, companies' },
  { key: 'science_space', group: 'Future', title: 'Science & space', n: 4, brief: 'science research results, space missions, launches, astronomy' },
];

// Corporate / legacy media accounts. The first 20 go to x_search (API max 20); the full list is
// also enforced after the fact so nothing from these feeds reaches the page.
export const CORPORATE = ['BBCWorld', 'BBCBreaking', 'AP', 'Reuters', 'CNN', 'cnnbrk', 'nytimes', 'washingtonpost', 'FoxNews', 'NBCNews',
  'ABC', 'CBSNews', 'MSNBC', 'guardian', 'WSJ', 'business', 'AFP', 'SkyNews', 'NPR', 'axios',
  'BBCNews', 'AP_Politics', 'ReutersWorld', 'CNNPolitics', 'nypost', 'USATODAY', 'latimes', 'TIME', 'Newsweek', 'politico', 'thehill',
  'FT', 'TheEconomist', 'BloombergTV', 'CNBC', 'ABCWorldNews', 'NBCNewsWorld', 'AJEnglish', 'dwnews', 'France24_en', 'Telegraph',
  'HawaiiNewsNow', 'KITV4', 'KHONnews', 'StarAdvertiser', 'CivilBeat'];
const BLOCK = new Set(CORPORATE.map((h) => h.toLowerCase()));

export const DEFAULTS = { model: 'grok-4.20-0309-non-reasoning', maxTurns: 2, maxOutputTokens: 5000, searchBudget: 5 };

// Eras: every section below the feed belongs to one (its group). Feed items carry their own era
// ("e") from the same single call; anything missing or invalid falls back to 'present'.
export const ERAS = ['past', 'present', 'future'];
export const eraOf = (v, fallback = 'present') => (ERAS.includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : fallback);
const secEra = (sec) => (sec.group ? sec.group.toLowerCase() : null);

const ITEM = { type: 'object', additionalProperties: false, required: ['h', 's', 'u'],
  properties: { h: { type: 'string' }, s: { type: 'string' }, u: { type: 'array', items: { type: 'string' } } } };
const FEED_ITEM = { ...ITEM, required: [...ITEM.required, 'e'], properties: { ...ITEM.properties, e: { type: 'string', enum: ERAS } } };
export const SCHEMA = { type: 'object', additionalProperties: false, required: SECTIONS.map((s) => s.key),
  properties: Object.fromEntries(SECTIONS.map((s) => [s.key, { type: 'array', items: s.group ? ITEM : FEED_ITEM }])) };

export function prompt(searchBudget = DEFAULTS.searchBudget) {
  const list = SECTIONS.map((s) => `- ${s.key} (~${s.n}): ${s.brief}`).join('\n');
  return `You write for the desk of Autonomous Antinews, a BroBot news analyst ("Cut through the noise"; "No fluff, no filters"; "I don't do spin—I unspool it"), on Biorama, a small community site in Hawaiʻi.

Use X search to find what is being posted on X in the last 24 hours, then fill every section below in ONE JSON object.
Search budget: at most ${searchBudget} X searches in total. Make broad keyword searches that cover several sections at once and run them together in one round. Do not look up user profiles or fetch threads.

Sections (key, target count, topic):
${list}

Each item: {"h": headline, "s": summary, "u": [post URLs]}
- h: plain, factual, max 80 chars, no trailing period, no clickbait, emoji or hashtags
- s: 1 sentence, max 160 chars, no trailing period, Antinews voice: direct, no spin. Say who claims what and keep claims apart from confirmed facts; flag what is unknown or disputed. Never joke about deaths, violence, disasters, illness or victims. Add nothing that is not in the posts
- u: 1-2 URLs https://x.com/<handle>/status/<id>, ONLY ones your X search returned. Never invent or reconstruct a URL or id
- e (feed items only): "past" if the story is about history, archaeology or the ancient past; "future" if it is about AI, tech, robots, science, space or what is coming next; otherwise "present"
- Sources: X posts only from independent journalists, reporters on the ground, scientists, researchers, officials, agencies, companies and eyewitnesses. Never use corporate or legacy media accounts (BBC, AP, Reuters, CNN, Fox, NBC, ABC, CBS, NYT, WaPo, Bloomberg and the like)
- Skip rumors, spam, adult content, hate, gore and pure opinion
- A story appears in only one section; the feed holds the biggest stories, other sections must not repeat them
- If a section has no real posts, return an empty array for it rather than inventing anything`;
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
    tools: [{ type: 'x_search', from_date: new Date(now - 864e5).toISOString().slice(0, 10), excluded_x_handles: CORPORATE.slice(0, 20) }],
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
    const items = []; let dropped = 0;
    for (const it of parsed[sec.key] || []) {
      const seen = new Set();
      const urls = (it.u || []).map(normPost).filter((p) => p && cited.has(p.id) && !BLOCK.has(p.handle.toLowerCase()) && !seen.has(p.id) && seen.add(p.id)).slice(0, 2);
      const headline = clip(it.h, 100), summary = clip(it.s, 200);
      if (!urls.length || !headline) { dropped++; continue; }
      items.push({ headline, summary, handle: urls[0].handle, urls: urls.map((p) => p.url), era: secEra(sec) || eraOf(it.e) });
    }
    results[sec.key] = { key: sec.key, ok: true, items: items.slice(0, sec.n + 2), dropped };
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
    else if (prevSec[sec.key]) { items = prevSec[sec.key].items; fresh = false; updated = prevSec[sec.key].updated; }
    else items = [];
    items = items.filter((it) => {
      const ids = it.urls.map((u) => (normPost(u) || {}).id).filter(Boolean);
      if (!ids.length || ids.some((id) => usedIds.has(id)) || usedHeads.some((h) => similar(h, it.headline))) return false;
      ids.forEach((id) => usedIds.add(id)); usedHeads.push(it.headline); return true;
    }).slice(0, sec.n).map((it) => ({ ...it, era: secEra(sec) || eraOf(it.era) }));
    return { key: sec.key, group: sec.group, era: secEra(sec), title: sec.title, updated, fresh, items };
  });
  const report = SECTIONS.map((sec) => { const r = res.results[sec.key]; return { key: sec.key, ok: !!r, n: r ? r.items.length : 0, dropped: r && r.dropped }; });
  const u = res.usage || {}, d = u.server_side_tool_usage_details || {};
  const meta = { calls: 1, error, cited: res.cited, secs: Math.round((Date.now() - t0) / 1000), x_search_calls: d.x_search_calls, x_posts_fetched: d.x_posts_fetched,
    input_tokens: u.input_tokens, output_tokens: u.output_tokens, cost_usd: u.cost_in_usd_ticks != null ? u.cost_in_usd_ticks / 1e10 : undefined };
  return { digest: { version: 3, generated: new Date().toISOString(), model: opts.model || DEFAULTS.model, source: 'X posts found with xAI X search', sections }, report, meta };
}

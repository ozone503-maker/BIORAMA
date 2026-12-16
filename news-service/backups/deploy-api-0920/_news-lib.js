// Shared news logic for /api/news and /api/news-refresh.
// Each section is one xAI Responses call with the x_search tool. Only X post URLs that the
// search actually returned (response citations) survive; anything else is dropped.
export const SECTIONS = [
  { key: 'top', title: 'Top stories', n: 8, brief: 'the biggest stories people on X are talking about right now, any topic' },
  { key: 'ancient_history', title: 'Ancient history', n: 5, brief: 'archaeology finds, ancient civilizations, newly announced discoveries about the ancient past' },
  { key: 'world', title: 'World', n: 5, brief: 'world news: international affairs, major events in countries around the globe' },
  { key: 'hawaii', title: 'Hawaiʻi', n: 5, brief: 'Hawaiʻi: local news, weather, ocean and surf, community, culture, ʻāina' },
  { key: 'ai_tech', title: 'AI & tech', n: 5, brief: 'artificial intelligence and technology' },
  { key: 'robots', title: 'Robots', n: 5, brief: 'robots and robotics: humanoids, industrial and home robots, research labs, robot companies' },
  { key: 'science_space', title: 'Science & space', n: 5, brief: 'science and space: research results, missions, launches, astronomy' },
];

const ITEM = {
  type: 'object', additionalProperties: false, required: ['headline', 'summary', 'handle', 'urls'],
  properties: { headline: { type: 'string' }, summary: { type: 'string' }, handle: { type: 'string' }, urls: { type: 'array', items: { type: 'string' } } },
};
const SCHEMA = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: ITEM } } };

function prompt(sec, avoid) {
  return `You are writing for the news desk of Autonomous Antinews, a BroBot news analyst whose published motto is "Cut through the noise" ("No fluff, no filters"; "I don't do spin—I unspool it"). The desk runs on Biorama, a small community website based in Hawaiʻi. Use the X search tool to find what is being posted on X in the last 24-48 hours about: ${sec.brief}.

Return about ${sec.n} distinct news items as JSON.

Rules for every item:
- headline: short, plain, factual, max 90 characters, no trailing period, no clickbait, no emoji, no hashtags
- summary: 1-2 sentences, max 220 characters, no trailing period, in the Antinews voice: plain, direct, no fluff, no spin. Say who claims what ("X says", "according to Y") and keep claims separate from confirmed facts. If something important is still unknown or disputed, say so. A dry, light touch is fine only for light stories; never joke about deaths, violence, disasters, illness or victims. Do not add facts that are not in the posts
- handle: the X handle of the main source account, without the @
- urls: 1-3 X post URLs in the form https://x.com/<handle>/status/<id>. ONLY use post URLs your X search actually returned. Never invent, guess or reconstruct a URL or status id
- Prefer reputable news outlets, official accounts, agencies, scientists and journalists. Skip rumors, spam, adult content, hate, gore, personal attacks and pure opinion
- Each item is a different story${avoid.length ? `\n- Skip these stories, they are already covered elsewhere on the page:\n${avoid.map((h) => '  - ' + h).join('\n')}` : ''}
- If you cannot find enough real posts, return fewer items rather than inventing any`;
}

const POST_RE = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})/;
export function normPost(u) {
  const m = POST_RE.exec(String(u || '').trim());
  return m ? { url: `https://x.com/${m[1]}/status/${m[2]}`, handle: m[1], id: m[2] } : null;
}
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim().replace(/[.。]+$/, ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

function collectCited(resp) {
  const ids = new Set();
  const add = (u) => { const p = normPost(typeof u === 'string' ? u : u && u.url); if (p) ids.add(p.id); };
  (resp.citations || []).forEach(add);
  for (const o of resp.output || []) {
    for (const c of o.content || []) for (const a of c.annotations || []) add(a.url);
  }
  return ids;
}

export async function fetchSection(sec, { apiKey, model, avoid = [], timeoutMs = 240000 }) {
  const from = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  const body = {
    model, input: [{ role: 'user', content: prompt(sec, avoid) }],
    tools: [{ type: 'x_search', from_date: from }],
    text: { format: { type: 'json_schema', name: 'news_section', schema: SCHEMA, strict: true } },
  };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const r = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body),
    });
    const txt = await r.text();
    if (!r.ok) throw new Error(`xAI ${r.status}: ${txt.slice(0, 300)}`);
    const resp = JSON.parse(txt);
    const msg = (resp.output || []).filter((o) => o.type === 'message').pop();
    const out = msg && (msg.content || []).find((c) => c.type === 'output_text');
    if (!out) throw new Error('no output_text');
    const parsed = JSON.parse(out.text);
    const cited = collectCited(resp);
    const items = [];
    let dropped = 0;
    for (const it of parsed.items || []) {
      const seen = new Set();
      const urls = (it.urls || []).map(normPost).filter((p) => p && cited.has(p.id) && !seen.has(p.id) && seen.add(p.id)).slice(0, 3);
      if (!urls.length) { dropped++; continue; }
      const headline = clip(it.headline, 110), summary = clip(it.summary, 260);
      if (!headline) { dropped++; continue; }
      items.push({ headline, summary, handle: urls[0].handle, urls: urls.map((p) => p.url) });
    }
    return { key: sec.key, ok: true, items: items.slice(0, sec.n + 2), dropped, cited: cited.size, secs: Math.round((Date.now() - t0) / 1000), usage: resp.usage || null };
  } finally { clearTimeout(t); }
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3);
function similar(a, b) { const A = new Set(norm(a)), B = norm(b); if (!A.size || !B.length) return false; const hit = B.filter((w) => A.has(w)).length; return hit / Math.min(A.size, B.length) >= 0.6; }

// Build a whole digest. prev = last good digest (sections that fail keep their previous items).
export async function buildDigest({ apiKey, model, prev }) {
  const prevSec = Object.fromEntries(((prev && prev.sections) || []).map((s) => [s.key, s]));
  const [top, ...rest] = SECTIONS;
  const results = {};
  const run = async (sec, avoid) => { try { return await fetchSection(sec, { apiKey, model, avoid }); } catch (e) { return { key: sec.key, ok: false, error: String(e && e.message || e).slice(0, 300) }; } };
  results.top = await run(top, []);
  const avoid = results.top.ok ? results.top.items.map((i) => i.headline) : [];
  (await Promise.all(rest.map((s) => run(s, avoid)))).forEach((r) => { results[r.key] = r; });

  // Cross-section dedupe: an X post or near-identical headline appears once, in the first section that has it.
  const usedIds = new Set(), usedHeads = [];
  const sections = SECTIONS.map((sec) => {
    const r = results[sec.key];
    let items, fresh = true, updated = new Date().toISOString();
    if (r.ok && r.items.length) items = r.items;
    else if (prevSec[sec.key]) { items = prevSec[sec.key].items; fresh = false; updated = prevSec[sec.key].updated; }
    else items = [];
    items = items.filter((it) => {
      const ids = it.urls.map((u) => normPost(u).id);
      if (ids.some((id) => usedIds.has(id)) || usedHeads.some((h) => similar(h, it.headline))) return false;
      ids.forEach((id) => usedIds.add(id)); usedHeads.push(it.headline); return true;
    }).slice(0, sec.n);
    return { key: sec.key, title: sec.title, updated, fresh, items };
  });
  const report = Object.values(results).map((r) => ({ key: r.key, ok: r.ok, n: r.items ? r.items.length : 0, dropped: r.dropped, cited: r.cited, secs: r.secs, error: r.error }));
  return { digest: { version: 1, generated: new Date().toISOString(), model, source: 'Posts found with xAI X search', sections }, report };
}

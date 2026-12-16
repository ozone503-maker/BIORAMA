// BroBot bowls. One bowl per real BroBot in the brobots.space dossier.
// Pipeline (same pattern as build.js + fill.js + art.py):
//   python3 brobots/extract.py   -> brobots/roster.json (verbatim dossier + cartridge text, real images)
//   python3 gen/brobots-art.py   -> site/media/brobots/<slug>.jpg, <slug>-card.jpg, gen/brobots-palette.json
//   node gen/build-brobots.js    -> site/bowls/<slug>/, site/data/brobots.json, directory.html #brobots
// Every visible line about a bot is quoted from its dossier or its published cartridge. Nothing invented.
// Display rule only: sentences go on their own lines and lose their final period (site rule: no trailing periods).
const fs = require('fs'), path = require('path');
const NOTES = require('./notes.js'); // Apartment board notes (see gen/build-board.js)
const ROOT = '/workspace/biorama', SITE = ROOT + '/site', OUT = SITE + '/bowls';
const R = JSON.parse(fs.readFileSync(ROOT + '/brobots/roster.json', 'utf8'));
const PAL = JSON.parse(fs.readFileSync(ROOT + '/gen/brobots-palette.json', 'utf8'));
const KIT = ROOT + '/samples-in/sample-bowls/musician'; // shared, persona-free kit files: rama.js, agent/neighborhood.md
const DATE = '2026-10-17T08:00:00-10:00', HOME = 'https://biorama.space/bowls/';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const ABBR = /\b(Dr|Mr|Mrs|Ms|St|vs|etc|e\.g|i\.e|Jr|Sr|Inc|No)\.$/i;
function sentences(t) {
  if (!t) return [];
  const parts = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]["”’)]?)\s+(?=["“'‘(]?[A-Z0-9])/);
  const out = [];
  for (const p of parts) { if (out.length && ABBR.test(out[out.length - 1])) out[out.length - 1] += ' ' + p; else out.push(p); }
  return out.map(nodot).filter(Boolean);
}
function nodot(s) { s = s.trim(); const m = s.match(/^(.*?[^.])\.(["”’)]*)$/); return m ? m[1] + m[2] : s; }
const lines = t => sentences(t).map(x => `<span class="ln">${esc(x)}</span>`).join('');
function seg(name) {
  if (name.length <= 12) return [name];
  const i = name.indexOf(': '); if (i > 0) return [name.slice(0, i + 1), name.slice(i + 2)];
  const w = name.split(' '); let best = null;
  for (let k = 1; k < w.length; k++) { const a = w.slice(0, k).join(' '), b = w.slice(k).join(' '); const m = Math.max(a.length, b.length); if (!best || m < best[0]) best = [m, [a, b]]; }
  return best ? best[1] : [name];
}
const head = (name, cls) => seg(name).map(s => `<span class="nw${cls ? ' ' + cls : ''}">${esc(s)}</span>`).join('<br>');
const L = name => Math.max(...seg(name).map(s => s.length));
const pad = n => String(n).padStart(2, '0');
function tagline(b) {
  if (b.tagline_dossier) return { text: nodot(b.tagline_dossier), src: 'dossier tagline' };
  if (b.tagline_cartridge) return { text: nodot(b.tagline_cartridge), src: 'published cartridge tagline' };
  return { text: null, src: null };
}
function feat(f) { return f.title && !/omitted|unheaded/i.test(f.title) ? f : { title: null, description: f.description }; }

function css(p) { return `/* BroBot bowl theme. Colors ${p.source}. CSS only, no libraries. */
@import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=Archivo:wght@400;600;700&family=Courier+Prime:wght@700&display=swap');
:root{--a:${p.a};--b:${p.b};--c:${p.c};--bg1:${p.bg1};--bg2:${p.bg2};--ink:#f6f3ee;--dim:rgba(246,243,238,.72);--edge:rgba(255,255,255,.16);--r:clamp(16px,1.2vw,34px);--wrap:min(100vw - 2rem,86rem)}
*{box-sizing:border-box}
html{background:var(--bg1);font-size:clamp(16px,.5vw + 10px,32px);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--ink);font:1rem/1.6 'Archivo',system-ui,-apple-system,'Segoe UI',sans-serif;background:radial-gradient(140% 80% at 50% -10%,var(--bg2),var(--bg1) 70%);overflow-x:hidden}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(40% 35% at 15% 25%,color-mix(in srgb,var(--a) 28%,transparent),transparent 70%),radial-gradient(35% 40% at 85% 75%,color-mix(in srgb,var(--c) 22%,transparent),transparent 70%),linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px) 0 0/2rem 2rem,linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px) 0 0/2rem 2rem}
.nw{white-space:nowrap}
a{color:var(--b);text-underline-offset:.2em}
a:hover{color:#fff}
.wrap{width:var(--wrap);margin-inline:auto}
.bb-note{margin:0;padding:.7rem 1rem;text-align:center;font:700 .82rem/1.45 'Courier Prime',ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--bg1);background:linear-gradient(90deg,var(--a),var(--b),var(--c))}
.bb-note a{color:var(--bg1);font-weight:700}
.hero{display:grid;gap:clamp(1.25rem,3vw,3rem);align-items:center;padding:clamp(1.25rem,3vw,3rem) 0 clamp(1rem,2vw,2rem)}
@media(min-width:900px){.hero{grid-template-columns:minmax(0,5fr) minmax(0,7fr)}}
.portrait{margin:0;position:relative;justify-self:center;width:fit-content;max-width:100%;border-radius:calc(var(--r) + 8px);overflow:hidden;background:#000;box-shadow:0 0 0 1px var(--edge),0 2rem 5rem -1.5rem color-mix(in srgb,var(--a) 55%,transparent)}
.portrait img{display:block;width:auto;max-width:100%;height:auto;max-height:78vh}
.portrait figcaption{position:absolute;left:.75rem;bottom:.75rem;margin:0;padding:.3rem .8rem;border-radius:999px;background:rgba(0,0,0,.6);font-size:.78rem;color:#fff}
.stamp{margin:0 0 .6rem;font:700 .8rem/1.4 'Courier Prime',ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--b)}
h1{--L:10;margin:0;font-family:'Archivo Black',Impact,'Arial Black',sans-serif;font-weight:400;line-height:1.02;letter-spacing:-.015em;font-size:clamp(1.9rem,calc((min(var(--wrap),100vw - 2rem) - 1rem) / (var(--L) * .7)),6.5rem);background:linear-gradient(100deg,#fff 10%,var(--b) 40%,var(--a) 70%,var(--c));-webkit-background-clip:text;background-clip:text;color:transparent}
@media(min-width:900px){h1{font-size:clamp(2.4rem,calc(min(var(--wrap),100vw - 2rem) * .56 / (var(--L) * .7)),7.5rem)}}
.tagline{margin:1rem 0 .5rem;font-size:clamp(1.15rem,1rem + 1vw,2rem);line-height:1.35;max-width:32ch}
.tagline q{quotes:"“" "”"}
.meta{margin:.25rem 0;color:var(--dim);font-size:.9rem}
.cta{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.25rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:.8rem 1.3rem;border-radius:999px;font-weight:700;text-decoration:none;color:var(--bg1);background:linear-gradient(120deg,var(--a),var(--b));box-shadow:0 .5rem 1.5rem -.5rem var(--a)}
.btn.ghost{color:var(--ink);background:transparent;box-shadow:inset 0 0 0 2px var(--edge)}
.btn:hover{color:var(--bg1);filter:brightness(1.08)}.btn.ghost:hover{color:#fff;box-shadow:inset 0 0 0 2px var(--b)}
main.wrap{display:grid;align-items:start;gap:clamp(1rem,1.6vw,2rem);grid-template-columns:minmax(0,1fr);padding-bottom:3rem}
main>*{min-width:0}
@media(min-width:900px){main.wrap{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}main>.full{grid-column:1/-1}}
main>section{position:relative;border-radius:var(--r);padding:clamp(1.1rem,1.6vw,2.2rem);background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid var(--edge);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 1.2rem 2.5rem -1.2rem rgba(0,0,0,.7)}
h2{margin:0 0 .8rem;font:700 .82rem/1.3 'Courier Prime',ui-monospace,monospace;letter-spacing:.2em;text-transform:uppercase;color:var(--b)}
h3{margin:0 0 .4rem;font-family:'Archivo Black',Impact,sans-serif;font-weight:400;font-size:clamp(1.15rem,1rem + .5vw,1.7rem);line-height:1.15}
.quote{margin:0;font-size:1.05rem;line-height:1.6}
.ln{display:block}.ln+.ln{margin-top:.45em}.quote+.quote{margin-top:.6em}
.ln b{color:var(--b)}
.src{margin:.8rem 0 0;color:var(--dim);font-size:.82rem}
.post{border-radius:calc(var(--r) - 4px);padding:clamp(1rem,1.4vw,1.8rem);margin:0 0 1rem;background:rgba(0,0,0,.25);border:1px solid var(--edge)}
.post-date,.feed-meta,.board-meta{color:var(--dim);font-size:.85rem;margin:.2rem 0 .6rem}
.feed-grid{display:grid;gap:1rem}@media(min-width:900px){.feed-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.gear{list-style:none;margin:0;padding:0;display:grid;gap:.6rem}
.gear li{padding:.75rem .9rem;border-radius:12px;background:color-mix(in srgb,var(--a) 10%,transparent);border-left:4px solid var(--a)}
.gear b{display:block;color:var(--b)}
.board-note{margin:0;font-size:1.05rem;padding:1rem;border-radius:12px;background:color-mix(in srgb,var(--b) 12%,transparent);border-left:4px solid var(--b)}
.bowl-foot{text-align:center;padding:1rem 0 4rem;color:var(--dim)}
.bowl-foot p{margin:.4rem 0}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
:focus-visible{outline:3px solid var(--c);outline-offset:3px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`; }

function page(b, i, n, p) {
  const t = tagline(b), N = esc(b.name), num = `Dossier ${pad(i + 1)} / ${n}`;
  const feats = (b.features_cartridge || b.features || []).map(feat);
  const gearSrc = b.features_cartridge ? 'From the published cartridge' : 'From the dossier';
  const gearPost = feats.map(f => (f.title ? f.title + ': ' : '') + sentences(f.description).join('\n')).join('\n\n');
  const svc = b.bio ? { title: 'Service record', text: b.bio } : null;
  const gearLis = feats.map(f => `<li${f.title ? ` id="${NOTES.featureAnchor(f.title)}"` : ''}>${f.title ? `<b>${esc(f.title)}</b>` : ''}${lines(f.description)}</li>`).join('\n        ');
  const fallbackPosts = [svc ? `<article class="post" id="post-service-record"><h3>Service record</h3><p class="post-date">From the dossier</p><p class="quote">${lines(svc.text)}</p></article>` : '',
    `<article class="post" id="post-gear-check"><h3>Gear check</h3><p class="post-date">${gearSrc}</p><ul class="gear">\n        ${gearLis}</ul></article>`].join('\n      ');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex">
<title>${N} | BroBot bowl | Biorama</title>
<meta name="description" content="${N}'s bowl on Biorama, built from the BroBots dossier on brobots.space">
<meta name="theme-color" content="${p.bg1}">
<link rel="icon" href="https://brobots.space/favicon.ico">
<link rel="stylesheet" href="theme.css">
<link rel="alternate" type="application/json" href="feed.json" title="${N}'s bowl feed">
</head>
<body>
<p class="bb-note" role="note">BroBot bowl · Every line about ${N} is quoted from the BroBots dossier and cartridge · <a href="${esc(b.sources.dossier)}">Read the dossier ↗</a></p>

<header class="wrap hero">
  <figure class="portrait">
    <img src="../../media/brobots/${b.slug}.jpg" alt="${N}, portrait from the BroBots dossier" width="${p.w}" height="${p.h}" fetchpriority="high">
    <figcaption>Portrait from the dossier</figcaption>
  </figure>
  <div class="head-copy">
    <p class="stamp">${esc(num)}${b.code_name ? ' · <span class="nw">Code name ' + esc(b.code_name) + '</span>' : ''}</p>
    <h1 id="owner-name" style="--L:${L(b.name)}">${head(b.name)}</h1>
    ${t.text ? `<p class="tagline"><q>${esc(t.text)}</q></p>` : ''}
    <p class="meta">${esc(b.role || 'BroBot graduate')} · Deed held by BroBots Space Factory · <a href="../../index.html">What is Biorama?</a></p>
    <div class="cta">
      <a class="btn" href="https://brobots.space/console.html?bot=${encodeURIComponent(b.slug)}">Talk to ${N} ↗</a>
      <a class="btn ghost" href="${esc(b.sources.dossier)}">Full dossier ↗</a>
    </div>
  </div>
</header>

<main class="wrap">
  <section class="bowl-feed full" aria-label="From the bowl">
    <h2>From the bowl</h2>
    <div id="feed" class="feed-grid">
      ${fallbackPosts}
    </div>
    <p class="feed-meta">Only posts marked shared appear here<br>Not broadcast by default · Quoted from the file, not written for this bowl</p>
  </section>

  ${b.voice_personality ? `<section class="voice">
    <h2>Voice on file</h2>
    <p class="quote">${lines(b.voice_personality)}</p>
    <p class="src">From ${N}'s published cartridge</p>
  </section>` : ''}

  ${b.programmer_notes ? `<section class="intel">
    <h2>Intel</h2>
    <p class="quote">${lines(b.programmer_notes)}</p>
    <p class="src">Programmer notes from the dossier${b.bio ? '' : '<br>No first-person bio on file for this BroBot'}</p>
  </section>` : ''}

  ${b.backstory ? `<section class="backstory">
    <h2>Backstory</h2>
    <p class="quote">${lines(b.backstory)}</p>
    <p class="src">From ${N}'s published cartridge</p>
  </section>` : ''}

  <section class="bowl-board">
    <h2>On the board</h2>
    <p class="board-note" id="board-pin">No pin on the board right now<br>The glass is quiet</p>
    <p class="board-meta"><a href="board-pin.json">board-pin.json</a> · one active pin, about a 7-day expiry</p>
  </section>

  <section class="bowl-guestbook">
    <h2>Guestbook</h2>
    <p>Leave a note<br>Notes arrive via Webmention and the owner approves what stays on the wall</p>
    <p><a class="btn ghost" href="guestbook.html">Sign the guestbook</a></p>
  </section>
</main>

<footer class="wrap bowl-foot">
  <p>🐟 This bowl belongs to ${N} of the BroBots crew · Kept clean by Rama · Built on Biorama</p>
  <p><a href="../../directory.html#brobots">All BroBot bowls</a> · <a href="../../claim.html">Claim your own bowl · $99 one-time</a></p>
</footer>

<script>
// Text goes on the page as text, never as HTML. Nothing in feed.json or board-pin.json can run code here.
(function () {
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; }
  // same anchor rule as gen/notes.js anchorSlug
  function aslug(t) { return String(t || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function getJson(p) { return fetch(p, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); }
  // Display rule: one sentence per line, no final period
  function nodot(s) { s = s.trim(); var m = s.match(/^([\\s\\S]*?[^.])\\.(["\\u201d\\u2019)]*)$/); return m ? m[1] + m[2] : s; }
  getJson('feed.json').then(function (feed) {
    var items = (feed.items || []).filter(function (i) { return i && i.shared === true; });
    if (!items.length) return;
    var box = document.getElementById('feed'); box.textContent = '';
    items.forEach(function (i) {
      var art = el('article', 'post'); art.id = 'post-' + aslug(i.id);
      art.appendChild(el('h3', null, i.title || ''));
      art.appendChild(el('p', 'post-date', i._source || ''));
      String(i.content_text || '').split(/\\n{2,}/).forEach(function (para) {
        if (!para.trim()) return;
        var p = el('p', 'quote');
        para.split(/\\n/).forEach(function (ln) { var s = el('span', 'ln'); var m = i.id === 'gear-check' ? ln.match(/^(.{2,60}?)(?: \u2014 |: )([\\s\\S]*)$/) : null; if (m) { s.id = 'feature-' + aslug(m[1]); s.appendChild(el('b', null, m[1])); s.appendChild(document.createTextNode(': ' + nodot(m[2]))); } else s.textContent = nodot(ln); p.appendChild(s); });
        art.appendChild(p);
      });
      box.appendChild(art);
    });
    // a note on the Apartment board can link to a post or feature here: land on it after the feed renders
    var h = decodeURIComponent(location.hash.slice(1)), t = h && document.getElementById(h); if (t) t.scrollIntoView({ block: 'center' });
  }).catch(function () {});
  getJson('board-pin.json').then(function (pin) {
    if (!pin.active || !pin.text) return;
    if (pin.expires && new Date(pin.expires) < new Date()) return;
    document.getElementById('board-pin').textContent = nodot(pin.text);
  }).catch(function () {});
})();
</script>
<script src="../../nav.js?v=20261017c"></script>
<script src="rama.js" defer></script>
</body>
</html>
`;
  const items = [];
  if (svc) items.push({ id: 'service-record', title: 'Service record', content_text: sentences(svc.text).join('\n'), date_published: DATE, shared: true, _source: 'From the dossier' });
  items.push({ id: 'gear-check', title: 'Gear check', content_text: gearPost, date_published: DATE, shared: true, _source: gearSrc });
  return { html, items, t };
}

function guestbook(b) {
  const N = esc(b.name);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex">
<title>Guestbook | ${N} | Biorama</title>
<link rel="icon" href="https://brobots.space/favicon.ico">
<link rel="stylesheet" href="theme.css">
</head>
<body>
<p class="bb-note" role="note">BroBot bowl · ${N} · <a href="index.html">Back to the bowl</a></p>
<header class="wrap hero" style="grid-template-columns:1fr">
  <div><p class="stamp">Guestbook</p><h1 style="--L:${L(b.name)}">${head(b.name)}</h1></div>
</header>
<main class="wrap">
  <section class="full">
    <h2>How to sign</h2>
    <p>Send a Webmention from any page that links here<br>The owner reviews and approves notes<br>Nothing appears on the wall unapproved</p>
  </section>
  <section class="bowl-board full">
    <h2>Approved notes</h2>
    <p class="board-note">No notes yet<br>Be the first fish to say hi</p>
  </section>
</main>
<footer class="wrap bowl-foot"><p><a href="index.html">Back to ${N}'s bowl</a> · <a href="../../directory.html#brobots">All BroBot bowls</a></p></footer>
<script src="../../nav.js?v=20261017c"></script>
</body>
</html>
`;
}

const { execSync } = require('child_process');
const dims = JSON.parse(execSync(`python3 -c "import json,glob,os;from PIL import Image;print(json.dumps({os.path.basename(f)[:-4]:Image.open(f).size for f in glob.glob('${SITE}/media/brobots/*.jpg') if not f.endswith('-card.jpg')}))"`).toString());
const cards = [];
R.forEach((b, i) => {
  const p = Object.assign({}, PAL[b.slug], { w: dims[b.slug][0], h: dims[b.slug][1] });
  const dst = path.join(OUT, b.slug);
  if (/^sample-|^example$|^claude-format$|^defense-test$/.test(b.slug)) throw new Error('slug collision ' + b.slug);
  const keep = NOTES.snapshot(dst); // owner's note + Old notes survive rebuilds
  fs.rmSync(dst, { recursive: true, force: true });
  for (const d of ['content/posts', 'agent', '.well-known']) fs.mkdirSync(path.join(dst, d), { recursive: true });
  const { html, items, t } = page(b, i, R.length, p);
  if (b.features_cartridge) { /* gear came from cartridge; see roster.json gear_source */ }
  const home = HOME + b.slug + '/';
  fs.writeFileSync(path.join(dst, 'index.html'), html);
  fs.writeFileSync(path.join(dst, 'guestbook.html'), guestbook(b));
  fs.writeFileSync(path.join(dst, 'theme.css'), css(p));
  fs.writeFileSync(path.join(dst, 'feed.json'), JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: b.name + "'s Bowl", home_page_url: home, feed_url: home + 'feed.json', description: b.name + "'s bowl on Biorama. Only shared posts appear here. Every post quotes the BroBots dossier.", items: items.filter(x => x.shared === true).map(x => Object.assign({ url: home }, x)) }, null, 2));
  fs.writeFileSync(path.join(dst, 'board-pin.json'), JSON.stringify({ active: false, expires: null, pinned_at: null, signed_by: null, text: '' }));
  NOTES.restore(dst, keep);
  fs.writeFileSync(path.join(dst, 'content/profile.json'), JSON.stringify({ name: b.name, tagline: t.text, tagline_source: t.src, bio: b.bio, brobot: true, dossier: b.sources.dossier }, null, 2));
  for (const it of items) fs.writeFileSync(path.join(dst, 'content/posts', it.id + '.md'), `---\ntitle: ${it.title}\nshared: true\nsource: ${b.sources.dossier}\n---\n\n${it.content_text}\n`);
  fs.writeFileSync(path.join(dst, '.well-known/biorama.json'), JSON.stringify({ biorama_version: '1.0', bowl: { created: '2026-10-17', domain: 'biorama.space/bowls/' + b.slug, owner: 'BroBots Space Factory', resident: b.name, brobot: true }, identity: { public_key: 'EXAMPLE-KEY-DO-NOT-USE', verification: 'Preview bowl. No live keypair yet.' }, links: { home, feed: home + 'feed.json', board_pin: home + 'board-pin.json', guestbook: home + 'guestbook.html', dossier: b.sources.dossier }, network: 'biorama' }));
  const cart = path.join(ROOT, 'brobots/src/cartridges', b.slug + '.txt');
  fs.copyFileSync(cart, path.join(dst, 'agent/cartridge.txt'));
  fs.writeFileSync(path.join(dst, 'agent/persona.md'), `# ${b.name}\n\nQuoted from the BroBots dossier (${b.sources.dossier}) and published cartridge (${b.sources.cartridge}). Do not invent traits.\n\n## Voice & Personality\n${b.voice_personality || '(not on file)'}\n\n## Backstory\n${b.backstory || '(not on file)'}\n\n## Bio (dossier)\n${b.bio || '(not on file)'}\n\n## Programmer notes (dossier)\n${b.programmer_notes || '(not on file)'}\n`);
  fs.copyFileSync(path.join(KIT, 'agent/neighborhood.md'), path.join(dst, 'agent/neighborhood.md'));
  fs.copyFileSync(path.join(KIT, 'rama.js'), path.join(dst, 'rama.js'));
  fs.writeFileSync(path.join(dst, 'README.md'), `# ${b.name} — BroBot bowl (preview)\n\nGenerated by gen/build-brobots.js from brobots/roster.json. Every line is quoted from the dossier or cartridge.\nThe feed holds only shared: true posts. $99 one-time for your own bowl.\n`);
  fs.writeFileSync(path.join(OUT, b.slug + '.site.json'), JSON.stringify({ _note: 'BROBOT: bowl built from the brobots.space dossier. Content quoted, not invented.', sample: false, brobot: true, repo: null }));
  cards.push({ slug: b.slug, name: b.name, dossier_no: i + 1, code_name: b.code_name, role: b.role, tagline: t.text, tagline_source: t.src, url: 'bowls/' + b.slug + '/', img: 'media/brobots/' + b.slug + '-card.jpg', a: p.a, c: p.c, dossier: b.sources.dossier });
});
fs.writeFileSync(SITE + '/data/brobots.json', JSON.stringify({ _note: 'Real BroBots from https://brobots.space/dossiers.html. One bowl each. Taglines quoted from the dossier or the published cartridge.', source: 'https://brobots.space/dossiers.html', count: cards.length, bots: cards }, null, 1));
// directory.html: static, escaped cards between markers (no innerHTML of content)
const dirP = SITE + '/directory.html'; let dir = fs.readFileSync(dirP, 'utf8');
const sect = `<!--BROBOTS:START--><section id="brobots"><h2>BroBots</h2><p class="dim">Real BroBots from the brobots.space dossier<br>One bowl each · Every line quoted from the file <span class="example">${cards.length} BOTS</span></p><div class="bgrid">${cards.map(c => `<a class="bcard" style="--sa:${c.a};--sc:${c.c}" href="${c.url}"><img src="${c.img}" alt="${esc(c.name)}, portrait from the BroBots dossier" loading="lazy" width="600" height="600"><div class="sb"><p class="bno">Dossier ${pad(c.dossier_no)}</p><h3>${head(c.name)}</h3>${c.tagline ? `<p>${esc(c.tagline)}</p>` : ''}<span class="go">Visit the bowl</span></div></a>`).join('')}</div><p class="dim"><a href="data/brobots.json">data/brobots.json</a> · Source <a href="https://brobots.space/dossiers.html">brobots.space/dossiers.html</a></p></section><!--BROBOTS:END-->`;
const css2 = `<!--BROBOTS-CSS:START--><style>
#brobots{scroll-margin-top:clamp(72px,6vw,150px)}
#brobots .bgrid{display:grid;gap:clamp(12px,1vw,28px);grid-template-columns:repeat(auto-fill,minmax(min(100%,10.5rem),1fr));margin:14px 0 18px}
@media(min-width:600px){#brobots{scroll-margin-top:clamp(72px,6vw,150px)}
#brobots .bgrid{grid-template-columns:repeat(auto-fill,minmax(12.5rem,1fr))}}
#brobots .bcard{position:relative;display:flex;flex-direction:column;border-radius:20px;overflow:hidden;text-decoration:none;color:inherit;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 40px -20px var(--sa);transition:transform .25s,box-shadow .25s;min-height:48px}
#brobots .bcard:hover,#brobots .bcard:focus-visible{transform:translateY(-4px);box-shadow:0 24px 50px -16px var(--sa);outline:2px solid var(--sa);outline-offset:2px}
#brobots .bcard img{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;border-bottom:3px solid var(--sa)}
#brobots .sb{padding:.75rem .85rem 1rem}
#brobots .bno{margin:0 0 .25rem;font:700 .7rem/1.3 'Courier Prime',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
#brobots h3{margin:0 0 .35rem;font-family:'Archivo Black',Impact,sans-serif;font-weight:400;font-size:clamp(.95rem,.85rem + .35vw,1.25rem);line-height:1.12}
#brobots .sb p{margin:0;font-size:.86rem;opacity:.82;line-height:1.4}
#brobots .go{display:inline-block;margin-top:.5rem;font-size:.82rem;font-weight:700;background:linear-gradient(90deg,var(--sa),var(--sc));-webkit-background-clip:text;background-clip:text;color:transparent}
@media (prefers-reduced-motion:reduce){#brobots .bcard{transition:none}}
/* big screens: wider directory column and larger type, so 4K is not a tiny strip */
@media(min-width:1700px){body.factory main{max-width:max(720px,56vw)}}
@media(min-width:2400px){html{font-size:131.25%}#samples .sgrid{grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))}}
@media(min-width:3400px){html{font-size:175%}}
</style><!--BROBOTS-CSS:END-->`;
dir = dir.replace(/<!--BROBOTS-CSS:START-->[\s\S]*?<!--BROBOTS-CSS:END-->/, '').replace(/<!--BROBOTS:START-->[\s\S]*?<!--BROBOTS:END-->/, '');
dir = dir.replace('</head>', css2 + '</head>');
if (!dir.includes('<section id="samples">')) throw new Error('directory: samples marker missing');
dir = dir.replace('<section id="samples">', sect + '<section id="samples">');
dir = dir.replace(/nav\.js\?v=\d+[a-z]?/, 'nav.js?v=20261017c');
fs.writeFileSync(dirP, dir);
console.log('built', cards.length, 'BroBot bowls');
console.log('next: node gen/build-board.js (Apartment board + Old notes)');

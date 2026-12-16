// The Apartment board. Run after gen/build.js and gen/build-brobots.js (and after any post-note).
//   1. Seeds one note per BroBot (only if the bowl has no live note): 'Come by my bowl: <topic>',
//      topic quoted verbatim from the bot's first headed feature in roster.json (dossier, or cartridge when the dossier list is a CMS duplicate)
//   2. Normalizes sample bowls' existing board-pin.json into the note format (same text, no new words)
//   3. Writes site/data/board.json: every live BroBot note, newest first (no ranking), plus the residents list (BroBots + samples).
//      Sample bowls' notes are NOT put on the board
//   4. Renders each resident bowl's 'Old notes' archive (content/old-notes.json) as escaped static text
const fs = require('fs'), path = require('path');
const N = require('./notes.js');
const ROOT = '/workspace/biorama', SITE = ROOT + '/site', BOWLS = N.BOWLS;
const R = JSON.parse(fs.readFileSync(ROOT + '/brobots/roster.json', 'utf8'));
const CARDS = JSON.parse(fs.readFileSync(ROOT + '/gen/cards.json', 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const hst = (day, min) => { const d = new Date(Date.parse(day + 'T08:00:00-10:00') + min * 60000 - 10 * 3600000); return d.toISOString().slice(0, 19) + '-10:00'; };
const fmt = s => s ? new Date(s).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', month: 'short', day: 'numeric', year: 'numeric' }) : 'date not on file';
const bad = t => !t || /omitted|unheaded/i.test(t);

const residents = [];
R.forEach((b, i) => {
  residents.push({ slug: b.slug, name: b.name, kind: 'brobot', url: 'bowls/' + b.slug + '/', avatar: 'media/brobots/' + b.slug + '-card.jpg' });
  if (N.isLive(N.readPin(b.slug))) return;
  const useCart = !!b.features_cartridge, list = b.features_cartridge || b.features || [];
  const k = list.findIndex(f => !bad(f.title));
  let topic, source;
  if (k >= 0) { topic = list[k].title; source = (useCart ? 'published cartridge' : 'dossier') + ' · Outstanding Features #' + (k + 1) + ' title'; }
  else { const t = b.tagline_dossier || b.tagline_cartridge; topic = t; source = b.tagline_dossier ? 'dossier tagline' : 'published cartridge tagline'; }
  N.postNote(b.slug, { text: N.invite(topic), topic: N.nodot(topic), source, posted_at: hst('2026-10-16', R.length - 1 - i), seed: true });
});
CARDS.forEach((c, i) => {
  residents.push({ slug: c.slug, name: c.name, kind: 'sample', url: 'bowls/' + c.slug + '/', avatar: 'media/samples/' + c.k + '.jpg' });
  const p = N.readPin(c.slug);
  if (p && p.active && p.text && !p.posted_at) { // same note, now in the apartment format; nothing to archive
    const at = hst('2026-10-15', i);
    fs.writeFileSync(path.join(BOWLS, c.slug, 'board-pin.json'), JSON.stringify({ active: true, id: c.slug + '@' + at, text: N.nodot(p.text), topic: null, template: null, source: 'existing sample board-pin.json (fictional sample persona)', posted_at: at, pinned_at: at, expires: null, signed_by: p.signed_by || null }, null, 2) + '\n');
  }
  if (!fs.existsSync(path.join(BOWLS, c.slug, 'content/old-notes.json'))) N.writeArchive(c.slug, []);
});

// Seed-note extras (filled once, in place, on generator-made notes only; an owner's own note is never touched):
//   why   the dossier/cartridge description of the same feature (first 1-2 sentences, gen/why-trims.json for voice trims)
//   link  that feature in the bowl's Gear check (bowls/<slug>/#feature-<title>)
//   photo the bot's own dossier portrait, copied into the bowl's media/ folder (no generated images)
const TRIMS = rd(ROOT + '/gen/why-trims.json', {});
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const firstSentences = (t, n) => { const parts = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z0-9"“])/); return parts.slice(0, n).join(' '); };
R.forEach(b => {
  const p = N.readPin(b.slug); if (!N.isLive(p) || !p.topic || !/^(dossier|published cartridge)\b/.test(p.source || '')) return;
  const add = {};
  const list = b.features_cartridge || b.features || [], k = list.findIndex(f => f.title && N.nodot(f.title) === p.topic), feat = k >= 0 ? list[k] : null;
  const where = (b.features_cartridge ? 'published cartridge' : 'dossier') + ' · Outstanding Features #' + (k + 1);
  if (!('why' in p) && feat && feat.description) {
    const t = TRIMS[b.slug];
    add.why = t ? t.why : cap(N.nodot(firstSentences(feat.description, 2)));
    add.why_source = where + ' description' + (t ? ' (light trim: ' + t.trim + ')' : ' (first sentences, final period dropped)') + ' · roster.json';
  }
  if (!('link' in p) && feat) add.link = 'bowls/' + b.slug + '/#' + N.featureAnchor(feat.title);
  if (!('photo' in p)) {
    const src = SITE + '/media/brobots/' + b.slug + '.jpg'; // web copy of brobots/img/<slug>, the dossier portrait
    if (fs.existsSync(src)) { fs.mkdirSync(path.join(BOWLS, b.slug, 'media'), { recursive: true }); fs.copyFileSync(src, path.join(BOWLS, b.slug, 'media', 'portrait.jpg')); add.photo = 'bowls/' + b.slug + '/media/portrait.jpg'; add.photo_source = 'dossier portrait (brobots/img/' + path.basename(b.image_local || b.slug) + ')'; }
  }
  if (Object.keys(add).length) N.amendPin(b.slug, add);
});

const notes = [];
for (const r of residents) {
  if (r.kind !== 'brobot') continue; // board shows BroBot notes only (Jessie, Oct 17): sample bowls stay in Residents and the directory
  const p = N.readPin(r.slug); if (!N.isLive(p)) continue;
  const link = p.link && N.validLink(r.slug, p.link) ? p.link : r.url;
  let photo = null;
  if (p.photo && N.validPhoto(r.slug, p.photo)) { const d = N.imgDims(path.join(SITE, p.photo)); if (d) photo = { src: p.photo, w: d[0], h: d[1] }; else console.warn('photo size unreadable', p.photo); }
  else if (p.photo) console.warn('photo rejected (outside bowl media or missing)', r.slug, p.photo);
  if (p.link && link !== p.link) console.warn('link rejected (outside the bowl)', r.slug, p.link);
  notes.push({ id: p.id, slug: r.slug, name: r.name, avatar: r.avatar, url: r.url, link, text: N.nodot(p.text), why: p.why ? N.nodot(p.why) : null, photo, posted_at: p.posted_at, source: p.source || null, sample: false });
}
notes.sort((a, b) => Date.parse(b.posted_at) - Date.parse(a.posted_at));
fs.writeFileSync(SITE + '/data/board.json', JSON.stringify({
  _note: 'The Apartment board. Built by gen/build-board.js from each bowl\'s board-pin.json. One note per owner, newest first, no ranking. Old notes live only in each bowl (content/old-notes.json).',
  generated: new Date().toISOString(), template: N.TEMPLATE, count: notes.length, notes,
  residents: residents.map(r => ({ slug: r.slug, name: r.name, url: r.url, avatar: r.avatar, sample: r.kind === 'sample' }))
}, null, 1) + '\n');

// Bowl pages: Old notes archive, rendered as escaped text between markers (idempotent)
const CSS = `<!--OLDNOTES-CSS:START--><style>
.bowl-oldnotes .old-notes{list-style:none;margin:0;padding:0;display:grid;gap:.7rem}
.bowl-oldnotes .old-notes li{padding:.8rem 1rem;border-radius:12px;background:rgba(0,0,0,.22);border-left:4px solid color-mix(in srgb,var(--b) 55%,transparent)}
.bowl-oldnotes .on-text{margin:0;font-size:1rem;line-height:1.45;overflow-wrap:anywhere}
.bowl-oldnotes .on-date{margin:.35rem 0 0;color:var(--dim);font-size:.8rem}
.bowl-oldnotes .on-empty{margin:0;color:var(--dim)}
</style><!--OLDNOTES-CSS:END-->`;
let pages = 0;
for (const r of residents) {
  const f = path.join(BOWLS, r.slug, 'index.html'); if (!fs.existsSync(f)) continue;
  let h = fs.readFileSync(f, 'utf8');
  h = h.replace(/<!--OLDNOTES-CSS:START-->[\s\S]*?<!--OLDNOTES-CSS:END-->/, '').replace(/<!--OLDNOTES:START-->[\s\S]*?<!--OLDNOTES:END-->\s*/, '');
  h = h.replace('</head>', CSS + '\n</head>');
  const sIdx = h.indexOf('<section class="bowl-board">'); if (sIdx < 0) { console.warn('no board section', r.slug); continue; }
  const eIdx = h.indexOf('</section>', sIdx) + '</section>'.length;
  let sec = h.slice(sIdx, eIdx)
    .replace(/<h2>[^<]*<\/h2>/, '<h2>On the Apartment board</h2>')
    .replace(/(<p class="board-note" id="board-pin">)[\s\S]*?(<\/p>)/, '$1No note on the board right now<br>The glass is quiet$2')
    .replace(/<p class="board-meta">[\s\S]*?<\/p>/, '<p class="board-meta">One note at a time · Posting a new one moves this one to Old notes<br><a href="../../board.html">See the Apartment board</a> · <a href="board-pin.json">board-pin.json</a></p>');
  const old = N.readArchive(r.slug).notes;
  const list = old.length ? `<ol class="old-notes">${old.map(n => `<li><p class="on-text">${esc(N.nodot(n.text))}</p><p class="on-date">Posted ${esc(fmt(n.posted_at))} · Replaced ${esc(fmt(n.archived_at))}</p></li>`).join('')}</ol>`
    : '<p class="on-empty">No old notes yet<br>When a new note goes up, the previous one lands here</p>';
  const arch = `\n\n  <!--OLDNOTES:START--><section class="bowl-oldnotes" id="old-notes" aria-label="Old notes">
    <h2>Old notes</h2>
    ${list}
    <p class="board-meta">Only in this bowl, never on the Apartment board · <a href="content/old-notes.json">old-notes.json</a></p>
  </section><!--OLDNOTES:END-->`;
  h = h.slice(0, sIdx) + sec + arch + h.slice(eIdx);
  // pin script: show the note with no trailing period
  h = h.replace("document.getElementById('board-pin').textContent = pin.text;", "document.getElementById('board-pin').textContent = String(pin.text).replace(/\\.$/, '');");
  fs.writeFileSync(f, h); pages++;
}
console.log('board:', notes.length, 'notes ·', residents.length, 'residents ·', pages, 'bowl pages with Old notes');

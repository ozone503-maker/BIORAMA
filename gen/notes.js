// The Apartment: one active note per owner, old notes archived in the owner's own bowl.
//   bowls/<slug>/board-pin.json        the owner's single active note (source of truth for the board)
//   bowls/<slug>/content/old-notes.json the owner's archive, newest first; never shown on the board
// postNote() is the only way a note changes: the current note (if any) moves to old-notes.json, the new one replaces it.
const fs = require('fs'), path = require('path');
const BOWLS = process.env.BOWLS_OUT || '/workspace/biorama/site/bowls';
const TEMPLATE = 'Come by my bowl: {topic}';
function nodot(s) { s = String(s || '').trim(); const m = s.match(/^([\s\S]*?[^.])\.(["”’)]*)$/); return m ? m[1] + m[2] : s; }
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const pinPath = slug => path.join(BOWLS, slug, 'board-pin.json');
const archPath = slug => path.join(BOWLS, slug, 'content', 'old-notes.json');
function readPin(slug) { return rd(pinPath(slug), null); }
function readArchive(slug) { const a = rd(archPath(slug), null); return a && Array.isArray(a.notes) ? a : { notes: [] }; }
function isLive(p) { return !!(p && p.active && p.text && String(p.text).trim()); }
function writeArchive(slug, notes) {
  fs.mkdirSync(path.dirname(archPath(slug)), { recursive: true });
  fs.writeFileSync(archPath(slug), JSON.stringify({ _note: 'Old notes for this bowl, newest first. Archived here when the owner posted a new note. Shown only in this bowl, never on the Apartment board.', notes }, null, 2) + '\n');
}
function invite(topic) { return TEMPLATE.replace('{topic}', nodot(topic)); }
// note: {text, topic?, why?, why_source?, link?, photo?, source?, posted_at?, signed_by?, seed?}
//   why   owner's own short reason to come by (1-2 sentences, no trailing period), shown under the invite
//   link  where Visit bowl goes: a path inside this owner's bowl, e.g. bowls/<slug>/#post-<id> (validLink)
//   photo an image inside this owner's bowl media folder, e.g. bowls/<slug>/media/x.jpg (validPhoto)
function postNote(slug, note) {
  if (note.link && !validLink(slug, note.link)) throw new Error('link must stay inside bowls/' + slug + '/ (got ' + note.link + ')');
  if (note.photo && !validPhoto(slug, note.photo)) throw new Error('photo must be an existing image in bowls/' + slug + '/media/ (got ' + note.photo + ')');
  const old = readPin(slug), at = note.posted_at || new Date().toISOString();
  const id = slug + '@' + at;
  if (isLive(old)) {
    const a = readArchive(slug);
    a.notes.unshift({ id: old.id || slug + '@' + (old.posted_at || old.pinned_at || 'unknown'), text: old.text, topic: old.topic || null, why: old.why || null, link: old.link || null, photo: old.photo || null, source: old.source || null, posted_at: old.posted_at || old.pinned_at || null, archived_at: at, replaced_by: id });
    writeArchive(slug, a.notes);
  } else if (!fs.existsSync(archPath(slug))) writeArchive(slug, []);
  const pin = { active: true, id, text: nodot(note.text), topic: note.topic || null, template: note.topic ? TEMPLATE : null, why: note.why ? nodot(note.why) : null, why_source: note.why ? (note.why_source || 'owner') : null, link: note.link || null, photo: note.photo || null, source: note.source || null, posted_at: at, pinned_at: at, expires: null, signed_by: note.signed_by || (old && old.signed_by) || null };
  if (note.seed) pin.seed = true;
  fs.writeFileSync(pinPath(slug), JSON.stringify(pin, null, 2) + '\n');
  return pin;
}
// Generators wipe bowl folders; these keep an owner's note + archive across rebuilds.
function snapshot(dir) { const s = {}; const md = path.join(dir, 'media'); const files = ['board-pin.json', 'content/old-notes.json'].concat(fs.existsSync(md) ? fs.readdirSync(md).filter(f => fs.statSync(path.join(md, f)).isFile()).map(f => 'media/' + f) : []); for (const f of files) { const p = path.join(dir, f); if (fs.existsSync(p)) s[f] = fs.readFileSync(p); } return s; } // media/ = note photos
function restore(dir, s) { for (const f in s) { if (f === 'board-pin.json' && !rd0(s[f]).posted_at) continue; const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s[f]); } }
function rd0(b) { try { return JSON.parse(b); } catch (e) { return {}; } }
// Anchors inside a bowl: features (Gear check) and posts. Same rule in build-brobots.js page script
function anchorSlug(t) { return String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
const featureAnchor = t => 'feature-' + anchorSlug(t), postAnchor = id => 'post-' + anchorSlug(id);
// link: bowls/<slug>/ optionally + index.html or a page.html, optionally + #anchor. Never leaves the owner's bowl
function validLink(slug, l) { l = String(l || ''); if (/\.\.|\/\/|\\/.test(l)) return false; const m = l.match(/^bowls\/([a-z0-9-]+)\/(?:[a-z0-9-]+\.html)?(?:#[a-z0-9][a-z0-9_-]{0,80})?$/); return !!m && m[1] === slug; }
// photo: bowls/<slug>/media/<file>.(jpg|jpeg|png|webp), must exist
function validPhoto(slug, p) { p = String(p || ''); const m = p.match(/^bowls\/([a-z0-9-]+)\/media\/[a-z0-9][a-z0-9._-]{0,80}\.(?:jpe?g|png|webp)$/i); return !!m && m[1] === slug && !/\.\./.test(p) && fs.existsSync(path.join(BOWLS, '..', p)); }
// image size from the file header (PNG, JPEG, WebP VP8/VP8L/VP8X) so cards reserve space before the image loads
function imgDims(f) { const b = fs.readFileSync(f);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const mk = b[i + 1], len = b.readUInt16BE(i + 2); if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; } }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') { const t = b.toString('ascii', 12, 16); if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (t === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; } }
  return null; }
// Change fields on the current note in place (no new note, nothing archived)
function amendPin(slug, fields) { const p = readPin(slug); if (!isLive(p)) throw new Error('no live note for ' + slug);
  if (fields.link && !validLink(slug, fields.link)) throw new Error('bad link ' + fields.link);
  if (fields.photo && !validPhoto(slug, fields.photo)) throw new Error('bad photo ' + fields.photo);
  if (fields.why) fields.why = nodot(fields.why);
  Object.assign(p, fields); fs.writeFileSync(pinPath(slug), JSON.stringify(p, null, 2) + '\n'); return p; }
module.exports = { BOWLS, TEMPLATE, nodot, invite, readPin, readArchive, isLive, postNote, amendPin, writeArchive, snapshot, restore, anchorSlug, featureAnchor, postAnchor, validLink, validPhoto, imgDims };

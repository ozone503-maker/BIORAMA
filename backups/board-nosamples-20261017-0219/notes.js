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
// note: {text, topic?, source?, posted_at?, signed_by?, seed?}
function postNote(slug, note) {
  const old = readPin(slug), at = note.posted_at || new Date().toISOString();
  const id = slug + '@' + at;
  if (isLive(old)) {
    const a = readArchive(slug);
    a.notes.unshift({ id: old.id || slug + '@' + (old.posted_at || old.pinned_at || 'unknown'), text: old.text, topic: old.topic || null, source: old.source || null, posted_at: old.posted_at || old.pinned_at || null, archived_at: at, replaced_by: id });
    writeArchive(slug, a.notes);
  } else if (!fs.existsSync(archPath(slug))) writeArchive(slug, []);
  const pin = { active: true, id, text: nodot(note.text), topic: note.topic || null, template: note.topic ? TEMPLATE : null, source: note.source || null, posted_at: at, pinned_at: at, expires: null, signed_by: note.signed_by || (old && old.signed_by) || null };
  if (note.seed) pin.seed = true;
  fs.writeFileSync(pinPath(slug), JSON.stringify(pin, null, 2) + '\n');
  return pin;
}
// Generators wipe bowl folders; these keep an owner's note + archive across rebuilds.
function snapshot(dir) { const s = {}; for (const f of ['board-pin.json', 'content/old-notes.json']) { const p = path.join(dir, f); if (fs.existsSync(p)) s[f] = fs.readFileSync(p); } return s; }
function restore(dir, s) { for (const f in s) { if (f === 'board-pin.json' && !rd0(s[f]).posted_at) continue; const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s[f]); } }
function rd0(b) { try { return JSON.parse(b); } catch (e) { return {}; } }
module.exports = { BOWLS, TEMPLATE, nodot, invite, readPin, readArchive, isLive, postNote, writeArchive, snapshot, restore };

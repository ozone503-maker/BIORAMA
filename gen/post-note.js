#!/usr/bin/env node
// Post the owner's one note on the Apartment board. The previous note moves to bowls/<slug>/content/old-notes.json.
// Usage:
//   node gen/post-note.js <slug> "<invite text>" [--topic t] [--why "why come by"] [--link bowls/<slug>/#anchor] [--photo /path/to/img.jpg] [--source s]
//   node gen/post-note.js <slug> --from-newest [--why "..."] [--photo /path/to/img.jpg]
//       one step after an upload: invite = "Come by my bowl: <newest shared post title>", link = that post (bowls/<slug>/#post-<id>)
// --link must stay inside bowls/<slug>/. --photo copies the image into bowls/<slug>/media/ and the note points at that copy
const fs = require('fs'), path = require('path');
const N = require('./notes.js');
const args = process.argv.slice(2), slug = args.shift();
const FLAGS = ['topic', 'why', 'link', 'photo', 'source'], BOOL = ['from-newest'];
let text = null; const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) { const k = a.slice(2); if (BOOL.includes(k)) opt[k] = true; else if (FLAGS.includes(k)) { if (args[i + 1] == null) die('missing value for ' + a); opt[k] = args[++i]; } else die('unknown option ' + a); }
  else if (text == null) text = a; else die('unexpected argument ' + a);
}
function die(m) { console.error(m + '\nusage: post-note.js <slug> "<text>" [--topic t] [--why w] [--link bowls/<slug>/#anchor] [--photo file] [--source s]\n       post-note.js <slug> --from-newest [--why w] [--photo file]'); process.exit(1); }
if (!slug || !/^[a-z0-9-]+$/.test(slug) || !fs.existsSync(path.join(N.BOWLS, slug))) die('unknown bowl ' + slug);
if (opt['from-newest']) {
  const feed = JSON.parse(fs.readFileSync(path.join(N.BOWLS, slug, 'feed.json'), 'utf8'));
  const items = (feed.items || []).filter(i => i && i.shared === true && i.id && i.title);
  if (!items.length) die('no shared posts in bowls/' + slug + '/feed.json');
  const newest = items.reduce((a, b) => (Date.parse(b.date_published || 0) > Date.parse(a.date_published || 0) ? b : a)); // ties: first listed
  const page = fs.readFileSync(path.join(N.BOWLS, slug, 'index.html'), 'utf8');
  const anchor = N.postAnchor(newest.id), anchored = page.includes('id="' + anchor + '"') || page.includes("art.id = 'post-'");
  opt.topic = opt.topic || N.nodot(newest.title);
  text = text || N.invite(opt.topic);
  opt.link = opt.link || ('bowls/' + slug + '/' + (anchored ? '#' + anchor : ''));
  if (!anchored) console.warn('note: this bowl page has no post anchors yet; Visit bowl will open the bowl itself');
  opt.source = opt.source || 'newest shared post · feed.json item ' + newest.id;
}
if (!text) die('missing note text');
if (opt.link && !N.validLink(slug, opt.link)) die('--link must be a path inside bowls/' + slug + '/ (e.g. bowls/' + slug + '/#post-welcome)');
if (opt.photo) {
  const src = path.resolve(opt.photo), ext = path.extname(src).toLowerCase();
  if (!fs.existsSync(src) || !['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) die('--photo must be an existing .jpg, .png or .webp file');
  if (!N.imgDims(src)) die('--photo: cannot read image size');
  const base = path.basename(src, path.extname(src)).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 60) || 'photo';
  const dir = path.join(N.BOWLS, slug, 'media'); fs.mkdirSync(dir, { recursive: true });
  const name = 'note-' + Date.now() + '-' + base + ext;
  fs.copyFileSync(src, path.join(dir, name));
  opt.photo = 'bowls/' + slug + '/media/' + name;
}
const pin = N.postNote(slug, { text, topic: opt.topic, why: opt.why, link: opt.link, photo: opt.photo, source: opt.source });
console.log('posted', JSON.stringify(pin));
if (!process.env.NO_BUILD) require('child_process').execFileSync('node', [__dirname + '/build-board.js'], { stdio: 'inherit' }); // NO_BUILD=1 for dry runs against BOWLS_OUT

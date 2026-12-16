// Sample-bowl content fill. Called by build.js after each sample bowl is copied from
// samples-in, so the filled content survives regeneration.
// Replaces template filler (hero/carousel/video/jukebox/share-box placeholders, example
// archives/favorites/guestbook) with persona sample content, and points every bowl URL at
// the sample's own page on biorama.space (persona subdomains don't exist).
// Images/video come from gen/art.py -> site/media/samples/<kind>/ (generated locally).
const fs = require('fs'), path = require('path');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BASE = 'https://biorama.space/bowls/';

const D = {
 portfolio: {
  hero: 'Generated art: sunrise over a North Shore break, one tiny surfer paddling out',
  heroCap: 'Dawn Patrol #3, 5:41am',
  photos: [['A curling blue wave with a surfer under the lip', 'Inside the curl, Dawn Patrol #7'], ['Empty beach at first light with footprints to the water', 'Footprints, before the crowd'], ['Sunrise over the water with a film-strip border', 'Contact sheet, roll 12']],
  video: 'Dawn Patrol: four seconds of sunrise on the water', videoCap: 'Loop from the Dawn Patrol series. Press play; nothing starts on its own.',
  jukeLabel: 'The dawn patrol playlist', tracks: ['Salt on the Lens — Low Tide Choir', 'Offshore, 5:40am — The Reef Static', 'Wax & Coffee — Maya\'s edit'],
  reshare: ['sample-educator', 'Lani Kealoha', 'Group clinic Saturdays', 'Every Saturday 8am, 6 spots, all levels. I shoot the last 20 minutes of every clinic if you ask.'],
  arch: [['Summer series: Flat Days', '2026-08-30', 'Twelve photos of no waves at all. Moved to the attic when the swell came back.'], ['Print price sheet, 2025', '2026-07-12', 'The old print list. Retired when the Dawn Patrol edition replaced it.']],
  favs: [['Lani Kealoha', 'sample-educator', 'Taught half my subjects to stand up.'], ['Hilo Bake Shop', 'sample-small-business', 'The malasadas I bribe surfers with.']],
  favTrack: 'Salt on the Lens — on repeat for every editing session.',
  notes: [['Lani Kealoha', 'sample-educator', 'The curl shot from Thursday is going on my wall. Mahalo, Maya!'], ['Kai Rivers', 'sample-musician', 'Can I use Dawn Patrol #3 for a single cover? Asking nicely.']],
 },
 'writing-garden': {
  hero: 'Generated art: leaves growing under the arches of a green glasshouse',
  heroCap: 'The garden, week 41',
  photos: [['An open notebook with a handwritten essay draft', 'First draft of "Against the infinite scroll"'], ['Three clay pots with seedlings', 'Three essays, still sprouting'], ['Leaves under glasshouse arches', 'Where the reading happens']],
  video: 'The garden in motion: leaves under glass', videoCap: 'A slow loop for slow reading. Press play when you want it.',
  jukeLabel: 'Writing soundtrack', tracks: ['Rain on Greenhouse Glass — Field Notes', 'The Long Paragraph — Quiet Hours', 'Compost Theory — Ellis\'s desk mix'],
  reshare: ['sample-project-lab', 'Jun Park', 'Failure #12: the fan melted', 'Lesson: the fan housing can\'t be PLA. The best essay about patience I read all month, and it\'s about a dehydrator.'],
  arch: [['Essay: The tyranny of the unread badge', '2026-09-05', 'Retired after I rewrote it as "Against the infinite scroll." The first draft rests here.'], ['Reading list, spring 2026', '2026-06-21', 'Forty books, eleven finished. Archived without shame.']],
  favs: [['The Glass Bees Archive', 'sample-personal-shrine', 'The best-kept fan archive on the street.'], ['Jun Park', 'sample-project-lab', 'A build log that is secretly about patience.']],
  favTrack: 'Rain on Greenhouse Glass — the only thing I can write to.',
  notes: [['Dana Okafor', 'sample-client-facing', 'Read "Against the infinite scroll" twice. Sent it to every client.'], ['Jun Park', 'sample-project-lab', 'Thanks for the reshare. The fan thanks you too.']],
 },
 'client-facing': {
  hero: 'Generated art: an operations flowchart, intake to hand-off, on a blue grid',
  heroCap: 'How an audit runs: intake, map, find the leak, fix, hand off',
  photos: [['A kanban board with backlog, this week and done columns', 'A client board, week two'], ['Bar chart of admin hours falling week over week', 'Admin hours, one client, five weeks'], ['A booking calendar grid with booked slots highlighted', 'Q1 calendar, two slots open']],
  video: 'The audit flow, animated', videoCap: 'Thirty seconds would be too long. This is four.',
  jukeLabel: 'Deep-work playlist', tracks: ['Inbox Zero (Extended) — The Spreadsheets', 'Standup at 9:01 — Ops Choir', 'Handoff — Dana\'s focus mix'],
  reshare: ['sample-writing-garden', 'Ellis Ward', 'Against the infinite scroll', 'The feed is not a window. It\'s a treadmill with scenery painted on. Required reading before any audit kickoff.'],
  arch: [['Service menu, 2025', '2026-09-30', 'The old three-tier menu. Replaced by one audit and a plain-English follow-up.'], ['Case study: the 14-tool startup', '2026-07-02', 'Fourteen tools down to five. Archived once the client asked to stay anonymous.']],
  favs: [['Hilo Bake Shop', 'sample-small-business', 'Best-run small kitchen I\'ve ever audited. Didn\'t need me.'], ['Ellis Ward', 'sample-writing-garden', 'Essays I send to clients.']],
  favTrack: 'Inbox Zero (Extended) — it really is that long.',
  notes: [['Hilo Bake Shop', 'sample-small-business', 'The pre-order sheet Dana built still runs our mornings. Mahalo!'], ['Maya Chen', 'sample-portfolio', 'Booked my commission calendar in an afternoon after one call.']],
 },
 'personal-shrine': {
  hero: 'Generated art: THE GLASS BEES in flickering neon over a honeycomb',
  heroCap: 'The sign from the merch table, recreated in pixels',
  photos: [['A yellow and pink gig flyer for a warehouse show', 'Flyer: the warehouse show, 2017'], ['A handwritten setlist from the last show', 'Setlist from the last show, 2019'], ['A cassette labeled Glass Bees demos 2012', 'The demo tape that started it']],
  video: 'Neon sign loop', videoCap: 'The sign, flickering like it did at every show. Press play.',
  jukeLabel: 'The Glass Bees, greatest almost-hits', tracks: ['Honeycomb Static', 'Night Bus to Kona', 'Wax Wings (live at the warehouse)'],
  reshare: ['sample-musician', 'Kai Rivers', 'House show Nov 2', '20 seats, a carport and a potluck. Kai covered "Wax Wings" at the last one and the shrine approves.'],
  arch: [['Setlists 1–50 (raw scans)', '2026-09-12', 'The unedited scans, before the setlist project cleaned them up.'], ['The 2019 breakup thread', '2026-05-03', 'Retired by vote. Nobody wants to relive it, nobody wants it deleted.']],
  favs: [['Kai Rivers', 'sample-musician', 'Covers our songs better than we played them.'], ['Ellis Ward', 'sample-writing-garden', 'Wrote the only good review we ever got.']],
  favTrack: 'Honeycomb Static — the warehouse version, obviously.',
  notes: [['Kai Rivers', 'sample-musician', 'Warehouse \'17. It\'s not even close.'], ['Ellis Ward', 'sample-writing-garden', 'Festival \'18, meltdown and all. Fight me in the guestbook.']],
 },
 'project-lab': {
  hero: 'Generated art: blueprint of a solar dehydrator box with the sun angled in',
  heroCap: 'Dehydrator v3 blueprint, 610 mm wide',
  photos: [['A temperature chart spiking where the fan melted', 'Failure #12, in one chart'], ['Three racks of mango slices drying', 'Batch #7: mango, 8 hours, no electricity'], ['A failure log listing failures nine through thirteen', 'The failure log, kept honestly']],
  video: 'Blueprint loop: the sun crossing the glazing', videoCap: 'How the box catches light. Press play.',
  jukeLabel: 'Shop radio', tracks: ['Solder Smoke — The Workbench Kids', 'PETG Not PLA — Failure #12 Blues', 'Batch Seven — Jun\'s shop mix'],
  reshare: ['sample-small-business', 'Hilo Bake Shop', 'Today\'s menu', 'Malasadas: lilikoi, guava, chocolate. If I ever dry a malasada it will be failure #14.'],
  arch: [['Dehydrator v1 (cardboard)', '2026-06-01', 'Version one, built from a moving box. It worked for one afternoon.'], ['Parts list, v2', '2026-08-18', 'Superseded once the fan housing switched to PETG.']],
  favs: [['Ellis Ward', 'sample-writing-garden', 'Reshared failure #12. Made it sound noble.'], ['Hilo Bake Shop', 'sample-small-business', 'Test-batch tasters, unofficially.']],
  favTrack: 'PETG Not PLA — a song about learning.',
  notes: [['Ellis Ward', 'sample-writing-garden', 'Batch #7 is the happiest ending on the street this month.'], ['Lani Kealoha', 'sample-educator', 'Dried mango for Saturday clinic? Asking for six students.']],
 },
 'small-business': {
  hero: 'Generated art: a box of six sugared malasadas, steam rising',
  heroCap: 'This morning\'s first dozen',
  photos: [['Two lilikoi halves with golden pulp and seeds', 'Lilikoi, for the filling and the chiffon'], ['A bakery storefront with a striped awning and OPEN 6am sign', 'The window on Kamehameha Ave'], ['A chalkboard with today\'s menu', 'Today\'s board']],
  video: 'Fresh malasadas, steaming', videoCap: 'Four warm seconds from the fryer side. Press play.',
  jukeLabel: 'Kitchen radio', tracks: ['Sugar Dust Morning — The Fryer Aunties', 'Lilikoi Season — Hilo Rain Band', 'Last Tray by Eight — kitchen mix'],
  reshare: ['sample-portfolio', 'Maya Chen', 'New series: Dawn Patrol', 'Twelve mornings, one break. Maya brings the photos, we bring the malasadas. Fair trade.'],
  arch: [['Summer menu 2026', '2026-09-01', 'Mango malasadas and the shave-ice cake. Back next summer.'], ['Grand reopening, 2024', '2026-03-15', 'Photos and thank-yous from the reopening after the kitchen remodel.']],
  favs: [['Maya Chen', 'sample-portfolio', 'Shoots our window every season.'], ['Dana Okafor', 'sample-client-facing', 'Built the pre-order sheet that runs our mornings.']],
  favTrack: 'Sugar Dust Morning — first song on, every day at 5am.',
  notes: [['Maya Chen', 'sample-portfolio', 'Lilikoi malasada at 6:02am, best part of dawn patrol.'], ['Jun Park', 'sample-project-lab', 'The coconut bread really is gone by 8. I tried at 8:05.']],
 },
 musician: {
  hero: 'Generated art: a volcano glowing under drifting lava-lamp blobs',
  heroCap: 'Cover art sketch for Rain Songs',
  photos: [['An abstract amber guitar on a dark purple background', 'The guitar that wrote the EP'], ['A glowing waveform under falling rain', 'Track 3, with the rain left in'], ['Rain Songs EP cover with lava-lamp blobs', 'Rain Songs, EP cover']],
  video: 'Lava-lamp visualizer for Rain Songs', videoCap: 'The visualizer from the house show. Press play; it stays quiet until you do.',
  jukeLabel: 'Rain Songs EP', tracks: ['Rain Songs I: Roof', 'Rain Songs II: Kona Low', 'Rain Songs III: Loop Pedal Weather', 'Rain Songs IV: Hilo Gutter Choir', 'Rain Songs V: Clear by Morning'],
  reshare: ['sample-personal-shrine', 'The Glass Bees Archive', 'The setlist project', 'They\'re rebuilding every setlist from every show. 143 down, 57 to go. I was at show #88.'],
  arch: [['Demo: "Vog Morning" (cut from the EP)', '2026-09-20', 'Didn\'t make Rain Songs. Not deleted, just resting until the next record.'], ['Spring tour notes', '2026-05-10', 'Four towns, one rental car, zero broken strings. Retired when the tour ended.']],
  favs: [['The Glass Bees Archive', 'sample-personal-shrine', 'My favorite band that never made it.'], ['Maya Chen', 'sample-portfolio', 'The light I wish my songs had.']],
  favTrack: 'Rain Songs III: Loop Pedal Weather — track 3 is the one.',
  notes: [['The Glass Bees Archive', 'sample-personal-shrine', 'That "Wax Wings" cover at the house show. We felt it from the archive.'], ['Hilo Bake Shop', 'sample-small-business', 'Bringing two dozen to the Nov 2 potluck.']],
 },
 educator: {
  hero: 'Generated art: four surfboards standing in the sand at a sunny Big Island beach',
  heroCap: 'Saturday clinic boards, waxed and waiting',
  photos: [['Diagram of a wave peak showing who has priority', 'Rule 1, drawn on the whiteboard'], ['Six colorful surfboards in a row on the sand', 'Six spots, six boards'], ['A lesson card: Saturday clinic 8am, 6 spots', 'The clinic card']],
  video: 'Beach loop: the lineup at sunrise', videoCap: 'Four seconds of the clinic beach. Press play.',
  jukeLabel: 'Post-session playlist', tracks: ['First Wave — The Paddle-Out Club', 'Closest to the Peak — Lineup Radio', 'Sunscreen and Sand — Lani\'s beach mix'],
  reshare: ['sample-portfolio', 'Maya Chen', 'Commissions open for winter', 'You, your board, your favorite break at first light. Maya shot my last clinic and every student cried.'],
  arch: [['Summer camp schedule 2026', '2026-08-25', 'Kids\' camp wrapped. Schedule archived for next year.'], ['Etiquette guide, first draft', '2026-04-02', 'The version with 22 rules. Now there are 7. The rest live here.']],
  favs: [['Maya Chen', 'sample-portfolio', 'Shoots my clinics. Makes everyone look like a pro.'], ['Jun Park', 'sample-project-lab', 'Solar-dried mango for the students.']],
  favTrack: 'First Wave — what every student hums walking out of the water.',
  notes: [['Maya Chen', 'sample-portfolio', 'Six students, six first waves. I have the photos to prove it.'], ['Dana Okafor', 'sample-client-facing', 'Stood up on my second try. The etiquette guide is better than most employee handbooks.']],
 },
};

function rep(h, re, s, file, what) {
  if (!re.test(h)) throw new Error(`fill: pattern not found in ${file}: ${what}`);
  return h.replace(re, () => s);
}
const TAG = '<p class="sample-tag">Sample bowl</p>';

function fillIndex(h, k, slug, d, name) {
  const M = `../../media/samples/${k}/`;
  h = rep(h, /<div class="hero-photo">[\s\S]*?<\/div>/, `<div class="hero-photo">
    <img src="${M}hero.jpg" alt="${esc(d.hero)}" width="1200" height="640">
    <p class="hero-cap">${esc(d.heroCap)}</p>
  </div>`, 'index', 'hero');
  h = rep(h, /(<header class="bowl-head">)/, `$1\n  ${TAG}`.replace('$1', '<header class="bowl-head">'), 'index', 'head');
  h = rep(h, /<ul class="jukebox-tracks">[\s\S]*?<\/ul>\s*<p class="feed-meta">[^<]*<\/p>/, `<ul class="jukebox-tracks">
${d.tracks.map((t, i) => `      <li><button type="button" class="track" data-src="">${i + 1}. ${esc(t)}</button></li>`).join('\n')}
    </ul>
    <p class="feed-meta">${esc(d.jukeLabel)}. Sample bowl: fictional titles, no audio files. Nothing auto-plays.</p>`, 'index', 'jukebox');
  const [rs, rn, rt, rx] = d.reshare;
  h = rep(h, /<article class="post">\s*<h3>Example reshare<\/h3>[\s\S]*?<\/article>\s*<p class="feed-meta">[^<]*<\/p>/, `<article class="post">
      <h3>${esc(rt)}</h3>
      <p>${esc(rx)}</p>
      <p class="post-date">Reshared from <a href="/bowls/${rs}/">${esc(rn)}'s bowl</a> (also a sample bowl)</p>
    </article>`, 'index', 'reshare');
  h = rep(h, /<div class="carousel-track">[\s\S]*?<\/div>\s*<p class="feed-meta">[^<]*<\/p>/, `<div class="carousel-track">
${d.photos.map(([alt, cap], i) => `      <figure class="carousel-item"><img src="${M}c${i + 1}.jpg" alt="${esc(alt)}" width="800" height="600" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('\n')}
    </div>
    <p class="feed-meta">Sample images, generated art. No real people.</p>`, 'index', 'carousel');
  h = rep(h, /<div class="video-slot">[\s\S]*?<\/div>/, `<div class="video-slot">
      <video controls preload="none" playsinline poster="${M}video-poster.jpg" aria-label="${esc(d.video)}" width="640" height="360"><source src="${M}video.mp4" type="video/mp4"></video>
    </div>
    <p class="feed-meta">${esc(d.video)}. ${esc(d.videoCap)}</p>`, 'index', 'video');
  h = rep(h, /if \(!audio\.src\) \{ playBtn\.textContent = '[^']*'; return; \}/, `if (!audio.src) { playBtn.textContent = '▶ Sample bowl: titles only, no audio'; return; }`, 'index', 'play');
  h = rep(h, /if \(!src\) return;/, `if (!src) { playBtn.textContent = '▶ Sample bowl: titles only, no audio'; return; }`, 'index', 'track');
  return h;
}

function fillArchives(h, d) {
  h = h.replace('<header class="bowl-head">', '<header class="bowl-head">\n  ' + TAG);
  return rep(h, /<h2>Archived pages \(examples\)<\/h2>[\s\S]*?<p class="feed-meta">[^<]*<\/p>/, `<h2>In the attic</h2>
${d.arch.map(([t, dt, x]) => `    <article class="post">
      <h3>${esc(t)}</h3>
      <p class="post-date">Archived ${dt}</p>
      <p>${esc(x)}</p>
      <p><button type="button" disabled>Dust it off (sample)</button></p>
    </article>`).join('\n')}
    <p class="feed-meta">Sample archived pages for a made-up persona.</p>`, 'archives', 'list');
}

function fillFavorites(h, d) {
  h = h.replace('<header class="bowl-head">', '<header class="bowl-head">\n  ' + TAG);
  h = rep(h, /<p>Example: the page where this bowl came from\. The manifesto lives here\.<\/p>\s*<\/article>\s*<article class="post">\s*<h3>Rama's Bowl \(coming soon\)<\/h3>[\s\S]*?<\/article>/,
    `<p>Where this bowl came from. The manifesto lives here.</p>\n    </article>`, 'favorites', 'links');
  h = h.replace('<h2>Favorite links (examples)</h2>', '<h2>Favorite links</h2>');
  h = rep(h, /<h2>Favorite bowls \(examples\)<\/h2>[\s\S]*?<\/article>/, `<h2>Favorite bowls</h2>
${d.favs.map(([n, s, x]) => `    <article class="post">
      <h3><a href="/bowls/${s}/">${esc(n)}</a></h3>
      <p>${esc(x)} (Also a sample bowl.)</p>
    </article>`).join('\n')}`, 'favorites', 'bowls');
  h = rep(h, /<h2>Favorite tracks \(examples\)<\/h2>[\s\S]*?<p class="feed-meta">[^<]*<\/p>/, `<h2>Favorite tracks</h2>
    <article class="post">
      <h3>From the jukebox</h3>
      <p>${esc(d.favTrack)}</p>
    </article>
    <p class="feed-meta">Sample favorites for a made-up persona. Track titles are fictional.</p>`, 'favorites', 'tracks');
  return h;
}

function fillGuestbook(h, d) {
  h = h.replace('<header class="bowl-head">', '<header class="bowl-head">\n  ' + TAG);
  return rep(h, /<p class="board-note">No notes yet\. Be the first fish to say hi\.<\/p>/, d.notes.map(([n, s, x]) =>
    `<p class="board-note">${esc(x)}<br><span class="post-date">— <a href="/bowls/${s}/">${esc(n)}</a></span></p>`).join('\n    ') +
    `\n    <p class="feed-meta">Sample notes between made-up personas.</p>`, 'guestbook', 'notes');
}

function fillJson(dst, slug, oldDomain) {
  const home = BASE + slug + '/';
  const swap = s => s.split('https://' + oldDomain + '/').join(home).split(oldDomain).join('biorama.space/bowls/' + slug);
  for (const f of ['feed.json', 'biorama.json', '.well-known/biorama.json', 'AGENTS.md']) {
    const p = path.join(dst, f); if (!fs.existsSync(p)) continue;
    fs.writeFileSync(p, swap(fs.readFileSync(p, 'utf8')));
  }
  const feed = JSON.parse(fs.readFileSync(path.join(dst, 'feed.json')));
  feed.home_page_url = home; feed.feed_url = home + 'feed.json';
  feed.items = (feed.items || []).filter(i => i && i.shared === true);
  for (const i of feed.items) { delete i.content_html; i.url = home; if (/^\d{4}-\d\d-\d\d$/.test(i.date_published || '')) i.date_published += 'T08:00:00-10:00'; }
  fs.writeFileSync(path.join(dst, 'feed.json'), JSON.stringify(feed, null, 2));
}

module.exports = function fill(k, slug, dst, prof) {
  const d = D[k]; if (!d) throw new Error('fill: no data for ' + k);
  const wk = JSON.parse(fs.readFileSync(path.join(dst, '.well-known/biorama.json')));
  fillJson(dst, slug, wk.bowl.domain);
  const files = { 'index.html': h => fillIndex(h, k, slug, d, prof.name), 'archives.html': h => fillArchives(h, d), 'favorites.html': h => fillFavorites(h, d), 'guestbook.html': h => fillGuestbook(h, d) };
  for (const [f, fn] of Object.entries(files)) {
    const p = path.join(dst, f);
    fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  }
};

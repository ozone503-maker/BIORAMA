// Verify BroBot bowls + directory at phone / laptop / 4K TV. Screenshots to shots/brobots-*.png
const { chromium } = require('/workspace/biorama/tools/node_modules/playwright');
const base = process.env.BASE || 'http://127.0.0.1:8797';
const R = require('/workspace/biorama/brobots/roster.json');
const S = '/workspace/biorama/shots/';
const VP = [['phone', 390, 844, 3, true], ['laptop', 1440, 900, 1, false], ['tv', 3840, 2160, 1, false]];
const SHOT = ['shock-bot', 'time-machine'];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0; const log = [];
  for (const [vn, w, h, dpr, mob] of VP) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mob, hasTouch: mob });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('JS ' + e.message));
    p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });
    const pages = ['directory.html', ...R.map(x => 'bowls/' + x.slug + '/'), ...R.slice(0, 3).map(x => 'bowls/' + x.slug + '/guestbook.html')];
    for (const pg of pages) {
      await p.goto(base + '/' + pg, { waitUntil: 'networkidle', timeout: 30000 });
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const out = [];
        document.querySelectorAll('h1,h2,h3,h4').forEach(h => {
          if (!h.getClientRects().length || h.closest('#rama-widget,.rama')) return;
          const tops = []; const walk = n => { if (n.nodeType === 3 && n.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of rg.getClientRects()) if (rc.width > 1) tops.push(Math.round(rc.top + rc.height / 2)); } else n.childNodes && n.childNodes.forEach(walk); };
          walk(h); tops.sort((a, b) => a - b); let lines = 0, last = -99; for (const x of tops) { if (x - last > 6) lines++; last = x; }
          const brs = [...h.querySelectorAll('br')].filter(x => getComputedStyle(x).display !== 'none').length;
          const rc = h.getBoundingClientRect();
          const of = h.scrollWidth > h.clientWidth + 1 || rc.right > innerWidth + 1;
          out.push({ tag: h.tagName, text: h.innerText.replace(/\n/g, ' / ').slice(0, 60), lines, brs, of, fs: getComputedStyle(h).fontSize, w: Math.round(rc.width) });
        });
        // trailing periods in visible text (text nodes ending a block line)
        const dots = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n; while ((n = tw.nextNode())) { const el = n.parentElement; if (!el || el.closest('script,style,#rama-widget,header.bnav,[hidden]')) continue; if (!el.getClientRects().length) continue;
          const t = n.textContent; if (/[^.]\.\s*$/.test(t)) { const nx = n.nextSibling; if (!nx || nx.nodeName === 'BR' || (nx.nodeType === 1 && getComputedStyle(nx).display !== 'inline')) dots.push(t.trim().slice(-50)); } }
        // smallest hit target among links/buttons in main content
        const small = [...document.querySelectorAll('main a.btn, .cta a, #brobots a.bcard')].filter(a => { const r = a.getBoundingClientRect(); return r.height < 44; }).length;
        return { out, docW: document.documentElement.scrollWidth, dots, small, wrap: (document.querySelector('main') || document.body).getBoundingClientRect().width };
      });
      if (r.docW > w + 1) { bad++; log.push(`[${vn}] ${pg} H-OVERFLOW ${r.docW}`); }
      for (const x of r.out) { const ok = x.lines === x.brs + 1 && !x.of; if (!ok) { bad++; log.push(`[${vn}] BAD ${pg} ${x.tag} lines=${x.lines} brs=${x.brs}${x.of ? ' OF' : ''} fs=${x.fs} "${x.text}"`); } }
      if (r.dots.length) { bad++; log.push(`[${vn}] DOTS ${pg} ${JSON.stringify(r.dots.slice(0, 4))}`); }
      if (r.small) { bad++; log.push(`[${vn}] SMALL-TARGETS ${pg} ${r.small}`); }
      if (pg === 'directory.html' || pg === 'bowls/time-machine/') { const h1 = r.out.find(x => x.tag === 'H1'); log.push(`[${vn}] info ${pg} main=${Math.round(r.wrap)}px h1 fs=${h1 && h1.fs} lines=${h1 && h1.lines}`); }
      const slug = (pg.match(/bowls\/([^/]+)\/$/) || [])[1];
      if (slug && SHOT.includes(slug)) {
        await p.addStyleTag({ content: '#rama-widget,.rama-fab{display:none!important}' });
        await p.screenshot({ path: `${S}brobots-${slug}-${vn}.png` });
        await p.screenshot({ path: `${S}brobots-${slug}-${vn}-full.png`, fullPage: true });
      }
      if (pg === 'directory.html') {
        await p.evaluate(() => { document.getElementById('brobots').scrollIntoView(); });
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${S}brobots-directory-${vn}.png` });
        await p.locator('#brobots').screenshot({ path: `${S}brobots-directory-${vn}-section.png` });
      }
    }
    if (errs.length) { bad += errs.length; log.push(`[${vn}] ERRORS ${JSON.stringify([...new Set(errs)].slice(0, 10))}`); }
    await ctx.close();
  }
  console.log(log.join('\n')); console.log('bad=' + bad);
  await b.close();
})();

const { chromium } = require('/workspace/.pwnode/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell' }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome' }));
  const base = process.env.BASE || 'http://127.0.0.1:8765', S = '/workspace/biorama/shots/';
  const V = { phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, laptop: { width: 1440, height: 900, deviceScaleFactor: 1 }, tv: { width: 3840, height: 2160, deviceScaleFactor: 1 } };
  const pages = [['apartment', '/board.html'], ['bowl-aloha', '/bowls/aloha-bot/'], ['bowl-sample', '/bowls/sample-musician/'], ['directory', '/directory.html']];
  const out = {};
  for (const [vn, vp] of Object.entries(V)) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    for (const [pn, url] of pages) {
      const p = await ctx.newPage(); const errs = [];
      p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
      p.on('pageerror', e => errs.push('pageerror: ' + e.message));
      p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
      await p.goto(base + url, { waitUntil: 'networkidle' }); await p.waitForTimeout(700);
      const m = await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const over = document.documentElement.scrollWidth - W;
        const offenders = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1) && !e.closest('.res-strip,.carousel-track,#bn-links,.fx-water,#fx-bubbles,.fx-fish'); }).slice(0, 5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right));
        const heads = [...document.querySelectorAll('h1,h2,.apt-note .topic')].filter(h => h.offsetParent).slice(0, 8).map(h => { const cs = getComputedStyle(h), r = h.getBoundingClientRect(); const nw = [...h.querySelectorAll('.nw')]; const wrapped = nw.filter(s => s.getClientRects().length > 1).length; const lines = Math.round(r.height / parseFloat(cs.lineHeight || cs.fontSize)); return { t: h.textContent.trim().slice(0, 30), fs: cs.fontSize, w: Math.round(r.width), lines: isNaN(lines) ? null : lines, nwWrapped: wrapped, fits: r.right <= W + 1 }; });
        const notes = document.querySelectorAll('.feed .apt-note').length;
        const cols = (() => { const n = [...document.querySelectorAll('.feed .apt-note')].slice(0, 12).map(e => Math.round(e.getBoundingClientRect().top)); return n.filter(t => t === n[0]).length; })();
        const smallTargets = [...document.querySelectorAll('.visit,.res-strip a,.sec-head a')].filter(a => a.getBoundingClientRect().height < 44).length;
        const trailingDots = [...document.querySelectorAll('h1,h2,h3,p,li,a,span,button')].filter(e => e.children.length === 0 && e.offsetParent && /[^.]\.$/.test(e.textContent.trim())).slice(0, 5).map(e => e.textContent.trim().slice(-50));
        const old = document.querySelectorAll('.old-notes li').length;
        return { W, over, offenders, heads, notes, cols, smallTargets, trailingDots, old, rootFs: getComputedStyle(document.documentElement).fontSize };
      });
      out[vn + ':' + pn] = Object.assign(m, { errs });
      if (pn === 'apartment') await p.screenshot({ path: `${S}apartment-${vn}.png` });
      if (pn === 'apartment' && vn === 'phone') await p.screenshot({ path: `${S}apartment-phone-full.png`, fullPage: true });
      if (pn === 'bowl-aloha' && vn === 'phone') { await p.evaluate(() => document.getElementById('old-notes').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.screenshot({ path: `${S}apartment-bowl-old-notes.png` }); }
      if (pn === 'bowl-aloha' && vn === 'laptop') { await p.evaluate(() => document.querySelector('.bowl-board').scrollIntoView({ block: 'start' })); await p.waitForTimeout(400); await p.screenshot({ path: `${S}apartment-bowl-old-notes-laptop.png` }); }
      await p.close();
    }
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();

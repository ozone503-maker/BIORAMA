const { chromium } = require('/workspace/.pwnode/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell' });
  const base = process.env.BASE || 'http://127.0.0.1:8766', S = '/workspace/biorama/shots/';
  const V = { phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, laptop: { width: 1440, height: 900, deviceScaleFactor: 1 }, tv: { width: 3840, height: 2160, deviceScaleFactor: 1 } };
  const out = {};
  for (const [vn, vp] of Object.entries(V)) {
   for (const rm of ['no-preference','reduce']) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, reducedMotion: rm });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await p.goto(base + '/index.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const pre = await p.evaluate(() => getComputedStyle(document.querySelector('.bi-own li')).opacity);
    await p.evaluate(() => document.querySelector('.bi-own').scrollIntoView({ block: 'center' })); await p.waitForTimeout(3200);
    const m = await p.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const over = document.documentElement.scrollWidth - W;
      const I = document.querySelector('.bio-intro');
      const offenders = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1) && !e.closest('.fx-water,#fx-bubbles,.fx-fish,.bnav'); }).slice(0, 6).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().left)+'..'+Math.round(e.getBoundingClientRect().right));
      const ir = I.getBoundingClientRect();
      const big = [...I.querySelectorAll('.bi-lead,.bi-pull p,.bi-beat1,.bi-beat2,.bi-own li,.bi-close')].map(h => { const cs = getComputedStyle(h), r = h.getBoundingClientRect(); const nw = [...h.querySelectorAll('.nw')]; const wrapped = nw.filter(s => s.getClientRects().length > 1).map(s=>s.textContent); const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize); return { t: h.textContent.trim().slice(0, 28), fs: cs.fontSize, lines: Math.round(r.height / lh), w: Math.round(r.width), nwWrapped: wrapped, liWrapped: h.tagName==='LI' ? h.getClientRects().length>1 || r.height>parseFloat(cs.fontSize)*1.6 : undefined, fits: r.right <= W + 1 && r.left >= -1 }; });
      const body = [...I.querySelectorAll('.bi-body')].map(e => { const cs=getComputedStyle(e); const cw = e.getBoundingClientRect().width; const ctx=document.createElement('canvas').getContext('2d'); ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily; const chw=ctx.measureText('abcdefghijklmnopqrstuvwxyz ').width/27; return { fs: cs.fontSize, w: Math.round(cw), approxChars: Math.round(cw/chw) }; });
      const trailingDots = [...I.querySelectorAll('*')].filter(e => e.children.length === 0 && /\.\s*$/.test(e.textContent.trim())).map(e => e.textContent.trim().slice(-40));
      const allText = I.innerText.split('\n').filter(l=>/\.\s*$/.test(l.trim()));
      const link = I.querySelector('a[href="board.html"]').textContent; const bolds=[...I.querySelectorAll('strong')].map(e=>e.textContent);
      const ctas = [...document.querySelectorAll('.bio-cta')].slice(0,2).map(a=>a.textContent);
      return { bolds, W, over, offenders, intro:{top:Math.round(ir.top+scrollY),h:Math.round(ir.height),w:Math.round(ir.width)}, big, body, trailingDots, allText, link, ctas, ownOpacity:getComputedStyle(document.querySelector('.bi-own li:last-child')).opacity };
    });
    out[vn+':'+rm] = Object.assign(m, { preOpacity: pre, errs });
    if (rm==='no-preference') {
      const ir = await p.evaluate(() => { const r = document.querySelector('.bio-hero').getBoundingClientRect(); const c=document.querySelectorAll('.bio-cta')[1].getBoundingClientRect(); return { y: r.top + scrollY, h: c.bottom - r.top + 30 }; });
      await p.evaluate(() => scrollTo(0,0)); await p.waitForTimeout(300);
      await p.screenshot({ path: `${S}intro-${vn}.png`, fullPage: true, clip: { x: 0, y: 0, width: vp.width, height: Math.ceil(ir.y + ir.h) } });
    }
    await ctx.close();
   }
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();

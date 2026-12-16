const { chromium } = require('/workspace/.pwnode/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const base = process.env.BASE || 'http://127.0.0.1:8766', S = '/workspace/biorama/shots/';
  const V = { phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, laptop: { width: 1440, height: 900, deviceScaleFactor: 1 }, tv: { width: 3840, height: 2160, deviceScaleFactor: 1 } };
  const out = {};
  for (const [vn, vp] of Object.entries(V)) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await p.goto(base + '/index.html', { waitUntil: 'load' });
    await p.evaluate(() => document.getElementById('video').scrollIntoView({ block: 'start' })); await p.waitForTimeout(1500);
    // seek both to t=20 so the shot shows real footage, then pause
    await p.evaluate(async () => { for (const v of document.querySelectorAll('#video video')) { try { if (v.readyState < 1) await new Promise(r => { v.addEventListener('loadedmetadata', r, { once: true }); v.load(); setTimeout(r, 8000); }); v.pause(); v.currentTime = 20; await new Promise(r => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 8000); }); } catch (e) {} } });
    await p.waitForTimeout(800);
    const m = await p.evaluate(() => {
      const W = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - W;
      const fr = [...document.querySelectorAll('.bio-feature,.bio-video')].map(f => { const v = f.querySelector('video'), r = f.getBoundingClientRect(); const vr = v.getBoundingClientRect(); return { cls: f.className, frame: [Math.round(r.width), Math.round(r.height), +(r.width / r.height).toFixed(3)], videoBox: [Math.round(vr.width), Math.round(vr.height)], src: v.currentSrc.split('/').pop(), intrinsic: [v.videoWidth, v.videoHeight], t: +v.currentTime.toFixed(1), fit: getComputedStyle(v).objectFit }; });
      const btn = document.getElementById('mfu'), br = btn.getBoundingClientRect(), fr0 = document.querySelector('.bio-feature').getBoundingClientRect();
      const inside = br.left >= fr0.left && br.right <= fr0.right && br.top >= fr0.top && br.bottom <= fr0.bottom;
      const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2) === btn;
      return { W, over, fr, btn: { inside, hit, h: Math.round(br.height) } };
    });
    // tap toggles sound
    await p.click('#mfu'); const muted1 = await p.evaluate(() => document.getElementById('mfv').muted); await p.click('#mfu'); const muted2 = await p.evaluate(() => document.getElementById('mfv').muted);
    await p.evaluate(() => { const v = document.getElementById('mfv'); v.pause(); v.currentTime = 20; });
    await p.waitForTimeout(800);
    await p.evaluate(() => document.querySelectorAll('#video .reveal').forEach(e => e.classList.add('in'))); await p.waitForTimeout(1200);
    const sec = await p.evaluate(() => { const r = document.getElementById('video').getBoundingClientRect(); const f = [...document.querySelectorAll('.bio-feature,.bio-video')].map(e => { const q = e.getBoundingClientRect(); return { x: q.left + scrollX, y: q.top + scrollY, w: q.width, h: q.height }; }); return { y: r.top + scrollY, h: r.height, f }; });
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500);
    const shot = `${S}video-${vn}.png`;
    await p.screenshot({ path: shot, fullPage: true, clip: { x: 0, y: Math.floor(sec.y), width: vp.width, height: Math.ceil(sec.h) } });
    const rel = sec.f.map(f => ({ x: f.x, y: f.y - Math.floor(sec.y), w: f.w, h: f.h, dpr: vp.deviceScaleFactor }));
    out[vn] = Object.assign(m, { rel, muteToggle: [muted1, muted2], errs, shot });
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();

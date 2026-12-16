const { chromium } = require('/workspace/.pwnode/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell' }).catch(async e => { console.error(e.message); return chromium.launch({ executablePath: '/usr/bin/google-chrome' }); });
  const base = 'http://127.0.0.1:8765';
  const S = '/workspace/biorama/shots/';
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('FAIL ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  for (const k of ['musician', 'small-business', 'personal-shrine']) {
    await p.goto(`${base}/bowls/sample-${k}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    await p.screenshot({ path: `${S}samples-${k}.png` });
    await p.screenshot({ path: `${S}samples-${k}-full.png`, fullPage: true });
  }
  await p.goto(`${base}/directory.html#samples`, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('samples').scrollIntoView());
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${S}samples-directory.png` });
  // directory preview cards: 420x420, top of each bowl without the sample banner
  const c2 = await b.newContext({ viewport: { width: 420, height: 420 }, deviceScaleFactor: 1 });
  const q = await c2.newPage();
  for (const k of ['portfolio','writing-garden','client-facing','personal-shrine','project-lab','small-business','musician','educator']) {
    await q.goto(`${base}/bowls/sample-${k}/`, { waitUntil: 'networkidle' });
    await q.addStyleTag({ content: '.sample-note,#rama-widget{display:none!important}*{animation-play-state:paused!important}' });
    await q.waitForTimeout(400);
    await q.screenshot({ path: `/workspace/biorama/site/media/samples/${k}.jpg`, type: 'jpeg', quality: 82 });
  }
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();

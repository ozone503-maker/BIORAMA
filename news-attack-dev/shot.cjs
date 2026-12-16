const { chromium } = require('/workspace/biorama/tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8917/news.html', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  const hideNav = (pg) => pg.addStyleTag({ content: 'header.snav.bnav,header.snav{position:relative!important}' });
  await hideNav(p);
  const card = p.locator('.nitem').first(); await card.scrollIntoViewIfNeeded();
  await p.evaluate(() => { const c = document.querySelector('.nitem'); window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 60); });
  await p.evaluate(() => { window.__seq = []; const c = document.querySelector('.nitem'); new MutationObserver(() => { const k = [...c.classList].filter((x) => /^a-|bitten/.test(x)).join(' '); if (window.__seq[window.__seq.length - 1] !== k) window.__seq.push(k); }).observe(c, { attributes: true, attributeFilter: ['class'] }); });
  await card.locator('.abtn').tap();
  
  await p.waitForTimeout(1300); await p.screenshot({ path: '/workspace/biorama/shots/news/attack-anim-2-circling.png' });
  
  await p.waitForSelector('.atk.open .averdict'); await p.waitForTimeout(900);
  await p.evaluate(() => { const c = document.querySelector('.nitem'); window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 24); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/workspace/biorama/shots/news/attack-mobile-top.png' });
  const bb = await card.boundingBox(); const sy = await p.evaluate(() => scrollY);
  await p.screenshot({ path: '/workspace/biorama/shots/news/attack-mobile.png', fullPage: true, clip: { x: 0, y: bb.y + sy - 24, width: 412, height: bb.height + 40 } });
  const info = await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, btns: document.querySelectorAll('.abtn').length,
    expanded: document.querySelector('.abtn').getAttribute('aria-expanded'), label: document.querySelector('.abtn').textContent, authorPosts: document.querySelectorAll('.aauth li').length,
    headings: [...document.querySelectorAll('.atk h4,.atk h5')].map((h) => h.textContent), dash: /—/.test(document.querySelector('.atk').textContent) }));
  console.log(JSON.stringify(info, null, 1)); console.log('class sequence', await p.evaluate(() => window.__seq));
  await p.evaluate(() => { const st = document.createElement('style'); st.id = 'freeze'; st.textContent = '.nitem.a-chomp,.nitem.a-chomp .ajaw{animation-play-state:paused!important;animation-delay:-.16s!important}.nitem.a-fin .afin,.nitem.a-fin .awake{animation-play-state:paused!important;animation-delay:-.45s!important}'; document.head.appendChild(st);
    const c = document.querySelectorAll('.nitem')[2]; c.style.setProperty('--aw', c.offsetWidth + 'px'); c.classList.add('a-fin'); });
  { const c3 = p.locator('.nitem').nth(2); await c3.scrollIntoViewIfNeeded(); await p.waitForTimeout(100); const b3 = await c3.boundingBox(); await p.screenshot({ path: '/workspace/biorama/shots/news/attack-anim-1-fin.png', clip: { x: 0, y: b3.y - 30, width: 412, height: b3.height + 50 } });
    await p.evaluate(() => { const c = document.querySelectorAll('.nitem')[2]; c.classList.remove('a-fin'); c.classList.add('a-chomp', 'bitten'); }); await p.waitForTimeout(100);
    const b4 = await c3.boundingBox(); await p.screenshot({ path: '/workspace/biorama/shots/news/attack-anim-3-chomp.png', clip: { x: 0, y: b4.y - 30, width: 412, height: b4.height + 50 } });
    await p.evaluate(() => { const c = document.querySelectorAll('.nitem')[2]; c.classList.remove('a-chomp', 'bitten'); document.getElementById('freeze').remove(); }); }
  // second card: cached later click is instant; toggle hide
  await card.locator('.abtn').tap(); await p.waitForTimeout(500); console.log('after hide', await card.locator('.abtn').textContent());
  // resting state + reduced motion on the credits server
  const ctx2 = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const q = await ctx2.newPage(); q.on('pageerror', (e) => errs.push(String(e)));
  await q.goto('http://localhost:8918/news.html', { waitUntil: 'networkidle' }); await q.waitForTimeout(400); await hideNav(q);
  const c2 = q.locator('.nitem').nth(1); await c2.scrollIntoViewIfNeeded(); await c2.locator('.abtn').tap(); await q.waitForSelector('.astate'); await q.waitForTimeout(300);
  const bb2 = await c2.boundingBox(); const sy2 = await q.evaluate(() => scrollY);
  await q.screenshot({ path: '/workspace/biorama/shots/news/attack-resting-mobile.png', fullPage: true, clip: { x: 0, y: bb2.y + sy2 - 24, width: 412, height: bb2.height + 40 } });
  console.log('resting text', await c2.locator('.astate').textContent());
  await c2.locator('.abtn').tap(); await q.waitForTimeout(500); console.log('second tap', await c2.locator('.astate').textContent());
  const desk = await b.newPage({ viewport: { width: 1280, height: 900 } }); await desk.goto('http://localhost:8917/news.html', { waitUntil: 'networkidle' });
  await desk.locator('.nitem .abtn').first().click(); await desk.waitForSelector('.atk.open .averdict', { timeout: 9000 }); await desk.waitForTimeout(900);
  const d1 = desk.locator('.nitem').first(); await d1.scrollIntoViewIfNeeded(); await desk.addStyleTag({ content: 'header.snav{position:relative!important}' }); await d1.screenshot({ path: '/workspace/biorama/shots/news/attack-desktop.png' });
  console.log('errors', errs); await b.close();
})();

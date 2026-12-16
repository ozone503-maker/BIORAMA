const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8811/';
const out = '/workspace/biorama/shots/';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const errs = [];
  async function page(w, h) { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errs.push(p.url() + ' ' + e.message)); return p; }
  async function go(p, u) { await p.goto(base + u, { waitUntil: 'load', timeout: 30000 }).catch(e=>errs.push('goto '+u+' '+e.message)); await p.waitForTimeout(1500); }
  async function at(p, sel) { await p.evaluate(s => { const el = document.querySelector(s); const nav = document.querySelector('.snav'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - (nav ? nav.offsetHeight : 0) - 8); }, sel); await p.waitForTimeout(1200); }
  let p = await page(390, 844);
  await go(p, 'index.html'); await p.screenshot({ path: out + 'nodot-index-top-390.png' });
  await at(p, '#features'); await p.screenshot({ path: out + 'nodot-index-ten-reasons-390.png' });
  await at(p, '.bio-faq'); await p.evaluate(()=>scrollBy(0,-110)); await p.waitForTimeout(600); await p.screenshot({ path: out + 'nodot-index-faq-390.png' });
  await go(p, 'claim.html'); await p.screenshot({ path: out + 'nodot-claim-top-390.png' });
  for (const u of ['setup.html','directory.html','board.html','bowl.html','rama.html']) await go(p, u);
  p = await page(1280, 800);
  await go(p, 'index.html'); await p.screenshot({ path: out + 'nodot-index-top-1280.png' });
  console.log('errors:', JSON.stringify(errs, null, 1));
  await b.close();
})();

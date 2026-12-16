const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const w of [390, 1280]) { const p = await b.newPage({ viewport: { width: w, height: 844 } });
  for (const pg of ['index.html','directory.html','bowl.html','claim.html']) {
    await p.goto('http://localhost:8811/' + pg, { waitUntil: 'load', timeout: 20000 }).catch(()=>{}); await p.addStyleTag({content:'.step{display:block!important}'}); await p.waitForTimeout(600);
    const r = await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3')].filter(h=>h.querySelector('.nw')).map(h => { const cs=getComputedStyle(h); return { t: h.innerText.slice(0,30).replace(/\n/g,'/'), fs: cs.fontSize, cw: h.clientWidth, pw: h.parentElement.clientWidth, segs: [...h.querySelectorAll('.nw')].map(s => Math.round(s.getBoundingClientRect().width)) } }));
    for (const x of r) console.log(w, pg, JSON.stringify(x));
  } await p.close(); }
  await b.close();
})();

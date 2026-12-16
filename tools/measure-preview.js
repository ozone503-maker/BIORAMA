const { chromium } = require('playwright');
const pages = ['index.html','claim.html','setup.html','directory.html','board.html','bowl.html','rama.html'];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  let bad = 0;
  for (const w of [390, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 } });
    const p = await ctx.newPage();
    for (const pg of pages) {
      await p.goto('https://biorama-site-preview-r5p77vq1d-ozone503-6682.vercel.app/' + pg, { waitUntil: 'load', timeout: 20000 }).catch(()=>{});
      await p.addStyleTag({ content: '.step{display:block!important}' });
      await p.waitForTimeout(700);
      const r = await p.evaluate(() => {
        const out = [];
        document.querySelectorAll('h1,h2,h3,h4').forEach(h => {
          if (!h.getClientRects().length) return;
          const tops = new Set();
          const walk = n => { if (n.nodeType === 3 && n.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of rg.getClientRects()) if (rc.width > 1) tops.add(Math.round(rc.top + rc.height / 2)); } else n.childNodes && n.childNodes.forEach(walk); };
          walk(h);
          // merge tops within 6px
          const t = [...tops].sort((a, b) => a - b); let lines = 0, last = -99; for (const x of t) { if (x - last > 6) lines++; last = x; }
          const brs = [...h.querySelectorAll('br')].filter(x => getComputedStyle(x).display !== 'none').length;
          const of = h.scrollWidth > h.clientWidth + 1 || h.getBoundingClientRect().right > innerWidth + 1;
          out.push({ tag: h.tagName, text: h.innerText.replace(/\n/g, ' / ').slice(0, 70), lines, brs, of });
        });
        return { out, docOF: document.documentElement.scrollWidth > innerWidth };
      });
      if (r.docOF) { console.log(`[${w}] ${pg} PAGE HORIZONTAL OVERFLOW ${await p.evaluate(()=>document.documentElement.scrollWidth)}`); bad++; }
      for (const h of r.out) {
        const ok = h.lines === h.brs + 1 && !h.of;
        if (!ok) bad++;
        if (!ok || process.argv[2] === 'all') console.log(`[${w}] ${ok ? 'ok ' : 'BAD'} ${pg} ${h.tag} lines=${h.lines} brs=${h.brs}${h.of ? ' OVERFLOW' : ''} "${h.text}"`);
      }
    }
    await ctx.close();
  }
  console.log('bad=' + bad);
  await b.close();
})();

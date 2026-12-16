const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8811/';
const shots = process.argv[3] === 'shots';
const out = '/workspace/biorama/shots/';
const pages = ['index.html','claim.html','setup.html','bowl.html','directory.html','board.html','rama.html'];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const errs = []; const res = [];
  for (const [w,h] of [[390,844],[1280,800],[861,800],[375,667]]) {
    const ctx = await b.newContext({ viewport:{width:w,height:h}, hasTouch: w<800, isMobile: w<800 });
    for (const u of pages) {
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(u+' '+e.message));
      await p.goto(base+u,{waitUntil:'load',timeout:30000}); await p.waitForTimeout(1300);
      const info = async () => p.evaluate(() => {
        const H=document.querySelector('header.bnav'); const btn=H.querySelector('.bn-toggle'); const nav=H.querySelector('.bn-links');
        const hit=(el)=>{const r=el.getBoundingClientRect(); if(!r.width) return null; const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return e===el||el.contains(e)};
        const links=[...nav.querySelectorAll('a')]; const vis=links.filter(a=>a.getBoundingClientRect().width>0);
        const hr=H.getBoundingClientRect();
        // nav-ish elements count (duplicate navs)
        const navs=[...document.querySelectorAll('nav,header')].filter(n=>n.getBoundingClientRect().height>0&&getComputedStyle(n).visibility!=='hidden').map(n=>n.className||n.tagName);
        // wrapping: each link single line
        const wrapped=vis.filter(a=>a.getClientRects().length>1||a.getBoundingClientRect().height>40&&getComputedStyle(nav).flexDirection==='row').length;
        // overlap: links hit-testable
        const linkHits=vis.map(hit); const brand=H.querySelector('.bn-brand');
        return {headerH:Math.round(hr.height),headerPos:getComputedStyle(H).position,btnVisible:!!btn.getBoundingClientRect().width,btnHit:hit(btn),
          expanded:btn.getAttribute('aria-expanded'),label:btn.getAttribute('aria-label'),visLinks:vis.length,linkHitsAll:linkHits.every(Boolean),brandHit:hit(brand),
          overflowX:document.documentElement.scrollWidth-innerWidth,navs,wrapped,brandOneLine:brand.getBoundingClientRect().height<46};
      });
      const r0 = await info(); let r1=null,r2=null,r3=null;
      if (r0.btnVisible) {
        if (shots && u==='index.html' && w===390) await p.screenshot({path:out+'menu-390-closed.png'});
        await p.click('.bn-toggle'); await p.waitForTimeout(400); r1 = await info();
        if (shots && u==='index.html' && w===390) await p.screenshot({path:out+'menu-390-open.png'});
        await p.click('.bn-toggle'); await p.waitForTimeout(300); r2 = await info();
        await p.click('.bn-toggle'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); r3 = (await info()).expanded;
        // scroll check: sticky + still clickable after scroll
      }
      await p.evaluate(()=>scrollTo(0,1500)); await p.waitForTimeout(500);
      const rs = await p.evaluate(()=>{const H=document.querySelector('header.bnav');const t=H.getBoundingClientRect().top;const btn=H.querySelector('.bn-toggle');const el=btn.getBoundingClientRect().width?btn:H.querySelector('.bn-brand');const r=el.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {top:t,hit:el.contains(e)}});
      if (shots && u==='index.html' && w===1280) { await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(600); await p.screenshot({path:out+'menu-1280.png'}); }
      res.push({w,u,closed:r0,open:r1&&{exp:r1.expanded,label:r1.label,visLinks:r1.visLinks,linkHitsAll:r1.linkHitsAll,ovx:r1.overflowX},reclosed:r2&&{exp:r2.expanded,visLinks:r2.visLinks},escClosed:r3,scrolled:rs});
      await p.close();
    }
    await ctx.close();
  }
  for (const r of res) console.log(JSON.stringify(r));
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();

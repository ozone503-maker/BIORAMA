const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8811/';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const [w,h] of [[390,844],[1280,800]]) {
    const p = await b.newPage({ viewport:{width:w,height:h} });
    await p.goto(base+'index.html',{waitUntil:'load'}); await p.waitForTimeout(1200);
    const r = await p.evaluate(()=>{
      const d = el => el ? (el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+(el.className&&typeof el.className=='string'?'.'+el.className.trim().split(/\s+/).join('.'):'')) : null;
      const out = {};
      const btn = document.querySelector('.campus-nav-toggle');
      const cs = el => { const s=getComputedStyle(el); return {pos:s.position,z:s.zIndex,top:s.top,display:s.display}; };
      out.snav = document.querySelector('.snav').getBoundingClientRect().toJSON();
      out.mast = document.querySelector('.campus-mast').getBoundingClientRect().toJSON(); out.mastCS = cs(document.querySelector('.campus-mast'));
      out.snavCS = cs(document.querySelector('.snav'));
      if (btn) { const br = btn.getBoundingClientRect(); out.btn = br.toJSON(); out.btnDisp=getComputedStyle(btn).display;
        if (br.width) { const hit = document.elementFromPoint(br.x+br.width/2, br.y+br.height/2); out.hit = d(hit); out.hitIsBtn = hit===btn||btn.contains(hit);
          const stack = document.elementsFromPoint(br.x+br.width/2, br.y+br.height/2).slice(0,6).map(d); out.stack=stack; } }
      const nav = document.getElementById('campus-nav'); out.navCS=cs(nav); out.navRect=nav.getBoundingClientRect().toJSON();
      out.overflowX = document.documentElement.scrollWidth - innerWidth;
      return out;
    });
    console.log(w, JSON.stringify(r,null,1));
    await p.screenshot({path:`/tmp/before-${w}.png`});
    await p.close();
  }
  await b.close();
})();

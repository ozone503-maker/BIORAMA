#!/usr/bin/env python3
"""Home cards check: phone/laptop/TV. overflow, header wraps (.nw in h2/h3/h4), one video, card count, columns. Shots home-cards-*.png"""
import os,sys,json
from playwright.sync_api import sync_playwright
base=os.environ.get('BASE','http://127.0.0.1:8766');S='/workspace/biorama/shots'
JS=r"""()=>{const de=document.documentElement,R={over:de.scrollWidth-de.clientWidth};
const bad=[];document.querySelectorAll('h2 .nw,h3 .nw,h4 .nw').forEach(s=>{if(!s.offsetParent)return;const t=new Set([...s.getClientRects()].map(r=>Math.round(r.top)));if(t.size>1)bad.push(s.textContent);
const h=s.closest('h2,h3,h4').getBoundingClientRect(),r=s.getBoundingClientRect();if(r.right>h.right+2)bad.push('overflow: '+s.textContent)});R.headerWrap=bad;
R.videos=document.querySelectorAll('video,iframe').length;R.cards=document.querySelectorAll('.path').length;
R.cols=[...document.querySelectorAll('.paths')].map(p=>getComputedStyle(p).gridTemplateColumns.split(' ').length);
R.imgsOk=[...document.querySelectorAll('.path img')].every(i=>i.complete&&i.naturalWidth>0);
const f=document.querySelector('.bio-feature').getBoundingClientRect();R.videoFrame=+(f.width/f.height).toFixed(3);
R.noindex=!!document.querySelector('meta[name=robots][content*=noindex]');return R}"""
fail=0
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for n,(w,h) in {'phone':(390,844),'laptop':(1440,900),'tv':(3840,2160)}.items():
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if n=='phone' else 1);p=c.new_page();errs=[]
        p.on('pageerror',lambda e:errs.append(str(e)))
        p.goto(base+'/index.html',wait_until='networkidle')
        p.evaluate("()=>new Promise(r=>{let y=0;const s=()=>{y+=innerHeight;scrollTo(0,y);if(y<document.body.scrollHeight)setTimeout(s,50);else{scrollTo(0,0);setTimeout(r,800)}};s()})")
        p.evaluate("()=>document.querySelectorAll('.path img').forEach(i=>{i.loading='eager'})");p.wait_for_function("()=>[...document.querySelectorAll('.path img')].every(i=>i.complete&&i.naturalWidth>0)",timeout=45000);R=p.evaluate(JS);R['errs']=errs
        ok=R['over']<=0 and not R['headerWrap'] and R['videos']==1 and R['cards']==9 and R['imgsOk'] and abs(R['videoFrame']-1.778)<.01 and R['noindex'] and not errs
        fail|=not ok;print(n,'PASS' if ok else 'FAIL',json.dumps(R))
        p.screenshot(path=f'{S}/home-cards-{n}.png',full_page=True);c.close()
    b.close()
sys.exit(fail)

#!/usr/bin/env python3
"""Headless Chrome check of money.html at phone/laptop/TV. Serves site/ locally (or BASE env = a URL).
Checks: horizontal overflow, console errors, every header line on one line, no trailing periods, no em dashes,
image width/height/lazy, column count. Saves /workspace/biorama/shots/money-{phone,laptop,tv}.png"""
import os, sys, json, subprocess, time, socket
from playwright.sync_api import sync_playwright
SITE='/workspace/biorama/site'; SHOTS='/workspace/biorama/shots'; os.makedirs(SHOTS, exist_ok=True)
base=os.environ.get('BASE'); srv=None
if not base:
    s=socket.socket(); s.bind(('127.0.0.1',0)); port=s.getsockname()[1]; s.close()
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1'],cwd=SITE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    base='http://127.0.0.1:%d'%port
JS=r"""()=>{
 const R={};const de=document.documentElement;R.overflowX=de.scrollWidth-de.clientWidth;
 const wide=[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>de.clientWidth+1||r.left<-1)&&getComputedStyle(e).position!=='fixed'}).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right));
 R.wide=wide;
 // header lines: each .nw span inside a heading must render on one line box
 const bad=[];document.querySelectorAll('h1 .nw,h2 .nw,.pull .nw,.flow li').forEach(s=>{const rs=s.getClientRects();const tops=new Set([...rs].map(r=>Math.round(r.top)));if(tops.size>1)bad.push(s.textContent)
   const hp=s.closest('h1,h2,article,section');if(hp){const pr=hp.getBoundingClientRect(),r=s.getBoundingClientRect();if(r.right>pr.right+2)bad.push('overflows box: '+s.textContent)}});
 R.headerWrap=bad;
 // visible text checks
 const txt=[];const w=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent.trim();if(t)txt.push(t)}
 R.trailingPeriod=txt.filter(t=>/\.$/.test(t));R.emDash=[...txt,document.title].filter(t=>/[\u2014\u2013]/.test(t));
 R.imgs=[...document.querySelectorAll('.path img')].map(i=>({w:i.getAttribute('width'),h:i.getAttribute('height'),lazy:i.loading,ok:i.complete&&i.naturalWidth>0}));
 const p=document.querySelector('.paths');R.cols=getComputedStyle(p).gridTemplateColumns.split(' ').length;
 R.cards=document.querySelectorAll('.path').length;R.details=document.querySelectorAll('.path details>summary').length;R.wiz=!!document.querySelector('.wiz img')&&document.querySelector('.wiz img').naturalWidth>0;R.extLinks=[...document.querySelectorAll('.path a.go')].map(a=>a.target+'|'+a.rel);
 R.h2px=Math.round(parseFloat(getComputedStyle(document.querySelector('.path h2')).fontSize));R.pPx=Math.round(parseFloat(getComputedStyle(document.querySelector('.path p')).fontSize));
 R.orangeGlow=[...document.querySelectorAll('.pull,.pull p')].map(e=>getComputedStyle(e).boxShadow+'/'+getComputedStyle(e).textShadow);
 return R}"""
sizes={'phone':(390,844),'laptop':(1440,900),'tv':(3840,2160)}; fail=0
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for name,(w,h) in sizes.items():
        ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1 if name=='tv' else 2 if name=='phone' else 1)
        pg=ctx.new_page(); errs=[]
        pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(base+'/money.html',wait_until='networkidle')
        pg.evaluate("()=>new Promise(r=>{let y=0;const s=()=>{y+=innerHeight;scrollTo(0,y);if(y<document.body.scrollHeight)setTimeout(s,60);else{scrollTo(0,0);setTimeout(r,800)}};s()})")
        R=pg.evaluate(JS); R['console']=errs
        ok=R['overflowX']<=0 and not R['headerWrap'] and not R['trailingPeriod'] and not R['emDash'] and not errs and R['cards']==10 and R['details']==10 and R['wiz']
        fail|=not ok
        print(name,w,'x',h,'PASS' if ok else 'FAIL',json.dumps({k:R[k] for k in R if k not in('extLinks',)}))
        pg.screenshot(path='%s/money-%s.png'%(SHOTS,name),full_page=True)
        if name=='phone':
            pg.evaluate("()=>{const d=document.querySelector('.path details');d.open=true;d.closest('.path').scrollIntoView()}")
            pg.wait_for_timeout(300); pg.screenshot(path='%s/money-open-phone.png'%SHOTS)
        ctx.close()
    b.close()
if srv: srv.terminate()
sys.exit(1 if fail else 0)

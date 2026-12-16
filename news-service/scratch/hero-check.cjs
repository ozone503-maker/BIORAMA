const { chromium } = require('/workspace/biorama/tools/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const root='/workspace/biorama/news-service/deploy',sample=fs.readFileSync('/workspace/biorama/news-service/src/sample-digest.json');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const live=process.argv[2];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/api/news'){r.writeHead(200,{'content-type':'application/json'});return r.end(sample)}
 const f=path.join(root,p);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(8766,async()=>{
 const b=await chromium.launch({channel:'chrome'});const errs=[];
 for(const [w,h,n] of [[1280,900,'desk'],[412,915,'mob']]){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:n==='mob'?3.5:1,isMobile:n==='mob',hasTouch:n==='mob'});p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(live||'http://localhost:8766/news.html',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
  const out=live?(n==='mob'?'/workspace/biorama/shots/news/hero-clean-mobile.png':'/workspace/biorama/shots/news/hero-clean-desktop.png'):`/workspace/biorama/news-service/scratch/hero-${n}.png`;
  await p.screenshot({path:out});
  console.log(n,JSON.stringify(await p.evaluate(()=>{
   // report visual lines for each hero text block
   const lines=el=>{const r=document.createRange();const tops=new Map();const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t;while(t=walk.nextNode()){for(let i=0;i<t.length;i++){r.setStart(t,i);r.setEnd(t,i+1);const rc=r.getClientRects()[0];if(!rc||!rc.width)continue;const k=Math.round(rc.top);tops.set(k,(tops.get(k)||'')+t.data[i])}}return [...tops.entries()].sort((a,b)=>a[0]-b[0]).map(e=>e[1].trim()).filter(Boolean)};
   const q=s=>document.querySelector(s);
   return {h1:lines(q('.adesk h1')),tag:lines(q('.atag')),quote:lines(q('.aquote')),link:lines(q('.adesk-t p.dim')),intro:lines(q('.aintro')),legend:lines(q('#elegend')),
    stamps:[...document.querySelectorAll('.stamp')].map(e=>e.textContent),overflow:document.documentElement.scrollWidth>innerWidth}})));}
 console.log('errors',errs);await b.close();srv.close();});

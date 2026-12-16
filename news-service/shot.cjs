const { chromium } = require('/workspace/biorama/tools/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const root='/workspace/biorama/news-service/deploy',sample=fs.readFileSync('/workspace/biorama/news-service/src/sample-digest.json');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/api/news'){r.writeHead(200,{'content-type':'application/json'});return r.end(sample)}
 const f=path.join(root,p);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(8765,async()=>{
 const b=await chromium.launch({channel:'chrome'});const errs=[];
 for(const [w,h,n] of [[1280,900,'desk'],[390,844,'mob']]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('http://localhost:8765/news.html',{waitUntil:'networkidle'});await p.waitForTimeout(800);
  await p.screenshot({path:`/workspace/biorama/news-service/shot-${n}.png`});await p.screenshot({path:`/workspace/biorama/news-service/shot-${n}-full.png`,fullPage:true});
  console.log(n,await p.evaluate(()=>({items:document.querySelectorAll('.nitem').length,chips:document.querySelectorAll('.nchips a').length,upd:document.getElementById('nupd').textContent,overflow:document.documentElement.scrollWidth>innerWidth})));}
 console.log('errors',errs);await b.close();srv.close();});

const { chromium } = require('/workspace/biorama/tools/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const root='/workspace/biorama/site',sample=fs.readFileSync(__dirname+'/saved-digest.json');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/api/news'){r.writeHead(200,{'content-type':'application/json'});return r.end(sample)}
 const f=path.join(root,p);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0,'127.0.0.1',async()=>{const PORT=srv.address().port;
 const b=await chromium.launch({executablePath:'/home/box/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'});const errs=[];
 for(const [w,h,n] of [[1280,900,'desk'],[390,844,'mob']]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errs.push(m.text())});
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,rt=>rt.abort());
  await p.goto('http://127.0.0.1:'+PORT+'/news.html',{waitUntil:'networkidle'});await p.waitForTimeout(600);
  await p.screenshot({path:__dirname+`/shot-${n}-full.png`,fullPage:true});
  console.log(n,JSON.stringify(await p.evaluate(()=>({sections:[...document.querySelectorAll('.nsec')].map(s=>[s.id,s.querySelector('h2').firstChild.textContent,s.querySelectorAll('.nitem').length]),chips:[...document.querySelectorAll('.nchips a')].map(a=>a.getAttribute('href')+' '+a.textContent),overflow:document.documentElement.scrollWidth>innerWidth}))));}
 console.log('errors',errs);await b.close();srv.close();});

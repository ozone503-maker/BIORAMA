// Bowl kit: reads the shared template files as-is and renders them. Does not modify the template.
var BOWL_FILES=['index.html','theme.css','feed.json','content/posts/welcome.md','board-pin.json','guestbook.html','.well-known/biorama.json','agent/persona.md','agent/standing-orders.md','agent/takes.md','agent/sources.md','README.md'];
var PLACEHOLDERS=['OWNER_NAME','OWNER_TAGLINE','OWNER_BIO','BOWL_DOMAIN','BOWL_PUBLIC_KEY','CREATED_DATE'];
var OPTIONAL_FILES=['content/profile.json','agent/taste.md','agent/boundaries.md','agent/chat-protocol.md','agent/neighborhood.md'];
function loadBowl(base){var opt=Promise.all(OPTIONAL_FILES.map(function(f){return fetch(base+f,{cache:'no-store'}).then(function(r){return r.ok?r.text().then(function(t){return [f,t]}):null}).catch(function(){return null})}));return Promise.all([opt,Promise.all(BOWL_FILES.map(function(f){return fetch(base+f,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(f+' '+r.status);return r.text()}).then(function(t){return [f,t]})}))]).then(function(r){var o={};r[1].forEach(function(x){o[x[0]]=x[1]});r[0].forEach(function(x){if(x)o[x[0]]=x[1]});return o})}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
// Substitute the six placeholders (same names, same casing). HTML files get escaped values; JSON files get JSON-escaped values.
function substitute(files,vals){var out={};Object.keys(files).forEach(function(f){var t=files[f];PLACEHOLDERS.forEach(function(k){var v=vals[k]==null?'':String(vals[k]);var r=/\.html$/.test(f)?esc(v):/\.json$/.test(f)?JSON.stringify(v).slice(1,-1):v;t=t.split('{{'+k+'}}').join(r)});out[f]=t});return out}
// Defense in depth: strip anything not shared:true before the bowl ever sees it.
// Tolerates both feed formats: content_html (current template) and content_text (Claude's proposed change).
// Markup from a bowl is never executed: content_html is reduced to its text, then re-wrapped as escaped paragraphs.
function textOf(html){var d=new DOMParser().parseFromString('<body>'+String(html),'text/html');return (d.body.textContent||'').trim()}
function paras(t){return String(t).split(/\n{2,}/).map(function(p){return '<p>'+esc(p).replace(/\n/g,'<br>')+'</p>'}).join('')}
function sharedOnly(feedText,textMode){var feed;try{feed=JSON.parse(feedText)}catch(e){return {feed:{items:[]},dropped:0,bad:true}}var items=Array.isArray(feed.items)?feed.items:[];
var keep=items.filter(function(i){return i&&i.shared===true}).map(function(i){var o={};Object.keys(i).forEach(function(k){o[k]=i[k]});
var txt=typeof i.content_text==='string'?i.content_text:(typeof i.content_html==='string'?textOf(i.content_html):'');
o.content_text=txt;if(textMode){delete o.content_html;o.title=typeof i.title==='string'?i.title:''}else{o.content_html=paras(txt);o.title=typeof i.title==='string'?esc(i.title):''}return o});
feed.items=keep;return {feed:feed,dropped:items.length-keep.length}}
// Build an iframe srcdoc for a template page: inline theme.css and serve every bowl file from memory.
// Works for the current template and Claude's proposed one (content/profile.json optional, rama.js not loaded here).
function bowlDoc(files,page){var html=files[page||'index.html'];var M={};Object.keys(files).forEach(function(k){if(typeof files[k]==='string')M[k]=files[k]});
if(M['feed.json'])M['feed.json']=JSON.stringify(sharedOnly(M['feed.json'],/content_text/.test(html||'')).feed);
var shim='<style>'+(files['theme.css']||'').replace(/<\/style/gi,'')+'</style><script>('+bowlShim.toString()+')('+JSON.stringify(M).replace(/</g,'\\u003c')+');<\/script>';
html=html.replace(/<link rel="stylesheet" href="theme.css">/,'').replace(/<script src="rama.js"[^>]*><\/script>/,'');html=/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,function(m){return m+shim}):shim+html;return html}
function bowlShim(M){window.fetch=function(u){u=String(u).replace(/^\.?\//,'').split('?')[0];if(M[u]!=null)return Promise.resolve(new Response(M[u],{headers:{'Content-Type':/\.json$/.test(u)?'application/json':'text/plain'}}));return Promise.resolve(new Response('',{status:404}))};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(!/^(https?:|mailto:)/.test(h)){e.preventDefault();parent.postMessage({bowlNav:h},'*')}else{a.target='_blank';a.rel='noopener'}})}
function zipBowl(files,name){var z=new JSZip();Object.keys(files).forEach(function(f){z.file(f,files[f])});return z.generateAsync({type:'blob'}).then(function(b){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(name||'bowl')+'.zip';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000)})}
function mountBowl(iframe,files){function show(p){iframe.srcdoc=bowlDoc(files,p)}if(iframe._bm)window.removeEventListener('message',iframe._bm);iframe._bm=function(e){if(e.source!==iframe.contentWindow)return;if(e.data&&e.data.bowlNav){var h=e.data.bowlNav;if(h==='index.html'||h==='guestbook.html')show(h)}};window.addEventListener('message',iframe._bm);show('index.html')}

/* Biorama shared top nav — one bar on every page
   Wide screens: fishbowl brand mark + inline links
   ≤860px: links collapse into the fishbowl button (aria-label Open menu / Close menu) */
(function(){
if(document.querySelector('header.bnav'))return;
var me=document.currentScript||document.querySelector('script[src*="nav.js"]');
var base=me&&me.src?new URL('.',me.src).href:new URL('.',location.href).href;
var here0=location.href.split('#')[0].split('?')[0];
var p=here0.indexOf(base)===0?(here0.slice(base.length).replace(/\.html$/,'').replace(/\/$/,'')||'index'):'';if(p==='index'||p==='index.html')p='index';
/* pages in subfolders (bowls/<slug>/) reach site pages through base; p stays '' so nothing is marked current there */
var L=[['claim','Claim'],['setup','Set up yourself'],['bowl','Bowl'],['directory','Directory'],['board','Apartment'],['money','Money'],['news','News'],['rama','Rama']];
var bowl=function(cls){var g=cls+'G',w=cls+'W';return '<svg class="'+cls+'" viewBox="0 0 40 40" aria-hidden="true" focusable="false">'+
'<defs><linearGradient id="'+g+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff5ea"/><stop offset="1" stop-color="#00a0aa"/></linearGradient>'+
'<radialGradient id="'+w+'" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#00a0aa" stop-opacity=".55"/><stop offset="1" stop-color="#004d55" stop-opacity=".85"/></radialGradient></defs>'+
'<path d="M13 7.5h14M14.5 8.5C8 11 4.5 16.5 4.5 22.5 4.5 30.8 11.4 36.5 20 36.5S35.5 30.8 35.5 22.5C35.5 16.5 32 11 25.5 8.5" fill="none" stroke="url(#'+g+')" stroke-width="2.4" stroke-linecap="round"/>'+
'<path d="M6.6 19.5c3.4-1.6 6.8-1.6 10 0s6.8 1.6 10 0 5.6-1.4 6.9-.9C34 20 34 21.3 34 22.5 34 29.8 28 35 20 35S6 29.8 6 22.5c0-1.1.2-2 .6-3z" fill="url(#'+w+')"/>'+
'<g class="bn-fish"><path d="M14.5 26.5c1.8-2.4 4.4-3.4 7-2.6 1.4.4 2.4 1.4 3 2.6-.6 1.2-1.6 2.2-3 2.6-2.6.8-5.2-.2-7-2.6z" fill="#fcae4c"/><path d="M24.4 26.5l3.6-2.4v4.8z" fill="#fcae4c"/><circle cx="17.6" cy="26" r=".9" fill="#111"/></g>'+
'<circle cx="15" cy="16" r="1.3" fill="none" stroke="#bff7f2" stroke-width=".8" opacity=".8"/><circle cx="12.6" cy="12.6" r=".8" fill="none" stroke="#bff7f2" stroke-width=".7" opacity=".6"/>'+
'<path d="M9.5 24c.3 3.4 2.2 6.2 5 7.8" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/></svg>'};
var css='header.snav.bnav{position:sticky!important;top:0;z-index:500!important;display:flex;align-items:center;justify-content:space-between;gap:12px;overflow:visible;min-height:56px;padding:6px 14px;background:rgba(11,11,11,.94);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:2px solid #008080;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;box-sizing:border-box;width:100%}'+
'.bnav a{text-decoration:none}'+
'.bnav .bn-brand{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;color:#f5efe4;font:900 1.05rem/1 "Archivo Black",Impact,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:6px 4px;border-radius:8px;flex:0 0 auto}'+
'.bnav .bn-brand span{background:linear-gradient(90deg,#4FE3AE,#3CA9E5);-webkit-background-clip:text;background-clip:text;color:transparent}'+
'.bnav .bn-mark{width:30px;height:30px;filter:drop-shadow(0 0 6px rgba(0,200,200,.55))}'+
'.bnav .bn-links{display:flex;align-items:center;gap:2px;flex-wrap:nowrap}'+
'.bnav .bn-links a{white-space:nowrap;color:#f5efe4;padding:7px 10px;border-radius:8px;font-size:.92rem;line-height:1.2}'+
'.bnav .bn-links a:hover{background:rgba(0,128,128,.25)}'+
'.bnav .bn-links a.cur{background:#008080}'+
'.bnav .bn-links a.bn-out{color:#a8a29a}'+
'.bnav .bn-toggle{display:none;align-items:center;justify-content:center;width:46px;height:46px;padding:0;margin:0;border:1px solid rgba(127,245,234,.35);border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(127,245,234,.16),rgba(0,0,0,.2) 70%);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:box-shadow .25s,border-color .25s,background .25s}'+
'.bnav .bn-toggle svg{width:32px;height:32px;filter:drop-shadow(0 0 5px rgba(0,200,200,.6));transition:transform .35s}'+
'.bnav .bn-toggle:hover,.bnav .bn-toggle:focus-visible{border-color:#7ff5ea;box-shadow:0 0 14px rgba(0,200,200,.45);outline:none}'+
'.bnav .bn-toggle[aria-expanded="true"]{border-color:#fcae4c;box-shadow:0 0 16px rgba(252,174,76,.45);background:radial-gradient(circle at 35% 30%,rgba(252,174,76,.2),rgba(0,0,0,.25) 70%)}'+
'.bnav .bn-toggle[aria-expanded="true"] svg{transform:rotate(-12deg) scale(1.06)}'+
'.bnav .bn-toggle[aria-expanded="true"] .bn-fish{transform:translateX(-3px);transition:transform .35s}'+
'@media(max-width:860px){'+
'.bnav .bn-mark{display:none}'+
'.bnav .bn-toggle{display:inline-flex}'+
'.bnav .bn-links{display:none;position:absolute;left:0;right:0;top:100%;flex-direction:column;align-items:stretch;gap:2px;padding:8px 12px 14px;background:#0b0b0b;border-bottom:2px solid #008080;box-shadow:0 18px 40px rgba(0,0,0,.6)}'+
'.bnav.is-open .bn-links{display:flex}'+
'.bnav .bn-links a{font-size:1rem;padding:13px 12px;border-bottom:1px solid rgba(255,255,255,.08)}'+
'.bnav .bn-links a:last-child{border-bottom:0}}'+
'@media(min-width:2400px){header.snav.bnav{zoom:1.6}}'+
'@media(min-width:3400px){header.snav.bnav{zoom:2}}'+
'@media (prefers-reduced-motion:reduce){.bnav .bn-toggle svg,.bnav .bn-fish{transition:none}}';
var st=document.createElement('style');st.id='bnav-css';st.textContent=css;document.head.appendChild(st);
var h=document.createElement('header');h.className='snav bnav';
var here=p==='index'?' aria-current="page"':'';
h.innerHTML='<a class="bn-brand" href="'+base+'"'+here+'>'+bowl('bn-mark')+'<span>Biorama</span></a>'+
'<button class="bn-toggle" type="button" aria-expanded="false" aria-controls="bn-links" aria-label="Open menu">'+bowl('bn-icon')+'</button>'+
'<nav class="bn-links" id="bn-links" aria-label="Biorama">'+L.map(function(l){return '<a href="'+base+l[0]+'"'+(p===l[0]?' class="cur" aria-current="page"':'')+'>'+l[1]+'</a>'}).join('')+
'<a class="bn-out" href="https://brobots.space/index.html">Brobots ↗</a></nav>';
document.body.insertBefore(h,document.body.firstChild);
var btn=h.querySelector('.bn-toggle'),mq=matchMedia('(max-width:860px)');
function set(o){h.classList.toggle('is-open',o);btn.setAttribute('aria-expanded',o?'true':'false');btn.setAttribute('aria-label',o?'Close menu':'Open menu')}
btn.addEventListener('click',function(e){e.stopPropagation();set(!h.classList.contains('is-open'))});
h.querySelectorAll('.bn-links a').forEach(function(a){a.addEventListener('click',function(){if(mq.matches)set(false)})});
document.addEventListener('click',function(e){if(h.classList.contains('is-open')&&!h.contains(e.target))set(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&h.classList.contains('is-open')){set(false);btn.focus()}});
(mq.addEventListener?mq.addEventListener('change',function(){if(!mq.matches)set(false)}):mq.addListener(function(){if(!mq.matches)set(false)}));
})();

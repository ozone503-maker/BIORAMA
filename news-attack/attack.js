/* Shark attack for the Antinews desk. window.AAattack(li, item) adds an Attack button to a story card.
   POST api/news-attack {url} returns a cached or fresh analysis, or a state: full, resting, slow, gone, error.
   No analytics, no trackers, no retries. */
(function(){
var TZ='Pacific/Honolulu';
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)');
var reduced=function(){return !!(RM&&RM.matches)};
var wait=function(ms){return new Promise(function(r){setTimeout(r,reduced()?0:ms)})};
var el=function(tag,attrs,text){var e=document.createElement(tag);for(var k in attrs||{})e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;return e};
var safe=function(u){return /^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(u)?u:null};
var NS='http://www.w3.org/2000/svg';
var FIN='M2 21C6 20 9.5 17 11.5 12.5 13.6 7.8 15.2 4 21.5 2.5 18.8 6.5 18.6 11 19.6 15.5 20.2 18 21 20 22 21Z';
var svg=function(d,vb){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox',vb||'0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');var p=document.createElementNS(NS,'path');p.setAttribute('d',d);s.appendChild(p);return s};
var fmtDay=function(iso){try{return new Intl.DateTimeFormat('en-US',{timeZone:TZ,month:'short',day:'numeric'}).format(new Date(iso))}catch(e){return ''}};
var fmtFull=function(iso){try{return new Intl.DateTimeFormat('en-US',{timeZone:TZ,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso))+' HST'}catch(e){return ''}};
var BITE=['Clean water','Clean water','Nibble','Nibble','Bite','Bite','Chomp','Chomp','Shred','Shred','Feeding frenzy'];
var ST={verified:'Verified',unverified:'Unverified',disputed:'Disputed',contradicted:'Contradicted'};
var PSY={none:[0,'No signals seen'],low:[1,'Low'],medium:[2,'Medium'],high:[3,'High'],unclear:[0,'Can\u2019t tell from the search']};
// lines broken at phrase boundaries: each array item is one line, nowrap chunks inside
var lines=function(node,ls){ls.forEach(function(l){var s=el('span',{'class':'ln'});(Array.isArray(l)?l:[l]).forEach(function(c,i){if(i)s.appendChild(document.createTextNode(' '));s.appendChild(el('span',{'class':'nw'},c))});node.appendChild(s)});return node};
var STATES={
  full:{t:'The shark is full',m:[['Today\u2019s bites are all used up.'],['Back tomorrow,','hungry.']]},
  resting:{t:'The shark is resting',m:[['The desk is out of fuel','right now.'],['Try again later.']]},
  slow:{t:'Easy, one bite at a time',m:[['Too many attacks too fast.'],['Try again in a minute.']]},
  gone:{t:'This story drifted off',m:[['It is no longer in today\u2019s feed.'],['Refresh the page','for the latest.']]},
  error:{t:'The bite slipped',m:[['Something went wrong','on the way down.'],['Try again later.']]}
};

function block(parent,title){parent.appendChild(el('h5',null,title))}
function para(parent,text){if(text)parent.appendChild(el('p',null,text))}

function renderAttack(d,inner){
  var a=d.attack,score=Math.max(0,Math.min(10,a.bite.score|0));
  inner.textContent='';
  if(d.mock)inner.appendChild(el('span',{'class':'amock'},'Mocked sample for the preview. Not a real analysis'));
  var h=el('h4');h.appendChild(svg(FIN));h.appendChild(document.createTextNode('Shark attack'));
  var b=el('span',{'class':'abite','aria-label':'Bite score '+score+' out of 10, '+BITE[score]},score+'/10');b.appendChild(el('small',null,BITE[score]));h.appendChild(b);
  inner.appendChild(h);
  if(a.hook)inner.appendChild(el('p',{'class':'ahook'},a.hook));
  var g=el('div',{'class':'agrid'}),c1=el('div'),c2=el('div');g.appendChild(c1);g.appendChild(c2);
  block(c1,'Spin and framing');para(c1,a.spin);
  if(a.loaded&&a.loaded.length){block(c1,'Loaded words');var ul=el('ul',{'class':'awords'});a.loaded.forEach(function(l){var li=el('li');li.appendChild(el('b',null,'\u201c'+l.w+'\u201d'));li.appendChild(document.createTextNode(' '+l.why));ul.appendChild(li)});c1.appendChild(ul)}
  block(c1,'Who benefits');para(c1,a.benefits);
  block(c1,'Missing context');para(c1,a.missing);
  block(c2,'Claimed vs verified');var cl=el('ul');
  (a.claims||[]).forEach(function(c){var li=el('li',{'class':'aclaim st-'+c.st});li.appendChild(el('b',null,c.c));var p=el('p');p.appendChild(el('span',{'class':'ast'},ST[c.st]||'Unverified'));p.appendChild(document.createTextNode(c.why));
    (c.u||[]).map(safe).filter(Boolean).forEach(function(u,i){p.appendChild(document.createTextNode(' '));p.appendChild(el('a',{href:u,target:'_blank',rel:'noopener nofollow'},'source '+(i+1)))});li.appendChild(p);cl.appendChild(li)});
  c2.appendChild(cl);
  block(c2,'Psy-op and astroturf signals');var ps=PSY[a.psyop.lvl]||PSY.unclear,pr=el('div',{'class':'apsy'}),m=el('span',{'class':'ameter','aria-hidden':'true'});
  for(var i=0;i<3;i++)m.appendChild(el('i',i<ps[0]?{'class':'on'}:null));pr.appendChild(m);pr.appendChild(document.createTextNode(ps[1]));c2.appendChild(pr);para(c2,a.psyop.why);
  inner.appendChild(g);
  block(inner,'Author track record');
  var au=a.author||{},ap=el('p');ap.appendChild(document.createTextNode('Recent posts from '));ap.appendChild(el('a',{href:'https://x.com/'+encodeURIComponent(au.handle||''),target:'_blank',rel:'noopener nofollow'},'@'+(au.handle||'')));inner.appendChild(ap);
  if(au.posts&&au.posts.length){var al=el('ul',{'class':'aauth'});au.posts.forEach(function(p){var u=safe(p.url);if(!u)return;var li=el('li'),t=el('a',{href:u,target:'_blank',rel:'noopener nofollow'});var tm=el('time',p.date?{datetime:p.date}:null,p.date?fmtDay(p.date):'post');t.appendChild(tm);li.appendChild(t);li.appendChild(el('span',null,p.note));al.appendChild(li)});inner.appendChild(al)}
  inner.appendChild(el('p',{'class':'apat'},au.pattern||''));
  if(a.unsure){block(inner,'What I couldn\u2019t verify');para(inner,a.unsure)}
  var v=el('div',{'class':'averdict'});block(v,'Bite score '+score+' out of 10 \u00b7 '+BITE[score]);
  var te=el('div',{'class':'ateeth','aria-hidden':'true'});for(var j=1;j<=10;j++)te.appendChild(el('i',j<=score?{'class':'on'}:null));v.appendChild(te);para(v,a.bite.why);inner.appendChild(v);
  var f=el('p',{'class':'atk-f'});lines(f,[['Attacked '+(d.attacked?fmtFull(d.attacked):'just now')+'','from this story and one live X search.'],['AI can get things wrong,','so open the sources before you share.']]);inner.appendChild(f);
}
function renderState(state,inner){
  var s=STATES[state]||STATES.error;inner.textContent='';var w=el('div',{'class':'astate'});w.appendChild(svg(FIN));var t=el('div');t.appendChild(el('b',null,s.t));lines(t,s.m);w.appendChild(t);inner.appendChild(w);
}

window.AAattack=function(li,it){
  var url=(it.urls||[]).map(safe).filter(Boolean)[0];if(!url)return;
  var id='atk-'+Math.random().toString(36).slice(2,9);
  li.appendChild(el('span',{'class':'awake','aria-hidden':'true'}));
  var fin=el('span',{'class':'afin','aria-hidden':'true'});fin.appendChild(svg(FIN));li.appendChild(fin);
  li.appendChild(el('span',{'class':'ajaw t','aria-hidden':'true'}));li.appendChild(el('span',{'class':'ajaw b','aria-hidden':'true'}));
  var mk=el('span',{'class':'amark','aria-hidden':'true'});mk.appendChild(el('i'));mk.appendChild(el('i'));mk.appendChild(el('i'));li.appendChild(mk);
  var row=el('div',{'class':'nact'}),btn=el('button',{type:'button','class':'abtn','aria-controls':id,'aria-expanded':'false'});
  btn.appendChild(svg(FIN));var lab=el('span',null,'Attack');btn.appendChild(lab);btn.setAttribute('aria-label','Shark attack: analyze the story '+it.headline);
  row.appendChild(btn);li.appendChild(row);
  var panel=el('div',{'class':'atk',id:id,role:'region','aria-label':'Shark attack on: '+it.headline,'aria-live':'polite'}),wrap=el('div'),inner=el('div',{'class':'atk-in'});
  wrap.appendChild(inner);panel.appendChild(wrap);li.appendChild(panel);
  var done=false,busy=false;
  var cls=function(c,on){li.classList[on?'add':'remove'](c)};
  btn.addEventListener('click',function(){
    if(busy)return;
    if(done){var open=!panel.classList.contains('open');panel.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open));lab.textContent=open?'Hide attack':'Show attack';return}
    busy=true;btn.setAttribute('aria-busy','true');lab.textContent='Attacking\u2026';
    li.style.setProperty('--aw',li.offsetWidth+'px');
    var req=fetch('api/news-attack',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({url:url,headline:it.headline,summary:it.summary,mockState:window.AA_MOCK_STATE})})
      .then(function(r){return r.json().catch(function(){return {state:'error'}})}).catch(function(){return {state:'error'}});
    cls('a-fin',true);
    wait(780).then(function(){
      var settled=false;req.then(function(){settled=true});
      return wait(0).then(function(){
        if(!settled){cls('a-fin',false);cls('a-circle',true);inner.textContent='';var l=el('div',{'class':'aload'});l.appendChild(el('i'));l.appendChild(el('i'));l.appendChild(el('i'));l.appendChild(el('span',null,'Antinews is circling the story\u2026'));inner.appendChild(l);panel.classList.add('open')}
        return req;
      });
    }).then(function(d){
      cls('a-fin',false);cls('a-circle',false);
      if(d&&d.state==='ok'&&d.attack){
        cls('a-chomp',true);
        return wait(300).then(function(){cls('bitten',true);return wait(160)}).then(function(){
          cls('a-chomp',false);cls('attacked',true);renderAttack(d,inner);panel.classList.add('open');done=true;btn.setAttribute('aria-expanded','true');lab.textContent='Hide attack';
          if(!reduced()&&panel.getBoundingClientRect().top>innerHeight*.75)setTimeout(function(){panel.scrollIntoView({behavior:'smooth',block:'nearest'})},420);
        });
      }
      cls('a-sink',true);setTimeout(function(){cls('a-sink',false)},520);
      cls('attacked',true);renderState(d&&d.state,inner);panel.classList.add('open');btn.setAttribute('aria-expanded','true');lab.textContent='Attack';
    }).then(function(){busy=false;btn.removeAttribute('aria-busy')});
  });
};
})();

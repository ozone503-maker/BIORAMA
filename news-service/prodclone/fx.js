// Presentation layer only: living water, reactive fish, tilt parallax, haptics, ambient sound (off by default).
(function(){var b=document.body,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var w=document.createElement('div');w.className='fx-water';b.insertBefore(w,b.firstChild);
var c=document.createElement('canvas');c.id='fx-bubbles';b.insertBefore(c,b.firstChild);
// haptics on taps
document.addEventListener('click',function(e){if(e.target.closest('a,button,summary,label')&&navigator.vibrate)try{navigator.vibrate(12)}catch(_){}} ,true);
// ambient sound toggle (synth water, off by default)
var sb=document.createElement('button');sb.className='fx-sound';sb.type='button';sb.setAttribute('aria-pressed','false');sb.textContent='🔇 Ambient';b.appendChild(sb);
var AC=null,G=null;sb.onclick=function(){if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();var n=AC.createBuffer(1,AC.sampleRate*4,AC.sampleRate),d=n.getChannelData(0),l=0;for(var i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}
var s=AC.createBufferSource();s.buffer=n;s.loop=true;var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=420;var lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.12;lg.gain.value=160;lfo.connect(lg).connect(f.frequency);G=AC.createGain();G.gain.value=0;s.connect(f).connect(G).connect(AC.destination);s.start();lfo.start()}
var on=sb.getAttribute('aria-pressed')!=='true';sb.setAttribute('aria-pressed',on);sb.textContent=on?'🔊 Ambient':'🔇 Ambient';AC.resume();G.gain.setTargetAtTime(on?.18:0,AC.currentTime,.4)};
// reveal on scroll
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.08});
document.querySelectorAll('.sec .wrap>*, .card, .bio-pitch li, .pinc').forEach(function(el){el.classList.add('reveal');io.observe(el)});
if(RM)return;
// tilt + pointer parallax
var tx=0,ty=0;function par(x,y){tx=x;ty=y;w.style.transform='translate3d('+(x*18)+'px,'+(y*18)+'px,0)';document.documentElement.style.setProperty('--tx',x);document.documentElement.style.setProperty('--ty',y)}
addEventListener('deviceorientation',function(e){if(e.gamma==null)return;par(Math.max(-1,Math.min(1,e.gamma/30)),Math.max(-1,Math.min(1,(e.beta-45)/30)))});
addEventListener('pointermove',function(e){if(e.pointerType==='mouse')par(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)});
// living water: bubbles + schooling fish that flee touch and drift with scroll
var x=c.getContext('2d'),W,H,dpr=Math.min(2,devicePixelRatio||1),P=[],F=[],T={x:-999,y:-999,t:0},lastY=scrollY,sv=0;
function rs(){W=innerWidth;H=innerHeight;c.width=W*dpr;c.height=H*dpr;c.style.width=W+'px';c.style.height=H+'px';x.setTransform(dpr,0,0,dpr,0,0)}rs();addEventListener('resize',rs);
for(var i=0;i<34;i++)P.push({x:Math.random()*W,y:Math.random()*H,r:1+Math.random()*3.5,s:.25+Math.random()*.8,p:Math.random()*6});
for(i=0;i<7;i++)F.push({x:Math.random()*W,y:H*(.2+Math.random()*.7),vx:(Math.random()<.5?-1:1)*(.4+Math.random()*.5),vy:0,s:.6+Math.random()*.7,ph:Math.random()*6,h:i%3?32:174});
function touch(e){var p=e.touches?e.touches[0]:e;T={x:p.clientX,y:p.clientY,t:60};for(var k=0;k<6;k++)P.push({x:T.x+(Math.random()-.5)*20,y:T.y,r:1+Math.random()*3,s:1+Math.random()*1.5,p:Math.random()*6,tmp:1})}
addEventListener('pointerdown',touch,{passive:true});addEventListener('scroll',function(){sv+=(scrollY-lastY)*.05;lastY=scrollY},{passive:true});
function fish(f){var dir=f.vx<0?-1:1;x.save();x.translate(f.x,f.y);x.scale(dir*f.s,f.s);var wag=Math.sin(f.ph)*.35;
var g=x.createLinearGradient(-26,0,22,0);g.addColorStop(0,'hsla('+f.h+',95%,55%,.15)');g.addColorStop(1,'hsla('+f.h+',95%,62%,.75)');x.fillStyle=g;
x.beginPath();x.ellipse(0,0,22,10,0,0,7);x.fill();x.beginPath();x.moveTo(-18,0);x.lineTo(-34,-10+wag*14);x.lineTo(-34,10+wag*14);x.closePath();x.fill();
x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.arc(12,-2,1.8,0,7);x.fill();x.restore()}
(function t(){x.clearRect(0,0,W,H);sv*=.92;
P=P.filter(function(q){q.y-=q.s+Math.max(0,sv*.3);q.p+=.02;var px=q.x+Math.sin(q.p)*8+tx*q.r*3;if(q.y<-10){if(q.tmp)return false;q.y=H+10;q.x=Math.random()*W}
x.beginPath();x.arc(px,q.y,q.r,0,7);x.strokeStyle='rgba(160,230,230,.35)';x.lineWidth=1;x.stroke();x.beginPath();x.arc(px-q.r*.35,q.y-q.r*.35,q.r*.3,0,7);x.fillStyle='rgba(255,255,255,.35)';x.fill();return true});
F.forEach(function(f){var dx=f.x-T.x,dy=f.y-T.y,d=Math.hypot(dx,dy);if(T.t>0&&d<160){f.vx+=dx/d*.6;f.vy+=dy/d*.6}
f.vy+=(Math.sin(f.ph*.3)*.02)-sv*.01;f.vx*=.985;f.vy*=.94;var sp=Math.abs(f.vx);if(sp<.35)f.vx=(f.vx<0?-1:1)*.35;
f.x+=f.vx;f.y+=f.vy;f.ph+=.12+sp*.08;if(f.x>W+50)f.x=-50;if(f.x<-50)f.x=W+50;f.y=Math.max(60,Math.min(H-30,f.y));fish(f)});
if(T.t>0)T.t--;requestAnimationFrame(t)})();})();

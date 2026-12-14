/* NYTEGAZE earn FX: Moonshards fly into the HUD's own Moonshard sticker, Stardust
   crystals shatter into golden dust that streams into the Stardust sticker, the
   original icon pops/glows/sparkles on each arrival, with sound and slow count-ups.
   Self-contained: watches the HUD numbers, never edits quest.js / shards.js.
   API: NQFX.gain(cur,amount,fromEl|{x,y})  cur = "shards" | "stardust"
        NQFX.test()  plays both for QA (visual only, balances untouched). */
(()=>{
"use strict";
const RM=matchMedia("(prefers-reduced-motion: reduce)");
const now=()=>performance.now();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const fmt=n=>Math.round(n).toLocaleString();
const parse=s=>{ const d=String(s||"").replace(/[^\d-]/g,""); return d?Number(d):null; };
const LOAD_T=Date.now();
const MAXP=90; // global particle cap

/* ---------- styles ---------- */
const css=`
#nqfxLayer{position:fixed;inset:0;pointer-events:none;z-index:125;contain:strict}
#nqfxLayer canvas{position:absolute;inset:0;width:100%;height:100%}
.nqfx-num{display:inline-block;transform-origin:50% 60%;transition:transform .28s cubic-bezier(.3,1.6,.5,1),color .3s,text-shadow .3s;font-variant-numeric:tabular-nums}
.nqfx-num.on{transform:scale(1.24);color:#fff4c8!important;text-shadow:0 0 10px rgba(255,214,110,.95),0 0 2px #fff}
.nqfx-num.tk{animation:nqfxTick .16s ease-out}
.nqfx-num.settle{animation:nqfxSettle .55s cubic-bezier(.3,1.6,.5,1)}
@keyframes nqfxTick{0%{transform:scale(1.36)}100%{transform:scale(1.24)}}
@keyframes nqfxSettle{0%{transform:scale(1.24)}35%{transform:scale(.9)}65%{transform:scale(1.07)}100%{transform:scale(1)}}
.nqfx-plus{position:absolute;left:0;top:0;font-family:'Metal Mania',cursive;font-size:21px;line-height:1;white-space:nowrap;will-change:transform,opacity;
 -webkit-text-stroke:.6px rgba(20,8,50,.9);paint-order:stroke fill}
.nqfx-plus.sd{color:#ffe28a;text-shadow:0 0 8px rgba(255,190,80,.95),0 1px 0 #6a3d00}
.nqfx-plus.ms{color:#e8d4ff;text-shadow:0 0 8px rgba(185,140,255,.95),0 1px 0 #2a1070}
@media (prefers-reduced-motion: reduce){.nqfx-num.tk,.nqfx-num.settle{animation:none!important}.nqfx-num.on{transform:none}}
`;
function addCSS(){ if(document.getElementById("nqfxCss")) return; const s=document.createElement("style"); s.id="nqfxCss"; s.textContent=css; document.head.appendChild(s); }

/* ---------- sound: fx-earn is the one place that plays the gain sound while it runs ---------- */
const BS=()=>window.__nqBookSfx;
function sndOn(){ const B=BS(); return !!(B&&B.ok()); }
function snd(name,vol){ try{ const B=BS(); if(!B||!B.ok()) return;
    const c=typeof ac==="function"?ac():null, out=(typeof master!=="undefined"&&master)||(c&&c.destination);
    if(vol==null||vol>=.9||!c||!out||!B.buf[name]){ B.play(name); return; }
    const s=c.createBufferSource(), g=c.createGain(); g.gain.value=vol; s.buffer=B.buf[name]; s.connect(g); g.connect(out); s.start(); }catch(_){} }
let lastTick=0;
function tick(k){ const t=now(); if(t-lastTick<85||!sndOn()||typeof ac!=="function") return; lastTick=t;
  try{ const c=ac(), out=(typeof master!=="undefined"&&master)||c.destination, o=c.createOscillator(), g=c.createGain(), a=c.currentTime;
    o.type="triangle"; o.frequency.value=(k==="sd"?2600:2100)+rnd(0,260);
    g.gain.setValueAtTime(.0001,a); g.gain.exponentialRampToValueAtTime(.03,a+.004); g.gain.exponentialRampToValueAtTime(.0001,a+.045);
    o.connect(g); g.connect(out); o.start(a); o.stop(a+.06); }catch(_){} }
/* shards.js marks a quiet credit (badge back-pay on load) so it gets no sound */
const quietNow=()=>window.__nqQuietGain&&Date.now()-window.__nqQuietGain<800;

/* ---------- currencies ---------- */
const C={
  stardust:{k:"sd", keys:["stardust","sd"], ids:["#qbBal"], label:"Stardust", rgb:"255,214,110",
    truth:()=>{ try{ const s=window.QUEST&&QUEST.state&&QUEST.state(); return s&&s.balance!=null?Number(s.balance)||0:null; }catch(_){ return null; } }},
  shards:{k:"ms", keys:["shards","ms","moonshards"], ids:["#qbShards"], label:"Moonshards", rgb:"190,140,255",
    truth:()=>{ try{ return window.SHARDS&&SHARDS.balance?Number(SHARDS.balance())||0:null; }catch(_){ return null; } }}
};
for(const k in C) Object.assign(C[k],{name:k, el:null, chip:null, icon:null, lastPop:0, popA:null, silent:false, sndFirst:0, sndLast:0, mo:null, real:null, virt:0, shown:null, lastW:null,
  cnt:null, hint:null, lastGainT:0, pendingT:0, pendingFrom:null, pendingAmt:0, settleT:0});

function findChip(c){
  for(const key of c.keys){ const ch=document.querySelector(`[data-cur="${key}"]`); if(ch) return ch; }
  for(const id of c.ids){ const n=document.querySelector(id); if(n) return n.closest(".cur,.st")||n.parentElement; }
  const bar=document.querySelector("#qhudbar"); if(bar){ for(const s of bar.querySelectorAll(".st,.cur")) if((s.textContent||"").includes(c.label)) return s; }
  return null; }
function findNum(c,chip){
  const n=chip&&chip.querySelector("[data-cur-num]"); if(n) return n;
  for(const id of c.ids){ const e=document.querySelector(id); if(e&&(!chip||chip.contains(e))) return e; }
  return chip?(chip.querySelector(".cv span,b,span")):null; }

function write(c,v){ if(!c.el) return; const s=fmt(v); if(c.el.textContent===s){ c.lastW=s; return; } c.lastW=s; c.el.textContent=s; }

function hook(c){
  const chip=findChip(c), el=findNum(c,chip);
  if(!el) return;
  if(el===c.el&&el.isConnected){ if(chip){ c.chip=chip; findIcon(c,chip); } return; }
  if(c.mo) c.mo.disconnect();
  c.el=el; c.chip=chip; el.classList.add("nqfx-num");
  const v=val(c,el.textContent);
  if(c.real==null){ c.real=v; c.shown=v; c.lastW=el.textContent; }
  else { write(c,c.shown); onExternal(c); }
  c.mo=new MutationObserver(()=>onMut(c)); c.mo.observe(el,{childList:true,characterData:true,subtree:true});
  if(chip) findIcon(c,chip);
}
function val(c,txt){ const t=c.truth(); if(t!=null) return t; return parse(txt); }

/* the chip's own sticker icon, exactly as quest.js rendered it: we only animate it, never swap it */
function findIcon(c,chip){
  chip.querySelectorAll(".nqfx-pouch").forEach(n=>n.remove()); // leftovers from the old pouch build
  const ic=chip.querySelector("img.si")||chip.querySelector("img");
  if(ic&&ic.style.display==="none") ic.style.display="";
  c.icon=ic||null; }

/* external write to the number element: work out whether it's a gain, loss, or no-op */
function onMut(c){ if(!c.el) return; const txt=c.el.textContent; if(txt===c.lastW) return; onExternal(c,txt); }
function onExternal(c,txt){
  const v=val(c,txt==null?c.el.textContent:txt);
  if(v==null||c.real==null){ if(v!=null){ c.real=v; c.shown=v; } return; }
  if(v>c.real){ const d=v-c.real; c.real=v;
    if(Date.now()-LOAD_T<2500){ c.shown=c.real+c.virt; write(c,c.shown); return; } // page-load sync: no show
    c.lastGainT=now(); c.silent=!!quietNow(); startGain(c,d,c.hint&&now()-c.hint.t<1800?c.hint.from:null); c.hint=null; }
  else if(v<c.real){ c.real=v; countTo(c,c.real+c.virt,Math.min(450,250+Math.abs(c.shown-v)*2),0,false); }
  write(c,c.shown); }

/* ---------- overlay ---------- */
let layer=null, cv=null, ctx=null, W=0, H=0, DPR=1, running=false, P=[], FX=[], labels=[];
function ensureLayer(){ if(layer&&layer.isConnected) return;
  layer=document.createElement("div"); layer.id="nqfxLayer"; layer.setAttribute("aria-hidden","true");
  cv=document.createElement("canvas"); layer.appendChild(cv); document.body.appendChild(layer); ctx=cv.getContext("2d"); size(); }
function size(){ if(!cv) return; DPR=Math.min(2,devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR); }
addEventListener("resize",size);

const shardImg=new Image(); shardImg.src="img/icons/m-shard.webp";
function glowSprite(col,r){ const c=document.createElement("canvas"); c.width=c.height=r*2; const g=c.getContext("2d");
  const gr=g.createRadialGradient(r,r,0,r,r,r); gr.addColorStop(0,col); gr.addColorStop(.35,col.replace(/[\d.]+\)$/,".35)")); gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr; g.fillRect(0,0,r*2,r*2); return c; }
const GV=glowSprite("rgba(190,140,255,1)",32), GC=glowSprite("rgba(120,220,255,1)",32), GG=glowSprite("rgba(255,214,110,1)",48), GW=glowSprite("rgba(255,250,230,1)",24);

/* where the earn happened */
let lastPtr=null;
addEventListener("pointerdown",e=>{ lastPtr={x:e.clientX,y:e.clientY,t:now()}; },{capture:true,passive:true});
function originOf(from){
  if(from&&from.getBoundingClientRect){ const r=from.getBoundingClientRect(); if(r.width||r.height) return {x:r.left+r.width/2,y:r.top+r.height/2}; }
  if(from&&typeof from.x==="number") return {x:from.x,y:from.y};
  if(lastPtr&&now()-lastPtr.t<2500) return {x:lastPtr.x,y:lastPtr.y};
  return {x:innerWidth/2,y:innerHeight-90}; }
function target(c){ const el=(c.icon&&c.icon.isConnected&&c.icon)||c.chip||c.el; if(!el||!el.isConnected) return null;
  const r=el.getBoundingClientRect(); if(!r.width||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth) return null;
  const x=r.left+r.width/2, y=r.top+r.height*.5;
  const hit=document.elementFromPoint(clamp(x,0,innerWidth-1),clamp(y,0,innerHeight-1));
  if(hit&&!(c.chip||el).contains(hit)&&!hit.closest("#qhudbar")) return null; // covered by a modal/scanner
  return {x,y}; }

/* ---------- gains ---------- */
function startGain(c,amt,from){
  if(RM.matches||document.hidden){ countTo(c,c.real+c.virt,500,0,true,true); plus(c,amt); gainSound(c,true); react(c,true); return; }
  const T=target(c);
  if(!T){ // HUD covered/off-screen: hold the old number and play when it shows up (max 30s); you still hear it now
    gainSound(c,true); c.pendingAmt+=amt; if(!c.pendingT){ c.pendingT=now(); c.pendingFrom=from; c.pendingHeard=true; waitVisible(c); } return; }
  play(c,amt,from,T,false); }
/* one clear "it landed" sound: coin for Moonshards, a softer coin chime under the sparkle for Stardust */
function gainSound(c,now_){ if(c.silent) return; if(c.k==="ms") snd("coin"); else { if(now_) snd("sparkle",.8); snd("coin",.55); } }
function waitVisible(c){ const tick=()=>{ if(!c.pendingT) return; const T=document.hidden?null:target(c);
    if(T){ const a=c.pendingAmt; c.pendingT=0; c.pendingAmt=0; play(c,a,c.pendingFrom||{x:innerWidth/2,y:innerHeight-90},T,true); return; }
    if(now()-c.pendingT>30000){ c.pendingT=0; c.pendingAmt=0; countTo(c,c.real+c.virt,400,0,false); return; }
    setTimeout(tick,250); }; setTimeout(tick,250); }

/* heard: the sound already played (the HUD was covered when it was earned) */
function play(c,amt,from,T,heard){ ensureLayer(); const O=originOf(from);
  const run={c,amt,quiet:c.silent||!!heard,n:0,total:0,first:0};
  const arr = c.k==="ms" ? spawnShards(c,amt,O,T,run) : spawnStardust(c,amt,O,T,run);
  const dur=clamp(600+700*Math.log10(Math.max(1,amt)),600,2500);
  countTo(c,c.real+c.virt,Math.max(dur,arr.last-arr.first+250),arr.first,true,run.quiet);
  setTimeout(()=>plus(c,amt),arr.first);
  loop(); }

/* count-up state machine (driven by the same rAF loop) */
function countTo(c,to,dur,delay,fancy,quiet){ const t=now()+(delay||0);
  c.cnt={from:c.shown==null?to:c.shown, to, t0:t, dur:Math.max(120,dur), fancy, quiet:!!quiet||!fancy, lastInt:Math.round(c.shown||0)};
  if(c.shown==null) c.shown=to; loop(); }
function stepCount(c,t){ const k=c.cnt; if(!k) return false; if(t<k.t0) return true;
  if(k.from===k.to&&!k.fancy){ c.cnt=null; return false; }
  const u=clamp((t-k.t0)/k.dur,0,1), e=k.fancy?1-Math.pow(1-u,2.1):u;
  if(k.fancy&&c.el&&!c.el.classList.contains("on")){ c.el.classList.remove("settle"); c.el.classList.add("on"); }
  c.shown=k.from+(k.to-k.from)*e; const iv=k.to>=k.from?Math.floor(c.shown+1e-9):Math.ceil(c.shown-1e-9);
  if(iv!==k.lastInt){ k.lastInt=iv; write(c,iv);
    if(k.fancy&&Math.abs(k.to-k.from)<=40&&c.el){ c.el.classList.remove("tk"); void c.el.offsetWidth; c.el.classList.add("tk"); }
    if(k.fancy&&!k.quiet&&u<1) tick(c.k); } // a very soft, throttled tick while it counts
  if(u>=1){ c.shown=k.to; write(c,k.to); c.cnt=null;
    if(k.fancy&&c.el){ c.el.classList.remove("on","tk"); void c.el.offsetWidth; c.el.classList.add("settle");
      const el=c.el; setTimeout(()=>el.classList.remove("settle"),600); }
    if(c.virt&&!c.virtTimer) c.virtTimer=setTimeout(()=>{ c.virtTimer=0; c.virt=0; countTo(c,c.real,450,0,false); },2600);
    return false; }
  return true; }

/* the original sticker icon reacts: a quick pop 1 -> 1.18 -> 1 with a glow in the currency's color */
function react(c,soft){ const ic=c.icon; if(!ic||!ic.isConnected||!ic.animate) return; const t=now(); if(t-c.lastPop<110) return; c.lastPop=t;
  if(RM.matches&&!soft) return;
  const base="drop-shadow(0 2px 4px rgba(0,0,0,.5))";
  try{ c.popA&&c.popA.cancel();
    c.popA=ic.animate(RM.matches
      ?[{filter:`${base} drop-shadow(0 0 0px rgba(${c.rgb},0)) brightness(1)`},{filter:`${base} drop-shadow(0 0 7px rgba(${c.rgb},.95)) brightness(1.3)`,offset:.3},{filter:`${base} drop-shadow(0 0 0px rgba(${c.rgb},0)) brightness(1)`}]
      :[{transform:"scale(1)",filter:`${base} drop-shadow(0 0 0px rgba(${c.rgb},0)) brightness(1)`},
        {transform:"scale(1.18)",filter:`${base} drop-shadow(0 0 7px rgba(${c.rgb},.95)) brightness(1.35)`,offset:.32},
        {transform:"scale(1)",filter:`${base} drop-shadow(0 0 0px rgba(${c.rgb},0)) brightness(1)`}],
      {duration:RM.matches?600:320,easing:"cubic-bezier(.3,1.3,.5,1)"}); }catch(_){} }

function plus(c,amt){ const el=c.chip||c.el; if(!el||!el.isConnected) return; ensureLayer();
  const r=el.getBoundingClientRect(); if(!r.width) return;
  const d=document.createElement("div"); d.className="nqfx-plus "+c.k; d.textContent="+"+fmt(amt); layer.appendChild(d);
  const bar=el.closest&&el.closest("#qhudbar"), br=bar?bar.getBoundingClientRect():r;
  const w=d.offsetWidth; const x=clamp(r.left+r.width/2-w/2,4,innerWidth-w-4), y=Math.max(r.bottom,br.bottom)+4;
  labels.push({d,x,y,t0:now(),dur:RM.matches?900:1700}); loop(); }

/* ---- Moonshards: small shard sprites arcing into the Moonshard sticker ---- */
function room(n){ return Math.max(0,Math.min(n,MAXP-P.length)); }
function spawnShards(c,amt,O,T,run){ const n=room(Math.min(12,Math.max(3,Math.round(1.5+Math.sqrt(amt)*1.8)))); const t=now();
  let first=1e9,last=0;
  for(let i=0;i<n;i++){ const st=t+i*85+rnd(0,30), dur=rnd(760,980), side=Math.random()<.5?-1:1;
    const P1={x:O.x+side*rnd(50,140),y:O.y-rnd(60,190)}, P2={x:T.x+side*rnd(20,90),y:T.y+rnd(90,180)};
    P.push({type:"shard",c,run,st,dur,O,P1,P2,T,rot:rnd(0,6.28),spin:rnd(4,9)*(Math.random()<.5?-1:1),sz:rnd(20,27),cyan:Math.random()<.35,trail:[],done:false});
    first=Math.min(first,st+dur-t); last=Math.max(last,st+dur-t); }
  // a small puff at the origin
  FX.push({type:"puff",x:O.x,y:O.y,t0:t,dur:420,col:"v"}); run.total=n;
  return {first:n?first:0,last:n?last:0}; }

/* ---- Stardust: a star crystal that shatters into golden dust ---- */
function spawnStardust(c,amt,O,T,run){ const t=now(), n=room(Math.min(40,Math.round(14+Math.sqrt(amt)*2.6)));
  const sx=clamp(O.x,40,innerWidth-40), sy=clamp(O.y-30,60,innerHeight-60);
  const shat=t+420; FX.push({type:"star",x:sx,y:sy,t0:t,shat,sz:clamp(26+Math.sqrt(amt)*1.2,28,44)});
  FX.push({type:"ring",x:sx,y:sy,t0:shat,dur:560});
  FX.push({type:"flash",x:sx,y:sy,t0:shat,dur:260});
  let first=1e9,last=0;
  for(let i=0;i<n;i++){ const a=rnd(0,6.283), sp=rnd(180,520), frag=i%3!==2;
    const home=shat+rnd(330,460)+i*(520/Math.max(1,n)), hd=rnd(620,820);
    P.push({type:"dust",c,run,frag,x:sx,y:sy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-60,st:shat,home,hd,T,rot:rnd(0,6.28),spin:rnd(-10,10),
      sz:frag?rnd(3.5,7.5):rnd(1.2,2.4),col:["#fff6cf","#ffe28a","#ffc94a","#ffffff","#ffd86b"][i%5],tw:rnd(0,6.28),dir:Math.random()<.5?-1:1,hx:0,hy:0,trail:[],done:false});
    first=Math.min(first,home+hd-t); last=Math.max(last,home+hd-t); }
  run.total=n; if(n&&!run.quiet) setTimeout(()=>snd("sparkle"),shat-t); // the crystal shatters
  return {first:n?first:0,last:n?last:0}; }

const bez=(a,b,c2,d,u)=>{ const m=1-u; return m*m*m*a+3*m*m*u*b+3*m*u*u*c2+u*u*u*d; };
function liveT(p){ const T=target(p.c); if(T){ p.T=T; } return p.T; } // follow the icon if the bar moves
let tframe=0;

function loop(){ if(running) return; running=true; requestAnimationFrame(frame); }
function frame(){ const t=now(); let busy=false;
  for(const k in C) if(stepCount(C[k],t)) busy=true;
  if(ctx){ ctx.setTransform(DPR,0,0,DPR,0,0); ctx.clearRect(0,0,W,H); }
  if((P.length||FX.length)&&ctx){ busy=true; tframe++; drawFX(t); drawParticles(t); }
  for(let i=labels.length-1;i>=0;i--){ const L=labels[i], u=(t-L.t0)/L.dur;
    if(u>=1){ L.d.remove(); labels.splice(i,1); continue; } busy=true;
    const pop=u<.18?.6+.6*Math.sin(u/.18*Math.PI/2)*1.05:1.08-.08*Math.min(1,(u-.18)/.2);
    L.d.style.transform=`translate(${L.x}px,${L.y-12*(1-Math.pow(1-u,2))}px) scale(${pop})`; L.d.style.opacity=u<.7?1:1-(u-.7)/.3; }
  if(busy) requestAnimationFrame(frame); else { running=false; } }

function drawFX(t){ const g=ctx;
  for(let i=FX.length-1;i>=0;i--){ const f=FX[i];
    if(f.type==="star"){ if(t>=f.shat){ FX.splice(i,1); continue; } const u=(t-f.t0)/(f.shat-f.t0);
      const s=f.sz*(u<.45?easeBack(u/.45):1+.12*Math.sin((u-.45)/.55*Math.PI*3)*(u)), shake=u>.6?(u-.6)*6:0;
      const x=f.x+rnd(-shake,shake), y=f.y+rnd(-shake,shake);
      g.globalCompositeOperation="lighter"; g.globalAlpha=.55+.45*u; g.drawImage(GG,x-s*1.6,y-s*1.6,s*3.2,s*3.2); g.globalCompositeOperation="source-over"; g.globalAlpha=1;
      starPath(g,x,y,s*.62,s*.2,4,u*1.2+.4); const gr=g.createLinearGradient(x-s,y-s,x+s,y+s); gr.addColorStop(0,"#fffbe6"); gr.addColorStop(.45,"#ffe28a"); gr.addColorStop(1,"#d99a1c");
      g.fillStyle=gr; g.fill(); g.lineWidth=1.6; g.strokeStyle="#fff"; g.stroke();
      starPath(g,x,y,s*.3,s*.1,4,u*1.2+.4+.785); g.fillStyle="rgba(255,255,255,.9)"; g.fill();
      if(u>.55){ g.strokeStyle=`rgba(255,255,255,${(u-.55)*2})`; g.lineWidth=.9; g.beginPath(); // cracks
        for(let k=0;k<5;k++){ const a=k*1.26+.3; g.moveTo(x,y); g.lineTo(x+Math.cos(a)*s*.5*(u),y+Math.sin(a)*s*.5*(u)); } g.stroke(); }
      continue; }
    const u=(t-f.t0)/f.dur; if(u<0) continue; if(u>=1){ FX.splice(i,1); continue; }
    if(f.type==="ring"){ const e=1-Math.pow(1-u,3); g.strokeStyle=`rgba(255,226,138,${1-u})`; g.lineWidth=4*(1-u)+.5;
      g.beginPath(); g.arc(f.x,f.y,10+90*e,0,6.283); g.stroke(); g.strokeStyle=`rgba(255,255,255,${(1-u)*.8})`; g.lineWidth=1.5*(1-u)+.3; g.beginPath(); g.arc(f.x,f.y,6+60*e,0,6.283); g.stroke(); }
    else if(f.type==="flash"){ g.globalCompositeOperation="lighter"; g.globalAlpha=1-u; const s=40+50*u; g.drawImage(GW,f.x-s,f.y-s,s*2,s*2); g.drawImage(GG,f.x-s*1.4,f.y-s*1.4,s*2.8,s*2.8); g.globalAlpha=1; g.globalCompositeOperation="source-over"; }
    else if(f.type==="hit"){ const e=1-Math.pow(1-u,2.4); // glow ring + flash around the icon
      g.globalCompositeOperation="lighter"; g.globalAlpha=(1-u)*.85; const s=10+14*e; g.drawImage(f.col==="sd"?GG:GV,f.x-s,f.y-s,s*2,s*2); g.globalAlpha=1; g.globalCompositeOperation="source-over";
      g.strokeStyle=`rgba(${f.rgb},${(1-u)*.95})`; g.lineWidth=2.4*(1-u)+.4; g.beginPath(); g.arc(f.x,f.y,9+13*e,0,6.283); g.stroke(); }
    else if(f.type==="spark"){ const e=1-Math.pow(1-u,2), x=f.x+f.dx*e, y=f.y+f.dy*e+6*u*u, r=f.r*(1-u*.6);
      g.globalCompositeOperation="lighter"; g.globalAlpha=1-u; g.drawImage(f.col==="sd"?GG:GV,x-r*3,y-r*3,r*6,r*6);
      g.strokeStyle="#fff"; g.lineWidth=.8; g.beginPath(); g.moveTo(x-r*2,y); g.lineTo(x+r*2,y); g.moveTo(x,y-r*2); g.lineTo(x,y+r*2); g.stroke();
      g.globalAlpha=1; g.globalCompositeOperation="source-over"; }
    else if(f.type==="puff"){ g.globalCompositeOperation="lighter"; g.globalAlpha=(1-u)*.7; const s=(f.s0||14)+((f.s1||40)-(f.s0||14))*u; g.drawImage(f.col==="sd"?GG:GV,f.x-s,f.y-s,s*2,s*2); g.globalAlpha=1; g.globalCompositeOperation="source-over"; } } }
function easeBack(u){ const s=1.9; u-=1; return u*u*((s+1)*u+s)+1; }
function starPath(g,x,y,R,r,n,rot){ g.beginPath(); for(let i=0;i<n*2;i++){ const a=rot+i*Math.PI/n, rr=i%2?r:R; i?g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):g.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr); } g.closePath(); }

function drawParticles(t){ const g=ctx;
  for(let i=P.length-1;i>=0;i--){ const p=P[i];
    if(p.type==="shard"){ if(t<p.st) continue; const u=clamp((t-p.st)/p.dur,0,1);
      if(tframe%4===0) liveT(p);
      const e=.45*u+.55*u*u; // launch, swoop, then accelerate into the icon
      const x=bez(p.O.x,p.P1.x,p.P2.x,p.T.x,clamp(e,0,1)), y=bez(p.O.y,p.P1.y,p.P2.y,p.T.y,clamp(e,0,1));
      p.trail.push(x,y); if(p.trail.length>16) p.trail.splice(0,2);
      const s=p.sz*(u<.12?u/.12*1.15:u>.78?Math.max(.22,1-(u-.78)/.22*.8):1), a=p.rot+p.spin*u;
      // trail
      g.globalCompositeOperation="lighter"; const tl=p.trail.length/2;
      for(let k=1;k<tl;k++){ const q=k/tl; g.strokeStyle=p.cyan?`rgba(130,220,255,${q*.55})`:`rgba(190,140,255,${q*.6})`; g.lineWidth=q*s*.32;
        g.beginPath(); g.moveTo(p.trail[k*2-2],p.trail[k*2-1]); g.lineTo(p.trail[k*2],p.trail[k*2+1]); g.stroke(); }
      g.globalAlpha=.8; const gs=s*1.5; g.drawImage(p.cyan?GC:GV,x-gs,y-gs,gs*2,gs*2); g.globalAlpha=1; g.globalCompositeOperation="source-over";
      g.save(); g.translate(x,y); g.rotate(a);
      if(shardImg.complete&&shardImg.naturalWidth) g.drawImage(shardImg,-s/2,-s/2,s,s);
      else { g.beginPath(); g.arc(0,0,s/2,0,6.283); g.arc(s*.18,-s*.12,s*.4,0,6.283,true); g.fillStyle="#c9a6ff"; g.fill(); }
      g.restore();
      if(u>=1){ P.splice(i,1); arrive(p); } continue; }
    if(p.type==="dust"){ if(t<p.st) continue; const dt=Math.min(.033,(t-(p.lt||p.st))/1000); p.lt=t;
      let x,y,s=p.sz,al=1;
      if(t<p.home){ p.vx*=Math.exp(-4.2*dt); p.vy*=Math.exp(-4.2*dt); p.vy+=40*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; x=p.x; y=p.y; p.rot+=p.spin*dt; }
      else { if(!p.hx){ p.hx=1; p.T=liveT(p); const dx=p.x-p.T.x, dy=p.y-p.T.y; p.r0=Math.hypot(dx,dy); p.a0=Math.atan2(dy,dx); p.sw=clamp(90/Math.max(30,p.r0)+.7,.7,1.5); }
        if(tframe%4===0) liveT(p);
        const u=clamp((t-p.home)/p.hd,0,1), r=p.r0*(1-Math.pow(u,1.7)), a=p.a0+p.dir*p.sw*(1-Math.pow(1-u,2));
        x=p.T.x+Math.cos(a)*r; y=p.T.y+Math.sin(a)*r; s=p.sz*(u>.75?1-(u-.75)/.25*.7:1); p.rot+=p.spin*2*dt;
        if(u>=1){ P.splice(i,1); arrive(p); continue; } }
      const tw=.55+.45*Math.sin(t/55+p.tw);
      p.trail.push(x,y); if(p.trail.length>(p.frag?8:10)) p.trail.splice(0,2);
      g.globalCompositeOperation="lighter";
      const tl=p.trail.length/2; if(tl>1){ g.strokeStyle=`rgba(255,214,110,${.35*tw})`; g.lineWidth=Math.max(.6,s*.45); g.beginPath(); g.moveTo(p.trail[0],p.trail[1]); for(let k=1;k<tl;k++) g.lineTo(p.trail[k*2],p.trail[k*2+1]); g.stroke(); }
      g.globalAlpha=.65*tw*al; const gs=s*2.6; g.drawImage(GG,x-gs,y-gs,gs*2,gs*2); g.globalAlpha=1; g.globalCompositeOperation="source-over";
      if(p.frag){ g.save(); g.translate(x,y); g.rotate(p.rot); g.beginPath(); g.moveTo(0,-s); g.lineTo(s*.75,s*.6); g.lineTo(-s*.6,s*.45); g.closePath();
        g.fillStyle=p.col; g.fill(); g.strokeStyle="rgba(255,255,255,.85)"; g.lineWidth=.6; g.stroke(); g.restore(); }
      else { g.fillStyle=p.col; g.globalAlpha=tw; g.beginPath(); g.arc(x,y,s,0,6.283); g.fill(); g.globalAlpha=1;
        if(tw>.9){ g.strokeStyle="rgba(255,255,255,.8)"; g.lineWidth=.7; g.beginPath(); g.moveTo(x-s*3,y); g.lineTo(x+s*3,y); g.moveTo(x,y-s*3); g.lineTo(x,y+s*3); g.stroke(); } } } } }

/* a particle reached the icon: the icon itself pops and glows, a few sparkles burst off it, and you hear it land */
let lastHit={sd:0,ms:0};
function arrive(p){ const c=p.c, run=p.run, T=liveT(p)||p.T, t=now(); react(c);
  if(run){ run.n++;
    if(!run.quiet){ if(run.n===1){ run.first=t; gainSound(c,false); }
      else if(run.n===run.total&&run.total>2&&t-run.first>380) snd("coin",c.k==="ms"?.55:.35); } }
  if(!ctx||t-lastHit[c.k]<130||FX.length>70) return; lastHit[c.k]=t;
  FX.push({type:"hit",x:T.x,y:T.y,t0:t,dur:420,col:c.k,rgb:c.rgb});
  const k=run&&run.n===1?5:3;
  for(let i=0;i<k;i++){ const a=rnd(0,6.283), d=rnd(14,26); FX.push({type:"spark",x:T.x,y:T.y,dx:Math.cos(a)*d,dy:Math.sin(a)*d-4,t0:t,dur:rnd(380,520),r:rnd(1.6,2.6),col:c.k}); } }

/* ---------- public API ---------- */
function norm(cur){ cur=String(cur||"").toLowerCase(); return /star|sd|dust/.test(cur)?"stardust":/shard|ms|moon/.test(cur)?"shards":null; }
function gain(cur,amount,from){ const k=norm(cur); if(!k) return; const c=C[k]; amount=Math.round(Number(amount)||0); if(amount<=0) return;
  hook(c);
  // a real balance change in the last moment already played: nothing to add
  if(now()-c.lastGainT<1200) return;
  const h={from,amt:amount,t:now()}; c.hint=h;
  setTimeout(()=>{ if(c.hint!==h) return; c.hint=null; // consumed by a real balance change
    // no real balance change arrived: play it visually (settles back if the balance never catches up)
    c.virt+=amount; c.lastGainT=now(); c.silent=false; if(c.real==null){ c.real=0; c.shown=0; } startGain(c,amount,from); },600); }
function test(){ gain("shards",5,{x:innerWidth*.3,y:innerHeight*.72}); setTimeout(()=>gain("stardust",100,{x:innerWidth*.62,y:innerHeight*.6}),1100); }
/* hard set (no fly-in), used by God mode when it swaps balances */
function hardSet(name){ const c=C[name]; if(!c) return; const v=c.truth(); if(v==null) return; c.cnt=null; c.virt=0; c.real=v; c.shown=v; write(c,v); }
window.NQFX={ gain, test, set:hardSet, sound:true, _state:C };

/* ---------- boot: hook now, and again whenever the HUD is (re)built ---------- */
function hookAll(){ for(const k in C) hook(C[k]); }
function boot(){ addCSS(); hookAll();
  const ld=()=>{ const B=BS(); if(B&&B.load){ B.load("coin"); B.load("sparkle"); } else setTimeout(ld,500); }; ld();
  let barMO=null, barEl=null;
  const watchBar=()=>{ const b=document.querySelector("#qhudbar"); if(b&&b!==barEl){ barEl=b; barMO&&barMO.disconnect(); barMO=new MutationObserver(()=>hookAll()); barMO.observe(b,{childList:true}); } };
  watchBar(); setInterval(()=>{ watchBar(); for(const k in C){ const c=C[k]; if(!c.el||!c.el.isConnected||!c.icon||!c.icon.isConnected) hook(c); } },1000); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot); else boot();
})();

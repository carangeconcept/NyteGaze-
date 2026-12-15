/* =====================================================================
   NYTEGAZE QUEST BOOK
   Fans scan each show's collector card with their camera. The app
   recognizes the card art, checks they were at the show (location on
   show night, or the show's secret word), and adds the card to their
   Quest Book. Every 10 cards earns a free-shirt voucher.
   Card list lives in BAND.quest (index.html). Claims are checked by the
   server (Supabase functions quest_claim / quest_state / quest_redeem).
   ===================================================================== */
(function(){
"use strict";
const BANDX = (typeof BAND!=="undefined") ? BAND : window.BAND; const Q = BANDX && BANDX.quest; if(!Q) return;
const API = "https://esvvokfsfawespsetiea.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_VCwK0mSUrG74lo6j-VseGw_2R17j2id";
const GOAL = Q.goal || 10;
const PER_PAGE = 4;
const $ = s => document.querySelector(s);
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const S = { get:(k,d)=>{ try{ const v=localStorage.getItem("nq_"+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
            set:(k,v)=>{ try{ localStorage.setItem("nq_"+k,JSON.stringify(v)); }catch(e){} } };

/* ---------- fan key (no sign-up): random secret kept on the phone ---------- */
const B32="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newKey(){ const a=new Uint8Array(24); crypto.getRandomValues(a); return [...a].map(x=>B32[x%32]).join(""); }
function fanKey(){ let k=S.get("key",null); if(!k){ k=newKey(); S.set("key",k); } return k; }
const prettyKey = k => k.match(/.{1,4}/g).join("-");
const cleanKey = s => (s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");

/* ---------- server ---------- */
async function rpc(fn, body){
  let r; try{ r = await fetch(API+fn,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(body)}); }
  catch(e){ throw new Error("No connection. Nothing was sent. Try again when you're back online."); }
  let j=null; try{ j=await r.json(); }catch(e){}
  if(!r.ok) throw new Error((j&&j.message)||"Couldn't reach the quest server. Check your connection.");
  return j;
}
/* God mode test view: cards in nq_godHide are left out of this phone's book and progress (the real record is kept in storage and on the server) */
function godView(st){ const hid=S.get("godHide",[]); if(!hid.length||!st||!st.claims) return st;
  const n=st.claims.filter(c=>hid.includes(c.card)).length;
  return Object.assign({},st,{claims:st.claims.filter(c=>!hid.includes(c.card)),earned:Math.max(0,(st.earned??st.claims.length*100)-n*100),balance:Math.max(0,(st.balance||0)-n*100)}); }
let state = godView(S.get("state",{claims:[],vouchers:[]}));
function saveState(st){ if(st&&st.claims){ const full={claims:st.claims||[],vouchers:st.vouchers||[],stamps:st.stamps||state.stamps||[],code:st.code||state.code||null,earned:st.earned??(st.claims||[]).length*100,balance:st.balance??0,shop:st.shop||state.shop||null}; S.set("state",full); state=godView(full); noBookWithCards(); try{ refreshBar(); }catch(e){} try{ if(storeOn()) renderStore(); }catch(e){} } }
/* ---------- cards waiting for a book: claimed at a show before the fan had one ----------
   The claim is already saved on the server; the card waits beside the empty stand (nq_bookWait) until the fan buys
   their book, then drops in. Returning fans (a quest key or cloud restore) get their book first, so nothing waits for them. */
const needsBook=()=>{ try{ return !!(window.SHARDS&&SHARDS.needsBook&&SHARDS.needsBook()); }catch(_){ return false; } };
const waiting=()=>S.get("bookWait",[]).filter(w=>w&&w.card&&cardById(w.card));
function addWaiting(id,r){ const w=S.get("bookWait",[]); if(!w.some(x=>x.card===id)) w.push({card:id,r:{status:(r&&r.status)||"already",gained:(r&&r.gained)||0}}); S.set("bookWait",w); }
window.__nqWaiting=()=>waiting().map(w=>{ const c=cardById(w.card); return {id:w.card,art:c.art,title:c.title}; });
/* a phone that holds cards but has no book: every card waits for the book (never an empty or broken book) */
function noBookWithCards(){ if((state.claims||[]).length&&needsBook()) state.claims.forEach(c=>addWaiting(c.card)); }
async function refresh(){ try{ saveState(await rpc("quest_state",{p_fan:fanKey()})); if(isOn()) render(); }catch(e){} }

/* ---------- helpers ---------- */
const cards = () => (Q.cards||[]).slice().sort((a,b)=>String(a.show||"").localeCompare(String(b.show||""))); // slots run in show order: first show = slot 1
const cardById = id => cards().find(c=>c.id===id);
/* God mode can hide collected cards on this device so they can be scanned again (the server keeps the real claim, so no extra Stardust) */
window.__nqGodHide = S.get("godHide",[]);
const claimOf = id => (window.__nqGodHide||[]).includes(id) ? undefined : (state.claims||[]).find(c=>c.card===id);
function godUnhide(id){ const h=(window.__nqGodHide||[]).filter(x=>x!==id); window.__nqGodHide=h; S.set("godHide",h); }
const owned = () => (state.claims||[]).length;
const showOf = c => (BANDX.shows||[]).find(s=>s.date===c.show);
function fmtDay(d){ try{ return new Date(d+(d.length===10?"T12:00:00":"")).toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}); }catch(e){ return d; } }
function isShowNight(c){ const t=Date.now(); return c.opens && c.closes && t>=Date.parse(c.opens) && t<=Date.parse(c.closes); }
function wordOpen(c){ return c.wordUntil ? Date.now()<=Date.parse(c.wordUntil) : !!c.word; }
/* keyword check on the phone (SHA-256 of the lowercased letters/digits); a match claims the card like a scan */
async function keyHash(w){ const t=String(w).toLowerCase().replace(/[^a-z0-9]/g,""); const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""); }
const isOn = () => { const v=$("#v-quest"); return v && v.classList.contains("on"); };
const storeOn = () => { const v=$("#v-store"); return v && v.classList.contains("on"); };

/* ---------- icons ---------- */
const IP={
  card:'<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8l1.2 2.5 2.8.4-2 2 .5 2.8L12 14.4l-2.5 1.3.5-2.8-2-2 2.8-.4z"/>',
  gem:'<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M12 20 8.5 9 12 4l3.5 5z"/>',
  shirt:'<path d="M9 3 4 6l2 4 2-1v11h8V9l2 1 2-4-5-3a3 3 0 0 1-6 0z"/>',
  sticker:'<path d="M12 3a9 9 0 1 0 9 9h-6a3 3 0 0 1-3-3z"/><path d="M12 3l9 9"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14.5 8.5l2 2"/>',
  fan:'<rect x="3" y="6" width="9" height="13" rx="1.5" transform="rotate(-12 7 12)"/><rect x="11" y="5" width="9" height="13" rx="1.5" transform="rotate(10 15 11)"/>',
  pin:'<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  flame:'<path d="M12 3s6 5 6 11a6 6 0 0 1-12 0c0-3 2-5 2-5s0 3 2 4c0-5 2-10 2-10z"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check:'<path d="M5 12l5 5 9-10"/>',
  star:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z"/>',
  scroll:'<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2z"/><path d="M6 4a2 2 0 0 0-2 2v2h2M10 9h6M10 13h6"/>',
  chest:'<path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9H3z"/><path d="M3 12h18M10.5 12v3h3v-3"/>'
};
const STKI={gem:"img/icons/gem.webp",card:"img/icons/card.webp",scroll:"img/icons/scroll.webp",chest:"img/badges/treasure.webp",scan:"img/icons/scan.webp",stamp:"img/icons/crest.webp",badge:"img/icons/crest.webp",book:"img/icons/quill.webp"};
const SI=(n,c="")=>`<img class="si ${c}" src="${STKI[n]}" alt="" decoding="async">`;
const ICON=(n,c="")=>`<svg class="qi ${c}" viewBox="0 0 24 24" aria-hidden="true">${IP[n]||IP.star}</svg>`;
const PER_CARD=100;
const DEFAULT_SHOP=[{id:"sticker",name:"Die-cut logo sticker",cost:300,icon:"sticker",blurb:"Grab a NYTEGAZE sticker at the merch table"},{id:"discount5",name:"$5 off any merch",cost:500,icon:"tag",blurb:"Take $5 off anything at the merch table"},{id:"shirt",name:"Free NYTEGAZE shirt",cost:1000,icon:"shirt",blurb:"Any size the merch table has in stock"}];
const SHOP_IMG=Object.assign({sticker:"https://items-images-production.s3.us-west-2.amazonaws.com/files/4fc597f2e38c27ecf6e90f2ee6458d8f08a85fc0/original.jpeg",discount5:"img/merch/logo-crescent.png",shirt:"https://items-images-production.s3.us-west-2.amazonaws.com/files/a3b65a01b6df6ee1492687c5f4f3e5cef8c3e459/original.jpeg"},Q.shopImages||{});
const SHOP_INFO=Object.assign({sticker:"Die-cut vinyl NYTEGAZE logo sticker. Pick it up at the merch table.",discount5:"$5 off any NYTEGAZE merch at the merch table: shirts, cards, anything.",shirt:"The lilac NYTEGAZE logo tee, sizes S–3XL while they last. Pick your size at the merch table."},Q.shopInfo||{});
const shopImg=it=>it.image||SHOP_IMG[it.id]||"";
const shopItems=()=>(state.shop&&state.shop.length?state.shop:DEFAULT_SHOP);
const unlockLv=it=>Math.ceil(it.cost/PER_CARD);
const TITLES=["Recruit","Stargazer","Wanderer","Regular","Night Owl","Devoted","Pit Dweller","Moon Chaser","Star Keeper","Void Walker","Nyte Crew"];
const titleFor=lv=>lv>10?"Legend":TITLES[lv];
const fmtN=n=>Number(n||0).toLocaleString();
const ITEM_COLORS={sticker:"#ffb36b",discount5:"#ff9fe0",shirt:"#ffe28a"};
const itemColor=it=>ITEM_COLORS[it.id]||"#ffe28a";
const STAMPED=[
  {id:"snap",t:"Snap with the Band",d:"Take a photo with NYTEGAZE at a show"},
  {id:"friend",t:"Bring a Friend",d:"Bring someone new to a NYTEGAZE show"},
  {id:"merch",t:"Dressed for the Gaze",d:"Show up wearing NYTEGAZE merch"},
  {id:"crew",t:"Meet the Crew",d:"Say hi to every band member at one show"},
  {id:"shout",t:"Shout It Out",d:"Sing along loud enough for the band to hear"}];
const STAMP_PTS=50;
const BADGE=id=>`img/badges/${id}.webp`;
const venueCount=()=>new Set((state.claims||[]).map(c=>{ const k=cardById(c.card), sh=k&&showOf(k); return sh?sh.venue:(k?k.show:c.card); })).size;
function questList(){ const have=owned(), cl=state.claims||[], vs=state.vouchers||[], st=state.stamps||[];
  const names={sticker:"The Regular",discount5:"Devoted",shirt:"Nyte Crew"}, bimg={sticker:"regular",discount5:"devoted",shirt:"nytecrew"};
  const qs=[{id:"first",b:"firstlight",kind:"card",t:"First Light",d:"Collect your first show card",g:1,p:have,r:"+100 ✦"}];
  shopItems().forEach(it=>{ const L=unlockLv(it); qs.push({id:"u-"+it.id,b:bimg[it.id]||"regular",kind:"card",t:names[it.id]||("Collector "+L),d:`Collect ${L} cards`,g:L,p:have,r:`Unlocks: ${it.name}`}); });
  STAMPED.forEach(q=>qs.push({id:q.id,b:q.id,kind:"stamp",t:q.t,d:q.d,g:1,p:st.includes(q.id)?1:0,r:`+${STAMP_PTS} ✦ · stamp at the merch table`}));
  qs.push(
    {id:"double",b:"double",kind:"auto",t:"Double Feature",d:"Collect cards from 2 shows",g:2,p:have,r:"Badge"},
    {id:"road",b:"road",kind:"auto",t:"Road Warrior",d:"Collect cards from 2 different venues",g:2,p:venueCount(),r:"Badge"},
    {id:"venue",b:"frontrow",kind:"auto",t:"Front Row",d:"Scan a card at the venue on show night",g:1,p:cl.some(c=>c.method==="venue")?1:0,r:"Badge"},
    {id:"listener",b:"listener",kind:"auto",t:"Loyal Listener",d:"Play 10 songs in the app",g:10,p:S.get("plays",0),r:"Badge"},
    {id:"wall",b:"wall",kind:"auto",t:"Wall Writer",d:"Post a message on the fan wall",g:1,p:S.get("wall",false)?1:0,r:"Badge"},
    {id:"owl",b:"owl",kind:"auto",t:"Night Owl",d:"Open the app between midnight and 4 AM",g:1,p:S.get("owl",false)?1:0,r:"Badge"},
    {id:"key",b:"keeper",kind:"auto",t:"Keeper of the Key",d:"Copy your quest key somewhere safe",g:1,p:S.get("keysaved",false)?1:0,r:"Badge"},
    {id:"draw",b:"shark",kind:"auto",t:"Card Shark",d:"Shuffle your deck and draw a card",g:1,p:S.get("drew",false)?1:0,r:"Badge"},
    {id:"spend",b:"treasure",kind:"auto",t:"Treasure Hunter",d:"Redeem a reward in the Merch Vault",g:1,p:vs.length?1:0,r:"Badge"});
  return qs.map(q=>({...q,p:Math.min(q.p,q.g),done:q.p>=q.g})); }
/* automatic quest trackers */
try{ const h=new Date().getHours(); if(h<4) S.set("owl",true); }catch(e){}
document.addEventListener("play",e=>{ const a=e.target; if(!a||a.tagName!=="AUDIO") return; if(a.__nqCounted===a.currentSrc) return; a.__nqCounted=a.currentSrc; S.set("plays",S.get("plays",0)+1); if(window.SHARDS) SHARDS.earn("play"); try{ refreshBar(); }catch(_){} },true);
document.addEventListener("ended",e=>{ if(e.target&&e.target.tagName==="AUDIO") e.target.__nqCounted=null; },true);

/* ---------- sounds (8-bit, Web Audio) ---------- */
const snd = {
  ok(){ return (typeof sfxOn==="undefined"||sfxOn!==false) && typeof ac==="function"; },
  noise(dur=.2,vol=.18,from=2400,to=600){ if(!this.ok()) return; const c=ac(), n=c.sampleRate*dur, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
    const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=b; f.type="bandpass"; f.Q.value=.8;
    f.frequency.setValueAtTime(from,c.currentTime); f.frequency.exponentialRampToValueAtTime(to,c.currentTime+dur);
    g.gain.value=vol; s.connect(f).connect(g).connect(master); s.start(); },
  page(){ this.noise(.22,.22,3000,500); if(this.ok()) tone(180,.08,"triangle",.05,.02); },
  open(){ this.noise(.45,.16,800,3200); if(this.ok()){ [196,262,330,392].forEach((f,i)=>tone(f,.6,"triangle",.07,.1+i*.07)); } },
  tick(){ if(this.ok()) tone(1760,.025,"square",.025); },
  lock(){ if(this.ok()){ tone(880,.06,"square",.06); tone(1320,.08,"square",.05,.06); } },
  found(){ if(!this.ok()) return; const n=[784,1047,1319,1568,2093]; n.forEach((f,i)=>tone(f,.12,"square",.07,i*.075));
    [1047,1319,1568].forEach(f=>tone(f,.9,"triangle",.06,.42)); tone(2093,.9,"sine",.04,.45); },
  sparkle(){ if(!this.ok()) return; for(let i=0;i<9;i++) tone(1800+Math.random()*2400,.18,"sine",.035,i*.05); },
  slot(){ if(!this.ok()) return; tone(523,.1,"square",.07); tone(659,.1,"square",.07,.08); tone(1047,.35,"triangle",.08,.16); },
  chest(){ this.noise(.6,.14,300,2600); if(!this.ok()) return; [262,330,392,523,659,784,1047].forEach((f,i)=>tone(f,.5,"square",.06,.15+i*.09)); tone(1568,1.2,"triangle",.07,.85); },
  shuffle(){ for(let i=0;i<7;i++) setTimeout(()=>this.noise(.06,.2,4200,1800),i*70+(i>3?120:0)); },
  flip(){ this.noise(.12,.2,2600,900); if(this.ok()){ tone(660,.08,"triangle",.05,.05); tone(990,.14,"triangle",.05,.12); } },
  bonk(){ if(this.ok()){ tone(196,.14,"square",.08); tone(147,.22,"square",.07,.12); } },
  clasp(){ if(!this.ok()) return; this.noise(.05,.25,6000,3000); tone(2400,.03,"square",.05); tone(1800,.04,"square",.05,.07); setTimeout(()=>this.noise(.08,.2,4000,1500),90); },
  creak(){ if(!this.ok()) return; const c=ac(), o=c.createOscillator(), g=c.createGain(), f=c.createBiquadFilter(); o.type="sawtooth"; f.type="bandpass"; f.Q.value=6;
    o.frequency.setValueAtTime(95,c.currentTime); o.frequency.linearRampToValueAtTime(62,c.currentTime+.7); f.frequency.setValueAtTime(700,c.currentTime); f.frequency.linearRampToValueAtTime(380,c.currentTime+.7);
    g.gain.setValueAtTime(0,c.currentTime); g.gain.linearRampToValueAtTime(.09,c.currentTime+.08); g.gain.linearRampToValueAtTime(0,c.currentTime+.75);
    const lfo=c.createOscillator(), lg=c.createGain(); lfo.frequency.value=23; lg.gain.value=14; lfo.connect(lg).connect(o.frequency); lfo.start(); o.connect(f).connect(g).connect(master); o.start(); o.stop(c.currentTime+.8); lfo.stop(c.currentTime+.8); this.noise(.6,.06,900,300); },
  thud(){ if(!this.ok()) return; tone(70,.35,"sine",.22,0,40); this.noise(.25,.2,500,120); },
  whoosh(){ this.noise(.35,.16,300,2600); },
  rustle(){ if(!this.ok()) return; for(let i=0;i<4;i++) setTimeout(()=>this.noise(.07,.14,5200-i*500,1800),i*45); this.noise(.3,.08,700,2400); },
  crinkle(){ if(!this.ok()) return; for(let i=0;i<5;i++) setTimeout(()=>this.noise(.025,.12,7000,4000),i*28+Math.random()*20); },
  chime(i=0){ if(this.ok()){ const n=[1047,1175,1319,1568,1760,2093]; tone(n[i%6],.35,"sine",.05); tone(n[i%6]*2,.25,"sine",.015,.02); } },
  /* AAA book opening: metal unlatch, rising charge, big cinematic hit + whoosh, landing boom with choir tail */
  _env(c,node,t0,a,peak,d){ const g=c.createGain(); g.gain.setValueAtTime(0,t0); g.gain.linearRampToValueAtTime(peak,t0+a); g.gain.exponentialRampToValueAtTime(.0001,t0+a+d); node.connect(g); g.connect(master); return g; },
  _noiseBuf(c,dur){ const n=Math.floor(c.sampleRate*dur), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1; return b; },
  unlatch(){ if(!this.ok()) return; const c=ac(), t=c.currentTime;
    const o=c.createOscillator(); o.type="square"; o.frequency.setValueAtTime(180,t); o.frequency.exponentialRampToValueAtTime(70,t+.12);
    const f=c.createBiquadFilter(); f.type="lowpass"; f.frequency.value=1200; o.connect(f); this._env(c,f,t,.004,.16,.18); o.start(t); o.stop(t+.25);
    this.noise(.06,.32,7000,2500); setTimeout(()=>this.noise(.05,.22,5000,1800),70);
    [2637,3136,3520].forEach((fr,i)=>tone(fr,.09,"triangle",.03,.1+i*.045)); },
  charge(){ if(!this.ok()) return; const c=ac(), t=c.currentTime, D=.75;
    const s=c.createBufferSource(); s.buffer=this._noiseBuf(c,D+.1); const f=c.createBiquadFilter(); f.type="lowpass"; f.Q.value=4;
    f.frequency.setValueAtTime(90,t); f.frequency.exponentialRampToValueAtTime(1400,t+D); s.connect(f);
    const g=c.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.28,t+D); g.gain.linearRampToValueAtTime(0,t+D+.05); f.connect(g); g.connect(master); s.start(t); s.stop(t+D+.1);
    const o=c.createOscillator(); o.type="sine"; o.frequency.setValueAtTime(48,t); o.frequency.linearRampToValueAtTime(62,t+D);
    const og=c.createGain(); og.gain.setValueAtTime(0,t); og.gain.linearRampToValueAtTime(.3,t+D); og.gain.linearRampToValueAtTime(0,t+D+.05); o.connect(og); og.connect(master); o.start(t); o.stop(t+D+.1);
    [440,554,659,880].forEach((fr,i)=>{ const x=c.createOscillator(); x.type="sine"; x.frequency.setValueAtTime(fr*.5,t); x.frequency.exponentialRampToValueAtTime(fr,t+D);
      const xg=c.createGain(); xg.gain.setValueAtTime(0,t); xg.gain.linearRampToValueAtTime(.035,t+D); xg.gain.linearRampToValueAtTime(0,t+D+.04); x.connect(xg); xg.connect(master); x.start(t); x.stop(t+D+.1); }); },
  epicHit(){ if(!this.ok()) return; const c=ac(), t=c.currentTime;
    // sub boom
    const b=c.createOscillator(); b.type="sine"; b.frequency.setValueAtTime(95,t); b.frequency.exponentialRampToValueAtTime(34,t+.9); this._env(c,b,t,.008,.55,1.2); b.start(t); b.stop(t+1.3);
    // orchestral brass stab: detuned saws in D minor through a closing lowpass
    const lp=c.createBiquadFilter(); lp.type="lowpass"; lp.Q.value=1.2; lp.frequency.setValueAtTime(3800,t); lp.frequency.exponentialRampToValueAtTime(500,t+1.6);
    const g=this._env(c,lp,t,.02,.16,2.2);
    [73.4,110,146.8,174.6,220,293.7].forEach(fr=>[-7,7].forEach(dt=>{ const o=c.createOscillator(); o.type="sawtooth"; o.frequency.value=fr; o.detune.value=dt; o.connect(lp); o.start(t); o.stop(t+2.4); }));
    // big whoosh of the cover swinging through the air
    const s=c.createBufferSource(); s.buffer=this._noiseBuf(c,1.3); const bp=c.createBiquadFilter(); bp.type="bandpass"; bp.Q.value=.9;
    bp.frequency.setValueAtTime(260,t); bp.frequency.exponentialRampToValueAtTime(2200,t+.55); bp.frequency.exponentialRampToValueAtTime(320,t+1.2); s.connect(bp);
    const wg=c.createGain(); wg.gain.setValueAtTime(0,t); wg.gain.linearRampToValueAtTime(.38,t+.5); wg.gain.linearRampToValueAtTime(0,t+1.25); bp.connect(wg); wg.connect(master); s.start(t); s.stop(t+1.3);
    // cymbal shimmer
    this.noise(1.4,.07,9000,5000); },
  land(){ if(!this.ok()) return; const c=ac(), t=c.currentTime;
    const b=c.createOscillator(); b.type="sine"; b.frequency.setValueAtTime(72,t); b.frequency.exponentialRampToValueAtTime(38,t+.4); this._env(c,b,t,.004,.5,.55); b.start(t); b.stop(t+.7);
    this.noise(.3,.26,600,110);
    // choir / pad tail (D major lift)
    [293.7,370,440,587.3,740].forEach((fr,i)=>{ [-5,5].forEach(dt=>{ const o=c.createOscillator(); o.type=i<2?"triangle":"sine"; o.frequency.value=fr; o.detune.value=dt;
      const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.028,t+.35); g.gain.exponentialRampToValueAtTime(.0001,t+2.6); o.connect(g); g.connect(master); o.start(t); o.stop(t+2.7); }); });
    [1760,2349,2637,3520].forEach((fr,i)=>tone(fr,.4,"sine",.02,.15+i*.09)); },
  shimmer(){ if(!this.ok()) return; const now=Date.now(); if(now-(this._sh||0)<450) return; this._sh=now; [2093,2637,3136].forEach((f,i)=>tone(f,.25,"sine",.018,i*.05)); },
};

/* ---------- styles ---------- */
const css = `
.qslot.nope{outline:2px solid rgba(255,90,90,.85);outline-offset:2px;filter:saturate(.6) brightness(.85)}
.qslot.deny{animation:qdeny .45s ease}
@keyframes qdeny{20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
.qslot.cue{animation:qcue 1s ease 2}
@keyframes qcue{50%{box-shadow:0 0 0 3px #ffe28a,0 0 28px rgba(255,210,110,.9)}}

#v-quest{padding-bottom:30px}
.qhead{text-align:center;margin:4px 0 10px}
.qhead .qt{font-family:'Metal Mania',cursive;font-size:38px;line-height:1;background:var(--galaxy);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 10px rgba(120,110,255,.8));animation:drift 9s linear infinite}
.qhead .qs{color:var(--dim);font-size:13px;letter-spacing:.22em;text-transform:uppercase;margin-top:4px}
.qbar{margin:12px 2px 6px;padding:10px 12px;border-radius:16px;background:rgba(6,8,34,.75);border:1px solid rgba(255,226,138,.25);display:flex;align-items:center;gap:10px}
.qbar .lv{font-family:'Metal Mania',cursive;font-size:22px;color:#ffe28a;text-shadow:0 0 10px rgba(255,200,90,.6);white-space:nowrap}
.qbar .track{flex:1;height:14px;border-radius:99px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);overflow:hidden;position:relative}
.qbar .fill{position:absolute;inset:0 auto 0 0;border-radius:99px;background:linear-gradient(90deg,#4257ff,#b98cff,#ff7fd6,#ffe28a);box-shadow:0 0 14px #b98cff;transition:width 1.2s cubic-bezier(.2,.9,.2,1)}
.qbar .fill:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:qshine 2.6s ease-in-out infinite}
@keyframes qshine{60%,100%{transform:translateX(220%)}}
.qbar .num{font-weight:800;font-size:14px;white-space:nowrap}
.qbook{position:relative;margin:10px auto 0;max-width:430px;perspective:1600px}
.qcover,.qpage{border-radius:10px 18px 18px 10px}
.qbookin{position:relative;aspect-ratio:5/7.95;transform-style:preserve-3d}
.qpage{position:absolute;inset:0;padding:16px 14px 40px 22px;background:
   radial-gradient(120% 90% at 70% 0%,rgba(150,120,255,.22),transparent 60%),
   radial-gradient(90% 70% at 10% 100%,rgba(255,111,216,.14),transparent 60%),
   linear-gradient(160deg,#141247,#0b0a2c 55%,#07061c);
   box-shadow:inset 14px 0 22px -10px rgba(0,0,0,.85),inset 0 0 0 1px rgba(255,226,138,.22),0 18px 40px -12px rgba(0,0,0,.9),0 0 30px -8px rgba(139,98,255,.5);
   transform-origin:left center;backface-visibility:hidden;transition:transform .7s cubic-bezier(.4,.1,.2,1),opacity .7s}
.qpage:before{content:"";position:absolute;inset:8px 8px 8px 14px;border-radius:6px 12px 12px 6px;border:1px solid rgba(255,226,138,.18);pointer-events:none}
.qpage:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:.55;background-image:radial-gradient(1px 1px at 12% 20%,#fff,transparent),radial-gradient(1px 1px at 80% 12%,#cfd6ff,transparent),radial-gradient(1.2px 1.2px at 64% 78%,#ffd9f4,transparent),radial-gradient(1px 1px at 30% 66%,#fff,transparent),radial-gradient(1px 1px at 90% 52%,#bfe3ff,transparent),radial-gradient(1px 1px at 46% 36%,#fff,transparent)}
.qpage.gone{transform:rotateY(-170deg);opacity:0;pointer-events:none}
.qpage.next{transform:rotateY(0);opacity:0;pointer-events:none}
.qpage h3{font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;color:#ffe28a;text-align:center;margin:2px 0 2px;text-shadow:0 0 12px rgba(255,190,90,.5);letter-spacing:.04em}
.qpage .ch{text-align:center;color:var(--dim);font-size:10px;letter-spacing:.28em;text-transform:uppercase;margin-bottom:10px}
.qslots{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;padding:0 22px}
.qslot{position:relative;aspect-ratio:5/7;border-radius:10px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.qslot .empty{position:absolute;inset:0;border-radius:10px;border:1.5px dashed rgba(185,140,255,.45);background:repeating-linear-gradient(135deg,rgba(255,255,255,.02) 0 8px,rgba(255,255,255,0) 8px 16px),rgba(0,0,0,.25);display:grid;place-items:center;text-align:center;color:rgba(200,190,255,.55);font-size:11px;line-height:1.3}
.qslot .empty b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:34px;color:rgba(185,140,255,.55);text-shadow:0 0 12px rgba(139,98,255,.6)}
.qslot .got{position:absolute;inset:0;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1.5px rgba(255,226,138,.7),0 0 18px -2px rgba(255,190,255,.7);transform-style:preserve-3d;transition:transform .25s}
.qslot .got img{width:100%;height:100%;object-fit:cover;display:block}
.qslot .got:after{content:"";position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.35) 45%,rgba(124,196,255,.25) 50%,rgba(255,127,214,.25) 55%,transparent 65%);transform:translateX(-60%);animation:qholo 3.8s ease-in-out infinite;mix-blend-mode:screen}
@keyframes qholo{0%,25%{transform:translateX(-60%)}70%,100%{transform:translateX(60%)}}
.qslot.sel .got,.qslot.sel .empty{outline:2px solid #7cc4ff;outline-offset:3px}
.qslot .tag{position:absolute;left:6px;bottom:6px;z-index:2;font-size:9px;font-weight:800;letter-spacing:.12em;padding:2px 6px;border-radius:99px;background:rgba(4,5,26,.8);color:#ffe28a;border:1px solid rgba(255,226,138,.5)}
.qslot.land .got{animation:qland .9s cubic-bezier(.2,1.4,.3,1)}
@keyframes qland{0%{transform:scale(1.35) rotate(-8deg);filter:brightness(2.4)}60%{transform:scale(.96) rotate(1deg);filter:brightness(1.3)}100%{transform:none;filter:none}}
@keyframes qpulse{50%{box-shadow:0 0 22px -2px rgba(255,210,110,.9)}}
.qnav{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:space-between;align-items:center;padding:0 12px 0 20px;z-index:3}
.qnav button{width:36px;height:36px;border-radius:50%;background:rgba(4,5,26,.7);border:1px solid rgba(255,226,138,.35);color:#ffe28a;font-size:18px;display:grid;place-items:center}
.qnav button:disabled{opacity:.25}
.qnav span{font-size:11px;letter-spacing:.2em;color:var(--dim)}
.qcover{position:absolute;inset:0;z-index:5;transform-origin:left center;transition:transform 1.1s cubic-bezier(.5,.05,.2,1),opacity 1.1s;cursor:pointer;
   background:radial-gradient(90% 60% at 50% 30%,rgba(185,140,255,.5),transparent 70%),linear-gradient(150deg,#2a1d7a,#120d45 50%,#08062a);
   box-shadow:inset 0 0 0 2px rgba(255,226,138,.55),inset 0 0 0 9px rgba(8,6,42,.9),inset 0 0 0 10px rgba(255,226,138,.3),inset 18px 0 24px -10px rgba(0,0,0,.8),0 20px 44px -12px #000,0 0 40px -6px rgba(139,98,255,.7);
   display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:30px}
.qcover img{width:62%;filter:drop-shadow(0 0 16px rgba(185,140,255,.8))}
.qcover .t{font-family:'Metal Mania',cursive;font-size:34px;color:#ffe28a;margin-top:10px;text-shadow:0 0 14px rgba(255,190,90,.6)}
.qcover .s{color:var(--dim);font-size:12px;letter-spacing:.3em;margin-top:6px}
.qcover .tapit{margin-top:22px;font-size:12px;letter-spacing:.25em;color:#fff;opacity:.8;animation:qblink 1.8s ease-in-out infinite}
@keyframes qblink{50%{opacity:.25}}
.qcover.open{transform:rotateY(-165deg);opacity:0;pointer-events:none}
.qactions{display:flex;gap:10px;margin:16px 0 0}
.qscan{flex:1;min-height:54px;padding:10px 16px;border-radius:16px;font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;letter-spacing:.03em;color:#ffeab8;text-shadow:0 1px 0 #1a0b3a,0 0 10px rgba(255,200,110,.45);background:var(--gb-fill);border:2px solid var(--gb-rim,#d9b25a);box-shadow:var(--gb-sh);display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .12s,box-shadow .12s,filter .12s}
.qscan:active{transform:translateY(3px);box-shadow:var(--gb-shp);filter:brightness(.88)}
.qscan svg{stroke:#ffe28a!important}
.qscan svg{width:22px;height:22px;stroke:#fff;fill:none;stroke-width:2}
.qword{padding:0 14px;border-radius:16px;border:1px solid var(--line);color:var(--text);background:rgba(10,12,48,.6);font-weight:700;font-size:13px}
.qdetail{margin-top:14px;padding:14px;border-radius:18px;background:linear-gradient(160deg,rgba(20,18,70,.85),rgba(8,7,30,.9));border:1px solid rgba(255,226,138,.25);box-shadow:0 0 24px -10px rgba(185,140,255,.6);display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:start;animation:qrise .45s ease-out}
@keyframes qrise{from{opacity:0;transform:translateY(10px)}}
.qdetail .art{aspect-ratio:5/7;border-radius:8px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,226,138,.5),0 0 16px -4px rgba(255,190,255,.6);position:relative}
.qdetail .art img{width:100%;height:100%;object-fit:cover}
.qdetail .art.lock{display:grid;place-items:center;background:rgba(0,0,0,.35);font-family:'Metal Mania',cursive;font-size:40px;color:rgba(185,140,255,.6)}
.qdetail .rar{display:inline-block;font-size:10px;font-weight:800;letter-spacing:.16em;padding:2px 8px;border-radius:99px;color:#1a1030;background:linear-gradient(90deg,#ffe28a,#ff9fe0)}
.qdetail h4{font-family:'Metal Mania',cursive;font-weight:400;font-size:26px;line-height:1;margin:6px 0 4px;color:#fff;text-shadow:0 0 10px rgba(185,140,255,.7)}
.qdetail .meta{color:var(--dim);font-size:13px;line-height:1.45}
.qdetail .lore{grid-column:1/-1;font-style:normal;font-weight:500;color:#fff4dc;font-size:15.5px;line-height:1.55;border-left:2px solid rgba(255,226,138,.5);padding-left:10px}
.qdetail .stats{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}
.qdetail .stats span{font-size:12px;padding:5px 9px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.qkey{margin-top:16px;padding:12px 14px;border-radius:16px;border:1px dashed rgba(185,140,255,.35);background:rgba(4,5,26,.5);font-size:13px;color:var(--dim)}
.qkey code{display:block;margin:6px 0 8px;font-family:'JetBrains Mono',monospace;font-size:14px;color:#fff;letter-spacing:.06em;word-break:break-all}
.qkey button{font-size:13px;color:var(--cyan);text-decoration:underline;margin-right:14px}
#qfx{position:fixed;inset:0;pointer-events:none;z-index:120}
/* HUD, level track, quest log, vault */
.qi{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
.qhud{position:relative;display:flex;gap:14px;align-items:center;margin:2px 0 10px;padding:14px;border-radius:18px;background:linear-gradient(150deg,rgba(28,20,90,.92),rgba(8,7,32,.95));border:1px solid rgba(255,226,138,.35);box-shadow:0 0 30px -10px rgba(185,140,255,.8),inset 0 1px 0 rgba(255,255,255,.08);overflow:hidden}
.qhud:before{content:"";position:absolute;inset:0;background:radial-gradient(60% 120% at 0% 0%,rgba(185,140,255,.25),transparent 60%);pointer-events:none}
.qcrest{position:relative;width:66px;height:74px;flex:none;display:grid;place-items:center}
.qcrest svg{position:absolute;inset:0;width:100%;height:100%}
.qcrest b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:30px;color:#ffe28a;text-shadow:0 0 12px rgba(255,190,90,.8);line-height:1;margin-top:-4px}
.qcrest small{position:absolute;bottom:9px;font-size:8px;letter-spacing:.2em;color:#fff;opacity:.8}
.qhud .mid{flex:1;min-width:0;position:relative}
.qhud .nm{font-family:'Metal Mania',cursive;font-size:24px;line-height:1.05;color:#fff;text-shadow:0 0 10px rgba(185,140,255,.8)}
.qhud .sub{font-size:11px;letter-spacing:.18em;color:var(--dim);text-transform:uppercase;margin:3px 0 8px}
.qxp{height:12px;border-radius:99px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);overflow:hidden;position:relative}
.qxp i{position:absolute;inset:0 auto 0 0;border-radius:99px;background:linear-gradient(90deg,#4257ff,#b98cff,#ff7fd6,#ffe28a);box-shadow:0 0 12px #b98cff;transition:width 1.2s cubic-bezier(.2,.9,.2,1)}
.qxp i:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:qshine 2.6s ease-in-out infinite}
.qhud .xpl{font-size:11.5px;color:#d9d6ff;margin-top:5px}
.qonl{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
.qstat{padding:9px 6px;border-radius:14px;background:rgba(6,8,34,.7);border:1px solid var(--line);text-align:center;cursor:pointer}
.qstat .qi{width:18px;height:18px;margin:0 auto 3px;display:block}
.qstat b{display:block;font-size:17px;color:#fff;line-height:1.1}
.qstat span{font-size:9.5px;letter-spacing:.14em;color:var(--dim);text-transform:uppercase}
.qstat.sd{border-color:rgba(255,226,138,.45);box-shadow:0 0 16px -8px rgba(255,210,110,.9)}
.qstat.sd .qi,.qstat.sd b{color:#ffe28a}
.qstat.cd .qi{color:#7cc4ff}.qstat.qs .qi{color:#ff9fe0}.qstat.vc .qi{color:#9dffd0}
.qtrack{margin:0 0 12px;padding:12px 10px 10px;border-radius:16px;background:rgba(6,8,34,.6);border:1px solid var(--line)}
.qtrack .hd{display:flex;justify-content:space-between;align-items:baseline;margin:0 4px 10px}
.qtrack .hd b{font-family:'Metal Mania',cursive;font-weight:400;font-size:18px;color:#ffe28a}
.qtrack .hd span{font-size:11px;color:var(--dim)}
.qnodes{position:relative;display:flex;justify-content:space-between;padding:0 2px 28px}
.qnodes .rail{position:absolute;left:16px;right:16px;top:15px;height:3px;border-radius:3px;background:rgba(255,255,255,.1)}
.qnodes .rail i{position:absolute;inset:0 auto 0 0;border-radius:3px;background:linear-gradient(90deg,#7cc4ff,#b98cff,#ffe28a);box-shadow:0 0 8px #b98cff}
.qn{position:relative;z-index:1;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#0d0b30;border:1.5px solid rgba(255,255,255,.2);color:var(--dim);cursor:pointer}
.qn.done{border-color:#b98cff;color:#fff;background:linear-gradient(150deg,#3a2a9a,#1a1460);box-shadow:0 0 10px -2px #b98cff}
.qn.next{border-color:#ffe28a;color:#ffe28a;animation:qpulse 1.6s ease-in-out infinite}
.qn.ms{width:36px;height:36px;margin-top:-3px;border-radius:50%;border-width:2px;border-color:rgba(255,226,138,.45);color:rgba(255,226,138,.7)}
.qn.ms .qi{width:18px;height:18px}
.qn.ms.done{background:radial-gradient(circle at 50% 35%,#8a6a18,#3a2a08);border-color:#ffe28a;color:#ffe28a;box-shadow:0 0 14px -2px #ffd36e}
.qn.ms.next{border-color:#ffe28a;color:#ffe28a}
.qn .lb{position:absolute;top:42px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:9.5px;font-weight:700;letter-spacing:.06em;color:#ffe28a}
.qsec{margin-top:16px;padding:14px;border-radius:18px;background:linear-gradient(160deg,rgba(20,18,70,.85),rgba(8,7,30,.92));border:1px solid rgba(255,226,138,.25)}
.qsec h3{display:flex;align-items:center;gap:8px;font-family:'Metal Mania',cursive;font-weight:400;font-size:24px;color:#ffe28a;margin:0 0 4px;text-shadow:0 0 12px rgba(255,190,90,.5)}
.qsec h3 .qi{width:24px;height:24px}
.qsec .lead{font-size:12.5px;color:var(--dim);margin-bottom:10px}
.qquest{display:flex;gap:12px;align-items:center;padding:10px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);margin-top:8px}
.qquest .ib{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:none;background:rgba(185,140,255,.12);border:1px solid rgba(185,140,255,.35);color:#cdb8ff}
.qquest .ib .qi{width:22px;height:22px}
.qquest.done .ib{background:rgba(255,226,138,.14);border-color:rgba(255,226,138,.55);color:#ffe28a;box-shadow:0 0 12px -4px #ffd36e}
.qquest .tx{flex:1;min-width:0}
.qquest .t{font-weight:800;font-size:14px;color:#fff;display:flex;align-items:center;gap:6px}
.qquest .t .qi{width:14px;height:14px;color:#9dffd0;stroke-width:2.6}
.qquest .d{font-size:12px;color:var(--dim);margin:1px 0 6px}
.qquest .pb{height:6px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}
.qquest .pb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#7cc4ff,#b98cff)}
.qquest.done .pb i{background:linear-gradient(90deg,#ffe28a,#ff9fe0)}
.qquest .rw{font-size:10.5px;font-weight:700;color:#ffe28a;margin-top:4px;letter-spacing:.03em}
.qquest .ct{font-size:12px;font-weight:800;color:#fff;align-self:flex-start;white-space:nowrap}
.qquest.done{opacity:.8}
.qlogtabs{display:flex;gap:6px;margin:12px 0 2px}
.si{display:inline-block;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
.qstat .si{width:34px;height:34px;margin:-4px auto 1px;display:block;animation:qbob 3.4s ease-in-out infinite}
.qstat:nth-child(2) .si{animation-delay:-.8s}.qstat:nth-child(3) .si{animation-delay:-1.6s}.qstat:nth-child(4) .si{animation-delay:-2.4s}
#qhudbar .st .si{width:24px;height:24px;margin:-4px 0}
#qhudbar .st.bg span{color:#c8b8ff}
@media (max-width:370px){#qhudbar .st{font-size:13px!important;gap:2px!important}#qhudbar .st .si{width:20px!important;height:20px!important}}
.qsec h3 .si.h{width:34px;height:34px;margin:-8px 2px -8px 0;vertical-align:middle}
.qbal .si{width:28px;height:28px;margin:-6px 4px -6px 0;vertical-align:middle}
.qstampbtn .sib{background:none!important;width:46px!important;height:46px!important}.qstampbtn .sib .si{width:46px;height:46px}
.qmodal .si.big{width:110px;height:110px}
.qyq .scan .si{width:34px;height:34px;margin:-8px 0 -8px -6px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
.qn.ms{background:none!important;border:none!important;box-shadow:none!important;overflow:visible}
.qn.ms .msb{width:46px;height:46px;object-fit:contain;filter:grayscale(.75) brightness(.6) drop-shadow(0 2px 4px rgba(0,0,0,.5));transition:filter .4s,transform .3s}
.qn.ms.next .msb{filter:grayscale(.3) brightness(.85) drop-shadow(0 0 8px rgba(255,226,138,.5));animation:qbob 2.6s ease-in-out infinite}
.qn.ms.done .msb{filter:drop-shadow(0 0 8px rgba(255,226,138,.6));transform:scale(1.06)}
.qn.lvs{width:34px;height:34px;background:none!important;border:none!important;box-shadow:none!important;animation:none}
.qn.lvs img{position:absolute;inset:-3px;width:40px;height:40px;object-fit:contain;filter:grayscale(.8) brightness(.55) drop-shadow(0 2px 3px rgba(0,0,0,.5));transition:filter .4s,transform .3s}
.qn.lvs span{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:17px;color:rgba(255,255,255,.55);text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.8)}
.qn.lvs.done img{filter:drop-shadow(0 0 6px rgba(185,140,255,.6))}.qn.lvs.done span{color:#fff}
.qn.lvs.next img{filter:grayscale(.2) brightness(.9) drop-shadow(0 0 8px rgba(255,226,138,.6));animation:qbob 2.4s ease-in-out infinite}.qn.lvs.next span{color:#ffe28a}
#qhudbar .cr.lvc{width:38px;height:38px}.qyq .cr.lvc{width:56px;height:56px}
.cr.lvc img{position:absolute;inset:-6%;width:112%;height:112%;object-fit:contain;filter:drop-shadow(0 2px 5px rgba(0,0,0,.55))}
.cr.lvc b{text-shadow:0 1px 2px #000,0 0 8px rgba(0,0,0,.9),0 0 10px rgba(255,190,90,.6)!important}
.qyq .open{display:flex;align-items:center;gap:6px;text-align:left;line-height:1.1}.qyq .open .bk{width:38px;height:38px;margin:-6px -2px -6px -8px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
.qdeckrow .draw{display:flex;align-items:center;gap:5px}.qdeckrow .draw img{width:30px;height:30px;margin:-8px 0 -8px -6px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
.qshelf{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:10px 0 12px;padding:10px;border-radius:14px;background:rgba(0,0,0,.25);border:1px solid rgba(255,226,138,.15)}
.qshelf img{width:100%;aspect-ratio:1;filter:grayscale(1) brightness(.35);opacity:.7;transition:transform .2s;cursor:pointer}
.qshelf img.on{filter:none;opacity:1;animation:qpop .6s cubic-bezier(.3,1.8,.5,1) both}
.qshelf img:active{transform:scale(.9)}
.qstampbtn{display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:12px;border-radius:14px;background:linear-gradient(100deg,rgba(255,111,181,.18),rgba(255,226,138,.14));border:1px dashed rgba(255,226,138,.55);color:#fff}
.qstampbtn span{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:rgba(255,226,138,.18);color:#ffe28a;flex:none}
.qstampbtn span .qi{width:20px;height:20px}
.qstampbtn b{display:block;font-size:14px}.qstampbtn small{color:var(--dim);font-size:12px}
.qq2list{margin-top:6px}
.qq2{display:flex;gap:12px;align-items:center;padding:8px 10px 8px 6px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);margin-top:8px;cursor:pointer}
.qq2 .bd{position:relative;width:64px;height:64px;flex:none}
.qq2 .bd img{width:100%;height:100%;filter:grayscale(.85) brightness(.5);transition:filter .3s}
.qq2.done .bd img{filter:none;animation:qwob 4s ease-in-out infinite}
.qq2 .lk{position:absolute;right:-2px;bottom:-2px;width:22px;height:22px;border-radius:50%;background:#0b0a2c;border:1px solid rgba(255,255,255,.2);display:grid;place-items:center;color:var(--dim)}
.qq2 .lk .qi{width:12px;height:12px}
.qq2 .tx{flex:1;min-width:0;position:relative}
.qq2 .t{font-weight:800;font-size:14px}
.qq2 .d{font-size:12px;color:var(--dim);margin:1px 0 5px}
.qq2 .pb{height:6px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden;margin-right:38px}
.qq2 .pb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#7cc4ff,#b98cff)}
.qq2 .ct{position:absolute;right:0;bottom:16px;font-size:11px;font-weight:800}
.qq2 .rw{font-size:10.5px;font-weight:800;color:#b9a6ff;margin-top:4px;letter-spacing:.04em}
.qq2.k-stamp .rw{color:#ff9fd0}.qq2.done .rw{color:#9dffd0}
.qq2.done{background:rgba(255,226,138,.05);border-color:rgba(255,226,138,.22)}
@keyframes qwob{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.qbadgebig{width:170px;height:170px;margin:0 auto 6px}.qbadgebig img{width:100%;height:100%;filter:grayscale(.85) brightness(.55)}
.qbadgebig.on img{filter:drop-shadow(0 0 18px rgba(255,226,138,.45));animation:qwob 4s ease-in-out infinite}
.qnosig{margin:8px 0;padding:14px;border-radius:14px;background:rgba(0,0,0,.3);border:1px solid rgba(255,226,138,.25);text-align:center}
.qnosig p{margin:0 0 10px;font-size:14px;line-height:1.45;color:#fff}
.qcode{font-family:ui-monospace,Menlo,monospace;font-size:40px;font-weight:800;letter-spacing:.25em;text-align:center;color:#ffe28a;padding:14px;border-radius:14px;background:rgba(0,0,0,.35);border:1px dashed rgba(255,226,138,.5);margin:8px 0;text-shadow:0 0 14px rgba(255,200,90,.5)}
.qstamplist{display:grid;gap:6px;text-align:left}
.qstamplist div{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--dim)}
.qstamplist img{width:34px;height:34px;filter:grayscale(.9) brightness(.5)}
.qstamplist div.on{color:#9dffd0;font-weight:700}.qstamplist div.on img{filter:none}
.sqbtns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.sqbtns button{display:flex;align-items:center;gap:8px;padding:8px;border-radius:12px;border:1px solid var(--line);color:#fff;font-size:12.5px;font-weight:700;text-align:left}
.sqbtns button img{width:36px;height:36px}
.sqbtns button.has{opacity:.45}.sqbtns button.sel{border-color:#ffe28a;background:rgba(255,226,138,.12)}
.qlogtabs button{flex:1;padding:8px;border-radius:10px;font-size:12px;font-weight:800;letter-spacing:.1em;color:var(--dim);border:1px solid var(--line)}
.qlogtabs button.on{color:#1a1030;background:linear-gradient(90deg,#ffe28a,#ff9fe0);border-color:transparent}
.qbal{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--dim);margin-bottom:10px}
.qbal b{font-size:22px;color:#ffe28a;text-shadow:0 0 10px rgba(255,200,90,.6)}
.qneed{margin-left:auto;padding:6px 11px;border-radius:99px;border:1.5px solid rgba(255,226,138,.65);background:rgba(255,226,138,.1);color:#ffe28a;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;animation:qneedglow 2.4s ease-in-out infinite}
.qneed.on{background:#ffe28a;color:#1a1030;animation:none}
@keyframes qneedglow{50%{box-shadow:0 0 14px rgba(255,226,138,.5)}}
.qneedbox{display:flex;flex-direction:column;gap:8px;margin:-2px 0 12px;padding:10px;border-radius:14px;border:1px dashed rgba(255,226,138,.4);background:rgba(10,8,34,.55)}
.qneedt{font-family:'Metal Mania',cursive;font-size:17px;color:#ffe28a;margin:0 2px}
.qnw{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:rgba(30,22,70,.55);color:#fff;font:inherit;text-align:left;cursor:pointer}
.qnw:active{transform:scale(.985)}.qnw img{width:38px;height:38px;flex:none}
.qnw span{flex:1;min-width:0}.qnw b{display:block;font-size:14px}.qnw small{display:block;font-size:12px;color:#d6ccf5;line-height:1.3}
.qnw em{flex:none;font-style:normal;font-weight:800;color:#ffe28a;font-size:14px}

.qneedbox.lit{animation:qneedbox 1.6s ease-out}
.qneedbox.lit .qnw{animation:qnwlit 1.7s ease-out both}
.qneedbox.lit .qnw:nth-of-type(2){animation-delay:.18s}.qneedbox.lit .qnw:nth-of-type(3){animation-delay:.36s}
@keyframes qneedbox{0%{border-color:#ffe28a;box-shadow:0 0 26px rgba(255,226,138,.45)}100%{box-shadow:none}}
@keyframes qnwlit{0%{opacity:0;transform:translateY(6px)}18%{opacity:1;transform:none;border-color:#ffe28a;background:rgba(255,226,138,.18);box-shadow:0 0 18px rgba(255,226,138,.55)}
  55%{border-color:#ffe28a;background:rgba(255,226,138,.12);box-shadow:0 0 14px rgba(255,226,138,.4)}100%{border-color:rgba(255,255,255,.12);background:rgba(30,22,70,.55);box-shadow:none}}
@media (prefers-reduced-motion: reduce){.qneedbox.lit,.qneedbox.lit .qnw{animation:none}}
@media (prefers-reduced-motion: reduce){.qneed{animation:none}}

.qbal .qi{color:#ffe28a;width:22px;height:22px}
.qitems{display:grid;gap:10px}
.qitem{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08)}
.qitem .ib{width:48px;height:48px;border-radius:12px;display:grid;place-items:center;flex:none;background:rgba(255,226,138,.1);border:1px solid rgba(255,226,138,.4);color:#ffe28a}
.qitem .ib .qi{width:26px;height:26px}
.qitem .pic{position:relative;width:64px;height:64px;border-radius:14px;flex:none;overflow:hidden;background:#0d0b30;box-shadow:0 0 0 1px color-mix(in srgb,var(--qc,#ffe28a) 55%,transparent),0 0 14px -4px var(--qc,#ffe28a);cursor:zoom-in}
.qitem .pic img{width:100%;height:100%;object-fit:cover;display:block}
.qitem .pic img.contain{object-fit:contain;padding:6px}
.qitem .pic .badge{position:absolute;right:3px;bottom:3px;width:22px;height:22px;border-radius:7px;display:grid;place-items:center;background:rgba(6,5,26,.85);color:var(--qc,#ffe28a);border:1px solid color-mix(in srgb,var(--qc,#ffe28a) 60%,transparent)}
.qitem .pic .badge .qi{width:14px;height:14px}
.qitem.locked .pic img{filter:saturate(.55) brightness(.75)}
.qmodal .vimg{width:150px;height:150px;margin:0 auto 6px;border-radius:18px;overflow:hidden;background:#0d0b30;box-shadow:0 0 0 1px rgba(255,226,138,.5),0 0 24px -6px #ffd36e}
.qmodal .vimg img{width:100%;height:100%;object-fit:cover}
.qmodal .vimg img.contain{object-fit:contain;padding:10px}
.qitem .tx{flex:1;min-width:0}
.qitem .t{font-weight:800;color:#fff;font-size:14.5px}
.qitem .d{font-size:12px;color:var(--dim);margin-top:2px}
.qitem .need{font-size:11px;color:#ff9fe0;margin-top:3px}
.qitem button{padding:9px 12px;border-radius:12px;font-weight:800;font-size:13px;white-space:nowrap;display:flex;align-items:center;gap:5px}
.qitem button .qi{width:15px;height:15px}
.qitem button.can{background:var(--galaxy);background-size:200% 100%;animation:drift 6s linear infinite;color:#fff;box-shadow:0 0 16px -4px #b98cff}
.qitem button.no{border:1px solid var(--line);color:var(--dim)}
.qitem.locked .ib{color:var(--dim);border-color:var(--line);background:rgba(255,255,255,.03)}
.qvouchers{margin-top:12px}
.qvouchers .v{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px dashed rgba(255,226,138,.45);margin-top:8px;cursor:pointer}
.qvouchers .v code{font-family:'JetBrains Mono',monospace;color:#fff;font-size:14px;letter-spacing:.06em}
.qvouchers .v small{display:block;color:var(--dim);font-size:11.5px}
.qvouchers .v .st{font-size:11px;font-weight:800;letter-spacing:.1em;padding:3px 8px;border-radius:99px;background:rgba(157,255,208,.14);color:#9dffd0}
.qvouchers .v.used{opacity:.5;border-style:solid}
.qvouchers .v.used .st{background:rgba(255,255,255,.08);color:var(--dim)}
.qfloat{position:fixed;z-index:126;pointer-events:none;font-family:'Metal Mania',cursive;font-size:34px;color:#ffe28a;text-shadow:0 0 14px rgba(255,190,90,.9),0 2px 0 #3a2a08;animation:qfloat 1.6s ease-out forwards}
@keyframes qfloat{0%{transform:translate(-50%,0) scale(.6);opacity:0}15%{transform:translate(-50%,-10px) scale(1.15);opacity:1}100%{transform:translate(-50%,-90px) scale(1);opacity:0}}
.qlvlup{position:fixed;left:50%;top:22%;z-index:127;transform:translateX(-50%);text-align:center;pointer-events:none;animation:qlvl 2.8s ease-out forwards}
.qlvlup b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:52px;line-height:1;background:linear-gradient(90deg,#ffe28a,#ff9fe0,#b98cff);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 16px rgba(255,190,140,.8))}
.qlvlup span{display:inline-block;margin-top:8px;padding:6px 14px;border-radius:99px;background:rgba(4,5,26,.85);border:1px solid rgba(255,226,138,.5);color:#fff;font-size:13px;font-weight:700}
@keyframes qlvl{0%{opacity:0;transform:translateX(-50%) scale(.5)}12%{opacity:1;transform:translateX(-50%) scale(1.12)}22%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-30px)}}
/* colorful animated quest icons */
.qquest .ib{color:var(--qc);border-color:color-mix(in srgb,var(--qc) 55%,transparent);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--qc) 28%,transparent),color-mix(in srgb,var(--qc) 8%,transparent));position:relative;overflow:hidden;animation:qglow 2.8s ease-in-out infinite}
.qquest .ib .qi{filter:drop-shadow(0 0 6px color-mix(in srgb,var(--qc) 80%,transparent))}
@keyframes qglow{0%,100%{box-shadow:0 0 0 0 transparent}50%{box-shadow:0 0 16px -2px color-mix(in srgb,var(--qc) 70%,transparent)}}
.qquest .pb i{background:linear-gradient(90deg,color-mix(in srgb,var(--qc) 60%,#4257ff),var(--qc))}
.qquest .rw{color:var(--qc)}
.qquest.done{opacity:1}
.qquest.done .ib{color:var(--qc);border-color:var(--qc);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--qc) 45%,transparent),color-mix(in srgb,var(--qc) 15%,transparent));box-shadow:0 0 14px -3px var(--qc);animation:none}
.qquest.done .ib:after{content:"";position:absolute;inset:-30%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.65) 50%,transparent 60%);transform:translateX(-80%);animation:qsweep 3.2s ease-in-out infinite}
@keyframes qsweep{0%,55%{transform:translateX(-80%)}100%{transform:translateX(80%)}}
.qquest.done .pb i{background:linear-gradient(90deg,var(--qc),#fff)}
.qquest.done .t .qi{color:#9dffd0;animation:qpop .6s cubic-bezier(.3,1.8,.5,1) both}
@keyframes qpop{0%{transform:scale(0) rotate(-30deg)}100%{transform:scale(1) rotate(0)}}
.qitem .ib{color:var(--qc);border-color:color-mix(in srgb,var(--qc) 55%,transparent);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--qc) 25%,transparent),transparent)}
.qitem.can .ib{animation:qglow 2.4s ease-in-out infinite}
.qitem.can .ib .qi{animation:qbob 2.4s ease-in-out infinite}
@keyframes qbob{50%{transform:translateY(-3px) rotate(-4deg)}}
.qstat .si,.qstat .qi{animation:qbob 3.4s ease-in-out infinite}
.qstat:nth-child(2) .qi{animation-delay:-.8s}.qstat:nth-child(3) .qi{animation-delay:-1.6s}.qstat:nth-child(4) .qi{animation-delay:-2.4s}
.qstat .qi{filter:drop-shadow(0 0 6px currentColor)}
/* persistent HUD bar (every tab) */
#qhudbar{position:relative;z-index:3;margin:0 16px 8px;padding:6px 12px 8px 6px;border-radius:16px;background:linear-gradient(150deg,rgba(28,20,90,.88),rgba(8,7,32,.9));border:1px solid rgba(255,226,138,.3);box-shadow:0 0 22px -12px rgba(185,140,255,.9);display:flex;align-items:center;gap:10px;cursor:pointer;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
#qhudbar[hidden]{display:none}
#qhudbar .cr{position:relative;width:32px;height:36px;flex:none;display:grid;place-items:center}
#qhudbar .cr svg{position:absolute;inset:0;width:100%;height:100%}
#qhudbar .cr b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:16px;color:#ffe28a;text-shadow:0 0 8px rgba(255,190,90,.8);margin-top:-2px}
#qhudbar .md{flex:1;min-width:0}
#qhudbar .st.cur{flex-direction:column;align-items:center;gap:1px;line-height:1}
#qhudbar .st.cur .cv{display:flex;align-items:center;gap:3px}
#qhudbar .st.cur small{font-size:8.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;text-align:center;color:var(--dim);line-height:1.15}
#qhudbar .st.cur small i{font-style:normal;font-weight:600;text-transform:none;letter-spacing:0;font-size:9px;opacity:.85}
#qhudbar .st.sd small{color:#ffe28a}#qhudbar .st.msh small{color:#d9b8ff}
#qhudbar .hbst em{font-style:normal;font-weight:600;font-size:10px;color:var(--dim);margin-left:2px}
#qhudbar .st.cur{min-width:62px}
#qhudbar .md{overflow:hidden}
@media (max-width:380px){#qhudbar .st.cur{min-width:54px}#qhudbar .st.cur small{font-size:7.5px}#qhudbar .st.cur small i{font-size:8px}
 #qhudbar .hbst{gap:5px;font-size:10.5px}#qhudbar .hbst em{font-size:9px;margin-left:1px}#qhudbar .hbst .si{width:14px!important;height:14px!important}
 #qhudbar .go{display:none}#qhudbar .cr.lvc{width:34px!important;height:34px!important}#qhudbar{gap:6px!important}}
#qhudbar .st.cur .cv .si{width:20px!important;height:20px!important}
#qhudbar .ttrow{display:flex;align-items:center;gap:7px;min-width:0}
#qhudbar .ttrow .tt{flex:0 1 auto;min-width:0}
#qhudbar .hbst{display:flex;align-items:center;gap:8px;flex:none;font-size:11.5px;font-weight:800;margin-top:4px}
#qhudbar .hbst>span{display:flex;align-items:center;gap:2px}
#qhudbar .hbst .si{width:16px!important;height:16px!important;margin:-3px 1px -3px 0!important}
#qhudbar .hbst #qbBadges{color:#c8b8ff}#qhudbar .hbst #qbCards{color:#c6ff4a}
#qhudbar .tt{font-family:'Metal Mania',cursive;font-size:16px;line-height:1;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 8px rgba(185,140,255,.8)}
#qhudbar .xl{height:4px;border-radius:9px;background:rgba(255,255,255,.1);margin-top:6px;overflow:hidden;position:relative}
#qhudbar .xl i{position:absolute;inset:0 auto 0 0;border-radius:9px;background:linear-gradient(90deg,#4257ff,#b98cff,#ff7fd6,#ffe28a);box-shadow:0 0 8px #b98cff;transition:width 1s cubic-bezier(.2,.9,.2,1)}
#qhudbar .st{display:flex;align-items:center;gap:4px;font-weight:800;font-size:14px;white-space:nowrap}
#qhudbar .st .qi{width:16px;height:16px}
#qhudbar .sd{color:#ffe28a}#qhudbar .cd{color:#7cc4ff}
#qhudbar .sd .qi,#qhudbar .cd .qi{filter:drop-shadow(0 0 5px currentColor)}
#qhudbar .go{color:#ffe28a;font-size:18px;margin-left:-2px}
#qhudbar .bump{animation:qbump .7s cubic-bezier(.3,1.6,.5,1)}
@keyframes qbump{0%{transform:scale(1)}40%{transform:scale(1.35);text-shadow:0 0 14px currentColor}100%{transform:scale(1)}}
/* home: Your Quest card */
.qyq{padding:14px;border-color:rgba(255,226,138,.35);background:radial-gradient(120% 100% at 0% 0%,rgba(185,140,255,.25),transparent 60%),var(--panel);box-shadow:0 0 26px -12px rgba(255,200,110,.7)}
.qyq .tp{display:flex;align-items:center;gap:12px}
.qyq .cr{position:relative;width:48px;height:54px;flex:none;display:grid;place-items:center}
.qyq .cr svg{position:absolute;inset:0;width:100%;height:100%}
.qyq .cr b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.8);margin-top:-3px}
.qyq .lbl{font-size:11px;letter-spacing:.24em;color:#ffe28a;font-weight:700}
.qyq .nm{font-family:'Metal Mania',cursive;font-size:24px;line-height:1.05;color:#fff}
.qyq .nx{font-size:13px;color:#d9d6ff;margin:10px 0 6px}
.qyq .nx b{color:#ffe28a}
.qyq .bar{height:8px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}
.qyq .bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#4257ff,#b98cff,#ff7fd6,#ffe28a);box-shadow:0 0 10px #b98cff}
.qyq .acts{display:flex;gap:8px;margin-top:12px}
.qyq .scan{flex:1;min-height:52px;padding:10px 14px;border-radius:14px;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;letter-spacing:.03em;color:#ffeab8;text-shadow:0 1px 0 #1a0b3a,0 0 10px rgba(255,200,110,.45);background:var(--gb-fill);border:2px solid var(--gb-rim,#d9b25a);box-shadow:var(--gb-sh);display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .12s,box-shadow .12s,filter .12s}
.qyq .scan:active{transform:translateY(3px);box-shadow:var(--gb-shp);filter:brightness(.88)}
.qyq .scan svg{width:20px;height:20px;stroke:#fff;fill:none;stroke-width:2}
.qyq .open{padding:0 14px;border-radius:14px;border:1px solid rgba(255,226,138,.4);color:#ffe28a;font-weight:800;font-size:13px}
/* Quest Book panels as die-cut stickers (frames in img/frames) */
.qhud,.qtrack,.qstat{border-style:solid!important;border-color:transparent!important;border-image-repeat:round!important;background:none!important;box-shadow:none!important;border-radius:0!important}
.qhud:before{display:none!important}
.qhud{border-width:18px!important;border-image-source:url(img/frames/qhud.webp)!important;border-image-slice:66 fill!important;padding:2px 4px!important;margin-left:-6px;margin-right:-6px}
.qtrack{border-width:17px!important;border-image-source:url(img/frames/qtrack.webp)!important;border-image-slice:64 fill!important;padding:4px 0 0!important;margin-left:-6px;margin-right:-6px}
.qstat{border-width:11px!important;border-image-slice:44 fill!important;padding:2px 0 4px!important}
.qstat:nth-child(1){border-image-source:url(img/frames/st1.webp)!important}.qstat:nth-child(2){border-image-source:url(img/frames/st2.webp)!important}
.qstat:nth-child(3){border-image-source:url(img/frames/st3.webp)!important}.qstat:nth-child(4){border-image-source:url(img/frames/st4.webp)!important}
.qonl{gap:4px!important;margin-left:-4px;margin-right:-4px}
.qcrest.lvc2{position:relative;width:74px;height:74px;flex:none;display:grid;place-items:center}
.qcrest.lvc2 img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 10px rgba(185,140,255,.55))}
.qcrest.lvc2 b,.qcrest.lvc2 span{position:relative;z-index:1}
.qcrest.lvc2 b{font-family:'Metal Mania',cursive;font-weight:400;font-size:30px;line-height:1;color:#ffe28a;text-shadow:0 1px 2px #000,0 0 10px rgba(0,0,0,.9)}
.qcrest.lvc2 small,.qcrest.lvc2 .lvl,.qcrest.lvc2 i{display:none}
.qhud .si.in{width:16px;height:16px;margin:-3px 3px -3px 0;vertical-align:middle}
.qhud .nxb{width:22px;height:22px;vertical-align:middle;margin:-5px 5px -4px 0;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}
.qhud .qxp{height:11px!important;border-radius:7px!important;background:#120e2c!important;box-shadow:inset 0 0 0 2px #34162a,0 0 0 2px rgba(230,170,60,.75)!important;overflow:hidden}
.qhud .qxp i{border-radius:7px!important;background:repeating-linear-gradient(-45deg,#b98cff 0 6px,#d9c2ff 6px 12px)!important;box-shadow:inset 0 0 0 2px rgba(52,22,42,.45)!important}
/* level track: equal slots, centered numbers, glow */
.qtrack .qnodes{display:grid!important;grid-template-columns:repeat(10,minmax(0,1fr));justify-items:center;align-items:center;padding:4px 0 26px}
.qtrack .qnodes .rail{left:5%;right:5%;top:19px}
.qtrack .qn.lvs,.qtrack .qn.ms{width:30px!important;height:30px!important;margin:0!important;display:grid;place-items:center}
.qtrack .qn.lvs img{inset:-3px;width:36px;height:36px;filter:grayscale(.55) brightness(.62) drop-shadow(0 0 4px color-mix(in srgb,var(--lc) 45%,transparent))}
.qtrack .qn.lvs span{display:block;width:100%;text-align:center;line-height:1;margin-top:1px;font-size:15px}
.qtrack .qn.lvs.done img{filter:drop-shadow(0 0 7px var(--lc)) drop-shadow(0 0 2px var(--lc))}
.qtrack .qn.lvs.next img{filter:brightness(.95) drop-shadow(0 0 9px var(--lc));animation:qglowpulse 1.8s ease-in-out infinite}
.qtrack .qn.ms .msb{width:38px!important;height:38px!important;filter:grayscale(.55) brightness(.62) drop-shadow(0 0 4px rgba(255,226,138,.35))}
.qtrack .qn.ms.done .msb{filter:drop-shadow(0 0 8px rgba(255,226,138,.8))}
.qtrack .qn.ms.next .msb{filter:brightness(.95) drop-shadow(0 0 9px rgba(255,226,138,.8))}
.qtrack .qn .lb{top:38px;font-size:9px}
/* ================= THE NYTE QUEST BOOK ================= */
.qbook{filter:drop-shadow(0 22px 30px rgba(0,0,0,.6))}
/* leather grain used by covers */
.qcover{--leatherA:#3a2a8a;--leatherB:#14104a;--trim:#ffe28a;--metal:linear-gradient(145deg,#fff3c4,#d9a441 45%,#8a5a12 70%,#f2c86a);
  background:
   radial-gradient(80% 55% at 50% 32%,rgba(185,140,255,.35),transparent 70%),
   url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"),
   linear-gradient(150deg,var(--leatherA),var(--leatherB) 60%,#06041c)!important;
  box-shadow:inset 0 0 0 3px rgba(0,0,0,.35),inset 0 0 60px rgba(0,0,0,.55),inset 20px 0 26px -12px rgba(0,0,0,.85),0 0 40px -8px rgba(139,98,255,.6)!important;overflow:hidden}
.qcover::before{content:"";position:absolute;inset:14px 14px 14px 26px;border-radius:6px 12px 12px 6px;border:2px dashed color-mix(in srgb,var(--trim) 70%,transparent);pointer-events:none;box-shadow:0 0 0 5px rgba(0,0,0,.18)}
.qcover::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.07) 45%,transparent 60%)}
.qcover .spine{position:absolute;left:0;top:0;bottom:0;width:20px;background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(255,255,255,.06) 60%,rgba(0,0,0,.4));border-right:1px solid rgba(255,226,138,.25)}
.qcover .spine::before,.qcover .spine::after{content:"";position:absolute;left:3px;right:3px;height:10px;border-radius:3px;background:var(--metal);box-shadow:0 1px 2px #000}
.qcover .spine::before{top:18%}.qcover .spine::after{bottom:18%}
.qcover .cg{position:absolute;width:46px;height:46px;background:var(--metal);box-shadow:0 2px 4px rgba(0,0,0,.6),inset 0 0 0 1px rgba(0,0,0,.25);z-index:1}
.qcover .cg::after{content:"";position:absolute;width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff7d6,#8a5a12);box-shadow:0 1px 1px #000}
.qcover .cg.tl{left:20px;top:0;clip-path:polygon(0 0,100% 0,0 100%)}.qcover .cg.tl::after{left:8px;top:8px}
.qcover .cg.tr{right:0;top:0;clip-path:polygon(0 0,100% 0,100% 100%)}.qcover .cg.tr::after{right:8px;top:8px}
.qcover .cg.bl{left:20px;bottom:0;clip-path:polygon(0 0,0 100%,100% 100%)}.qcover .cg.bl::after{left:8px;bottom:8px}
.qcover .cg.br{right:0;bottom:0;clip-path:polygon(100% 0,0 100%,100% 100%)}.qcover .cg.br::after{right:8px;bottom:8px}
.qcover .clasp{position:absolute;right:-2px;top:50%;width:46px;height:58px;transform:translateY(-50%);border-radius:10px 0 0 10px;background:linear-gradient(90deg,#2a1a10,#4a2f1a 40%,#2a1a10);box-shadow:-3px 0 8px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,226,138,.3);z-index:2;display:grid;place-items:center}
.qcover .clasp::before{content:"";position:absolute;inset:6px 6px 6px 8px;border-radius:7px;border:1.5px dashed rgba(255,226,138,.45)}
.qcover .clasp b{width:22px;height:22px;border-radius:50%;background:var(--metal);box-shadow:0 2px 3px #000;display:grid;place-items:center}
.qcover .clasp b::after{content:"";width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#b98cff 40%,#3a1a8a);box-shadow:0 0 6px #b98cff}
.qcover .emb{width:64%;padding:12px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.35),transparent 70%);position:relative;z-index:1}
.qcover .emb img{width:100%!important;filter:drop-shadow(0 2px 0 rgba(0,0,0,.6)) drop-shadow(0 0 14px rgba(185,140,255,.7))!important}
.qcover .t,.qcover .s,.qcover .cnt,.qcover .tapit{position:relative;z-index:1}
.qcover .cnt{margin-top:8px;font-size:10px;font-weight:800;letter-spacing:.3em;color:var(--trim);opacity:.85}
/* cover skins from the Moonshard shop */
.qbook[data-cover="blood"] .qcover{--leatherA:#8a1530;--leatherB:#2a0410;--trim:#d9dde8;--metal:linear-gradient(145deg,#ffffff,#9aa0b0 45%,#4a4e5a 70%,#dfe3ec)}
.qbook[data-cover="blood"] .qcover .clasp b::after{background:radial-gradient(circle at 35% 30%,#fff,#ff4d6d 40%,#5a0a1c);box-shadow:0 0 6px #ff4d6d}
.qbook[data-cover="bone"] .qcover{--leatherA:#e9dfc6;--leatherB:#a8977a;--trim:#8a5a12}
.qbook[data-cover="bone"] .qcover .t{color:#4a2f10!important;text-shadow:0 1px 0 rgba(255,255,255,.4)!important}.qbook[data-cover="bone"] .qcover .s{color:#5a4630!important}
.qbook[data-cover="neon"] .qcover{--leatherA:#0c0a18;--leatherB:#050409;--trim:#3dffb0;--metal:linear-gradient(145deg,#3dffb0,#0f7a5a)}
.qbook[data-cover="neon"] .qcover::before{box-shadow:0 0 12px #3dffb0,inset 0 0 12px #ff3df2;border-style:solid}
.qbook[data-cover="neon"] .qcover .t{color:#3dffb0!important;text-shadow:0 0 12px #3dffb0,0 0 24px #ff3df2!important;animation:qneon 3s ease-in-out infinite}
@keyframes qneon{50%{opacity:.82}53%{opacity:.4}56%{opacity:.9}}
.qbook[data-cover="gold"] .qcover{--leatherA:#e8b84a;--leatherB:#6a4a10;--trim:#fff3c4}
.qbook[data-cover="gold"] .qcover .t{color:#fff8df!important;text-shadow:0 2px 0 #6a4a10,0 0 14px rgba(255,240,180,.8)!important}
/* pages: gilded edges, ribbon, star map */
.qbookin .edges{position:absolute;top:6px;bottom:6px;right:-7px;width:9px;border-radius:0 6px 6px 0;background:repeating-linear-gradient(180deg,#f2d27a 0 1px,#b8862a 1px 3px);box-shadow:2px 0 4px rgba(0,0,0,.6);z-index:0}
.qbookin .ribbon{position:absolute;top:calc(100% - 14px);right:64px;width:16px;height:52px;z-index:0;pointer-events:none;background:linear-gradient(90deg,#5a0a2c,#a8204e 50%,#5a0a2c);clip-path:polygon(0 0,100% 0,100% 100%,50% 94%,0 100%);box-shadow:0 2px 6px rgba(0,0,0,.6);opacity:.95}
.qpage{background:
   url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'%3E%3Cg fill='none' stroke='%23ffe28a' stroke-opacity='.07'%3E%3Ccircle cx='150' cy='150' r='120'/%3E%3Ccircle cx='150' cy='150' r='80'/%3E%3Cpath d='M150 10v280M10 150h280M51 51l198 198M249 51L51 249'/%3E%3C/g%3E%3C/svg%3E") center/88% no-repeat,
   radial-gradient(120% 90% at 70% 0%,rgba(150,120,255,.2),transparent 60%),
   linear-gradient(160deg,#151348,#0b0a2c 55%,#07061c)!important}
/* sleeves */
.qslot .slv{position:absolute;inset:-4px;border-radius:12px;z-index:3;pointer-events:none;border:1.5px solid rgba(255,255,255,.28);
  background:linear-gradient(118deg,rgba(255,255,255,.22) 0 12%,transparent 22%,transparent 62%,rgba(255,255,255,.08) 72%,transparent 80%);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25),0 4px 10px -4px rgba(0,0,0,.8)}
.qslot .slv::before{content:"";position:absolute;left:30%;right:30%;top:-1px;height:9px;border-radius:0 0 10px 10px;background:rgba(7,6,28,.95);border:1.5px solid rgba(255,255,255,.28);border-top:none}
.qbook[data-sleeve="foil"] .qslot .slv{border-color:rgba(255,215,120,.8);background:linear-gradient(118deg,rgba(255,226,138,.35) 0 10%,transparent 24%,transparent 60%,rgba(255,200,90,.22) 72%,transparent 82%);box-shadow:0 0 12px -2px rgba(255,210,110,.7)}
.qbook[data-sleeve="holo"] .qslot .slv{border-color:#fff;background:linear-gradient(118deg,rgba(255,80,200,.22),rgba(80,200,255,.2) 30%,rgba(120,255,140,.18) 55%,rgba(255,230,90,.22));background-size:220% 220%;animation:qholoslv 5s linear infinite}
@keyframes qholoslv{to{background-position:220% 0}}
.qbook[data-sleeve="glitch"] .qslot .slv{border-color:#3dffb0;box-shadow:3px 0 0 rgba(255,61,242,.5),-3px 0 0 rgba(61,255,176,.5);animation:qglitchslv 2.6s steps(2) infinite}
@keyframes qglitchslv{90%{transform:none}93%{transform:translateX(2px) skewX(3deg)}96%{transform:translateX(-2px)}}
.qslot.await .flip{opacity:0}
.qslot .drophere{display:none}
.qslot.await .drophere{display:grid;place-items:center;position:absolute;inset:0;z-index:2;text-align:center;font-family:'Metal Mania',cursive;font-size:18px;line-height:1.05;color:#ffe28a;border-radius:10px;border:2px dashed rgba(255,226,138,.8);background:rgba(255,226,138,.06);animation:qdropglow 1.2s ease-in-out infinite}
.qslot.await.hot .drophere{background:rgba(255,226,138,.22);border-style:solid;transform:scale(1.06)}
@keyframes qdropglow{50%{box-shadow:0 0 22px 2px rgba(255,226,138,.6)}}
.qslot.sealed .slv{animation:qseal 1.2s ease-out}
@keyframes qseal{0%{box-shadow:0 0 0 0 rgba(255,226,138,.9),inset 0 0 30px rgba(255,255,255,.7)}100%{box-shadow:0 0 0 18px rgba(255,226,138,0)}}
/* book levels up */
.qbook.bl-1 .qpage::before,.qbook.bl-2 .qpage::before,.qbook.bl-3 .qpage::before,.qbook.bl-4 .qpage::before{border-color:rgba(255,226,138,.4);box-shadow:inset 0 0 0 3px rgba(255,226,138,.08)}
.qbook.bl-2 .qcover .clasp b::after,.qbook.bl-3 .qcover .clasp b::after,.qbook.bl-4 .qcover .clasp b::after{animation:qgem 2.4s ease-in-out infinite}
@keyframes qgem{50%{box-shadow:0 0 14px 3px #d9b8ff}}
.qbook.bl-3 .qbookin .edges,.qbook.bl-4 .qbookin .edges{box-shadow:2px 0 4px rgba(0,0,0,.6),0 0 12px rgba(255,226,138,.7)}
.qbook.bl-3 .qpage::after,.qbook.bl-4 .qpage::after{opacity:.9}
.qbook.bl-4 .qcover::after{background:linear-gradient(115deg,transparent 20%,rgba(185,140,255,.18) 35%,rgba(124,196,255,.16) 45%,rgba(255,127,214,.16) 55%,transparent 70%);background-size:250% 100%;animation:qaurora 6s linear infinite}
@keyframes qaurora{to{background-position:-250% 0}}
/* drag-into-sleeve overlay */
.qdrop{position:fixed;inset:0;z-index:130;pointer-events:none}
.qdhint{position:absolute;left:50%;bottom:calc(var(--navtop,86px) + 84px);z-index:2;transform:translateX(-50%);white-space:nowrap;padding:8px 14px;border-radius:10px;background:#ffe28a;color:#1a1030;font-size:13px;font-weight:700;box-shadow:0 3px 0 #34162a;animation:qrise .4s ease-out}
.qdhint b{font-weight:900}
.qdauto{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--navtop,86px) + 128px);pointer-events:auto;padding:8px 12px;border-radius:9px;font-size:12px;font-weight:800;color:#e9dcff;background:rgba(10,8,40,.85);border:1.5px dashed rgba(217,184,255,.5)}
.qdcard{position:absolute;left:0;top:0;pointer-events:auto;touch-action:none;cursor:grab;border-radius:10px;overflow:hidden;transform-origin:0 0;box-shadow:0 18px 30px -8px rgba(0,0,0,.8),0 0 30px -4px rgba(255,226,138,.8);animation:qdfloat 2.2s ease-in-out infinite}
.qdcard.held{cursor:grabbing;animation:none;box-shadow:0 26px 40px -10px rgba(0,0,0,.85),0 0 40px rgba(255,226,138,.95)}
.qdcard.sliding{animation:none}
.qdcard img{width:100%;height:100%;object-fit:cover;display:block}
.qdcard .holo,.qicard .holo{position:absolute;inset:0;mix-blend-mode:color-dodge;opacity:.22;background:linear-gradient(115deg,transparent 20%,rgba(255,80,200,.5) 35%,rgba(80,200,255,.5) 45%,rgba(120,255,140,.45) 55%,rgba(255,230,90,.5) 65%,transparent 80%);background-size:250% 250%;background-position:var(--hx,50%) 50%}
.qdcard .glare{position:absolute;inset:0;background:radial-gradient(circle at var(--hx,50%) 20%,rgba(255,255,255,.45),transparent 45%);mix-blend-mode:overlay}
@keyframes qdfloat{50%{margin-top:-8px}}
/* inspect */
.qinsp{position:fixed;inset:0;z-index:140;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(3,3,16,.88);backdrop-filter:blur(8px);opacity:0;transition:opacity .3s}
.qinsp.on{opacity:1}
.qix{position:absolute;top:calc(var(--safe-t,0px) + 16px);right:16px;width:42px;height:42px;border-radius:50%;font-size:18px;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2)}
.qistage{perspective:1200px}
.qicard{position:relative;width:min(72vw,300px);aspect-ratio:5/7;transform-style:preserve-3d;transition:transform .15s ease-out;cursor:pointer}
.qinsp.on .qicard{animation:qlift .55s cubic-bezier(.2,1.3,.3,1)}
@keyframes qlift{from{transform:translateY(80px) scale(.6) rotate(-8deg)}}
.qicard .fr,.qicard .bk{position:absolute;inset:0;border-radius:14px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 30px 60px -20px #000,0 0 40px -6px rgba(185,140,255,.7)}
.qicard .bk{transform:rotateY(180deg)}
.qicard img{width:100%;height:100%;object-fit:cover;display:block}
.qicard .holo{background-position:var(--px,50%) var(--py,50%)}
.qicard .glare{position:absolute;inset:0;background:radial-gradient(circle at var(--px,50%) var(--py,30%),rgba(255,255,255,.5),transparent 42%);mix-blend-mode:overlay}
.qicard .slv{position:absolute;inset:0;border-radius:14px;border:2px solid rgba(255,255,255,.3);background:linear-gradient(118deg,rgba(255,255,255,.18) 0 10%,transparent 22%)}
.qinsp[data-sleeve="foil"] .qicard .slv{border-color:#ffd36e;box-shadow:inset 0 0 18px rgba(255,210,110,.5)}
.qinsp[data-sleeve="holo"] .qicard .holo{opacity:.42}
.qinsp[data-sleeve="glitch"] .qicard .slv{border-color:#3dffb0;box-shadow:4px 0 0 rgba(255,61,242,.5),-4px 0 0 rgba(61,255,176,.5)}
.qicap{text-align:center}.qicap b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:26px;color:#ffe28a}.qicap span{font-size:12px;color:var(--dim);letter-spacing:.08em}
.qinspbtn{grid-column:1/-1;padding:10px;border-radius:10px;font-weight:800;font-size:13px;color:#1a1030;background:#ffe28a;box-shadow:0 3px 0 #34162a}
@media (prefers-reduced-motion: reduce){.qdcard,.qbook.bl-4 .qcover::after,.qslot.await .drophere,.qbook[data-sleeve] .qslot .slv{animation:none!important}}
/* painted covers (img/book/cover-*.webp) */
.qbook .qcover.painted{background:var(--cov,url(img/book/cover-luna.webp)) center/100% 100% no-repeat,#05040f!important;justify-content:flex-end;padding:0 0 18px!important}
.qbook .qcover.painted::before,.qbook .qcover.painted .spine,.qbook .qcover.painted .cg,.qbook .qcover.painted .clasp,.qbook .qcover.painted .emb{display:none!important}
.qbook .qcover.painted::after{background:linear-gradient(180deg,transparent 62%,rgba(3,2,12,.82) 86%,rgba(3,2,12,.95))!important;animation:none!important}
.qbook .qcover.painted .t{font-size:30px!important;margin-top:0!important}
/* painted page + foil sleeves (img/book/*.webp) */
.qbook .qpage{background:url(img/book/page.webp) center/cover no-repeat,linear-gradient(160deg,#151348,#0b0a2c 55%,#07061c)!important}
.qbook[data-sleeve="holo"] .qslot .got::before,.qbook[data-sleeve="foil"] .qslot .got::before,.qbook[data-sleeve="glitch"] .qslot .got::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background-size:180% 180%;animation:qfoil 7s ease-in-out infinite alternate}
.qbook[data-sleeve="holo"] .qslot .got::before{background-image:url(img/book/foil-holo.webp);mix-blend-mode:color-dodge;opacity:.38}
.qbook[data-sleeve="foil"] .qslot .got::before{background-image:url(img/book/foil-gold.webp);mix-blend-mode:soft-light;opacity:.55}
.qbook[data-sleeve="glitch"] .qslot .got::before{background-image:url(img/book/foil-glitch.webp);mix-blend-mode:screen;opacity:.5;animation:qfoil 7s ease-in-out infinite alternate,qglitchslv 2.6s steps(2) infinite}
@keyframes qfoil{to{background-position:100% 100%}}
.qinsp[data-sleeve="holo"] .qicard .holo{background:url(img/book/foil-holo.webp) var(--px,50%) var(--py,50%)/200% 200%!important;opacity:.45}
.qinsp[data-sleeve="foil"] .qicard .holo{background:url(img/book/foil-gold.webp) var(--px,50%) var(--py,50%)/200% 200%!important;mix-blend-mode:soft-light;opacity:.6}
.qinsp[data-sleeve="glitch"] .qicard .holo{background:url(img/book/foil-glitch.webp) var(--px,50%) var(--py,50%)/200% 200%!important;mix-blend-mode:screen;opacity:.55}
/* cinematic opening */
.qcover.opening{animation:qshudder .42s ease-in-out}
@keyframes qshudder{20%{transform:translateX(-3px) rotate(-.6deg)}40%{transform:translateX(3px) rotate(.6deg)}60%{transform:translateX(-2px)}80%{transform:translateX(2px)}}
.qcover.opening .clasp{transition:transform .35s cubic-bezier(.3,1.6,.5,1);transform:translate(26px,-50%) rotate(8deg)}
.qcover.burst{box-shadow:0 0 80px 20px rgba(217,184,255,.75),0 0 160px 40px rgba(139,98,255,.5)!important;filter:brightness(1.25)}
.qcover{transition:transform 1.5s cubic-bezier(.55,.02,.18,1),opacity 1.5s,box-shadow .35s,filter .35s!important}
.qcover.open{transform:perspective(1300px) rotateY(-178deg) translateZ(4px)!important}
.qslot.rise{animation:qrise2 .6s cubic-bezier(.2,1.3,.3,1) both}
@keyframes qrise2{from{opacity:0;transform:translateY(26px) scale(.86) rotate(-3deg)}}
.qclose{position:absolute;left:50%;transform:translateX(-50%);top:calc(100% + 12px);padding:6px 14px;border-radius:9px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);border:1.5px dashed rgba(255,226,138,.3);z-index:6}
.qbook{margin-bottom:44px!important}
@media (prefers-reduced-motion: reduce){.qslot.rise,.qcover.opening{animation:none!important}}
/* closed book: breathing cover + glowing clasp flap, then the opening sequence */
.qbook .qcover.painted{background-size:100% 100%!important;animation:qbreathe 4.5s ease-in-out infinite}
@keyframes qbreathe{50%{filter:brightness(1.08) saturate(1.08)}}
.qcover.open{animation:none!important}
.qcover .flap{position:absolute;right:0;top:36%;width:34%;height:28%;z-index:2;background-image:inherit;background-size:294.1% 357%;background-position:100% 50%;transform-origin:100% 50%;transition:transform .5s cubic-bezier(.3,1.4,.5,1),opacity .4s;pointer-events:none;opacity:0}
.qcover.painted .flap{opacity:1}
.qcover.unlatch .flap{transform:perspective(500px) rotateY(-75deg) translateX(18%);opacity:0;transition-delay:.05s}
.qcover .flapglow{position:absolute;right:6%;top:50%;width:46px;height:46px;margin-top:-23px;border-radius:50%;z-index:3;pointer-events:none;
  background:radial-gradient(circle,rgba(255,255,255,.85),rgba(217,184,255,.55) 35%,transparent 70%);mix-blend-mode:screen;animation:qflapglow 1.8s ease-in-out infinite}
.qcover .flapglow::after{content:"";position:absolute;inset:-10px;border-radius:50%;border:2px solid rgba(217,184,255,.8);animation:qflapring 1.8s ease-out infinite}
@keyframes qflapglow{50%{transform:scale(1.25);opacity:.65}}
@keyframes qflapring{from{transform:scale(.6);opacity:1}to{transform:scale(1.6);opacity:0}}
.qcover.unlatch .flapglow{animation:none;transform:scale(2.4);opacity:0;transition:all .4s}
.qcover .tapit{font-weight:800}
.riffle{position:absolute;inset:0;z-index:4;pointer-events:none;perspective:1400px}
.riffle i{position:absolute;inset:0;border-radius:10px 18px 18px 10px;transform-origin:left center;opacity:0;backface-visibility:hidden;
  background:linear-gradient(90deg,rgba(0,0,0,.45),transparent 12%),url(img/book/page.webp) center/cover,linear-gradient(160deg,#1a1752,#0b0a2c);box-shadow:inset 0 0 0 1px rgba(255,226,138,.25),0 0 18px rgba(0,0,0,.6)}
.riffle.go i{animation:qriffle .55s cubic-bezier(.45,.05,.3,1) both}
.riffle.go i:nth-child(2){animation-delay:.12s}.riffle.go i:nth-child(3){animation-delay:.24s}.riffle.go i:nth-child(4){animation-delay:.36s}.riffle.go i:nth-child(5){animation-delay:.48s}
@keyframes qriffle{0%{opacity:1;transform:rotateY(0)}85%{opacity:1}100%{opacity:0;transform:rotateY(-178deg)}}
@media (prefers-reduced-motion: reduce){.qbook .qcover.painted,.qcover .flapglow,.qcover .flapglow::after{animation:none!important}}
/* level trail */
.qrule{display:flex;align-items:center;justify-content:center;gap:6px;margin:2px auto 8px;padding:6px 12px;width:max-content;max-width:100%;border-radius:10px;
  background:#ffe28a;color:#1a1030;font-size:13px;font-weight:700;transform:rotate(-1.2deg);box-shadow:0 3px 0 #34162a,0 0 18px -4px rgba(255,226,138,.7);
  background-image:radial-gradient(rgba(52,22,42,.18) 1px,transparent 1.4px);background-size:5px 5px}
.qrule b{font-weight:900}.qrule b.sd{color:#4a1f8a}.qrule .sdl{font-weight:800;letter-spacing:.04em;margin-left:-3px}
.qrule .si{width:24px;height:24px;margin:-6px 0}
.qtrail{position:relative;height:128px;margin:2px 0 6px}
.qtrail .path{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.qtrail .path polyline{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.qtrail .path .all{stroke:rgba(255,226,138,.35);stroke-width:3;stroke-dasharray:2 7}
.qtrail .path .done{stroke:#ffe28a;stroke-width:3.5;filter:drop-shadow(0 0 4px rgba(255,226,138,.8))}
.tn{position:absolute;width:38px;height:38px;transform:translate(-50%,-50%);display:grid;place-items:center;cursor:pointer}
.tn img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:grayscale(.55) brightness(.62) drop-shadow(0 0 4px color-mix(in srgb,var(--lc) 45%,transparent));transition:filter .4s}
.tn.ms{width:46px;height:46px}
.tn.ms img{filter:grayscale(.55) brightness(.62) drop-shadow(0 0 4px rgba(255,226,138,.4))}
.tn .n{position:relative;display:block;width:100%;text-align:center;line-height:1;font-family:'Metal Mania',cursive;font-size:17px;color:rgba(255,255,255,.6);text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.9);margin-top:1px}
.tn.done img{filter:drop-shadow(0 0 7px var(--lc)) drop-shadow(0 0 2px var(--lc))}.tn.done .n{color:#fff}
.tn.ms.done img{filter:drop-shadow(0 0 9px rgba(255,226,138,.85))}
.tn.next img{filter:grayscale(.55) brightness(.62)}
.tn.next::before{content:"";position:absolute;inset:-6px;border-radius:50%;border:2px dashed rgba(255,226,138,.75);animation:qspin 9s linear infinite}
.tn.next .n{color:rgba(255,226,138,.85)}
@keyframes qspin{to{transform:rotate(360deg)}}
.tn.cur img{filter:brightness(1.05) drop-shadow(0 0 10px var(--lc)) drop-shadow(0 0 3px var(--lc));animation:qglowpulse 2.2s ease-in-out infinite}
.tn.cur::after{content:"YOU";position:absolute;left:50%;top:-17px;transform:translateX(-50%);font-size:9px;font-weight:900;letter-spacing:.12em;color:#1a1030;background:#ffe28a;padding:1px 5px 2px;border-radius:5px;box-shadow:0 2px 0 #34162a;white-space:nowrap}
.tn.cur.lo::after{top:auto;bottom:-16px}
.tn.ms.next img{filter:grayscale(.55) brightness(.62)}
.tn .lb{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:9.5px;font-weight:800;letter-spacing:.05em;color:#ffe28a;text-shadow:0 1px 2px #000}
.tn.hi .lb{top:-14px}.tn.lo .lb{top:48px}
@media (prefers-reduced-motion: reduce){.tn.cur img,.tn.next::before{animation:none}}
@keyframes qglowpulse{50%{filter:brightness(1.1) drop-shadow(0 0 14px var(--lc))}}
/* Quest Book -> Store links, Stardust panel (Store > Merch) and pop-up */
.qstorelinks{display:grid;gap:8px;margin-top:16px}
.qsl{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:14px;text-align:left;border:1.5px dashed rgba(255,226,138,.45);background:rgba(14,10,44,.6)}
.qsl .si{width:42px;height:42px;flex:none}.qsl span{flex:1;min-width:0}.qsl b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:19px;color:#ffe28a;line-height:1.1}
.qsl small{display:block;font-size:12.5px;color:#d6ccf5}.qsl i{font-style:normal;font-size:12px;font-weight:800;color:#1a1030;background:#ffe28a;border-radius:8px;padding:4px 9px;box-shadow:0 2px 0 #6a4a10;flex:none}
.qsl.ms{border-color:rgba(217,184,255,.5)}.qsl.ms i{background:#d9b8ff;box-shadow:0 2px 0 #34162a}
.sdx .sebal b{text-shadow:0 0 12px rgba(255,200,110,.85)}.sdx .sebal span{color:#ffe28a}
.sdbody[hidden]{display:none}
.sdsub{font-family:'Metal Mania',cursive;font-size:18px;color:#ffe28a;margin:14px 2px 8px;text-align:left}
.ew>img.ph{border-radius:10px;object-fit:cover;box-shadow:0 0 0 1.5px rgba(255,226,138,.5)}
.ew.sdget.can{border-color:rgba(157,255,208,.6)}.ew.sdget.can small{color:#9dffd0}
.qmodal .sebal.sdmbal{margin:10px 0 0;padding:10px 0;border:1.5px dashed rgba(255,226,138,.35);border-radius:12px}
.sdfoot{font-size:13px;color:#d6ccf5;margin:10px 2px 0;text-align:left}.sdfoot b{color:#ffe28a}
.qmodal:has(.sdmlist) .box{max-height:calc(100dvh - 24px);overflow:auto}
.qmodal .sdmlist{max-height:34vh;overflow:auto;margin:8px 0 14px;text-align:left}
.qmodal .sdmlist .selist{max-height:none;overflow:visible;margin:0}.qmodal .sdmlist .sdsub{margin-top:12px}
#qvault.flash,#sdearn.flash{animation:seflash 1.4s ease-out}
#qvault,#sdearn{scroll-margin-top:150px}
@media (prefers-reduced-motion: reduce){.qstat .si,.qq2.done .bd img,.qbadgebig.on img,.qshelf img.on,.qquest .ib,.qquest.done .ib:after,.qquest.done .t .qi,.qitem.can .ib,.qitem.can .ib .qi,.qstat .qi,#qhudbar .bump,.qyq .scan{animation:none!important}}
/* card backs, flips, deck */
.qslot .flip{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .8s cubic-bezier(.3,1.3,.4,1)}
.qslot .flip>.got,.qslot .flip>.bk{backface-visibility:hidden;-webkit-backface-visibility:hidden}
.qslot .bk,.qslot .down{position:absolute;inset:0;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.18),0 6px 14px -6px #000}
.qslot .bk{transform:rotateY(180deg)}
.qslot .bk img,.qslot .down img{width:100%;height:100%;object-fit:cover;display:block}
.qslot.land .flip{animation:qflipin 1.1s cubic-bezier(.3,1.25,.4,1)}
@keyframes qflipin{0%{transform:rotateY(180deg) scale(1.25);filter:brightness(1.8)}55%{transform:rotateY(-12deg) scale(1.05)}100%{transform:none;filter:none}}
.qslot.land .got{animation:none}
.qslot .down{filter:saturate(.6) brightness(.62)}
.qslot .downlbl{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:10px;line-height:1.25;color:#e9e6ff;text-shadow:0 1px 6px #000;padding:0 6px}
.qslot .downlbl b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:20px;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.7)}
.qslot .downlock{position:absolute;top:6px;right:6px;font-size:12px;opacity:.85}
.qslot.future .down{filter:saturate(.3) brightness(.35)}
.qslot:hover .down{filter:saturate(.8) brightness(.75)}
.qdeckrow{display:flex;align-items:center;gap:16px;margin:12px 2px 4px;padding:10px 14px;border-radius:16px;background:rgba(6,8,34,.6);border:1px solid var(--line);cursor:pointer;-webkit-tap-highlight-color:transparent}
.qdeck{position:relative;width:58px;height:80px;flex:none}
.qdeck i{position:absolute;inset:0;border-radius:6px;background:url(img/cards/back.jpg) center/cover;box-shadow:0 0 0 1px rgba(255,255,255,.25),0 4px 10px -3px #000;transition:transform .3s}
.qdeck.shuffle i:nth-child(odd){animation:qriffL .5s ease-in-out 2}
.qdeck.shuffle i:nth-child(even){animation:qriffR .5s ease-in-out 2}
@keyframes qriffL{50%{transform:translateX(-26px) rotate(-12deg)}}
@keyframes qriffR{50%{transform:translateX(26px) rotate(12deg)}}
.qdeck.empty i{filter:brightness(.4) saturate(.4)}
.qdeckrow .cnt{position:absolute;right:-8px;top:-8px;min-width:22px;height:22px;border-radius:11px;background:linear-gradient(90deg,#ffe28a,#ff9fe0);color:#1a1030;font-weight:900;font-size:12px;display:grid;place-items:center;padding:0 5px;z-index:6;box-shadow:0 0 10px rgba(255,200,120,.7)}
.qdeckrow .txt{flex:1;font-size:13px;color:var(--dim);line-height:1.4}
.qdeckrow .txt b{color:#fff;font-size:16px;font-family:'Metal Mania',cursive;font-weight:400;letter-spacing:.03em}
.qdeckrow .draw{font-size:12px;font-weight:800;letter-spacing:.14em;color:#ffe28a;border:1px solid rgba(255,226,138,.45);padding:7px 10px;border-radius:10px}
#qreveal{position:fixed;inset:0;z-index:128;display:grid;place-items:center;background:radial-gradient(circle at 50% 45%,rgba(60,40,140,.6),rgba(2,3,16,.92) 70%);backdrop-filter:blur(5px);perspective:1200px;animation:qfade .3s}
#qreveal .big{position:relative;width:min(72vw,330px);aspect-ratio:5/7;transform-style:preserve-3d;transition:transform .9s cubic-bezier(.3,1.2,.4,1);transform:rotateY(180deg) translateY(40px) scale(.6)}
#qreveal .big.up{transform:rotateY(0) translateY(0) scale(1)}
#qreveal .big .f,#qreveal .big .b{position:absolute;inset:0;border-radius:16px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 0 0 2px rgba(255,226,138,.75),0 0 60px -6px rgba(185,140,255,.9),0 30px 60px -20px #000}
#qreveal .big .b{transform:rotateY(180deg)}
#qreveal img{width:100%;height:100%;object-fit:cover;display:block}
#qreveal .f:after{content:"";position:absolute;inset:0;background:linear-gradient(var(--ha,115deg),transparent 30%,rgba(255,255,255,.4) 44%,rgba(124,196,255,.3) 50%,rgba(255,127,214,.3) 56%,transparent 70%);background-size:250% 250%;background-position:var(--hx,50%) var(--hy,50%);mix-blend-mode:screen;pointer-events:none}
#qreveal .cap{position:absolute;left:0;right:0;bottom:calc(8% + env(safe-area-inset-bottom,0px));text-align:center;padding:0 20px}
#qreveal .cap b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:30px;color:#ffe28a;text-shadow:0 0 14px rgba(255,190,90,.6)}
#qreveal .cap span{color:var(--dim);font-size:13px;letter-spacing:.14em}
/* card detail: trading-card stat sheet (card left, stat block right, flavor text + lineup below) */
.qtcg{margin:16px -6px 0;padding:8px 6px 10px!important;text-align:left;animation:qrise .45s ease-out}
.qtcg .top{display:grid;grid-template-columns:46% 1fr;gap:12px;align-items:start}
.qtcg .cw{position:relative;perspective:800px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.qtcg .tilt{position:relative;aspect-ratio:5/7;transform-style:preserve-3d;transition:transform .25s ease-out}
.qtcg .fl{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.3,1.3,.4,1)}
.qtcg .cw.flipped .fl{transform:rotateY(180deg)}
.qtcg .fl>div{position:absolute;inset:0;border-radius:10px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:#07061c;
  box-shadow:0 0 0 1.5px #f3d27a,0 0 0 3.5px rgba(70,40,8,.9),0 0 0 4.5px rgba(255,226,138,.45),0 14px 26px -10px #000,0 0 26px -6px rgba(255,200,120,.55)}
.qtcg .fl>.bk{transform:rotateY(180deg)}
.qtcg .fl img{width:100%;height:100%;object-fit:cover;display:block}
.qtcg .fr .holo{position:absolute;inset:-40%;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.32) 45%,rgba(124,196,255,.24) 50%,rgba(255,127,214,.24) 55%,transparent 65%);transform:translateX(-60%);animation:qholo 4.2s ease-in-out infinite;mix-blend-mode:screen}
.qtcg .fr .glare{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at var(--px,50%) var(--py,30%),rgba(255,255,255,.42),transparent 45%);mix-blend-mode:overlay;opacity:0;transition:opacity .3s}
.qtcg .cw.tilting .glare{opacity:1}
.qtcg .fr .foil{position:absolute;inset:0;pointer-events:none;background-size:200% 200%;background-position:var(--px,50%) var(--py,50%);opacity:0}
.qtcg[data-sleeve="holo"] .fr .foil{background-image:url(img/book/foil-holo.webp);mix-blend-mode:color-dodge;opacity:.36}
.qtcg[data-sleeve="foil"] .fr .foil{background-image:url(img/book/foil-gold.webp);mix-blend-mode:soft-light;opacity:.55}
.qtcg[data-sleeve="glitch"] .fr .foil{background-image:url(img/book/foil-glitch.webp);mix-blend-mode:screen;opacity:.5}
.qtcg .slv{position:absolute;inset:-5px;border-radius:13px;pointer-events:none;z-index:2;border:1.5px solid rgba(255,255,255,.26);background:linear-gradient(118deg,rgba(255,255,255,.14) 0 9%,transparent 20%)}
.qtcg[data-sleeve="foil"] .slv{border-color:rgba(255,215,120,.85);box-shadow:0 0 12px -2px rgba(255,210,110,.7)}
.qtcg[data-sleeve="holo"] .slv{border-color:#fff;box-shadow:0 0 12px -2px rgba(185,220,255,.8)}
.qtcg[data-sleeve="glitch"] .slv{border-color:#3dffb0;box-shadow:3px 0 0 rgba(255,61,242,.5),-3px 0 0 rgba(61,255,176,.5)}
.qtcg .cw.flipped .slv{opacity:0}
.qtcg.locked .fr img:not(.lk){filter:grayscale(.7) brightness(.62) contrast(1.15)}
.qtcg.locked .fr::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,rgba(0,0,0,0) 20%,rgba(5,4,20,.55) 75%)}
.qtcg .fl img.lk{position:absolute;z-index:1;left:50%;top:40%;width:42%;height:auto;transform:translate(-50%,-50%) rotate(-6deg);filter:drop-shadow(0 4px 6px rgba(0,0,0,.7))}
.qtcg .rib{position:absolute;z-index:1;left:-6%;right:-6%;top:66%;padding:5px 0;text-align:center;font-size:10px;font-weight:900;letter-spacing:.2em;color:#2a0a24;background:linear-gradient(90deg,#ff9fe0,#ffc4ec 50%,#ff9fe0);transform:rotate(-8deg);box-shadow:0 3px 8px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.5);border-top:1.5px dashed rgba(42,10,36,.45);border-bottom:1.5px dashed rgba(42,10,36,.45)}
.qtcg .hint{display:block;margin-top:9px;text-align:center;font-size:9.5px;font-weight:800;letter-spacing:.22em;color:#d6ccf5;opacity:.85}
.qtcg .hd{display:flex;align-items:center;justify-content:space-between;gap:6px}
.qtcg .rar{display:inline-block;font-size:10px;font-weight:900;letter-spacing:.18em;padding:3px 9px;border-radius:99px;color:#3a2206;background:linear-gradient(120deg,#fff3c4,#e6b84a 38%,#fff1b8 52%,#c48f2a 78%,#ffe28a);box-shadow:0 2px 0 #5a3a0c,inset 0 0 0 1px rgba(255,255,255,.55);text-shadow:0 1px 0 rgba(255,255,255,.45)}
.qtcg .num{font-size:11px;font-weight:800;letter-spacing:.12em;color:#ffe28a;opacity:.9}
.qtcg h4{font-family:'Metal Mania',cursive;font-weight:400;font-size:27px;line-height:.98;margin:7px 0 9px;color:#fff;text-shadow:0 0 12px rgba(255,190,90,.45),0 2px 0 rgba(0,0,0,.6)}
.qtcg .rows{display:flex;flex-direction:column;gap:6px}
.qtcg .r{display:flex;align-items:center;gap:8px;padding:5px 8px 5px 5px;border-radius:10px;border:1.5px dashed rgba(255,226,138,.3);background:rgba(255,255,255,.025);min-width:0}
.qtcg .r>img{width:30px;height:30px;flex:none}
.qtcg .r>div{min-width:0}
.qtcg .r small{display:block;font-size:9px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#b9b0e0;line-height:1.2}
.qtcg .r b{display:block;font-size:13.5px;font-weight:700;color:#fff;line-height:1.25;overflow-wrap:anywhere}
.qtcg .r b i{font-style:normal;font-weight:500;color:#d6ccf5;font-size:12px}
.qtcg .r.gold b{color:#ffe28a}
.qtcg .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px}
.qtcg .st{grid-column:1/-1;border-style:solid;padding:6px 10px 6px 6px}
.qtcg .st.got{border-color:rgba(255,226,138,.7);background:linear-gradient(90deg,rgba(255,226,138,.16),rgba(255,226,138,.03));box-shadow:0 0 16px -6px rgba(255,210,110,.8)}
.qtcg .st.got b{color:#ffe28a}
.qtcg .st.no{border-color:rgba(255,159,224,.55);border-style:dashed;background:rgba(255,159,224,.06)}
.qtcg .st.no b{color:#ffc4ec}
.qtcg .st .go{margin-left:auto;flex:none;display:flex;align-items:center;gap:4px;padding:6px 10px 6px 6px;border-radius:99px;font-weight:800;font-size:12.5px;color:#1a1030;background:#ffe28a;box-shadow:0 2px 0 #5a3a0c}
.qtcg .st .go img{width:22px;height:22px}
.qtcg .flav{position:relative;margin:14px 2px 0;padding:13px 14px 12px;border:1px solid rgba(255,226,138,.45);border-radius:10px;background:linear-gradient(180deg,rgba(10,8,30,.92),rgba(16,12,40,.88));box-shadow:inset 0 0 0 1px rgba(0,0,0,.4),0 4px 14px -6px rgba(0,0,0,.8);font-family:inherit;font-style:normal;font-weight:500;font-size:15.5px;line-height:1.55;letter-spacing:.01em;color:#fff4dc;text-shadow:0 1px 2px rgba(0,0,0,.85);text-align:center}
.qtcg .flav::before{content:"";position:absolute;left:50%;top:-5px;width:8px;height:8px;margin-left:-4px;transform:rotate(45deg);background:#ffe28a;box-shadow:0 0 8px rgba(255,210,110,.8)}
.qtcg .lu{margin-top:12px}
.qtcg .lu>small{display:flex;align-items:center;gap:6px;font-size:9.5px;font-weight:800;letter-spacing:.2em;color:#b9b0e0;margin:0 0 6px 2px}
.qtcg .lu>small img{width:22px;height:22px}
.qtcg .chips{display:flex;flex-wrap:wrap;gap:6px}
.qtcg .chips span{display:inline-flex;align-items:center;gap:5px;padding:3px 10px 3px 3px;border-radius:99px;font-size:12.5px;font-weight:700;color:#fff;border:1.5px dashed rgba(255,226,138,.3);background:rgba(255,255,255,.035)}
.qtcg .chips span img{width:24px;height:24px}
.qtcg .chips span.us{color:#3a2206;border:none;background:linear-gradient(120deg,#fff3c4,#e6b84a 45%,#ffe28a);box-shadow:0 2px 0 #5a3a0c;font-weight:900;letter-spacing:.04em}
.qtcg .qinspbtn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:12px}
.qtcg .qinspbtn img{width:26px;height:26px;margin:-6px 0}
@media (max-width:374px){.qtcg .top{gap:9px}.qtcg h4{font-size:23px}.qtcg .r{gap:6px;padding:4px 6px 4px 4px}.qtcg .r>img{width:26px;height:26px}.qtcg .r b{font-size:12.5px}.qtcg .rar{font-size:9px;padding:3px 7px}}
@media (max-width:330px){.qtcg .top{grid-template-columns:1fr}.qtcg .cw{width:62%;margin:0 auto}}
@media (prefers-reduced-motion: reduce){.qtcg .fr .holo{animation:none;opacity:0}}
/* painted covers already carry the logo: only a small count tag + tap hint */
.qbook .qcover.painted .t,.qbook .qcover.painted .s{display:none!important}
.qbook .qcover.painted .cnt{margin:0;padding:3px 10px;border-radius:99px;font-size:9px;letter-spacing:.24em;color:#ffe28a;opacity:1;background:rgba(5,4,15,.72);border:1px solid rgba(255,226,138,.5)}
.qbook .qcover.painted .tapit{margin-top:8px;font-size:10.5px;letter-spacing:.32em;color:#fff;text-shadow:0 1px 4px #000,0 0 10px rgba(185,140,255,.8)}
/* Quests tab: book sized to fit above the dock; dock slims down and steps aside while the open book is in view */
.qbook{max-width:min(430px,var(--qbw,430px))!important}
#qdock{transition:transform .2s ease,opacity .2s ease}
#qdock.qhide{transform:translate(-50%,28px);opacity:0;pointer-events:none}
#qdock .qscan,#qdock .qdstamp{min-height:46px!important;height:46px}
#qdock .qscan{font-size:18px!important}
#qdock .qdstamp{font-size:13.5px!important;padding:0 8px!important;white-space:nowrap}
#qdock .qscan .si,#qdock .qdstamp .si{width:28px!important;height:28px!important;margin:-6px 0 -6px -4px!important}
@media (prefers-reduced-motion: reduce){#qdock{transition:opacity .2s}#qdock.qhide{transform:translateX(-50%)}}
/* scanner */
#qscanner{position:fixed;inset:0;z-index:110;background:#000;display:none}
#qscanner.on{display:block}
#qscanner video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#qscanner .shade{position:absolute;inset:0;pointer-events:none}
#qscanner .frame{position:absolute;left:50%;top:46%;width:min(66vw,340px);aspect-ratio:5/7;transform:translate(-50%,-50%);border-radius:16px;box-shadow:0 0 0 2000px rgba(3,4,20,.62);pointer-events:none}
#qscanner .frame:before{content:"";position:absolute;inset:-3px;border-radius:18px;padding:3px;background:conic-gradient(from var(--qa,0deg),#4257ff,#b98cff,#ff7fd6,#ffe28a,#4257ff);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:qspin 3s linear infinite;filter:drop-shadow(0 0 10px #b98cff)}
@property --qa{syntax:'<angle>';inherits:false;initial-value:0deg}
@keyframes qspin{to{--qa:360deg}}
#qscanner .frame i{position:absolute;left:6%;right:6%;height:2px;top:10%;background:linear-gradient(90deg,transparent,#7cc4ff,#fff,#ff7fd6,transparent);box-shadow:0 0 14px #7cc4ff;animation:qline 2.2s ease-in-out infinite}
@keyframes qline{50%{top:88%}}
#qscanner .frame.hit:before{animation:none;background:#ffe28a;filter:drop-shadow(0 0 22px #ffe28a)}
#qscanner .msg{position:absolute;left:0;right:0;bottom:calc(14% + env(safe-area-inset-bottom,0px));text-align:center;color:#fff;font-weight:700;font-size:16px;text-shadow:0 2px 10px #000;padding:0 24px}
#qscanner .msg small{display:block;font-weight:400;color:#c9cdf5;font-size:13px;margin-top:4px}
#qscanner .meter{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(10% + env(safe-area-inset-bottom,0px));width:160px;height:5px;border-radius:9px;background:rgba(255,255,255,.15);overflow:hidden}
#qscanner .meter b{display:block;height:100%;width:0;background:linear-gradient(90deg,#7cc4ff,#ffe28a);transition:width .25s}
#qscanner .x{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:14px;width:44px;height:44px;border-radius:50%;background:rgba(4,5,26,.7);color:#fff;font-size:22px;border:1px solid rgba(255,255,255,.2)}
#qscanner .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#qscanner .flash.go{animation:qflash .7s ease-out}
@keyframes qflash{0%{opacity:.95}100%{opacity:0}}
/* modals */
.qmodal{position:fixed;inset:0;z-index:130;display:grid;place-items:center;background:rgba(2,3,16,.78);backdrop-filter:blur(6px);padding:20px;animation:qfade .25s}
@keyframes qfade{from{opacity:0}}
.qmodal .box{width:100%;max-width:380px;border-radius:20px;padding:20px;background:linear-gradient(160deg,#17145a,#0a092c);border:1px solid rgba(255,226,138,.35);box-shadow:0 0 40px -8px rgba(185,140,255,.8);text-align:center}
.qmodal h3{font-family:'Metal Mania',cursive;font-weight:400;font-size:28px;color:#ffe28a;margin-bottom:6px}
.qmodal p{color:var(--dim);font-size:14px;line-height:1.45;margin:6px 0}
.qmodal input{width:100%;margin-top:10px;padding:13px;border-radius:12px;border:1px solid var(--line);background:rgba(4,5,26,.8);color:#fff;font:inherit;font-size:17px;text-align:center;letter-spacing:.08em}
.qmodal .row2{display:flex;gap:8px;margin-top:12px}
.qmodal .row2 button{flex:1;padding:13px;border-radius:12px;font-weight:800}
.qmodal .go{background:var(--galaxy);color:#fff}
.qmodal .no{border:1px solid var(--line);color:var(--text)}
.qmodal .voucher{margin:12px 0;padding:16px;border-radius:14px;background:repeating-linear-gradient(45deg,rgba(255,226,138,.08) 0 10px,rgba(255,226,138,.02) 10px 20px);border:2px dashed #ffe28a}
.qmodal .voucher code{display:block;font-family:'JetBrains Mono',monospace;font-size:24px;color:#fff;letter-spacing:.08em;margin-top:6px}
.qmodal .qi.big{width:56px;height:56px;filter:drop-shadow(0 0 14px rgba(255,200,90,.7))}
.qmodal .err{color:#ff9fb8;min-height:18px;font-size:13px;margin-top:8px}
/* optional "Save my progress" (Google) */
.qsavewrap{margin-top:14px}
.qsave{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 12px;border-radius:14px;background:linear-gradient(160deg,rgba(23,20,90,.85),rgba(10,9,44,.9));border:1px solid rgba(255,226,138,.32);color:var(--text);font:inherit;cursor:pointer}
.qsave img{width:40px;height:40px;flex:none;object-fit:contain;filter:drop-shadow(0 0 8px rgba(255,200,90,.45))}
.qsave span{flex:1;min-width:0}.qsave b{display:block;font-size:15px;color:#ffe28a}.qsave small{display:block;font-size:12px;color:var(--dim);line-height:1.35;margin-top:2px}
.qsave i{font-style:normal;color:#ffe28a;font-size:20px;font-weight:800}
.qsave.on{cursor:default;border-color:rgba(125,255,140,.35)}.qsave.on b{color:#9dffb0}
.qsave .qsout{flex:none;background:none;border:0;color:var(--dim);font:inherit;font-size:12.5px;text-decoration:underline;padding:6px 2px;cursor:pointer}
.qmodal .qsmsg{color:#ffe28a;min-height:18px;font-size:13.5px;margin-top:8px}
.qmodal .gbtn{display:flex;align-items:center;justify-content:center;gap:10px}
.qmodal .gbtn .gg{width:22px;height:22px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none}.qmodal .gbtn .gg svg{width:15px;height:15px}
/* home entry */
.qhome{display:flex;align-items:center;gap:14px;cursor:pointer;border-color:rgba(255,226,138,.35);box-shadow:0 0 26px -12px rgba(255,200,110,.7)}
.qhome .ic{width:54px;height:66px;border-radius:6px 10px 10px 6px;flex:none;background:linear-gradient(150deg,#2a1d7a,#0b0930);box-shadow:inset 0 0 0 1.5px rgba(255,226,138,.6),inset 6px 0 8px -4px #000,0 0 14px -2px rgba(139,98,255,.8);display:grid;place-items:center;font-size:24px}
.qhome b{display:block;font-size:17px}
.qhome .mini{height:6px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:7px}
.qhome .mini i{display:block;height:100%;background:linear-gradient(90deg,#4257ff,#b98cff,#ffe28a)}
/* staff */
.qstaff{max-width:420px;margin:0 auto}
.qstaff input{width:100%;margin-top:8px;padding:14px;border-radius:12px;border:1px solid var(--line);background:rgba(4,5,26,.8);color:#fff;font:inherit;font-size:18px;text-align:center;letter-spacing:.08em}
.qstaff .res{margin-top:14px;padding:16px;border-radius:14px;text-align:center;font-weight:700;font-size:17px}
/* ===== AAA opening: unlatch -> charge -> one heavy flip -> land ===== */
.riffle{display:none!important}
.qcover .flapbed{position:absolute;right:0;top:36%;width:34%;height:28%;z-index:1;pointer-events:none;opacity:0;border-radius:14px 0 0 14px;
  background:radial-gradient(120% 90% at 100% 50%,rgba(0,0,0,.82),rgba(0,0,0,.45) 60%,transparent 100%);transition:opacity .25s}
.qcover.unlatch .flapbed{opacity:1}
.qcover .flap{transform-origin:100% 50%!important;filter:none!important;box-shadow:none!important}
/* only the strap itself flips: trim the flap box to the strap's rounded shape (same spot on every cover) */
.qcover .flap{clip-path:inset(9% 0 28% 3.5% round 39% 0 0 39% / 32% 0 0 32%)}
/* closing: the reverse. Cover swings shut showing the strap-less art, then the strap flips back on and latches */
.qcover.relatch .flapbed{opacity:1!important;transition:opacity .3s .1s}
.qcover.relatch .flap{animation:qflapon .5s cubic-bezier(.35,0,.25,1) 1s both!important;transition:none!important}
.qcover.relatch .flapglow{animation:none!important;opacity:0;transition:none}
@keyframes qflapon{0%{transform:perspective(600px) rotateY(150deg) translateX(30%) scale(1.06);opacity:0}
  25%{transform:perspective(600px) rotateY(118deg) translateX(10%) scale(1.06);opacity:1}
  82%{transform:perspective(600px) rotateY(-8deg) translateX(-3%) scale(1.03);opacity:1}
  100%{transform:perspective(600px) rotateY(0) translateX(0) scale(1);opacity:1}}
.qcover.unlatch .flap{animation:qflapoff .62s cubic-bezier(.3,.0,.35,1) forwards!important;transition:none!important}
@keyframes qflapoff{0%{transform:perspective(600px) rotateY(0) translateX(0);opacity:1}
  22%{transform:perspective(600px) rotateY(18deg) translateX(-4%) scale(1.04);opacity:1}
  70%{transform:perspective(600px) rotateY(118deg) translateX(10%) scale(1.06);opacity:1}
  100%{transform:perspective(600px) rotateY(150deg) translateX(30%) scale(1.06);opacity:0}}
.qcover .core,.qcover .rays{position:absolute;left:50%;top:44%;width:74%;aspect-ratio:1;transform:translate(-50%,-50%) scale(.3);border-radius:50%;pointer-events:none;opacity:0;z-index:2;mix-blend-mode:screen}
.qcover .core{background:radial-gradient(circle,#fff 0%,rgba(236,220,255,.95) 14%,rgba(185,140,255,.6) 34%,rgba(120,80,255,.18) 58%,transparent 72%)}
.qcover .rays{width:150%;background:repeating-conic-gradient(from 0deg,rgba(255,240,255,.55) 0 3deg,transparent 3deg 17deg);
  -webkit-mask:radial-gradient(circle,#000 6%,rgba(0,0,0,.6) 30%,transparent 62%);mask:radial-gradient(circle,#000 6%,rgba(0,0,0,.6) 30%,transparent 62%)}
.qcover.charge .core{animation:qcore .95s cubic-bezier(.5,0,.8,.6) forwards}
.qcover.charge .rays{animation:qrays .95s cubic-bezier(.5,0,.8,.6) forwards}
@keyframes qcore{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}40%{opacity:.55;transform:translate(-50%,-50%) scale(.7)}55%{opacity:.4}100%{opacity:1;transform:translate(-50%,-50%) scale(1.25)}}
@keyframes qrays{0%{opacity:0;transform:translate(-50%,-50%) scale(.4) rotate(0)}100%{opacity:.9;transform:translate(-50%,-50%) scale(1) rotate(50deg)}}
.qcover.charge{animation:qrumble .95s linear!important}
@keyframes qrumble{0%,100%{translate:0 0}10%{translate:-1px 1px}20%{translate:1px -1px}30%{translate:-2px 0}40%{translate:2px 1px}50%{translate:-2px -1px}60%{translate:3px 1px}70%{translate:-3px -1px}80%{translate:3px 0}90%{translate:-2px 1px}}
.qbook.charge{animation:qpush 1.1s cubic-bezier(.3,0,.2,1) forwards}
@keyframes qpush{to{transform:scale(1.045)}}
.qcover.flipopen{animation:qflipopen 2s linear forwards!important;transition:none!important}
/* the inside of the cover: mirrored here so it reads the right way round once the cover has turned over */
.qcover .qinside{position:absolute;inset:0;z-index:20;border-radius:inherit;pointer-events:none;opacity:0;transform:scaleX(-1);
  background:url(img/book/inside-cover.webp) center/100% 100% no-repeat;box-shadow:inset -10px 0 18px rgba(0,0,0,.55)}
.qcover.inside .qinside{opacity:1}
.qcover.flipopen .core{opacity:1;transform:translate(-50%,-50%) scale(1.25);animation:qcorefade .7s ease-out forwards}
.qcover.flipopen .rays{opacity:.9;transform:translate(-50%,-50%) scale(1);animation:qcorefade .6s ease-out forwards}
@keyframes qcorefade{to{opacity:0;transform:translate(-50%,-50%) scale(1.8)}}
@keyframes qflipopen{0%{transform:perspective(1300px) rotateY(0) translateZ(0);filter:brightness(1.4)}
  6%{transform:perspective(1300px) rotateY(-.2deg) translateZ(13px);filter:brightness(1.4)}
  12%{transform:perspective(1300px) rotateY(-1.4deg) translateZ(23px);filter:brightness(1.39)}
  18%{transform:perspective(1300px) rotateY(-4.3deg) translateZ(31px);filter:brightness(1.37)}
  25%{transform:perspective(1300px) rotateY(-10.2deg) translateZ(39px);filter:brightness(1.34)}
  32%{transform:perspective(1300px) rotateY(-19.5deg) translateZ(45px);filter:brightness(1.28)}
  40%{transform:perspective(1300px) rotateY(-34.5deg) translateZ(49px);filter:brightness(1.19)}
  48%{transform:perspective(1300px) rotateY(-54deg) translateZ(50px);filter:brightness(1.07)}
  56%{transform:perspective(1300px) rotateY(-77.1deg) translateZ(47px);filter:brightness(.92)}
  64%{transform:perspective(1300px) rotateY(-102.2deg) translateZ(41px);filter:brightness(.77)}
  72%{transform:perspective(1300px) rotateY(-127.3deg) translateZ(32px);filter:brightness(.61)}
  80%{transform:perspective(1300px) rotateY(-149.9deg) translateZ(21px);filter:brightness(.47)}
  87%{transform:perspective(1300px) rotateY(-165.4deg) translateZ(10px);filter:brightness(.38)}
  93%{transform:perspective(1300px) rotateY(-174.2deg) translateZ(4px);filter:brightness(.32);opacity:1}
  100%{transform:perspective(1300px) rotateY(-178deg) translateZ(4px);filter:brightness(.3);opacity:0}}
.qspill{position:absolute;inset:0;z-index:4;pointer-events:none;opacity:0;border-radius:10px 18px 18px 10px;mix-blend-mode:screen;
  background:radial-gradient(70% 60% at 30% 45%,rgba(255,250,240,.9),rgba(217,184,255,.55) 35%,rgba(120,80,255,.15) 65%,transparent 80%),
             linear-gradient(90deg,rgba(255,255,255,.65),transparent 22%)}
.qbook.spill .qspill{animation:qspill 2.2s ease-out forwards}
@keyframes qspill{0%{opacity:0}35%{opacity:1}100%{opacity:0}}
.qbook.slam{animation:qslam .55s cubic-bezier(.2,.8,.2,1)!important}
@keyframes qslam{0%{transform:scale(1.045)}18%{transform:scale(1.01) translateY(4px)}40%{transform:scale(1.02) translateY(-2px)}70%{transform:translateY(1px)}100%{transform:none}}
@media (prefers-reduced-motion: reduce){.qcover.charge,.qbook.charge,.qbook.slam,.qcover.flipopen,.qbook.spill .qspill{animation:none!important}}

.qbook.prep .qslot{opacity:0!important}
/* ===== clean binder frame (matches the painted covers) ===== */
.qbook .qcover.painted{border-radius:5px 9px 9px 5px!important;
  box-shadow:0 1px 0 rgba(255,226,138,.35),0 0 0 1px rgba(10,6,24,.9),0 0 0 2px rgba(201,160,82,.55),0 22px 34px -14px rgba(0,0,0,.9)!important}
.qbook .qcover.painted::after{border-radius:inherit}
.qbook:not(.isopen) .qbookin{background:transparent!important;box-shadow:none!important;border-color:transparent!important}
.qbookin .edges{top:5px!important;bottom:5px!important;right:-5px!important;width:6px!important;border-radius:0 3px 3px 0!important;
  background:repeating-linear-gradient(180deg,#f7ecd0 0 1px,#cdb58a 1px 2px)!important;box-shadow:inset 1px 0 0 rgba(0,0,0,.35),2px 0 3px rgba(0,0,0,.55)!important}
.qcover .flapbed{background:radial-gradient(120% 90% at 100% 50%,rgba(0,0,0,.82),rgba(0,0,0,.45) 60%,transparent 100%)!important;border-radius:0!important}
.qcover.hasopen .flapbed{inset:0!important;right:0!important;top:0!important;width:auto!important;height:auto!important;border-radius:inherit!important;background:var(--covopen) center/100% 100% no-repeat!important}
/* clasp glow sits exactly on the NG button (measured per cover art) */
.qcover .flapglow{left:var(--gx,86.5%)!important;top:var(--gy,47%)!important;right:auto!important;width:15.8%!important;height:auto!important;aspect-ratio:1!important;margin:0!important;translate:-50% -50%}
.qcover .flapglow::after{inset:-18%!important}

.qbook[data-cover="serpent"] .qcover .flapglow{--gx:86.5%;--gy:47%}
.qbook[data-cover="raven"] .qcover .flapglow{--gx:85.6%;--gy:47.1%}
.qbook[data-cover="frost"] .qcover .flapglow{--gx:85.4%;--gy:47%}
.qbook[data-cover="ember"] .qcover .flapglow{--gx:87.2%;--gy:46.8%}
.qbook[data-cover="midnight"] .qcover .flapglow{--gx:83.9%;--gy:46.5%}
.qbook[data-cover="blood"] .qcover .flapglow{--gx:85%;--gy:46.3%}
.qbook[data-cover="leviathan"] .qcover .flapglow{--gx:86.4%;--gy:46.8%}

/* engraved title page: the art carries "The Nyte Quest" in gold foil, so the HTML title is kept only for screen readers */
.qbook .qpage.first{background:url(img/book/page-title.webp) center top/100% 100% no-repeat,linear-gradient(160deg,#151348,#0b0a2c 55%,#07061c)!important}
.qbook .qpage.first>h3,.qbook .qpage.first>.ch{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;margin:0!important;padding:0!important}
.qbook .qpage.first{padding-top:44%!important}
/* chapter pages: gold-foil engraved look for the HTML headings */
.qbook .qpage:not(.first)>h3{font-family:'Metal Mania',cursive!important;font-weight:400!important;letter-spacing:.04em;background:linear-gradient(180deg,#fff3c4 0%,#f2c86a 38%,#b07a22 62%,#ffe7a3 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;filter:drop-shadow(0 1px 0 rgba(0,0,0,.85)) drop-shadow(0 0 6px rgba(255,200,90,.35))}
.qbook .qpage:not(.first)>.ch{color:#d9b46a!important;letter-spacing:.28em!important;text-transform:uppercase;font-size:10px!important;opacity:.85}

/* Quests tab backdrop: painted moonlit observatory library, darkened toward the bottom so text stays readable */
html[data-view="quest"] #app::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(4,5,26,.35) 0%,rgba(4,5,26,.55) 38%,rgba(4,5,26,.82) 70%,rgba(4,5,26,.92)),url(img/bg/quest-bg.webp) center top/cover no-repeat}
html[data-view="quest"] #sky{opacity:.35;transition:opacity .4s}
/* ---- Quests hub: segment tabs (the old stat tiles) + gear ---- */
.qhubtop{display:flex;align-items:stretch;gap:8px;margin:2px 0 12px}
.qsegs{flex:1;grid-template-columns:repeat(3,1fr)!important;margin:0!important}
.qsegs .qstat{font:inherit;color:inherit;opacity:.62;filter:saturate(.6);transition:opacity .2s,filter .2s,transform .2s}
.qsegs .qstat.on{opacity:1;filter:none;transform:translateY(-2px)}
.qsegs .qstat.on span{color:#ffe28a;font-weight:800}
.qsegs .qstat b{font-size:15px}
.qgear{flex:none;width:44px;align-self:center;height:44px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 30%,#3b2384,#170b40 75%);box-shadow:0 0 0 2px #d9b25a,0 3px 0 #0b0624,0 0 14px -4px rgba(255,205,110,.7)}
.qgear svg{width:24px;height:24px;fill:none;stroke:#ffe28a;stroke-width:1.7;stroke-linejoin:round}
.qgear:active{transform:scale(.92)}
.qkeycode{font-family:'JetBrains Mono',monospace;font-size:16px;color:#fff;letter-spacing:.06em;word-break:break-all;margin:12px 0 0;padding:12px;border-radius:12px;border:1.5px dashed rgba(255,226,138,.5);background:rgba(0,0,0,.3)}
/* zero-card empty state */
/* no book yet: an empty display stand with a faint book outline (inviting, not an error) */
.qnobook{display:grid;grid-template-columns:104px 1fr;gap:12px;align-items:center;text-align:left;padding:14px 14px 16px}
.qstand{position:relative;width:104px;height:128px;margin:0;background:radial-gradient(closest-side,rgba(255,226,138,.2),rgba(255,226,138,0))}
.qstand .ghost{position:absolute;left:14px;right:14px;top:2px;bottom:22px;border:2.5px dashed rgba(255,226,138,.7);border-radius:6px 12px 12px 6px;background:linear-gradient(160deg,rgba(201,184,255,.1),rgba(20,14,52,.35));box-shadow:inset 6px 0 0 rgba(255,226,138,.16)}
.qstand .ghost b{position:absolute;left:50%;top:50%;width:40px;height:40px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,rgba(255,226,138,.55),rgba(255,226,138,0) 70%);animation:qnbglow 2.4s ease-in-out infinite}
.qstand .ledge{position:absolute;left:4px;right:4px;bottom:10px;height:15px;border-radius:5px;background:linear-gradient(180deg,#6a4a10,#3a2608);border-top:2px solid #ffe28a;box-shadow:0 8px 16px rgba(0,0,0,.5)}
.qwait{position:absolute;right:-12px;bottom:4px;width:48px;height:68px}
.qwait img{position:absolute;inset:0;width:48px;height:68px;object-fit:cover;border-radius:5px;border:1.5px solid #ffe28a;box-shadow:0 4px 10px rgba(0,0,0,.6),0 0 14px rgba(255,226,138,.45);transform:rotate(calc(8deg - var(--i)*7deg)) translateX(calc(var(--i)*-6px))}
.qwait em{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%) rotate(-3deg);white-space:nowrap;font-style:normal;font-size:10px;font-weight:900;letter-spacing:.05em;color:#1a1030;background:#9dffd0;border-radius:6px;padding:2px 6px;box-shadow:0 2px 0 #1a4a3a}
@keyframes qnbglow{50%{opacity:.35;transform:translate(-50%,-50%) scale(1.25)}}
.qnobook p{margin:0 0 10px;font-size:14.5px;line-height:1.38;color:#ddd5f7}.qnobook p b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;line-height:1.1;color:#ffe28a;margin-bottom:4px}
.qnbgo{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:0 12px;border-radius:14px;font-size:17px;font-weight:900;color:#1a1030;background:linear-gradient(180deg,#ffe28a,#e0a93a);border:2px solid #fff1bf;box-shadow:0 3px 0 #6a4a10,0 0 22px -4px rgba(255,226,138,.7)}
.qnbgo img{width:34px;height:34px;margin:-8px 0}
#qnbT{outline:none} /* focused for screen readers after a claim; it is text, not a control */
.qnbgo:focus-visible{outline:3px solid #9dffd0;outline-offset:3px}
@media (prefers-reduced-motion: reduce){.qstand .ghost b{animation:none}}
.qsteps{list-style:none;margin:6px 0 2px;padding:0;display:flex;flex-direction:column;gap:8px;counter-reset:qs}
.qsteps li{display:flex;gap:10px;align-items:center;padding:8px 10px 8px 8px;border-radius:11px;border:1.5px dashed rgba(255,226,138,.35);background:rgba(10,8,34,.5);text-align:left;counter-increment:qs;position:relative}
.qsteps li:before{content:counter(qs);position:absolute;left:-6px;top:-6px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-family:'Metal Mania',cursive;font-size:14px;color:#1a1030;background:#ffe28a;box-shadow:0 2px 0 #6a4a10}
.qsteps img{width:48px;height:48px;flex:none}
.qsteps b{display:block;font-size:15px;color:#fff}.qsteps small{display:block;font-size:13px;color:#d6ccf5;line-height:1.35}.qsteps small b{display:inline;font-size:inherit;color:#ffe28a}
.qsteps em{display:block;font-style:normal;font-size:12.5px;font-weight:800;color:#ffe28a;margin-top:3px}

/* ===== rewards always in reach ===== */
#qrewstrip{margin:2px 0 10px}
#qhudbar .qhact{flex:1 0 100%;min-width:0;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:6px;margin:6px 0 0}
.qha{display:flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:0 8px;border-radius:11px;font:inherit;cursor:pointer;white-space:nowrap}
.qha .si{width:24px;height:24px;flex:none}
.qha span{font-size:13.5px;font-weight:900;letter-spacing:.01em}
.qha b{font-size:11px;font-weight:800;opacity:.8}
.qha.scan{border:0;background:linear-gradient(180deg,#fff0b8,#ffd56a);color:#1a1030;box-shadow:0 3px 0 #8a5a12}
.qha.stamp{border:1.5px solid rgba(255,226,138,.55);background:rgba(10,7,30,.55);color:#ffe28a}
.qha:active{transform:translateY(2px)}.qha.scan:active{box-shadow:0 1px 0 #8a5a12}
html.qintro[data-view="quest"] #qhudbar .qhact{display:none}
@media (max-width:405px){.qha b{display:none}}@media (max-width:380px){.qha span{font-size:12.5px}}

/* Book page: just the book. No floating Scan/Stamp bar (scan lives on the cover, stamps inside the book) */
html[data-view="quest"] #qdock{display:none!important}
.qcovscan{position:relative;z-index:4;display:inline-flex;align-items:center;gap:6px;margin:0 auto 6px;min-height:40px;padding:4px 14px 4px 6px;border-radius:99px;
  border:1.5px solid rgba(255,226,138,.75);background:rgba(8,5,24,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);color:#fff;font:inherit;cursor:pointer;box-shadow:0 0 14px rgba(255,226,138,.3);animation:qcsglow 2.6s ease-in-out infinite}
.qcovscan .si{width:28px;height:28px}
.qcovscan span{font-size:13px;font-weight:900;letter-spacing:.02em}
.qcovscan b{font-size:11px;font-weight:800;color:#ffe28a;padding-left:6px;border-left:1px solid rgba(255,226,138,.35)}
.qcovscan:active{transform:scale(.96)}
@keyframes qcsglow{50%{box-shadow:0 0 22px rgba(255,226,138,.55)}}
@media (prefers-reduced-motion: reduce){.qcovscan{animation:none}}

/* Book page: settings cog + guide row, Quests bookmark, back links, reward code card */
.qbooktop{display:flex;align-items:center;gap:8px;margin:0 0 8px}
.qbooktop .qguide{margin:0;flex:1;width:auto;justify-content:space-around}
.qcog{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;border:1px solid rgba(255,226,138,.3);background:rgba(12,8,38,.55);cursor:pointer}
.qcog svg{width:26px;height:26px;fill:none;stroke:#ffe28a;stroke-width:1.5;stroke-linejoin:round;transition:transform .35s}
.qcog:active svg{transform:rotate(70deg)}
.qback{display:inline-flex;align-items:center;min-height:44px;margin:0 0 6px;padding:0 14px;border-radius:99px;border:1px solid rgba(255,226,138,.35);background:rgba(12,8,38,.55);color:#ffe28a;font:inherit;font-size:14px;font-weight:800;cursor:pointer}
.qfsq{display:inline-flex;align-items:center;gap:4px}.qfsq .si{width:22px;height:22px}
.qcodecard{display:block;width:100%;margin:0 0 12px;padding:14px 12px;border-radius:16px;border:2px solid #ffe28a;background:linear-gradient(160deg,rgba(255,226,138,.16),rgba(185,140,255,.12));color:#fff;font:inherit;text-align:center;cursor:pointer;box-shadow:0 0 20px rgba(255,226,138,.3);animation:qccglow 2.4s ease-in-out infinite}
.qcodecard .qcc-k{display:block;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#ffe28a}
.qcodecard code{display:block;margin:6px 0 4px;font-size:34px;font-weight:900;letter-spacing:.22em;color:#fff;text-shadow:0 0 14px rgba(255,226,138,.7)}
.qcodecard .qcc-n{display:block;font-size:13px;color:#d6ccf5}
@keyframes qccglow{50%{box-shadow:0 0 32px rgba(255,226,138,.55)}}
/* readable sizes in the top panel */
#qhudbar .st.cur small{font-size:10px!important;line-height:1.15}#qhudbar .st.cur small i{font-size:10px!important}
.qguide b{font-size:12px}.qguide small{font-size:11px}
#qhudbar .pl .qmini-lb em{font-size:10px}
@media (prefers-reduced-motion: reduce){.qcodecard{animation:none}}

#qhudbar .ttrow .hbst{margin-top:0;margin-left:0;gap:5px;font-size:11px}#qhudbar .ttrow .hbst .si{width:14px!important;height:14px!important}#qhudbar .ttrow .tt{flex:none;white-space:nowrap;overflow:visible}#qhudbar .ttrow{gap:2px 6px;flex-wrap:wrap}
@media (max-width:380px){#qhudbar .ttrow .tt{font-size:15px!important}#qhudbar .ttrow .hbst{gap:4px;font-size:10.5px}}
#qhudbar .xl.wave{height:15px;display:flex;align-items:center;gap:2px;background:none;overflow:visible;margin-top:5px;border-radius:0}
#qhudbar .xl.wave i{position:static;inset:auto;flex:1;min-width:2px;height:calc(var(--h)*100%);border-radius:2px;background:rgba(255,255,255,.14);box-shadow:none;transform:scaleY(var(--b,1));transform-origin:50% 50%;transition:transform .15s ease-out,background .25s,box-shadow .25s}
#qhudbar .xl.wave i.on{background:linear-gradient(180deg,#ffe28a,#ff7fd6 55%,#b98cff);box-shadow:0 0 6px rgba(185,140,255,.7)}
#qhudbar .xl.wave i.pop{animation:qwpop .26s ease-out}
@keyframes qwpop{50%{transform:scaleY(1.45);box-shadow:0 0 12px #ffe28a}}
#qhudbar .xl.wave.jam i.on{box-shadow:0 0 9px rgba(255,226,138,.8)}

.qjny{position:relative;text-align:center}
.qjburst{position:absolute;left:50%;top:-30px;width:220px;height:220px;margin-left:-110px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,226,138,.45),rgba(185,140,255,.18) 45%,transparent 70%);animation:qjb 1.4s ease-out both}
@keyframes qjb{from{transform:scale(.2);opacity:0}40%{opacity:1}to{transform:scale(1);opacity:.55}}
.qjkick{position:relative;display:inline-block;padding:4px 12px;border-radius:99px;background:linear-gradient(180deg,#fff0b8,#ffd56a);color:#1a1030;font-weight:900;font-size:11.5px;letter-spacing:.18em;text-transform:uppercase;animation:qjpop .5s cubic-bezier(.3,1.6,.5,1) both}
.qjny h3{position:relative;margin:8px 0 4px;font-family:'Metal Mania',cursive;font-weight:400;font-size:28px;color:#ffe28a;text-shadow:0 0 16px rgba(255,226,138,.5);animation:qjpop .6s .1s cubic-bezier(.3,1.6,.5,1) both}
.qjny p{position:relative;font-size:13.5px;margin:0 0 12px}
@keyframes qjpop{from{transform:scale(.6);opacity:0}}
.qjpath{position:relative;list-style:none;margin:0 0 14px;padding:0 0 0 4px;text-align:left}
.qjpath::before{content:"";position:absolute;left:25px;top:22px;bottom:22px;width:2px;background:linear-gradient(#ffe28a,rgba(185,140,255,.35))}
.qjpath li{position:relative;display:flex;align-items:center;gap:10px;padding:5px 0;opacity:0;animation:qjin .45s var(--d) ease-out forwards}
@keyframes qjin{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
.qjdot{position:relative;z-index:1;width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;background:#1b1542;border:1.5px solid rgba(255,226,138,.45)}
.qjdot img{width:36px;height:36px;filter:grayscale(.5) brightness(.8)}
.qjpath li.me .qjdot{border-color:#ffe28a;box-shadow:0 0 16px rgba(255,226,138,.7)}.qjpath li.me .qjdot img{filter:none}
.qjtx b{display:block;font-size:14.5px;color:#fff}.qjtx small{display:block;font-size:12px;color:#d6ccf5}
.qjpath li.me .qjtx b{color:#ffe28a}
.qjpath em{margin-left:auto;font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.06em;color:#1a1030;background:#ffe28a;padding:3px 8px;border-radius:99px}
@media (prefers-reduced-motion: reduce){.qjburst,.qjkick,.qjny h3,.qjpath li{animation:none;opacity:1}}

/* switch inside the top panel */
#qhudbar .qtabs.mini{--kw:40px;--tw:calc((100% - 6px - var(--kw))/4);flex:1 0 100%;width:auto;min-width:calc(100% + 4px);max-width:none;box-sizing:border-box;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr)) var(--kw)!important;overflow:visible;gap:0;margin:6px -2px 0;padding:3px;border-radius:12px;background:rgba(4,3,20,.55);border:1px solid rgba(255,226,138,.2)}
#qhudbar .qtabs.mini .qtab{flex-direction:row;justify-content:center;gap:4px;padding:5px 2px;border-radius:9px;min-height:32px}
#qhudbar .qtabs.mini .qtab .si,#qhudbar .qtabs.mini .qtab img.si{width:18px;height:18px}
#qhudbar .qtabs.mini .qtab span{font-size:11px;font-weight:800}
#qhudbar .qtabs.mini .qtab b{display:none}
#qhudbar .qtabs.mini .qtab{min-width:0}#qhudbar .qtabs.mini .qtab span{white-space:nowrap}
#qhudbar .qtabs.mini .qtabglide{top:3px;bottom:3px;left:3px;width:var(--tw);border-radius:9px;box-shadow:0 2px 0 #8a5a12;transform:none!important;transition:left .32s cubic-bezier(.3,1.3,.5,1)}
#qhudbar .qtabs.mini[data-on="log"] .qtabglide{left:calc(3px + 2*var(--tw))}#qhudbar .qtabs.mini[data-on="rewards"] .qtabglide{left:calc(3px + 3*var(--tw))}
html:not([data-view="quest"]) #qhudbar .qtabs.mini .qtabglide{opacity:0}
html:not([data-view="quest"]) #qhudbar .qtabs.mini .qtab.on{color:#cfc6f2}
#qhudbar .qtabs.mini .qkey{align-self:center;justify-self:center;display:grid;place-items:center;width:36px;height:36px;min-height:0;padding:0;margin:0;border-radius:50%;background:none}
#qhudbar .qtabs.mini .qkey svg{width:24px;height:24px;fill:none;stroke:#ffe28a;stroke-width:1.5;stroke-linejoin:round;opacity:.9;transition:transform .3s}
#qhudbar .qtabs.mini .qkey:active svg{transform:rotate(60deg)}
html.qintro[data-view="quest"] #qhudbar .qtabs.mini{display:none}
@media (max-width:370px){#qhudbar .qtabs.mini .qtab span{font-size:10px}#qhudbar .qtabs.mini .qtab .si{width:15px;height:15px}}
/* how-it-works guide on the book */
.qguide{display:flex;align-items:center;justify-content:center;gap:2px;margin:0 auto 8px;padding:5px 6px;width:max-content;max-width:100%;border-radius:14px;background:rgba(12,8,38,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border:1px solid rgba(255,226,138,.25)}
.qguide button{display:flex;align-items:center;gap:4px;padding:3px 5px;border:0;border-radius:9px;background:none;color:#fff;font:inherit;cursor:pointer;text-align:left}
.qguide button:active{background:rgba(255,226,138,.15)}
.qguide img{width:24px;height:24px;flex:none}
.qguide b{display:block;font-size:11.5px;line-height:1.05;color:#ffe28a}.qguide small{display:block;font-size:9.5px;line-height:1.1;color:#d6ccf5}
.qguide i{font-style:normal;color:rgba(255,226,138,.6);font-size:13px}

/* ===== Quests screen, decluttered ===== */
.qhubtop.slim{align-items:center;gap:8px;margin:2px 0 10px}
.qtabs{position:relative;flex:1;display:grid;grid-template-columns:repeat(4,1fr);padding:4px;border-radius:16px;background:rgba(8,6,30,.72);border:1px solid rgba(255,226,138,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.qtab{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 2px 6px;border:0;border-radius:12px;background:none;color:#cfc6f2;font:inherit;cursor:pointer;transition:color .2s}
.qtab .si{width:24px;height:24px;transition:transform .2s}
.qtab span{font-size:12.5px;font-weight:800;letter-spacing:.02em}
.qtab b{font-size:10.5px;font-weight:700;opacity:.75}
.qtab.on{color:#1a1030}.qtab.on .si{transform:scale(1.08)}.qtab.on b{opacity:.9}
.qtab.hot:not(.on) b{color:#ffe28a;opacity:1}
.qtabglide{position:absolute;z-index:0;top:4px;bottom:4px;left:4px;width:calc((100% - 8px)/4);border-radius:12px;background:linear-gradient(180deg,#fff0b8,#ffd56a);box-shadow:0 2px 0 #8a5a12,0 0 14px rgba(255,226,138,.35);transition:transform .32s cubic-bezier(.3,1.3,.5,1)}
.qtabs[data-on="log"] .qtabglide{transform:translateX(200%)}.qtabs[data-on="rewards"] .qtabglide{transform:translateX(300%)}
.qdecktab.off{opacity:.55}.qdecktab:not(.off) b{color:#ffe28a;opacity:1}
.qtab span{font-size:12px}
.qhubtop.slim .qgear{width:46px;height:46px;flex:none}
#v-quest.qintro > .qhubtop{display:none}
#v-quest.qintro-out > .qhubtop{animation:qhubin .5s cubic-bezier(.3,1.3,.5,1)}
@keyframes qhubin{from{opacity:0;transform:translateY(-10px)}}
#qarcslot:empty{display:none}#qarcslot{margin-bottom:12px}
#qsegbody{position:relative}
.qintroov{position:absolute;z-index:8;top:10px;left:10px;right:10px;padding:10px 12px 12px;border-radius:18px;
  background:rgba(12,8,38,.58);-webkit-backdrop-filter:blur(7px) saturate(1.2);backdrop-filter:blur(7px) saturate(1.2);border:1px solid rgba(255,226,138,.35);box-shadow:0 10px 30px rgba(0,0,0,.35);transition:opacity .35s,transform .35s}
.qintroov.gone{opacity:0;transform:translateY(-14px) scale(.97);pointer-events:none}
.qiohd{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.qiohd h3{flex:1;margin:0;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;color:#ffe28a;display:flex;align-items:center;gap:6px}
.qiohd h3 .si{width:28px;height:28px}
.qiostart{flex:none;padding:8px 16px;border-radius:99px;border:0;background:linear-gradient(180deg,#fff0b8,#ffd56a);color:#1a1030;font:inherit;font-weight:900;font-size:14px;box-shadow:0 3px 0 #8a5a12,0 0 16px rgba(255,226,138,.45);cursor:pointer;animation:qiopulse 2s ease-in-out infinite}
.qiostart:active{transform:translateY(2px);box-shadow:0 1px 0 #8a5a12}
@keyframes qiopulse{50%{box-shadow:0 3px 0 #8a5a12,0 0 26px rgba(255,226,138,.75)}}
.qintroov .qsteps{gap:6px;margin:0}
.qintroov .qsteps li{padding:6px 8px 6px 6px;background:rgba(10,8,34,.42);border-style:solid;border-color:rgba(255,255,255,.12)}
.qintroov .qsteps img{width:38px;height:38px}
.qintroov .qsteps b{font-size:14px}.qintroov .qsteps small{font-size:12px}.qintroov .qsteps em{font-size:11.5px}
@media (prefers-reduced-motion: reduce){.qiostart{animation:none}}

.qmini{width:100%;display:block;padding:8px 12px 6px;border-radius:14px;border:1px solid rgba(255,226,138,.3);background:rgba(10,8,34,.55);color:#fff;font:inherit;text-align:left;cursor:pointer}
.qmini:active{transform:scale(.985)}
.qmini-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:#d6ccf5}
.qmini-hd b{color:#ffe28a}.qmini-hd i{font-style:normal;font-weight:800;font-size:12px;color:#ffe28a;white-space:nowrap}
.qmini-path{position:relative;display:block;height:30px;margin:6px 12px 0}
.qmini-line{position:absolute;left:0;right:0;top:50%;height:3px;margin-top:-1.5px;border-radius:3px;background:rgba(255,255,255,.14)}
.qmini-line i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#b98cff,#ffe28a)}
.qmn{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;display:grid;place-items:center;background:#1b1542;border:1.5px solid rgba(255,255,255,.25);font-size:9px;color:#a99fd0}
.qmn b{font-weight:800}
.qmn.on{background:#ffe28a;border-color:#ffe28a;color:#1a1030}
.qmn.rw{width:26px;height:26px;margin:-13px 0 0 -13px;background:#241a55;border-color:rgba(255,226,138,.55)}
.qmn.rw img{width:22px;height:22px;filter:grayscale(.7) brightness(.75)}
.qmn.rw.on{background:#3a2a12;border-color:#ffe28a;box-shadow:0 0 10px rgba(255,226,138,.5)}.qmn.rw.on img{filter:none}
.qmn.me{box-shadow:0 0 0 3px rgba(255,226,138,.3),0 0 12px rgba(255,226,138,.8);animation:qmeglow 1.8s ease-in-out infinite}
.qmn.you0{width:10px;height:10px;margin:-5px 0 0 -5px;background:#ffe28a;border:0;box-shadow:0 0 10px #ffe28a;animation:qmeglow 1.8s ease-in-out infinite}
@keyframes qmeglow{50%{box-shadow:0 0 0 5px rgba(255,226,138,.15),0 0 18px rgba(255,226,138,.95)}}
.qmini-lb{position:relative;display:block;height:13px;margin:1px 12px 0}
.qmini-lb em{position:absolute;transform:translateX(-50%);font-style:normal;font-size:9.5px;letter-spacing:.04em;color:#ffe28a;opacity:.85;white-space:nowrap}
.qmini.ready{border-color:#ffe28a;box-shadow:0 0 16px rgba(255,226,138,.35)}

.qsteps li[data-step]{cursor:pointer;transition:background .15s,border-color .15s}
.qsteps li[data-step]:active{transform:scale(.985)}
.qsteps li[data-step]:hover{border-color:rgba(255,226,138,.7);background:rgba(30,22,70,.6)}
.qsteps .qgo{margin-left:auto;flex:none;font-size:22px;color:#ffe28a;opacity:.8;padding-left:4px}
#qbProg .qbgo{color:#ffe28a;font-weight:800;white-space:nowrap;text-decoration:underline;text-underline-offset:2px}
.qbook.qfresh{position:relative}
.qbook.qfresh::after{content:"";position:absolute;inset:-7px;border-radius:22px;pointer-events:none;z-index:6;border:2px solid rgba(217,184,255,.55);
  box-shadow:0 0 18px rgba(217,184,255,.45),inset 0 0 14px rgba(217,184,255,.25);animation:qfreshring 2s ease-in-out infinite}
@keyframes qfreshring{0%,100%{opacity:.35;transform:scale(.995)}50%{opacity:1;transform:scale(1.008);border-color:rgba(255,226,138,.75);box-shadow:0 0 30px rgba(255,226,138,.45),inset 0 0 18px rgba(217,184,255,.3)}}
.qbook.qfresh .qcover.painted .tapit{color:#ffe28a;animation:qtapglow 2s ease-in-out infinite}
@keyframes qtapglow{50%{text-shadow:0 1px 4px #000,0 0 14px rgba(255,226,138,.95)}}
@media (prefers-reduced-motion: reduce){.qbook.qfresh::after,.qmn.me,.qmn.you0,.qbook.qfresh .qcover.painted .tapit{animation:none}}
/* Quest Log groups */
.qgrp{display:flex;align-items:center;gap:10px;margin:16px 2px 8px;text-align:left}
.qgrp .si{width:40px;height:40px;flex:none}
.qgrp b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:20px;color:#ffe28a;line-height:1.1}
.qgrp small{display:block;font-size:12.5px;color:#d6ccf5}.qgrp small b{display:inline;font-family:inherit;font-size:inherit;font-weight:800}
.qspend{margin-top:12px}
/* pinned dock above the nav (Quests tab only) */
#qdock{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--navtop,86px) + 40px);width:calc(100% - 28px);max-width:452px;z-index:6;display:none;gap:8px}
html[data-view="quest"] #qdock{display:flex}
#qdock .qscan{flex:1.4;min-height:50px;font-size:20px;box-shadow:var(--gb-sh),0 8px 18px rgba(0,0,0,.55)}
#qdock .qscan .si,#qdock .qdstamp .si{width:32px;height:32px;margin:-8px 0 -8px -6px;flex:none}
#qdock .qdstamp{flex:1;min-height:50px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:16px;font-weight:800;font-size:14px;color:#ffe28a;background:rgba(22,12,58,.92);border:1.5px solid rgba(255,226,138,.6);box-shadow:inset 0 0 0 1px rgba(255,236,170,.08),0 3px 0 #0b0624,0 8px 18px rgba(0,0,0,.55);backdrop-filter:blur(8px)}
#qdock .qdstamp:active{transform:translateY(2px)}
/* HUD bar progress line */
#qhudbar{flex-wrap:wrap;row-gap:0}
/* header-panel tabs: a slim row inside the bottom of the framed header (username chip left, live pill right) */
#qtabrow{position:relative;z-index:6;order:9;flex:1 0 100%;width:100%;box-sizing:border-box;margin:3px 0 0;padding:0 2px;display:flex;align-items:center;gap:8px;pointer-events:none;cursor:default}
#qtabrow{gap:6px!important}
#qtabrow .qonl,#qtabrow .qlive{flex:1 1 0;min-width:0;height:20px;box-sizing:border-box;margin:0!important;max-width:none!important;border-radius:10px;background:#120c34;border:1px solid rgba(255,226,138,.45);box-shadow:0 2px 6px rgba(0,0,0,.4),0 0 12px -4px rgba(185,140,255,.7)}
#qtabrow .qonl{display:flex;align-items:center;justify-content:center;padding:0 8px;overflow:hidden}
#qtabrow .qonl:has(.livestats[hidden]){display:none}
#qtabrow>*{pointer-events:auto}
#qtabrow[hidden],#qtabrow.none{display:none}
/* "Set your username": a see-through glowing tag floating over the level crest in the RPG panel */
#qhudbar .qnametab{position:absolute;z-index:7;left:50%;bottom:-8px;transform:translateX(-50%);display:flex;align-items:center;gap:0;height:15px;box-sizing:border-box;border-radius:8px;cursor:pointer;white-space:nowrap;
  background:rgba(30,18,70,.35);border:1px solid rgba(255,236,170,.7);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);box-shadow:0 0 8px rgba(255,214,120,.55),inset 0 0 6px rgba(255,226,138,.35);animation:qnameglow 1.6s ease-in-out infinite}
#qhudbar .qnametab .go2{padding:0 0 0 5px;font:900 8px/13px Outfit,sans-serif;letter-spacing:.03em;color:#fff4c8;text-shadow:0 0 6px rgba(255,214,120,.9),0 1px 2px #000;background:none;border:0;white-space:nowrap}
#qhudbar .qnametab .x{padding:0 4px 0 2px;font:900 9.5px/13px Outfit,sans-serif;color:#ffe28a;background:none;border:0;opacity:.75}
@keyframes qnameglow{50%{box-shadow:0 0 12px 1px rgba(255,214,120,.85),inset 0 0 8px rgba(255,226,138,.5)}}
/* one live pill: "3 online · 148 fans" and "Moonie joined 5m" take turns in the same spot */
#qtabrow .qlive{position:relative;margin:0;min-width:0;max-width:100%;height:20px;box-sizing:border-box;display:grid;align-items:center;padding:0 10px;border-radius:11px;
  background:#120c34;border:1px solid rgba(255,226,138,.45);box-shadow:0 2px 6px rgba(0,0,0,.45),0 0 12px -4px rgba(185,140,255,.7);font:600 10.5px/1 Outfit,sans-serif;color:#d9d1ff;white-space:nowrap;overflow:hidden}
#qtabrow .qlive[hidden]{display:none}
#qtabrow .qlive .sl{grid-area:1/1;display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;opacity:0;transform:translateY(7px);transition:opacity .35s,transform .45s cubic-bezier(.2,1.2,.4,1)}
#qtabrow .qlive .sl.on{opacity:1;transform:none}
#qtabrow .qlive .sl.off{transform:translateY(-7px)}
#qtabrow .qlive .sl[hidden]{display:none}
#qtabrow .qlive b{flex:0 1 auto;min-width:0;color:#ffe28a;font-weight:800;overflow:hidden;text-overflow:ellipsis}
#qtabrow .qlive small{flex:none;color:#9c93c9;font-size:9.5px}
#qtabrow .qlive .dot{width:6px;height:6px;border-radius:50%;background:#ffe28a;box-shadow:0 0 6px #ffe28a;flex:none}
#qtabrow .qonl .livestats{display:flex;align-items:center;margin:0!important;font:600 10px/1 Outfit,sans-serif;white-space:nowrap;letter-spacing:.02em;color:#d9d1ff;opacity:1!important}
#qtabrow .qonl .livestats b{color:#fff;font-size:10.5px;font-weight:800}
#qtabrow .qonl .livestats .ldot{width:6px;height:6px;margin-right:5px}
#qtabrow .qonl .livestats #lsTotalWrap{margin-left:0}
#qtabrow .qonl .livestats #lsTotalWrap::before{content:"·";margin:0 4px;color:rgba(255,226,138,.6)}
@media (max-width:374px){#qtabrow .qlive{font-size:10px;padding:0 8px}}
@media (prefers-reduced-motion:reduce){#qhudbar .qnametab{animation:none}#qtabrow .qlive .sl{transition:none}}

@media (max-width:430px){#qhudbar .hbst em{display:none}}
#qhudbar .pl{flex:1 0 100%;font-size:11.5px;line-height:1.2;color:#d9d6ff;margin:3px 0 -2px;padding:4px 4px 0;border-top:1px dashed rgba(255,226,138,.25);cursor:pointer;display:block}
#qhudbar .pl .qmini-hd{font-size:11.5px}#qhudbar .pl .qmini-hd i{font-size:11px}
#qhudbar .pl .qmini-path{height:22px;margin:3px 10px 0}
#qhudbar .pl .qmn{width:13px;height:13px;margin:-6.5px 0 0 -6.5px;font-size:7.5px;border-width:1px}
#qhudbar .pl .qmn.rw{width:20px;height:20px;margin:-10px 0 0 -10px}#qhudbar .pl .qmn.rw img{width:17px;height:17px}
#qhudbar .pl .qmn.you0{width:8px;height:8px;margin:-4px 0 0 -4px}
#qhudbar .pl .qmini-lb{height:11px;margin:0 10px}#qhudbar .pl .qmini-lb em{font-size:8.5px}
#qhudbar .pl.ready .qmini-hd{color:#ffe28a}
#qhudbar .pl b{color:#ffe28a}
/* scanner: light, typed code, camera-blocked help */
#qscanner .scbar{position:absolute;left:0;right:0;bottom:calc(3% + env(safe-area-inset-bottom,0px));display:flex;justify-content:center;gap:10px}
#qscanner .scbar button{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;background:rgba(14,8,40,.8);border:1.5px solid rgba(255,226,138,.55);color:#ffe28a;font-weight:800;font-size:13px}
#qscanner .scbar button[hidden]{display:none}
#qscanner .scbar svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}
#qscanner .torch[aria-pressed="true"]{background:#ffe28a;color:#1a1030}
#qscanner.blocked .frame,#qscanner.blocked .msg,#qscanner.blocked .meter,#qscanner.blocked .scbar{display:none}
#qscanner .denied{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:calc(100% - 32px);max-width:380px;max-height:calc(100% - 40px);overflow:auto;padding:20px;border-radius:20px;text-align:center;background:linear-gradient(160deg,#17145a,#0a092c);border:1px solid rgba(255,226,138,.4);box-shadow:0 0 40px -8px rgba(185,140,255,.8)}
#qscanner .denied[hidden]{display:none}
#qscanner .denied img{width:84px;height:84px}
#qscanner .denied h3{font-family:'Metal Mania',cursive;font-weight:400;font-size:28px;color:#ffe28a;margin:4px 0}
#qscanner .denied p{color:#d6ccf5;font-size:14px;margin:0 0 10px}
#qscanner .denied ol{text-align:left;color:#d6ccf5;font-size:13px;line-height:1.45;margin:0 0 14px 18px;display:flex;flex-direction:column;gap:6px}
#qscanner .denied ol b{color:#fff}
#qscanner .denied .btn{margin-top:8px}
/* modal buttons match the app's plaque buttons */
.qmodal .row2 .go{background:var(--gb-fill)!important;border:2px solid var(--gb-rim,#d9b25a)!important;color:#ffeab8!important;box-shadow:var(--gb-sh);font-family:'Metal Mania',cursive;font-weight:400!important;font-size:19px;min-height:46px}
.qmodal .row2 .no{min-height:46px;color:#ffe28a!important;border:1.5px solid rgba(255,226,138,.55)!important;background:rgba(22,12,58,.55)}
.qmodal .btn .si{width:30px;height:30px}
/* tall pop-ups scroll instead of running off small screens */
.qmodal{overflow-y:auto;overscroll-behavior:contain;place-items:start center;padding:max(20px,env(safe-area-inset-top)) 14px max(20px,env(safe-area-inset-bottom))}
.qmodal .box{margin:auto 0;max-height:calc(100dvh - 40px);overflow-y:auto;overscroll-behavior:contain}
/* the Close book tag only shows once the cover is open */
.qbookin:has(.qcover:not(.open)) .qclose{display:none}
/* bigger tap areas without changing the look */
.qnav button,.qdeckrow .draw{position:relative}
.qnav button::before{content:"";position:absolute;inset:-5px}
.qclose::before{content:"";position:absolute;inset:-9px -4px}
/* Chapter headings sit on the gold moon in the page art: a dark ink outline keeps them readable */
.qbook .qpage:not(.first)>h3{filter:drop-shadow(0 0 1px #0d0620) drop-shadow(0 0 1px #0d0620) drop-shadow(0 1px 1.5px #0d0620) drop-shadow(0 0 7px rgba(8,4,24,.95))!important}
.qdeckrow .draw::before{content:"";position:absolute;inset:-6px -4px}
.qitem button.can{background:var(--gb-fill)!important;border:1.5px solid var(--gb-rim,#d9b25a)!important;color:#ffeab8!important;animation:none!important}
#sdearn{scroll-margin-top:20px}
/* ---------- full-screen Collector's Book + card viewer ---------- */
.qinsp .qix.qfsx,.qfsarr{-webkit-tap-highlight-color:transparent;font-family:'Metal Mania',cursive;font-weight:400;color:#ffe28a;background:var(--gb-fill);border:2px solid #ffe28a;
  box-shadow:0 0 0 2.5px #f3eeff,0 4px 0 2.5px #0b0624,0 9px 18px rgba(0,0,0,.6),inset 0 0 0 1.5px rgba(255,236,170,.2);text-shadow:0 1px 0 #0b0624}
.qfsx svg,.qfsarr svg{fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
html.qfs-lock,html.qfs-lock body{overflow:hidden!important;overscroll-behavior:none}
.qinsp.qfs,.qinsp.qfv{display:grid;justify-items:stretch;align-items:stretch;justify-content:stretch;align-content:stretch;grid-template-columns:minmax(0,1fr);gap:0;backdrop-filter:none;-webkit-backdrop-filter:none;
  background:radial-gradient(ellipse 75% 65% at 50% 48%,transparent 30%,rgba(2,2,12,.88) 100%),linear-gradient(180deg,rgba(4,5,26,.5),rgba(4,5,26,.72) 60%,rgba(4,5,26,.9)),url(img/bg/quest-bg.webp) center/cover no-repeat,#04051a}
.qinsp.qfs{opacity:1;background:none!important;z-index:140;grid-template-rows:auto minmax(0,1fr) auto;padding:calc(var(--safe-t,0px) + 10px) 12px calc(var(--safe-b,0px) + 10px)}
.qinsp.qfv{z-index:150;grid-template-rows:auto minmax(0,1fr) auto;padding:calc(var(--safe-t,0px) + 10px) 0 0;background-color:#04051a}
.qinsp.qfs::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .55s ease;
  background:radial-gradient(ellipse 75% 65% at 50% 48%,transparent 30%,rgba(2,2,12,.9) 100%),linear-gradient(180deg,rgba(4,5,26,.55),rgba(4,5,26,.74) 60%,rgba(4,5,26,.92)),url(img/bg/quest-bg.webp) center/cover no-repeat,#04051a}
.qinsp.qfs.on::before{opacity:1}
.qinsp.qfs.closing::before{transition-duration:.5s;transition-delay:.05s}
.qfs .qfstop,.qfs .qfsbar{opacity:0;transform:translateY(-8px);transition:opacity .35s ease .25s,transform .35s ease .25s}
.qfs .qfsbar{transform:translateY(8px)}
.qfs.on .qfstop,.qfs.on .qfsbar{opacity:1;transform:none}
.qfs.closing .qfstop,.qfs.closing .qfsbar{opacity:0;transition-delay:0s;transition-duration:.25s;pointer-events:none}
.qfstop{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:50px;width:100%;max-width:1100px;margin:0 auto;padding:0 2px}
.qfsttl b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:25px;line-height:1;background:linear-gradient(180deg,#fff3c4,#f2c86a 45%,#b07a22 70%,#ffe7a3);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1px 0 rgba(0,0,0,.85)) drop-shadow(0 0 8px rgba(255,200,90,.35))}
.qfsttl span{display:block;margin-top:3px;font-size:10px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:#d6ccf5}
.qinsp .qix.qfsx{position:relative;top:auto;right:auto;flex:none;width:auto;height:auto;display:inline-flex;align-items:center;gap:5px;padding:6px 15px 6px 10px;border-radius:999px;font-size:18px;transform:rotate(-3deg);transition:transform .15s}
.qfs .qix.qfsx{font-size:20px;padding:5px 16px 5px 6px;color:#fff3c4;border-color:#ffe28a;box-shadow:0 0 0 2.5px #f3eeff,0 4px 0 2.5px #0b0624,0 9px 18px rgba(0,0,0,.6),0 0 22px 2px rgba(255,205,110,.55),inset 0 0 0 1.5px rgba(255,236,170,.25);animation:qfsglow 2.6s ease-in-out infinite}
.qfs .qix.qfsx img{width:34px;height:34px;margin:-8px 0;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}
@keyframes qfsglow{50%{box-shadow:0 0 0 2.5px #f3eeff,0 4px 0 2.5px #0b0624,0 9px 18px rgba(0,0,0,.6),0 0 30px 6px rgba(255,205,110,.75),inset 0 0 0 1.5px rgba(255,236,170,.25)}}
.qinsp .qix.qfsx svg{width:18px;height:18px}
.qinsp .qix.qfsx::before{content:"";position:absolute;inset:-8px}
.qinsp .qix.qfsx:active{transform:rotate(-3deg) translateY(2px) scale(.96)}
.qfsstage{position:relative;display:grid;place-items:center;min-height:0;touch-action:none;user-select:none;-webkit-user-select:none}
.qfs .qbook{margin:0!important;max-width:none!important;width:var(--fsbw,360px)}
.qbook .qnav,.qbook .qclose{display:none!important}
html.qfs-lock #qfx{z-index:168}html.qfs-lock .qdrop{z-index:165}html.qfs-lock .qfloat,html.qfs-lock .qlvlup{z-index:170}html.qfs-lock .toast{z-index:172}
.qfs .qslot{cursor:zoom-in}
.qfsstage img,.qfvstage img{-webkit-user-drag:none;user-drag:none}
.qfsbar{display:flex;align-items:center;justify-content:center;gap:20px;min-height:64px;padding-top:6px}
.qfsarr{position:relative;width:52px;height:52px;flex:none;border-radius:50%;display:grid;place-items:center;transition:transform .15s,opacity .2s}
.qfsarr svg{width:24px;height:24px}
.qfsarr::before{content:"";position:absolute;inset:-6px}
.qfsarr[data-d="-1"]{transform:rotate(-4deg)}.qfsarr[data-d="1"]{transform:rotate(4deg)}
.qfsarr:active{transform:translateY(2px) scale(.94)}
.qfsarr:disabled{opacity:.28;pointer-events:none}
.qfspg{min-width:130px;text-align:center}
.qfspg b{display:inline-block;padding:3px 16px 4px;border-radius:12px;background:rgba(8,5,26,.88);border:1.5px solid rgba(255,226,138,.8);box-shadow:0 0 14px -2px rgba(255,205,110,.45),0 3px 8px rgba(0,0,0,.6);font-family:'Metal Mania',cursive;font-weight:400;font-size:23px;line-height:1.15;color:#fff1c2;letter-spacing:.05em;text-shadow:0 0 8px rgba(255,190,90,.6),0 1px 0 #000}
.qfspg span{display:block;white-space:nowrap;font-size:11px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#b9b0e0;margin-top:2px}
.qfspg .dots{display:flex;justify-content:center;gap:5px;margin-top:5px}
.qfspg .dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,226,138,.25);transition:background .2s,transform .2s}
.qfspg .dots i.on{background:#ffe28a;transform:scale(1.3);box-shadow:0 0 6px rgba(255,210,110,.9)}
/* card viewer */
.qfvtop{padding:0 12px}
.qfvno{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.2em;color:#ffe28a}
.qfvno{padding:4px 12px 4px 10px;border-radius:12px;background:rgba(8,5,26,.88);border:1.5px solid rgba(255,226,138,.8);box-shadow:0 0 14px -2px rgba(255,205,110,.45);font-size:13px!important}
.qfvno b{font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;letter-spacing:.02em;color:#fff1c2;text-shadow:0 0 8px rgba(255,190,90,.6),0 1px 0 #000}
.qfvstage{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px;min-height:0;padding:4px 8px;touch-action:none;user-select:none;-webkit-user-select:none}
.qfvstage .qfsarr{width:44px;height:44px;z-index:2}.qfvstage .qfsarr svg{width:20px;height:20px}
.qfvwrap{position:relative;height:100%;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;perspective:1300px;transition:transform .25s ease,opacity .25s}
.qfv .qicard{width:var(--fvw,260px);flex:none;cursor:pointer;outline:none}
.qfv .qicard.in-l{animation:qfvinl .4s cubic-bezier(.2,1.1,.3,1)}.qfv .qicard.in-r{animation:qfvinr .4s cubic-bezier(.2,1.1,.3,1)}
@keyframes qfvinl{from{opacity:0;translate:-60px 0;rotate:-6deg}}@keyframes qfvinr{from{opacity:0;translate:60px 0;rotate:6deg}}
.qfv .qicard.flipping{transition:transform .65s cubic-bezier(.3,1.25,.4,1)}
.qfv .qicard:focus-visible .fr{outline:3px solid #7cc4ff;outline-offset:4px}
.qfv .qicard.locked .fr img.art{filter:grayscale(.7) brightness(.55) contrast(1.15)}
.qfv .qicard.locked .fr::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,transparent 20%,rgba(5,4,20,.6) 78%)}
.qfv .qicard .fr img.lk{position:absolute;z-index:1;left:50%;top:40%;width:40%;height:auto;transform:translate(-50%,-50%) rotate(-6deg);filter:drop-shadow(0 4px 8px rgba(0,0,0,.8))}
.qfv .qicard .rib{position:absolute;z-index:2;left:-6%;right:-6%;top:64%;padding:7px 0;text-align:center;font-size:12px;font-weight:900;letter-spacing:.22em;color:#2a0a24;background:linear-gradient(90deg,#ff9fe0,#ffc4ec 50%,#ff9fe0);transform:rotate(-8deg);box-shadow:0 3px 10px rgba(0,0,0,.6);border-top:1.5px dashed rgba(42,10,36,.45);border-bottom:1.5px dashed rgba(42,10,36,.45)}
.qfvhint{font-size:9.5px;font-weight:800;letter-spacing:.22em;color:#d6ccf5;opacity:.85;text-align:center}
.qfvsheet{position:relative;width:100%;max-width:560px;margin:0 auto;max-height:42dvh;overflow-y:auto;overscroll-behavior:contain;padding:12px 10px calc(var(--safe-b,0px) + 14px);
  border-radius:22px 22px 0 0;background:linear-gradient(180deg,rgba(12,10,46,.55),rgba(6,5,26,.92) 30%);box-shadow:0 -10px 30px -10px rgba(0,0,0,.8);-webkit-overflow-scrolling:touch}
.qfvsheet .grab{display:block;width:44px;height:4px;margin:0 auto 6px;border-radius:9px;background:rgba(255,226,138,.45)}
.qfv .qfvinfo .qtcg{margin:0!important;animation:none}
.qfv .qfvinfo .qtcg .side{margin-bottom:2px}
.qfv .qinspbtn{display:none}
@media (min-width:900px){
  .qinsp.qfv{grid-template-columns:minmax(0,1fr) min(430px,36vw);grid-template-rows:auto minmax(0,1fr);padding-bottom:16px}
  .qfv .qfvtop{grid-column:1/-1;max-width:none}
  .qfvstage{padding:10px 24px}
  .qfvstage .qfsarr{width:54px;height:54px}
  .qfvsheet{grid-column:2;grid-row:2;align-self:center;max-height:100%;margin:0 20px 0 0;border-radius:22px;padding:14px 12px;background:rgba(6,5,26,.55)}
  .qfvsheet .grab{display:none}
}
@media (max-width:374px){.qfspg span{letter-spacing:.1em}.qfsbar{gap:12px}}
/* chapter headings + card ranges sit on dark gold-rimmed plates, readable over the moon art */
.qbook .qpage:not(.first)>h3{display:table!important;margin:-4px auto 5px!important;padding:1px 18px 3px!important;border-radius:14px;background:rgba(8,5,26,.86)!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;-webkit-text-fill-color:#ffe28a!important;color:#ffe28a!important;border:1.5px solid rgba(255,226,138,.8);box-shadow:0 0 14px -2px rgba(255,205,110,.5),0 3px 8px rgba(0,0,0,.7);filter:none!important;font-size:25px!important;line-height:1.12!important}
.qbook .qpage:not(.first)>h3>span{background:linear-gradient(180deg,#fff8dc 0%,#ffe08a 42%,#e7ad48 66%,#fff1c2 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.qbook .qpage:not(.first)>.ch{display:table;margin:0 auto 9px!important;padding:3px 12px 2px;border-radius:99px;background:rgba(8,5,26,.86);border:1px solid rgba(255,226,138,.6);color:#ffe9a8!important;font-size:13px!important;font-weight:800;letter-spacing:.16em!important;opacity:1!important;text-shadow:0 1px 0 #000;box-shadow:0 2px 6px rgba(0,0,0,.6)}
@media (prefers-reduced-motion: reduce){.qfv .qicard.in-l,.qfv .qicard.in-r,.qfs .qfsx{animation:none!important}.qfv .qicard.flipping{transition:none}.qfvwrap{transition:none}}
/* ===== card pages: slots always fit inside the page (sized from the page itself, not fixed px) ===== */
.qbook .qpage{display:flex;flex-direction:column;align-items:center;padding:4.6% 6% 9.5% 7.4%!important;container-type:size}
.qbook .qpage.first{padding-top:44%!important}
.qbook .qpage>.qslots{flex:1 1 auto;min-height:0;align-self:stretch;container-type:size;display:grid;grid-template-columns:repeat(2,auto);grid-auto-rows:max-content;justify-content:center;align-content:center;gap:10px 14px;padding:0 4%}
.qbook .qslots>.qslot{width:min(calc((100cqw - 14px)/2),calc((100cqh - 12px)/2*5/7))}
.qbook .qpage>.qreward{flex:none;display:flex;align-items:center;gap:8px;margin:6px 0 0;padding:4px 14px 4px 6px;min-height:44px;border:0;border-radius:99px;background:rgba(8,5,26,.82);box-shadow:inset 0 0 0 1px rgba(255,226,138,.5),0 3px 8px rgba(0,0,0,.6);color:#fff;font:inherit;text-align:left;cursor:pointer}
.qbook .qpage>.qreward img{width:34px;height:34px;flex:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
.qbook .qpage>.qreward b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:15px;line-height:1.1;color:#ffe28a}
.qbook .qpage>.qreward small{display:block;font-size:11px;color:#d6ccf5}
.qbook .qpage>.qreward.ready{box-shadow:inset 0 0 0 1.5px #ffe28a,0 0 16px rgba(255,226,138,.45)}
.qinsp.qfs .qbook{margin-top:40px!important}
html.qfs-lock .qmodal{z-index:160}
/* Book tab: the guide row + cog ride on the book's top edge as a glass strip, so the whole closed book fits above the dock */
.qbook>.qbooktop{position:absolute;z-index:7;top:2.2%;left:4%;right:4%;margin:0;gap:6px;pointer-events:none}
.qbook>.qbooktop>*{pointer-events:auto}
.qbook>.qbooktop .qguide{flex:1;min-width:0;justify-content:space-around;padding:3px 4px;border-radius:12px;background:rgba(10,6,30,.5);border-color:rgba(255,226,138,.3);box-shadow:0 4px 14px rgba(0,0,0,.35)}
.qbook>.qbooktop .qguide button{min-height:40px;padding:2px 4px;gap:4px}
.qbook>.qbooktop .qguide img{width:22px;height:22px}
.qbook>.qbooktop .qguide b{font-size:12px}.qbook>.qbooktop .qguide small{font-size:11px}
.qbook>.qbooktop .qguide i{font-size:12px}
.qbook>.qbooktop .qcog{width:44px;height:44px;background:rgba(10,6,30,.5);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.qfs .qbook>.qbooktop,.qbook:has(.qcover.open)>.qbooktop,.qbook.prep>.qbooktop{display:none}
/* narrow books (short phones): the strip drops its second lines, then the arrows, so it always fits on the cover */
.qbook.qb-narrow>.qbooktop{left:3%;right:3%;gap:4px}
.qbook.qb-narrow>.qbooktop .qguide{padding:2px 3px}.qbook.qb-narrow>.qbooktop .qguide small{display:none}
.qbook.qb-narrow>.qbooktop .qguide button{min-height:38px;padding:2px 3px;gap:3px}.qbook.qb-narrow>.qbooktop .qguide img{width:20px;height:20px}
.qbook.qb-tiny>.qbooktop .qguide{display:none}.qbook.qb-tiny>.qbooktop{justify-content:flex-end}
#v-quest .qbook{margin-bottom:var(--qbmb,44px)!important}
.qbook.qb-narrow>.qbooktop .qcog{position:relative;width:38px;height:38px}.qbook.qb-narrow>.qbooktop .qcog::before{content:"";position:absolute;inset:-3px}
.qbook.qb-narrow>.qbooktop .qcog svg{width:22px;height:22px}
/* ===== index tabs: stitched leather tabs that slide out of the top edge once the book is open ===== */
.qidx{display:none}
.qfs .qidx{display:flex;position:absolute;z-index:0;right:7%;bottom:100%;gap:5px;align-items:flex-end;pointer-events:none}
.qit{position:relative;display:flex;align-items:center;gap:6px;height:34px;margin-bottom:-6px;padding:0 13px 6px;border:0;border-radius:10px 10px 0 0;cursor:pointer;pointer-events:auto;font:inherit;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .6 -.05'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23n)'/%3E%3C/svg%3E"),radial-gradient(130% 120% at 35% 0%,rgba(255,255,255,.13),transparent 55%),linear-gradient(180deg,var(--leaA),var(--leaB));
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--metal) 38%,rgba(0,0,0,.6)),inset 0 2px 1px -1px rgba(255,255,255,.18),inset 0 -7px 9px -5px rgba(0,0,0,.55),0 -2px 6px rgba(0,0,0,.45);
  transform:translateY(100%);opacity:0;transition:transform .55s cubic-bezier(.3,1.35,.5,1),opacity .3s,height .25s,filter .25s;-webkit-tap-highlight-color:transparent}
/* the tab is cut from the equipped cover: its leather (from the cover art), its thread, its metal */
.qbook{--leaA:#2b2868;--leaB:#14113a;--thread:rgba(190,170,240,.7);--metal:#d4b46a;--ink:#d9cff5}
.qbook[data-cover="blood"]{--leaA:#6a1222;--leaB:#30060f;--thread:rgba(225,160,170,.65);--metal:#c9ccd6;--ink:#f0c9cf}
.qbook[data-cover="ember"]{--leaA:#55301e;--leaB:#24120a;--thread:rgba(232,165,96,.7);--metal:#c9a36a;--ink:#f2d2b0}
.qbook[data-cover="frost"]{--leaA:#253c7c;--leaB:#111c44;--thread:rgba(190,215,255,.75);--metal:#dfe8f5;--ink:#dbe8ff}
.qbook[data-cover="leviathan"]{--leaA:#14535a;--leaB:#082528;--thread:rgba(143,230,220,.65);--metal:#d9c08a;--ink:#c8f2ec}
.qbook[data-cover="midnight"]{--leaA:#3e2380;--leaB:#1b0e3e;--thread:rgba(199,166,255,.7);--metal:#c9c2d8;--ink:#e2d4ff}
.qbook[data-cover="raven"]{--leaA:#3a2070;--leaB:#180c34;--thread:rgba(224,184,110,.65);--metal:#c9a36a;--ink:#e8dcff}
.qbook[data-cover="serpent"]{--leaA:#15462e;--leaB:#082014;--thread:rgba(159,220,174,.65);--metal:#d9dde2;--ink:#d2f0da}
.qit::before{content:"";position:absolute;inset:3.5px 4px 0;border:1px dashed var(--thread);border-bottom:0;border-radius:7px 7px 0 0;pointer-events:none;opacity:.85}
.qit::after{content:"";position:absolute;inset:-10px -3px -6px}
.qit span{position:relative;font-family:'Metal Mania',cursive;font-size:17px;line-height:1;letter-spacing:.03em;color:var(--ink);text-shadow:0 -1px 0 rgba(0,0,0,.75),0 1px 0 rgba(255,255,255,.16)}
.qit b{position:relative;min-width:22px;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:900;line-height:1.35;text-align:center;color:var(--ink);background:rgba(0,0,0,.38);box-shadow:inset 0 1px 2px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.12),0 0 0 1px color-mix(in srgb,var(--metal) 45%,transparent)}
.qit .nw{position:absolute;top:3px;right:3px;width:8px;height:8px;border-radius:50%;background:var(--metal);box-shadow:0 0 0 1.5px rgba(0,0,0,.6),0 0 7px var(--metal);animation:qnwp 1.4s ease-in-out infinite}
@keyframes qnwp{50%{transform:scale(1.35)}}
.qit:not(.on){filter:brightness(.66) saturate(.85);height:29px}
.qit.on{height:38px}
.qit.on::before{opacity:1}
.qit:active{filter:brightness(1.08)}
.qit:focus-visible{outline:2px solid var(--metal);outline-offset:2px}
.qfs .qbook:has(.qcover.open) .qit{transform:none;opacity:1}
.qfs .qbook:has(.qcover.open) .qit[data-to="quests"]{transition-delay:.12s,.12s,0s,0s}
.qfs.closing .qit{transform:translateY(100%)!important;opacity:0!important;transition-delay:0s!important}
/* ===== "Draw a card": a stitched leather pull-tab cut from the same cover, hanging from the bottom edge of the Cards pages ===== */
.qdrawtab{display:none}
.qinsp.qfs .qbook:has(.qdrawtab){margin-bottom:28px!important}
.qfs .qdrawtab{display:flex;position:absolute;z-index:0;left:7%;top:100%;align-items:center;gap:7px;height:38px;margin-top:-6px;padding:6px 14px 0 9px;border:0;border-radius:0 0 11px 11px;cursor:pointer;font:inherit;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .6 -.05'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23n)'/%3E%3C/svg%3E"),radial-gradient(130% 120% at 35% 100%,rgba(255,255,255,.12),transparent 55%),linear-gradient(0deg,var(--leaA),var(--leaB));
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--metal) 38%,rgba(0,0,0,.6)),inset 0 -2px 1px -1px rgba(255,255,255,.16),inset 0 7px 9px -5px rgba(0,0,0,.6),0 4px 8px rgba(0,0,0,.5);
  transform:translateY(-100%);opacity:0;pointer-events:none;transition:transform .55s cubic-bezier(.3,1.35,.5,1) .2s,opacity .3s .2s,filter .2s;-webkit-tap-highlight-color:transparent}
.qdrawtab::before{content:"";position:absolute;inset:0 4px 3.5px;border:1px dashed var(--thread);border-top:0;border-radius:0 0 8px 8px;pointer-events:none;opacity:.9}
.qdrawtab::after{content:"";position:absolute;inset:-4px -4px -10px}
.qdrawtab .l{position:relative;font-family:'Metal Mania',cursive;font-size:17px;line-height:1;letter-spacing:.03em;color:var(--ink);text-shadow:0 -1px 0 rgba(0,0,0,.75),0 1px 0 rgba(255,255,255,.16);white-space:nowrap}
.qdrawtab .stk{position:relative;width:24px;height:26px;flex:none}
.qdrawtab .stk i{position:absolute;left:4px;top:1px;width:16px;height:23px;border-radius:3px;background:url(img/cards/back.jpg) center/cover;box-shadow:0 0 0 1px color-mix(in srgb,var(--metal) 70%,transparent),0 1px 3px rgba(0,0,0,.7);transition:transform .3s}
.qdrawtab .stk i:nth-child(1){transform:rotate(-14deg) translateX(-3px)}.qdrawtab .stk i:nth-child(2){transform:rotate(9deg) translateX(3px)}
.qdrawtab.one .stk i:nth-child(-n+2){display:none}
.qdrawtab.shuffle .stk i:nth-child(odd){animation:qdriffL .5s ease-in-out 2}
.qdrawtab.shuffle .stk i:nth-child(even){animation:qdriffR .5s ease-in-out 2}
@keyframes qdriffL{50%{transform:translate(-10px,-6px) rotate(-22deg)}}
@keyframes qdriffR{50%{transform:translate(10px,-6px) rotate(20deg)}}
.qdrawtab.shuffle{animation:qdtug .5s ease-in-out 2}
@keyframes qdtug{50%{translate:0 4px}}
.qdrawtab:active{filter:brightness(1.12)}
.qdrawtab:focus-visible{outline:2px solid var(--metal);outline-offset:2px}
.qfs .qbook:has(.qcover.open)[data-sec="cards"] .qdrawtab{transform:none;opacity:1;pointer-events:auto}
.qfs.closing .qdrawtab{transform:translateY(-100%)!important;opacity:0!important;transition-delay:0s!important}
#qreveal.infs{z-index:150}
#qreveal .cap em{display:block;margin:8px 0 -4px;font-style:normal;font-size:13px;letter-spacing:.04em;color:#ffe28a}
@media (prefers-reduced-motion: reduce){.qdrawtab,.qdrawtab .stk i{animation:none!important;transition:none!important}}
/* ===== quest pages ===== */
.qbook .qpage.qq{background:url(img/book/page-2.webp) center/cover no-repeat,linear-gradient(160deg,#151348,#0b0a2c 55%,#07061c)!important}
.qbook .qpage.qq>h3.qqsr{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;margin:0!important;padding:0!important;border:0!important}
.qq .qqrise.rise{animation:qqrise .55s cubic-bezier(.2,1.2,.3,1) both}
@keyframes qqrise{from{opacity:0;transform:translateY(14px)}}
/* chapter title page */
.qqt{justify-content:flex-start}
.qqhd{display:flex;flex-direction:column;align-items:center;margin-top:13cqh;text-align:center}
.qqttl{font-family:'Metal Mania',cursive;font-size:clamp(34px,15cqw,86px);line-height:1;letter-spacing:.03em;background:linear-gradient(180deg,#fff8dc 0%,#ffe08a 38%,#c48a2c 62%,#ffeeb8 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 1px #0d0620) drop-shadow(0 2px 1px #0d0620) drop-shadow(0 0 10px rgba(255,190,90,.35))}
.qqflo{width:62cqw;height:auto;margin:1.2cqh 0 .6cqh;fill:#e7b453;stroke:#e7b453;stroke-width:1.2;filter:drop-shadow(0 1px 0 #0d0620)}
.qqflo path{fill:none}
.qqsub{font-size:clamp(11px,2.9cqw,16px);font-weight:800;letter-spacing:.28em;text-transform:uppercase;color:#d9b46a;text-shadow:0 1px 0 #000}
.qqprog{position:relative;width:min(46cqw,30cqh);aspect-ratio:1;margin:3.2cqh 0 2.4cqh;display:grid;place-items:center}
.qqprog svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.qqprog .arc{fill:none;stroke:url(#qqgold);stroke-width:33;stroke-linecap:butt;opacity:.86;filter:drop-shadow(0 0 2.5px rgba(255,205,100,.75))}
.qqprog .arch{fill:none;stroke:rgba(255,250,225,.35);stroke-width:4;stroke-linecap:butt;mix-blend-mode:screen}
.qqprog .cap{mix-blend-mode:screen}
.qqpn{position:relative;display:flex;flex-direction:column;align-items:center;line-height:1}
.qqpn b{font-family:'Metal Mania',cursive;font-weight:400;font-size:clamp(30px,12cqw,70px);background:linear-gradient(180deg,#fff8dc,#ffe08a 45%,#c48a2c 70%,#fff1c2);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #0d0620)}
.qqpn small{font-family:'Metal Mania',cursive;font-size:clamp(13px,4.2cqw,24px);color:#f3d48a;margin-top:2px}
.qqpn em{font-style:normal;font-size:clamp(11px,2.6cqw,14px);font-weight:900;letter-spacing:.3em;text-transform:uppercase;color:#d6ccf5;margin-top:3px}
.qqtoc{list-style:none;margin:0;padding:0;width:84%;display:flex;flex-direction:column;gap:.4cqh}
.qqtoc button{display:flex;align-items:baseline;gap:8px;width:100%;min-height:max(44px,7.6cqh);padding:0 6px;border:0;border-radius:8px;background:none;color:#f6eedb;font:inherit;text-align:left;cursor:pointer;align-items:center}
.qqtoc button:active,.qqtoc button:hover{background:rgba(255,226,138,.08)}
.qqtoc i{flex:none;width:2.2em;font-family:'Metal Mania',cursive;font-style:normal;font-size:clamp(15px,4.6cqw,26px);color:#e7b453;text-align:center}
.qqtoc span{flex:none;font-family:'Metal Mania',cursive;font-size:clamp(15px,4.6cqw,26px);color:#fff1c2;text-shadow:0 1px 0 #000,0 0 8px rgba(0,0,0,.8)}
.qqtoc em{flex:1;min-width:10px;align-self:center;height:0;border-bottom:2px dotted rgba(231,180,83,.55);margin-top:.5em}
.qqtoc b{flex:none;font-size:clamp(12px,3.5cqw,19px);font-weight:900;color:#ffe28a;text-shadow:0 1px 0 #000}
.qqfoot{display:flex;align-items:center;gap:5px;margin:auto 0 1.6cqh;font-size:clamp(11px,3.1cqw,17px);color:#d6ccf5;text-shadow:0 1px 2px #000;background:rgba(8,5,26,.6);padding:3px 12px;border-radius:99px}
.qqfoot img{width:1.5em;height:1.5em}
/* list pages: equal rows, ruled like a ledger */
.qql .qqlist{flex:1 1 auto;min-height:0;align-self:stretch;display:grid;grid-template-rows:repeat(var(--rows),minmax(0,1fr));padding:0 2.2% 0 1%}
.qqrow,.qqarc{position:relative;display:grid;grid-template-columns:var(--md) minmax(0,1fr) auto;align-items:center;column-gap:3.4cqw;min-height:0;padding:0 1.5cqw;border:0;background:none;color:#f6eedb;font:inherit;text-align:left;cursor:pointer;--md:min(15.5cqw,10cqh);-webkit-tap-highlight-color:transparent}
.qqrow::after,.qqarc::after{content:"";position:absolute;left:8%;right:8%;bottom:0;height:1px;background:linear-gradient(90deg,transparent,rgba(231,180,83,.5) 20%,rgba(231,180,83,.5) 80%,transparent)}
.qqlist>*:last-child::after{display:none}
.qqrow:active{background:rgba(255,226,138,.07)}
@media (hover:hover){.qqrow:hover{background:radial-gradient(80% 100% at 30% 50%,rgba(255,226,138,.09),transparent 70%)}}
.qqtx{min-width:0;display:flex;flex-direction:column;gap:.25cqh}
.qqn{font-family:'Metal Mania',cursive;font-weight:400;font-size:clamp(14.5px,4.7cqw,27px);line-height:1.05;color:#fff1c2;text-shadow:0 1px 0 #000,0 0 6px rgba(0,0,0,.9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qqrow.done .qqn{background:linear-gradient(180deg,#fff8dc,#ffe08a 45%,#d39a3c 70%,#fff1c2);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 1px 0 #0d0620) drop-shadow(0 0 4px rgba(0,0,0,.8))}
.qqd{font-size:clamp(11.5px,3.4cqw,19px);line-height:1.2;color:#ddd5f3;text-shadow:0 1px 2px #000;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.qqr{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;margin-top:1px}
.qqr i{display:inline-flex;align-items:center;gap:2px;font-style:normal;font-size:clamp(11px,3.1cqw,17px);font-weight:900;color:#ffe28a;text-shadow:0 1px 0 #000;white-space:nowrap}
.qqr i.ms{color:#e3cbff}.qqr i.un{color:#ffb9e8}.qqr i.pg{color:#cfe8ff;font-weight:800}
.qqr img{width:1.35em;height:1.35em;margin:-2px 0}
.qqrow.done .qqr i{opacity:.78}
/* the medallion frame: earned = full colour + gold foil; not yet = a blind-embossed impression in an empty frame */
.qqmed{position:relative;width:var(--md);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle at 50% 45%,rgba(30,20,70,.9),rgba(6,4,20,.95) 70%);
  box-shadow:inset 0 0 0 1.5px rgba(231,180,83,.5),inset 0 0 0 3.5px rgba(8,5,26,.9),inset 0 0 0 4.5px rgba(231,180,83,.22),inset 0 3px 8px rgba(0,0,0,.8)}
.qqmed .bdg{width:86%;height:86%;object-fit:contain;transition:filter .5s,opacity .5s,transform .5s}
.todo .qqmed .bdg,.qqrow.qqnew .qqmed .bdg{filter:grayscale(1) sepia(.55) brightness(.62) contrast(1.15) drop-shadow(0 1px 0 rgba(255,236,180,.25));opacity:.42}
.todo .qqmed{box-shadow:inset 0 0 0 1px rgba(231,180,83,.3),inset 0 3px 8px rgba(0,0,0,.8)}
.todo .qqmed::before{content:"";position:absolute;inset:3px;border-radius:50%;border:1.5px dashed rgba(231,180,83,.35)}
.done:not(.qqnew) .qqmed{background:radial-gradient(circle at 50% 40%,rgba(255,226,138,.22),rgba(40,22,70,.92) 60%,rgba(10,6,26,.95));box-shadow:0 0 0 1.5px #e7b453,0 0 0 3px rgba(20,8,36,.9),0 0 0 4px rgba(255,226,138,.45),0 0 14px rgba(255,210,110,.45),inset 0 2px 6px rgba(255,255,255,.12)}
.qqmed .foil{position:absolute;inset:0;border-radius:50%;overflow:hidden;pointer-events:none;opacity:0}
.done:not(.qqnew) .qqmed .foil{opacity:1}
.qqmed .foil::after{content:"";position:absolute;inset:-30%;background:linear-gradient(115deg,transparent 38%,rgba(255,246,210,.55) 47%,rgba(255,210,120,.35) 52%,transparent 62%);transform:translateX(-70%);animation:qqfoil 5.5s ease-in-out infinite;mix-blend-mode:screen}
.qqrow:nth-child(2n) .qqmed .foil::after{animation-delay:-1.4s}.qqrow:nth-child(3n) .qqmed .foil::after{animation-delay:-2.9s}
@keyframes qqfoil{0%,55%{transform:translateX(-70%)}85%,100%{transform:translateX(70%)}}
.qqchk{position:absolute;right:-3%;bottom:-3%;width:32%;aspect-ratio:1;border-radius:50%;opacity:0;background:radial-gradient(circle at 35% 30%,#fff3c4,#e7b453 55%,#8a5a12);box-shadow:0 1px 3px rgba(0,0,0,.7),0 0 0 1.5px #2a1606}
.qqchk::after{content:"";position:absolute;left:30%;top:22%;width:24%;height:42%;border:solid #2a1606;border-width:0 2px 2px 0;transform:rotate(40deg)}
.done:not(.qqnew) .qqchk{opacity:1}
/* merch-table stamps: an empty stamp ring until the band stamps it, then a wax seal */
.k-stamp.todo .qqmed::before{border:1.5px dashed rgba(255,159,208,.5)}
.qseal{position:absolute;right:-16%;bottom:-14%;width:60%;aspect-ratio:1;opacity:0;transform:rotate(-14deg);display:grid;place-items:center;
  clip-path:polygon(97.0% 50.0%,97.3% 60.8%,91.0% 69.7%,89.1% 81.2%,81.2% 89.1%,71.7% 95.0%,60.5% 95.8%,50.0% 100.0%,39.2% 97.3%,28.3% 95.0%,18.8% 89.1%,14.4% 78.4%,9.0% 69.7%,1.3% 61.1%,1.5% 50.0%,1.3% 38.9%,9.0% 30.3%,10.9% 18.8%,18.8% 10.9%,29.0% 6.3%,38.9% 1.3%,50.0% 4.5%,61.1% 1.3%,71.0% 6.3%,81.2% 10.9%,87.9% 19.8%,92.3% 29.6%,94.4% 39.9%);
  background:radial-gradient(circle at 32% 26%,#f47a96 0%,#b81e44 22%,#86102f 55%,#560821 85%,#3c0416 100%);filter:drop-shadow(0 2px 2px rgba(0,0,0,.75))}
.qseal::before{content:"";position:absolute;inset:16%;border-radius:50%;box-shadow:inset 0 0 0 1.5px rgba(255,190,210,.35),inset 0 -2px 3px rgba(0,0,0,.45),inset 0 2px 2px rgba(255,200,220,.35)}
.qseal b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:calc(var(--md)*.2);line-height:1;color:#5a0822;text-shadow:0 1px 0 rgba(255,170,200,.55),0 -1px 0 rgba(0,0,0,.5)}
.k-stamp.done:not(.qqnew) .qseal{opacity:1}
/* the stamping / embossing moment */
.qqrow.stamping .qseal{opacity:1;animation:qqseal .7s cubic-bezier(.2,.9,.25,1.2) .2s both}
@keyframes qqseal{0%{opacity:0;transform:translate(-30%,-60%) scale(2.6) rotate(-40deg);filter:drop-shadow(0 18px 14px rgba(0,0,0,.6))}55%{opacity:1;transform:scale(.86) rotate(-10deg)}75%{transform:scale(1.06) rotate(-15deg)}100%{opacity:1;transform:rotate(-14deg)}}
.qqrow.stamping .qqmed .bdg{animation:qqreveal 1.1s ease-out .25s both}
@keyframes qqreveal{0%{filter:grayscale(1) sepia(.55) brightness(.62) contrast(1.15);opacity:.42;transform:scale(.9)}35%{filter:brightness(2.4) sepia(1) saturate(3) hue-rotate(-12deg);opacity:1;transform:scale(1.14)}100%{filter:none;opacity:1;transform:none}}
.qqrow.stamping .qqmed::after{content:"";position:absolute;inset:-6%;border-radius:50%;border:2px solid #ffe28a;animation:qqring .9s ease-out .3s both;pointer-events:none}
@keyframes qqring{0%{opacity:1;transform:scale(.7)}100%{opacity:0;transform:scale(1.9)}}
.qqrow.stamping .qqmed .foil{opacity:1}
.qqrow.stamping .qqmed .foil::after{animation:qqfoil1 1s ease-in-out .5s both}
@keyframes qqfoil1{from{transform:translateX(-70%)}to{transform:translateX(70%)}}
.qqrow.stamping .qqchk{animation:qpop .45s cubic-bezier(.3,1.8,.5,1) .7s both;opacity:1}
.qqrow.stamping{animation:qqglow 1.8s ease-out}
@keyframes qqglow{0%,20%{background:radial-gradient(80% 120% at 20% 50%,rgba(255,226,138,.0),transparent 70%)}35%{background:radial-gradient(80% 120% at 20% 50%,rgba(255,226,138,.28),transparent 70%)}100%{background:radial-gradient(80% 120% at 20% 50%,rgba(255,226,138,0),transparent 70%)}}
.qpage.qthump{animation:qthump .35s ease-out .2s}
@keyframes qthump{30%{translate:0 2px}60%{translate:0 -1px}}
/* Get stamped row + Skull Arcade */
.qqrow.qqact{margin:.6cqh 0;border-radius:12px;background:linear-gradient(90deg,rgba(8,5,26,.82),rgba(8,5,26,.6));box-shadow:inset 0 0 0 1px rgba(255,159,208,.4)}
.qqrow.qqact::after{display:none}
.qqact .qqmed{box-shadow:inset 0 0 0 1.5px rgba(255,159,208,.6),inset 0 3px 8px rgba(0,0,0,.8)}
.qqact .qqn{color:#ffc4e6}
.qqgo{align-self:center;padding:5px 10px;border-radius:10px;font-family:'Metal Mania',cursive;font-size:clamp(13px,3.8cqw,20px);line-height:1;text-align:center;color:#ffeab8;background:var(--gb-fill,linear-gradient(180deg,#3b2384,#170b40));box-shadow:inset 0 0 0 1.5px #d9b25a,0 2px 0 #0b0624;text-shadow:0 1px 0 #0b0624}
.qqarc{grid-row:span 2;cursor:default;margin:1cqh 0;padding:1.4cqh 3cqw;border-radius:14px;background:linear-gradient(160deg,rgba(40,22,80,.55),rgba(8,5,26,.75));box-shadow:inset 0 0 0 1.5px rgba(231,180,83,.55),inset 0 0 0 4px rgba(8,5,26,.6),inset 0 0 0 5px rgba(231,180,83,.18);--md:min(17cqw,12cqh)}
.qqarc::after{display:none}
.qqarc .qqmed{box-shadow:0 0 0 1.5px #b98cff,0 0 14px rgba(185,140,255,.5),inset 0 3px 8px rgba(0,0,0,.8)}
.qqarc .qqmed .bdg{filter:drop-shadow(0 0 6px rgba(201,184,255,.6))}
.qqplay{min-width:64px;min-height:44px;padding:0 14px;border-radius:14px;font-family:'Metal Mania',cursive;font-size:clamp(18px,5.4cqw,28px);color:#ffeab8;background:var(--gb-fill,linear-gradient(180deg,#3b2384,#170b40));border:2px solid var(--gb-rim,#d9b25a);box-shadow:var(--gb-sh,0 3px 0 #0b0624);text-shadow:0 1px 0 #1a0b3a,0 0 10px rgba(255,200,110,.45);cursor:pointer}
.qqplay:active{transform:translateY(2px)}
/* quest card (tap a quest) */
.qinsp.qqv{z-index:150;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);justify-items:stretch;align-items:stretch;justify-content:stretch;align-content:stretch;gap:0;padding:calc(var(--safe-t,0px) + 10px) 0 calc(var(--safe-b,0px) + 12px);background:rgba(3,2,14,.74);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
.qqvstage{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:8px;padding:4px 12px 0;min-height:0;touch-action:pan-y}
.qqvbar{display:flex;align-items:center;justify-content:center;gap:18px;min-height:56px}
.qqvbar span{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#b9b0e0;white-space:nowrap}
@media (max-width:374px){.qqvbar span{letter-spacing:.06em}}
/* optional painted wax seal (img/book/wax-seal.webp) replaces the CSS seal once it exists */
.qqvbar .qfsarr{width:48px;height:48px}.qqvbar .qfsarr svg{width:22px;height:22px}
.qqvwrap{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);place-items:center;min-height:0;height:100%;perspective:1200px}
.qqvcard{position:relative;width:min(100%,420px,calc((100dvh - 150px)*5/7.4));aspect-ratio:5/7.4;overflow:hidden;text-align:center;border-radius:10px 16px 16px 10px;container-type:size;
  background:radial-gradient(70% 45% at 50% 42%,rgba(150,120,255,.16),transparent 70%),url(img/book/page-2.webp) center/100% 100% no-repeat,#0b0a2c;
  box-shadow:inset 0 0 0 1.5px rgba(231,180,83,.7),inset 0 0 0 6px rgba(8,5,26,.55),inset 0 0 0 7px rgba(231,180,83,.3),0 30px 60px -18px #000,0 0 40px -8px rgba(185,140,255,.6)}
.qqvin{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:15cqh 9cqw 8cqh;overflow:hidden}
.qqvcard.in-l{animation:qfvinl .4s cubic-bezier(.2,1.1,.3,1)}.qqvcard.in-r{animation:qfvinr .4s cubic-bezier(.2,1.1,.3,1)}
.qqvkind{font-size:clamp(10.5px,3cqw,13px);font-weight:900;letter-spacing:.26em;text-transform:uppercase;color:#d9b46a;text-shadow:0 1px 0 #000}
.qqvcard .qqmed{--md:min(150px,38cqw,24cqh);margin:1.8cqh 0 1.4cqh;flex:none}
.qqvcard h4{margin:2px 0 2px;font-family:'Metal Mania',cursive;font-weight:400;font-size:clamp(22px,8.4cqw,34px);line-height:1.05;color:#fff1c2;text-shadow:0 1px 0 #000,0 0 10px rgba(0,0,0,.9)}
.qqvcard.done h4{color:#ffe28a;text-shadow:0 1px 0 #3a2208,0 0 12px rgba(255,200,90,.45),0 0 2px #000}
.qqvd{margin:2px 0 1.6cqh;font-size:clamp(13px,4.2cqw,16px);line-height:1.38;color:#eee8ff;text-shadow:0 1px 2px #000}
.qqvpg{width:72%;height:7px;border-radius:9px;background:rgba(255,226,138,.15);box-shadow:inset 0 0 0 1px rgba(231,180,83,.45);overflow:hidden}
.qqvpg i{display:block;height:100%;background:linear-gradient(90deg,#c48a2c,#ffe28a)}
.qqvpn{margin:4px 0 8px;font-size:12px;font-weight:800;letter-spacing:.14em;color:#ffe28a}
.qqvrw{display:flex;flex-direction:column;align-items:center;gap:3px;margin:2px 0 1.4cqh;padding:6px 14px;border-radius:12px;background:rgba(8,5,26,.72);box-shadow:inset 0 0 0 1px rgba(231,180,83,.5)}
.qqvrw .qqrw{flex-wrap:wrap;justify-content:center;gap:5px;margin:0;opacity:1!important;overflow:visible;letter-spacing:0;text-transform:none}
.qqvrw .qqrw .lb{display:block;width:100%;text-align:center;font-size:10.5px;font-weight:800;letter-spacing:.2em;color:#d9b46a}
.qqvrw .qqc{height:22px;padding:0 7px 0 4px;font-size:13px;letter-spacing:0;background:rgba(255,250,236,.92);color:#2e1a0a;border-color:rgba(231,180,83,.7)}
.qqvrw .qqc img{width:16px;height:16px}
.qqvrw .qqr i{font-size:15px}
.qqvst{font-size:clamp(12px,3.9cqw,14px);line-height:1.35;color:#d6ccf5;max-width:30ch;text-shadow:0 1px 2px #000}
.qqvcard.done .qqvst{font-family:'Metal Mania',cursive;font-size:20px;color:#ffe28a;text-shadow:0 1px 0 #000,0 0 10px rgba(0,0,0,.9)}
.qqvgo{display:inline-flex;align-items:center;gap:8px;margin-top:1.6cqh;min-height:46px;padding:0 16px;flex:none;border-radius:14px;font-family:'Metal Mania',cursive;font-size:19px;color:#ffeab8;background:var(--gb-fill);border:2px solid var(--gb-rim,#d9b25a);box-shadow:var(--gb-sh);cursor:pointer}
.qqvgo .si{width:30px;height:30px;margin:-6px 0 -6px -6px}
/* ===== Quest Log on the painted parchment: quest-page.webp has 6 ledger lines (26.9 … 75.4% of the page) each with a ring at x 13.3%;
   each quest = its painted ring (badge inside) + a parchment panel centred on the same line. quest-title.webp: painted "Quests" + ring ===== */
html.qart-qp .qbook .qpage.qql{background:url(img/book/quest-page.webp) center/100% 100% no-repeat,#c9a46a!important}
html.qart-qt .qbook .qpage.qqt{background:url(img/book/quest-title.webp) center/100% 100% no-repeat,#c9a46a!important}
html.qart-qp .qql::after,html.qart-qt .qqt::after,html.qart-qp .qql::before,html.qart-qt .qqt::before{display:none}
html.qart-qp .qql{color:#3a2210}
html.qart-qp .qbook .qpage.qql>h3{position:absolute!important;left:0;right:0;top:11.6%;margin:0 auto!important;display:block!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;text-align:center;
  font-size:clamp(21px,7cqw,40px)!important;line-height:1!important;-webkit-text-fill-color:#3b200a!important;color:#3b200a!important;text-shadow:0 1px 0 rgba(255,236,200,.6)!important;filter:none!important}
html.qart-qp .qbook .qpage.qql>h3>span{background:none!important;-webkit-text-fill-color:#3b200a!important;color:#3b200a!important}
html.qart-qp .qbook .qpage.qql>.ch{position:absolute;left:0;right:0;top:16.9%;margin:0 auto!important;display:block!important;width:max-content;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;
  color:#6b4519!important;font-size:clamp(11px,3cqw,16px)!important;font-weight:800;letter-spacing:.16em!important;text-shadow:none!important}
html.qart-qp .qql .qqlist{position:absolute;inset:0;padding:0!important;display:block;container-type:size}
/* rows sit on the painted rings, measured from quest-page.webp: ring centres at 26.87/36.50/46.22/55.99/65.76/75.26% of the page, x 13.17% */
html.qart-qp .qql .qqlist>*{position:absolute!important;left:0;right:0;height:9.4cqh!important;margin:0!important;top:calc(var(--cy) - 4.7cqh)}
html.qart-qp .qql .qqlist>:nth-child(1){--cy:26.87cqh}html.qart-qp .qql .qqlist>:nth-child(2){--cy:36.5cqh}html.qart-qp .qql .qqlist>:nth-child(3){--cy:46.22cqh}
html.qart-qp .qql .qqlist>:nth-child(4){--cy:55.99cqh}html.qart-qp .qql .qqlist>:nth-child(5){--cy:65.76cqh}html.qart-qp .qql .qqlist>:nth-child(6){--cy:75.26cqh}
html.qart-qp .qql .qqlist>.qqempty{height:auto;top:30cqh}
/* one quest per painted row: the row is the tap target (≥44px), the badge sits in the painted ring, the panel beside it */
html.qart-qp .qql .qqrow{position:relative;display:block;height:100%;min-height:0;padding:0;border:0;border-radius:0;background:none!important;box-shadow:none!important;--md:7.8cqw}
html.qart-qp .qql .qqrow::after{display:none}
html.qart-qp .qql .qqtx{position:absolute;left:19.6cqw;right:6cqw;top:3%;bottom:3%;display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:0;padding:0 10px;border-radius:9px;
  background:linear-gradient(180deg,rgba(255,247,228,.9),rgba(242,224,186,.86));box-shadow:inset 0 0 0 1.3px rgba(96,58,20,.55),inset 0 0 10px rgba(130,80,25,.16),0 1px 3px rgba(60,30,0,.3)}
html.qart-qp .qql .qqtx::before{content:"";position:absolute;left:-4.4cqw;top:50%;width:4.4cqw;height:1.5px;background:rgba(96,58,20,.55)}
html.qart-qp .qql .qqrow.done .qqtx{background:linear-gradient(180deg,rgba(255,243,206,.93),rgba(246,220,150,.86));box-shadow:inset 0 0 0 1.5px rgba(160,104,20,.8),inset 0 0 12px rgba(210,150,40,.25),0 1px 3px rgba(60,30,0,.3)}
html.qart-qp .qql .qqrow:active .qqtx{filter:brightness(.94)}
@media (hover:hover){html.qart-qp .qql .qqrow:hover .qqtx{box-shadow:inset 0 0 0 1.5px rgba(96,58,20,.85),inset 0 0 12px rgba(130,80,25,.25),0 2px 6px rgba(60,30,0,.35)}}
html.qart-qp .qql .qqact .qqtx{border:1.5px dashed rgba(122,31,48,.55);box-shadow:0 1px 3px rgba(60,30,0,.3)}
/* the badge: centred and fully inside the painted ring, the same size on every row */
html.qart-qp .qql .qqmed{position:absolute;left:calc(13.17cqw - var(--md)/2);top:calc(50% - var(--md)/2);width:var(--md);height:var(--md);aspect-ratio:1;border-radius:50%;background:none!important;box-shadow:none!important;transform:none!important}
html.qart-qp .qqmed::before,html.qart-qp .qqmed::after,html.qart-qt .qqmed::before{display:none}
html.qart-qp .qqmed .bdg,html.qart-qt .qqmed .bdg{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:contain;transform:scale(var(--fit,1))}
/* locked: clearly visible, but sepia and dimmed with a small padlock; earned: full colour with a gold shine */
/* locked: the whole badge stays readable in a warm bronze duotone with a dark ink edge, plus a small padlock */
html.qart-qp .todo .qqmed .bdg,html.qart-qp .qqnew .qqmed .bdg,html.qart-qt .qqmini .qqmed .bdg{opacity:.86!important;filter:grayscale(1) sepia(1) saturate(1.6) hue-rotate(-10deg) brightness(.78) contrast(1.3) drop-shadow(0 0 .7px #2a1404) drop-shadow(0 0 .7px #2a1404)!important}
html.qart-qp .done:not(.qqnew) .qqmed .bdg{opacity:1;filter:drop-shadow(0 0 1px #5a3204) drop-shadow(0 0 5px rgba(255,200,80,.95))}
html.qart-qp .qqmed .foil{inset:0;border-radius:50%}
.qqlk{display:none}
html.qart-qp .todo .qqlk,html.qart-qp .qqnew .qqlk,html.qart-qt .qqmini .qqlk{display:block;position:absolute;right:-16%;bottom:-16%;width:40%;height:40%;object-fit:contain;filter:sepia(.4) drop-shadow(0 1px 1px rgba(40,20,0,.6))}
html.qart-qp .qqmed .qqchk{right:-10%;bottom:-10%;width:40%}
html.qart-qp .qqact .qqmed .bdg{opacity:1!important;filter:none!important}
/* a stamped quest: the wax seal pressed into the ring */
html.qart-seal .qseal{clip-path:none!important;background:url(img/book/wax-seal.webp) center/contain no-repeat!important;filter:drop-shadow(0 1px 2px rgba(40,10,30,.5))}
html.qart-seal .qseal::before,html.qart-seal .qseal b{display:none}
html.qart-seal.qart-qp .qql .k-stamp .qseal{left:0;top:0;right:auto;bottom:auto;width:100%;height:100%;transform:rotate(-8deg)}
html.qart-seal.qart-qp .qql .k-stamp.done:not(.qqnew) .qqmed .bdg{opacity:0}
html.qart-seal .qqvcard .qseal{width:58%;right:-14%;bottom:-12%}
/* panel text, one hierarchy for every quest row (list pages, Up next, Get stamped): app UI font, dark ink */
.qq .qqtx,.qqvcard{font-family:Outfit,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
html.qart-qp .qqtx,html.qart-qt .qqtx{container-type:inline-size}
html.qart-qp .qql .qqtx,html.qart-qt .qqmini .qqtx{display:flex;flex-direction:column;justify-content:center;gap:0;padding:0 10px}
.qq .qql1{display:flex;align-items:center;gap:6px;min-width:0}
html.qart-qp .qq .qqn,html.qart-qt .qq .qqn{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:inherit!important;font-weight:800!important;letter-spacing:0;
  font-size:clamp(14.5px,4.6cqw,17px)!important;line-height:1.12!important;background:none!important;-webkit-text-fill-color:#2e1a0a!important;color:#2e1a0a!important;text-shadow:none!important;filter:none!important}
html.qart-qp .qq .qqrow.done .qqn{-webkit-text-fill-color:#5e3606!important;color:#5e3606!important}
.qq .qqtag{flex:none;margin-left:auto;padding:0 4px;border:1px solid rgba(92,56,20,.55);border-radius:3px;font-style:normal;font-size:10.5px;line-height:14px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#6b4519;background:rgba(255,248,230,.35);white-space:nowrap}
html.qart-qp .qq .qqd,html.qart-qt .qq .qqd{display:block;font-size:clamp(12.5px,3.9cqw,14px)!important;line-height:1.18!important;font-weight:500;color:#5a3c20!important;text-shadow:none!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-line-clamp:unset}
.qq .qql3{display:flex;align-items:center;gap:8px;min-width:0;white-space:nowrap;overflow:hidden;margin-top:0}
html.qart-qp .qq .qqpg,html.qart-qt .qq .qqpg{display:inline-flex;align-items:center;gap:5px;flex:none;font-size:12.5px;line-height:16px;font-weight:700;color:#3b220e}
html.qart-qp .qq .qqpg.done{color:#7a4a08}
html.qart-qp .qqpg .bar,html.qart-qt .qqpg .bar{display:block;position:relative;flex:none;width:30px;height:7px;border-radius:6px;background:rgba(60,32,8,.15)!important;box-shadow:inset 0 0 0 1.2px rgba(70,38,10,.7)!important;overflow:hidden}
html.qart-qp .qqpg .bar i,html.qart-qt .qqpg .bar i{position:absolute;left:0;top:0;bottom:0;display:block;min-width:7px;border-radius:6px;background:linear-gradient(180deg,#d39a3a,#8a520e)}
/* reward chips */
.qqrw{display:inline-flex;align-items:center;gap:4px;margin-left:auto;min-width:0;overflow:hidden}
.qqrw .lb{font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#7a5428;margin-right:1px}
.qqc{display:inline-flex;align-items:center;gap:3px;flex:none;height:16px;padding:0 5px 0 3px;border:1px solid rgba(92,56,20,.5);border-radius:5px;background:rgba(255,250,236,.75);font-style:normal;font-size:11.5px;line-height:1;font-weight:700;color:#3b220e}
.qqc img{width:13px;height:13px;object-fit:contain;flex:none}
.qqc.bd img{filter:sepia(.5) saturate(1.2)}
html.qart-qp .done .qqrw{opacity:.7}
/* narrow panels: drop the "Reward" label, then the Badge chip (the medallion already shows it), then the Moonshard chip on unlock quests */
.qqtag .s{display:none}
@container (max-width:340px){.qqrw .lb{display:none}}
@container (max-width:300px){.qqtx .qqc.bd{display:none}.qqtx .qqrw:has(.un) .qqc.ms{display:none}}
@container (max-width:240px){.qqtag .l{display:none}.qqtag .s{display:inline}}
html.qart-qt .qqmini .qqrw .lb,html.qart-qt .qqmini .qqc.bd,html.qart-qt .qqmini .qqrw:has(.un) .qqc.ms{display:none}
html.qart-qp .qs-stamp .qqtag{display:none}
html.qart-qt .qqmini .qql1,html.qart-qt .qqmini .qql2{display:flex;align-items:center;gap:8px;min-width:0}
html.qart-qt .qqmini .qql1 .qqpg{margin-left:auto}
html.qart-qt .qqmini .qql2 .qqd{flex:1 1 auto;min-width:0}
html.qart-qt .qqmini .qqrw{flex:none;overflow:visible}
@container (max-width:250px){html.qart-qt .qqmini .qqpg .bar{display:none}}
html.qart-qt .qqmini .qqtx{gap:2px}
/* Up next: the same row, compact, each its own panel */
html.qart-qt .qqt .qqbrief{position:absolute;left:5.5%;right:5.5%;top:64.4%;bottom:3.4%;display:flex;flex-direction:column;gap:3px;padding:0;border-radius:0;background:none!important;box-shadow:none!important;container-type:normal}
.qqbrief .hd{display:flex;align-items:center;gap:8px;min-height:22px;padding:1px 10px;border-radius:8px;background:rgba(255,247,228,.92);box-shadow:inset 0 0 0 1.2px rgba(96,58,20,.5)}
.qqbrief .hd b{font-family:'Metal Mania',cursive;font-weight:400;font-size:18px;line-height:1.1;color:#3b200a}
.qqbrief .hd .why{flex:1;min-width:0;font-family:Outfit,system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#7a5428;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qqbrief .all{position:relative;flex:none;min-height:22px;border:0;background:none;padding:0;font-family:Outfit,system-ui,sans-serif;font-size:12.5px;font-weight:800;color:#7a3f0a;cursor:pointer}
.qqbrief .all::before{content:"";position:absolute;inset:-12px -8px}
html.qart-qt .qqmini{flex:1 1 0;min-height:44px;position:relative;display:flex;align-items:center;gap:8px;padding:0 0 0 6px;border:0;border-radius:9px;background:linear-gradient(180deg,rgba(255,247,228,.93),rgba(242,224,186,.9));box-shadow:inset 0 0 0 1.3px rgba(96,58,20,.55),0 1px 3px rgba(60,30,0,.3);font:inherit;text-align:left;cursor:pointer;--md:34px}
html.qart-qt .qqmini:active{filter:brightness(.94)}
html.qart-qt .qqmini::after{display:none}
html.qart-qt .qqmini .qqmed{position:relative;width:var(--md);height:var(--md);flex:none;border-radius:50%;background:radial-gradient(circle,#f6e7c4,#dcc08a 80%)!important;box-shadow:0 0 0 1.5px #7a4a16,0 0 0 3px rgba(255,240,205,.8),0 0 0 4px rgba(122,74,22,.55)!important;margin:0 3px}
html.qart-qt .qqmini .qqtx{flex:1;min-width:0;padding:0 10px 0 2px}
html.qart-qp .qql .qqempty{grid-row:1/3;align-self:center;margin:0 8% 0 22%;font-size:clamp(12.5px,3.8cqw,18px);color:#4a2e14;line-height:1.35;background:rgba(255,247,228,.85);padding:8px 10px;border-radius:9px}
html.qart-qp .qql .qqempty b{color:#2e1806}
/* the briefing page: "Quests" and the big ring are painted; "3 / 18 quests done" goes inside the ring, then the Up next card */
html.qart-qt .qqt .qqhd{display:none}
html.qart-qt .qqt .qqprog{position:absolute;left:26.081%;top:31.719%;width:46.875%;height:31.25%;aspect-ratio:auto;margin:0}
html.qart-qt .qqt .qqprog svg{inset:0;width:100%;height:100%}
html.qart-qt .qqt .qqpn b{background:none;-webkit-text-fill-color:#3b200a;color:#3b200a;filter:none;text-shadow:0 1px 0 rgba(255,236,200,.6);font-size:clamp(26px,9.4cqw,54px);white-space:nowrap}
html.qart-qt .qqt .qqpn em{color:#4a2e14;text-shadow:none;font-size:clamp(11px,3.1cqw,16px);font-weight:900;letter-spacing:.14em;line-height:1.15;text-align:center;margin-top:3px}
html.qart-qt .qqt .qqall{margin:auto;font-family:'Metal Mania',cursive;font-size:clamp(16px,5cqw,26px);color:#3b200a}
/* page counter names its section, so page numbers never read as quest counts */
#qfspn small{display:block;font-family:inherit;font-size:11px;font-weight:900;letter-spacing:.22em;text-transform:uppercase;color:#d9b46a;line-height:1.2}
.qfspg b#qfspn{font-size:21px;line-height:1.05;padding:2px 14px 4px}
/* nothing on a quest page shows before its art: the page waits dark, then the art fades in and the rows rise */
html:not(.qart-ready) .qbook .qpage.qq>*{visibility:hidden}
html:not(.qart-ready) .qbook .qpage.qq{background:linear-gradient(160deg,#151348,#0b0a2c 55%,#07061c)!important}
.qbook .qpage.qq.qqfade{animation:qqartin .5s ease-out}
@keyframes qqartin{from{filter:brightness(.12) saturate(.4)}}
@media (prefers-reduced-motion: reduce){.qbook .qpage.qq.qqfade{animation:none}}
/* Home: Skull Arcade tile */
.qarcade{display:flex;align-items:center;gap:12px;width:100%;margin:4px 0 14px;padding:10px 12px;text-align:left;color:#f3eeff;font:inherit;cursor:pointer;border:1.5px solid rgba(201,184,255,.4);background:radial-gradient(120% 140% at 0% 0%,rgba(185,140,255,.28),transparent 60%),linear-gradient(160deg,rgba(30,18,70,.92),rgba(10,6,30,.95))}
.qarcade .ico{width:52px;height:52px;flex:none;filter:drop-shadow(0 0 8px rgba(201,184,255,.55)) drop-shadow(0 2px 3px rgba(0,0,0,.6))}
.qarcade .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.qarcade b{font-family:'Metal Mania',cursive;font-weight:400;font-size:23px;line-height:1.05;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.4)}
.qarcade small{display:flex;align-items:center;gap:4px;font-size:13px;color:#d9ccff}
.qarcade small img{width:17px;height:17px}
.qarcade em{font-style:normal;font-size:12px;color:#b9b0e0}
.qarcade .go{flex:none;display:grid;place-items:center;min-height:46px;padding:0 18px;border-radius:14px;font-family:'Metal Mania',cursive;font-size:21px;letter-spacing:.04em;color:#ffeab8;background:var(--gb-fill);border:2px solid var(--gb-rim,#d9b25a);box-shadow:var(--gb-sh);text-shadow:0 1px 0 #1a0b3a,0 0 10px rgba(255,200,110,.45)}
.qarcade:active .go{transform:translateY(2px)}
/* the Quests tab glows (in the cover's own thread colour) so it's easy to find */
.qfs .qbook:has(.qcover.open) .qit[data-to="quests"]:not(.on){filter:brightness(.92);animation:qitglow 2.4s ease-in-out .8s infinite}
.qfs .qbook:has(.qcover.open) .qit[data-to="quests"].on{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--metal) 38%,rgba(0,0,0,.6)),inset 0 2px 1px -1px rgba(255,255,255,.18),0 -2px 14px color-mix(in srgb,var(--thread) 60%,transparent)}
@keyframes qitglow{0%,100%{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--metal) 38%,rgba(0,0,0,.6)),0 -2px 6px rgba(0,0,0,.45)}50%{box-shadow:inset 0 0 0 1px var(--thread),inset 0 0 10px color-mix(in srgb,var(--thread) 45%,transparent),0 0 16px 2px var(--thread)}}
/* section edge: the arrow offers the other section */
.qfsarr.jump{width:auto;min-width:52px;padding:0 14px;border-radius:26px;display:flex;align-items:center;gap:2px}
.qfsarr.jump .jl{font-family:'Metal Mania',cursive;font-size:19px;line-height:1}
@media (prefers-reduced-motion: reduce){.qit,.qfs .qbook .qit[data-to="quests"],.qqrise.rise,.qqmed .foil::after,.qit .nw,.qqrow.stamping,.qqrow.stamping *,.qqrow.stamping .qqmed::after,.qpage.qthump,.qqvcard{animation:none!important;transition:none!important}}

`;
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
/* optional painted quest-page art: used once the files exist, otherwise the book's own page art stays */
/* quest-page art is fetched and decoded up front; the quest pages show nothing (no rows, no ring fill) until it's ready */
const QART=[["qart-qp","img/book/quest-page.webp"],["qart-qt","img/book/quest-title.webp"],["qart-seal","img/book/wax-seal.webp"]];
const artReady=Promise.all(QART.map(([c,u])=>new Promise(res=>{ const im=new Image(); im.decoding="async";
    const ok=()=>{ document.documentElement.classList.add(c); res(); }; im.onload=()=>{ (im.decode?im.decode():Promise.resolve()).then(ok,ok); }; im.onerror=()=>res(); im.src=u; })))
  .then(()=>{ document.documentElement.classList.add("qart-ready"); });
let artIsReady=false; artReady.then(()=>{ artIsReady=true; document.querySelectorAll(".qbook .qpage.qq").forEach(p=>p.classList.add("qqfade")); });

/* ---------- sparkle particles ---------- */
let fx, fxc, parts=[], fxOn=false;
function ensureFx(){ if(fx) return; fx=document.createElement("canvas"); fx.id="qfx"; document.body.appendChild(fx); fxc=fx.getContext("2d"); sizeFx(); addEventListener("resize",sizeFx); }
function sizeFx(){ if(!fx) return; const d=Math.min(devicePixelRatio||1,2); fx.width=innerWidth*d; fx.height=innerHeight*d; fx.style.width=innerWidth+"px"; fx.style.height=innerHeight+"px"; fxc.setTransform(d,0,0,d,0,0); }
function sparkle(x,y,n=60,spread=1){ ensureFx(); const cols=["#ffffff","#ffe28a","#7cc4ff","#b98cff","#ff7fd6"];
  for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, v=(1.5+Math.random()*5)*spread;
    parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.5,life:1,dec:.012+Math.random()*.02,r:1.5+Math.random()*3.5,c:cols[i%cols.length],star:Math.random()<.45,rot:Math.random()*6}); }
  if(!fxOn){ fxOn=true; requestAnimationFrame(stepFx); } }
function star(c,x,y,r,rot){ c.save(); c.translate(x,y); c.rotate(rot); c.beginPath(); for(let i=0;i<8;i++){ const rr=i%2?r*.35:r; const a=i*Math.PI/4; c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr); } c.closePath(); c.fill(); c.restore(); }
function stepFx(){ fxc.clearRect(0,0,innerWidth,innerHeight);
  parts=parts.filter(p=>p.life>0); for(const p of parts){ p.x+=p.vx; p.y+=p.vy; p.vy+=.08; p.vx*=.985; p.life-=p.dec; p.rot+=.08;
    fxc.globalAlpha=Math.max(0,p.life); fxc.fillStyle=p.c; fxc.shadowColor=p.c; fxc.shadowBlur=10;
    if(p.star) star(fxc,p.x,p.y,p.r*2,p.rot); else { fxc.beginPath(); fxc.arc(p.x,p.y,p.r,0,7); fxc.fill(); } }
  fxc.globalAlpha=1; fxc.shadowBlur=0;
  if(parts.length) requestAnimationFrame(stepFx); else { fxOn=false; fxc.clearRect(0,0,innerWidth,innerHeight); } }

/* ---------- card recognition (no libraries: normalized correlation of the card art) ---------- */
const SW=40, SH=56; // signature size (5:7)
const refs={}; // id -> {g, e, col}
function sigFrom(src, sx, sy, sw, sh){ // returns {g,e,col} for region of src drawn to SWxSH
  const c=sigFrom.c||(sigFrom.c=document.createElement("canvas")); c.width=SW; c.height=SH;
  const x=c.getContext("2d",{willReadFrequently:true}); x.imageSmoothingQuality="high"; x.drawImage(src,sx,sy,sw,sh,0,0,SW,SH);
  const d=x.getImageData(0,0,SW,SH).data, n=SW*SH, g=new Float32Array(n), col=new Float32Array(3*12);
  const glare=new Uint8Array(n); let gs=0,gc=0;
  for(let i=0;i<n;i++){ const r=d[i*4],gg=d[i*4+1],b=d[i*4+2], mx=Math.max(r,gg,b), mn=Math.min(r,gg,b); if(mx>225&&mx-mn<45){ glare[i]=1; continue; } gs+=.299*r+.587*gg+.114*b; gc++; }
  const gm=gc?gs/gc:128;
  for(let i=0;i<n;i++){ const r=d[i*4],gg=d[i*4+1],b=d[i*4+2]; if(glare[i]){ g[i]=gm; continue; } g[i]=.299*r+.587*gg+.114*b;
    const cx=Math.min(2,(i%SW)/SW*3|0), cy=Math.min(3,((i/SW)|0)/SH*4|0), k=(cy*3+cx)*3; const s=r+gg+b+1; col[k]+=r/s; col[k+1]+=gg/s; col[k+2]+=b/s; }
  const e=new Float32Array(n); for(let y=1;y<SH-1;y++) for(let xx=1;xx<SW-1;xx++){ const i=y*SW+xx; if(glare[i]||glare[i+1]||glare[i-1]||glare[i+SW]||glare[i-SW]) continue; const gx=g[i+1]-g[i-1], gy=g[i+SW]-g[i-SW]; e[i]=Math.sqrt(gx*gx+gy*gy); }
  return {g:norm(g),e:norm(e),col:unit(col)};
}
function norm(v){ let m=0; for(const a of v) m+=a; m/=v.length; let s=0; for(let i=0;i<v.length;i++){ v[i]-=m; s+=v[i]*v[i]; } s=Math.sqrt(s)||1; for(let i=0;i<v.length;i++) v[i]/=s; return v; }
function unit(v){ let s=0; for(const a of v) s+=a*a; s=Math.sqrt(s)||1; for(let i=0;i<v.length;i++) v[i]/=s; return v; }
function dot(a,b){ let s=0; for(let i=0;i<a.length;i++) s+=a[i]*b[i]; return s; }
function score(a,b){ return .45*dot(a.g,b.g)+.35*dot(a.e,b.e)+.2*dot(a.col,b.col); }
function coverRect(w,h){ const r=5/7; let sw=w, sh=w/r; if(sh>h){ sh=h; sw=h*r; } return [(w-sw)/2,(h-sh)/2,sw,sh]; }
async function loadRef(c){ if(refs[c.id]) return refs[c.id];
  const srcs=[...new Set([].concat(c.art||[],c.ref||[]))], out=[];   // clean card art + real-world photos (glare, angles)
  for(const src of srcs){ const img=new Image(); img.decoding="async"; img.src=src; await img.decode();
    const [x,y,w,h]=coverRect(img.naturalWidth,img.naturalHeight); out.push(sigFrom(img,x,y,w,h)); }
  refs[c.id]=out; return out; }
function bestMatch(src, fx, fy, fw, fh, list){ // try a few scales/offsets inside the frame, return {id,score,second}
  let res={id:null,score:-1,second:-1};
  const tries=[[0,0,1],[0,0,.92],[0,0,1.08],[-.03,0,1],[.03,0,1],[0,-.03,1],[0,.03,1],[-.06,0,1],[.06,0,1],[0,-.06,1],[0,.06,1],[-.04,-.04,.95],[.04,.04,.95]];
  for(const c of list){ const r=refs[c.id]; if(!r) continue; let best=-1;
    for(const [ox,oy,sc] of tries){ const w=fw*sc, h=fh*sc, x=fx+(fw-w)/2+ox*fw, y=fy+(fh-h)/2+oy*fh;
      if(x<0||y<0||x+w>src.videoWidth+1||y+h>src.videoHeight+1) continue; const sg=sigFrom(src,x,y,w,h); for(const rr of r){ const s=score(sg,rr); if(s>best) best=s; } }
    if(best>res.score){ res.second=res.score; res.score=best; res.id=c.id; } else if(best>res.second) res.second=best; }
  return res; }
window.NQ_recog = { sigFrom, score, coverRect, loadRef, refs }; // exposed for testing

/* ---------- scanner ---------- */
let stream=null, scanTimer=null, streak=0, lastId=null;
const THRESH = Q.matchThreshold || .52;
const codeOK=()=>cards().some(c=>wordOpen(c)&&!claimOf(c.id));
function buildScanner(){ if($("#qscanner")) return;
  const d=document.createElement("div"); d.id="qscanner";
  d.innerHTML=`<video playsinline muted autoplay></video><div class="frame"><i></i></div><div class="flash"></div>
    <div class="msg">Hold your card inside the frame<small>Flat, well lit, no glare. Fill the frame.</small></div><div class="meter"><b></b></div>
    <div class="scbar"><button class="torch" hidden aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M8 2h8l-1 6H9zM9 8h6v13a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z"/><path d="M12 12v3"/></svg><span>Light</span></button><button class="tcode" hidden><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/></svg><span>Type a code</span></button></div>
    <div class="denied" hidden><img src="img/icons/u-camera.webp" alt=""><h3>Camera is blocked</h3><p>The scanner needs your camera to read the card.</p>
      <ol><li><b>iPhone:</b> tap <b>aA</b> in Safari's address bar › Website Settings › Camera › Allow. In the installed app: Settings › Safari › Camera.</li><li><b>Android:</b> tap the lock icon by the address (or long-press the app icon › App info) › Permissions › Camera › Allow.</li></ol>
      <button class="btn full retry">Try again</button><button class="btn ghost full tcode2" hidden>Type a code instead</button><button class="btn ghost full close2">Close</button></div>
    <button class="x" aria-label="Close scanner">✕</button>`;
  document.body.appendChild(d); d.querySelector(".x").onclick=()=>closeScanner(); d.querySelector(".close2").onclick=()=>closeScanner();
  d.querySelector(".retry").onclick=()=>openScanner();
  const typed=()=>{ closeScanner(); setTimeout(()=>modalWord(null),120); }; d.querySelector(".tcode").onclick=typed; d.querySelector(".tcode2").onclick=typed;
  d.querySelector(".torch").onclick=async e=>{ const b=e.currentTarget, tr=stream&&stream.getVideoTracks()[0]; if(!tr) return; const on=b.getAttribute("aria-pressed")!=="true";
    try{ await tr.applyConstraints({advanced:[{torch:on}]}); b.setAttribute("aria-pressed",on); snd.tick(); }catch(_){ b.hidden=true; } }; }
async function openScanner(){
  buildScanner(); const sc=$("#qscanner"), v=sc.querySelector("video"); sc.classList.add("on"); sc.classList.remove("blocked"); sc.querySelector(".denied").hidden=true; streak=0; lastId=null;
  sc.querySelector(".frame").classList.remove("hit"); sc.querySelector(".meter b").style.width="0";
  sc.querySelector(".msg").innerHTML=`Hold your card inside the frame<small>Flat, well lit, no glare. Fill the frame.</small>`;
  const tb=sc.querySelector(".torch"); tb.hidden=true; tb.setAttribute("aria-pressed","false"); sc.querySelector(".tcode").hidden=!codeOK(); sc.querySelector(".tcode2").hidden=!codeOK();
  const list=cards().filter(c=>c.art); try{ await Promise.all(list.map(loadRef)); }catch(e){}
  try{
    if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; }
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
    v.srcObject=stream; await v.play();
  }catch(e){ if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } snd.bonk(); sc.classList.add("blocked"); sc.querySelector(".denied").hidden=false; return; }
  try{ const tr=stream.getVideoTracks()[0], caps=tr&&tr.getCapabilities&&tr.getCapabilities(); if(caps&&caps.torch) tb.hidden=false; }catch(_){}
  clearInterval(scanTimer); scanFrame.t0=0; scanFrame.help=false; scanTimer=setInterval(()=>scanFrame(v,sc,list),200);
}
function closeScanner(fromHistory){ clearInterval(scanTimer); scanTimer=null; if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } const sc=$("#qscanner"); if(sc) sc.classList.remove("on","blocked");
  if(fromHistory!==true&&window.onScanClosed) window.onScanClosed(); }
function frameRect(v,sc){ // map the on-screen frame to video pixels (video is object-fit:cover)
  const fr=sc.querySelector(".frame").getBoundingClientRect(), vw=v.videoWidth, vh=v.videoHeight, W=innerWidth, H=innerHeight;
  const s=Math.max(W/vw,H/vh), ox=(W-vw*s)/2, oy=(H-vh*s)/2;
  return [(fr.left-ox)/s,(fr.top-oy)/s,fr.width/s,fr.height/s]; }
function scanFrame(v,sc,list){
  if(!v.videoWidth) return; const [x,y,w,h]=frameRect(v,sc); const m=bestMatch(v,x,y,w,h,list);
  const margin = list.length>1 ? m.score-m.second : 1;
  const good = m.score>=THRESH && margin>=.04;
  if(good) streak = (m.id===lastId ? streak+1 : 1); else streak = Math.max(0,streak-.5);
  if(!scanFrame.t0) scanFrame.t0=Date.now();
  if(!scanFrame.help && Date.now()-scanFrame.t0>12000){ scanFrame.help=true;
    sc.querySelector(".msg").innerHTML=`Having trouble?<small>Tilt the card away from lights to kill the glare, fill the frame, and hold steady. Out of the sleeve works best.</small>`; }
  lastId = good?m.id:lastId;
  sc.querySelector(".meter b").style.width = Math.min(100, Math.max(0,(m.score-.3)/(THRESH-.3))*60 + streak*14)+"%";
  if(good) snd.tick();
  if(streak>=2.5){ const card=cardById(m.id); recognized(card,v,sc); }
}
function recognized(card,v,sc){
  clearInterval(scanTimer); scanTimer=null; sc.querySelector(".frame").classList.add("hit");
  const fl=sc.querySelector(".flash"); fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go");
  if(navigator.vibrate) navigator.vibrate([30,40,60]); if(!bookSfx.play("appear")) snd.found();
  const r=sc.querySelector(".frame").getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,90,1.3);
  sc.querySelector(".msg").innerHTML=`✦ ${esc(card.title)} card found! ✦<small>Checking you were at the show…</small>`;
  setTimeout(()=>{ closeScanner(); claim(card,{fromScan:true,rect:r}); },1100);
}

/* ---------- claiming ---------- */
function getLocation(){ return new Promise(res=>{ if(!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude}),()=>res(null),{enableHighAccuracy:true,timeout:9000,maximumAge:60000}); }); }
async function claim(card, opt={}){
  if(claimOf(card.id)){ go("quest/cards"); select(card.id,true); toast("You already have this card in your Quest Book ✦"); return; }
  let loc=null; if(isShowNight(card)) loc=await getLocation();
  try{
    const r=await rpc("quest_claim",{p_fan:fanKey(),p_card:card.id,p_word:opt.word||null,p_lat:loc?loc.lat:null,p_lng:loc?loc.lng:null});
    if(r&&r.status==="already"&&(window.__nqGodHide||[]).includes(card.id)) r.status="new"; /* tester replay: show the full first-time celebration (no extra Stardust: the server already has it) */
    if(r.status==="new"||r.status==="already"){ godUnhide(card.id);
      /* no book yet (a fan at the merch table): the claim is saved; the card waits by the empty stand until they buy their book */
      if(needsBook()){ addWaiting(card.id,r); saveState(r); heldForBook(); return true; }
      saveState(r); celebrate(card,opt.rect,r); if(r.status==="new"&&!myName()&&!S.get("nameAsked",false)) whenQuiet(()=>{ if(!myName()&&!S.get("nameAsked",false)) openNameModal({first:true}); },1800); return true; }
    if(r.status==="badword"){ snd.bonk(); return "That's not the secret word for this card."; }
    snd.bonk(); toast(r.status==="nocard" ? "That card isn't active yet." : "This card can't be claimed right now."); return false;
  }catch(e){ snd.bonk(); toast(e.message); return false; }
}
function heldForBook(){ try{ sessionStorage.setItem("nq_coverSeen","1"); }catch(_){} go("quest/cards"); snd.found();
  setTimeout(()=>{ const t=$("#qnbT"), w=$(".qwait"); if(w){ const r=w.getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,50,.8); }
    if(t){ t.tabIndex=-1; try{ t.focus({preventScroll:true}); }catch(_){} } },350); }
/* the book exists: drop the waiting cards in one at a time with the usual card drop (each waits for the one before to land) */
let dropping=false;
function dropWaiting(){ if(dropping||needsBook()) return; const wl=waiting(); if(!wl.length) return; dropping=true;
  const w=wl[0]; S.set("bookWait",S.get("bookWait",[]).filter(x=>x.card!==w.card)); celebrate(cardById(w.card),null,w.r);
  const t0=Date.now(), iv=setInterval(()=>{ if(Date.now()-t0<2000||pendingDrop||document.querySelector(".qdrop")) return; clearInterval(iv); dropping=false;
    if(waiting().length) setTimeout(dropWaiting,400); },300); }
let pendingDrop=null;
function celebrate(card, fromRect, r){
  try{ sessionStorage.setItem("nq_coverSeen","1"); }catch(_){} go("quest/cards");
  const idx=slotIndexFor(card.id); showPage(Math.floor(idx/PER_PAGE), true);
  pendingDrop=card.id;
  setTimeout(()=>{ render(); enterFs({open:"silent",instant:true}); const el=(fsEl||document).querySelector(`.qslot[data-id="${card.id}"]`); if(!el){ pendingDrop=null; return; }
    el.scrollIntoView({behavior:"smooth",block:"center"}); setTimeout(()=>startDrop(card,el,r,fromRect),650); }, 650);
}
function startDrop(card, slot, r, fromRect){
  document.querySelectorAll(".qdrop").forEach(x=>x.remove());
  const ov=document.createElement("div"); ov.className="qdrop";
  ov.innerHTML=`<div class="qdhint"><b>New card!</b> Drag it into its sleeve ✦</div>
    <div class="qdcard" id="qdcard"><img src="${esc(card.art)}" alt=""><i class="holo"></i><i class="glare"></i></div>
    <button class="qdauto" id="qdauto">Place it for me</button>`;
  document.body.appendChild(ov); snd.found(); sparkle(innerWidth/2,innerHeight-200,60,1);
  const cd=ov.querySelector("#qdcard"), W=Math.min(150,innerWidth*.38), H=W*1.4;
  const navTop=()=>parseInt(getComputedStyle(document.documentElement).getPropertyValue("--navtop"))||86; const home=()=>({x:innerWidth/2-W/2, y:innerHeight-navTop()-H-180});
  let pos=home(), done=false;
  const place=(x,y,sc,rot,anim)=>{ cd.style.transition=anim||"none"; cd.style.transform=`translate(${x}px,${y}px) rotate(${rot||0}deg) scale(${sc||1})`; };
  cd.style.width=W+"px"; cd.style.height=H+"px";
  if(fromRect){ place(fromRect.left,fromRect.top,fromRect.width/W); requestAnimationFrame(()=>requestAnimationFrame(()=>place(pos.x,pos.y,1,-4,"transform .7s cubic-bezier(.2,1.2,.3,1)"))); } else place(pos.x,pos.y,1,-4);
  slot.classList.add("await");
  const target=()=>slot.getBoundingClientRect();
  let drag=null;
  cd.addEventListener("pointerdown",e=>{ if(done) return; e.preventDefault(); cd.setPointerCapture(e.pointerId); drag={ox:e.clientX-pos.x, oy:e.clientY-pos.y}; cd.classList.add("held"); snd.tick(); });
  cd.addEventListener("pointermove",e=>{ if(!drag||done) return; pos={x:e.clientX-drag.ox, y:e.clientY-drag.oy};
    const t=target(), cx=pos.x+W/2, cy=pos.y+H/2, tx=t.left+t.width/2, ty=t.top+t.height/2, d=Math.hypot(cx-tx,cy-ty);
    const near=d<Math.max(t.width,t.height)*.75, k=Math.max(0,Math.min(1,1-d/320)), sc=1+(t.width/W-1)*k;
    slot.classList.toggle("hot",near);
    const un=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.classList&&x.classList.contains("qslot"));
    document.querySelectorAll(".qslot.nope").forEach(x=>{ if(x!==un) x.classList.remove("nope"); });
    if(un&&un!==slot&&!near) un.classList.add("nope");
    const tilt=Math.max(-14,Math.min(14,(e.movementX||0)*1.5));
    place(pos.x,pos.y,sc,tilt); cd.style.setProperty("--hx",(cx/innerWidth*100)+"%"); });
  const release=()=>{ if(!drag||done) return; drag=null; cd.classList.remove("held");
    const wrong=document.querySelector(".qslot.nope"); document.querySelectorAll(".qslot.nope").forEach(x=>x.classList.remove("nope"));
    if(slot.classList.contains("hot")) insert(); else { pos=home(); place(pos.x,pos.y,1,-4,"transform .5s cubic-bezier(.2,1.4,.3,1)"); snd.bonk();
      if(wrong){ wrong.classList.add("deny"); setTimeout(()=>wrong.classList.remove("deny"),500);
        const h=ov.querySelector(".qdhint"); if(h) h.innerHTML=`<b>Not that one.</b> ${esc(card.title)} goes in slot ${slotIndexFor(card.id)+1} ✦`;
        slot.classList.remove("cue"); void slot.offsetWidth; slot.classList.add("cue"); } } };
  cd.addEventListener("pointerup",release); cd.addEventListener("pointercancel",release);
  ov.querySelector("#qdauto").onclick=()=>{ if(!done) insert(); };
  function insert(){ done=true; const t=target(); ov.querySelector(".qdhint").remove(); ov.querySelector("#qdauto").remove();
    // line it up above the sleeve, then slide it down inside
    const sc=t.width/W;
    place(t.left-(W-t.width)/2, t.top-t.height*.55-(H-t.height)/2, sc, 0, "transform .38s cubic-bezier(.3,.9,.3,1)");
    setTimeout(()=>{ cd.classList.add("sliding"); place(t.left-(W-t.width)/2, t.top-(H-t.height)/2, sc, 0, "transform .42s cubic-bezier(.6,0,.4,1)"); if(!bookSfx.play("sparkle")) snd.slot(); },400);
    setTimeout(()=>{ ov.remove(); pendingDrop=null; slot.classList.remove("await","hot"); land(); },860); }
  function land(){ const to=slot.getBoundingClientRect(); slot.classList.add("land","sealed"); setTimeout(()=>slot.classList.remove("sealed"),1400);
    setTimeout(()=>snd.sparkle(),120); sparkle(to.left+to.width/2,to.top+to.height/2,80,1.1); select(card.id,true);
    if(r&&r.status==="new"){ floatText(`+${r.gained||PER_CARD} ✦`, to.left+to.width/2, to.top+10);
      const lv=owned(), it=shopItems().find(x=>unlockLv(x)===lv);
      if(lv===1&&!S.get("journey",false)) setTimeout(journeyStart,900);
      else setTimeout(()=>levelUp(lv, it?`${it.name} unlocked in the Merch Vault!`:`You're now a ${titleFor(lv)}`), 900); } }
  const bail=()=>{ if(done) return; done=true; ov.remove(); pendingDrop=null; slot.classList.remove("await","hot"); removeEventListener("hashchange",bail); };
  addEventListener("hashchange",bail);
}


/* first card ever: the quest "activates" and shows the journey ahead */
function journeyStart(){ S.set("journey",true); if(!bookSfx.play("sparkle")) snd.sparkle(); try{navigator.vibrate&&navigator.vibrate([20,40,30])}catch(_){}
  const short={sticker:"Die-cut sticker",discount5:"$5 off merch",shirt:"Free shirt"}, pic={sticker:"regular",discount5:"devoted",shirt:"nytecrew"};
  const stops=[{L:1,t:"Your first card",s:"Quest activated",img:"img/icons/lv-1.webp",me:1}].concat(shopItems().slice().sort((a,b)=>a.cost-b.cost).map(it=>({L:unlockLv(it),t:short[it.id]||it.name,s:`${unlockLv(it)} cards · ${fmtN(it.cost)} Stardust`,img:`img/badges/${pic[it.id]||"treasure"}.webp`})));
  const m=modal(`<div class="qjny"><div class="qjburst"></div><div class="qjkick">Quest activated</div><h3>Your journey begins</h3>
    <p>Fill your NYTEGAZE Quest Book. Every show has a new card: scan it for <b>+${PER_CARD} Stardust</b> and real merch along the way.</p>
    <ol class="qjpath">${stops.map((x,i)=>`<li class="${x.me?"me":""}" style="--d:${.35+i*.32}s"><span class="qjdot"><img src="${x.img}" alt=""></span><span class="qjtx"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.me?'<em>You are here</em>':""}</li>`).join("")}</ol>
    <div class="row2"><button class="no">See rewards</button><button class="go">Let's go ✦</button></div></div>`);
  m.querySelector(".go").onclick=()=>{ m.remove(); snd.tick(); };
  m.querySelector(".no").onclick=()=>{ m.remove(); openVault(); }; }
/* ---------- inspect a card: lift it out, tilt for holo, tap to flip ---------- */
function openInspect(c){ if(!c) return; document.querySelectorAll(".qinsp:not(.qfs):not(.qfv)").forEach(x=>x.remove());
  const sl=(window.SHARDS&&SHARDS.equipped("sleeve")||"slv-clear").replace("slv-","");
  const o=document.createElement("div"); o.className="qinsp"; o.dataset.sleeve=sl;
  o.innerHTML=`<button class="qix" aria-label="Close">✕</button><div class="qistage"><div class="qicard" id="qicard"><div class="fr"><img src="${esc(c.art)}" alt=""><i class="holo"></i><i class="glare"></i><i class="slv"></i></div><div class="bk"><img src="${BACK}" alt=""></div></div></div>
    <div class="qicap"><b>${esc(c.title)}</b><span>${esc(fmtDay(c.show))} · tap to flip · tilt to shine</span></div>`;
  document.body.appendChild(o); snd.whoosh(); setTimeout(()=>snd.shimmer(),300); requestAnimationFrame(()=>o.classList.add("on"));
  const card=o.querySelector("#qicard"); let flip=false, rx=0, ry=0;
  const set=()=>{ card.style.transform=`rotateX(${rx}deg) rotateY(${ry+(flip?180:0)}deg)`; card.style.setProperty("--px",(50+ry*2.2)+"%"); card.style.setProperty("--py",(50-rx*2.2)+"%"); };
  const mv=e=>{ const r=card.getBoundingClientRect(); const ny=((e.clientX-r.left)/r.width-.5)*30, nx=-((e.clientY-r.top)/r.height-.5)*30; if(Math.abs(ny-ry)+Math.abs(nx-rx)>9) snd.shimmer(); ry=ny; rx=nx; set(); };
  o.addEventListener("pointermove",mv);
  const ori=e=>{ if(e.gamma==null) return; ry=Math.max(-25,Math.min(25,e.gamma)); rx=Math.max(-25,Math.min(25,(e.beta||45)-45)); set(); };
  try{ if(typeof DeviceOrientationEvent!=="undefined"&&DeviceOrientationEvent.requestPermission){ DeviceOrientationEvent.requestPermission().then(p=>{ if(p==="granted") addEventListener("deviceorientation",ori); }).catch(()=>{}); } else addEventListener("deviceorientation",ori); }catch(_){}
  card.onclick=e=>{ e.stopPropagation(); flip=!flip; snd.flip(); set(); };
  const close=()=>{ removeEventListener("deviceorientation",ori); o.classList.remove("on"); setTimeout(()=>o.remove(),300); };
  o.querySelector(".qix").onclick=close; o.onclick=e=>{ if(e.target===o) close(); }; set(); }

function floatText(t,x,y){ const f=document.createElement("div"); f.className="qfloat"; f.textContent=t; f.style.left=x+"px"; f.style.top=y+"px"; document.body.appendChild(f); setTimeout(()=>f.remove(),1700); }
function levelUp(lv,msg){ const b=document.createElement("div"); b.className="qlvlup"; b.innerHTML=`<b>Level ${lv}!</b><span>${esc(msg)}</span>`; document.body.appendChild(b);
  snd.chest(); sparkle(innerWidth/2,innerHeight*.26,110,1.4); setTimeout(()=>b.remove(),2900); }

/* ---------- modals ---------- */
function modal(html){ const m=document.createElement("div"); m.className="qmodal"; m.innerHTML=`<div class="box">${html}</div>`; document.body.appendChild(m);
  m.addEventListener("click",e=>{ if(e.target===m) m.remove(); }); return m; }
function modalWord(card, msg){
  const open = card ? [card] : cards().filter(wordOpen);
  const m=modal(`<h3>Secret word</h3><p>${esc(msg||"Got a secret word from a show? Enter it to add that show's card.")}</p>
    <input id="qw" placeholder="secret word" aria-label="Secret word" autocomplete="off" autocapitalize="characters"><div class="err" id="qwe"></div>
    <div class="row2"><button class="no">Cancel</button><button class="go">Unlock</button></div>`);
  const inp=m.querySelector("#qw"); setTimeout(()=>inp.focus(),60);
  m.querySelector(".no").onclick=()=>m.remove();
  const go2=async()=>{ const w=inp.value.trim(); if(!w) return; m.querySelector(".go").disabled=true;
    let kh=""; try{ kh=await keyHash(w); }catch(_){}
    for(const c of open){ if(!c.key||c.key!==kh) continue; m.remove();
      if(claimOf(c.id)){ go("quest/cards"); select(c.id,true); toast("You already have "+(c.title||"this card")+" in your Book ✦"); return; }
      const r=await claim(c,{word:w}); if(r===true) return; modalWord(card, typeof r==="string"?r:undefined); return; }
    for(const c of open){ if(claimOf(c.id)) continue; const r=await claim(c,{word:w}); if(r===true){ m.remove(); return; } }
    m.querySelector(".go").disabled=false; m.querySelector("#qwe").textContent="That word didn't unlock a card. Check the spelling."; snd.bonk(); };
  m.querySelector(".go").onclick=go2; inp.onkeydown=e=>{ if(e.key==="Enter") go2(); };
}
function openChest(v){
  const vit=shopItems().find(x=>x.id===v.item)||{}, vpic=shopImg(vit);
  snd.chest(); const m=modal(`${vpic?`<div class="vimg"><img src="${esc(vpic)}" alt="" class="${/logo/.test(vpic)?"contain":""}"></div>`:`<div style="font-size:64px;line-height:1;filter:drop-shadow(0 0 18px rgba(255,200,90,.8))">🎁</div>`}
    <h3>${esc(v.name||"Reward")}</h3><p>Show this code at the NYTEGAZE merch table to claim it.</p>
    <div class="voucher"><small style="letter-spacing:.2em;color:#ffe28a">VOUCHER</small><code>${esc(v.code)}</code></div>
    <p style="font-size:12px">One use. The band marks it as used when you pick it up. It's saved in the Merch Vault.</p>
    <div class="row2"><button class="go">Close</button></div>
`);
  m.querySelector(".go").onclick=()=>m.remove(); const b=m.querySelector(".box").getBoundingClientRect(); sparkle(b.left+b.width/2,b.top+60,120,1.4);
}

/* ---------- book ---------- */
let page=S.get("page",0), sel=null, coverOpen=false;
/* stray-touch guard: taps that land right after the book opened, closed or turned a page are ignored */
let quietUntil=0; const quiet=ms=>{ quietUntil=Math.max(quietUntil,Date.now()+ms); }; const isQuiet=()=>Date.now()<quietUntil;
function slotIndexFor(id){ const i=cards().findIndex(c=>c.id===id); return i<0?0:i; }
function pagesCount(){ return Math.max(1, Math.ceil(Math.max(GOAL, cards().length)/PER_PAGE)); }
/* strapless twin of the cover (cover-<name>-open.webp): shown under the strap as it peels away */
function prepOpenArt(){ const c=$("#qcover"); if(!c) return; const k=((window.SHARDS&&SHARDS.equipped("cover"))||"cov-luna").replace("cov-","");
  if(c.dataset.openArt===k) return; c.dataset.openArt=k; c.classList.remove("hasopen"); const src=`img/book/cover-${k}-open.webp?v=2`, im=new Image();
  im.onload=()=>{ c.style.setProperty("--covopen",`url(${src})`); c.classList.add("hasopen"); }; im.src=src; }
window.__nqPrepOpenArt=prepOpenArt;
/* book open/close SFX: pre-rendered foley files (sfx/book-open.mp3, sfx/book-close.mp3), synth fallback */
const bookSfx={ buf:{}, raw:{}, src(n){ return /^(open|close)$/.test(n)?`sfx/book-${n}.mp3`:`sfx/${n}.mp3`; }, ok(){ return typeof sfxOn==="undefined"||sfxOn!==false; },
  load(n){ if(this.raw[n]||this.buf[n]) return; this.raw[n]=fetch(this.src(n)).then(r=>{ if(!r.ok) throw 0; return r.arrayBuffer(); })
    .then(ab=>{ const c=(typeof AC!=="undefined"&&AC)||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);
      return new Promise((res,rej)=>{ const p=c.decodeAudioData(ab,res,rej); if(p&&p.then) p.then(res,rej); }); })
    .then(b=>{ this.buf[n]=b; return b; }).catch(()=>{ this.raw[n]=null; this.buf[n]=false; return null; }); },
  /* returns true if the file is (or will be) played, false if the synth fallback should run */
  play(n){ if(!this.ok()) return true; if(this.buf[n]===false) return false;
    try{ const c=ac(), go=b=>{ const s=c.createBufferSource(); s.buffer=b; s.connect(master); s.start(); };
      if(this.buf[n]){ go(this.buf[n]); return true; }
      const a=new Audio(this.src(n)); a.volume=.9; const p=a.play(); if(p&&p.catch) p.catch(()=>{}); this.load(n); return true;
    }catch(e){ return false; } } };
window.__nqBookSfx=bookSfx;
function openCover(silent){ const c=$("#qcover"); coverOpen=true; S.set("opened",true);
  if(!c||c.classList.contains("open")||c.classList.contains("flipping")) return;
  if(silent||matchMedia("(prefers-reduced-motion: reduce)").matches){ c.classList.add("open"); cascade(true); return; }
  prepOpenArt(); const book=c.closest(".qbook"); c.classList.add("flipping"); book&&book.classList.add("prep"); quiet(3550+400);
  const F=1550, FLIP=2000, LAND=F+FLIP;      // timeline (ms): 0 unlatch, 600 charge, 1550 flip (2s), 2800 cascade, 3550 land
  const file=bookSfx.play("open");           // one foley track timed to the whole sequence
  const fr=c.querySelector(".flapglow"); if(fr){ const r=fr.getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,30,.7); }
  c.classList.add("unlatch"); if(!file) snd.unlatch(); try{navigator.vibrate&&navigator.vibrate(18)}catch(_){}                 // 1. strap peels off the clasp
  setTimeout(()=>{ book&&book.classList.add("charge"); c.classList.add("charge"); if(!file) snd.charge(); },600);               // 2. medallion charges up, camera pushes in
  setTimeout(()=>{ c.classList.remove("charge"); c.classList.add("flipopen"); trackInside(c,FLIP+300); book&&book.classList.add("spill"); if(!file) snd.epicHit();  // 3. ONE slow, heavy cover flip
    try{navigator.vibrate&&navigator.vibrate([30,60,20])}catch(_){}
    const r=c.getBoundingClientRect(); sparkle(r.left+r.width*.5,r.top+r.height*.45,110,1.5);
    setTimeout(()=>{ const r2=c.getBoundingClientRect(); for(let k=0;k<4;k++) sparkle(r2.left+6,r2.top+r2.height*(.15+k*.23),22,.6); },950);
    setTimeout(()=>{ book&&book.classList.remove("prep"); cascade(); },1250); },F);
  setTimeout(()=>{ if(!file) snd.land(); book&&book.classList.remove("charge"); book&&book.classList.add("slam"); try{navigator.vibrate&&navigator.vibrate(40)}catch(_){}  // 4. lands open
    c.classList.add("open"); c.classList.remove("flipopen","unlatch"); },LAND);
  setTimeout(()=>{ c.classList.remove("flipping"); book&&book.classList.remove("slam","spill"); },LAND+950); }
/* the inside of the cover (img/book/inside-cover.webp) shows whenever the cover has turned past edge-on, read from its live angle
   each frame, so it is right on every phone (instead of the front art showing through mirrored) */
function trackInside(c,ms){ const t0=performance.now(); const f=now=>{ let back=false; try{ back=new DOMMatrixReadOnly(getComputedStyle(c).transform).a<0; }catch(_){}
    c.classList.toggle("inside",back); if(now-t0<ms) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function closeCover(){ const c=$("#qcover"); if(!c||!c.classList.contains("open")) return; coverOpen=false; S.set("opened",false); trackInside(c,1900);
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!still){ prepOpenArt(); c.classList.add("relatch"); }   // the strap waits off to the side while the cover swings shut...
  c.classList.remove("open");
  const file=bookSfx.play("close"); if(!file){ snd.whoosh(); setTimeout(()=>snd.thud(),1100); }
  if(still) return;
  setTimeout(()=>{ const fr=c.querySelector(".flapglow"); if(fr){ const r=fr.getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,26,.6); }   // ...then flips back over and clicks shut
    try{navigator.vibrate&&navigator.vibrate(18)}catch(_){} if(!file) snd.unlatch(); },1480);
  setTimeout(()=>c.classList.remove("relatch"),1800); }
function cascade(quiet){ if(!artIsReady&&document.querySelector(".qpage.qq:not(.gone):not(.next)")){ artReady.then(()=>cascade(false)); return; }
  document.querySelectorAll(".qpage.qq:not(.gone):not(.next) .qqrise").forEach((el,i)=>{ el.classList.remove("rise"); void el.offsetWidth; el.style.animationDelay=(quiet?i*.05:.3+i*.08)+"s"; el.classList.add("rise"); });
  const sl=[...document.querySelectorAll(".qpage:not(.gone):not(.next) .qslot")];
  sl.forEach((el,i)=>{ el.classList.remove("rise"); void el.offsetWidth; el.style.animationDelay=(quiet?0:.25+i*.14)+"s"; el.classList.add("rise"); if(!quiet&&claimOf(el.dataset.id)) setTimeout(()=>snd.chime(i),(250+i*140)); }); }
function showPage(p, silent){ const n=totalPages(); p=Math.max(0,Math.min(n-1,p)); if(p===page&&!silent){ return; } page=p; S.set("page",page); if(page<pagesCount()&&silent!=="riffle") lastCard=page;
  document.querySelectorAll(".qbook").forEach(b=>{ b.querySelectorAll(".qbookin>.qpage").forEach((el,i)=>{ el.classList.toggle("gone",i<page); el.classList.toggle("next",i>page); }); b.dataset.sec=page>=pagesCount()?"quests":"cards"; });
  const nav=$("#qpnum"); if(nav) nav.textContent=`PAGE ${page+1} / ${n}`; const pv=$("#qprev"), nx=$("#qnext"); if(pv) pv.disabled=page===0; if(nx) nx.disabled=page===n-1;
  if(silent!==true&&silent!=="riffle"&&silent!=="quiet"){ snd.rustle(); setTimeout(()=>cascade(true),60); quiet(380); }
  if(silent!==true&&silent!=="riffle") pageArrived(); if(fsEl) fsSync(); }
/* turn several pages at once: they riffle over one after another (the index tabs use this) */
let flipT=null;
function flipTo(p){ const n=totalPages(); p=Math.max(0,Math.min(n-1,p)); clearInterval(flipT); if(p===page){ pageArrived(); return; }
  if(reduced()||Math.abs(p-page)===1){ showPage(p); return; }
  const dir=p>page?1:-1; snd.rustle(); let k=page; quiet(Math.abs(p-page)*130+400);
  flipT=setInterval(()=>{ k+=dir; if(k===p){ clearInterval(flipT); flipT=null; showPage(k,"quiet"); snd.page(); setTimeout(()=>cascade(true),60); } else { showPage(k,"riffle"); snd.crinkle(); } },reduced()?0:130); }
function select(id, scroll){ sel=id; document.querySelectorAll(".qslot").forEach(s=>s.classList.toggle("sel",s.dataset.id===id)); renderDetail(); if(scroll){ const d=$("#qdetail"); if(d) setTimeout(()=>d.scrollIntoView({behavior:"smooth",block:"nearest"}),300); } }
const BACK = Q.back || "img/cards/back.jpg";
function slotHTML(i){ const c=cards()[i];
  if(!c) return `<div class="qslot future" data-id=""><div class="down"><img src="${BACK}" alt="" loading="lazy"></div><div class="downlbl"><b>?</b>Future show</div><i class="slv"></i></div>`;
  const got=claimOf(c.id);
  return got ? `<div class="qslot ${pendingDrop===c.id?"await":""}" data-id="${esc(c.id)}"><div class="flip"><div class="got"><img src="${esc(c.art)}" alt="${esc(c.title)} card" loading="lazy"></div><div class="bk"><img src="${BACK}" alt=""></div></div><span class="tag">#${String(i+1).padStart(2,"0")}</span><i class="slv"></i><span class="drophere">DROP<br>HERE</span></div>`
    : `<div class="qslot" data-id="${esc(c.id)}"><div class="down"><img src="${BACK}" alt="Face-down card" loading="lazy"></div><span class="downlock">🔒</span><div class="downlbl"><b>?</b>${esc(c.title)}<br>${esc(fmtDay(c.show))}</div><i class="slv"></i></div>`; }
/* ---------- Quests hub: segment tabs (Cards · Quests · Rewards) + quest-key gear; the HUD bar at the top carries level/progress/currencies ---------- */
const SEGS=["cards","log","rewards"]; let qSeg="cards";
function render(seg){
  const v=$("#v-quest"); if(!v) return; let toQuests=false; if(seg==="log"){ seg="cards"; toQuests=!fsEl; } if(seg&&SEGS.includes(seg)) qSeg=seg; ensureDock();
  v.classList.toggle("qintro",!qStarted()); document.documentElement.classList.toggle("qintro",!qStarted());
  v.innerHTML=`
    <div id="qrewstrip"></div><div id="qsegbody"></div>`; refreshHud();
  bindSegs(); renderSeg(); if(toQuests) setTimeout(openBookToQuests,60); }
function segTabsHTML(){ const have=owned(), qs=questList(), qd=qs.filter(q=>q.done).length, ready=(state.vouchers||[]).filter(x=>!x.redeemed).length;
  return `<button class="qtab" data-seg="cards" role="tab">${SI("card")}<span>Book</span><b>${have}</b></button><button class="qtab qdecktab${have?"":" off"}" data-deck="1" type="button" aria-label="Your deck: shuffle and draw a card"><img class="si" src="img/icons/u-draw.webp" alt=""><span>Deck</span><b>${have?"Draw":"Empty"}</b></button><button class="qtab" data-seg="log" role="tab">${SI("scroll")}<span>Quests</span><b>${qd}/${qs.length}</b></button><button class="qtab${ready?" hot":""}" data-seg="rewards" role="tab">${SI("chest")}<span>Rewards</span><b>${ready?ready+" ready":"Lv "+have}</b></button><i class="qtabglide"></i><button class="qtab qkey" data-key="1" type="button" aria-label="Settings and your quest key"><svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.2 4.7-.1-2.4 2-1.6-2-3.4-2.4.9-2-1.2L13.3 3H9.8l-.4 2.5-2 1.2-2.4-.9-2 3.4 2 1.6v2.4l-2 1.6 2 3.4 2.4-.9 2 1.2.4 2.5h3.5l.4-2.5 2-1.2 2.4.9 2-3.4Z"/></svg></button>`; }
const COG=`<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.2 4.7-.1-2.4 2-1.6-2-3.4-2.4.9-2-1.2L13.3 3H9.8l-.4 2.5-2 1.2-2.4-.9-2 3.4 2 1.6v2.4l-2 1.6 2 3.4 2.4-.9 2 1.2.4 2.5h3.5l.4-2.5 2-1.2 2.4.9 2-3.4Z"/></svg>`;
const qStarted=()=>S.get("qstarted",false)||owned()>0;
function startQuest(){ if(S.get("qstarted",false)) return; S.set("qstarted",true); snd.open();
  const ov=$("#qintroov"), v=$("#v-quest"); if(ov){ ov.classList.add("gone"); setTimeout(()=>{ ov.remove(); if(qSeg==="cards") renderSeg(); },420); }
  document.documentElement.classList.remove("qintro"); if(v){ v.classList.remove("qintro"); v.classList.add("qintro-out"); setTimeout(()=>v.classList.remove("qintro-out"),700); }
  try{ bookFit(); }catch(_){} }
function bindSegs(){ const t=$("#qsegs"); if(t) t.dataset.on=qSeg;
  const dk=t&&t.querySelector("[data-deck]"); if(dk) dk.onclick=e=>{ e.stopPropagation(); if(owned()) drawCard(); else { snd.tick(); toast("Scan a card first, then draw it from your deck ✦"); } };
  const gk=t&&t.querySelector("[data-key]"); if(gk) gk.onclick=e=>{ e.stopPropagation(); openKeyModal(); }; document.querySelectorAll("#qsegs [data-seg]").forEach(b=>{ const on=b.dataset.seg===qSeg; b.classList.toggle("on",on); b.setAttribute("aria-selected",on); b.onclick=e=>{ e.stopPropagation(); if(onQuest()) setSeg(b.dataset.seg); else { if(typeof SFX!=="undefined") SFX.open(); qSeg=b.dataset.seg; go("quest/"+b.dataset.seg); } }; }); }
function setSeg(s){ if(s==="log"){ openBookToQuests(); return; } if(!SEGS.includes(s)||s===qSeg) return; qSeg=s; snd.page(); bindSegs(); renderSeg(); const m=$("#main"); if(m) m.scrollTop=0;
  try{ if(typeof curView!=="undefined") curView="quest/"+s; history.replaceState(history.state,"","#quest/"+s); }catch(_){} }
/* level-reward path: lives inside the top RPG panel on every page; tap it for the merch rewards */
function rewStrip(){ const el=$("#qrewstrip"); if(el) el.innerHTML=""; }
function miniPath(){ const have=owned(), ready=(state.vouchers||[]).filter(x=>!x.redeemed).length, n=nextUnlock(), ms={};
  shopItems().forEach(it=>{ const L=unlockLv(it); if(L<=10) ms[L]=it; });
  const short={sticker:"Sticker",discount5:"$5 off",shirt:"Shirt"}, pic={sticker:"regular",discount5:"devoted",shirt:"nytecrew"};
  const fill=Math.min(have,10)/10*100;
  const head=ready?`<b>${ready} reward${ready>1?"s":""} ready!</b> Show it at the merch table`
    :!have?`Collect cards at shows, earn <b>free merch</b>`
    :n.nextL&&n.it?`<b>${n.nextL-have} card${n.nextL-have>1?"s":""}</b> to a free ${esc((short[n.it.id]||n.it.name).toLowerCase())}`:`<b>Every reward unlocked</b>`;
  return `<span class="qmini-hd"><span>${head}</span><i>${ready?"Open":"Rewards"} ›</i></span>
    <span class="qmini-path"><i class="qmini-line"><i style="width:${fill}%"></i></i>${[...Array(10)].map((_,k)=>{ const L=k+1, it=ms[L];
      return `<span class="qmn ${L<=have?"on":""}${L===have?" me":""}${it?" rw":""}" style="left:${k/9*100}%">${it?`<img src="img/badges/${pic[it.id]||"treasure"}.webp" alt="">`:`<b>${L}</b>`}</span>`; }).join("")}
      ${have?"":`<span class="qmn you0" style="left:0%"></span>`}</span>
    <span class="qmini-lb">${[...Array(10)].map((_,k)=>{ const it=ms[k+1]; return it?`<em style="left:${k/9*100}%">${esc(short[it.id]||it.name)}</em>`:""; }).join("")}</span>`; }
function renderSeg(){ const b=$("#qsegbody"); if(!b) return; rewStrip();
  const back=`<button class="qback" type="button">‹ Back to your book</button>`;
  if(qSeg==="rewards"){ renderRewards(b); b.insertAdjacentHTML("afterbegin",back); }
  else renderCards(b);
  const bk=b.querySelector(".qback"); if(bk) bk.onclick=()=>setSeg("cards"); }
/* old Quests screen links (#quest/log, "quests") now open the book straight to its quest pages */
function openBookToQuests(){ if(!qStarted()){ if(typeof go==="function"&&!onQuest()) go("quest"); return; }
  if(fsEl){ if(!fsClosing&&!fsBusy) flipTo(pagesCount()); return; }
  const run=()=>{ if(fsEl) return; showPage(pagesCount(),true); enterFs({open:true,keep:true}); };
  if(!onQuest()&&typeof go==="function"){ if(typeof SFX!=="undefined") SFX.open(); go("quest"); setTimeout(run,140); } else setTimeout(run,30); }
function nextShowLine(){ const u=typeof upcoming==="function"?upcoming()[0]:null; if(!u) return "New dates soon. Follow us to hear first.";
  const d=new Date(u.date+"T"+(u.time||"20:00")); return `Next show: ${d.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} · ${u.venue}`; }
/* no book yet (a brand-new phone): an empty stand where the book will go, one line and one button into the first-book walk */
function renderNoBook(b){ const resume=window.SHARDS&&SHARDS.walkStep&&SHARDS.walkStep()>0, wl=waiting(), many=wl.length>1;
  const line=wl.length?`<b>You got the card${many?"s":""}!</b> ${many?"They need":"It needs"} a Quest Book to live in.`:`<b>Your Quest Book goes here.</b> First you need a book: get one in the Moonshard Shop.`;
  const cardsHTML=wl.length?`<div class="qwait">${wl.slice(0,3).map((w,i)=>`<img src="${esc(cardById(w.card).art)}" alt="" style="--i:${i}">`).join("")}<em>${many?wl.length+" waiting":"Waiting"}</em></div>`:"";
  b.innerHTML=`<div class="qsec qnobook${wl.length?" held":""}"><div class="qstand" aria-hidden="true"><i class="ghost"><b></b></i><i class="ledge"></i>${cardsHTML}</div>
    <div class="qnbtx"><p id="qnbT">${line}</p>
    <button class="qnbgo" id="qnbGo" aria-describedby="qnbT"><img src="img/icons/u-book.webp" alt="">${resume?"Keep going":wl.length?`Get a book for ${many?"them":"it"}`:"Get your book"}</button></div></div>
    <div class="qsec qempty"><h3>${SI("card","h")}Start your Quest Book</h3>
      <ol class="qsteps"><li><img src="img/icons/shows.webp" alt=""><div><b>Get a card at a show</b><small>Free with every shirt, or grab one at the merch table.</small><em>${esc(nextShowLine())}</em></div></li>
      <li><img src="img/icons/scan.webp" alt=""><div><b>Scan it</b><small>Tap <b>Scan a card</b> below and hold the card inside the frame. No book yet? Your card waits safely until you get one.</small></div></li></ol></div>`;
  $("#qnbGo").onclick=()=>{ snd.open(); SHARDS.startWalk(); }; window.__nqQuestShownAt=Date.now(); }
/* the fan just got their book: waiting cards go straight in */
document.addEventListener("nq:book",()=>{ try{ if(waiting().length){ if(isOn()&&qSeg==="cards") renderSeg(); else go("quest/cards"); } else if(isOn()&&qSeg==="cards") renderSeg(); }catch(_){} });
function renderCards(b){ if(window.SHARDS&&SHARDS.needsBook&&SHARDS.needsBook()) return renderNoBook(b); const n=pagesCount(), have=owned(); artReady.then(()=>{});
  const pagesHTML=[...Array(n)].map((_,p)=>{ const start=p*PER_PAGE; const last=p===n-1;
    const vs=(state.vouchers||[]); const unredeemed=vs.find(x=>!x.redeemed);
    return `<div class="qpage ${p===0?"first":""} ${p<page?"gone":p>page?"next":""}"><h3><span>${p===0?"The Nyte Quest":"Chapter "+["I","II","III","IV","V","VI","VII","VIII"][Math.min(7,Math.floor(start/GOAL))]}</span></h3>
      <div class="ch">${p===0?"Cards collected at NYTEGAZE shows":`Cards ${start+1}–${start+PER_PAGE}`}</div>
      <div class="qslots">${[...Array(PER_PAGE)].map((_,k)=>slotHTML(start+k)).join("")}</div>
      ${last?`<button type="button" class="qreward ${unredeemed?"ready":""}" id="qchest"><img src="img/badges/treasure.webp" alt=""><span><b>The Merch Vault</b><small>${unredeemed?"A reward is waiting for you":"Spend your Stardust on real merch"}</small></span></button>`:""}</div>`; }).join("")+questPagesHTML(n);
  const showCover = !coverOpen;
  const first=shopItems().slice().sort((x,y)=>x.cost-y.cost)[0];
  const guide="";  /* the how-it-works strip moved onto the cover ("Scan a card · +100 Stardust") and the help guide */
  b.innerHTML=(have?""
    :(qStarted()?"":`<div class="qintroov" id="qintroov"><div class="qiohd"><h3>${SI("card","h")}Start your Quest Book</h3><button class="qiostart" id="qiostart" type="button">Start ›</button></div>
      <ol class="qsteps"><li data-step="shows" role="button" tabindex="0"><img src="img/icons/shows.webp" alt=""><div><b>Get a card at a show</b><small>Free with every shirt, or grab one at the merch table.</small><em>${esc(nextShowLine())}</em></div><span class="qgo">›</span></li>
      <li data-step="scan" role="button" tabindex="0"><img src="img/icons/scan.webp" alt=""><div><b>Scan it</b><small>Tap here and hold the card inside the frame.</small></div><span class="qgo">›</span></li>
      <li data-step="merch" role="button" tabindex="0"><img src="img/icons/gem.webp" alt=""><div><b>Earn Stardust, get free merch</b><small>Every card is ${PER_CARD} Stardust${first?`. ${unlockLv(first)} cards unlock a ${esc(first.name.toLowerCase())}`:""}. See what you can get.</small></div><span class="qgo">›</span></li></ol></div>`))+`
    <div class="qbook bl-${have>=10?4:have>=5?3:have>=3?2:have>=1?1:0}${have?"":" qfresh"}">${guide}<div class="qbookin">
      <div class="edges"></div><div class="ribbon"></div><div class="qspill"></div>${qStarted()?idxTabsHTML()+drawTabHTML():""}
      ${pagesHTML}
      <div class="qnav"><button id="qprev" aria-label="Previous page">‹</button><span id="qpnum">PAGE ${page+1} / ${totalPages()}</span><button id="qnext" aria-label="Next page">›</button></div>
      <div class="qcover painted ${showCover?"":"open"}" id="qcover" style="--cov:url(img/book/cover-${((window.SHARDS&&SHARDS.equipped("cover"))||"cov-luna").replace("cov-","")}.webp)"><div class="spine"></div><i class="cg tl"></i><i class="cg tr"></i><i class="cg bl"></i><i class="cg br"></i><div class="clasp"><b></b></div>
        <div class="flapbed"></div><div class="flap"></div><span class="flapglow"></span><div class="qinside" aria-hidden="true"></div><i class="core"></i><i class="rays"></i><div class="emb"><img src="img/logo.webp" alt=""></div><div class="t">The Nyte Quest</div><div class="s">A NYTEGAZE QUEST BOOK</div><div class="cnt">${have} CARD${have===1?"":"S"} COLLECTED</div><div class="tapit">${have?"TAP TO OPEN":"SCAN A CARD TO GET STARTED"}</div></div>
    </div></div>
    <div id="qdetail"></div>`;
  const v=b;
  $("#qcover").onclick=e=>{ if(Date.now()-(window.__nqQuestShownAt||0)<600||isQuiet()||fsClosing) return; /* ignore the ghost tap from switching tabs / right after the book closed */
    if(!qStarted()){ startQuest(); return; }
    if(!owned()&&!(fsEl&&fsEl.contains(e.currentTarget))){ snd.tick(); openScanner(); return; }  /* empty book: "Scan a card to get started" */
    if(fsEl&&fsEl.contains(e.currentTarget)){ if(!fsBusy&&!fsClosing) openCover(); return; } enterFs({open:true}); }; prepOpenArt(); bookSfx.load("open"); bookSfx.load("close"); bookSfx.load("appear"); bookSfx.load("sparkle"); bookSfx.load("coin");
  const dr=$("#qdeckrow"); if(dr) dr.onclick=drawCard;
  b.querySelectorAll(".qguide [data-gd]").forEach(x=>x.onclick=()=>{ snd.tick(); const k=x.dataset.gd;
    if(k==="scan") (typeof startScan==="function"?startScan():openScanner()); else if(k==="sd") curInfo("stardust"); else if(k==="merch") openVault(); else { const c=$("#qcover"); if(c) c.click(); } });
  bindQuestPages(b);
  const cg=$("#qcog"); if(cg) cg.onclick=e=>{ e.stopPropagation(); openKeyModal(); };
  const cs=$("#qcovscan"); if(cs) cs.onclick=e=>{ e.stopPropagation(); snd.tick(); (typeof startScan==="function"?startScan():openScanner()); };
  const qs0=$("#qiostart"); if(qs0) qs0.onclick=e=>{ e.stopPropagation(); startQuest(); };
  b.querySelectorAll(".qsteps [data-step]").forEach(li=>{ const go2=()=>{ snd.tick(); const k=li.dataset.step;
      if(k==="scan") openScanner(); else if(k==="merch") openVault(); else if(typeof go==="function") go("shows"); };
    li.onclick=go2; li.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go2(); } }; });

  $("#qprev").onclick=()=>showPage(page-1); $("#qnext").onclick=()=>showPage(page+1); showPage(page,true);
  v.querySelectorAll(".qslot").forEach(s=>s.onclick=()=>{ if(fsEl&&fsEl.contains(s)){ if(Date.now()-fsDragAt>350&&!isQuiet()&&!fsBusy&&s.dataset.id&&!s.classList.contains("await")) openViewer(slotIndexFor(s.dataset.id)); return; }
    if(!s.dataset.id||s.classList.contains("await")) return; if(sel===s.dataset.id&&claimOf(s.dataset.id)){ openInspect(cardById(s.dataset.id)); return; } select(s.dataset.id); snd.crinkle();
    const g=s.querySelector(".got"); if(g){ g.style.transform="scale(1.05) rotate(-2deg)"; setTimeout(()=>g.style.transform="",220); } });
  v.querySelectorAll(".qslot .got").forEach(g=>{ g.addEventListener("pointermove",e=>{ const r=g.getBoundingClientRect(); const dx=(e.clientX-r.left)/r.width-.5, dy=(e.clientY-r.top)/r.height-.5; g.style.transform=`rotateY(${dx*16}deg) rotateX(${-dy*16}deg)`; }); g.addEventListener("pointerleave",()=>g.style.transform=""); });
  const ch=$("#qchest"); if(ch) ch.onclick=()=>{ if(Date.now()-fsDragAt<350||isQuiet()) return; snd.open(); if(fsEl&&fsEl.contains(ch)) exitFs(openVault,true); else openVault(); };
  if(window.SHARDS) SHARDS.apply();
  // (no swipe on the closed book in the tab: it used to turn hidden pages under the cover and play the page sound on stray touches)
  if(!sel){ const first=(state.claims||[])[state.claims.length-1]; sel=first?first.card:(cards()[0]&&cards()[0].id); }
  select(sel);
  // the book always starts closed: it only opens on a deliberate tap on the cover (no auto-open)
  window.__nqQuestShownAt=Date.now();
  if(fsEl) fsAdopt(); else { try{ bookFit(); }catch(_){} }
  if(waiting().length) setTimeout(dropWaiting,250);
}
function renderRewards(b){ const bal=state.balance||0, ready=(state.vouchers||[]).filter(x=>!x.redeemed).length;
  b.innerHTML=`${codeCardHTML()}
    <div class="qsec qspend"><h3>${SI("chest","h")}Spend</h3><div class="lead">Rewards are spent in the Store.</div>
    <div class="qstorelinks"><button class="qsl sd" data-store="merch">${SI("chest")}<span><b>Merch Vault</b><small>${ready?`${ready} reward code${ready>1?"s":""} ready to pick up`:`${fmtN(bal)} Stardust · spend it on real merch`}</small></span><i>Store ›</i></button><button class="qsl ms" data-store="shards"><img class="si" src="img/icons/m-shard.webp" alt=""><span><b>Moonshard Shop</b><small>Covers, skins, sleeves, titles</small></span><i>Store ›</i></button></div></div>`;
  bindCodeCard(b);
  b.querySelectorAll("[data-store]").forEach(x=>x.onclick=()=>{ snd.tick(); x.dataset.store==="merch"?openVault():(typeof openStore==="function"&&openStore("shards","#shearn")); }); }
function openKeyModal(){ snd.open();
  const m=modal(`<div style="display:grid;place-items:center"><img class="si big" src="img/icons/lock.webp" alt=""></div><h3>Your quest key</h3><p>Screenshot it! It brings your Quest Book back on a new phone.</p>
    <div class="qkeycode">${esc(prettyKey(fanKey()))}</div>
    <button class="btn full go" style="margin-top:12px">Copy key</button><button class="btn ghost full nm" style="margin-top:8px">${myName()?"Name: "+esc(myName())+" · change":"Add your name"}</button><button class="btn ghost full alt" style="margin-top:8px">Use a different key</button><button class="btn ghost full no" style="margin-top:8px">Close</button><div class="qsavewrap"></div>`);
  m.querySelector(".no").onclick=()=>m.remove(); m.querySelector(".nm").onclick=()=>{ m.remove(); openNameModal(); }; m.querySelector(".alt").onclick=()=>{ m.remove(); restoreKey(); }; paintSave();
  m.querySelector(".go").onclick=async()=>{ try{ await navigator.clipboard.writeText(prettyKey(fanKey())); toast("Quest key copied ✦"); }catch(e){ toast("Long-press the key to copy it"); } questDone("keysaved"); }; }

/* one window at a time: extra prompts wait until the card drop, popups, banners, scanner and the open book are all gone */
function screenBusy(){ return !!pendingDrop || !!document.querySelector(".qdrop,.qmodal,.qlvlup,.qinsp,#qscanner.on,.nqh.on,#musAsk.show"); }
function whenQuiet(fn,gap){ gap=gap||1200; let q=0; const t=setInterval(()=>{ if(document.hidden||screenBusy()){ q=0; return; } q+=300; if(q>=gap){ clearInterval(t); try{ fn(); }catch(_){} } },300); }

/* ---------- top-panel tabs: a glowing "Set your username" (left) and the "just joined" ticker (right) ---------- */
function paintTabs(bar){
  /* both tabs sit on the framed header's bottom edge: the username chip on the left, the live pill (online + just joined) on the right */
  const hd=document.querySelector("#app>header"); if(!hd) return;
  let row=document.getElementById("qtabrow"); if(!row||row.parentNode!==hd){ if(row) row.remove(); row=document.createElement("div"); row.id="qtabrow"; row.onclick=e=>e.stopPropagation(); hd.appendChild(row); }
  row.hidden=bar.hidden;
  let t=bar.querySelector(".qnametab"); const want=!myName()&&!S.get("nameChipOff",false);
  if(want&&!t){ t=document.createElement("div"); t.className="qnametab";
    t.innerHTML=`<button type="button" class="go2" aria-label="Set your username">✦ Set name</button><button type="button" class="x" aria-label="Don't set a username">×</button>`;
    t.onclick=e=>{ e.stopPropagation(); if(e.target.closest(".x")){ S.set("nameChipOff",true); snd.tick(); t.remove(); tabsFit(); toast("No problem. Tap your level crest any time to set one ✦"); return; } openNameModal(); };
    t.onpointerdown=e=>e.stopPropagation();
    (bar.querySelector(".lvc")||bar).appendChild(t); }
  else if(!want&&t) t.remove();
  let k=row.querySelector(".qlive"); if(!k){ k=document.createElement("div"); k.className="qlive"; k.setAttribute("aria-live","polite");
    k.innerHTML=`<div class="sl s1"></div><div class="sl s2"></div>`; row.appendChild(k); joinedLoad(); }
  let st=row.querySelector(".qonl"); if(!st){ st=document.createElement("div"); st.className="qonl"; row.prepend(st); }
  { const ls=document.getElementById("liveStats"); if(ls&&ls.parentNode!==st){ const lg=ls.parentNode; ls.className="livestats inrow"; st.appendChild(ls); if(lg&&lg.classList) lg.classList.remove("hasls"); } }
  if(!joinedT) joinedPaint(); else tabsFit(); }
function tabsFit(){ const row=document.getElementById("qtabrow"); if(!row) return;
  const k=row.querySelector(".qlive"), ls=document.getElementById("liveStats"); row.classList.toggle("none",(!k||k.hidden)&&(!ls||ls.hidden)); }
let joinedI=0, joinedT=0, joinedAt=0;
const agoShort=iso=>{ const m=Math.max(0,Math.round((Date.now()-Date.parse(iso))/60000)); return m<1?"now":m<60?m+"m":m<1440?Math.round(m/60)+"h":Math.round(m/1440)+"d"; };
async function joinedLoad(){ if(Date.now()-joinedAt<120000) return; joinedAt=Date.now();
  try{ const r=await rpc("fan_recent",{p_limit:6}); if(Array.isArray(r)){ S.set("recentNames",r); if(!joinedT) joinedPaint(); } }catch(_){} }
/* the pill takes turns: live count, then each recent name, about 4s each */
function joinedPaint(){ const k=document.querySelector("#qtabrow .qlive"); if(!k) return;
  const L=S.get("recentNames",[]).filter(x=>x&&x.name), ls=document.getElementById("liveStats"), live=!!(ls&&!ls.hidden);
  const slides=[]; L.forEach((_,n)=>slides.push(n));
  k.hidden=!slides.length; tabsFit(); if(!slides.length){ clearTimeout(joinedT); joinedT=setTimeout(()=>{ joinedT=0; joinedPaint(); },3000); return; }
  const cur=slides[joinedI%slides.length], s0=null, sN=[k.querySelector(".s1"),k.querySelector(".s2")];
  let show=null; if(cur>=0){ const x=L[cur], el=sN[joinedI%2]; el.innerHTML=`<span class="dot"></span><b>${esc(x.name)}</b><span>joined</span><small>${agoShort(x.at)}</small>`; k.title=`${x.name} joined the night crew`; show=el; } else k.title="Fans in the app right now";
  sN.forEach(e=>{ if(e===show){ e.classList.remove("off"); e.classList.add("on"); } else if(e.classList.contains("on")){ e.classList.remove("on"); e.classList.add("off"); } else if(e.classList.contains("off")) setTimeout(()=>{ if(!e.classList.contains("on")) e.classList.remove("off"); },460); });
  clearTimeout(joinedT); joinedT=setTimeout(()=>{ joinedT=0; joinedI++; joinedPaint(); },slides.length>1?4200:3000); }
setInterval(()=>{ joinedAt=0; joinedLoad(); },180000);
/* ---------- fan name (optional): "What should the band call you?" Shown on high scores and the "just joined" ticker; the band sees it in the fan table. ---------- */
const NAME_WHY={length:"Use 2 to 24 characters.",letters:"Use some letters.",link:"No links, please.",contact:"No emails or phone numbers, please.",spam:"That one looks like a typo. Try again?",words:"Let's keep it friendly. Try another name."};
const myName=()=>S.get("name","");
async function syncName(v){ const r=await rpc("quest_name",{p_fan:fanKey(),p_name:v}); if(r&&r.status==="ok"){ S.set("nameSync",null); S.set("name",r.name||""); } return r; }
function openNameModal(o){ o=o||{}; snd.open(); S.set("nameAsked",true);
  const m=modal(`<div style="display:grid;place-items:center"><img class="si big" src="img/icons/quill.webp" alt=""></div><h3>${o.first?"What should the band call you?":"Your name"}</h3>
    <p>Pick a name or nickname. It shows on the Skull Arcade high scores and the “just joined” ticker, and the band sees who's collecting. Change it any time by tapping your level crest.</p>
    <input id="qnm" placeholder="Name or nickname" aria-label="Your name or nickname" maxlength="24" autocomplete="nickname" autocapitalize="words" style="letter-spacing:0" value="${esc(myName())}"><div class="err" id="qnme"></div>
    <div class="row2"><button class="no">${o.first?"Not now":"Cancel"}</button><button class="go">Save</button></div>`);
  const inp=m.querySelector("#qnm"), er=m.querySelector("#qnme"), go2=m.querySelector(".go"); setTimeout(()=>inp.focus(),60);
  m.querySelector(".no").onclick=()=>m.remove();
  const save=async()=>{ const v=inp.value.trim().replace(/\s+/g," "); er.textContent="";
    if(v&&(v.length<2||v.length>24)){ er.textContent=NAME_WHY.length; return; }
    go2.disabled=true;
    try{ const r=await syncName(v);
      if(r&&r.status==="blocked"){ er.textContent=NAME_WHY[r.reason]||"Try another name."; go2.disabled=false; return; }
      m.remove(); toast(v?`Nice to meet you, ${v} ✦`:"Name removed"); try{ refreshBar(); joinedAt=0; joinedLoad(); }catch(_){} }
    catch(e){ /* offline (or not switched on yet): keep it on the phone and send it later */
      S.set("name",v); S.set("nameSync",v); m.remove(); toast(v?`Saved, ${v} ✦ We'll send it to the band when you're online`:"Name removed"); } };
  go2.onclick=save; inp.onkeydown=e=>{ if(e.key==="Enter") save(); }; }
/* send a name saved offline; bring back the name after a quest key restore */
setTimeout(async()=>{ try{ if(!S.get("key",null)) return; const pend=S.get("nameSync",null);
  if(pend!==null) await syncName(pend); else if(!myName()){ const r=await rpc("quest_name",{p_fan:fanKey(),p_name:null}); if(r&&r.name) S.set("name",r.name); } }catch(_){} },4000);
/* pinned dock above the nav on the Quests tab */
function startScan(){ if(typeof SFX!=="undefined") SFX.open(); if(typeof openScan==="function") openScan(); else openScanner(); }
function ensureDock(){ if($("#qdock")) return; const d=document.createElement("div"); d.id="qdock";
  d.innerHTML=`<button class="qscan" id="qdScan">${SI("scan")}Scan a card</button><button class="qdstamp" id="qdStamp">${SI("stamp")}Get stamped</button>`;
  document.body.appendChild(d); $("#qdScan").onclick=startScan; $("#qdStamp").onclick=openStampCode; bookFit(); }
/* Quests tab: size the book to fit between the HUD and the dock, and keep the dock off the open book */
const bookFit=(()=>{ let on=false, force=false, lastY=0, sc=null;
  const scroller=()=>{ const b=document.querySelector(".qbook"); let e=b&&b.parentElement; while(e&&e!==document.body){ const o=getComputedStyle(e).overflowY; if((o==="auto"||o==="scroll")&&e.scrollHeight>e.clientHeight) return e; e=e.parentElement; } return document.scrollingElement; };
  const dockTop=()=>{ const d=$("#qdock"); if(!d||!d.offsetHeight) return innerHeight-((parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--navtop"))||86)+(document.documentElement.dataset.view==="quest"?26:40));
    return innerHeight-(parseFloat(getComputedStyle(d).bottom)||0)-d.offsetHeight; };
  // the whole closed book fits on screen at once: from where the book starts (scrolled to the top) down to just above the Scan / Get stamped dock
  const fit=()=>{ if(document.documentElement.dataset.view!=="quest") return; const bk=document.querySelector("#v-quest .qbook"); if(!bk) return; const s=scroller();
    const st=s===document.scrollingElement?(window.scrollY||0):s.scrollTop, y0=bk.getBoundingClientRect().top+st;
    const w=Math.max(140,Math.floor((dockTop()-y0-10)*5/7.95)); document.documentElement.style.setProperty("--qbw",w+"px");
    const bw=Math.min(w,430,bk.parentElement?bk.parentElement.clientWidth:w); bk.classList.toggle("qb-narrow",bw<300); bk.classList.toggle("qb-tiny",bw<235);
    // what follows the book (the card details) starts below the screen, not peeking out between the dock and the nav
    document.documentElement.style.setProperty("--qbmb",Math.max(44,Math.round(innerHeight-(y0+bw*7.95/5)))+"px"); };
  const tick=()=>{ const d=$("#qdock"); if(!d) return; const bk=document.querySelector(".qbook"), cv=$("#qcover"); let hide=false;
    if(document.documentElement.dataset.view==="quest"){
      if(bk&&cv&&coverOpen&&!force){ const r=bk.getBoundingClientRect(), vis=Math.min(r.bottom,innerHeight)-Math.max(r.top,0); hide=vis>Math.min(r.height,innerHeight)*.3&&Math.max(r.bottom,($("#qclose")||bk).getBoundingClientRect().bottom)>dockTop()-8; }
      if(document.querySelector(".qinsp,#qreveal")) hide=true; }
    d.classList.toggle("qhide",hide); };
  const onScroll=()=>{ const y=sc?sc.scrollTop:0; if(y<lastY-8){ force=true; } else if(y>lastY+8){ force=false; } if(Math.abs(y-lastY)>8) lastY=y; tick(); };
  const bindScroll=()=>{ const s=scroller(), t=s===document.scrollingElement?window:s; if(s===sc) return; if(sc) (sc===document.scrollingElement?window:sc).removeEventListener("scroll",onScroll); sc=s; lastY=s.scrollTop; t.addEventListener("scroll",onScroll,{passive:true}); };
  // tapping the closed cover brings the whole book into view as it opens
  const focusBook=()=>{ const bk=document.querySelector(".qbook"), s=scroller(); if(!bk||!s) return; const top=s===document.scrollingElement?0:s.getBoundingClientRect().top;
    const dy=bk.getBoundingClientRect().top-top-10; if(Math.abs(dy)>4) s.scrollTo({top:s.scrollTop+dy,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}); };
  return ()=>{ fit(); bindScroll(); tick(); if(on) return; on=true;
    addEventListener("resize",()=>{ fit(); tick(); }); addEventListener("hashchange",()=>setTimeout(()=>{ fit(); bindScroll(); tick(); },60));
    document.addEventListener("click",e=>{ const t=e.target.closest&&e.target.closest("#qcover,#qprev,#qnext,#qclose,.qslot");
      if(!t) return; if(t.id==="qcover"&&!t.classList.contains("open")){ focusBook(); force=false; } if(t.id==="qclose") setTimeout(focusBook,80); if(t.id==="qprev"||t.id==="qnext"||t.classList.contains("qslot")) force=false;
      [60,700,1700].forEach(ms=>setTimeout(()=>{ bindScroll(); tick(); },ms)); },true);
    setInterval(()=>{ if(document.documentElement.dataset.view==="quest"&&!document.hidden){ bindScroll(); tick(); } },600);
    if(window.ResizeObserver){ const ro=new ResizeObserver(()=>fit()); [document.querySelector("nav"),$("#qhudbar"),$("#qdock")].forEach(x=>x&&ro.observe(x)); }
    setTimeout(fit,400); setTimeout(fit,1600); }; })();
function trackHTML(){ const have=owned(), ms={}; shopItems().forEach(it=>{ const L=unlockLv(it); if(L<=10) ms[L]=it; });
  const max=10, short={sticker:"Sticker",discount5:"$5 off",shirt:"Shirt"};
  const Y=k=>k%2?72:30;                       // zigzag: odd slots low, even slots high (viewBox height 100)
  const pts=[...Array(max)].map((_,k)=>`${(k+.5)*10},${Y(k)}`);
  const donePts=pts.slice(0,Math.max(1,Math.min(have,max)));
  return `<div class="qtrack"><div class="hd"><b>Level rewards</b></div>
    <div class="qrule">${SI("card")}<span><b>1 card</b> = <b>1 level</b> = <b class="sd">${PER_CARD}</b></span>${SI("gem")}<span class="sdl">stardust</span></div>
    <div class="qtrail">
      <svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.join(" ")}" class="all"/>${have>1?`<polyline points="${donePts.join(" ")}" class="done"/>`:""}</svg>
      ${[...Array(max)].map((_,k)=>{ const L=k+1, it=ms[L], st=(L<=have?"done":L===have+1?"next":"")+(L===have?" cur":"");
        const pos=`left:${(k+.5)*10}%;top:${Y(k)}%;--lc:${LV_COL[L]}`;
        return it?`<div class="tn ms ${st} ${k%2?"lo":"hi"}" style="${pos}" data-tip="Level ${L}: ${esc(it.name)} unlocks (${fmtN(it.cost)} ✦)"><img src="img/badges/${({sticker:"regular",discount5:"devoted",shirt:"nytecrew"})[it.id]||"treasure"}.webp" alt=""><span class="lb">${esc(short[it.id]||it.name)}</span></div>`
                 :`<div class="tn lv ${st} ${k%2?"lo":"hi"}" style="${pos}" data-tip="Level ${L}: ${esc(titleFor(L))} (+${PER_CARD} ✦)"><img src="img/icons/lv-${L}.webp" alt=""><span class="n">${L}</span></div>`; }).join("")}
    </div></div>`; }
let logTab="active";
function questDone(flag){ if(S.get(flag,false)) return; S.set(flag,true); const q=questList().find(x=>x.id===(flag==="keysaved"?"key":"draw"));
  if(q){ if(!bookSfx.play("coin")) snd.slot(); toast(`Quest complete: ${q.t} ✦`); } refreshQuestPages(); if(isOn()) refreshHud(); }
function refreshHud(){ const t=$("#qsegs"); if(!t) return; t.innerHTML=segTabsHTML(); bindSegs(); }
const onQuest=()=>document.documentElement.dataset.view==="quest";

/* a ready reward code, big, for the merch table */
function codeCardHTML(){ const v=(state.vouchers||[]).find(x=>!x.redeemed); if(!v) return "";
  return `<button class="qcodecard" type="button" data-code="${esc(v.code)}"><span class="qcc-k">Show this at the merch table</span><code>${esc(v.code)}</code><span class="qcc-n">${esc(v.name||"Reward")} · tap to open</span></button>`; }
function bindCodeCard(root){ root.querySelectorAll(".qcodecard").forEach(c=>c.onclick=()=>{ const v=(state.vouchers||[]).find(x=>x.code===c.dataset.code); if(v) openChest(v); }); }
function openVault(){ if(typeof openStore==="function") openStore("merch","#qvault"); }
/* ---------- the Quest Log, inside the Collector's Book ----------
   One log: every quest is something to do, and its badge is the reward for doing it. The quest section comes after
   the card pages with its own page count: a summary on the title page (progress in the ring, the 3 best next quests),
   then "In progress" (closest to done first, Skull Arcade at the end), "At the merch table" (stamp quests + Get stamped)
   and "Completed" (the badges and wax seals you've earned). Two leather index tabs jump between Cards and Quests. */
const QCAP=6, BADGE_MS=25;   /* quest panels per page (one per painted ledger row); Moonshards per badge (shards.js EARN.badge) */
const UNL_SHORT={sticker:"a sticker",discount5:"$5 off merch",shirt:"a free shirt"};
let lastCard=0;
const QWHERE={card:["cards","Collect cards"],stamp:["show","Get stamped"],auto:["app","In the app"]};
const TAGS_VENUE="At a show";
const qWhere=q=>q.id==="double"||q.id==="road"?QWHERE.card:q.id==="venue"?["venue","At a show"]:QWHERE[q.kind]||QWHERE.auto;
const QUNIT={double:"shows",road:"venues",listener:"songs"};
const qUnit=q=>q.id.startsWith("u-")||q.id==="first"?"cards":QUNIT[q.id]||"";
const qOrd=(a,b)=>(b.p/b.g-a.p/a.g)||(a.g-b.g);
function nextQuests(qs){ return qs.filter(q=>!q.done).sort((a,b)=>(b.p/b.g-a.p/a.g)||((a.kind==="stamp")-(b.kind==="stamp"))||(a.g-b.g)).slice(0,3); }
function questBook(){ const qs=questList(), open=qs.filter(q=>!q.done&&q.kind!=="stamp").sort(qOrd), stamp=qs.filter(q=>q.kind==="stamp"), done=qs.filter(q=>q.done);
  const pages=[{type:"title"}], chunk=(arr,n)=>{ const np=Math.ceil(arr.length/n), per=Math.ceil(arr.length/(np||1)), out=[]; for(let i=0;i<arr.length;i+=per) out.push(arr.slice(i,i+per)); return out.length?out:[[]]; };   /* balanced pages */
  const prog=chunk(open,QCAP); prog.forEach((it,i)=>pages.push({type:"list",sec:"prog",t:"In progress",items:it,part:i,parts:prog.length,count:open.length}));
  pages.push({type:"list",sec:"stamp",t:"At the merch table",items:stamp,action:true});
  const dn=chunk(done,QCAP); dn.forEach((it,i)=>pages.push({type:"list",sec:"done",t:"Completed",items:it,part:i,parts:dn.length}));
  return {qs,pages}; }
const questPages=()=>questBook().pages.length;
const totalPages=()=>pagesCount()+questPages();
const inQuests=()=>page>=pagesCount();
const secRange=()=>inQuests()?[pagesCount(),totalPages()-1]:[0,pagesCount()-1];
/* arrows and keys stay inside a section; at its edge the arrow offers the other section */
function turnStep(d){ const [a,b]=secRange(), t=page+d;
  if(t>=a&&t<=b){ showPage(t); return; }
  if(d>0&&!inQuests()){ snd.tick(); flipTo(pagesCount()); } else if(d<0&&inQuests()){ snd.tick(); flipTo(Math.min(lastCard,pagesCount()-1)); } else snd.bonk(); }
const qSeen=()=>S.get("qseen",[])||[];
function qRewardHTML(q){ const sd=q.kind==="stamp"?STAMP_PTS:q.id==="first"?PER_CARD:0, it=q.id.startsWith("u-")?shopItems().find(x=>"u-"+x.id===q.id):null;
  return `<span class="qqr">${sd?`<i class="sd"><img src="img/icons/gem.webp" alt="Stardust">+${sd}</i>`:""}${it?`<i class="un">Unlocks ${esc(UNL_SHORT[it.id]||it.name)}</i>`:""}<i class="ms"><img src="img/icons/m-shard.webp" alt="Moonshards">+${BADGE_MS}</i><i class="bd">+ badge</i></span>`; }
/* tidy reward line: inked chips, each icon + a number or word, no stray plus signs */
function qChips(q){ const sd=q.kind==="stamp"?STAMP_PTS:q.id==="first"?PER_CARD:0, it=q.id.startsWith("u-")?shopItems().find(x=>"u-"+x.id===q.id):null;
  return `<span class="qqrw" aria-label="Reward: ${esc(qRewardWords(q))}"><span class="lb">Reward</span>${sd?`<i class="qqc sd"><img src="img/icons/gem.webp" alt="">${sd}</i>`:""}<i class="qqc ms"><img src="img/icons/m-shard.webp" alt="">${BADGE_MS}</i>${it?`<i class="qqc un"><img src="img/icons/gift.webp" alt="">${esc(({sticker:"Sticker",discount5:"$5 off",shirt:"Free shirt"})[it.id]||it.name)}</i>`:""}<i class="qqc bd"><img src="${BADGE(q.b)}" alt="">Badge</i></span>`; }
const TAGS={cards:"Cards",show:"Stamp",app:"In app",venue:"Show"};
function qBodyHTML(q,mini){ const w=qWhere(q);
  if(mini) return `<span class="qqtx"><span class="qql1"><b class="qqn">${esc(q.t)}</b>${qProgHTML(q)}</span><span class="qql2"><small class="qqd">${esc(q.d)}</small>${qChips(q)}</span></span>`;
  return `<span class="qqtx"><span class="qql1"><b class="qqn">${esc(q.t)}</b><em class="qqtag"><span class="l">${esc(w[1])}</span><span class="s">${esc(TAGS[w[0]]||w[1])}</span></em></span><small class="qqd">${esc(q.d)}</small><span class="qql3">${qProgHTML(q)}${qChips(q)}</span></span>`; }
function qRewardWords(q){ const sd=q.kind==="stamp"?STAMP_PTS:q.id==="first"?PER_CARD:0, it=q.id.startsWith("u-")?shopItems().find(x=>"u-"+x.id===q.id):null;
  return [sd?`+${sd} Stardust`:"",it?`unlocks ${UNL_SHORT[it.id]||it.name}`:"",`+${BADGE_MS} Moonshards`,"badge"].filter(Boolean).join(" · "); }
function qProgWords(q){ if(q.done) return q.kind==="stamp"?"Stamped ✦":"Done ✦"; const u=qUnit(q); return q.g>1?`${q.p} of ${q.g}${u?" "+u:""}`:"Not done yet"; }
function qProgHTML(q){ return `<span class="qqpg${q.done?" done":""}">${q.g>1&&!q.done?`<i class="bar"><i style="width:${Math.round(q.p/q.g*100)}%"></i></i>`:""}<b>${qProgWords(q)}</b></span>`; }
const BFIT={road:1.07,frontrow:1.07};   /* these two badges carry wider transparent margins: scale them to match the rest */
function qMedHTML(q){ return `<span class="qqmed"><img class="bdg" src="${BADGE(q.b)}"${BFIT[q.b]?` style="--fit:${BFIT[q.b]}"`:""} alt="" decoding="async"><i class="foil"></i>${q.done?"":`<img class="qqlk" src="img/icons/lock.webp" alt="">`}${q.kind==="stamp"?`<i class="qseal" aria-hidden="true"><b>NG</b></i>`:`<i class="qqchk" aria-hidden="true"></i>`}</span>`; }
/* lit segments over the ring: the painted ring (quest-title.webp) has 18 segments starting at the top, so they line up */
/* the summary ring: one gold-ink arc that fills the painted channel of quest-title.webp exactly.
   Measured from the art: centre (380.3, 545.4) px of 768x1152, channel between r 136 and 172, 18 painted segments with dividers every 20° from 12 o'clock.
   The SVG covers the 360x360 px square around that centre and stretches with the page like the art does. */
const RING_R=154, RING_W=33;
function ringArc(f){ f=Math.max(0,Math.min(1,f)); if(f<=0) return ""; if(f>=.9999) return `M180 ${180-RING_R} A${RING_R} ${RING_R} 0 1 1 180 ${180+RING_R} A${RING_R} ${RING_R} 0 1 1 180 ${180-RING_R}`;
  const a=f*2*Math.PI, x=180+RING_R*Math.sin(a), y=180-RING_R*Math.cos(a); return `M180 ${180-RING_R} A${RING_R} ${RING_R} 0 ${f>.5?1:0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`; }
function setRing(pr,f,n){ const a=pr.querySelector(".arc"), h=pr.querySelector(".arch"), c=pr.querySelector(".cap"); const d=ringArc(f); a.setAttribute("d",d); h.setAttribute("d",d);
  const ang=f*2*Math.PI; c.setAttribute("cx",(180+RING_R*Math.sin(ang)).toFixed(2)); c.setAttribute("cy",(180-RING_R*Math.cos(ang)).toFixed(2)); c.style.opacity=f>0&&f<1?1:0;
  if(n!=null) pr.querySelector(".qqpn b").textContent=`${n} / ${pr.dataset.total}`; }
function ringSVG(f){ return `<svg viewBox="0 0 360 360" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="qqgold" gradientUnits="userSpaceOnUse" cx="180" cy="180" r="172"><stop offset=".79" stop-color="#8f520c"/><stop offset=".835" stop-color="#d7962a"/><stop offset=".9" stop-color="#ffe39a"/><stop offset=".955" stop-color="#e0a03a"/><stop offset="1" stop-color="#9a5a12"/></radialGradient><radialGradient id="qqcap"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffe08a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient></defs>
  <path class="arc" d="${ringArc(f)}"/><path class="arch" d="${ringArc(f)}"/><circle class="cap" r="13" cx="180" cy="${180-RING_R}" fill="url(#qqcap)" style="opacity:0"/></svg>`; }
/* Skull Arcade lives on Home (not in the quest log): a tile with today's Moonshards and a clear Play button */
let arcBoardAt=0;
function renderArcadeTile(){ const home=$("#v-home"); if(!home) return; let t=$("#homeArcade");
  if(window.ARCADE&&ARCADE.loadBoard&&Date.now()-arcBoardAt>60000){ arcBoardAt=Date.now(); ARCADE.loadBoard(); }
  if(!t){ const at=$("#freshDots"); if(!at) return; t=document.createElement("button"); t.type="button"; t.id="homeArcade"; t.className="card tap qarcade"; at.after(t);
    t.onclick=()=>{ snd.tick(); playArcade(); }; }
  const A=window.ARCADE, won=A&&A.wonToday?A.wonToday():0, best=A&&A.best?A.best():0;
  t.setAttribute("aria-label",`Skull Arcade: catch Moonshards, ${won} of 50 won today. Play`);
  t.innerHTML=`<img class="ico" src="img/icons/f-controller.webp" alt=""><span class="tx"><b>Skull Arcade</b><small><img src="img/icons/m-shard.webp" alt="">Catch Moonshards · ${won}/50 won today</small>${(()=>{ const bd=A&&A.board?A.board():null, top=bd&&bd.top&&bd.top[0]; return top?`<em class="hstop">👑 #1 ${esc(top.name)} · ${fmtN(top.score)}</em>`:best?`<em>Best ${fmtN(best)}</em>`:""; })()}</span><span class="go">PLAY</span>`; }
function questPagesHTML(n0){ const B=questBook(), qs=B.qs, dn=qs.filter(q=>q.done).length, seen=qSeen();
  const cls=i=>n0+i<page?"gone":n0+i>page?"next":"";
  const row=q=>{ const w=qWhere(q); return `<button type="button" class="qqrow qqrise ${q.done?"done":"todo"} k-${q.kind}${q.done&&!seen.includes(q.id)?" qqnew":""}" data-q="${esc(q.id)}" aria-label="${esc(q.t)}: ${esc(q.d)}. ${esc(qProgWords(q))}. Details">${qMedHTML(q)}${qBodyHTML(q)}</button>`; };
  return B.pages.map((P,i)=>{
    if(P.type==="title"){ const nx=nextQuests(qs);
      return `<div class="qpage qq qqt ${cls(i)}" data-qp="${i}"><h3 class="qqsr">Your quests</h3>
      <div class="qqhd qqrise"><span class="qqttl">Quests</span></div>
      <div class="qqprog${ringShown?" lit":""}" data-done="${dn}" data-total="${qs.length}" role="img" aria-label="${dn} of ${qs.length} quests done">${ringSVG(ringShown?dn/qs.length:0)}<span class="qqpn"><b>${ringShown?dn:0} / ${qs.length}</b><em>quests<br>done</em></span></div>
      <div class="qqbrief qqrise"><div class="hd"><b>Up next</b><span class="why">closest to done</span><button type="button" class="all" data-goto="${n0+1}">All quests ›</button></div>
        ${nx.length?nx.map(q=>`<button type="button" class="qqrow qqmini todo k-${q.kind}" data-q="${esc(q.id)}" aria-label="${esc(q.t)}: ${esc(q.d)}. ${esc(qProgWords(q))}">${qMedHTML(q)}${qBodyHTML(q,true)}</button>`).join(""):`<p class="qqall">Every quest done. Legend.</p>`}</div></div>`; }
    const sub=P.sec==="prog"?(P.count?`${P.count} quest${P.count===1?"":"s"} to do`:"All caught up"):P.sec==="stamp"?`${P.items.filter(q=>q.done).length} of ${P.items.length} stamped`:`${dn} of ${qs.length} quests done`;
    const act=P.action?`<button type="button" class="qqrow qqact qqrise" data-act="stamp" aria-label="Get stamped: show the band your stamp code"><span class="qqmed"><img class="bdg" src="img/icons/crest.webp" alt=""></span><span class="qqtx"><span class="qql1"><b class="qqn">Get stamped</b><em class="qqtag"><span class="l">Merch table</span><span class="s">Merch table</span></em></span><small class="qqd">Did a quest at a show? Show the band your code.</small><span class="qql3"><span class="qqpg"><b>Open my stamp code ›</b></span></span></span></button>`:"";
    const arc="";
    const empty=P.sec==="done"&&!P.items.length?`<p class="qqempty">Your first badge lands here. Pick a quest from <b>In progress</b>.</p>`:"";
    return `<div class="qpage qq qql qs-${P.sec} ${cls(i)}" data-qp="${i}"><h3><span>${esc(P.t)}</span></h3><div class="ch">${sub}</div>
      <div class="qqlist" style="--rows:${QCAP}">${arc}${P.items.map(row).join("")}${act}${empty}</div></div>`; }).join(""); }
function idxTabsHTML(){ const qs=questList(), dn=qs.filter(q=>q.done).length, seen=qSeen(), nw=qs.filter(q=>q.done&&!seen.includes(q.id)).length, inQ=page>=pagesCount();
  return `<div class="qidx" role="tablist" aria-label="Book sections"><button type="button" class="qit${inQ?"":" on"}" data-to="cards" role="tab" aria-label="Cards: ${owned()} collected"><span>Cards</span><b>${owned()}</b></button><button type="button" class="qit${inQ?" on":""}" data-to="quests" role="tab" aria-label="Quests: ${dn} of ${qs.length} earned${nw?`, ${nw} new`:""}"><span>Quests</span><b>${dn}/${qs.length}</b>${nw?`<i class="nw" aria-hidden="true"></i>`:""}</button></div>`; }
function bindQuestPages(root){ const ok=e=>{ e.stopPropagation(); return Date.now()-fsDragAt>350&&!fsBusy&&!fsClosing&&!isQuiet(); };
  root.querySelectorAll(".qq [data-q]").forEach(b=>b.onclick=e=>{ if(ok(e)) openQuestCard(b.dataset.q,b); });
  root.querySelectorAll(".qq [data-goto]").forEach(b=>b.onclick=e=>{ if(ok(e)){ snd.tick(); flipTo(+b.dataset.goto); } });
  root.querySelectorAll(".qq [data-act]").forEach(b=>b.onclick=e=>{ if(!ok(e)) return; if(b.dataset.act==="stamp") openStampCode(); else playArcade(); });
  root.querySelectorAll(".qit").forEach(t=>t.onclick=e=>{ if(!ok(e)||!fsEl) return; snd.tick(); flipTo(t.dataset.to==="quests"?pagesCount():Math.min(lastCard,pagesCount()-1)); });
  root.querySelectorAll(".qdrawtab").forEach(t=>t.onclick=e=>{ if(!ok(e)||!fsEl||inQuests()||t.classList.contains("shuffle")) return; drawCard(t); }); }
/* "Draw a card" pull-tab on the open book's Cards pages: hidden with no cards; 1 card = "Draw" (shows it); 2+ = shuffle and draw */
function drawTabHTML(){ const n=owned(); if(!n) return "";
  return `<button type="button" class="qdrawtab${n<2?" one":""}" aria-label="${n<2?"Draw your card. Collect more cards to shuffle.":`Shuffle your ${n} cards and draw one`}"><span class="stk" aria-hidden="true"><i></i><i></i><i></i></span><span class="l">${n<2?"Draw":"Draw a card"}</span></button>`; }
function playArcade(){ const A=window.ARCADE; if(!A||!A.open){ snd.bonk(); toast("The Skull Arcade is loading. Try again in a moment."); return; }
  try{ typeof SFX!=="undefined"&&SFX.tap&&SFX.tap(); }catch(_){} A.open();
  const t=setInterval(()=>{ if(!A.isOpen||!A.isOpen()){ clearInterval(t); try{ renderArcadeTile(); }catch(_){} } },700); }
/* rebuild only the quest pages + tabs of the book(s) on screen (badge earned, stamp arrived, arcade played) */
function refreshQuestPages(){ document.querySelectorAll(".qbook .qbookin").forEach(bi=>{ bi.querySelectorAll(":scope>.qpage.qq").forEach(x=>x.remove());
    const last=[...bi.querySelectorAll(":scope>.qpage")].pop(); if(last) last.insertAdjacentHTML("afterend",questPagesHTML(pagesCount()));
    const t=bi.querySelector(".qidx"); if(t) t.outerHTML=idxTabsHTML();
    const dt=bi.querySelector(".qdrawtab"); if(dt) dt.outerHTML=drawTabHTML(); else { const ix=bi.querySelector(".qidx"); if(ix) ix.insertAdjacentHTML("afterend",drawTabHTML()); }
    bindQuestPages(bi); });
  showPage(Math.min(page,totalPages()-1),true); if(fsEl) setTimeout(pageArrived,200); }
/* a page has come to rest: newly earned quests on it get stamped / embossed in, one by one */
/* the summary ring: once the art is on screen, its 18 segments light one by one (gold for every quest done, with a chime) while the count climbs */
let ringShown=false, ringT=null;
function playRing(cur){ const pr=cur&&cur.querySelector(".qqprog"); if(!pr||ringShown) return; ringShown=true;
  const dn=+pr.dataset.done, tot=+pr.dataset.total||1, to=dn/tot; pr.classList.add("lit");
  if(reduced()||!dn){ setRing(pr,to,dn); return; }
  const t0=performance.now(), D=900; cancelAnimationFrame(ringT);
  const step=t=>{ if(!pr.isConnected) return; const k=Math.min(1,(t-t0)/D), e=1-Math.pow(1-k,3); setRing(pr,to*e,Math.round(dn*e));
    if(k<1){ ringT=requestAnimationFrame(step); return; }
    snd.chime(4); const c=pr.querySelector(".cap").getBoundingClientRect(); sparkle(c.left+c.width/2,c.top+c.height/2,24,.5); };
  ringT=requestAnimationFrame(step); }
function pageArrived(){ if(!fsEl||fsBusy||fsClosing) return; const c=fsEl.querySelector(".qcover"); if(c&&!c.classList.contains("open")) return;
  if(!artIsReady){ artReady.then(()=>setTimeout(pageArrived,480)); return; }
  { const cur0=fsEl.querySelector(".qbookin>.qpage.qqt:not(.gone):not(.next)"); if(cur0) setTimeout(()=>playRing(cur0),reduced()?0:260); }
  const cur=fsEl.querySelector(".qbookin>.qpage.qq:not(.gone):not(.next)"); if(!cur) return;
  const fr=[...cur.querySelectorAll(".qqrow.qqnew")]; if(!fr.length) return;
  clearTimeout(pageArrived._t); pageArrived._t=setTimeout(()=>stampFresh(fr),reduced()?50:560); }
function stampFresh(rows){ rows.forEach((r,i)=>setTimeout(()=>{ if(!r.isConnected||!r.classList.contains("qqnew")||!fsEl) return;
    const sv=qSeen(); if(!sv.includes(r.dataset.q)){ sv.push(r.dataset.q); S.set("qseen",sv); }
    const stp=r.classList.contains("k-stamp"); r.classList.remove("qqnew"); r.classList.add("stamping");
    setTimeout(()=>{ if(!r.isConnected) return; const m=r.querySelector(".qqmed").getBoundingClientRect(); stp?snd.stamp():snd.emboss(); sparkle(m.left+m.width/2,m.top+m.height/2,stp?70:46,stp?1:.8);
      if(stp){ const pg=r.closest(".qpage"); if(pg&&!reduced()){ pg.classList.remove("qthump"); void pg.offsetWidth; pg.classList.add("qthump"); } }
      try{ navigator.vibrate&&navigator.vibrate(stp?[28,40,14]:14); }catch(_){} },reduced()?0:(stp?300:140));
    setTimeout(()=>r.classList.remove("stamping"),2000);
    if(!fsEl.querySelector(".qqrow.qqnew")) fsEl.querySelectorAll(".qit .nw").forEach(x=>x.remove()); },i*(reduced()?0:700))); }
snd.stamp=function(){ if(!this.ok()) return; this.noise(.08,.42,1500,200); tone(72,.34,"sine",.3,0,36); this.noise(.3,.1,600,120); setTimeout(()=>{ if(!bookSfx.play("coin")) this.found(); },200); };
snd.emboss=function(){ if(!this.ok()) return; this.noise(.06,.16,5200,2600); setTimeout(()=>{ if(!bookSfx.play("coin")) this.slot(); },80); [1568,2093,2637].forEach((f,i)=>tone(f,.3,"sine",.03,.14+i*.06)); };
/* tap a quest: it lifts off the page into a book-style card (arrows / swipe for the next quest) */
let qvEl=null, qvList=[], qvIdx=0;
function openQuestCard(id, from){ const B=questBook(); qvList=B.pages.flatMap(p=>p.items||[]).filter((q,k,a)=>a.findIndex(x=>x.id===q.id)===k); qvIdx=Math.max(0,qvList.findIndex(q=>q.id===id)); if(qvEl){ qvEl.remove(); qvEl=null; }
  const o=document.createElement("div"); o.className="qinsp qqv"; o.setAttribute("role","dialog"); o.setAttribute("aria-modal","true"); o.setAttribute("aria-label","Quest");
  o.innerHTML=`<div class="qfstop qfvtop"><span class="qfvno">Quest <b></b></span><button class="qix qfsx" aria-label="Close the quest">${fsIco("x")}Close</button></div>
    <div class="qqvstage"><div class="qqvwrap"><div class="qqvcard"></div></div><div class="qqvbar"><button class="qfsarr" data-d="-1" aria-label="Previous quest">${fsIco("l")}</button><span>Swipe for the next quest</span><button class="qfsarr" data-d="1" aria-label="Next quest">${fsIco("r")}</button></div></div>`;
  document.body.appendChild(o); qvEl=o; qvRender(0);
  o.querySelector(".qfsx").onclick=()=>closeQuestCard();
  o.querySelectorAll(".qqvstage .qfsarr").forEach(b=>b.onclick=e=>{ e.stopPropagation(); qvStep(+b.dataset.d); });
  const stage=o.querySelector(".qqvstage"); let x0=null, y0=0;
  stage.addEventListener("pointerdown",e=>{ if(e.target.closest("button")) return; x0=e.clientX; y0=e.clientY; });
  stage.addEventListener("pointerup",e=>{ if(x0==null) return; const dx=e.clientX-x0, dy=e.clientY-y0; x0=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)) qvStep(dx<0?1:-1); else if(dy>90) closeQuestCard(); else if(Math.abs(dx)<8&&Math.abs(dy)<8&&!e.target.closest(".qqvcard")) closeQuestCard(); });
  const card=o.querySelector(".qqvcard"), med=from&&from.querySelector(".qqmed");
  if(med&&!reduced()){ const r0=med.getBoundingClientRect(), r1=card.getBoundingClientRect();
    card.animate([{transform:`translate(${r0.left+r0.width/2-(r1.left+r1.width/2)}px,${r0.top+r0.height/2-(r1.top+r1.height/2)}px) scale(${Math.max(.12,r0.width/r1.width).toFixed(3)})`,opacity:.3},{transform:"none",opacity:1}],{duration:460,easing:"cubic-bezier(.2,1.15,.3,1)"}); }
  const q=qvList[qvIdx]; q&&q.done?snd.sparkle():snd.whoosh(); requestAnimationFrame(()=>o.classList.add("on")); setTimeout(()=>{ const x=o.querySelector(".qfsx"); if(x) x.focus({preventScroll:true}); },60); }
function qvRender(dir){ if(!qvEl) return; const q=qvList[qvIdx]; if(!q) return; const stp=q.kind==="stamp";
  qvEl.querySelector(".qfvno b").textContent=`${qvIdx+1} / ${qvList.length}`;
  const how=q.done?(stp?"Stamped by the band ✦":"Badge earned ✦"):stp?"Do it at a show, then show the band your stamp code. They stamp it into your book.":q.kind==="card"?"Scan the collector card from each NYTEGAZE show you go to.":q.id==="draw"?"Open your book to a Cards page and pull the Draw a card tab on its bottom edge.":"This one unlocks on its own as you use the app.";
  const c=qvEl.querySelector(".qqvcard"); c.className=`qqvcard ${q.done?"done":"todo"} k-${q.kind}`;
  c.innerHTML=`<div class="qqvin"><span class="qqvkind">${stp?"At a show · get stamped":esc(qWhere(q)[1])}</span>${qMedHTML(q)}<h4>${esc(q.t)}</h4><p class="qqvd">${esc(q.d)}</p>
    ${q.g>1?`<div class="qqvpg" role="img" aria-label="${q.p} of ${q.g}"><i style="width:${q.p/q.g*100}%"></i></div><div class="qqvpn">${q.p} of ${q.g}</div>`:""}
    <div class="qqvrw">${qChips(q)}</div>
    <div class="qqvst">${esc(how)}</div>${stp&&!q.done?`<button type="button" class="qqvgo">${SI("stamp")}Show my stamp code</button>`:""}</div>`;
  const g=c.querySelector(".qqvgo"); if(g) g.onclick=e=>{ e.stopPropagation(); openStampCode(); };
  if(dir&&!reduced()){ c.classList.remove("in-l","in-r"); void c.offsetWidth; c.classList.add(dir>0?"in-r":"in-l"); }
  qvEl.querySelectorAll(".qqvstage .qfsarr").forEach(b=>b.disabled=+b.dataset.d<0?qvIdx===0:qvIdx>=qvList.length-1); }
function qvStep(d){ const i=qvIdx+d; if(i<0||i>=qvList.length){ snd.bonk(); return; } qvIdx=i; snd.crinkle(); qvRender(d);
  // keep the book behind in step: turn to the page that holds this quest
  const B=questBook(), pi=B.pages.findIndex(p=>(p.items||[]).some(x=>x.id===qvList[i].id)); if(pi>=0&&pagesCount()+pi!==page) showPage(pagesCount()+pi,true); }
function closeQuestCard(){ if(!qvEl) return; const o=qvEl; qvEl=null; o.classList.add("off"); o.classList.remove("on"); snd.whoosh(); setTimeout(()=>o.remove(),reduced()?0:260); }
async function openStampCode(){ snd.open();
  const m=modal(`<div style="display:grid;place-items:center">${SI("stamp","big")}</div><h3>Your stamp code</h3>
    <div class="qcode" id="qcodeBox">${state.code?esc(state.code):"…"}</div><div class="qnosig" id="qnosig" hidden><p>No signal right now. Your stamp code will show up once you're back online.</p><button type="button" class="btn full go" id="qcodeRetry">Try again</button></div>
    <p style="font-size:13px">Do a merch-table quest at a show, then show this code to the band. They'll stamp it and you get +${STAMP_PTS} ✦ and the badge.</p>
    <div class="qstamplist">${STAMPED.map(q=>`<div class="${(state.stamps||[]).includes(q.id)?"on":""}"><img src="${BADGE(q.id)}" alt="">${esc(q.t)}</div>`).join("")}</div>
    <button class="btn ghost full no" style="margin-top:12px">Done</button>`);
  const box=m.querySelector("#qcodeBox"), ns=m.querySelector("#qnosig"), rb=m.querySelector("#qcodeRetry");
  let busy=false;
  const fetchCode=async()=>{ if(state.code||busy||!m.isConnected) return; busy=true; ns.hidden=true; box.hidden=false; box.textContent="…"; rb.disabled=true;
    try{ const r=await rpc("quest_mycode",{p_fan:fanKey()}); if(!r||!r.code) throw new Error("no code");
      state.code=r.code; S.set("state",state); box.textContent=r.code; removeEventListener("online",onLine); }
    catch(e){ if(m.isConnected){ box.hidden=true; box.textContent=""; ns.hidden=false; } }   // no signal: say so plainly, never a word in the code box
    finally{ busy=false; rb.disabled=false; } };
  const onLine=()=>{ if(!m.isConnected){ removeEventListener("online",onLine); return; } fetchCode(); };
  rb.onclick=()=>{ snd.tick(); fetchCode(); };
  m.querySelector(".no").onclick=()=>{ removeEventListener("online",onLine); m.remove(); refresh(); };
  if(!state.code){ addEventListener("online",onLine); fetchCode(); } }
function renderVault(){ const el=$("#qvault"); if(!el) return; const bal=state.balance||0, vs=state.vouchers||[];
  el.innerHTML=`<h3>${SI("chest","h")}The Merch Vault</h3>${codeCardHTML()}<div class="lead">Every card earns ${PER_CARD} Stardust. Spend it here, then show the code at the merch table.</div>
    <div class="qbal">${SI("gem")}<b>${fmtN(bal)}</b> Stardust to spend${bal<Math.min(...shopItems().map(i=>i.cost))?`<button class="qneed" id="qneed" type="button">Need Stardust? ›</button>`:""}</div>
    <div class="qitems">${shopItems().map(it=>{ const can=bal>=it.cost; return `<div class="qitem ${can?"can":"locked"}" style="--qc:${itemColor(it)}">${shopImg(it)?`<div class="pic" data-zoom="${esc(it.id)}"><img src="${esc(shopImg(it))}" alt="${esc(it.name)}" class="${/logo/.test(shopImg(it))?"contain":""}" loading="lazy"><span class="badge">${ICON(it.icon||"star")}</span></div>`:`<div class="ib">${ICON(it.icon||"star")}</div>`}<div class="tx"><div class="t">${esc(it.name)}</div><div class="d">${esc(SHOP_INFO[it.id]||it.blurb||"")}</div>${can?"":`<div class="need">Need ${fmtN(it.cost-bal)} more ✦ (${Math.ceil((it.cost-bal)/PER_CARD)} card${Math.ceil((it.cost-bal)/PER_CARD)>1?"s":""})</div>`}</div><button class="${can?"can":"no"}" data-buy="${esc(it.id)}">${can?ICON("gem"):ICON("lock")}${fmtN(it.cost)}</button></div>`; }).join("")}</div>
    ${vs.length?`<div class="qvouchers"><div class="lead" style="margin:4px 0 0">Your reward codes</div>${vs.map(x=>`<div class="v ${x.redeemed?"used":""}" data-code="${esc(x.code)}"><div><code>${esc(x.code)}</code><small>${esc(x.name||"Reward")}</small></div><span class="st">${x.redeemed?"USED":"READY"}</span></div>`).join("")}</div>`:""}`;
  { const nb=el.querySelector("#qneed"); if(nb) nb.onclick=()=>{ snd.tick(); helpOpen("stardust"); }; }
  bindCodeCard(el); el.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>buy(b.dataset.buy));
  el.querySelectorAll("[data-zoom]").forEach(z=>z.onclick=()=>{ const it=shopItems().find(x=>x.id===z.dataset.zoom); if(it&&typeof openLB==="function") openLB([{kind:"photo",src:shopImg(it),cap:it.name}],0); });
  el.querySelectorAll(".v[data-code]").forEach(r=>r.onclick=()=>{ const x=vs.find(y=>y.code===r.dataset.code); if(x&&!x.redeemed) openChest(x); }); }
const SD_OPEN_KEY="sdEarnOpen";
function sdRows(){ const have=owned(), st=(state.stamps||[]).length;
  const ways=[
    {ic:"img/icons/scan.webp",t:"Scan a collector card",s:`At NYTEGAZE shows. 1 card = 1 level = ${PER_CARD} Stardust`,r:`+${PER_CARD}`,per:"per card",prog:`${have} card${have===1?"":"s"} scanned`},
    {ic:"img/icons/crest.webp",t:"Get a quest stamped",s:"Do a merch-table quest, show the band your stamp code",r:`+${STAMP_PTS}`,per:"per stamp",prog:`${st}/${STAMPED.length} stamped`,pct:st/STAMPED.length},
    {ic:"img/icons/card.webp",t:"Where to get cards",s:"Free with every shirt, or grab one at the merch table",r:"",per:"",prog:""}];
  return ways.map(w=>`<li class="ew"><img src="${w.ic}" alt=""><div class="et"><b>${esc(w.t)}</b><small>${esc(w.s)}</small>${w.prog?`<span class="ep">${w.pct!=null?`<span class="epb"><i style="width:${w.pct*100}%"></i></span>`:""}<span class="ept">${esc(w.prog)}</span></span>`:""}</div><span class="er">${w.r?`<strong>${w.r}<img src="img/icons/gem.webp" alt=""></strong><i>${w.per}</i>`:""}</span></li>`).join(""); }
function sdGetRows(){ const bal=state.balance||0;
  return shopItems().map(it=>{ const can=bal>=it.cost; return `<li class="ew sdget${can?" can":""}">${shopImg(it)?`<img class="ph" src="${esc(shopImg(it))}" alt="" loading="lazy">`:`<img src="img/icons/hanger.webp" alt="">`}<div class="et"><b>${esc(it.name)}</b><small>${can?"You can get this now":`${fmtN(it.cost-bal)} more to go`}</small></div><span class="er"><strong>${fmtN(it.cost)}<img src="img/icons/gem.webp" alt=""></strong><i>Stardust</i></span></li>`; }).join(""); }
function sdEarnHTML(){ return `<ul class="selist">${sdRows()}</ul><div class="sdsub">What you can get</div><ul class="selist">${sdGetRows()}</ul>`; }
function renderSdEarn(){ const el=$("#sdearn"); if(!el) return; el.innerHTML=""; el.hidden=true; return; const open=S.get(SD_OPEN_KEY,false), bal=state.balance||0;
  el.innerHTML=`<h3>${SI("gem","h")}Stardust</h3><div class="lead">Stardust is the <b style="color:#ffe28a">real merch currency</b>. Earn it at shows, spend it in the Merch Vault below. Moonshards can't buy real merch.</div>
    <div class="shearn sdx${open?" open":""}" id="sdpanel"><div class="sebal"><img src="img/icons/gem.webp" alt=""><div><b>${fmtN(bal)}</b><span>Stardust</span></div></div>
    <button class="sehead" id="sdToggle" aria-expanded="${open}"><span>How Stardust works</span><i>${open?"Hide":"Show"}</i></button>
    <div class="sdbody"${open?"":" hidden"}><ul class="selist">${sdRows()}</ul><p class="sdfoot">What it buys: see the <b>Merch Vault</b> below.</p></div></div>`;
  $("#sdToggle").onclick=()=>{ S.set(SD_OPEN_KEY,!S.get(SD_OPEN_KEY,false)); snd.tick(); renderSdEarn(); }; }
function renderStore(){ renderSdEarn(); renderVault(); }
function buy(id){ const it=shopItems().find(x=>x.id===id); if(!it) return; const bal=state.balance||0;
  if(bal<it.cost){ snd.lock(); toast(`You need ${fmtN(it.cost-bal)} more stardust ✦`); return; }
  const m=modal(`${shopImg(it)?`<div class="vimg"><img src="${esc(shopImg(it))}" alt="" class="${/logo/.test(shopImg(it))?"contain":""}"></div>`:`<div style="color:#ffe28a;display:grid;place-items:center">${ICON(it.icon||"star","big")}</div>`}<h3>${esc(it.name)}</h3><p style="font-size:13px">${esc(SHOP_INFO[it.id]||"")}</p><p>Spend <b style="color:#ffe28a">${fmtN(it.cost)} ✦</b>? You'll get a one-time code to show at the NYTEGAZE merch table.</p><p style="font-size:12px">You'll have ${fmtN(bal-it.cost)} ✦ left.</p><div class="err" id="qbe"></div><div class="row2"><button class="no">Not yet</button><button class="go">Redeem</button></div>`);
  m.querySelector(".no").onclick=()=>m.remove();
  m.querySelector(".go").onclick=async()=>{ m.querySelector(".go").disabled=true;
    try{ const r=await rpc("quest_spend",{p_fan:fanKey(),p_item:id});
      if(r.status==="ok"){ saveState(r); m.remove(); if(isOn()) render(); else renderStore(); openChest({code:r.code,name:r.name,item:r.item||id}); return; }
      m.querySelector("#qbe").textContent=r.status==="broke"?"Not enough stardust yet.":"That reward isn't available right now."; snd.bonk(); }
    catch(e){ m.querySelector("#qbe").textContent=e.message; snd.bonk(); }
    m.querySelector(".go").disabled=false; }; }
/* the card's stat-panel parts, shared by the detail panel under the book and the full-screen card viewer */
function tcgParts(c, scanAttr){ const got=claimOf(c.id), s=showOf(c), i=slotIndexFor(c.id), n=String(i+1).padStart(2,"0");
  const IC=k=>`<img src="img/icons/${k}.webp" alt="" decoding="async">`;
  const row=(ic,lab,val,cls="")=>`<div class="r ${cls}">${IC(ic)}<div><small>${lab}</small><b>${val}</b></div></div>`;
  const tm=s&&s.time?(()=>{ const [h,m]=s.time.split(":").map(Number); return `${(h%12)||12}:${String(m||0).padStart(2,"0")} ${h<12?"AM":"PM"}`; })():"";
  const lore=c.lore||(got?"A night burned into the Quest Book. Tilt it and the stars move.":"This card is still out there in the dark. Be at the show, find it at the merch table, and seal it in your book.");
  return { got, n, IC,
    side:`<div class="hd"><span class="rar">${esc((c.rarity||"Show card").toUpperCase())}</span><span class="num">No. ${n}</span></div>
        <h4>${esc(c.title)}</h4>
        <div class="rows">
          ${row("u-calendar","Date",esc(fmtDay(c.show)))}
          ${s?row("f-pin","Venue",`${esc(s.venue)}${s.city?`<br><i>${esc(s.city)}</i>`:""}`):""}
          ${row("gem","Value",`+${PER_CARD} Stardust`,"gold")}
        </div>`,
    rest:`<div class="grid">
      ${got?`<div class="r st got">${IC("crest")}<div><small>Status</small><b>Collected ✓</b><b><i>on ${esc(fmtDay((got.at||c.show).slice(0,10)))}</i></b></div></div>`
           :`<div class="r st no">${IC("lock")}<div><small>Status</small><b>Not collected yet</b><b><i>Scan it at the show</i></b></div><button class="go" ${scanAttr}>${IC("scan")}Scan</button></div>`}
      ${c.edition?row("f-sparkle","Edition",esc(c.edition)):""}
      ${s&&s.presenter?row("f-mic","Presented by",esc(s.presenter)):""}
      ${row("card","Rarity",esc(c.rarity||"Show card"))}
      ${tm?row("f-hourglass","Doors",esc(tm)):""}
    </div>
    <div class="flav">${esc(lore)}</div>
    ${s&&s.lineup&&s.lineup.length?`<div class="lu"><small>${IC("band")}LINEUP</small><div class="chips">${s.lineup.map(b=>b.us?`<span class="us">${IC("band")}NYTEGAZE</span>`:`<span>${IC("f-guitar")}${esc(b.name)}</span>`).join("")}</div></div>`:""}` }; }
function renderDetail(){ const d=$("#qdetail"); if(!d) return; const c=cardById(sel); if(!c){ d.innerHTML=""; return; }
  const sl=(window.SHARDS&&SHARDS.equipped("sleeve")||"slv-clear").replace("slv-","");
  const P=tcgParts(c,'id="qdScanCta"'), got=P.got, IC=P.IC;
  d.innerHTML=`<div class="qtcg stkp sp-auto sp-g3 ${got?"owned":"locked"}" data-sleeve="${esc(got?sl:"clear")}">
    <div class="top">
      <div class="cw" id="qart" role="button" tabindex="0" aria-label="Flip the ${esc(c.title)} card">
        <div class="tilt"><div class="fl">
          <div class="fr"><img src="${esc(c.art)}" alt="${esc(c.title)} card">${got?`<i class="foil"></i><i class="holo"></i><i class="glare"></i>`:`<img class="lk" src="img/icons/lock.webp" alt=""><span class="rib">NOT COLLECTED</span>`}</div>
          <div class="bk"><img src="${BACK}" alt=""></div>
        </div>${got?`<i class="slv"></i>`:""}</div>
        <span class="hint">TAP TO FLIP</span></div>
      <div class="side">
        ${P.side}</div>
    </div>
    ${P.rest}
    ${got?`<button class="qinspbtn" id="qinspBtn">${IC("f-sparkle")}Inspect card</button>`:""}
  </div>`;
  const cw=$("#qart"), tl=cw.querySelector(".tilt");
  const flip=()=>{ cw.classList.toggle("flipped"); snd.flip(); };
  cw.onclick=flip; cw.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); flip(); } };
  cw.onpointermove=e=>{ if(e.pointerType==="touch") return; const r=cw.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    tl.style.transform=`rotateX(${(.5-y)*14}deg) rotateY(${(x-.5)*16}deg)`; cw.style.setProperty("--px",x*100+"%"); cw.style.setProperty("--py",y*100+"%"); cw.classList.add("tilting"); };
  cw.onpointerleave=()=>{ tl.style.transform=""; cw.classList.remove("tilting"); };
  const sc=$("#qdScanCta"); if(sc) sc.onclick=e=>{ e.stopPropagation(); startScan(); };
  const ib=$("#qinspBtn"); if(ib) ib.onclick=()=>openInspect(c); }
function drawCard(btn){
  const owned=(state.claims||[]).map(x=>cardById(x.card)).filter(Boolean), dk=btn||document.querySelector(".qfs .qdrawtab")||$("#qdeck");
  if(!owned.length){ snd.bonk(); if(dk) dk.animate([{transform:"translateX(0)"},{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"translateX(0)"}],{duration:300}); toast("Scan your first card to start your deck ✦"); return; }
  const tab=document.querySelector("#qsegs [data-deck]"); if(tab) tab.animate([{transform:"rotate(0)"},{transform:"rotate(-6deg) scale(1.06)"},{transform:"rotate(6deg) scale(1.06)"},{transform:"rotate(0)"}],{duration:500,iterations:2});
  setTimeout(()=>questDone("drew"),2500);
  if(owned.length<2){ snd.tick(); if(dk) dk.animate([{transform:"none"},{transform:"translateY(5px)"},{transform:"none"}],{duration:260,easing:"ease-out"}); setTimeout(()=>reveal(owned[0],true),220); return; }
  if(dk){ dk.classList.remove("shuffle"); void dk.offsetWidth; dk.classList.add("shuffle"); } snd.shuffle();
  const c=owned[Math.floor(Math.random()*owned.length)];
  setTimeout(()=>{ if(dk) dk.classList.remove("shuffle"); reveal(c); },1050);
}
function reveal(c, only){
  const s=showOf(c), r=document.createElement("div"); r.id="qreveal"; if(fsEl) r.className="infs";
  r.innerHTML=`<div class="big"><div class="f"><img src="${esc(c.art)}" alt=""></div><div class="b"><img src="${BACK}" alt=""></div></div>
    <div class="cap"><b>${esc(c.title)}</b><span>${esc(fmtDay(c.show))}${s?" · "+esc(s.venue):""}${only?`<em>Your only card so far. Collect more cards to shuffle.</em>`:"<br>"}<br>TAP THE CARD TO FLIP · TAP OUTSIDE TO CLOSE</span></div>`;
  document.body.appendChild(r); const big=r.querySelector(".big"), f=r.querySelector(".f");
  let up=false, tilt="";
  setTimeout(()=>{ big.classList.add("up"); up=true; snd.flip(); setTimeout(()=>{ snd.sparkle(); const b=big.getBoundingClientRect(); sparkle(b.left+b.width/2,b.top+b.height/2,80,1.2); },450); },200);
  const setT=(dx,dy)=>{ tilt=`rotateY(${(up?0:180)+dx*24}deg) rotateX(${-dy*20}deg)`; big.style.transform=tilt; f.style.setProperty("--hx",(50+dx*90)+"%"); f.style.setProperty("--hy",(50+dy*90)+"%"); };
  r.addEventListener("pointermove",e=>{ const b=big.getBoundingClientRect(); setT(Math.max(-1,Math.min(1,(e.clientX-b.left)/b.width-.5)),Math.max(-1,Math.min(1,(e.clientY-b.top)/b.height-.5))); });
  const ori=e=>{ if(e.gamma==null) return; setT(Math.max(-.5,Math.min(.5,e.gamma/60)),Math.max(-.5,Math.min(.5,(e.beta-45)/60))); };
  addEventListener("deviceorientation",ori);
  big.onclick=e=>{ e.stopPropagation(); up=!up; big.style.transition="transform .7s cubic-bezier(.3,1.2,.4,1)"; big.style.transform=`rotateY(${up?0:180}deg)`; snd.flip(); };
  r.onclick=()=>{ if(r.dataset.off) return; r.dataset.off="1"; removeEventListener("deviceorientation",ori); r.style.transition="opacity .25s"; r.style.opacity="0"; setTimeout(()=>r.remove(),250); quiet(400);
    if(fsEl){ select(c.id); const i=cards().findIndex(x=>x.id===c.id); if(i>=0&&Math.floor(i/PER_PAGE)!==page) setTimeout(()=>showPage(Math.floor(i/PER_PAGE)),260); }  // in the open book: turn to the drawn card's page
    else select(c.id,true); };
}
async function restoreKey(){
  const m=modal(`<h3>Use a quest key</h3><p>Enter the quest key from your other phone. Cards on this phone will be added to it.</p>
    <input id="qk" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="Quest key" autocomplete="off" autocapitalize="characters"><div class="err" id="qke"></div>
    <div class="row2"><button class="no">Cancel</button><button class="go">Use key</button></div>`);
  m.querySelector(".no").onclick=()=>m.remove();
  m.querySelector(".go").onclick=async()=>{ const k=cleanKey(m.querySelector("#qk").value); if(k.length<16){ m.querySelector("#qke").textContent="That key looks too short."; return; }
    try{ const old=fanKey(); const r=old===k?await rpc("quest_state",{p_fan:k}):await rpc("quest_merge",{p_from:old,p_to:k}); S.set("key",k); try{ window.SHARDS&&SHARDS.grantLegacy&&SHARDS.grantLegacy(); }catch(_){} saveState(r); m.remove(); render(); toast("Quest Book restored ✦"); snd.slot(); }
    catch(e){ m.querySelector("#qke").textContent=e.message; } };
}

/* ---------- OPTIONAL "Save my progress": Google sign-in through Supabase Auth.
   Fans never have to sign in. supabase-js is only loaded after a fan taps the button (or already chose to save).
   The account is linked to this phone's quest key by the fan_link function (tools/sql/fan-accounts.sql);
   the quest key only ever travels in a POST body, never in a URL or a log. ---------- */
const SB_URL="https://esvvokfsfawespsetiea.supabase.co";
const SB_CDN="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
const SAVE_MSG={soon:"Saving with Google is almost ready, check back soon.",setup:"Cloud saving is being set up. Your progress is still safe on this phone.",net:"Couldn't reach the save server. Check your connection and try again."};
let sbc=null, sbLoading=null, cloud=S.get("cloud",null), linking=false, lastLink=0;
function loadSB(){ if(sbc) return Promise.resolve(sbc); if(sbLoading) return sbLoading;
  sbLoading=new Promise((ok,no)=>{ const mk=()=>{ try{ sbc=window.supabase.createClient(SB_URL,KEY,{auth:{storageKey:"nytegaze-fan-auth",flowType:"pkce",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}); ok(sbc); }catch(e){ sbLoading=null; no(e); } };
    if(window.supabase&&window.supabase.createClient) return mk();
    const sc=document.createElement("script"); sc.src=SB_CDN; sc.async=true; sc.onload=mk; sc.onerror=()=>{ sbLoading=null; sc.remove(); no(new Error("offline")); }; document.head.appendChild(sc); });
  return sbLoading; }
function setCloud(v){ cloud=v; S.set("cloud",v); paintSave(); }
const G_SVG=`<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.8 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
function saveHTML(){
  if(cloud&&cloud.on) return `<div class="qsave on"><img src="img/icons/crest.webp" alt=""><span><b>Saved to your Google account ✓</b><small>Cards, Stardust, Moonshards and cosmetics are backed up.</small></span><button class="qsout" data-cloud="out">Sign out</button></div>`;
  if(cloud&&cloud.setup) return `<div class="qsave on"><img src="img/icons/crest.webp" alt=""><span><b>Signed in with Google</b><small>Cloud saving is being set up. Your progress is safe on this phone.</small></span><button class="qsout" data-cloud="out">Sign out</button></div>`;
  return `<button class="qsave" data-cloud="in"><img src="img/icons/lock.webp" alt=""><span><b>Save my progress</b><small>Optional · keep your Quest Book if you change phones</small></span><i>›</i></button>`; }
function paintSave(){ document.querySelectorAll(".qsavewrap").forEach(w=>{ w.innerHTML=saveHTML();
  w.querySelectorAll("[data-cloud=in]").forEach(b=>b.onclick=()=>{ snd.tick(); const km=b.closest(".qmodal"); if(km) km.remove(); openSaveModal(); });
  w.querySelectorAll("[data-cloud=out]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); snd.tick(); cloudSignOut(); }); }); }
async function googleReady(){ const r=await fetch(SB_URL+"/auth/v1/settings",{headers:{apikey:KEY},cache:"no-store"});
  if(!r.ok) throw new Error("settings"); const j=await r.json(); return !!(j&&j.external&&j.external.google); }
function openSaveModal(){ snd.open();
  const m=modal(`<div style="display:grid;place-items:center"><img class="si big" src="img/icons/crest.webp" alt=""></div><h3>Save my progress</h3>
    <p>Totally optional. Sign in with Google and your cards, Stardust, Moonshards and cosmetics follow you to a new phone.</p>
    <p style="font-size:12.5px">You never need an account to play. Your quest key still works too.</p>
    <div class="qsmsg" role="status" aria-live="polite"></div>
    <button class="btn full go gbtn" style="margin-top:8px"><span class="gg">${G_SVG}</span><span class="gl">Continue with Google</span></button><button class="btn ghost full no" style="margin-top:8px">Not now</button>`);
  m.classList.add("qsavem"); m.querySelector(".no").onclick=()=>m.remove();
  const g=m.querySelector(".go"), gl=g.querySelector(".gl"), msg=m.querySelector(".qsmsg");
  g.onclick=async()=>{ if(g.disabled) return; g.disabled=true; gl.textContent="Opening Google…"; msg.textContent="";
    const t=await startGoogle(); if(t){ msg.textContent=t; g.disabled=false; gl.textContent="Continue with Google"; } }; }
/* returns a friendly message if we can't go to Google; on success the page leaves for Google */
async function startGoogle(){
  let ready; try{ ready=await googleReady(); }catch(e){ return SAVE_MSG.net; }
  if(!ready) return SAVE_MSG.soon;
  const prev=cloud;
  try{ const c=await loadSB(); S.set("cloud","pending");
    const {error}=await c.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+"/?source=app#quest"}});
    if(error) throw error; return null; }
  catch(e){ S.set("cloud",prev); return /provider|not enabled|unsupported/i.test((e&&e.message)||"")?SAVE_MSG.soon:SAVE_MSG.net; } }
async function cloudLink(manual){ if(linking) return; linking=true; lastLink=Date.now();
  try{ const c=await loadSB(); const {data}=await c.auth.getSession(); const ses=data&&data.session;
    if(!ses){ if(cloud) setCloud(null); if(manual) toast("Not signed in. Nothing changed."); return; }
    const snap=window.SHARDS&&SHARDS.snapshot?SHARDS.snapshot():null;
    const {data:r,error,status}=await c.rpc("fan_link",{p_fan:fanKey(),p_shards:snap});
    if(error){ if(status===404||error.code==="PGRST202"||error.code==="42883"){ setCloud({setup:true}); if(manual) toast(SAVE_MSG.setup); return; } throw error; }
    const ak=cleanKey(r&&r.quest_key); if(ak.length>=16&&ak!==fanKey()){ S.set("key",ak); try{ window.SHARDS&&SHARDS.grantLegacy&&SHARDS.grantLegacy(); }catch(_){} }  // new phone: adopt the account's quest key (a returning fan keeps their book)
    if(r&&r.shards&&window.SHARDS&&SHARDS.restore) SHARDS.restore(r.shards);
    setCloud({on:true});
    await refresh(); try{ renderHome(); }catch(_){} try{ if(isOn()) render(); }catch(_){} try{ refreshBar(); }catch(_){} paintSave();
    if(manual){ toast("Saved to your Google account ✓"); try{ snd.slot(); }catch(_){} } }
  catch(e){ if(manual) toast(SAVE_MSG.net); }
  finally{ linking=false; } }
async function cloudSignOut(){ try{ const c=await loadSB(); await c.auth.signOut({scope:"local"}); }catch(e){}
  try{ localStorage.removeItem("nytegaze-fan-auth"); localStorage.removeItem("nytegaze-fan-auth-code-verifier"); }catch(e){}
  setCloud(null); toast("Signed out. Your progress stays on this phone."); }
function cloudBoot(){ let q; try{ q=new URLSearchParams(location.search); }catch(e){ return; }
  const back=q.has("code")||q.has("error")||q.has("error_description");
  const clean=()=>{ try{ ["code","error","error_code","error_description","state"].forEach(k=>q.delete(k)); const qs=q.toString(); history.replaceState(history.state,"",location.pathname+(qs?"?"+qs:"")+location.hash); }catch(_){} };
  if(back&&cloud==="pending"){
    if(!q.has("code")){ const d=q.get("error_description")||""; clean(); setCloud(null); toast(/provider|not enabled|unsupported/i.test(d)?SAVE_MSG.soon:"Google sign-in was cancelled. Nothing changed."); return; }
    // finish the Google sign-in (code exchange), take the one-time code out of the address bar, then link
    loadSB().then(c=>c.auth.getSession()).catch(()=>{}).then(()=>{ clean(); return cloudLink(true); })
      .finally(()=>{ if(cloud==="pending") setCloud(null); try{ if(typeof go==="function") go("quest"); }catch(_){} });
    return; }
  if(cloud==="pending") setCloud(null);
  if(cloud&&(cloud.on||cloud.setup)) setTimeout(()=>cloudLink(false),2500);
  document.addEventListener("visibilitychange",()=>{ if(cloud&&(cloud.on||cloud.setup)&&Date.now()-lastLink>30000) cloudLink(false); }); }

/* ---------- crest, persistent HUD bar, home card ---------- */
let crestN=0;
const LV_COL=["#9aa6ff","#5cf2d6","#c3ff57","#ffcc4d","#ff9550","#ff5f7a","#ff79d9","#bc8cff","#55bfff","#7dff8c","#ffd94a"];
const lvImg=n=>`img/icons/lv-${Math.max(0,Math.min(10,n|0))}.webp`;
function crestSVG(){ const id="qcb"+(++crestN); return `<svg viewBox="0 0 66 74"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe28a"/><stop offset=".5" stop-color="#ff9fe0"/><stop offset="1" stop-color="#8b62ff"/></linearGradient></defs><path d="M33 2 63 14v24c0 17-13 28-30 34C16 66 3 55 3 38V14z" fill="#140f4a" stroke="url(#${id})" stroke-width="3"/></svg>`; }
function nextUnlock(){ const have=owned(), steps=shopItems().map(unlockLv).sort((a,b)=>a-b), nextL=steps.find(L=>L>have), prevL=[0,...steps].filter(L=>L<=have).pop()||0;
  return {have, nextL, prevL, it:shopItems().find(x=>unlockLv(x)===nextL), pct: nextL?(have-prevL)/(nextL-prevL)*100:100}; }
let barShown={bal:null,cards:null};
function countUp(el,from,to){ if(!el) return; if(from==null||from===to||matchMedia("(prefers-reduced-motion: reduce)").matches){ el.textContent=fmtN(to); return; }
  const t0=performance.now(), d=900; const step=t=>{ const k=Math.min(1,(t-t0)/d), e=1-Math.pow(1-k,3); el.textContent=fmtN(Math.round(from+(to-from)*e)); if(k<1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  const p=el.parentElement; p.classList.remove("bump"); void p.offsetWidth; p.classList.add("bump");
  const r=p.getBoundingClientRect(); if(r.width) sparkle(r.left+r.width/2,r.top+r.height/2,26,.7); }
/* the app-wide help guide (help.js); a short toast if it isn't loaded */
function helpOpen(sec){ try{ if(window.NQHELP&&NQHELP.open){ NQHELP.open(sec); return; } }catch(_){} toast("Scan cards and do quests at shows to earn more ✦"); }
function curInfo(k){ snd.tick(); if(k==="stardust") k="sd";
  const m=modal(k==="sd"?`<div style="display:grid;place-items:center">${SI("gem","big")}</div><h3>Stardust</h3><p style="font-size:14px"><b style="color:#ffe28a">The real merch currency.</b> Spend it in the Merch Vault on stickers, discounts and shirts, then show your code at the merch table. Moonshards can't buy real merch.</p><div class="sebal sdmbal"><img src="img/icons/gem.webp" alt=""><div><b>${fmtN(state.balance||0)}</b><span>Your Stardust</span></div></div><button class="btn ghost full qhelpgo" data-help="stardust" style="margin:10px 0 8px">How to earn it ›</button><button class="btn full sdgo" style="margin-bottom:8px">${SI("chest")}Store · Merch</button><button class="btn ghost full no">Got it</button>`
    :`<div style="display:grid;place-items:center"><img class="si big" src="img/icons/m-shard.webp" alt=""></div><h3>Moonshards</h3><p style="font-size:14px"><b style="color:#e3cbff">For cosmetics in the app.</b> Spend them in the Moonshard Shop on app skins, Quest Book covers, card sleeves and titles. They can't buy real merch.</p><button class="btn ghost full qhelpgo" data-help="moonshards" style="margin:10px 0 8px">How to earn them ›</button><button class="btn full shgo" style="margin-bottom:8px"><img class="si" src="img/icons/m-shard.webp" alt="">Store · Moonshard Shop</button><button class="btn ghost full no">Got it</button>`);
  m.querySelector(".no").onclick=()=>m.remove(); const hg=m.querySelector(".qhelpgo"); if(hg) hg.onclick=()=>{ m.remove(); helpOpen(hg.dataset.help); }; const sg=m.querySelector(".shgo"); if(sg) sg.onclick=()=>{ m.remove(); if(window.SHARDS&&SHARDS.showEarn) SHARDS.showEarn(); };
  const sd=m.querySelector(".sdgo"); if(sd) sd.onclick=()=>{ m.remove(); S.set(SD_OPEN_KEY,true); if(typeof openStore==="function") openStore("merch","#sdearn"); }; }
function progressLine(n){ const have=n.have;
  if(!have) return `Collect cards at shows, earn <b>free merch</b>`;
  return n.nextL?`${n.nextL-have} more card${n.nextL-have>1?"s":""} to unlock <b>${esc(n.it.name)}</b>`:`Every reward unlocked. Keep collecting!`; }
// gold dot on the Store tab when there's something to claim: a reward code waiting, or enough Stardust for a reward
function updateStoreDot(){ const d=document.querySelector("nav .ndot"); if(!d) return; const bal=state.balance||0, costs=shopItems().map(i=>i.cost);
  d.hidden=!(((state.vouchers||[]).some(x=>!x.redeemed))||(costs.length&&bal>=Math.min(...costs))); }

/* XP bar as a little sound wave: it fills bar by bar with rising notes, and jams along when a NYTEGAZE song plays */
const WAVE_H=[.35,.55,.8,.5,.95,.65,.4,.75,1,.6,.45,.85,.7,.5,.9,.6,.35,.7,.95,.55,.8,.45,.65,1,.5,.4];
let waveShown=null, waveJam=null;
function setWave(pct){ const w=$("#qbWave"); if(!w) return; const bars=[...w.querySelectorAll("i")], N=bars.length, to=Math.round(Math.max(0,Math.min(100,pct))/100*N);
  const from=waveShown; waveShown=to;
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(from==null||to<=from||still){ bars.forEach((b,k)=>b.classList.toggle("on",k<to)); startJam(); return; }
  for(let k=from;k<to;k++) setTimeout(()=>{ const b=bars[k]; if(!b) return; b.classList.add("on","pop"); setTimeout(()=>b.classList.remove("pop"),260); try{ snd.chime(k-from); }catch(_){} },(k-from)*90);
  startJam(); }
function startJam(){ if(waveJam) return; const step=()=>{ const w=$("#qbWave"); if(!w) return;
    const playing=typeof audio!=="undefined"&&audio&&!audio.paused&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
    w.classList.toggle("jam",playing);
    w.querySelectorAll("i").forEach((b,k)=>b.style.setProperty("--b",playing?(.3+Math.random()*.9*(b.classList.contains("on")?1:.55)).toFixed(2):1)); };
  waveJam=setInterval(step,150); }
function refreshBar(){ const bar=$("#qhudbar"); updateStoreDot(); if(!bar) return;
  const bq=questList(); if(window.SHARDS) SHARDS.syncBadges(bq);
  const on=document.querySelector(".view.on"), vid=on?on.id.slice(2):"home";
  if(vid==="staff"){ bar.hidden=true; return; }
  const bal=state.balance||0, n=nextUnlock(), have=n.have;
  if(!bar.dataset.built){ bar.dataset.built=1; bar.setAttribute("role","button"); bar.setAttribute("aria-label","Open your Book");
    bar.innerHTML=`<div class="cr lvc"><img id="qbLvImg" src="${lvImg(have)}" alt=""><b id="qbLv"></b></div><div class="md"><div class="ttrow"><span class="tt" id="qbTitle"></span><span class="hbst"><span>${SI("badge")}<b id="qbBadges"></b><em id="qbBadgesL">badges</em></span><span>${SI("card")}<b id="qbCards"></b><em id="qbCardsL">cards</em></span></span></div><div class="xl wave" id="qbWave" aria-hidden="true">${WAVE_H.map(h=>`<i style="--h:${h}"></i>`).join("")}<b id="qbXp" hidden></b></div></div><div class="st sd cur" data-cur="stardust" role="button" tabindex="0" aria-label="Stardust: what it is and how to earn it"><div class="cv">${SI("gem")}<span id="qbBal" data-cur-num></span></div><small>Stardust<br><i>real merch</i></small></div><div class="st msh cur" data-cur="shards" role="button" tabindex="0" aria-label="Moonshards: what they are and how to earn them"><div class="cv"><img class="si" src="img/icons/m-shard.webp" alt=""><span id="qbShards" data-cur-num></span></div><small>Moonshards<br><i>cosmetics</i></small></div><div class="pl" id="qbProg"></div><div class="qhact"><button class="qha scan" type="button" data-ha="scan">${SI("scan")}<span>Scan a card</span><b>+${PER_CARD}</b></button><button class="qha stamp" type="button" data-ha="stamp">${SI("stamp")}<span>Get stamped</span><b>+${STAMP_PTS}</b></button></div>`;
    bar.onkeydown=e=>{ const c=e.target.closest&&e.target.closest(".cur"); if(c&&(e.key==="Enter"||e.key===" ")){ e.preventDefault(); c.click(); } };
    bar.querySelectorAll("[data-ha]").forEach(x=>x.onclick=e=>{ e.stopPropagation(); if(typeof SFX!=="undefined") SFX.open(); if(x.dataset.ha==="scan") (typeof startScan==="function"?startScan():openScanner()); else openStampCode(); });
    bar.onclick=e=>{ if(e.target.closest("#qbProg")){ e.stopPropagation(); if(typeof SFX!=="undefined") SFX.open(); if((state.vouchers||[]).some(x=>!x.redeemed)&&typeof go==="function") go("quest/rewards"); else openVault(); return; } const c=e.target.closest(".cur"); if(c){ e.stopPropagation(); curInfo(c.dataset.cur); return; }
      if(e.target.closest(".lvc")){ e.stopPropagation(); openNameModal(); return; }
      if(e.target.closest(".hbst")){ e.stopPropagation(); if(e.target.closest(".hbst>span:first-child")){ openBookToQuests(); return; } }
      const v2=document.querySelector(".view.on"); if(v2&&v2.id==="v-quest") return;   /* already on the Book: the panel's empty space does nothing */
      if(typeof SFX!=="undefined") SFX.open(); if(typeof go==="function") go("quest"); }; }
  bar.hidden=false; paintTabs(bar);
  $("#qbLv").textContent=have; { const li=$("#qbLvImg"); if(li&&!li.src.endsWith(lvImg(have))) li.src=lvImg(have); } $("#qbTitle").textContent=titleFor(have); setWave(n.pct);
  { const pg=$("#qbProg"); pg.innerHTML=miniPath(); pg.classList.toggle("ready",(state.vouchers||[]).some(x=>!x.redeemed)); pg.setAttribute("role","button"); pg.setAttribute("aria-label","Level rewards: open the merch rewards"); } rewStrip();
  countUp($("#qbBal"),barShown.bal,bal); countUp($("#qbCards"),barShown.cards,have); const nb=bq.filter(q=>q.done).length; $("#qbBadges").textContent=nb; $("#qbBadgesL").textContent=nb===1?"badge":"badges"; $("#qbCardsL").textContent=have===1?"card":"cards";
  if(window.SHARDS){ const sh=$("#qbShards"); if(sh) sh.textContent=Number(SHARDS.balance()).toLocaleString(); const tt=SHARDS.title(); if(tt) $("#qbTitle").textContent=tt; }
  barShown={bal,cards:have}; }
function renderHome(){ refreshBar(); try{ renderArcadeTile(); }catch(_){} }

/* ---------- staff screen (band only, PIN) ---------- */
function renderStaff(){ const v=$("#v-staff"); if(!v) return;
  v.innerHTML=`<div class="qstaff"><h1 class="big" style="text-align:center">Merch table</h1><p class="muted" style="text-align:center">Redeem vouchers and stamp quests. Band only.</p>
    <div class="card"><label class="muted" style="font-size:13px">Staff PIN</label><input id="spin" aria-label="Staff PIN" type="password" inputmode="numeric" autocomplete="off" value="${esc(S.get("pin",""))}">
    <label class="muted" style="font-size:13px;display:block;margin-top:12px">Voucher code</label><input id="scode" aria-label="Voucher code" placeholder="NYTE-XXXX-XXXX" autocapitalize="characters" autocomplete="off">
    <button class="btn full" id="scheck" style="margin-top:14px">Check voucher</button><div id="sres"></div></div>
    <div class="card" style="margin-top:14px"><b>Stamp a quest</b><p class="muted" style="font-size:13px;margin:6px 0 0">The fan opens Quest Book, taps "Get stamped" and shows you a 5-letter code. Each quest is +${STAMP_PTS} ✦ and can only be stamped once per fan.</p>
    <input id="sfan" aria-label="Fan code" style="text-transform:uppercase;letter-spacing:.3em" placeholder="FAN CODE" maxlength="7" autocapitalize="characters" autocomplete="off"><button class="btn ghost full" id="sfind" style="margin-top:10px">Look up fan</button><div id="sqout"></div></div>
    <div class="card" style="margin-top:14px"><b>Testing</b><p class="muted" style="font-size:13px;margin:6px 0 10px">Empties the Quest Book on this device only, so you can scan and claim cards again. Fans' books aren't touched.</p>
    <button class="btn ghost full" id="sreset">Start a fresh test Quest Book</button></div></div>`;
  const out=$("#sres");
  const check=async(confirm)=>{ const pin=$("#spin").value.trim(), code=$("#scode").value.trim().toUpperCase(); if(!pin||!code) return;
    try{ const r=await rpc("quest_redeem",{p_pin:pin,p_code:code,p_confirm:!!confirm});
      if(r.status==="badpin"){ out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">Wrong PIN</div>`; return; }
      S.set("pin",pin);
      if(r.status==="notfound") out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">✕ No voucher with that code</div>`;
      else if(r.status==="used") out.innerHTML=`<div class="res" style="background:rgba(255,180,80,.15);color:#ffd28a">⚠ ${esc(r.name||"Reward")} already used on ${esc(new Date(r.redeemed_at).toLocaleString())}</div>`;
      else if(r.status==="valid"){ out.innerHTML=`<div class="res" style="background:rgba(80,255,170,.12);color:#9dffd0">✓ Valid: ${esc(r.name||"Free shirt")}<button class="btn full" id="sgive" style="margin-top:12px">Hand it over and mark as used</button></div>`; $("#sgive").onclick=()=>check(true); }
      else if(r.status==="redeemed"){ out.innerHTML=`<div class="res" style="background:rgba(80,255,170,.12);color:#9dffd0">✓ Marked as used: ${esc(r.name||"reward")}. Ring it up in Square as a reward.</div>`; snd.chest(); }
    }catch(e){ out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">${esc(e.message)}</div>`; } };
  $("#scheck").onclick=()=>check(false);
  let sq=null; const sqo=$("#sqout"), bad=t=>`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">${t}</div>`;
  const stamp=async(quest)=>{ const pin=$("#spin").value.trim(), code=$("#sfan").value.trim().toUpperCase(); if(!pin){ sqo.innerHTML=bad("Enter the staff PIN first"); return; } if(!code) return;
    try{ const r=await rpc("quest_stamp",{p_pin:pin,p_code:code,p_quest:quest||null,p_confirm:!!quest});
      if(r.status==="badpin"){ sqo.innerHTML=bad("Wrong PIN"); return; } S.set("pin",pin);
      if(r.status==="notfound"){ sqo.innerHTML=bad("✕ No fan with that code"); return; }
      if(r.status==="already"){ sqo.innerHTML=bad("Already stamped for that quest"); return; }
      const has=r.stamps||[]; sq=null;
      sqo.innerHTML=`${r.status==="stamped"?`<div class="res" style="background:rgba(80,255,170,.12);color:#9dffd0">✓ Stamped! +${STAMP_PTS} ✦ sent</div>`:`<div class="muted" style="margin-top:12px;font-size:13px">Fan found · ${r.cards||0} card${r.cards===1?"":"s"} · ${has.length}/5 stamps. Pick the quest they did:</div>`}
        <div class="sqbtns">${STAMPED.map(q=>`<button data-sq="${q.id}" class="${has.includes(q.id)?"has":""}" ${has.includes(q.id)?"disabled":""}><img src="${BADGE(q.id)}" alt="">${esc(q.t)}${has.includes(q.id)?" ✓":""}</button>`).join("")}</div>
        <button class="btn full" id="sqgo" style="margin-top:10px" disabled>Stamp it</button>`;
      if(r.status==="stamped"){ if(!bookSfx.play("appear")) snd.found(); }
      sqo.querySelectorAll("[data-sq]").forEach(b=>b.onclick=()=>{ sq=b.dataset.sq; sqo.querySelectorAll("[data-sq]").forEach(x=>x.classList.toggle("sel",x===b)); $("#sqgo").disabled=false; $("#sqgo").textContent="Stamp: "+STAMPED.find(q=>q.id===sq).t; });
      $("#sqgo").onclick=()=>sq&&stamp(sq);
    }catch(e){ sqo.innerHTML=bad(esc(e.message)); } };
  $("#sfind").onclick=()=>stamp(null);
  $("#sreset").onclick=()=>{ if($("#sreset").dataset.sure!=="1"){ $("#sreset").dataset.sure="1"; $("#sreset").textContent="Tap again to empty this device's book"; return; }
    S.set("key",newKey()); S.set("opened",false); S.set("page",0); saveState({claims:[],vouchers:[]}); sel=null; coverOpen=false; renderHome();
    $("#sreset").dataset.sure=""; $("#sreset").textContent="Done. Fresh Quest Book ready ✦"; snd.slot(); };
}

/* ---------- full-screen Collector's Book ----------
   The open book moves into a full-screen overlay (a placeholder keeps its spot), so page, sleeves and page turns stay the same.
   Both overlays carry .qinsp + a .qix close button, so the app's Back handling (index.html ovList/ovClose) adds one history
   entry for each: Back closes the card viewer first, then the full-screen book. */
let fsEl=null, fvEl=null, fsPh=null, fsNative=false, fsScroll=null, fsDragAt=0, fvIdx=0, fsBusy=false, fsClosing=false;
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const TABH=40;   /* room above the open book for the Cards / Quests index tabs */
const FSI={ x:'<path d="M6 6l12 12M18 6 6 18"/>', l:'<path d="M15 5l-7 7 7 7"/>', r:'<path d="M9 5l7 7-7 7"/>' };
const fsIco=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${FSI[k]}</svg>`;
function scrollParent(el){ let e=el&&el.parentElement; while(e&&e!==document.body){ const o=getComputedStyle(e).overflowY; if(o==="auto"||o==="scroll") return e; e=e.parentElement; } return document.scrollingElement; }
function inStandalone(){ return ["standalone","fullscreen","minimal-ui"].some(m=>matchMedia(`(display-mode: ${m})`).matches)||navigator.standalone===true; }
/* soft zoom foley: an airy swell (in) or a falling breath (out) — synth, so it follows the sound toggle */
function zoomSfx(out){ if(!snd.ok()) return; snd.noise(.55,.07,out?2200:420,out?380:2400);
  if(out){ tone(392,.32,"sine",.022); tone(262,.42,"sine",.022,.12); } else { tone(196,.5,"sine",.022,.04); tone(294,.5,"sine",.02,.14); tone(392,.45,"sine",.016,.26); } }
const fsHome=bk=>{ const r=bk.getBoundingClientRect(); return {w:r.width,h:r.height}; };
/* tap the closed cover: the book zooms from its spot to full screen, then the cover opens there */
function enterFs(opt={}){ if(fsEl||fsClosing) return; const bk=document.querySelector("#v-quest .qbook"); if(!bk) return; ringShown=false; bk.querySelectorAll(".qqprog").forEach(pr=>{ pr.classList.remove("lit"); setRing(pr,0,0); });
  if(!opt.keep&&page>=pagesCount()) showPage(0,true);
  const r0=bk.getBoundingClientRect(), sz=fsHome(bk);
  const sp=scrollParent(bk); fsScroll={el:sp,top:sp.scrollTop,ov:sp.style.overflow};
  fsPh=document.createElement("div"); fsPh.className="qfsph"; fsPh.style.cssText=`width:${sz.w}px;height:${sz.h}px;margin:10px auto 44px`; bk.replaceWith(fsPh);
  const o=document.createElement("div"); o.className="qinsp qfs"; o.setAttribute("role","dialog"); o.setAttribute("aria-modal","true"); o.setAttribute("aria-label","Collector's Book, full screen");
  o.innerHTML=`<div class="qfstop"><div class="qfsttl"><b>Your Quest Book</b><span>${owned()} card${owned()===1?"":"s"} collected · ${cards().length} show${cards().length===1?"":"s"} so far</span></div><button class="qix qfsx" aria-label="Close the book"><img src="img/icons/u-book.webp" alt="">Close book</button></div>
    <div class="qfsstage"></div>
    <div class="qfsbar"><button class="qfsarr" data-d="-1" aria-label="Previous page">${fsIco("l")}</button><div class="qfspg" aria-live="polite"><b id="qfspn"></b><div class="dots"></div><span>Swipe to turn · tap a card</span></div><button class="qfsarr" data-d="1" aria-label="Next page">${fsIco("r")}</button></div>`;
  o.querySelector(".qfsstage").appendChild(bk); document.body.appendChild(o); fsEl=o; fsClosing=false;
  document.documentElement.classList.add("qfs-lock"); sp.style.overflow="hidden";
  o.querySelector(".qfsx").onclick=()=>closeBookFs();
  o.querySelectorAll(".qfsbar .qfsarr").forEach(b=>b.onclick=()=>{ if(!isQuiet()) turnStep(+b.dataset.d); });
  fsBindDrag(o.querySelector(".qfsstage")); fsFit(); fsSync();
  const opened=()=>{ fsBusy=false; if(!fsEl) return; if(opt.open==="silent") openCover(true); else if(opt.open) openCover(); setTimeout(pageArrived,opt.open&&opt.open!=="silent"&&!reduced()?3700:400); };
  if(!reduced()&&!opt.instant&&r0.width>0){ fsBusy=true; const r1=bk.getBoundingClientRect();
    bk.style.transformOrigin="0 0"; zoomSfx(false); try{navigator.vibrate&&navigator.vibrate(10)}catch(_){}
    const an=bk.animate([{transform:`translate(${r0.left-r1.left}px,${r0.top-r1.top}px) scale(${r0.width/r1.width})`,filter:"drop-shadow(0 22px 30px rgba(0,0,0,.6))"},
      {transform:`translate(${(r0.left-r1.left)*.08}px,${(r0.top-r1.top)*.08}px) scale(1.012)`,offset:.82,filter:"drop-shadow(0 40px 50px rgba(0,0,0,.75))"},{transform:"none",filter:"drop-shadow(0 30px 44px rgba(0,0,0,.7))"}],
      {duration:620,easing:"cubic-bezier(.3,.7,.25,1)"});
    an.onfinish=()=>{ bk.style.transformOrigin=""; opened(); }; an.oncancel=an.onfinish;
  } else opened();
  requestAnimationFrame(()=>o.classList.add("on")); setTimeout(()=>{ const x=o.querySelector(".qfsx"); if(x) x.focus({preventScroll:true}); },60);
  // real full screen is only a bonus: phones in a browser tab (not the installed app, not iOS which has no element full screen)
  try{ const d=document.documentElement; if(d.requestFullscreen&&!document.fullscreenElement&&!inStandalone()&&matchMedia("(pointer:coarse)").matches)
    d.requestFullscreen({navigationUI:"hide"}).then(()=>{ fsNative=true; setTimeout(fsFit,250); }).catch(()=>{}); }catch(_){} }
/* a re-render while full screen (e.g. the state refresh) builds a new book in the tab: move that one in */
function fsAdopt(){ const nb=document.querySelector("#v-quest .qbook"), st=fsEl&&fsEl.querySelector(".qfsstage"); if(!nb||!st) return;
  const sz=fsHome(nb), ph=document.createElement("div"); ph.className="qfsph"; ph.style.cssText=`width:${sz.w}px;height:${sz.h}px;margin:10px auto 44px`; nb.replaceWith(ph); fsPh=ph;
  st.querySelectorAll(".qbook").forEach(x=>x.remove()); st.appendChild(nb); fsFit(); fsSync(); setTimeout(pageArrived,300); }
/* Close book (button, Back, Esc, swipe down): the cover swings shut, then the book shrinks back to its spot on the tab */
function closeBookFs(){ if(!fsEl||fsClosing) return; fsClosing=true; const o=fsEl; o.classList.add("off","closing"); if(fvEl) closeViewer(); if(qvEl) closeQuestCard(); clearInterval(flipT);
  const c=o.querySelector(".qcover");
  const shut=()=>{ let wait=0; if(c&&c.classList.contains("open")){ closeCover(); wait=reduced()?0:1950; } coverOpen=false; setTimeout(()=>exitFs(),wait); };
  const ready=()=>{ if(c&&c.classList.contains("flipping")||fsBusy) setTimeout(ready,120); else shut(); };   // let an opening finish first
  ready(); }
function exitFs(after, quick){ if(!fsEl) return; const o=fsEl; fsEl=null; fsClosing=true; const v=fvEl?closeViewer(true):null;
  if(qvEl){ qvEl.remove(); qvEl=null; } clearInterval(flipT);
  o.classList.add("off","closing"); o.classList.remove("on");
  if(fsNative){ fsNative=false; try{ if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); }catch(_){} }
  const bk=o.querySelector(".qbook");
  const fin=()=>{ if(bk){ const c=bk.querySelector(".qcover"); if(c) c.classList.remove("open","flipopen","flipping","unlatch","charge"); bk.classList.remove("charge","slam","spill","prep");
      if(fsPh&&fsPh.isConnected) fsPh.replaceWith(bk); else bk.remove(); } else if(fsPh) fsPh.remove(); fsPh=null; coverOpen=false;
    if(v) v.remove(); o.remove();      // same task: the Back handler sees both overlays go at once
    document.documentElement.classList.remove("qfs-lock");
    if(fsScroll){ fsScroll.el.style.overflow=fsScroll.ov; if(onQuest()) fsScroll.el.scrollTop=0; fsScroll=null; }   // back to the whole closed book (it fits the screen)
    fsClosing=false; quiet(450); try{ bookFit(); }catch(_){} if(after) after(); };
  const r0=bk&&bk.getBoundingClientRect(), r1=fsPh&&fsPh.isConnected&&fsPh.getBoundingClientRect();
  if(bk&&r1&&r1.width&&!quick&&!reduced()){ zoomSfx(true); bk.style.transformOrigin="0 0";
    const an=bk.animate([{transform:"none"},{transform:`translate(${r1.left-r0.left}px,${r1.top-r0.top}px) scale(${r1.width/r0.width})`}],{duration:560,easing:"cubic-bezier(.5,0,.2,1)",fill:"forwards"});
    an.onfinish=()=>{ fin(); an.cancel(); bk.style.transformOrigin=""; };
  } else setTimeout(fin, quick||reduced()?0:220); }
function fsFit(){ if(fsEl){ const st=fsEl.querySelector(".qfsstage"), r=st.getBoundingClientRect(); const w=Math.floor(Math.min(r.width-14, (r.height-6-TABH-(st.querySelector(".qdrawtab")?28:0))*5/7.95, 760)); if(w>120) fsEl.style.setProperty("--fsbw",w+"px"); }
  if(fvEl){ const wr=fvEl.querySelector(".qfvwrap"), r=wr.getBoundingClientRect(); const w=Math.floor(Math.min(r.width-8, (r.height-30)*5/7, 520)); if(w>100) fvEl.style.setProperty("--fvw",w+"px"); } }
addEventListener("resize",()=>{ if(fsEl) fsFit(); });
function fsSync(){ if(!fsEl) return; const inQ=inQuests(), [a,b]=secRange(), n=b-a+1, k=page-a; const pn=fsEl.querySelector("#qfspn"); if(pn) pn.innerHTML=`<small>${inQ?"Quests":"Cards"}</small>Page ${k+1} of ${n}`;
  const hn=fsEl.querySelector(".qfspg span"); if(hn) hn.textContent=inQ?"Tap a quest for details":"Swipe to turn · tap a card";
  fsEl.querySelectorAll(".qit").forEach(t=>{ const on=(t.dataset.to==="quests")===inQ; t.classList.toggle("on",on); t.setAttribute("aria-current",on?"page":"false"); });
  const dots=fsEl.querySelector(".qfspg .dots"); if(dots) dots.innerHTML=[...Array(n)].map((_,i)=>`<i class="${i===k?"on":""}"></i>`).join("");
  fsEl.querySelectorAll(".qfsbar .qfsarr").forEach(btn=>{ const d=+btn.dataset.d, edge=d<0?k===0:k===n-1, jump=edge&&(d>0?!inQ:inQ);
    btn.disabled=edge&&!jump; btn.classList.toggle("jump",jump); const lb=jump?(d>0?"Quests":"Cards"):"";
    let s=btn.querySelector(".jl"); if(lb){ if(!s){ s=document.createElement("span"); s.className="jl"; d>0?btn.prepend(s):btn.append(s); } s.textContent=lb; } else if(s) s.remove();
    btn.setAttribute("aria-label",jump?`Go to ${lb}`:d<0?"Previous page":"Next page"); }); }
/* drag the page itself: it lifts and turns under your finger, then finishes (or falls back) with the book's own page-turn */
function fsBindDrag(st){ let id=null, x0=0, y0=0, dir=0, drag=false, a=null, b=null;
  const pages=()=>[...st.querySelectorAll(".qbookin>.qpage")]; st.addEventListener("dragstart",e=>e.preventDefault());
  let down=false; const bkEl=()=>st.querySelector(".qbook");
  st.addEventListener("pointerdown",e=>{ if(e.button>0||fvEl||fsBusy||fsClosing) return; id=e.pointerId; x0=e.clientX; y0=e.clientY; drag=false; dir=0; down=false; });
  st.addEventListener("pointermove",e=>{ if(e.pointerId!==id) return; const dx=e.clientX-x0, dy=e.clientY-y0;
    // swipe down on the book = close it
    if(!drag&&(down||(dy>24&&dy>Math.abs(dx)*2))){ if(!down){ down=true; try{ st.setPointerCapture(id); }catch(_){} }
      const b0=bkEl(); if(b0&&!reduced()) b0.style.translate=`0 ${Math.max(0,dy)*.35}px`; return; }
    if(!drag){ if(Math.abs(dx)<18||Math.abs(dx)<Math.abs(dy)*1.6) return; dir=dx<0?1:-1; const p=pages();
      { const [ra,rb]=secRange(); if(page+dir<ra||page+dir>rb){ id=null; snd.bonk(); return; } }
      drag=true; try{ st.setPointerCapture(id); }catch(_){} a=dir>0?p[page]:p[page-1]; b=dir>0?p[page+1]:p[page];
      if(!a||!b){ drag=false; id=null; return; } if(!reduced()){ a.style.transition=b.style.transition="none"; } snd.crinkle(); }
    if(reduced()) return; const w=(st.querySelector(".qbook")||st).getBoundingClientRect().width||360, t=Math.max(0,Math.min(1,(dir>0?-dx:dx)/(w*.75)));
    if(dir>0){ a.style.transform=`rotateY(${-170*t}deg)`; a.style.opacity=String(1-t*.5); b.style.opacity=String(Math.min(1,t*1.4)); }
    else { a.style.transform=`rotateY(${-170*(1-t)}deg)`; a.style.opacity=String(Math.min(1,.15+t)); b.style.opacity=String(1-t*.7); } });
  const end=e=>{ if(e.pointerId!==id) return; id=null;
    if(down){ down=false; fsDragAt=Date.now(); const b0=bkEl(); if(b0) b0.style.translate=""; if(e.type!=="pointercancel"&&e.clientY-y0>150&&Math.abs(e.clientX-x0)<(e.clientY-y0)*.6) closeBookFs(); return; }
    if(!drag) return; drag=false; fsDragAt=Date.now();
    const dx=e.clientX-x0, w=(st.querySelector(".qbook")||st).getBoundingClientRect().width||360, t=(dir>0?-dx:dx)/(w*.75);
    [a,b].forEach(p=>{ if(p){ p.style.transition=""; p.style.transform=""; p.style.opacity=""; } });
    if(t>.3&&e.type!=="pointercancel") showPage(page+dir); a=b=null; };
  st.addEventListener("pointerup",end); st.addEventListener("pointercancel",end); }

/* card viewer: the card big (tap to flip, tilt for holo), its stats in a sheet (side panel on desktop), arrows/swipe for the next card */
let fvFlip=false, fvRx=0, fvRy=0, fvOri=null;
function fvSet(){ const c=fvEl&&fvEl.querySelector(".qicard"); if(!c) return; c.style.transform=`rotateX(${fvRx}deg) rotateY(${fvRy+(fvFlip?180:0)}deg)`; c.style.setProperty("--px",(50+fvRy*2.2)+"%"); c.style.setProperty("--py",(50-fvRx*2.2)+"%"); }
function fvFlipIt(){ const c=fvEl&&fvEl.querySelector(".qicard"); if(!c) return; fvFlip=!fvFlip; c.classList.add("flipping"); snd.flip(); fvSet(); clearTimeout(c._ft); c._ft=setTimeout(()=>c.classList.remove("flipping"),660);
  c.setAttribute("aria-pressed",fvFlip); }
function fvRender(dir){ if(!fvEl) return; const list=cards(), c=list[fvIdx]; if(!c) return; const got=claimOf(c.id);
  const sl=(window.SHARDS&&SHARDS.equipped("sleeve")||"slv-clear").replace("slv-",""); fvEl.dataset.sleeve=got?sl:"clear";
  const P=tcgParts(c,'data-fvscan="1"'); fvFlip=false; fvRx=fvRy=0;
  fvEl.querySelector(".qfvno").innerHTML=`No. ${P.n}<b>${fvIdx+1} / ${list.length}</b>`;
  const card=fvEl.querySelector(".qicard"); card.className="qicard"+(got?"":" locked"); card.setAttribute("aria-label",`${c.title}: tap to flip the card`);
  card.innerHTML=`<div class="fr"><img class="art" src="${esc(c.art)}" alt="${esc(c.title)} card">${got?`<i class="holo"></i><i class="glare"></i><i class="slv"></i>`:`<img class="lk" src="img/icons/lock.webp" alt=""><span class="rib">NOT COLLECTED</span>`}</div><div class="bk"><img src="${BACK}" alt="Card back"></div>`;
  if(dir&&!reduced()){ void card.offsetWidth; card.classList.add(dir>0?"in-r":"in-l"); setTimeout(()=>card.classList.remove("in-r","in-l"),420); }
  fvEl.querySelector(".qfvhint").textContent=got?"TAP TO FLIP · TILT TO SHINE":"NOT COLLECTED YET · TAP TO FLIP";
  const inf=fvEl.querySelector(".qfvinfo"); inf.innerHTML=`<div class="qtcg stkp sp-auto sp-g3 ${got?"owned":"locked"}"><div class="side">${P.side}</div>${P.rest}</div>`;
  const sb=inf.querySelector("[data-fvscan]"); if(sb) sb.onclick=e=>{ e.stopPropagation(); exitFs(()=>setTimeout(startScan,380),true); };
  const sh=fvEl.querySelector(".qfvsheet"); if(sh) sh.scrollTop=0;
  fvEl.querySelectorAll(".qfvstage .qfsarr").forEach(b=>b.disabled=+b.dataset.d<0?fvIdx===0:fvIdx>=list.length-1);
  fvSet(); }
function fvStep(d){ const n=cards().length, i=fvIdx+d; if(i<0||i>=n){ snd.bonk(); return; } fvIdx=i; snd.crinkle(); fvRender(d);
  // keep the book behind in step: turn to the page that holds this card
  const p=Math.floor(i/PER_PAGE); if(p!==page) showPage(p,true); if(fsEl) fsSync(); select(cards()[i].id); }
function openViewer(i){ const list=cards(); if(!list[i]||!fsEl) return; if(fvEl) closeViewer(true).remove(); fvIdx=i;
  const o=document.createElement("div"); o.className="qinsp qfv"; o.setAttribute("role","dialog"); o.setAttribute("aria-modal","true"); o.setAttribute("aria-label","Card viewer");
  o.innerHTML=`<div class="qfstop qfvtop"><span class="qfvno"></span><button class="qix qfsx" aria-label="Close the card">${fsIco("x")}Close</button></div>
    <div class="qfvstage"><button class="qfsarr" data-d="-1" aria-label="Previous card">${fsIco("l")}</button><div class="qfvwrap"><div class="qicard" role="button" tabindex="0"></div><span class="qfvhint"></span></div><button class="qfsarr" data-d="1" aria-label="Next card">${fsIco("r")}</button></div>
    <div class="qfvsheet"><i class="grab"></i><div class="qfvinfo"></div></div>`;
  document.body.appendChild(o); fvEl=o; fvRender(0); fsFit(); select(list[i].id);
  o.querySelector(".qfsx").onclick=()=>closeViewer();
  o.querySelectorAll(".qfvstage .qfsarr").forEach(b=>b.onclick=e=>{ e.stopPropagation(); fvStep(+b.dataset.d); });
  const card=()=>o.querySelector(".qicard"), wrap=o.querySelector(".qfvwrap"), stage=o.querySelector(".qfvstage");
  o.querySelector(".qicard").onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); fvFlipIt(); } };
  // gestures: tap the card = flip, swipe sideways = next/prev card, swipe down = close; mouse hover tilts the card
  let id=null, x0=0, y0=0, t0=0, onCard=false; stage.addEventListener("dragstart",e=>e.preventDefault());
  stage.addEventListener("pointerdown",e=>{ if(e.button>0||e.target.closest(".qfsarr")) return; id=e.pointerId; x0=e.clientX; y0=e.clientY; t0=Date.now(); onCard=!!e.target.closest(".qicard"); });
  stage.addEventListener("pointermove",e=>{ if(e.pointerType!=="touch"){ const r=card().getBoundingClientRect(); fvRy=Math.max(-22,Math.min(22,((e.clientX-r.left)/r.width-.5)*30)); fvRx=Math.max(-22,Math.min(22,-((e.clientY-r.top)/r.height-.5)*30)); fvSet(); snd.shimmer(); }
    if(e.pointerId!==id||reduced()) return; const dx=e.clientX-x0, dy=e.clientY-y0;
    if(dy>10&&dy>Math.abs(dx)){ wrap.style.transition="none"; wrap.style.transform=`translateY(${dy*.7}px) scale(${1-Math.min(.15,dy/2000)})`; o.style.opacity=String(Math.max(.45,1-dy/600)); } });
  const up=e=>{ if(e.pointerId!==id) return; id=null; const dx=e.clientX-x0, dy=e.clientY-y0, quick=Date.now()-t0<600;
    wrap.style.transition=""; wrap.style.transform=""; o.style.opacity="";
    if(e.type==="pointercancel") return;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)) fvStep(dx<0?1:-1);
    else if(dy>90&&dy>Math.abs(dx)) closeViewer();
    else if(onCard&&Math.abs(dx)<10&&Math.abs(dy)<10&&quick) fvFlipIt(); };
  stage.addEventListener("pointerup",up); stage.addEventListener("pointercancel",up);
  stage.addEventListener("pointerleave",e=>{ if(e.pointerType!=="touch"){ fvRx=fvRy=0; fvSet(); } });
  fvOri=e=>{ if(e.gamma==null||!fvEl) return; fvRy=Math.max(-22,Math.min(22,e.gamma)); fvRx=Math.max(-22,Math.min(22,(e.beta||45)-45)); fvSet(); };
  try{ if(typeof DeviceOrientationEvent!=="undefined"&&DeviceOrientationEvent.requestPermission){ DeviceOrientationEvent.requestPermission().then(p=>{ if(p==="granted") addEventListener("deviceorientation",fvOri); }).catch(()=>{}); } else addEventListener("deviceorientation",fvOri); }catch(_){}
  snd.whoosh(); setTimeout(()=>snd.shimmer(),280); requestAnimationFrame(()=>o.classList.add("on")); setTimeout(()=>{ const x=o.querySelector(".qicard"); if(x) x.focus({preventScroll:true}); },60); }
/* returns the closing element; keep=true leaves removing it to the caller (exitFs removes both overlays in one go) */
function closeViewer(keep){ if(!fvEl) return null; const o=fvEl; fvEl=null; if(fvOri){ removeEventListener("deviceorientation",fvOri); fvOri=null; }
  o.classList.add("off"); o.classList.remove("on"); if(!keep){ snd.whoosh(); setTimeout(()=>o.remove(),reduced()?0:260); } return o; }
addEventListener("keydown",e=>{ if(!fsEl||e.defaultPrevented) return; const k=e.key;
  if(qvEl){ if(k==="Escape"){ e.preventDefault(); closeQuestCard(); } else if(k==="ArrowRight"||k==="ArrowLeft"){ e.preventDefault(); qvStep(k==="ArrowRight"?1:-1); } return; }
  if(k==="Escape"){ e.preventDefault(); if(fvEl) closeViewer(); else closeBookFs(); }
  else if(k==="ArrowRight"||k==="ArrowLeft"){ e.preventDefault(); const d=k==="ArrowRight"?1:-1; if(fvEl) fvStep(d); else turnStep(d); } });

/* ---------- boot ---------- */
/* every visit to the Quests tab starts with the book closed: leaving the tab shuts it (no animation) */
(function(){ const v=document.getElementById("v-quest"); if(!v||!window.MutationObserver) return; let was=v.classList.contains("on");
  new MutationObserver(()=>{ const on=v.classList.contains("on"); if(was&&!on){ coverOpen=false; try{ S.set("opened",false); }catch(_){}
      const c=document.getElementById("qcover"); if(c){ c.classList.remove("open","flipopen","flipping","unlatch","charge"); }
      const b=c&&c.closest(".qbook"); if(b) b.classList.remove("charge","slam","spill","prep"); }
    was=on; }).observe(v,{attributes:true,attributeFilter:["class"]}); })();
function godReset(){ const real=S.get("state",{claims:[],vouchers:[]}); window.__nqGodHide=(real.claims||[]).map(c=>c.card); S.set("godHide",window.__nqGodHide); state=godView(real); S.set("opened",false); S.set("page",0); sel=null; coverOpen=false;
  try{ if(isOn()) render(); }catch(_){} try{ refreshBar(); }catch(_){} return window.__nqGodHide.length; }
function godClear(){ window.__nqGodHide=[]; S.set("godHide",[]); state=godView(S.get("state",{claims:[],vouchers:[]})); try{ if(isOn()) render(); }catch(_){} try{ refreshBar(); }catch(_){} }
window.QUEST={ _ring:(n,t)=>{ document.querySelectorAll('.qqprog').forEach(pr=>{ pr.dataset.total=t||pr.dataset.total; setRing(pr,n/(+pr.dataset.total),n); }); }, keyModal:()=>openKeyModal(), nameModal:o=>openNameModal(o), name:myName, journey:journeyStart, godReset, godClear, render, renderHome, renderStaff, renderStore, openVault, claim, openScanner, closeScanner, refreshBar, seg:()=>qSeg, setSeg, state:()=>state, key:fanKey };
renderHome(); renderStore(); if(isOn()){ const hm=/^#quest\/(\w+)/.exec(location.hash); render(hm?hm[1]:"cards"); } else ensureDock(); { const sv=$("#v-staff"); if(sv&&sv.classList.contains("on")) renderStaff(); }
noBookWithCards(); { const h=location.hash.slice(1); if(waiting().length&&(!h||h==="home")) go("quest/cards",true); }
refresh().then(renderHome); cloudBoot();
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) refresh().then(renderHome); });
})();

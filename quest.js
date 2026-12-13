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
  const r = await fetch(API+fn,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(body)});
  let j=null; try{ j=await r.json(); }catch(e){}
  if(!r.ok) throw new Error((j&&j.message)||"Couldn't reach the quest server. Check your connection.");
  return j;
}
let state = S.get("state",{claims:[],vouchers:[]});
function saveState(st){ if(st&&st.claims){ state={claims:st.claims||[],vouchers:st.vouchers||[]}; S.set("state",state); } }
async function refresh(){ try{ saveState(await rpc("quest_state",{p_fan:fanKey()})); if(isOn()) render(); }catch(e){} }

/* ---------- helpers ---------- */
const cards = () => (Q.cards||[]);
const cardById = id => cards().find(c=>c.id===id);
const claimOf = id => (state.claims||[]).find(c=>c.card===id);
const owned = () => (state.claims||[]).length;
const showOf = c => (BANDX.shows||[]).find(s=>s.date===c.show);
function fmtDay(d){ try{ return new Date(d+(d.length===10?"T12:00:00":"")).toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}); }catch(e){ return d; } }
function isShowNight(c){ const t=Date.now(); return c.opens && c.closes && t>=Date.parse(c.opens) && t<=Date.parse(c.closes); }
function wordOpen(c){ return c.wordUntil ? Date.now()<=Date.parse(c.wordUntil) : !!c.word; }
const isOn = () => { const v=$("#v-quest"); return v && v.classList.contains("on"); };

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
};

/* ---------- styles ---------- */
const css = `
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
.qreward{grid-column:1/-1;margin-top:0;display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:rgba(255,226,138,.06);border:1px solid rgba(255,226,138,.25);cursor:pointer}
.qreward .chest{font-size:34px;filter:drop-shadow(0 0 8px rgba(255,200,90,.6))}
.qreward.locked{opacity:.65;cursor:default}
.qreward.ready{animation:qpulse 1.6s ease-in-out infinite}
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
.qscan{flex:1;padding:16px;border-radius:16px;font-weight:800;font-size:17px;color:#fff;background:var(--galaxy);background-size:200% 100%;animation:drift 6s linear infinite;box-shadow:0 0 26px -6px #b98cff,inset 0 0 0 1px rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center;gap:10px}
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
.qdetail .lore{grid-column:1/-1;font-style:italic;color:#d9d6ff;font-size:14px;line-height:1.5;border-left:2px solid rgba(255,226,138,.5);padding-left:10px}
.qdetail .stats{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}
.qdetail .stats span{font-size:12px;padding:5px 9px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.qkey{margin-top:16px;padding:12px 14px;border-radius:16px;border:1px dashed rgba(185,140,255,.35);background:rgba(4,5,26,.5);font-size:13px;color:var(--dim)}
.qkey code{display:block;margin:6px 0 8px;font-family:'JetBrains Mono',monospace;font-size:14px;color:#fff;letter-spacing:.06em;word-break:break-all}
.qkey button{font-size:13px;color:var(--cyan);text-decoration:underline;margin-right:14px}
#qfx{position:fixed;inset:0;pointer-events:none;z-index:120}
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
.qdetail .art{cursor:pointer;perspective:600px;background:none;box-shadow:none;overflow:visible}
.qdetail .art .fl{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.3,1.3,.4,1)}
.qdetail .art.flipped .fl{transform:rotateY(180deg)}
.qdetail .art .fl>div{position:absolute;inset:0;border-radius:8px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 0 0 1px rgba(255,226,138,.5),0 0 16px -4px rgba(255,190,255,.6)}
.qdetail .art .fl>div+div{transform:rotateY(180deg)}
.qdetail .art .hint{position:absolute;left:0;right:0;bottom:-18px;text-align:center;font-size:9px;letter-spacing:.18em;color:var(--dim)}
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
.qmodal .err{color:#ff9fb8;min-height:18px;font-size:13px;margin-top:8px}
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
`;
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);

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
  const srcs=[].concat(c.ref||c.art), out=[];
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
function buildScanner(){ if($("#qscanner")) return;
  const d=document.createElement("div"); d.id="qscanner";
  d.innerHTML=`<video playsinline muted autoplay></video><div class="frame"><i></i></div><div class="flash"></div>
    <div class="msg">Hold your card inside the frame<small>Flat, well lit, no glare. Fill the frame.</small></div><div class="meter"><b></b></div>
    <button class="x" aria-label="Close scanner">✕</button>`;
  document.body.appendChild(d); d.querySelector(".x").onclick=closeScanner; }
async function openScanner(){
  buildScanner(); const sc=$("#qscanner"), v=sc.querySelector("video"); sc.classList.add("on"); streak=0; lastId=null;
  sc.querySelector(".frame").classList.remove("hit"); sc.querySelector(".meter b").style.width="0";
  sc.querySelector(".msg").innerHTML=`Hold your card inside the frame<small>Flat, well lit, no glare. Fill the frame.</small>`;
  const list=cards().filter(c=>c.art); try{ await Promise.all(list.map(loadRef)); }catch(e){}
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
    v.srcObject=stream; await v.play();
  }catch(e){ closeScanner(); modalWord(null,"Camera isn't available, so use the show's secret word instead. (To use the camera, allow camera access for this app in your phone's settings.)"); return; }
  scanFrame.t0=0; scanFrame.help=false; scanTimer=setInterval(()=>scanFrame(v,sc,list),200);
}
function closeScanner(){ clearInterval(scanTimer); scanTimer=null; if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } const sc=$("#qscanner"); if(sc) sc.classList.remove("on"); }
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
    sc.querySelector(".msg").innerHTML=`Having trouble?<small>Tilt the card away from lights to kill the glare, or <button id="qhelpw" style="color:#ffe28a;text-decoration:underline;font:inherit">use the secret word</button></small>`;
    const hb=sc.querySelector("#qhelpw"); if(hb) hb.onclick=()=>{ closeScanner(); modalWord(null); }; }
  lastId = good?m.id:lastId;
  sc.querySelector(".meter b").style.width = Math.min(100, Math.max(0,(m.score-.3)/(THRESH-.3))*60 + streak*14)+"%";
  if(good) snd.tick();
  if(streak>=2.5){ const card=cardById(m.id); recognized(card,v,sc); }
}
function recognized(card,v,sc){
  clearInterval(scanTimer); scanTimer=null; sc.querySelector(".frame").classList.add("hit");
  const fl=sc.querySelector(".flash"); fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go");
  if(navigator.vibrate) navigator.vibrate([30,40,60]); snd.found();
  const r=sc.querySelector(".frame").getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,90,1.3);
  sc.querySelector(".msg").innerHTML=`✦ ${esc(card.title)} card found! ✦<small>Checking you were at the show…</small>`;
  setTimeout(()=>{ closeScanner(); claim(card,{fromScan:true,rect:r}); },1100);
}

/* ---------- claiming ---------- */
function getLocation(){ return new Promise(res=>{ if(!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude}),()=>res(null),{enableHighAccuracy:true,timeout:9000,maximumAge:60000}); }); }
async function claim(card, opt={}){
  if(claimOf(card.id)){ go("quest"); select(card.id,true); toast("You already have this card in your Quest Book ✦"); return; }
  let loc=null; if(isShowNight(card)) loc=await getLocation();
  try{
    const r=await rpc("quest_claim",{p_fan:fanKey(),p_card:card.id,p_word:opt.word||null,p_lat:loc?loc.lat:null,p_lng:loc?loc.lng:null});
    if(r.status==="new"||r.status==="already"){ saveState(r); celebrate(card,opt.rect,r); return true; }
    if(r.status==="badword"){ snd.bonk(); return "That's not the secret word for this card."; }
    snd.bonk(); modalWord(card, isShowNight(card)
      ? "We couldn't confirm you're at the venue. Turn on location for this app, or ask the merch table for tonight's secret word."
      : (r.wordOpen ? "This card was given out at the show. Enter the show's secret word to add it." : "Claiming for this card is closed."));
    return false;
  }catch(e){ snd.bonk(); toast(e.message); return false; }
}
function celebrate(card, fromRect, r){
  go("quest"); openCover(true);
  const idx=slotIndexFor(card.id); showPage(Math.floor(idx/PER_PAGE), true);
  setTimeout(()=>{ render(); const el=document.querySelector(`.qslot[data-id="${card.id}"]`); if(!el) return;
    const to=el.getBoundingClientRect();
    if(fromRect){ const ghost=document.createElement("img"); ghost.src=card.art; Object.assign(ghost.style,{position:"fixed",zIndex:125,left:fromRect.left+"px",top:fromRect.top+"px",width:fromRect.width+"px",height:fromRect.height+"px",objectFit:"cover",borderRadius:"12px",boxShadow:"0 0 40px #ffe28a",transition:"all .9s cubic-bezier(.5,0,.2,1)",pointerEvents:"none"});
      document.body.appendChild(ghost); requestAnimationFrame(()=>requestAnimationFrame(()=>{ Object.assign(ghost.style,{left:to.left+"px",top:to.top+"px",width:to.width+"px",height:to.height+"px",transform:"rotate(-6deg)"}); }));
      setTimeout(()=>{ ghost.remove(); land(); },920); } else land();
    function land(){ el.classList.add("land"); snd.slot(); setTimeout(()=>snd.sparkle(),120); sparkle(to.left+to.width/2,to.top+to.height/2,70,1); select(card.id,true);
      const v=(r.vouchers||[]).find(x=>!x.redeemed&&x.milestone===r.count); if(v) setTimeout(()=>openChest(v),1600); }
  }, 750);
}

/* ---------- modals ---------- */
function modal(html){ const m=document.createElement("div"); m.className="qmodal"; m.innerHTML=`<div class="box">${html}</div>`; document.body.appendChild(m);
  m.addEventListener("click",e=>{ if(e.target===m) m.remove(); }); return m; }
function modalWord(card, msg){
  const open = card ? [card] : cards().filter(wordOpen);
  const m=modal(`<h3>Secret word</h3><p>${esc(msg||"Got a secret word from a show? Enter it to add that show's card.")}</p>
    <input id="qw" placeholder="secret word" autocomplete="off" autocapitalize="characters"><div class="err" id="qwe"></div>
    <div class="row2"><button class="no">Cancel</button><button class="go">Unlock</button></div>`);
  const inp=m.querySelector("#qw"); setTimeout(()=>inp.focus(),60);
  m.querySelector(".no").onclick=()=>m.remove();
  const go2=async()=>{ const w=inp.value.trim(); if(!w) return; m.querySelector(".go").disabled=true;
    for(const c of open){ if(claimOf(c.id)) continue; const r=await claim(c,{word:w}); if(r===true){ m.remove(); return; } }
    m.querySelector(".go").disabled=false; m.querySelector("#qwe").textContent="That word didn't unlock a card. Check the spelling."; snd.bonk(); };
  m.querySelector(".go").onclick=go2; inp.onkeydown=e=>{ if(e.key==="Enter") go2(); };
}
function openChest(v){
  snd.chest(); const m=modal(`<div style="font-size:64px;line-height:1;filter:drop-shadow(0 0 18px rgba(255,200,90,.8))">🎁</div>
    <h3>Quest reward!</h3><p>You collected ${v.milestone} cards. Show this at the NYTEGAZE merch table for a <b style="color:#fff">free shirt</b>.</p>
    <div class="voucher"><small style="letter-spacing:.2em;color:#ffe28a">VOUCHER</small><code>${esc(v.code)}</code></div>
    <p style="font-size:12px">One use. The band marks it as used when you pick up your shirt.</p>
    <div class="row2"><button class="go">Close</button></div>`);
  m.querySelector(".go").onclick=()=>m.remove(); const b=m.querySelector(".box").getBoundingClientRect(); sparkle(b.left+b.width/2,b.top+60,120,1.4);
}

/* ---------- book ---------- */
let page=S.get("page",0), sel=null, coverOpen=false;
function slotIndexFor(id){ const i=cards().findIndex(c=>c.id===id); return i<0?0:i; }
function pagesCount(){ return Math.max(1, Math.ceil(Math.max(GOAL, cards().length)/PER_PAGE)); }
function openCover(silent){ const c=$("#qcover"); if(c&&!c.classList.contains("open")){ c.classList.add("open"); if(!silent) snd.open(); } coverOpen=true; S.set("opened",true); }
function showPage(p, silent){ const n=pagesCount(); p=Math.max(0,Math.min(n-1,p)); if(p===page&&!silent){ return; } page=p; S.set("page",page);
  document.querySelectorAll(".qpage").forEach((el,i)=>{ el.classList.toggle("gone",i<page); el.classList.toggle("next",i>page); });
  const nav=$("#qpnum"); if(nav) nav.textContent=`PAGE ${page+1} / ${n}`; const pv=$("#qprev"), nx=$("#qnext"); if(pv) pv.disabled=page===0; if(nx) nx.disabled=page===n-1;
  if(!silent) snd.page(); }
function select(id, scroll){ sel=id; document.querySelectorAll(".qslot").forEach(s=>s.classList.toggle("sel",s.dataset.id===id)); renderDetail(); if(scroll){ const d=$("#qdetail"); if(d) setTimeout(()=>d.scrollIntoView({behavior:"smooth",block:"nearest"}),300); } }
const BACK = Q.back || "img/cards/back.jpg";
function slotHTML(i){ const c=cards()[i];
  if(!c) return `<div class="qslot future" data-id=""><div class="down"><img src="${BACK}" alt="" loading="lazy"></div><div class="downlbl"><b>?</b>Future show</div></div>`;
  const got=claimOf(c.id);
  return got ? `<div class="qslot" data-id="${esc(c.id)}"><div class="flip"><div class="got"><img src="${esc(c.art)}" alt="${esc(c.title)} card" loading="lazy"></div><div class="bk"><img src="${BACK}" alt=""></div></div><span class="tag">#${String(i+1).padStart(2,"0")}</span></div>`
    : `<div class="qslot" data-id="${esc(c.id)}"><div class="down"><img src="${BACK}" alt="Face-down card" loading="lazy"></div><span class="downlock">🔒</span><div class="downlbl"><b>?</b>${esc(c.title)}<br>${esc(fmtDay(c.show))}</div></div>`; }
function render(){
  const v=$("#v-quest"); if(!v) return; const n=pagesCount(), have=owned(), toNext=GOAL-(have%GOAL||(have?GOAL:0)), lvl=Math.floor(have/GOAL)+1;
  const pct = have%GOAL===0 && have>0 ? 100 : (have%GOAL)/GOAL*100;
  const pagesHTML=[...Array(n)].map((_,p)=>{ const start=p*PER_PAGE; const last=p===n-1;
    const vs=(state.vouchers||[]); const unredeemed=vs.find(x=>!x.redeemed);
    return `<div class="qpage ${p<page?"gone":p>page?"next":""}"><h3>${p===0?"The Nyte Quest":"Chapter "+["I","II","III","IV","V","VI","VII","VIII"][Math.min(7,Math.floor(start/GOAL))]}</h3>
      <div class="ch">${p===0?"Cards collected at NYTEGAZE shows":`Cards ${start+1}–${start+PER_PAGE}`}</div>
      <div class="qslots">${[...Array(PER_PAGE)].map((_,k)=>slotHTML(start+k)).join("")}
      ${last?`<div class="qreward ${unredeemed?"ready":"locked"}" id="qchest"><span class="chest">${unredeemed?"🎁":"🔒"}</span><div style="text-align:left;font-size:13px;line-height:1.35"><b style="color:#ffe28a;font-size:14px">Reward: free shirt</b><br>${unredeemed?"Tap to open your reward!":`Collect ${GOAL} cards to unlock`}</div></div>`:""}</div></div>`; }).join("");
  const showCover = !S.get("opened",false) && !coverOpen;
  v.innerHTML=`
    <div class="qhead"><div class="qt">Quest Book</div><div class="qs">Collect the cards · earn the loot</div></div>
    <div class="qbar"><span class="lv">Lv ${lvl}</span><div class="track"><div class="fill" style="width:${pct}%"></div></div><span class="num">${have%GOAL===0&&have?GOAL:have%GOAL}/${GOAL}</span></div>
    <div class="qdeckrow" id="qdeckrow"><div class="qdeck ${have?"":"empty"}" id="qdeck">${[...Array(Math.max(3,Math.min(6,have+2)))].map((_,k)=>`<i style="transform:translate(${k*1.5}px,${-k*1.5}px) rotate(${(k%2?1:-1)*k*.8}deg)"></i>`).join("")}<span class="cnt">${have}</span></div>
      <div class="txt"><b>Your deck</b><br>${have?`${have} card${have>1?"s":""} collected. Shuffle and draw one!`:"Empty for now. Scan a card to start it."}</div><span class="draw">DRAW</span></div>
    <div class="qbook"><div class="qbookin">
      ${pagesHTML}
      <div class="qnav"><button id="qprev" aria-label="Previous page">‹</button><span id="qpnum">PAGE ${page+1} / ${n}</span><button id="qnext" aria-label="Next page">›</button></div>
      <div class="qcover ${showCover?"":"open"}" id="qcover"><img src="img/logo.webp" alt=""><div class="t">The Nyte Quest</div><div class="s">A NYTEGAZE QUEST BOOK</div><div class="tapit">TAP TO OPEN</div></div>
    </div></div>
    <div class="qactions"><button class="qscan" id="qscanBtn"><svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="7" width="8" height="10" rx="1.5"/></svg>Scan a card</button><button class="qword" id="qwordBtn">Secret<br>word</button></div>
    <div id="qdetail"></div>
    <div class="qkey">🗝️ <b style="color:#fff">Your quest key</b>. Screenshot it! It brings your Quest Book back on a new phone.
      <code id="qkeyv">${esc(prettyKey(fanKey()))}</code><button id="qcopy">Copy</button><button id="qrestore">Use a different key</button></div>`;
  $("#qcover").onclick=()=>openCover();
  $("#qdeckrow").onclick=drawCard;
  $("#qprev").onclick=()=>showPage(page-1); $("#qnext").onclick=()=>showPage(page+1); showPage(page,true);
  v.querySelectorAll(".qslot").forEach(s=>s.onclick=()=>{ if(!s.dataset.id) return; select(s.dataset.id); if(typeof SFX!=="undefined") SFX.tap();
    const g=s.querySelector(".got"); if(g){ g.style.transform="scale(1.05) rotate(-2deg)"; setTimeout(()=>g.style.transform="",220); } });
  v.querySelectorAll(".qslot .got").forEach(g=>{ g.addEventListener("pointermove",e=>{ const r=g.getBoundingClientRect(); const dx=(e.clientX-r.left)/r.width-.5, dy=(e.clientY-r.top)/r.height-.5; g.style.transform=`rotateY(${dx*16}deg) rotateX(${-dy*16}deg)`; }); g.addEventListener("pointerleave",()=>g.style.transform=""); });
  const ch=$("#qchest"); if(ch) ch.onclick=()=>{ const vv=(state.vouchers||[]).find(x=>!x.redeemed); if(vv) openChest(vv); else { snd.lock(); toast(`Collect ${GOAL} cards to unlock the reward ✦`); } };
  $("#qscanBtn").onclick=()=>{ if(typeof SFX!=="undefined") SFX.open(); openScanner(); };
  $("#qwordBtn").onclick=()=>modalWord(null);
  $("#qcopy").onclick=async()=>{ try{ await navigator.clipboard.writeText(prettyKey(fanKey())); toast("Quest key copied ✦"); }catch(e){ toast("Long-press the key to copy it"); } };
  $("#qrestore").onclick=restoreKey;
  // swipe pages
  let sx=null; const bk=v.querySelector(".qbookin"); bk.addEventListener("touchstart",e=>{ sx=e.touches[0].clientX; },{passive:true});
  bk.addEventListener("touchend",e=>{ if(sx==null) return; const dx=e.changedTouches[0].clientX-sx; if(Math.abs(dx)>45) showPage(page+(dx<0?1:-1)); sx=null; });
  if(!sel){ const first=(state.claims||[])[state.claims.length-1]; sel=first?first.card:(cards()[0]&&cards()[0].id); }
  select(sel);
}
function renderDetail(){ const d=$("#qdetail"); if(!d) return; const c=cardById(sel); if(!c){ d.innerHTML=""; return; }
  const got=claimOf(c.id), s=showOf(c), i=slotIndexFor(c.id);
  const lineup = s&&s.lineup ? s.lineup.map(b=>b.name+(b.desc?` (${b.desc})`:"")).join(" · ") : "";
  d.innerHTML=`<div class="qdetail">
    <div class="art" id="qart"><div class="fl"><div>${got?`<img src="${esc(c.art)}" alt="">`:`<img src="${BACK}" alt="" style="filter:brightness(.6)">`}</div><div><img src="${BACK}" alt=""></div></div><span class="hint">TAP TO FLIP</span></div>
    <div><span class="rar">${esc((c.rarity||"Show card").toUpperCase())}</span><h4>${esc(c.title)}</h4>
      <div class="meta">${s?esc(s.venue+" · "+(s.city||"")):""}<br>${esc(fmtDay(c.show))}${got?`<br><span style="color:#ffe28a">✦ Collected ${esc(fmtDay((got.at||"").slice(0,10)))}</span>`:`<br><span style="color:#ff9fe0">Not collected yet</span>`}</div></div>
    ${c.lore?`<div class="lore">${esc(c.lore)}</div>`:""}
    <div class="stats"><span>🃏 Card #${String(i+1).padStart(2,"0")}</span>${s&&s.presenter?`<span>🎟️ ${esc(s.presenter)}</span>`:""}${c.edition?`<span>✨ ${esc(c.edition)}</span>`:""}${lineup?`<span style="flex-basis:100%">🎸 ${esc(lineup)}</span>`:""}</div>
  </div>`;
  $("#qart").onclick=()=>{ $("#qart").classList.toggle("flipped"); snd.flip(); }; }
function drawCard(){
  const owned=(state.claims||[]).map(x=>cardById(x.card)).filter(Boolean), dk=$("#qdeck");
  if(!owned.length){ snd.bonk(); dk.animate([{transform:"translateX(0)"},{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"translateX(0)"}],{duration:300}); toast("Scan your first card to start your deck ✦"); return; }
  dk.classList.remove("shuffle"); void dk.offsetWidth; dk.classList.add("shuffle"); snd.shuffle();
  const c=owned[Math.floor(Math.random()*owned.length)];
  setTimeout(()=>{ dk.classList.remove("shuffle"); reveal(c); },1050);
}
function reveal(c){
  const s=showOf(c), r=document.createElement("div"); r.id="qreveal";
  r.innerHTML=`<div class="big"><div class="f"><img src="${esc(c.art)}" alt=""></div><div class="b"><img src="${BACK}" alt=""></div></div>
    <div class="cap"><b>${esc(c.title)}</b><span>${esc(fmtDay(c.show))}${s?" · "+esc(s.venue):""}<br><br>TAP THE CARD TO FLIP · TAP OUTSIDE TO CLOSE</span></div>`;
  document.body.appendChild(r); const big=r.querySelector(".big"), f=r.querySelector(".f");
  let up=false, tilt="";
  setTimeout(()=>{ big.classList.add("up"); up=true; snd.flip(); setTimeout(()=>{ snd.sparkle(); const b=big.getBoundingClientRect(); sparkle(b.left+b.width/2,b.top+b.height/2,80,1.2); },450); },200);
  const setT=(dx,dy)=>{ tilt=`rotateY(${(up?0:180)+dx*24}deg) rotateX(${-dy*20}deg)`; big.style.transform=tilt; f.style.setProperty("--hx",(50+dx*90)+"%"); f.style.setProperty("--hy",(50+dy*90)+"%"); };
  r.addEventListener("pointermove",e=>{ const b=big.getBoundingClientRect(); setT(Math.max(-1,Math.min(1,(e.clientX-b.left)/b.width-.5)),Math.max(-1,Math.min(1,(e.clientY-b.top)/b.height-.5))); });
  const ori=e=>{ if(e.gamma==null) return; setT(Math.max(-.5,Math.min(.5,e.gamma/60)),Math.max(-.5,Math.min(.5,(e.beta-45)/60))); };
  addEventListener("deviceorientation",ori);
  big.onclick=e=>{ e.stopPropagation(); up=!up; big.style.transition="transform .7s cubic-bezier(.3,1.2,.4,1)"; big.style.transform=`rotateY(${up?0:180}deg)`; snd.flip(); };
  r.onclick=()=>{ removeEventListener("deviceorientation",ori); r.style.transition="opacity .25s"; r.style.opacity="0"; setTimeout(()=>r.remove(),250); select(c.id,true); };
}
async function restoreKey(){
  const m=modal(`<h3>Use a quest key</h3><p>Enter the quest key from your other phone. Cards on this phone will be added to it.</p>
    <input id="qk" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters"><div class="err" id="qke"></div>
    <div class="row2"><button class="no">Cancel</button><button class="go">Use key</button></div>`);
  m.querySelector(".no").onclick=()=>m.remove();
  m.querySelector(".go").onclick=async()=>{ const k=cleanKey(m.querySelector("#qk").value); if(k.length<16){ m.querySelector("#qke").textContent="That key looks too short."; return; }
    try{ const old=fanKey(); const r=old===k?await rpc("quest_state",{p_fan:k}):await rpc("quest_merge",{p_from:old,p_to:k}); S.set("key",k); saveState(r); m.remove(); render(); toast("Quest Book restored ✦"); snd.slot(); }
    catch(e){ m.querySelector("#qke").textContent=e.message; } };
}

/* ---------- home card ---------- */
function renderHome(){ const h=$("#homeQuest"); if(!h) return; const have=owned(), pr=(have%GOAL===0&&have?GOAL:have%GOAL);
  h.innerHTML=`<div class="card qhome tap" data-go="quest"><div class="ic">📖</div><div style="flex:1;min-width:0"><b>Quest Book</b>
    <span class="muted" style="font-size:13px">${have?`${have} card${have>1?"s":""} collected · ${GOAL-pr||GOAL} to your next free shirt`:"Scan the card from each show. Every 10 = free shirt"}</span>
    <div class="mini"><i style="width:${pr/GOAL*100}%"></i></div></div><span style="font-size:20px;color:#ffe28a">›</span></div>`; }

/* ---------- staff screen (band only, PIN) ---------- */
function renderStaff(){ const v=$("#v-staff"); if(!v) return;
  v.innerHTML=`<div class="qstaff"><h1 class="big" style="text-align:center">Merch table</h1><p class="muted" style="text-align:center">Check and redeem Quest Book vouchers. Band only.</p>
    <div class="card"><label class="muted" style="font-size:13px">Staff PIN</label><input id="spin" type="password" inputmode="numeric" autocomplete="off" value="${esc(S.get("pin",""))}">
    <label class="muted" style="font-size:13px;display:block;margin-top:12px">Voucher code</label><input id="scode" placeholder="NYTE-XXXX-XXXX" autocapitalize="characters" autocomplete="off">
    <button class="btn full" id="scheck" style="margin-top:14px">Check voucher</button><div id="sres"></div></div>
    <div class="card" style="margin-top:14px"><b>Testing</b><p class="muted" style="font-size:13px;margin:6px 0 10px">Empties the Quest Book on this device only, so you can scan and claim cards again. Fans' books aren't touched.</p>
    <button class="btn ghost full" id="sreset">Start a fresh test Quest Book</button></div></div>`;
  const out=$("#sres");
  const check=async(confirm)=>{ const pin=$("#spin").value.trim(), code=$("#scode").value.trim().toUpperCase(); if(!pin||!code) return;
    try{ const r=await rpc("quest_redeem",{p_pin:pin,p_code:code,p_confirm:!!confirm});
      if(r.status==="badpin"){ out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">Wrong PIN</div>`; return; }
      S.set("pin",pin);
      if(r.status==="notfound") out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">✕ No voucher with that code</div>`;
      else if(r.status==="used") out.innerHTML=`<div class="res" style="background:rgba(255,180,80,.15);color:#ffd28a">⚠ Already used on ${esc(new Date(r.redeemed_at).toLocaleString())}</div>`;
      else if(r.status==="valid"){ out.innerHTML=`<div class="res" style="background:rgba(80,255,170,.12);color:#9dffd0">✓ Valid: free shirt (${r.milestone} cards)<button class="btn full" id="sgive" style="margin-top:12px">Give the shirt and mark as used</button></div>`; $("#sgive").onclick=()=>check(true); }
      else if(r.status==="redeemed"){ out.innerHTML=`<div class="res" style="background:rgba(80,255,170,.12);color:#9dffd0">✓ Marked as used. Ring it up in Square as a $0 shirt.</div>`; snd.chest(); }
    }catch(e){ out.innerHTML=`<div class="res" style="background:rgba(255,80,120,.15);color:#ff9fb8">${esc(e.message)}</div>`; } };
  $("#scheck").onclick=()=>check(false);
  $("#sreset").onclick=()=>{ if($("#sreset").dataset.sure!=="1"){ $("#sreset").dataset.sure="1"; $("#sreset").textContent="Tap again to empty this device's book"; return; }
    S.set("key",newKey()); S.set("opened",false); S.set("page",0); saveState({claims:[],vouchers:[]}); sel=null; coverOpen=false; renderHome();
    $("#sreset").dataset.sure=""; $("#sreset").textContent="Done. Fresh Quest Book ready ✦"; snd.slot(); };
}

/* ---------- boot ---------- */
window.QUEST={ render, renderHome, renderStaff, claim, openScanner, state:()=>state, key:fanKey };
renderHome(); if(isOn()) render(); { const sv=$("#v-staff"); if(sv&&sv.classList.contains("on")) renderStaff(); }
refresh().then(renderHome);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) refresh().then(renderHome); });
})();

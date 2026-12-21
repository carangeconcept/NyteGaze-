/* =====================================================================
   NYTEGAZE SKULL ARCADE: "Catch the Moonshards".
   A 50 second tap/drag catch game. Moonshards, stars, gems and the band's
   instruments fall from the night sky; slide the crescent to catch them,
   dodge the skulls, keep the combo going. Pays Moonshards only (never
   Stardust), max 15 a round and 50 a day.
   Self-contained: injects its own button into the Quests tab and never
   edits quest.js / shards.js.  API: ARCADE.open(), ARCADE.close()
   ===================================================================== */
(()=>{
"use strict";
const $=s=>document.querySelector(s);
const LS={ get:(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(_){ return d; } },
           set:(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(_){} } };
const fmt=n=>Math.round(n||0).toLocaleString();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const today=()=>new Date().toISOString().slice(0,10);   // same day key as shards.js
const RMQ=matchMedia("(prefers-reduced-motion: reduce)");
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/* ---------- rules ---------- */
const ROUND=50;              // seconds
const PTS_PER_SHARD=200;     // score points per Moonshard won
const ROUND_CAP=15;          // Moonshards per round
const DAY_CAP=50;            // Moonshards per day from the arcade
const K_BEST="nq_arcadeBest", K_DAY="nq_arcadeDay", K_OWED="nq_arcadeOwed";

/* ---------- high scores: top 5 (arcade_submit / arcade_board in Supabase). Testers never send scores. ---------- */
const SB="https://esvvokfsfawespsetiea.supabase.co/rest/v1/rpc/", SBK="sb_publishable_VCwK0mSUrG74lo6j-VseGw_2R17j2id", GAME="skull", K_BOARD="nq_arcadeBoard";
const isTester=()=>{ try{ return localStorage.getItem("nq_tester")==="1"; }catch(_){ return false; } };
const fanKey=()=>{ try{ return window.QUEST&&QUEST.key?QUEST.key():null; }catch(_){ return null; } };
async function rpc(fn,body){ const r=await fetch(SB+fn,{method:"POST",headers:{apikey:SBK,"Content-Type":"application/json"},body:JSON.stringify(body)}); if(!r.ok) throw new Error("board"); return r.json(); }
let board=LS.get(K_BOARD,null);
function keepBoard(b){ if(b&&Array.isArray(b.top)){ board=b; LS.set(K_BOARD,b); try{ window.QUEST&&QUEST.renderHome&&QUEST.renderHome(); }catch(_){} } return board; }
async function loadBoard(){ try{ return keepBoard(await rpc("arcade_board",{p_fan:fanKey(),p_game:GAME})); }catch(_){ return board; } }
async function sendScore(n){ if(isTester()||!n||n<=0||!fanKey()) return loadBoard();
  try{ return keepBoard(await rpc("arcade_submit",{p_fan:fanKey(),p_game:GAME,p_score:Math.round(n)})); }catch(_){ return board; } }
const myName=()=>{ try{ return window.QUEST&&QUEST.name?QUEST.name():""; }catch(_){ return ""; } };
function boardHTML(b,opt){ opt=opt||{}; const medal=["#ffd76a","#dfe6f2","#e7a46a"];
  const rows=b&&b.top&&b.top.length?b.top.map(r=>`<li class="${r.me?"me":""}"><i style="${r.rank<=3?`background:${medal[r.rank-1]};color:#2a1546`:""}">${r.rank}</i><span>${esc(r.name)}${r.me?" <em>you</em>":""}</span><b>${fmt(r.score)}</b></li>`).join("")
    :`<li class="empty">${b?"No scores yet. Be the first!":"Top scores show up when you're online."}</li>`;
  const mine=b&&b.me&&!b.top.some(r=>r.me)?`<li class="me out"><i>${b.me.rank}</i><span>You</span><b>${fmt(b.me.score)}</b></li>`:"";
  const tester=isTester()?`<p class="hsnote">Tester phone: your scores aren't posted.</p>`:"";
  const nm=!isTester()&&!myName()?`<button class="hsname" id="arcName" type="button">Set your name to show up here ›</button>`:"";
  return `<div class="hs${opt.compact?" sm":""}"><div class="hsh"><img src="img/icons/crest.webp" alt="">Top 5 high scores</div><ol>${rows}${mine}</ol>${nm}${tester}</div>`; }
function esc(t){ return String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function paintBoard(b){ if(!G) return; const el=G.panel.querySelector(".hs"); if(!el) return; el.outerHTML=boardHTML(b,{compact:el.classList.contains("sm")}); bindName(); }
function bindName(){ const n=G&&G.panel.querySelector("#arcName"); if(n) n.onclick=()=>{ try{ QUEST.nameModal(); const iv=setInterval(()=>{ if(document.querySelector(".qmodal")) return; clearInterval(iv); loadBoard().then(paintBoard); },500); }catch(_){} }; }

/* ---------- Moonshard payout ----------
   shards.js has no public "add N Moonshards" call yet (earn() only knows its fixed kinds).
   Wins are counted against the daily cap at once and kept in nq_arcadeOwed until
   SHARDS.award(n, why) exists, then paid (with the NQFX fly-in) when the arcade closes. */
function dayRec(){ const d=LS.get(K_DAY,{}); return d.day===today()?d:{day:today(),won:0}; }
function wonToday(){ return dayRec().won||0; }
function payFn(){ const S=window.SHARDS; if(!S) return null; if(typeof S.award==="function") return S.award.bind(S); if(typeof S.grant==="function") return S.grant.bind(S); return null; }
function canPay(){ return !!payFn(); }
function bank(n){ if(n<=0) return 0; const d=dayRec(); n=Math.min(n,DAY_CAP-(d.won||0)); if(n<=0) return 0;
  d.won=(d.won||0)+n; LS.set(K_DAY,d); LS.set(K_OWED,(LS.get(K_OWED,0)||0)+n); return n; }
function payOwed(fromEl){ const owed=LS.get(K_OWED,0)||0, pay=payFn(); if(owed<=0||!pay) return 0;
  LS.set(K_OWED,0);
  try{ if(fromEl&&window.NQFX&&NQFX.gain){ const r=fromEl.getBoundingClientRect(); if(r.width) NQFX.gain("shards",owed,{x:r.left+r.width/2,y:r.top+r.height/2}); } }catch(_){}
  try{ pay(owed,"Skull Arcade"); }catch(e){ LS.set(K_OWED,owed); return 0; }
  return owed; }

/* ---------- styles ---------- */
const css=`
#arcEntry{display:flex;align-items:center;gap:12px;width:calc(100% - 32px);margin:2px 16px 12px;padding:10px 14px 10px 10px;border-radius:16px;text-align:left;color:#f3eeff;cursor:pointer;
 background:radial-gradient(120% 140% at 0% 0%,rgba(201,184,255,.22),transparent 55%),linear-gradient(150deg,#2b1f45,#120d1d);border:1.5px solid rgba(255,226,138,.5);
 box-shadow:0 0 22px -10px rgba(255,226,138,.8),inset 0 0 0 1px rgba(201,184,255,.08);font:inherit;-webkit-tap-highlight-color:transparent;transition:transform .15s}
#arcEntry:active{transform:scale(.98)}
#arcEntry .ai{width:46px;height:46px;flex:none;display:grid;place-items:center;border-radius:12px;background:rgba(18,13,29,.7);border:1px solid rgba(201,184,255,.3)}
#arcEntry .ai img{width:38px;height:38px;filter:drop-shadow(0 0 6px rgba(201,184,255,.6))}
#arcEntry .at{flex:1;min-width:0;line-height:1.2}
#arcEntry .at b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;color:#ffe28a;letter-spacing:.03em;text-shadow:0 0 10px rgba(255,190,90,.45)}
#arcEntry .at small{display:flex;align-items:center;gap:4px;font-size:12px;color:#c9b8ff}
#arcEntry .at small img{width:15px;height:15px}
#arcEntry .ap{flex:none;padding:8px 13px;border-radius:999px;background:linear-gradient(180deg,#ffe28a,#e0b84e);color:#120d1d;font-weight:800;font-size:13px;letter-spacing:.04em;box-shadow:0 0 14px -2px rgba(255,226,138,.7)}
#nqArcade{position:fixed;inset:0;z-index:180;background:#120d1d;color:#f3eeff;overscroll-behavior:contain;touch-action:none;-webkit-user-select:none;user-select:none;animation:arcIn .25s ease-out}
@keyframes arcIn{from{opacity:0}to{opacity:1}}
#nqArcade > canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#nqArcade .ax{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);right:calc(env(safe-area-inset-right,0px) + 10px);z-index:5;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;
 background:rgba(18,13,29,.75);border:1.5px solid rgba(201,184,255,.45);color:#f3eeff;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#nqArcade .ax svg{width:20px;height:20px}
#nqArcade .ap{position:absolute;inset:0;z-index:4;display:grid;place-items:center;padding:calc(env(safe-area-inset-top,0px) + 60px) calc(env(safe-area-inset-right,0px) + 18px) calc(env(safe-area-inset-bottom,0px) + 20px) calc(env(safe-area-inset-left,0px) + 18px);overflow:auto}
#nqArcade .ap[hidden]{display:none}
#nqArcade .card{width:100%;max-width:380px;text-align:center;padding:22px 18px 18px;border-radius:22px;background:linear-gradient(165deg,rgba(43,31,69,.92),rgba(18,13,29,.94));border:1.5px solid rgba(255,226,138,.45);
 box-shadow:0 0 40px -14px rgba(201,184,255,.9);animation:arcPop .35s cubic-bezier(.3,1.5,.5,1)}
@keyframes arcPop{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}
#nqArcade h2{font-family:'Metal Mania',cursive;font-weight:400;font-size:46px;line-height:1;margin:0 0 4px;color:#ffe28a;letter-spacing:.03em;text-shadow:0 0 16px rgba(255,190,90,.55),0 2px 0 #3a2a08}
#nqArcade .sub{font-family:'Metal Mania',cursive;font-size:19px;color:#c9b8ff;margin-bottom:14px;letter-spacing:.03em}
#nqArcade .how{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 14px;padding:0;list-style:none;text-align:left}
#nqArcade .how li{display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:10px;background:rgba(201,184,255,.08);font-size:13px;line-height:1.15}
#nqArcade .how li img,#nqArcade .how li canvas{width:26px;height:26px;flex:none}
#nqArcade .how li b{color:#ffe28a;white-space:nowrap}
@media (max-width:370px){#nqArcade .how li{font-size:12px;gap:5px;padding:6px}#nqArcade h2{font-size:40px}}
#nqArcade .how li.bad b{color:#ff9fc0}
#nqArcade .tip{font-size:13px;color:#c9b8ff;margin:0 0 14px;line-height:1.4}
#nqArcade .meta{display:flex;justify-content:center;gap:10px;margin:0 0 16px;font-size:13px;color:#d6ccf5}
#nqArcade .meta span{display:flex;align-items:center;gap:4px;padding:5px 10px;border-radius:999px;background:rgba(18,13,29,.6);border:1px solid rgba(201,184,255,.25)}
#nqArcade .meta b{color:#ffe28a}
#nqArcade .meta img{width:16px;height:16px}
#nqArcade .go{display:block;width:100%;min-height:54px;border:0;border-radius:16px;cursor:pointer;font-family:'Metal Mania',cursive;font-size:26px;letter-spacing:.05em;color:#120d1d;
 background:linear-gradient(180deg,#fff0b8,#ffe28a 45%,#d9ae45);box-shadow:0 0 24px -4px rgba(255,226,138,.8),inset 0 -3px 0 rgba(120,80,10,.4)}
#nqArcade .go:active{transform:translateY(1px)}
#nqArcade .ghost{display:block;width:100%;margin-top:10px;min-height:44px;border-radius:14px;cursor:pointer;background:transparent;border:1.5px solid rgba(201,184,255,.4);color:#d6ccf5;font:inherit;font-weight:600}
#nqArcade .hs{margin:10px 0 8px;padding:8px 10px;border-radius:14px;background:rgba(10,6,30,.55);border:1.5px solid rgba(255,226,138,.45);text-align:left}
#nqArcade .hsh{display:flex;align-items:center;gap:6px;font:800 11.5px Outfit,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#ffe28a;margin-bottom:4px}
#nqArcade .hsh img{width:20px;height:20px}
#nqArcade .hs ol{list-style:none;margin:0;padding:0}
#nqArcade .hs li{display:flex;align-items:center;gap:8px;padding:4px 2px;font-size:14px;color:#efeaff;border-top:1px solid rgba(201,184,255,.12)}
#nqArcade .hs li:first-child{border-top:0}
#nqArcade .hs li i{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font:800 12px Outfit,sans-serif;font-style:normal;background:rgba(201,184,255,.18);color:#efeaff}
#nqArcade .hs li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#nqArcade .hs li span em{font-style:normal;font-size:10.5px;font-weight:900;color:#1a1030;background:#9dffd0;border-radius:5px;padding:1px 5px;margin-left:4px}
#nqArcade .hs li b{font-variant-numeric:tabular-nums;color:#ffe28a}
#nqArcade .hs li.me{background:rgba(255,226,138,.12);border-radius:8px}
#nqArcade .hs li.out{margin-top:2px;border-top:1px dashed rgba(255,226,138,.4)}
#nqArcade .hs li.empty{justify-content:center;color:#b9b0e6;font-size:13px}
#nqArcade .hs.sm li{padding:3px 2px;font-size:13.5px}
#nqArcade .hsname{display:block;width:100%;margin-top:6px;min-height:36px;border-radius:10px;border:1.5px dashed rgba(255,226,138,.6);background:rgba(255,226,138,.08);color:#ffe28a;font:800 13px Outfit,sans-serif}
#nqArcade .hsnote{margin:6px 0 0;font-size:11.5px;color:#b9b0e6;text-align:center}
#nqArcade .score{font-family:'Metal Mania',cursive;font-size:64px;line-height:1;color:#fff4c8;text-shadow:0 0 20px rgba(255,190,90,.7);margin:2px 0}
#nqArcade .nb{display:inline-block;margin:2px 0 8px;padding:3px 12px;border-radius:999px;background:#ffe28a;color:#120d1d;font-weight:800;font-size:12px;letter-spacing:.1em;animation:arcNb 1.2s ease-in-out infinite alternate}
@keyframes arcNb{to{box-shadow:0 0 18px rgba(255,226,138,.9)}}
#nqArcade .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0 12px}
#nqArcade .stats div{padding:7px 4px;border-radius:10px;background:rgba(201,184,255,.08);font-size:11px;color:#c9b8ff;text-transform:uppercase;letter-spacing:.06em}
#nqArcade .stats b{display:block;font-size:18px;color:#f3eeff;letter-spacing:0;text-transform:none}
#nqArcade .win{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 6px;padding:10px;border-radius:14px;background:radial-gradient(circle at 30% 50%,rgba(201,184,255,.25),rgba(18,13,29,.5));border:1px solid rgba(201,184,255,.4)}
#nqArcade .win img{width:40px;height:40px;filter:drop-shadow(0 0 8px rgba(190,140,255,.9))}
#nqArcade .win b{font-family:'Metal Mania',cursive;font-weight:400;font-size:30px;color:#e8d4ff;text-shadow:0 0 10px rgba(185,140,255,.9)}
#nqArcade .win span{font-size:12px;color:#c9b8ff;text-align:left;line-height:1.3}
#nqArcade .fine{font-size:11.5px;color:#a596d6;margin:0 0 14px;line-height:1.4}
@media (prefers-reduced-motion: reduce){#nqArcade,#nqArcade .card{animation:none}#nqArcade .nb{animation:none}}
html.arc-lock,html.arc-lock body{overflow:hidden!important}
`;
function addCSS(){ if($("#arcCss")) return; const s=document.createElement("style"); s.id="arcCss"; s.textContent=css; document.head.appendChild(s); }

/* ---------- art ---------- */
const IMG={}; const SRC={shard:"m-shard",star:"f-sparkle",gem:"gem",moon:"f-moon",guitar:"f-guitar",drums:"f-drums",mic:"f-mic",ctrl:"f-controller"};
function loadImgs(){ for(const k in SRC){ if(IMG[k]) continue; const im=new Image(); im.decoding="async"; im.onload=()=>{ im.ok=true; if(G) buildSprites(); }; im.src=`img/icons/${SRC[k]}.webp`; IMG[k]=im; } }
const KINDS={
  shard: {pts:10, size:46, glow:"rgba(190,140,255,.95)", w:46},
  star:  {pts:5,  size:40, glow:"rgba(255,226,138,.95)", w:24},
  gem:   {pts:25, size:42, glow:"rgba(255,214,110,1)",   w:5},
  guitar:{pts:20, size:46, glow:"rgba(201,184,255,.9)",  w:3},
  drums: {pts:20, size:46, glow:"rgba(201,184,255,.9)",  w:3},
  mic:   {pts:20, size:44, glow:"rgba(201,184,255,.9)",  w:3},
  moon:  {pts:15, size:46, glow:"rgba(255,240,190,1)",   w:2.2, power:"slow"},
  skull: {pts:0,  size:44, glow:"rgba(255,60,120,.85)",  bad:true}
};
function off(w,h){ const c=document.createElement("canvas"); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); return c; }
function drawSkull(x,s,cx,cy){ // s = width
  const r=s*.42;
  x.fillStyle="#efe8ff"; x.strokeStyle="#120d1d"; x.lineWidth=s*.05;
  x.beginPath(); x.arc(cx,cy-s*.06,r,Math.PI*.82,Math.PI*2.18); // cranium
  x.lineTo(cx+r*.62,cy+r*.78); x.quadraticCurveTo(cx+r*.6,cy+r*1.08,cx+r*.3,cy+r*1.08); x.lineTo(cx-r*.3,cy+r*1.08); x.quadraticCurveTo(cx-r*.6,cy+r*1.08,cx-r*.62,cy+r*.78); x.closePath();
  x.fill(); x.stroke();
  x.fillStyle="#120d1d";
  for(const d of [-1,1]){ x.beginPath(); x.ellipse(cx+d*r*.4,cy+r*.02,r*.27,r*.31,d*.25,0,Math.PI*2); x.fill(); }
  x.beginPath(); x.moveTo(cx,cy+r*.36); x.lineTo(cx-r*.12,cy+r*.58); x.lineTo(cx+r*.12,cy+r*.58); x.closePath(); x.fill();
  x.lineWidth=s*.035; for(let i=-2;i<=2;i++){ x.beginPath(); x.moveTo(cx+i*r*.16,cy+r*.78); x.lineTo(cx+i*r*.16,cy+r*1.04); x.stroke(); }
  x.fillStyle="#ff3d7f"; for(const d of [-1,1]){ x.beginPath(); x.arc(cx+d*r*.4,cy+r*.06,r*.09,0,Math.PI*2); x.fill(); } }
function sprite(kind,dpr){
  const k=KINDS[kind], s=k.size, pad=s*.45, c=off((s+pad*2)*dpr,(s+pad*2)*dpr), x=c.getContext("2d");
  x.scale(dpr,dpr); x.shadowColor=k.glow; x.shadowBlur=s*.32;
  if(kind==="skull") drawSkull(x,s,pad+s/2,pad+s/2);
  else { const im=IMG[kind]; if(!im||!im.ok) return null; x.drawImage(im,pad,pad,s,s); }
  c.half=(s+pad*2)/2; return c; }
function catcherSprite(w,dpr){ // golden crescent, horns up, with a little skull riding in it
  const h=w*.62, pad=w*.22, c=off((w+pad*2)*dpr,(h+pad*2)*dpr), x=c.getContext("2d"); x.scale(dpr,dpr);
  const cx=pad+w/2, cy=pad+h*.18, R=w*.5;
  const m=off((w+pad*2)*dpr,(h+pad*2)*dpr), mx=m.getContext("2d"); mx.scale(dpr,dpr);
  const g=mx.createLinearGradient(0,cy,0,cy+R); g.addColorStop(0,"#fff4c8"); g.addColorStop(.5,"#ffe28a"); g.addColorStop(1,"#c8912e");
  mx.fillStyle=g; mx.beginPath(); mx.arc(cx,cy,R,0,Math.PI); mx.closePath(); mx.fill();
  mx.globalCompositeOperation="destination-out"; mx.beginPath(); mx.ellipse(cx,cy-R*.02,R*.9,R*.62,0,0,Math.PI*2); mx.fill();
  x.shadowColor="rgba(255,214,110,.9)"; x.shadowBlur=w*.14; x.drawImage(m,0,0,(w+pad*2),(h+pad*2)); x.shadowBlur=0;
  // tiny skull charm in the belly of the moon
  x.save(); x.translate(cx,cy+R*.74); const sk=w*.16; drawSkull(x,sk,0,-sk*.1); x.restore();
  c.ox=pad+w/2; c.oy=cy; c.w=w+pad*2; c.h=h+pad*2; return c; }

/* ---------- sound (short and quiet; follows the app's sound switch) ---------- */
const BUF={}; let live=[];
function sndOn(){ try{ if(window.__nqBookSfx&&__nqBookSfx.ok) return !!__nqBookSfx.ok(); }catch(_){} try{ return typeof sfxOn==="undefined"||sfxOn!==false; }catch(_){ return true; } }
function actx(){ try{ return typeof ac==="function"?ac():null; }catch(_){ return null; } }
function outNode(c){ try{ return (typeof master!=="undefined"&&master)||c.destination; }catch(_){ return c.destination; } }
function loadSfx(){ const c=actx(); if(!c) return; for(const n of ["coin","sparkle","appear"]){ if(BUF[n]!==undefined) continue; BUF[n]=null;
  fetch(`sfx/${n}.mp3`).then(r=>{ if(!r.ok) throw 0; return r.arrayBuffer(); }).then(ab=>new Promise((res,rej)=>{ const p=c.decodeAudioData(ab,res,rej); if(p&&p.then) p.then(res,rej); }))
    .then(b=>{ BUF[n]=b; }).catch(()=>{ BUF[n]=false; }); } }
function track(n,dur){ live.push(n); setTimeout(()=>{ live=live.filter(z=>z!==n); },dur*1000+200); }
function play(n,vol){ if(!sndOn()||!G||!G.open) return; const c=actx(); if(!c||!BUF[n]) return;
  try{ const s=c.createBufferSource(), g=c.createGain(); g.gain.value=vol; s.buffer=BUF[n]; s.connect(g); g.connect(outNode(c)); s.start(); track(s,BUF[n].duration); }catch(_){} }
function blip(f,dur,type,vol,f2){ if(!sndOn()||!G||!G.open) return; const c=actx(); if(!c) return;
  try{ const o=c.createOscillator(), g=c.createGain(), t=c.currentTime; o.type=type; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.008); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g); g.connect(outNode(c)); o.start(t); o.stop(t+dur+.02); track(o,dur); }catch(_){} }
function hush(){ for(const n of live){ try{ n.stop(); }catch(_){} } live=[]; }

/* ---------- the game ---------- */
let G=null;   // live state while the overlay is open
function newRound(){ const rm=RMQ.matches;
  return {t:0, left:ROUND, score:0, streak:0, mult:1, bestMult:1, caught:0, missed:0, skulls:0, items:[], parts:[], texts:[], spawnT:.6, slowT:0, shake:0, flash:0, rm,
    countdown:rm?1.5:2.4, over:false}; }
function multOf(s){ return Math.min(5,1+Math.floor(s/6)); }

function open(){
  if(G&&G.open) return;
  addCSS(); loadImgs(); loadSfx();
  const el=document.createElement("div"); el.id="nqArcade"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Skull Arcade");
  el.innerHTML=`<canvas aria-hidden="true"></canvas>
    <button class="ax" aria-label="Close Skull Arcade"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="ap" id="arcPanel"></div><i class="arcsafe" style="position:absolute;visibility:hidden;pointer-events:none;bottom:0;padding-bottom:env(safe-area-inset-bottom,0px);padding-top:env(safe-area-inset-top,0px)"></i>`;
  document.body.appendChild(el); document.documentElement.classList.add("arc-lock");
  const cv=el.querySelector("canvas");
  G={open:true, el, cv, ctx:cv.getContext("2d",{alpha:false}), panel:el.querySelector("#arcPanel"), state:"title", R:null, raf:0, last:0,
     W:0,H:0,dpr:1, fx:0,fw:0, px:0, tx:0, keys:{}, drag:false, sp:{}, bg:null, tw:[], ret:document.activeElement};
  el.querySelector(".ax").onclick=close;
  bindInput(); resize(); addEventListener("resize",resize); document.addEventListener("visibilitychange",onVis); addEventListener("pagehide",onVis); addEventListener("keydown",onKey);
  if(document.fonts&&document.fonts.load) document.fonts.load("30px 'Metal Mania'").then(()=>{ if(G) { G.bg=null; draw(); } }).catch(()=>{});
  showTitle(); loop(); }

function close(){ if(!G) return; const g=G; g.open=false; cancelAnimationFrame(g.raf); hush();
  removeEventListener("resize",resize); document.removeEventListener("visibilitychange",onVis); removeEventListener("pagehide",onVis); removeEventListener("keydown",onKey);
  g.el.remove(); document.documentElement.classList.remove("arc-lock"); G=null;
  refreshEntry(); const b=$("#arcEntry");
  if(LS.get(K_OWED,0)>0&&canPay()) setTimeout(()=>payOwed($("#arcEntry")),250);
  try{ (b||g.ret)&&(b||g.ret).focus({preventScroll:true}); }catch(_){} }

function resize(){ if(!G) return; const W=innerWidth, H=innerHeight, dpr=Math.min(2,devicePixelRatio||1);
  G.W=W; G.H=H; G.dpr=dpr; G.cv.width=Math.round(W*dpr); G.cv.height=Math.round(H*dpr);
  G.fw=Math.min(W,560); G.fx=(W-G.fw)/2;
  const probe=G.el.querySelector(".arcsafe"), cs=probe?getComputedStyle(probe):null;
  G.safeB=cs?parseFloat(cs.paddingBottom)||0:0; G.safeT=cs?parseFloat(cs.paddingTop)||0:0;
  G.cw=clamp(G.fw*.25,86,124); G.cy=H-G.safeB-Math.max(64,H*.1);
  if(!G.px){ G.px=G.tx=W/2; } G.px=clamp(G.px,G.fx+G.cw/2,G.fx+G.fw-G.cw/2); G.tx=clamp(G.tx,G.fx+G.cw/2,G.fx+G.fw-G.cw/2);
  G.bg=null; buildSprites(); draw(); }
function buildSprites(){ if(!G) return; for(const k in KINDS){ const s=sprite(k,G.dpr); if(s) G.sp[k]=s; } G.catcher=catcherSprite(G.cw,G.dpr); }

function buildBg(){ const {W,H,dpr}=G, c=off(W*dpr,H*dpr), x=c.getContext("2d"); x.scale(dpr,dpr);
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,"#0b0814"); g.addColorStop(.45,"#120d1d"); g.addColorStop(1,"#2b1f45"); x.fillStyle=g; x.fillRect(0,0,W,H);
  // big moon glow, upper right of the field
  const mx=G.fx+G.fw*.78, my=H*.2, mr=Math.min(G.fw,H)*.16;
  const mg=x.createRadialGradient(mx,my,mr*.2,mx,my,mr*3.2); mg.addColorStop(0,"rgba(201,184,255,.28)"); mg.addColorStop(1,"rgba(201,184,255,0)"); x.fillStyle=mg; x.fillRect(0,0,W,H);
  x.fillStyle="rgba(255,244,214,.92)"; x.beginPath(); x.arc(mx,my,mr,0,Math.PI*2); x.fill();
  x.fillStyle="#120d1d"; x.globalAlpha=.9; x.beginPath(); x.arc(mx-mr*.42,my-mr*.18,mr*.92,0,Math.PI*2); x.fill(); x.globalAlpha=1;
  // stars
  let seed=7; const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<Math.round(W*H/2600);i++){ const s=r()*1.4+.3; x.globalAlpha=.25+r()*.6; x.fillStyle=r()<.15?"#ffe28a":"#e8e0ff"; x.fillRect(r()*W,r()*H*.85,s,s); }
  x.globalAlpha=1;
  // gothic skyline: spires along the bottom
  x.fillStyle="#0b0814"; x.beginPath(); x.moveTo(0,H); let px=0; seed=11;
  while(px<W){ const w=18+r()*46, h=H*(.04+r()*.07), spire=r()<.35; x.lineTo(px,H-h); if(spire){ x.lineTo(px+w/2,H-h-H*.05); } x.lineTo(px+w,H-h); px+=w; }
  x.lineTo(W,H); x.closePath(); x.fill();
  // dim the sides on wide screens so the play field reads
  if(G.fx>0){ x.fillStyle="rgba(5,3,10,.55)"; x.fillRect(0,0,G.fx,H); x.fillRect(G.fx+G.fw,0,G.fx,H);
    x.strokeStyle="rgba(201,184,255,.18)"; x.lineWidth=1; x.beginPath(); x.moveTo(G.fx+.5,0); x.lineTo(G.fx+.5,H); x.moveTo(G.fx+G.fw-.5,0); x.lineTo(G.fx+G.fw-.5,H); x.stroke(); }
  G.bg=c; G.tw=[...Array(18)].map(()=>({x:G.fx+Math.random()*G.fw,y:Math.random()*H*.7,p:Math.random()*6.28,s:1.2+Math.random()*1.6})); }

/* ---------- input ---------- */
function bindInput(){ const cv=G.cv;
  const to=e=>{ if(!G) return; G.tx=clamp(e.clientX,G.fx+G.cw/2,G.fx+G.fw-G.cw/2); };
  cv.addEventListener("pointerdown",e=>{ if(!G) return; G.drag=true; try{ cv.setPointerCapture(e.pointerId); }catch(_){} to(e); if(G.R&&G.R.paused) resume(); });
  cv.addEventListener("pointermove",e=>{ if(!G) return; if(G.drag||e.pointerType==="mouse") to(e); });
  const up=()=>{ if(G) G.drag=false; }; cv.addEventListener("pointerup",up); cv.addEventListener("pointercancel",up);
  addEventListener("keyup",e=>{ if(G) G.keys[e.key]=false; }); }
function onKey(e){ if(!G) return;
  if(e.key==="Escape"){ e.preventDefault(); close(); return; }
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"||e.key==="a"||e.key==="d"){ G.keys[e.key]=true; if(G.state==="play") e.preventDefault(); } }
function onVis(e){ if(!G) return; if(document.hidden||(e&&e.type==="pagehide")){ cancelAnimationFrame(G.raf); G.raf=0; hush(); if(G.state==="play") pause(); }
  else if(!G.raf){ G.last=0; loop(); } }

/* ---------- screens ---------- */
const shardImg=`<img src="img/icons/m-shard.webp" alt="">`;
function setPanel(html){ G.panel.innerHTML=html; G.panel.hidden=!html; }
function showTitle(){ G.state="title"; const best=LS.get(K_BEST,0)||0, won=wonToday();
  setPanel(`<div class="card"><h2>Skull Arcade</h2><div class="sub">Catch the Moonshards</div>
    <ul class="how">
      <li><img src="img/icons/m-shard.webp" alt=""><span>Moonshard <b>+10 pts</b></span></li>
      <li><img src="img/icons/f-sparkle.webp" alt=""><span>Star <b>+5 pts</b></span></li>
      <li><img src="img/icons/gem.webp" alt=""><span>Gem <b>+25 pts</b></span></li>
      <li><img src="img/icons/f-guitar.webp" alt=""><span>Band gear <b>+20 pts</b></span></li>
      <li><img src="img/icons/f-moon.webp" alt=""><span>Moon <b>slow-mo</b></span></li>
      <li class="bad"><canvas class="skc" width="52" height="52"></canvas><span>Skull <b>dodge!</b></span></li>
    </ul>
    <p class="tip">Drag anywhere to slide the crescent. Catch in a row to build your combo up to <b style="color:#ffe28a">x5</b>. ${ROUND} seconds, and it speeds up.</p>
    <div class="meta"><span>Best <b>${fmt(best)}</b></span><span>${shardImg}Today <b>${won}/${DAY_CAP}</b></span></div>
    ${boardHTML(board,{compact:true})}
    <button class="go" id="arcGo">Play</button></div>`); bindName(); loadBoard().then(paintBoard);
  const sk=G.panel.querySelector(".skc"); if(sk){ const x=sk.getContext("2d"); drawSkull(x,40,26,25); }
  G.panel.querySelector("#arcGo").onclick=start; setTimeout(()=>{ const b=G&&G.panel.querySelector("#arcGo"); b&&b.focus({preventScroll:true}); },50); }
function start(){ if(!G) return; actx(); loadSfx(); G.R=newRound(); G.state="play"; setPanel(""); document.dispatchEvent(new CustomEvent("nytegaze:arcade-play")); G.px=G.tx=G.fx+G.fw/2; play("appear",.25); if(!G.raf){ G.last=0; loop(); } }
function pause(){ if(!G||!G.R||G.R.over) return; G.R.paused=true;
  setPanel(`<div class="card"><h2 style="font-size:40px">Paused</h2><div class="sub">The skulls will wait</div><button class="go" id="arcRes">Resume</button><button class="ghost" id="arcQuit">Quit round</button></div>`);
  G.panel.querySelector("#arcRes").onclick=resume; G.panel.querySelector("#arcQuit").onclick=()=>{ G.R=null; showTitle(); }; }
function resume(){ if(!G||!G.R) return; G.R.paused=false; G.R.countdown=Math.max(G.R.countdown,G.R.rm?.8:1.2); setPanel(""); G.last=0; if(!G.raf) loop(); }

function finish(){ const R=G.R; R.over=true; G.state="results"; hush(); R.items=[]; R.texts=[]; R.parts=[];
  const best=LS.get(K_BEST,0)||0, isBest=R.score>best&&R.score>0; if(isBest) LS.set(K_BEST,R.score);
  const before=wonToday(), want=Math.min(ROUND_CAP,Math.floor(R.score/PTS_PER_SHARD)), got=bank(want), after=wonToday();
  let win;
  if(got>0){ win=`<div class="win">${shardImg}<b>+${got}</b><span>Moonshard${got>1?"s":""} won<br>${canPay()?"Landing in your wallet when you close":"Banked on this phone. They drop into your wallet once arcade payouts switch on"}</span></div>`; }
  else if(before>=DAY_CAP) win=`<div class="win">${shardImg}<span>You won all ${DAY_CAP} arcade Moonshards today.<br>Play for the high score, more tomorrow!</span></div>`;
  else win=`<div class="win">${shardImg}<span>Score ${fmt(PTS_PER_SHARD)}+ to win Moonshards.<br>So close, run it back!</span></div>`;
  if(got>0) play("sparkle",.3); else if(isBest) play("sparkle",.2);
  setPanel(`<div class="card"><div class="sub" style="margin:0">${R.left<=0?"Time!":"Round over"}</div><div class="score">${fmt(R.score)}</div>
    ${isBest?`<div class="nb">NEW BEST</div>`:`<div style="font-size:13px;color:#c9b8ff;margin-bottom:6px">Best ${fmt(Math.max(best,R.score))}</div>`}
    <div class="stats"><div><b>${R.caught}</b>caught</div><div><b>x${R.bestMult}</b>top combo</div><div><b>${R.skulls}</b>skulls hit</div></div>
    ${win}${boardHTML(board,{compact:true})}<p class="fine">1 Moonshard per ${PTS_PER_SHARD} points, up to ${ROUND_CAP} a round and ${DAY_CAP} a day (${after}/${DAY_CAP} today). Moonshards buy cosmetics only.</p>
    <button class="go" id="arcAgain">Play again</button><button class="ghost" id="arcDone">Done</button></div>`);
  G.panel.querySelector("#arcAgain").onclick=start; G.panel.querySelector("#arcDone").onclick=close; bindName();
  sendScore(R.score).then(b=>{ paintBoard(b); if(b&&b.top&&b.top.some(r=>r.me&&r.score===R.score)){ const me=b.top.find(r=>r.me); const nb=G&&G.panel.querySelector(".nb,.sub"); if(nb&&me) play("sparkle",.3); } }); }

/* ---------- simulation ---------- */
function spawn(R){ const p=R.t/ROUND, skullP=(R.rm?.1:.12)+(R.rm?.1:.18)*p;
  let kind;
  if(Math.random()<skullP) kind="skull";
  else { const pool=Object.keys(KINDS).filter(k=>!KINDS[k].bad); let tot=0; for(const k of pool) tot+=KINDS[k].w; let r=Math.random()*tot; kind=pool[pool.length-1]; for(const k of pool){ r-=KINDS[k].w; if(r<=0){ kind=k; break; } } }
  if(kind==="moon"&&R.slowT>0) kind="shard";
  const s=KINDS[kind].size, x=G.fx+s/2+6+Math.random()*(G.fw-s-12);
  const base=G.H*(R.rm?(.26+.26*p):(.3+.46*p));
  R.items.push({kind,x,y:-s,v:base*rnd(.85,1.15)*(kind==="skull"?1.05:1),rot:rnd(-.4,.4),vr:R.rm?0:rnd(-1.6,1.6),wob:R.rm?0:rnd(0,6.28),r:s/2}); }
function burst(R,x,y,col,n){ n=R.rm?Math.ceil(n/3):n; for(let i=0;i<n&&R.parts.length<140;i++){ const a=rnd(0,6.283), sp=rnd(60,R.rm?120:260);
  R.parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-60,life:rnd(.35,.7),t:0,col,s:rnd(1.5,3.2)}); } }
function say(R,x,y,txt,col,big){ if(R.texts.length>12) R.texts.shift(); R.texts.push({x,y,txt,col,t:0,life:R.rm?.6:.85,big}); }

function step(dt){ const R=G.R; if(!R||R.over||R.paused) return;
  // catcher (pointer target or keys)
  const kd=(G.keys.ArrowRight||G.keys.d?1:0)-(G.keys.ArrowLeft||G.keys.a?1:0);
  if(kd) G.tx=clamp(G.tx+kd*G.fw*1.3*dt,G.fx+G.cw/2,G.fx+G.fw-G.cw/2);
  const prevX=G.px; G.px+=(G.tx-G.px)*Math.min(1,dt*22); G.vx=(G.px-prevX)/Math.max(dt,1e-3);
  if(R.countdown>0){ R.countdown-=dt; return; }
  const ts=R.slowT>0?.5:1; if(R.slowT>0) R.slowT-=dt;
  R.t+=dt; R.left=Math.max(0,ROUND-R.t-R.skulls*3);
  const p=R.t/ROUND; R.spawnT-=dt*ts;
  if(R.spawnT<=0){ spawn(R); R.spawnT=(R.rm?(.72-.26*p):(.62-.34*p))*rnd(.8,1.2); if(!R.rm&&p>.5&&Math.random()<.18) spawn(R); }
  const cx=G.px, cy=G.cy, half=G.cw/2;
  for(const it of R.items){ if(it.dead) continue;
    it.y+=it.v*dt*ts; it.rot+=it.vr*dt*ts; if(it.wob) it.wob+=dt*3;
    const ix=it.x+(it.wob?Math.sin(it.wob)*6:0);
    if(Math.abs(it.y-cy)<G.cw*.22+it.r*.35&&Math.abs(ix-cx)<half+it.r*.3){ it.dead=true; catchIt(R,it,ix); continue; }
    if(it.y-it.r>G.H){ it.dead=true; if(!KINDS[it.kind].bad){ R.missed++; if(it.kind==="shard"||it.kind==="gem"){ const lvl=multOf(R.streak); R.streak=Math.max(0,(lvl-2)*6); R.mult=multOf(R.streak); } } } }
  R.items=R.items.filter(i=>!i.dead);
  for(const q of R.parts){ q.t+=dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.vy+=420*dt; } R.parts=R.parts.filter(q=>q.t<q.life);
  for(const q of R.texts){ q.t+=dt; } R.texts=R.texts.filter(q=>q.t<q.life);
  if(R.shake>0) R.shake=Math.max(0,R.shake-dt*30); if(R.flash>0) R.flash=Math.max(0,R.flash-dt*2.5);
  if(R.left<=0) finish(); }
function catchIt(R,it,x){ const k=KINDS[it.kind], y=G.cy-G.cw*.15;
  if(k.bad){ R.skulls++; R.streak=0; R.mult=1; R.shake=R.rm?0:12; R.flash=R.rm?.35:.8; burst(R,x,y,"#ff4d8d",16); say(R,x,y-20,"-3s","#ff8fb5",true);
    blip(160,.22,"sawtooth",.05,70); try{ if(!R.rm&&navigator.vibrate) navigator.vibrate(35); }catch(_){} return; }
  R.streak++; const m=multOf(R.streak); if(m>R.mult){ say(R,G.fx+G.fw/2,G.H*.34,`Combo x${m}!`,"#ffe28a",true); blip(660,.18,"triangle",.045,1320); }
  R.mult=m; R.bestMult=Math.max(R.bestMult,m); R.caught++;
  const pts=k.pts*m; R.score+=pts;
  if(k.power==="slow"){ R.slowT=4; say(R,x,y-46,"Moonlight slow-mo","#fff4c8",false); }
  burst(R,x,y,it.kind==="star"||it.kind==="gem"?"#ffe28a":"#c9b8ff",it.kind==="gem"?18:11); say(R,x,y-16,"+"+pts,it.kind==="gem"?"#fff4c8":"#ffe28a",it.kind==="gem");
  blip(780+m*90+(it.kind==="gem"?300:0),.07,"sine",.035); }

/* ---------- render ---------- */
function draw(){ if(!G) return; const {ctx:x,W,H,dpr}=G; if(!W) return;
  if(!G.bg) buildBg();
  const R=G.R, live=G.state==="play"&&R;
  x.setTransform(1,0,0,1,0,0); x.drawImage(G.bg,0,0);
  x.setTransform(dpr,0,0,dpr,0,0);
  const now=performance.now()/1000;
  if(!RMQ.matches) for(const s of G.tw){ const a=.35+.65*Math.abs(Math.sin(now*1.3+s.p)); x.globalAlpha=a; x.fillStyle="#fff4c8"; x.fillRect(s.x-s.s/2,s.y-s.s/2,s.s,s.s); x.globalAlpha=a*.35; x.fillRect(s.x-s.s*2,s.y-.5,s.s*4,1); x.fillRect(s.x-.5,s.y-s.s*2,1,s.s*4); }
  x.globalAlpha=1;
  if(live&&R.shake>0){ x.translate(rnd(-R.shake,R.shake)*.5,rnd(-R.shake,R.shake)*.5); }
  if(live&&R.slowT>0){ x.fillStyle=`rgba(201,184,255,${.06+.04*Math.sin(now*6)})`; x.fillRect(G.fx,0,G.fw,H); }
  // items
  if(R) for(const it of R.items){ const sp=G.sp[it.kind]; if(!sp) continue; const ix=it.x+(it.wob?Math.sin(it.wob)*6:0), h=sp.half;
    if(it.rot){ x.save(); x.translate(ix,it.y); x.rotate(it.rot*.6); x.drawImage(sp,-h,-h,h*2,h*2); x.restore(); } else x.drawImage(sp,ix-h,it.y-h,h*2,h*2); }
  // catcher
  const c=G.catcher; if(c&&(G.state==="play"||G.state==="title"||G.state==="results")){ const tilt=live?clamp((G.vx||0)/2400,-.18,.18):0;
    x.save(); x.translate(G.px,G.cy); if(tilt&&!RMQ.matches) x.rotate(tilt); x.drawImage(c,-c.ox,-c.oy,c.w,c.h); x.restore();
    if(live&&R.mult>1){ x.globalAlpha=.12+.06*R.mult; x.fillStyle="#ffe28a"; x.beginPath(); x.ellipse(G.px,G.cy+G.cw*.36,G.cw*.38,3.5,0,0,Math.PI*2); x.fill(); x.globalAlpha=1; } }
  // particles + score pops
  if(R){ for(const q of R.parts){ x.globalAlpha=1-q.t/q.life; x.fillStyle=q.col; x.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s); } x.globalAlpha=1;
    x.textAlign="center"; x.textBaseline="middle";
    for(const q of R.texts){ const k=q.t/q.life; x.globalAlpha=k<.7?1:1-(k-.7)/.3; x.font=`${q.big?30:22}px 'Metal Mania', cursive`; x.lineWidth=4; x.strokeStyle="rgba(18,13,29,.85)";
      const yy=q.y-(R.rm?10:40)*k; x.strokeText(q.txt,q.x,yy); x.fillStyle=q.col; x.fillText(q.txt,q.x,yy); } x.globalAlpha=1; }
  x.setTransform(dpr,0,0,dpr,0,0);
  if(live&&R.flash>0){ x.fillStyle=`rgba(255,60,120,${R.flash*.25})`; x.fillRect(0,0,W,H); }
  if(live) hud(x,R);
  if(live&&R.countdown>0&&!R.paused){ const n=Math.ceil(R.countdown/(R.rm?.5:.8)); x.textAlign="center"; x.textBaseline="middle"; x.font=`${Math.min(110,W*.28)}px 'Metal Mania', cursive`;
    x.fillStyle="#ffe28a"; x.shadowColor="rgba(255,190,90,.8)"; x.shadowBlur=20; x.fillText(n>=3?"3":n===2?"2":"Go!",W/2,H*.42); x.shadowBlur=0;
    x.font="16px system-ui, sans-serif"; x.fillStyle="#c9b8ff"; x.fillText("Drag to move the crescent",W/2,H*.42+Math.min(70,W*.17)); } }
function hud(x,R){ const top=G.safeT+12, l=G.fx+14;
  x.textAlign="left"; x.textBaseline="top"; x.font="30px 'Metal Mania', cursive"; x.lineWidth=4; x.strokeStyle="rgba(18,13,29,.9)";
  x.strokeText(fmt(R.score),l,top); x.fillStyle="#fff4c8"; x.fillText(fmt(R.score),l,top);
  x.font="600 12px system-ui, sans-serif"; x.fillStyle="#c9b8ff"; x.fillText("SCORE",l+1,top+34);
  // combo pips
  const m=R.mult, inLvl=m>=5?6:R.streak%6; x.font="24px 'Metal Mania', cursive"; x.fillStyle=m>1?"#ffe28a":"#8f80bf"; x.fillText("x"+m,l,top+52);
  for(let i=0;i<6;i++){ x.fillStyle=i<inLvl?"#ffe28a":"rgba(201,184,255,.25)"; x.beginPath(); x.arc(l+40+i*11,top+66,3.6,0,Math.PI*2); x.fill(); }
  // timer bar (leaves room for the close button on the right)
  const bx=G.fx+G.fw*.42, bw=Math.max(60,Math.min(G.fx+G.fw,G.W-62)-bx-10), by=top+14, f=clamp(R.left/ROUND,0,1);
  x.fillStyle="rgba(18,13,29,.7)"; rr(x,bx,by,bw,10,5); x.fill();
  x.fillStyle=f<.2?"#ff6f9f":R.slowT>0?"#e8e0ff":"#ffe28a"; rr(x,bx,by,Math.max(10,bw*f),10,5); x.fill();
  x.strokeStyle="rgba(201,184,255,.45)"; x.lineWidth=1; rr(x,bx,by,bw,10,5); x.stroke();
  x.textAlign="right"; x.font="600 13px system-ui, sans-serif"; x.fillStyle=f<.2?"#ff9fc0":"#e8e0ff"; x.fillText(Math.ceil(R.left)+"s",bx+bw,by+16); }
function rr(x,a,b,w,h,r){ x.beginPath(); if(x.roundRect) x.roundRect(a,b,w,h,r); else x.rect(a,b,w,h); }

function loop(ts){ if(!G||!G.open) return; G.raf=requestAnimationFrame(loop); if(ts==null) return;
  const dt=G.last?Math.min(.05,(ts-G.last)/1000):0; G.last=ts;
  if(G.state==="play"&&G.R&&!G.R.paused) step(dt);
  else { const kd=(G.keys.ArrowRight||G.keys.d?1:0)-(G.keys.ArrowLeft||G.keys.a?1:0); if(kd) G.tx=clamp(G.tx+kd*G.fw*1.3*dt,G.fx+G.cw/2,G.fx+G.fw-G.cw/2); G.px+=(G.tx-G.px)*Math.min(1,dt*22); }
  // title/results/paused: the sky still twinkles but at a lower frame budget
  if(G.state!=="play"||(G.R&&G.R.paused)){ if((G.idle=(G.idle||0)+1)%3) return; }
  draw(); }

/* ---------- entry button in the Quests tab ---------- */
function entryHTML(){ const won=wonToday();
  return `<span class="ai"><img src="img/icons/f-controller.webp" alt=""></span><span class="at"><b>Skull Arcade</b><small>${shardImg}${won>=DAY_CAP?"Today's Moonshards won. Play for the high score":`Catch Moonshards · ${won}/${DAY_CAP} won today`}</small></span><span class="ap">PLAY</span>`; }
function refreshEntry(){ const b=$("#arcEntry"); if(b) b.innerHTML=entryHTML(); }
// lives at the top of the Quests list (not on the book page)
function inject(){ const v=$("#v-quest"); if(!v) return; const slot=v.querySelector("#qarcslot"); let b=$("#arcEntry");
  if(!slot){ if(b&&b.isConnected) b.remove(); return; }
  if(b&&b.parentNode===slot) return;
  if(!b){ b=document.createElement("button"); b.id="arcEntry"; b.type="button"; b.setAttribute("aria-label","Play Skull Arcade"); b.innerHTML=entryHTML(); b.onclick=()=>{ try{ typeof SFX!=="undefined"&&SFX.tap&&SFX.tap(); }catch(_){} open(); }; }
  slot.appendChild(b); }
function boot(){ addCSS(); const v=$("#v-quest");
  if(v){ inject(); new MutationObserver(()=>inject()).observe(v,{childList:true,subtree:true}); }
  // anything won before payouts existed (or before a crash) is paid out once shards.js can take it
  setTimeout(()=>{ if(LS.get(K_OWED,0)>0&&canPay()) payOwed(null); },2500); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot); else boot();

const API={ open, close, isOpen:()=>!!G, best:()=>LS.get(K_BEST,0)||0, wonToday, board:()=>board, loadBoard };
/* local test hook (localhost only): ARCADE._test.sim(seconds) plays the round with an autopilot */
if(LOCAL) API._test={
  start(){ if(!G) open(); start(); },
  sim(sec){ if(!G||!G.R) return null; const R=G.R; for(let i=0;i<sec*60&&!R.over;i++){
      const tgt=R.items.filter(it=>!KINDS[it.kind].bad&&it.y<G.cy).sort((a,b)=>b.y-a.y)[0], sk=R.items.find(it=>KINDS[it.kind].bad&&it.y>G.cy-120&&it.y<G.cy&&Math.abs(it.x-G.px)<G.cw);
      if(sk) G.tx=clamp(G.px+(sk.x>G.px?-1:1)*G.cw,G.fx+G.cw/2,G.fx+G.fw-G.cw/2); else if(tgt) G.tx=clamp(tgt.x,G.fx+G.cw/2,G.fx+G.fw-G.cw/2);
      step(1/60); }
    draw(); return {score:R.score,left:R.left,caught:R.caught,skulls:R.skulls,mult:R.mult,over:R.over}; },
  state:()=>G&&G.R?{score:G.R.score,left:G.R.left,state:G.state}:null };
window.ARCADE=API;
})();

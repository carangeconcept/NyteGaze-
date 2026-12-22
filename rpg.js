/* NYTEGAZE RPG on Home. Only this loader ships with the app shell.
   The first tap loads the game. Closing it returns to the same panel. */
(()=>{
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
window.RPG_ROOM_URL="wss://nytegaze-rpg-test.nytegaze.workers.dev/room";   /* also used by last-played.js on Home */
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const ENGINE_SRC="rpg/game.js", ENGINE_V="2026.12.22-naya-and-the-question-mark"; // bump with every game change
/* live.js's rule, read-only: anywhere but nytegaze.com, or a phone God mode has marked, is a tester */
function isTester(){ try{ return location.hostname!=="nytegaze.com" || localStorage.getItem("nq_tester")==="1" || localStorage.getItem("nq_god")==="1"; }catch(_){ return false; } }

/* ---------- styles ---------- */
const css=`
#nqRpg{position:fixed;inset:0;z-index:180;background:#0b0b0e;color:#e9e9ee;overscroll-behavior:contain;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;animation:rpgIn .2s ease-out;
 --rst:env(safe-area-inset-top,0px);--rsr:env(safe-area-inset-right,0px);--rsb:env(safe-area-inset-bottom,0px);--rsl:env(safe-area-inset-left,0px)}
@keyframes rpgIn{from{opacity:0}to{opacity:1}}
#nqRpg .rs{position:absolute;inset:0;outline:none;overflow:hidden}
#nqRpg .rx{position:absolute;top:calc(var(--rst) + 5px);right:calc(var(--rsr) + 8px);z-index:5;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;
 background:#1b1b21;border:1.5px solid #5a5a66;color:#e9e9ee}
#nqRpg .rx svg{width:20px;height:20px}
#nqRpg .rp{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:#0b0b0e;
 padding:calc(var(--rst) + 60px) calc(var(--rsr) + 18px) calc(var(--rsb) + 20px) calc(var(--rsl) + 18px)}
#nqRpg .rp[hidden]{display:none}
#nqRpg .rc{width:100%;max-width:340px;text-align:center;padding:20px 18px;border-radius:16px;background:#17171c;border:1.5px solid #5a5a66}
#nqRpg .rc p{margin:0;font-size:15px;line-height:1.45}
#nqRpg .rc button{display:block;width:100%;min-height:48px;margin-top:12px;border-radius:12px;font:inherit;font-weight:700;color:#e9e9ee;background:#2a2a33;border:1.5px solid #7a7a88}
@media (prefers-reduced-motion: reduce){#nqRpg{animation:none}}
html.rpg-lock,html.rpg-lock body{overflow:hidden!important}
html.rpg-lock body>*:not(#nqRpg){visibility:hidden!important}
`;
function addCSS(){ if($("#rpgCss")) return; const s=document.createElement("style"); s.id="rpgCss"; s.textContent=css; document.head.appendChild(s); }

/* ---------- the engine: fetched on the first tap, kept for later opens ---------- */
let wait=null;
function loadEngine(){
  if(window.RPG_ENGINE) return Promise.resolve(window.RPG_ENGINE);
  if(wait) return wait;
  let tag=null;
  wait=new Promise((res,rej)=>{ tag=document.createElement("script"); tag.src=ENGINE_SRC+"?v="+ENGINE_V; tag.async=true;
      tag.onload=()=>window.RPG_ENGINE?res(window.RPG_ENGINE):rej(new Error("engine missing"));
      tag.onerror=()=>rej(new Error("engine not loaded")); document.head.appendChild(tag); })
    .catch(e=>{ wait=null; try{ tag&&tag.remove(); }catch(_){} throw e; });   // can be tried again
  return wait; }

/* ---------- the full-screen layer ----------
   While it is open the app underneath is hidden (not removed, not edited): painting its animations
   under the layer halved the game's frame rate. The rule is in this file's styles and ends on close. */
let L=null;   // the open layer, or null
function panel(html){ if(!L) return; L.panel.innerHTML=html?`<div class="rc">${html}</div>`:""; L.panel.hidden=!html; }
function failed(msg){ if(!L) return; L.live=false; try{ L.game&&L.game.unmount(); }catch(_){} L.game=null;
  panel(`<p>${esc(msg)}</p><button type="button" class="again">Try again</button><button type="button" class="shut">Close</button>`);
  L.panel.querySelector(".again").onclick=start; L.panel.querySelector(".shut").onclick=close;
  try{ L.panel.querySelector(".again").focus({preventScroll:true}); }catch(_){} }
function start(){ const me=L; if(!me) return; panel("<p>Loading the game…</p>");
  loadEngine().then(E=>{ if(L!==me) return;
      me.game=E.mount({ stage:me.stage, base:"rpg/", v:ENGINE_V, tester:isTester(), local:LOCAL, close,
        ready(){ if(L!==me) return; me.live=true; panel(""); try{ me.stage.focus({preventScroll:true}); }catch(_){} },
        onPlay(name){ if(L===me) document.dispatchEvent(new CustomEvent("nytegaze:rpg-play",{detail:name||""})); },
        fail(msg){ if(L===me) failed(msg||"The game hit a problem and had to stop."); } }); })
    .catch(()=>{ if(L===me) failed("The game could not be loaded. Check your signal and try again."); }); }

function open(){
  if(L) return; addCSS();
  const el=document.createElement("div"); el.id="nqRpg"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","NYTEGAZE RPG");
  el.innerHTML=`<div class="rs" tabindex="-1"></div>
    <button class="rx" type="button" aria-label="Close game and return to app" title="Back to app"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="rp" role="status" hidden></div>`;
  /* no page scroll, pinch zoom, long-press menu or text selection in the layer */
  const stop=e=>e.preventDefault();
  el.addEventListener("touchmove",stop,{passive:false}); el.addEventListener("gesturestart",stop); el.addEventListener("contextmenu",stop); el.addEventListener("selectstart",stop); el.addEventListener("dblclick",stop);
  L={el, stage:el.querySelector(".rs"), panel:el.querySelector(".rp"), game:null, live:false, ret:document.activeElement};
  el.querySelector(".rx").onclick=close;
  document.body.appendChild(el); document.documentElement.classList.add("rpg-lock");
  addEventListener("keydown",onKey);
  trapBack();
  try{ L.stage.focus({preventScroll:true}); }catch(_){}
  start(); }

function close(){ if(!L) return; const me=L; L=null;
  removeEventListener("keydown",onKey); freeBack();
  try{ me.game&&me.game.unmount(); }catch(_){}   // the engine saves as it stops
  me.el.remove(); document.documentElement.classList.remove("rpg-lock");
  const b=btn&&btn.isConnected?btn:me.ret; try{ b&&b.focus({preventScroll:true}); }catch(_){} }
/* ---------- the phone's Back button (Android) ----------
   Opening the layer adds one history entry of the game's own (same address, so the app's Back code
   sees no page change). When Back removes it the game is asked first (pause menu, resume, or B) and
   the entry is put back; on the title, or before the game has loaded, Back closes the layer.
   Not yet tried on a real Android phone. */
let backOn=false, backWait=false;
function backPush(){ try{ history.pushState(Object.assign({},history.state,{rpg:1}),""); backOn=true; }catch(_){ backOn=false; } }
function trapBack(){
  /* the app's own Back code goes by the address's #view: make sure it names the view on show, as the app's tabs do */
  try{ if(typeof curView==="string"&&curView&&location.hash!=="#"+curView) history.replaceState(history.state,"","#"+curView); }catch(_){}
  if(backWait) return;                                             // the last close is still stepping back: the entry is added when that lands
  try{ if(history.state&&history.state.rpg){ backOn=true; return; } }catch(_){}
  backPush(); }
function freeBack(){ if(!backOn) return; backOn=false;
  try{ if(history.state&&history.state.rpg){ backWait=true; history.back(); setTimeout(()=>{ if(backWait){ backWait=false; if(L&&!backOn) trapBack(); } },700); } }catch(_){} }
function onPop(){ if(backWait){ backWait=false; if(L) backPush(); return; } if(!L||!backOn) return;
  let used=false; try{ used=!!(L.live&&L.game&&L.game.back&&L.game.back()); }catch(_){}
  if(used) backPush(); else { backOn=false; close(); } }
addEventListener("popstate",onPop);
/* while the game runs, Esc is the engine's (pause menu); before that it closes the layer */
function onKey(e){ if(L&&!L.live&&e.key==="Escape"){ e.preventDefault(); close(); } }

const btn=$("#rpgEntry");
btn.addEventListener("click",open);
window.RPG={ open, close, isOpen:()=>!!L };
if(LOCAL) window.RPG._test={ live:()=>!!(L&&L.live), game:()=>L&&L.game&&L.game.test||null };
})();

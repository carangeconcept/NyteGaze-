/* =====================================================================
   NYTEGAZE GOD MODE (secret)
   Tap the header logo 5 times: "GOD MODE?" asks Yes / No.
   On: Moonshards maxed, every cosmetic can be unlocked, and the Quest
   Book can be emptied on this phone so cards can be scanned again.
   Stardust is never touched (it buys real merch).
   Tap the logo 5 more times: God mode off, everything goes back.
   ===================================================================== */
(function(){
"use strict";
const KEY="nq_god";
const isOn=()=>{ try{ return localStorage.getItem(KEY)==="1"; }catch(_){ return false; } };
const setOn=v=>{ try{ localStorage.setItem(KEY,v?"1":"0"); }catch(_){} };
const sync=()=>{ try{ window.NQFX&&NQFX.set&&(NQFX.set("shards"),NQFX.set("stardust")); }catch(_){} };
const sfx=n=>{ try{ window.__nqBookSfx&&window.__nqBookSfx.play(n); }catch(_){} };

const css=`
.godwrap{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(4,3,16,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:godfade .25s ease-out}
.godbox{width:min(360px,100%);background:linear-gradient(180deg,#1b1442,#0d0a24);border:2px solid #ffe28a;border-radius:22px;padding:24px 20px 18px;text-align:center;color:#f4eedc;box-shadow:0 0 0 1px rgba(0,0,0,.5),0 0 40px rgba(255,210,110,.35),0 20px 60px rgba(0,0,0,.7);animation:godpop .35s cubic-bezier(.2,1.4,.4,1)}
.godbox h2{margin:0;font-family:'Metal Mania',Georgia,serif;font-weight:400;font-size:44px;line-height:1;letter-spacing:.02em;color:#ffe28a;text-shadow:0 0 18px rgba(255,210,110,.75),0 2px 0 #5a3a00}
.godbox p{margin:12px 0 0;font-size:15px;line-height:1.45;color:#ddd5f7}
.godbox .gbtns{display:flex;gap:10px;margin-top:18px}
.godbox button{flex:1;min-height:48px;border-radius:14px;font:800 16px/1 inherit;font-family:inherit;letter-spacing:.04em;cursor:pointer;border:2px solid rgba(255,226,138,.5);background:#221a4e;color:#f4eedc}
.godbox button.yes{background:linear-gradient(180deg,#ffe28a,#e0a93a);color:#24150a;border-color:#fff1bf}
.godbox .gacts{display:flex;flex-direction:column;gap:9px;margin-top:16px}
.godbox .gacts button{text-align:left;padding:12px 14px;min-height:52px;font-size:15px;letter-spacing:0;display:flex;flex-direction:column;align-items:flex-start;gap:3px}
.godbox .gacts button small{font-weight:600;font-size:12.5px;color:#bfb6e6}
.godbox .gacts button.off{border-color:rgba(255,120,120,.55);color:#ffd2d2}
.godbox .gpin{width:100%;margin-top:14px;min-height:48px;border-radius:12px;border:2px solid rgba(255,226,138,.5);background:#0d0a24;color:#fff;font:700 20px/1 system-ui,sans-serif;letter-spacing:.12em;text-align:center}
.godbox .gerr{min-height:18px;margin-top:8px;font-size:13px;font-weight:700;color:#ff9a9a}
.godbox .gdone{min-height:18px;margin-top:10px;font-size:13px;font-weight:700;color:#ffe28a}
#godBadge{position:fixed;z-index:9998;top:calc(env(safe-area-inset-top,0px) + 4px);left:50%;transform:translateX(-50%);padding:3px 10px;border-radius:99px;background:linear-gradient(180deg,#ffe28a,#e0a93a);color:#24150a;font:900 11px/1.4 system-ui,sans-serif;letter-spacing:.16em;border:1px solid #fff1bf;box-shadow:0 0 14px rgba(255,210,110,.6);cursor:pointer}
@keyframes godfade{from{opacity:0}}
@keyframes godpop{from{opacity:0;transform:scale(.8)}}
`;
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);

function close(w){ if(w&&w.parentNode) w.remove(); }
function sheet(inner){ const w=document.createElement("div"); w.className="godwrap"; w.innerHTML=`<div class="godbox" role="dialog" aria-modal="true">${inner}</div>`;
  w.addEventListener("click",e=>{ if(e.target===w) close(w); }); document.body.appendChild(w); return w; }

function badge(){ let b=document.getElementById("godBadge");
  if(isOn()){ if(!b){ b=document.createElement("button"); b.id="godBadge"; b.textContent="GOD MODE"; b.setAttribute("aria-label","Open God mode"); b.onclick=panel; document.body.appendChild(b); } }
  else if(b) b.remove(); }

/* God mode asks for its keyword after "Yes" (checked as a salted hash; the word itself is not in the code) */
const PIN_HASH="5bb6f8dc48b5e9db33bc31cf18111256a9da095eaa1285e523f764982ef7c001";
async function pinOK(p){ try{ const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("nytegaze-god:"+String(p).trim().toLowerCase().replace(/[^a-z0-9]/g,""))); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")===PIN_HASH; }catch(_){ return false; } }
let fails=0, lockUntil=0;
function ask(){
  const w=sheet(`<h2>GOD MODE?</h2><p>Type the keyword to continue. Starts you over on this phone: your cards and progress are cleared so you can collect them again, and Moonshards are maxed out.</p>
    <input class="gpin" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Keyword" aria-label="God mode keyword">
    <div class="gerr" aria-live="polite"></div>
    <div class="gbtns"><button class="no">No</button><button class="yes">Yes</button></div>`);
  const inp=w.querySelector(".gpin"), err=w.querySelector(".gerr"); setTimeout(()=>inp.focus(),80);
  w.querySelector(".no").onclick=()=>close(w);
  const go=async()=>{ if(Date.now()<lockUntil){ err.textContent="Too many tries. Wait a minute."; return; }
    if(await pinOK(inp.value)){ fails=0; close(w); turnOn(); return; }
    fails++; if(fails>=3){ fails=0; lockUntil=Date.now()+60000; }
    err.textContent="Wrong keyword."; inp.value=""; const b=w.querySelector(".godbox"); b.animate&&b.animate([{transform:"translateX(-8px)"},{transform:"translateX(8px)"},{transform:"translateX(0)"}],{duration:300}); sfx("close"); };
  w.querySelector(".yes").onclick=go; inp.onkeydown=e=>{ if(e.key==="Enter") go(); };
}
function turnOn(){ setOn(true); try{ localStorage.setItem("nq_tester","1"); }catch(_){} try{ window.SHARDS&&SHARDS.god(true); }catch(_){} try{ window.QUEST&&QUEST.godReset(); }catch(_){} sync(); sfx("appear"); badge(); panel(); }
function turnOff(){ setOn(false); try{ window.SHARDS&&SHARDS.god(false); }catch(_){} try{ window.QUEST&&QUEST.godClear(); }catch(_){} sync();
  badge(); document.querySelectorAll(".godwrap").forEach(close); sfx("close");
  const w=sheet(`<h2>GOD MODE OFF</h2><p>Everything is back to normal.</p><div class="gbtns"><button class="yes">OK</button></div>`);
  w.querySelector(".yes").onclick=()=>close(w); setTimeout(()=>close(w),2200); }

function panel(){
  document.querySelectorAll(".godwrap").forEach(close);
  const w=sheet(`<h2>GOD MODE</h2><p>Your book and progress are cleared on this phone, so scan your cards again to test. You have 999,999 Moonshards.</p>
    <div class="gacts">
      <button data-g="fill">Refill Moonshards<small>Back to 999,999</small></button>
      <button data-g="unlock">Unlock every cosmetic<small>All covers, skins, sleeves, titles and flair</small></button>
      <button data-g="replay">Replay as a new fan<small>Empties the book and brings back the splash and first-time steps on this phone. Still a tester, never counted.</small></button>
      <button data-g="reset">Reset again<small>Clear your cards and progress again to re-test</small></button>
      <button data-g="off" class="off">Turn God mode off<small>Puts your real cards, progress, Moonshards and items back</small></button>
    </div><div class="gdone" aria-live="polite"></div>
    <div class="gbtns"><button class="close">Close</button></div>`);
  const done=t=>{ w.querySelector(".gdone").textContent=t; };
  w.querySelector(".close").onclick=()=>close(w);
  w.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>{ const g=b.dataset.g;
    if(g==="fill"){ try{ SHARDS.godFill(); }catch(_){} sync(); sfx("coin"); done("Moonshards refilled ✦"); }
    if(g==="unlock"){ try{ SHARDS.godUnlock(); }catch(_){} sfx("sparkle"); done("Everything unlocked. Equip it in the Moonshard Shop ✦"); }
    if(g==="reset"){ let n=0; try{ n=QUEST.godReset(); }catch(_){} sync(); sfx("close"); done(n?`Book emptied. Scan your ${n===1?"card":n+" cards"} again ✦`:"Your book is already empty."); }
    if(g==="replay"){ try{ QUEST.godReset(); }catch(_){} try{ SHARDS.godReplay&&SHARDS.godReplay(); }catch(_){}
      ["qstarted","journey","musAsked","nameAsked","qseen","opened","drew","keysaved","page","owl","installDismissed","coverSeen","autoplay","welcomed"].forEach(k=>{ try{ localStorage.removeItem("nq_"+k); localStorage.removeItem("nyte_"+k); sessionStorage.removeItem("nq_"+k); }catch(_){} });
      sfx("close"); close(w);
      /* restart right here (no page reload: Instagram's in-app browser can ignore reloads) */
      try{ if(typeof pause==="function") pause(); }catch(_){}
      try{ QUEST.render(); QUEST.refreshBar(); }catch(_){}
      if(typeof replaySplash==="function") replaySplash(); else location.reload(); }
    if(g==="off") turnOff();
  });
}

/* 5 quick taps on the header logo */
let taps=0, last=0;
document.addEventListener("click",e=>{
  const lg=document.getElementById("logo"); if(!lg||!lg.contains(e.target)) return;
  const t=Date.now(); taps = (t-last<900) ? taps+1 : 1; last=t;
  if(taps>=5){ taps=0; if(isOn()) turnOff(); else ask(); }
},true);

badge();
window.NQGOD={ on:isOn, panel };
})();

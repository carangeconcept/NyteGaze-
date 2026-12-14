/* =====================================================================
   NYTEGAZE live counters (small, on Home):
   - "online now": Supabase Realtime Presence. No database table; each open
     app joins one channel under an anonymous id (a hash, never the quest key).
   - "fans": total phones that have opened the app, from the app_seen RPC.
     Hidden until that database function exists.
   ===================================================================== */
(function(){
"use strict";
const URL_="https://esvvokfsfawespsetiea.supabase.co", KEY="sb_publishable_VCwK0mSUrG74lo6j-VseGw_2R17j2id";
const $=s=>document.querySelector(s);
const fmt=n=>Number(n||0).toLocaleString();
/* band and test devices never count as fans or as online: anywhere but nytegaze.com, or any phone that has used God mode (it marks itself nq_tester) */
function isTester(){ try{ return location.hostname!=="nytegaze.com" || localStorage.getItem("nq_tester")==="1" || localStorage.getItem("nq_god")==="1"; }catch(_){ return false; } }
function fanKey(){ try{ const v=localStorage.getItem("nq_key"); return v?JSON.parse(v):null; }catch(_){ return null; } }
async function anonId(){ const k=fanKey()||("v"+Math.random().toString(36).slice(2)); try{ const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("nytegaze-live:"+k)); return [...new Uint8Array(b)].slice(0,8).map(x=>x.toString(16).padStart(2,"0")).join(""); }catch(_){ return k.slice(0,12); } }
function show(){ const el=$("#liveStats"); if(el) el.hidden=false; }
function setOnline(n){ const b=$("#lsOnline"); if(b){ b.textContent=fmt(isTester()?n:Math.max(1,n)); show(); } }
function setTotal(n){ const b=$("#lsTotal"), w=$("#lsTotalWrap"); if(b&&w&&n>0){ b.textContent=fmt(n); const f=$("#lsFans"); if(f) f.textContent=n===1?"fan":"fans"; w.hidden=false; show(); } }

async function total(){
  const k=fanKey(); if(!k||isTester()) return;
  try{ const r=await fetch(URL_+"/rest/v1/rpc/app_seen",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({p_fan:k})});
    if(!r.ok) return; const j=await r.json(); setTotal(j&&j.total); }catch(_){}
}
function loadSdk(){ return new Promise((res,rej)=>{ if(window.supabase&&window.supabase.createClient) return res(window.supabase);
  const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"; s.async=true;
  s.onload=()=>window.supabase?res(window.supabase):rej(); s.onerror=rej; document.head.appendChild(s); }); }
async function presence(){
  let sb; try{ sb=(await loadSdk()).createClient(URL_,KEY,{auth:{persistSession:false,autoRefreshToken:false}}); }catch(_){ return; }
  const id=await anonId();
  const ch=sb.channel("nytegaze-online",{config:{presence:{key:id}}});
  const count=()=>setOnline(Object.keys(ch.presenceState()).length);
  ch.on("presence",{event:"sync"},count).on("presence",{event:"join"},count).on("presence",{event:"leave"},count)
    .subscribe(async st=>{ if(st==="SUBSCRIBED"){ if(!isTester()){ try{ await ch.track({at:Date.now()}); }catch(_){} } count(); } });
  document.addEventListener("visibilitychange",()=>{ try{ if(isTester()) return; if(document.hidden) ch.untrack(); else ch.track({at:Date.now()}); }catch(_){} });
}
/* sits inside the progress card (#qhudbar) as a tiny second footer line; the card is built once, so re-mount only if it moved */
/* tucked under the header logo inside the logo's own box: takes no extra space, keeps the music bar wide */
function mount(){ const lg=$("#logo"), el=$("#liveStats"); if(lg&&el&&el.parentNode!==lg){ el.classList.remove("inhud","inhdr","ontab"); el.classList.add("inlogo"); lg.classList.add("hasls"); lg.appendChild(el); } }
function start(){ mount(); setInterval(mount,2000); setTimeout(()=>{ presence(); total(); },1500); }
if(document.readyState==="complete") start(); else addEventListener("load",start);
})();

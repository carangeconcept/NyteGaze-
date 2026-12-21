/* =====================================================================
   NYTEGAZE live counters (small, on Home):
   - "online now": Supabase Realtime Presence. No database table; each open
     app joins one channel under an anonymous id (a hash, never the quest key).
     A fan who set a name shares that name on the channel; everyone else is a guest.
     Tap the counter for the list.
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

/* ---------- the online list ----------
   Names arrive from other phones, so they are cleaned here and always written as text, never as HTML. */
let ch=null, myId="";
function cleanName(v){ if(typeof v!=="string") return ""; const n=Array.from(v.normalize("NFKC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu,"").replace(/\s+/g," ").trim()).slice(0,24).join("");
  return n.length<2||/https?:|www\.|@|\.(com|net|org|io|gg|co)\b|\d{6,}/i.test(n)?"":n; }
const myName=()=>{ try{ return cleanName(window.QUEST&&QUEST.name?QUEST.name():""); }catch(_){ return ""; } };
function people(){ const st=ch?ch.presenceState():{}; return Object.keys(st).map(id=>({id, me:id===myId, name:st[id].map(x=>cleanName(x&&x.name)).find(Boolean)||""})); }
let listEl=null;
function paintList(){ if(!listEl||!listEl.isConnected){ listEl=null; return; }
  const all=people(), named=all.filter(p=>p.name).sort((a,b)=>b.me-a.me||a.name.localeCompare(b.name)), guests=all.length-named.length;
  const row=(txt,cls,me)=>{ const li=document.createElement("li"), i=document.createElement("i"), t=document.createElement("span"); t.textContent=txt; if(cls) t.className=cls; li.append(i,t);
    if(me){ const y=document.createElement("span"); y.className="you"; y.textContent="You"; li.append(y); } return li; };
  const rows=named.map(p=>row(p.name,"",p.me)); if(guests) rows.push(row(guests===1?"1 guest":fmt(guests)+" guests","guests"));
  if(!rows.length) rows.push(row("Nobody else is here right now","guests"));
  listEl.replaceChildren(...rows); }
function openList(){ if(typeof openSheet!=="function") return; try{ SFX.open(); }catch(_){}
  openSheet(`<h2 style="margin-top:0">Online now</h2><ul class="onl" id="onlList" aria-label="People online"></ul>${myName()||isTester()?"":`<button type="button" class="btn full" id="onlName">Add my name</button>`}<button type="button" class="btn ghost full" id="onlClose" style="margin-top:10px">Close</button>`);
  listEl=$("#onlList"); paintList(); $("#onlClose").onclick=closeSheet;
  const nm=$("#onlName"); if(nm) nm.onclick=()=>{ closeSheet(); QUEST.nameModal(); }; }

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
  const id=myId=await anonId();
  ch=sb.channel("nytegaze-online",{config:{presence:{key:id}}});
  const count=()=>{ setOnline(Object.keys(ch.presenceState()).length); paintList(); };
  let joined=false, sent="";
  const track=async()=>{ if(isTester()) return; sent=myName(); try{ await ch.track(sent?{at:Date.now(),name:sent}:{at:Date.now()}); }catch(_){} };
  ch.on("presence",{event:"sync"},count).on("presence",{event:"join"},count).on("presence",{event:"leave"},count)
    .subscribe(async st=>{ joined=st==="SUBSCRIBED"; if(joined){ await track(); count(); } });
  document.addEventListener("visibilitychange",()=>{ try{ if(isTester()) return; if(document.hidden) ch.untrack(); else track(); }catch(_){} });
  setInterval(()=>{ if(joined&&!document.hidden&&myName()!==sent) track(); },5000);   /* the fan just set or changed their name */
}
{ const b=$("#liveStats"); if(b) b.onclick=openList; }
function start(){ setTimeout(()=>{ presence(); total(); },1500); }
if(document.readyState==="complete") start(); else addEventListener("load",start);
})();

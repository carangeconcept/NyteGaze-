/* "Last played by Moonie" on Home's two game tiles.
   The game server keeps one name per game and filters it. Only fans who set a name are ever reported,
   testers never are, and if the server can't be reached the line simply isn't there. */
(function(){
"use strict";
const LIVE=/^(www\.)?nytegaze\.com$/.test(location.hostname), names={};
const url=()=>new URL("/last-played",String(window.RPG_ROOM_URL||"").replace(/^ws/,"http"));
const isTester=()=>{ try{ return localStorage.getItem("nq_tester")==="1"||localStorage.getItem("nq_god")==="1"; }catch(_){ return true; } };
function paint(){ document.querySelectorAll("[data-lp]").forEach(el=>{ const n=names[el.dataset.lp], t=n?"Last played by "+n:""; if(el.textContent!==t) el.textContent=t; }); }
const keep=(g,n)=>{ if(typeof n==="string"&&n&&n!=="Guest") names[g]=n; };
async function read(){ if(!LIVE||document.hidden||document.documentElement.dataset.view!=="home") return;
  try{ const r=await fetch(url(),{cache:"no-store",credentials:"omit"}); if(!r.ok) return; const j=await r.json(); keep("arcade",j.arcade); keep("rpg",j.rpg); paint(); }catch(_){} }
async function played(game,gameName){ if(!LIVE||isTester()) return;
  const name=gameName||(window.QUEST&&QUEST.name?QUEST.name():""); if(!name) return;
  try{ const r=await fetch(url(),{method:"POST",credentials:"omit",keepalive:true,body:JSON.stringify({game,name})}); if(!r.ok) return; keep(game,(await r.json()).name); paint(); }catch(_){} }
document.addEventListener("nytegaze:arcade-play",()=>played("arcade"));
document.addEventListener("nytegaze:rpg-play",e=>played("rpg",e.detail));
document.addEventListener("visibilitychange",read);
setInterval(read,60000);
addEventListener("load",()=>setTimeout(read,1200));
window.LASTPLAYED={ paint };
})();

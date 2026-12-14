/* =====================================================================
   NYTEGAZE MOONSHARDS: the cosmetics currency.
   Stardust (server) buys real merch and only comes from show cards.
   Moonshards are earned by using the app (badges, listening, wall posts,
   votes, wishing stars) and only buy cosmetics: app skins, Quest Book
   covers, card sleeves, titles and crest flair. Kept on this device.
   ===================================================================== */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const S={ get:(k,d)=>{ try{ const v=localStorage.getItem("nq_"+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
          set:(k,v)=>{ try{ localStorage.setItem("nq_"+k,JSON.stringify(v)); }catch(e){} } };
const ICON="img/icons/m-shard.webp";
const fmt=n=>Number(n||0).toLocaleString();
const today=()=>new Date().toISOString().slice(0,10);

/* ---------- what you can buy ---------- */
const ITEMS=[
  {id:"cov-luna",type:"cover",name:"Luna Moth",cost:0,desc:"Jade and gold moth wings on midnight velvet. The original Nyte Quest cover."},
  {id:"cov-midnight",type:"cover",name:"Midnight Grimoire",cost:150,desc:"Violet velvet, silver moon phases and an open spellbook."},
  {id:"cov-blood",type:"cover",name:"Blood Moon",cost:200,desc:"Oxblood leather, a rising blood moon, black roses and thorns."},
  {id:"cov-leviathan",type:"cover",name:"Abyss Leviathan",cost:250,desc:"A glowing sea serpent coiled around your book, pearls and tide."},
  {id:"cov-serpent",type:"cover",name:"Serpent Crown",cost:300,desc:"An emerald serpent coiled around a silver crown."},
  {id:"cov-raven",type:"cover",name:"Raven Cathedral",cost:350,desc:"Amber stained glass, black ravens and wrought-iron arches."},
  {id:"cov-frost",type:"cover",name:"Frostbound",cost:400,desc:"A frozen crown of ice spires under the aurora."},
  {id:"cov-ember",type:"cover",name:"Ember Forge",cost:500,desc:"Crossed forge hammers, a glowing anvil and rivers of lava."},
  {id:"skin-galaxy",type:"skin",name:"Galaxy",cost:0,desc:"The classic NYTEGAZE night sky."},
  {id:"skin-blood",type:"skin",name:"Blood Moon",cost:200,desc:"Red sky, crimson glow."},
  {id:"skin-ghost",type:"skin",name:"Ghost Light",cost:200,desc:"Pale, icy and haunted."},
  {id:"skin-toxic",type:"skin",name:"Toxic Neon",cost:300,desc:"Radioactive green glow."},
  {id:"skin-sunset",type:"skin",name:"Sunset Static",cost:300,desc:"Orange and pink VHS dusk."},
  {id:"slv-clear",type:"sleeve",name:"Clear Sleeves",cost:0,desc:"Classic clear card sleeves."},
  {id:"slv-foil",type:"sleeve",name:"Gold Foil",cost:120,desc:"Gilded sleeves that catch the light."},
  {id:"slv-holo",type:"sleeve",name:"Holo Rainbow",cost:250,desc:"Rainbow holo sheen on every card."},
  {id:"slv-glitch",type:"sleeve",name:"Glitch",cost:350,desc:"Corrupted VHS sleeves that flicker."},
  {id:"ttl-none",type:"title",name:"Your level title",cost:0,desc:"Show the title for your level."},
  {id:"ttl-pit",type:"title",name:"Pit Dweller",cost:80,desc:"Front and center, every show."},
  {id:"ttl-moon",type:"title",name:"Moon Chaser",cost:120,desc:"Always after the next show."},
  {id:"ttl-barefoot",type:"title",name:"Barefoot Legend",cost:150,desc:"Grounded. Comfortable. Iconic."},
  {id:"ttl-void",type:"title",name:"Void Walker",cost:200,desc:"Seen things in the dark."},
  {id:"ttl-owl",type:"title",name:"Night Owl Royalty",cost:250,desc:"Rules the 2 AM hours."},
  {id:"fl-none",type:"flair",name:"No flair",cost:0,desc:"A plain level crest."},
  {id:"fl-ember",type:"flair",name:"Ember Crest",cost:100,desc:"Your crest burns orange."},
  {id:"fl-frost",type:"flair",name:"Frost Crest",cost:100,desc:"Your crest glows icy blue."},
  {id:"fl-venom",type:"flair",name:"Venom Crest",cost:100,desc:"Your crest drips green."}
];
const TABS=[["cover","Book covers"],["skin","App skins"],["sleeve","Card sleeves"],["title","Titles"],["flair","Crest flair"]];
const DEFAULTS={cover:"cov-luna",skin:"skin-galaxy",sleeve:"slv-clear",title:"ttl-none",flair:"fl-none"};

/* ---------- earning ---------- */
const EARN={badge:25, play:1, wall:10, vote:5, wish:5};
const DAILY_CAP={play:20, wall:1, vote:3, wish:10};
let bal=S.get("shards",0);
/* coin sound when Moonshards are credited by a user action (never on page load), max once per 1.5s */
const T0=Date.now(); let lastCoin=0, badgeSyncs=0;
/* when the earn FX (fx-earn.js) is loaded it plays the coin as the shards land, so it is the only sound */
function coin(){ if(window.NQFX&&window.NQFX.sound) return; const t=Date.now(); if(t-T0<3000||t-lastCoin<1500) return; lastCoin=t; try{ window.__nqBookSfx&&window.__nqBookSfx.play("coin"); }catch(_){} }
function bump(n,why,silent,quiet){ if(n<=0) return; bal+=n; S.set("shards",bal); if(!quiet) coin(); else window.__nqQuietGain=Date.now();
  const log=S.get("shardLog",[]); log.unshift({n,why,at:Date.now()}); S.set("shardLog",log.slice(0,40));
  if(!silent) earnToast(n,why);
  refresh(); }
function earn(kind,why){ const amt=EARN[kind]; if(!amt) return;
  const d=S.get("shardDay",{}); const t=today(); if(d.day!==t){ d.day=t; d.c={}; }
  const used=d.c[kind]||0; if(DAILY_CAP[kind]&&used>=DAILY_CAP[kind]) return;
  d.c[kind]=used+1; S.set("shardDay",d); bump(amt,why||{play:"song played",wall:"fan wall post",vote:"vote cast",wish:"wishing star"}[kind], kind==="play"); }
// pay once for every badge earned (including ones earned before Moonshards existed)
function syncBadges(list){ if(!list) return; const first=!badgeSyncs++; const paid=S.get("shardPaid",[]); const fresh=list.filter(q=>q.done&&!paid.includes(q.id));
  if(!fresh.length) return; S.set("shardPaid",paid.concat(fresh.map(q=>q.id)));
  bump(fresh.length*EARN.badge, fresh.length>1?`${fresh.length} badges`:`${fresh[0].t} badge`, false, first); }

/* ---------- owning and equipping ---------- */
const owned=()=>S.get("shardOwned",[]);
const isOwned=it=>it.cost===0||owned().includes(it.id);
const ART_COVERS=["cov-luna","cov-midnight","cov-blood","cov-leviathan","cov-serpent","cov-raven","cov-frost","cov-ember"]; /* covers whose painted art exists in img/book */
const equip=()=>{ const e=Object.assign({},DEFAULTS,S.get("shardEquip",{})); if(!ART_COVERS.includes(e.cover)) e.cover="cov-luna"; return e; };
function equipped(type){ return equip()[type]; }
function setEquip(type,id){ const e=S.get("shardEquip",{}); e[type]=id; S.set("shardEquip",e); apply(); }
function buy(id,quiet){ const it=ITEMS.find(x=>x.id===id); if(!it||isOwned(it)) return false;
  if(bal<it.cost){ note(`You need ${fmt(it.cost-bal)} more Moonshards`); sfx("bonk"); return false; }
  bal-=it.cost; S.set("shards",bal); S.set("shardOwned",owned().concat(id)); setEquip(it.type,id); sfx("buy");
  if(!quiet) note(`${it.name} unlocked and equipped ✦`); refresh(); return true; }
/* how many looks you could buy right now (not owned, cost within balance) */
function shopList(type){ return ITEMS.filter(i=>(!type||i.type===type)&&(i.type!=="cover"||ART_COVERS.includes(i.id))); }
function affordable(){ return shopList().filter(i=>!isOwned(i)&&i.cost<=bal).length; }

/* ---------- apply cosmetics ---------- */
function apply(){ const e=equip(), root=document.documentElement;
  root.dataset.skin=e.skin.replace("skin-",""); root.dataset.flair=e.flair.replace("fl-","");
  document.querySelectorAll(".qbook").forEach(b=>{ b.dataset.cover=e.cover.replace("cov-",""); b.dataset.sleeve=e.sleeve.replace("slv-",""); const c=b.querySelector(".qcover.painted"); if(c){ c.style.setProperty("--cov",`url(img/book/cover-${e.cover.replace("cov-","")}.webp)`); window.__nqPrepOpenArt&&window.__nqPrepOpenArt(); } });
  if(window.QUEST&&QUEST.refreshBar) try{ QUEST.refreshBar(); }catch(_){} }
function title(){ const e=equip(); if(e.title==="ttl-none") return null; const it=ITEMS.find(x=>x.id===e.title); return it?it.name:null; }

/* ---------- small helpers ---------- */
function note(t){ if(typeof toast==="function") toast(t); }
/* earn toast: "+25 · Spend ›", tap opens the Looks tab of the Shop */
function earnToast(n,why){ let t=$("#shToast");
  if(!t){ t=document.createElement("button"); t.id="shToast"; t.type="button"; document.body.appendChild(t);
    t.onclick=()=>{ t.classList.remove("show"); sfx(); const on=document.querySelector(".view.on");
      if(on&&on.id==="v-store"&&typeof setStoreTab==="function"){ setStoreTab("shards"); const m=$("#main"); if(m) m.scrollTo({top:0,behavior:"smooth"}); }
      else if(typeof go==="function") go("store/shards"); }; }
  const ot=$("#toast"); if(ot) ot.classList.remove("show");
  t.innerHTML=`<b>+${fmt(n)}</b><img src="${ICON}" alt="Moonshards">${why?`<small>${esc(why)}</small>`:""}<span class="sgo">Spend ›</span>`;
  t.setAttribute("aria-label",`Plus ${n} Moonshards${why?", "+why:""}. Open the Looks shop`);
  t.classList.add("show"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("show"),3600); }
function sfx(k){ try{ if(typeof SFX==="undefined") return; if(k==="buy"&&SFX.win) SFX.win(); else if(k==="bonk"&&SFX.tap) SFX.tap(); else if(SFX.tap) SFX.tap(); }catch(_){} }
function refresh(){ const b=$("#qbShards"); if(b) b.textContent=fmt(bal); const sb=$("#shopBal"); if(sb) sb.textContent=fmt(bal); if($("#qshop")) renderShop(); const pv=$("#shPv"); if(pv&&pv.dataset.id&&!pv.dataset.done) tryOn(pv.dataset.id,true); }

/* ---------- shop UI (Store page, Moonshard Shop tab) ---------- */
let tab=S.get("shopTab","skin"); if(!TABS.some(([k])=>k===tab&&k!=="cover")) tab="skin";
function preview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pv pv-cover pv-art"><img src="img/book/cover-${k}.webp" alt="" loading="lazy"></div>`;
  if(it.type==="skin") return `<div class="pv pv-skin" data-skin="${k}"><i></i><i></i><i></i></div>`;
  if(it.type==="sleeve") return `<div class="pv pv-sleeve" data-sleeve="${k}">${k==="clear"?"":`<b style="position:absolute;inset:0;background:url(img/book/foil-${k==="foil"?"gold":k}.webp) center/cover;opacity:.9"></b>`}<img src="img/cards/back.jpg" alt="" style="position:relative"><i></i></div>`;
  if(it.type==="title") return `<div class="pv pv-title"><span>${esc(it.id==="ttl-none"?"Lv":it.name.split(" ")[0])}</span></div>`;
  return `<div class="pv pv-flair" data-flair="${k}"><img src="img/icons/lv-1.webp" alt=""></div>`; }
/* big "try it on" previews for the sheet */
const SKINPV={galaxy:{bg:"#04051a",g:"linear-gradient(120deg,#3346ff,#5c8dff 28%,#b98cff 52%,#ff7fd6 66%,#6a5cff 84%,#2d3bff)",c:["#3346ff","#b98cff","#ff7fd6"]},
  blood:{bg:"#14040a",g:"linear-gradient(120deg,#5a0a1c,#c22a4a 30%,#ff6b6b 52%,#ffb38a 66%,#8a1530 84%,#4a0815)",c:["#c22a4a","#ff9a8a","#ff4d6d"]},
  ghost:{bg:"#070b14",g:"linear-gradient(120deg,#5f87a8,#bfe9ff 35%,#ffffff 52%,#cfe0ff 70%,#5f87a8)",c:["#5f87a8","#bfe9ff","#e8f4ff"]},
  toxic:{bg:"#03100a",g:"linear-gradient(120deg,#0f7a3a,#2fbf5a 30%,#b6ff3c 52%,#e9ff8a 66%,#2fbf5a 84%,#0f5a2a)",c:["#0f7a3a","#59ffb0","#b6ff3c"]},
  sunset:{bg:"#120612",g:"linear-gradient(120deg,#6a2a6e,#ff7a59 30%,#ffb36b 52%,#ff6fae 70%,#6a2a6e)",c:["#b8456a","#ffb36b","#ff6fae"]}};
function bigPreview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pvbook"><div class="pvb3"><img src="img/book/cover-${k}.webp" alt="${esc(it.name)} cover"><i class="pvspine"></i><i class="pvpages"></i></div></div>`;
  if(it.type==="skin"){ const p=SKINPV[k]||SKINPV.galaxy;
    return `<div class="pvphone" style="--sbg:${p.bg};--sg:${p.g}"><div class="pvsky"></div><b class="pvlogo">NYTEGAZE</b><div class="pvbar"></div><div class="pvcards">${p.c.map(c=>`<i style="background:${c}"></i>`).join("")}</div><div class="pvnav">${p.c.concat(p.c[1]).map(c=>`<i style="background:${c}"></i>`).join("")}</div></div>`; }
  if(it.type==="sleeve") return `<div class="pvbig pvsl">${preview(it)}</div>`;
  if(it.type==="title"){ const lv=(document.querySelector("#qbLv")||{}).textContent||"1";
    const li=document.querySelector("#qbLvImg"); return `<div class="pvplate"><img src="${li&&li.getAttribute("src")||"img/icons/lv-1.webp"}" alt=""><div><small>Level ${esc(lv)}</small><b>${esc(it.id==="ttl-none"?"Your level title":it.name)}</b><span>Shown on your Quest Book bar</span></div></div>`; }
  const lf=document.querySelector("#qbLvImg"); return `<div class="pvfl" data-flair="${k}"><img src="${lf&&lf.getAttribute("src")||"img/icons/lv-1.webp"}" alt=""></div>`; }
const TYPE_NAME={cover:"Quest Book cover",skin:"App skin",sleeve:"Card sleeves",title:"Title",flair:"Crest flair"};
/* tap a look: preview sheet, nothing is spent until "Buy" */
function tryOn(id,re){ const it=ITEMS.find(x=>x.id===id); if(!it||typeof openSheet!=="function") return;
  const own=isOwned(it), on=equipped(it.type)===it.id, need=it.cost-bal;
  const act=on?`<button class="btn full shgo2" disabled>Equipped ✓</button>`
    :own?`<button class="btn full shgo2" id="shPvEq">Equip</button>`
    :need>0?`<button class="btn full shgo2 short" disabled>Need ${fmt(need)} more <img src="${ICON}" alt="Moonshards"></button>`
    :`<button class="btn full shgo2" id="shPvBuy">Buy for ${fmt(it.cost)} <img src="${ICON}" alt="Moonshards"></button>`;
  const html=`<div class="shpv" id="shPv" data-id="${esc(it.id)}"><div class="shpvk">${TYPE_NAME[it.type]}</div>
    <div class="shpvstage">${bigPreview(it)}<div class="shburst" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i style="--a:${i*36}deg;--d:${(i%3)*.06}s"></i>`).join("")}</div></div>
    <h3 class="shpvn">${esc(it.name)}</h3><p class="shpvd">${esc(it.desc)}</p>
    <div class="shpvbal"><img src="${ICON}" alt="">You have <b>${fmt(bal)}</b>${own?"":` · costs <b>${fmt(it.cost)}</b>`}</div>
    ${act}${need>0&&!own?`<button class="btn ghost full shpvearn" id="shPvEarn">How to earn Moonshards</button>`:""}
    <button class="btn ghost full" id="shPvX">Cancel</button></div>`;
  if(re){ const sh=$("#sheet"); if(sh) sh.innerHTML='<div class="grab"></div>'+html; } else openSheet(html);
  const x=$("#shPvX"); if(x) x.onclick=()=>{ sfx(); closeSheet(); };
  const eq=$("#shPvEq"); if(eq) eq.onclick=()=>{ setEquip(it.type,it.id); sfx(); renderShop(); done(it,false); };
  const bu=$("#shPvBuy"); if(bu) bu.onclick=()=>{ if(buy(it.id,true)) done(it,true); };
  const ea=$("#shPvEarn"); if(ea) ea.onclick=()=>{ closeSheet(); S.set("earnOpen2",true); renderShop(); setTimeout(()=>{ const e2=$("#shearn"); if(e2){ e2.scrollIntoView({behavior:"smooth",block:"start"}); e2.classList.remove("flash"); void e2.offsetWidth; e2.classList.add("flash"); } },60); }; }
function done(it,bought){ const pv=$("#shPv"); if(!pv) return; pv.dataset.done="1"; pv.classList.add("won");
  try{ window.__nqBookSfx&&window.__nqBookSfx.play("sparkle"); }catch(_){} if(bought&&typeof confetti==="function") try{ confetti(50); }catch(_){}
  const a=pv.querySelector(".shgo2"); if(a){ a.disabled=false; a.id="shPvOk"; a.textContent=bought?"Unlocked & equipped ✦":"Equipped ✦"; a.classList.add("ok"); a.onclick=()=>closeSheet(); }
  const x=$("#shPvX"); if(x) x.textContent="Close";
  const b=pv.querySelector(".shpvbal"); if(b) b.innerHTML=`<img src="${ICON}" alt="">${bought?`${esc(it.name)} is yours · <b>${fmt(bal)}</b> left`:`${esc(it.name)} is on`}`; }
/* ---------- how to earn (top of the shop + the HUD Moonshard info) ---------- */
const WAYS=[
  {k:"play",  ic:"music",       t:"Listen to a song",       r:"+1",  per:"per song", cap:"Up to 20 a day"},
  {k:"wall",  ic:"quill",       t:"Post on the fan wall",   r:"+10", per:"per post", cap:"Once a day"},
  {k:"vote",  ic:"scroll",      t:"Vote in the poll",       r:"+5",  per:"per vote", cap:"Up to 3 a day"},
  {k:"wish",  ic:"f-sparkle",   t:"Catch the wishing star", r:"+5",  per:"per star", cap:"Up to 10 a day"},
  {k:"badge", ic:"crest",       t:"Earn a quest badge",     r:"+25", per:"each",     cap:"Once per badge"},
  {k:"arcade",ic:"f-controller",t:"Play Skull Arcade",r:"+1",   per:"per 200 pts", cap:"In Quests: catch Moonshards, dodge skulls · up to 50 a day"}
];
function usedToday(k){ const d=S.get("shardDay",{}); return d.day===today()&&d.c?(d.c[k]||0):0; }
function earnRows(){ return WAYS.map(w=>{
    if(w.soon) return `<li class="ew ewsoon"><img src="img/icons/${w.ic}.webp" alt=""><div class="et"><b>${esc(w.t)}<em>SOON</em></b><small>${esc(w.cap)}</small></div><span class="er"><img class="elk" src="img/icons/lock.webp" alt="Locked"></span></li>`;
    let prog="";
    if(DAILY_CAP[w.k]){ const u=Math.min(usedToday(w.k),DAILY_CAP[w.k]), c=DAILY_CAP[w.k], full=u>=c;
      prog=`<span class="ep${full?" full":""}"><span class="epb"><i style="width:${u/c*100}%"></i></span>${full?"Done today ✓":`${u}/${c} today`}</span>`; }
    else if(w.k==="badge"){ const n=S.get("shardPaid",[]).length; prog=`<span class="ep"><span class="ept">${n} badge${n===1?"":"s"} paid so far</span></span>`; }
    return `<li class="ew"><img src="img/icons/${w.ic}.webp" alt=""><div class="et"><b>${esc(w.t)}</b><small>${esc(w.cap)}</small>${prog}</div><span class="er"><strong>${w.r}<img src="${ICON}" alt=""></strong><i>${esc(w.per)}</i></span></li>`; }).join(""); }
// "How to earn" lives in the one Help guide (the ? by the sound button)
function earnPanel(){ return `<div id="shearn"><button class="shhelp" id="seToggle" type="button"><span class="q">?</span>How to earn Moonshards</button></div>`; }
function earnHTML(){ return `<ul class="selist">${earnRows()}</ul>`; }
function showEarn(){ if(window.NQHELP){ NQHELP.open("moonshards"); return; } S.set("earnOpen2",true);
  if(typeof openStore==="function"){ openStore("shards","#shearn"); return; }
  const on=document.querySelector(".view.on"); if(!(on&&on.id==="v-store")&&typeof go==="function") go("store/shards");
  let n=0; const t=setInterval(()=>{ const el=$("#shearn"); if(el||++n>30){ clearInterval(t); if(el){ if(!el.classList.contains("open")) renderShop(); const e2=$("#shearn"); e2.scrollIntoView({behavior:"smooth",block:"start"}); e2.classList.remove("flash"); void e2.offsetWidth; e2.classList.add("flash"); } } },100); }
function tile(it,e){ const own=isOwned(it), on=e[it.type]===it.id, can=!own&&it.cost<=bal;
  const tag=on?`<span class="shtag eq">Equipped</span>`:own?`<span class="shtag own">Owned</span>`:`<span class="shtag cost${can?" can":""}"><img src="${ICON}" alt="">${fmt(it.cost)}</span>`;
  return `<button type="button" class="shitem${on?" on":""}${own?" own":""}${can?" can":""}" data-pv="${it.id}" aria-label="${esc(it.name)}: try it on">${preview(it)}<b>${esc(it.name)}</b>${tag}</button>`; }
function renderShop(){ const el=$("#qshop"); if(!el) return; const e=equip();
  const row=el.querySelector(".shrow"), sx=row?row.scrollLeft:null;
  const covers=shopList("cover"), list=shopList(tab), n=affordable();
  el.innerHTML=`<div class="shtop"><h3><img class="si h" src="${ICON}" alt="">Moonshard Shop</h3><button type="button" class="shbal" id="shBalBtn" aria-label="Your Moonshards, how to earn more"><img src="${ICON}" alt=""><b id="shopBal">${fmt(bal)}</b></button></div>
    <p class="shaff${n?" yes":""}">${n?`You can afford <b>${n}</b> look${n>1?"s":""} · tap one to try it on`:`Earn Moonshards to unlock looks · tap one to try it on`}</p>
    <div class="shsub">Quest Book covers <i>swipe ›</i></div>
    <div class="shrow">${covers.map(it=>tile(it,e)).join("")}</div>
    <div class="shtabs" role="tablist">${TABS.filter(([k])=>k!=="cover").map(([k,l])=>`<button type="button" role="tab" data-t="${k}" aria-selected="${tab===k}" class="${tab===k?"on":""}">${l}</button>`).join("")}</div>
    <div class="shgrid">${list.map(it=>tile(it,e)).join("")}</div>
    ${earnPanel()}
    <div class="lead shnote">Moonshards buy looks for your app and Quest Book. They can't buy real merch.</div>`;
  const nr=el.querySelector(".shrow"); if(nr){ if(sx!=null) nr.scrollLeft=sx; else { const on=nr.querySelector(".shitem.on"); if(on&&on.offsetLeft>nr.clientWidth*.6) nr.scrollLeft=on.offsetLeft-12; } }
  const openEarn=()=>{ sfx(); if(window.NQHELP) NQHELP.open("moonshards"); else { S.set("earnOpen2",!S.get("earnOpen2",false)); renderShop(); } };
  $("#seToggle").onclick=openEarn;
  $("#shBalBtn").onclick=()=>{ if(!S.get("earnOpen2",false)) openEarn(); const e2=$("#shearn"); if(e2) e2.scrollIntoView({behavior:"smooth",block:"center"}); };
  el.querySelectorAll(".shtabs button").forEach(b=>b.onclick=()=>{ tab=b.dataset.t; S.set("shopTab",tab); sfx(); renderShop(); });
  el.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{ sfx(); tryOn(b.dataset.pv); }); }

/* ---------- styles ---------- */
const css=`
/* app skins: recolor the theme and the sky, stickers keep their own colors */
html[data-skin="blood"]{--pink:#ff4d6d;--cyan:#ff9a8a;--violet:#c22a4a;--blue:#8a1530;--galaxy:linear-gradient(120deg,#5a0a1c,#c22a4a 30%,#ff6b6b 52%,#ffb38a 66%,#8a1530 84%,#4a0815)}
html[data-skin="blood"] #sky{filter:hue-rotate(130deg) saturate(1.3)} html[data-skin="blood"] body{background:#14040a}
html[data-skin="ghost"]{--pink:#e8f4ff;--cyan:#bfe9ff;--violet:#8fb7d9;--blue:#5f87a8;--galaxy:linear-gradient(120deg,#5f87a8,#bfe9ff 35%,#ffffff 52%,#cfe0ff 70%,#5f87a8)}
html[data-skin="ghost"] #sky{filter:saturate(.25) brightness(1.15)} html[data-skin="ghost"] body{background:#070b14}
html[data-skin="toxic"]{--pink:#b6ff3c;--cyan:#59ffb0;--violet:#2fbf5a;--blue:#0f7a3a;--galaxy:linear-gradient(120deg,#0f7a3a,#2fbf5a 30%,#b6ff3c 52%,#e9ff8a 66%,#2fbf5a 84%,#0f5a2a)}
html[data-skin="toxic"] #sky{filter:hue-rotate(-120deg) saturate(1.2)} html[data-skin="toxic"] body{background:#03100a}
html[data-skin="sunset"]{--pink:#ff6fae;--cyan:#ffb36b;--violet:#ff7a59;--blue:#b8456a;--galaxy:linear-gradient(120deg,#6a2a6e,#ff7a59 30%,#ffb36b 52%,#ff6fae 70%,#6a2a6e)}
html[data-skin="sunset"] #sky{filter:hue-rotate(70deg) saturate(1.3)} html[data-skin="sunset"] body{background:#120612}
/* crest flair */
html[data-flair="ember"] .lvc img,html[data-flair="ember"] .lvc2 img{filter:drop-shadow(0 0 8px #ff7a2a) drop-shadow(0 0 3px #ffb36b)!important}
html[data-flair="frost"] .lvc img,html[data-flair="frost"] .lvc2 img{filter:drop-shadow(0 0 8px #6fd8ff) drop-shadow(0 0 3px #e0f7ff)!important}
html[data-flair="venom"] .lvc img,html[data-flair="venom"] .lvc2 img{filter:drop-shadow(0 0 8px #7dff3c) drop-shadow(0 0 3px #d8ff8a)!important}
/* HUD + shop */
#qhudbar .st.msh span{color:#e3cbff}
/* how to earn panel */
.shearn{scroll-margin-top:150px;margin:10px 0 14px;padding:12px;border-radius:14px;border:2px solid rgba(255,226,138,.55);background:linear-gradient(160deg,rgba(60,36,120,.55),rgba(14,10,44,.75));box-shadow:0 0 18px -8px rgba(255,226,138,.6)}
.shearn.flash{animation:seflash 1.4s ease-out}@keyframes seflash{0%,40%{box-shadow:0 0 0 3px #ffe28a,0 0 30px rgba(255,226,138,.9)}}
.sebal{display:flex;align-items:center;justify-content:center;gap:10px;padding:2px 0 10px;border-bottom:1.5px dashed rgba(255,226,138,.35)}
.sebal>img{width:52px;height:52px;margin:-6px 0;filter:drop-shadow(0 0 8px rgba(185,140,255,.7))}
.sebal b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:36px;line-height:1;color:#fff;text-shadow:0 0 12px rgba(185,140,255,.9)}
.sebal span{display:block;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#e3cbff;margin-top:2px}
.sehead{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:10px 2px 6px;text-align:left}
.sehead span{font-family:'Metal Mania',cursive;font-size:21px;line-height:1.1;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.5)}
.sehead i{flex:none;font-style:normal;font-size:12px;font-weight:800;color:#1a1030;background:#ffe28a;border-radius:8px;padding:4px 10px;box-shadow:0 2px 0 #6a4a10}
.selist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.selist[hidden]{display:none}
.ew{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 8px;border-radius:11px;border:1.5px dashed rgba(217,184,255,.38);background:rgba(10,8,34,.55);text-align:left}
.ew>img{width:46px;height:46px;flex:none}
.ew .et{flex:1;min-width:0}
.ew .et b{display:block;font-size:15.5px;line-height:1.2;color:#fff}
.ew .et small{display:block;font-size:13px;line-height:1.3;color:#d6ccf5;margin-top:1px}
.ew .ep{display:flex;align-items:center;gap:7px;margin-top:5px;font-size:12px;font-weight:800;color:#e3cbff}
.ew .epb{flex:0 0 64px;height:6px;border-radius:9px;background:rgba(255,255,255,.13);overflow:hidden}
.ew .epb i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#b98cff,#ffe28a)}
.ew .ep.full{color:#9dffd0}.ew .ep.full .epb i{background:#9dffd0}
.ew .ept{font-weight:700;color:#d6ccf5}
.ew .er{flex:none;display:flex;flex-direction:column;align-items:flex-end;text-align:right;min-width:58px}
.ew .er strong{display:flex;align-items:center;gap:1px;font-size:22px;font-weight:900;line-height:1;color:#ffe28a;text-shadow:0 0 8px rgba(255,190,90,.5)}
.ew .er strong img{width:26px;height:26px;margin:-4px -3px -4px 0}
.ew .er i{font-style:normal;font-size:11.5px;font-weight:700;color:#d6ccf5;margin-top:2px;line-height:1.15}
.ew.ewsoon{opacity:.72;border-color:rgba(255,255,255,.25);background:rgba(255,255,255,.03)}
.ew.ewsoon>img{filter:grayscale(.6)}
.ew.ewsoon em{display:inline-block;vertical-align:2px;margin-left:7px;font-style:normal;font-size:10px;font-weight:900;letter-spacing:.08em;color:#1a1030;background:#9dffd0;border-radius:6px;padding:2px 6px;transform:rotate(-3deg)}
.ew .er .elk{width:34px;height:34px;opacity:.85}
@media (max-width:370px){.ew{gap:8px;padding:7px 8px 7px 6px}.ew>img{width:40px;height:40px}.ew .et b{font-size:14.5px}.ew .et small{font-size:12.5px}.ew .er{min-width:50px}.ew .er strong{font-size:20px}.ew .epb{flex-basis:48px}}
.qmodal .selist{margin:10px 0 14px;max-height:52vh;overflow:auto}
.shtabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -2px 10px;padding:2px}
.shtabs::-webkit-scrollbar{display:none}
.shtabs button{flex:none;padding:7px 11px;border-radius:9px;font-size:12px;font-weight:800;letter-spacing:.04em;color:var(--dim);border:1.5px dashed rgba(217,184,255,.35)}
.shtabs button.on{color:#1a1030;background:#d9b8ff;border-style:solid;border-color:#34162a;box-shadow:0 2px 0 #34162a;transform:rotate(-1deg)}
.shgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.shitem{position:relative;display:flex;flex-direction:column;gap:4px;padding:10px;border-radius:10px;border:1.5px dashed rgba(217,184,255,.3);background:rgba(255,255,255,.025);text-align:left}
.shitem.on{border-style:solid;border-color:#d9b8ff;box-shadow:0 0 14px -4px #b98cff}
.shitem b{font-size:13px;line-height:1.2}.shitem small{font-size:11px;color:var(--dim);line-height:1.3;flex:1}
.shbtn{margin-top:4px;padding:7px;border-radius:8px;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:4px;background:rgba(217,184,255,.14);color:#e9dcff;border:1px solid rgba(217,184,255,.4)}
.shbtn img{width:20px;height:20px;margin:-4px 0}
.shbtn.buy{background:#d9b8ff;color:#1a1030;border-color:#34162a;box-shadow:0 2px 0 #34162a}.shbtn.buy.short{background:#3a2f63;color:#e6dcff;border-color:#6b5a9e;box-shadow:0 2px 0 #1a1030}
/* all five shop tabs stay visible (wrap instead of scrolling off), with bigger tap areas */
.shtabs{flex-wrap:wrap;overflow:visible;row-gap:7px}
.shtabs button{padding:9px 12px;position:relative}.shtabs button::before{content:"";position:absolute;inset:-4px -3px}
.shbtn{min-height:36px;position:relative}.shbtn::before{content:"";position:absolute;inset:-4px 0}
.shbtn.eq{background:none;color:#9dffd0;border-color:rgba(157,255,208,.5)}
/* previews */
.pv{height:74px;border-radius:8px;position:relative;overflow:hidden;display:grid;place-items:center;background:#0b0a26}
.pv-art{height:auto;aspect-ratio:2/3;background:#05040f}.pv-art img{width:100%;height:100%;object-fit:cover;display:block}
.pv-cover i{width:48px;height:62px;border-radius:3px 7px 7px 3px;box-shadow:inset 4px 0 0 rgba(0,0,0,.35),0 3px 8px rgba(0,0,0,.6)}
.pv-cover[data-cover="midnight"] i{background:linear-gradient(150deg,#3a2a8a,#14104a)}
.pv-cover[data-cover="blood"] i{background:linear-gradient(150deg,#8a1530,#2a0410);outline:2px solid #c9ccd6;outline-offset:-5px}
.pv-cover[data-cover="bone"] i{background:linear-gradient(150deg,#efe6d2,#b9ab8c);outline:2px solid #b07a2a;outline-offset:-5px}
.pv-cover[data-cover="neon"] i{background:#07060f;box-shadow:0 0 0 2px #3dffb0,0 0 14px #3dffb0,inset 0 0 12px #ff3df2}
.pv-cover[data-cover="gold"] i{background:linear-gradient(150deg,#ffe28a,#b8862a 55%,#6a4a10)}
.pv-skin{display:flex;gap:4px}.pv-skin i{width:16px;height:46px;border-radius:5px}
.pv-skin[data-skin="galaxy"] i:nth-child(1){background:#3346ff}.pv-skin[data-skin="galaxy"] i:nth-child(2){background:#b98cff}.pv-skin[data-skin="galaxy"] i:nth-child(3){background:#ff7fd6}
.pv-skin[data-skin="blood"] i:nth-child(1){background:#5a0a1c}.pv-skin[data-skin="blood"] i:nth-child(2){background:#c22a4a}.pv-skin[data-skin="blood"] i:nth-child(3){background:#ffb38a}
.pv-skin[data-skin="ghost"] i:nth-child(1){background:#5f87a8}.pv-skin[data-skin="ghost"] i:nth-child(2){background:#bfe9ff}.pv-skin[data-skin="ghost"] i:nth-child(3){background:#fff}
.pv-skin[data-skin="toxic"] i:nth-child(1){background:#0f7a3a}.pv-skin[data-skin="toxic"] i:nth-child(2){background:#2fbf5a}.pv-skin[data-skin="toxic"] i:nth-child(3){background:#b6ff3c}
.pv-skin[data-skin="sunset"] i:nth-child(1){background:#6a2a6e}.pv-skin[data-skin="sunset"] i:nth-child(2){background:#ff7a59}.pv-skin[data-skin="sunset"] i:nth-child(3){background:#ffb36b}
.pv-sleeve img{width:44px;height:62px;object-fit:cover;border-radius:4px}
.pv-sleeve i{position:absolute;left:50%;top:50%;width:52px;height:70px;transform:translate(-50%,-50%);border-radius:5px;border:1.5px solid rgba(255,255,255,.5);background:linear-gradient(120deg,rgba(255,255,255,.28),transparent 40%)}
.pv-sleeve[data-sleeve="foil"] i{border-color:#ffd36e;background:linear-gradient(120deg,rgba(255,226,138,.5),transparent 35%,rgba(255,200,90,.3) 70%,transparent);box-shadow:0 0 10px rgba(255,210,110,.6)}
.pv-sleeve[data-sleeve="holo"] i{border-color:#fff;background:linear-gradient(120deg,rgba(255,80,200,.35),rgba(80,200,255,.35),rgba(120,255,140,.35),rgba(255,230,90,.35))}
.pv-sleeve[data-sleeve="glitch"] i{border-color:#3dffb0;box-shadow:3px 0 0 rgba(255,61,242,.7),-3px 0 0 rgba(61,255,176,.7);animation:shglitch 1.4s steps(2) infinite}
@keyframes shglitch{50%{transform:translate(-48%,-50%) skewX(4deg)}}
.pv-title span{font-family:'Metal Mania',cursive;font-size:22px;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.6)}
.pv-flair img{width:52px;height:52px}
.pv-flair[data-flair="ember"] img{filter:drop-shadow(0 0 8px #ff7a2a)}.pv-flair[data-flair="frost"] img{filter:drop-shadow(0 0 8px #6fd8ff)}.pv-flair[data-flair="venom"] img{filter:drop-shadow(0 0 8px #7dff3c)}
`;
const css2=`
/* shop layout: looks first */
#qshop .shtop{display:flex;align-items:center;justify-content:space-between;gap:10px}
#qshop .shtop h3{margin:0;white-space:nowrap;font-size:clamp(20px,6.6vw,26px)}
.shbal{display:flex;align-items:center;gap:2px;min-height:44px;padding:4px 12px 4px 6px;border-radius:999px;border:2px solid #ffe28a;background:linear-gradient(160deg,#3c2478,#140c3a);box-shadow:0 2px 0 #6a4a10,0 0 14px -4px rgba(255,226,138,.7)}
.shbal img{width:34px;height:34px;margin:-4px 0}.shbal b{font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;color:#fff;text-shadow:0 0 10px rgba(185,140,255,.9)}
.shaff{margin:8px 2px 10px;font-size:14px;line-height:1.35;color:#d6ccf5}.shaff b{color:#ffe28a;font-size:16px}.shaff.yes{color:#fff}
.shsub{display:flex;justify-content:space-between;align-items:baseline;margin:0 2px 6px;font-family:'Metal Mania',cursive;font-size:19px;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.45)}
.shsub i{font-family:Archivo,sans-serif;font-style:normal;font-size:12px;font-weight:800;color:#d6ccf5;letter-spacing:.04em}
.shrow{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin:0 -14px 14px;padding:4px 14px 10px;scroll-padding:0 14px}
.shrow::-webkit-scrollbar{display:none}
.shrow .shitem{flex:0 0 38%;max-width:150px;scroll-snap-align:start}
button.shitem{font:inherit;color:inherit;cursor:pointer;min-height:44px;transition:transform .15s}
button.shitem:active{transform:scale(.97)}
.shitem.can{border-color:rgba(255,226,138,.6)}
.shitem .pv-art{border-radius:4px 9px 9px 4px;box-shadow:inset 5px 0 0 rgba(0,0,0,.35),0 4px 10px rgba(0,0,0,.55)}
.shitem b{font-size:13px}
.shtag{align-self:flex-start;display:inline-flex;align-items:center;gap:2px;margin-top:2px;padding:3px 8px;border-radius:8px;font-size:12px;font-weight:800;line-height:1.2;background:#3a2f63;color:#e6dcff;border:1px solid #6b5a9e}
.shtag img{width:20px;height:20px;margin:-4px 0 -4px -3px}
.shtag.can{background:#ffe28a;color:#1a1030;border-color:#6a4a10;box-shadow:0 2px 0 #6a4a10}
.shtag.eq{background:none;color:#9dffd0;border-color:rgba(157,255,208,.55)}
.shtag.own{background:none;color:#d9b8ff;border-color:rgba(217,184,255,.5)}
#qshop .shtabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
#qshop .shtabs button{min-height:46px;padding:4px 4px;font-size:12.5px;line-height:1.15;text-align:center;letter-spacing:.02em}
.shhelp{display:flex;align-items:center;gap:8px;min-height:44px;margin:16px auto 8px;padding:0 16px;border-radius:99px;border:1px solid rgba(255,226,138,.4);background:rgba(12,8,38,.55);color:#ffe28a;font:inherit;font-weight:800;font-size:13.5px;cursor:pointer}
.shhelp .q{width:22px;height:22px;display:grid;place-items:center;border-radius:50%;background:#ffe28a;color:#1a1030;font-weight:900;font-size:13px}
#shearn{text-align:center}#shearn .shhelp{display:inline-flex}
.shearn{margin:18px 0 10px}.shearn .sehead{min-height:44px;padding:4px 2px}
.shearn:not(.open){padding:6px 12px}
.shnote{font-size:12px;margin-top:8px}
/* earn toast */
#shToast{position:fixed;top:calc(14px + var(--safe-t,0px));left:50%;width:max-content;transform:translateX(-50%) translateY(-140px);z-index:31;display:flex;align-items:center;gap:6px;min-height:48px;max-width:92%;padding:6px 8px 6px 16px;border-radius:999px;background:linear-gradient(160deg,#2a1a5e,#0b0e36);border:2px solid #ffe28a;box-shadow:0 3px 0 #6a4a10,0 0 26px -4px rgba(255,226,138,.7);color:#fff;font:inherit;transition:transform .35s cubic-bezier(.2,.8,.2,1);cursor:pointer}
#shToast.show{transform:translateX(-50%) translateY(0)}
#shToast b{font-family:'Metal Mania',cursive;font-weight:400;font-size:22px;color:#ffe28a}
#shToast img{width:30px;height:30px;margin:-6px -2px}
#shToast small{font-size:12px;color:#d6ccf5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}
#shToast .sgo{flex:none;margin-left:4px;padding:8px 12px;border-radius:999px;background:#ffe28a;color:#1a1030;font-size:13px;font-weight:900}
/* try-it-on sheet */
.shpv{text-align:center}
.shpvk{font-size:11px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#d9b8ff}
.shpvstage{position:relative;display:grid;place-items:center;min-height:120px;margin:8px 0 6px}
.shpvn{font-family:'Metal Mania',cursive;font-weight:400;font-size:28px;line-height:1.1;margin:4px 0 4px;color:#ffe28a;text-shadow:0 0 12px rgba(255,190,90,.5)}
.shpvd{margin:0 8px 10px;font-size:14px;line-height:1.4;color:#d6ccf5}
.shpvbal{display:flex;align-items:center;justify-content:center;gap:4px;margin:0 0 12px;font-size:13px;color:#d6ccf5}.shpvbal b{color:#fff}.shpvbal img{width:26px;height:26px;margin:-6px 0}
.shpv .btn{min-height:48px;margin-bottom:8px;display:flex;align-items:center;justify-content:center;gap:6px}
.shpv .shgo2{background:#ffe28a;color:#1a1030;border:2px solid #6a4a10;box-shadow:0 3px 0 #6a4a10;font-weight:900;font-size:16px}
.shpv .shgo2 img{width:28px;height:28px;margin:-6px -4px -6px 0}
.shpv .shgo2[disabled]{background:#3a2f63;color:#e6dcff;border-color:#6b5a9e;box-shadow:0 2px 0 #1a1030;opacity:1}
.shpv .shgo2.ok{background:#9dffd0;border-color:#1f6a4a;box-shadow:0 3px 0 #1f6a4a}
.shpvearn{font-size:14px}
.pvbook{perspective:700px;width:46%;max-width:180px}
.pvb3{position:relative;aspect-ratio:2/3;transform:rotateY(-14deg) rotateX(3deg);transform-style:preserve-3d;border-radius:4px 10px 10px 4px;box-shadow:14px 16px 26px rgba(0,0,0,.7),0 0 30px -6px rgba(185,140,255,.6);animation:pvfloat 3.2s ease-in-out infinite}
.pvb3 img{width:100%;height:100%;object-fit:cover;display:block;border-radius:4px 10px 10px 4px}
.pvspine{position:absolute;left:0;top:0;bottom:0;width:11%;border-radius:4px 0 0 4px;background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(255,255,255,.12) 60%,rgba(0,0,0,.25))}
.pvpages{position:absolute;right:-7px;top:4px;bottom:4px;width:7px;border-radius:0 3px 3px 0;background:repeating-linear-gradient(180deg,#efe6d2 0 2px,#c9bda0 2px 3px);transform:rotateY(60deg);transform-origin:left}
@keyframes pvfloat{50%{transform:rotateY(-8deg) rotateX(1deg) translateY(-5px)}}
.pvphone{position:relative;width:128px;height:220px;border-radius:22px;border:3px solid #2a2450;background:var(--sbg);overflow:hidden;box-shadow:0 10px 24px rgba(0,0,0,.6),0 0 0 2px #ffe28a}
.pvsky{position:absolute;inset:0;background:radial-gradient(1.5px 1.5px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 70% 18%,#fff,transparent),radial-gradient(1.5px 1.5px at 55% 60%,#fff,transparent),radial-gradient(1px 1px at 30% 78%,#fff,transparent),var(--sg);opacity:.55}
.pvlogo{position:relative;display:block;margin-top:18px;font-family:'Metal Mania',cursive;font-weight:400;font-size:16px;background:var(--sg);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 6px rgba(255,255,255,.35))}
.pvbar{position:relative;height:8px;margin:12px 16px 0;border-radius:6px;background:var(--sg)}
.pvcards{position:relative;display:flex;justify-content:center;gap:6px;margin-top:14px}.pvcards i{width:28px;height:40px;border-radius:5px;box-shadow:0 0 10px -2px currentColor}
.pvnav{position:absolute;left:8px;right:8px;bottom:8px;display:flex;justify-content:space-around;padding:6px;border-radius:12px;background:rgba(0,0,0,.45)}.pvnav i{width:12px;height:12px;border-radius:50%}
.pvbig{transform:scale(2.2);margin:50px 0}.pvbig .pv{background:none;width:80px}
.pvfl{padding:16px}.pvfl img{width:120px;height:120px}.pvfl[data-flair="ember"] img{filter:drop-shadow(0 0 14px #ff7a2a) drop-shadow(0 0 4px #ffb36b)}.pvfl[data-flair="frost"] img{filter:drop-shadow(0 0 14px #6fd8ff) drop-shadow(0 0 4px #e0f7ff)}.pvfl[data-flair="venom"] img{filter:drop-shadow(0 0 14px #7dff3c) drop-shadow(0 0 4px #d8ff8a)}
.pvplate{display:flex;align-items:center;gap:10px;padding:10px 16px 10px 10px;border-radius:16px;border:2px solid #ffe28a;background:linear-gradient(160deg,#3c2478,#140c3a);box-shadow:0 3px 0 #6a4a10;text-align:left}
.pvplate img{width:58px;height:58px}.pvplate small{display:block;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#d9b8ff}
.pvplate b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:24px;color:#ffe28a;line-height:1.1}.pvplate span{display:block;font-size:11px;color:#d6ccf5}
.shburst{position:absolute;left:50%;top:50%;pointer-events:none}
.shburst i{position:absolute;width:12px;height:12px;margin:-6px;opacity:0;background:#ffe28a;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.shpv.won .shburst i{animation:shb .9s ease-out var(--d) forwards}
@keyframes shb{0%{opacity:1;transform:rotate(var(--a)) translateY(0) scale(.4)}100%{opacity:0;transform:rotate(var(--a)) translateY(-120px) scale(1.3)}}
.shpv.won .shpvstage>div:first-child{animation:shpop .5s cubic-bezier(.2,1.6,.4,1)}
@keyframes shpop{40%{transform:scale(1.08)}}
.shpv.won .pvbig{animation:none}
`;
const st=document.createElement("style"); st.textContent=css+css2; document.head.appendChild(st);

/* ---------- God mode (secret: tap the header logo 5 times) ---------- */
const GOD_MAX=999999;
function god(on){
  if(on){ if(!S.get("godBackup",null)) S.set("godBackup",{bal,owned:owned(),equip:S.get("shardEquip",{})}); bal=GOD_MAX; S.set("shards",bal); }
  else { const b=S.get("godBackup",null); if(b){ bal=b.bal||0; S.set("shards",bal); S.set("shardOwned",b.owned||[]); S.set("shardEquip",b.equip||{}); } S.set("godBackup",null); }
  apply(); refresh(); }
function godFill(){ bal=GOD_MAX; S.set("shards",bal); refresh(); }
function godUnlock(){ S.set("shardOwned",ITEMS.map(i=>i.id)); refresh(); }
/* ---------- optional cloud backup ("Save my progress" in quest.js): plain data in, plain data out. God mode values never leave the phone. ---------- */
function snapshot(){ const g=S.get("godBackup",null); const b=g?{bal:g.bal||0,owned:g.owned||[],equip:g.equip||{}}:{bal,owned:owned(),equip:S.get("shardEquip",{})};
  return {v:1,bal:Math.max(0,Math.min(GOD_MAX-1,b.bal|0)),owned:[...new Set(b.owned||[])],equip:b.equip||{},paid:S.get("shardPaid",[])}; }
function restore(o){ if(!o||typeof o!=="object") return; const ids=new Set(ITEMS.map(i=>i.id));
  const nb=Math.max(0,Math.min(GOD_MAX-1,Math.floor(+o.bal||0))), ow=(Array.isArray(o.owned)?o.owned:[]).filter(x=>ids.has(x)), eq={};
  if(o.equip&&typeof o.equip==="object") for(const k of Object.keys(DEFAULTS)){ const v=o.equip[k]; if(typeof v==="string"&&ids.has(v)) eq[k]=v; }
  if(Array.isArray(o.paid)) S.set("shardPaid",[...new Set(S.get("shardPaid",[]).concat(o.paid.filter(x=>typeof x==="string")))]);
  if(S.get("godBackup",null)){ S.set("godBackup",{bal:nb,owned:ow,equip:eq}); return; }
  bal=nb; S.set("shards",bal); S.set("shardOwned",ow); S.set("shardEquip",eq); apply(); refresh(); }
/* Skull Arcade payouts: capped per call (arcade.js also caps 15 a round, 50 a day) */
function award(n,why){ n=Math.max(0,Math.min(50,n|0)); if(n) bump(n,why||"Skull Arcade"); }
window.SHARDS={ award, affordable, tryOn, god, godFill, godUnlock, earn, syncBadges, renderShop, earnHTML, showEarn, apply, title, equipped, balance:()=>bal, icon:ICON, ITEMS, snapshot, restore };
apply(); renderShop();
})();

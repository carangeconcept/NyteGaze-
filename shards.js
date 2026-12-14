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
  if(!silent) note(`+${n} Moonshard${n>1?"s":""}${why?" · "+why:""}`);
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
function buy(id){ const it=ITEMS.find(x=>x.id===id); if(!it||isOwned(it)) return;
  if(bal<it.cost){ note(`You need ${fmt(it.cost-bal)} more Moonshards`); sfx("bonk"); return; }
  bal-=it.cost; S.set("shards",bal); S.set("shardOwned",owned().concat(id)); setEquip(it.type,id); sfx("buy");
  note(`${it.name} unlocked and equipped ✦`); refresh(); }

/* ---------- apply cosmetics ---------- */
function apply(){ const e=equip(), root=document.documentElement;
  root.dataset.skin=e.skin.replace("skin-",""); root.dataset.flair=e.flair.replace("fl-","");
  document.querySelectorAll(".qbook").forEach(b=>{ b.dataset.cover=e.cover.replace("cov-",""); b.dataset.sleeve=e.sleeve.replace("slv-",""); const c=b.querySelector(".qcover.painted"); if(c){ c.style.setProperty("--cov",`url(img/book/cover-${e.cover.replace("cov-","")}.webp)`); window.__nqPrepOpenArt&&window.__nqPrepOpenArt(); } });
  if(window.QUEST&&QUEST.refreshBar) try{ QUEST.refreshBar(); }catch(_){} }
function title(){ const e=equip(); if(e.title==="ttl-none") return null; const it=ITEMS.find(x=>x.id===e.title); return it?it.name:null; }

/* ---------- small helpers ---------- */
function note(t){ if(typeof toast==="function") toast(t); }
function sfx(k){ try{ if(typeof SFX==="undefined") return; if(k==="buy"&&SFX.win) SFX.win(); else if(k==="bonk"&&SFX.tap) SFX.tap(); else if(SFX.tap) SFX.tap(); }catch(_){} }
function refresh(){ const b=$("#qbShards"); if(b) b.textContent=fmt(bal); const sb=$("#shopBal"); if(sb) sb.textContent=fmt(bal); if($("#qshop")) renderShop(); }

/* ---------- shop UI (Store page, Moonshard Shop tab) ---------- */
let tab=S.get("shopTab","cover");
function preview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pv pv-cover pv-art"><img src="img/book/cover-${k}.webp" alt="" loading="lazy" onerror="this.closest('.shitem')&&this.closest('.shitem').remove()"></div>`;
  if(it.type==="skin") return `<div class="pv pv-skin" data-skin="${k}"><i></i><i></i><i></i></div>`;
  if(it.type==="sleeve") return `<div class="pv pv-sleeve" data-sleeve="${k}">${k==="clear"?"":`<b style="position:absolute;inset:0;background:url(img/book/foil-${k==="foil"?"gold":k}.webp) center/cover;opacity:.9"></b>`}<img src="img/cards/back.jpg" alt="" style="position:relative"><i></i></div>`;
  if(it.type==="title") return `<div class="pv pv-title"><span>${esc(it.id==="ttl-none"?"Lv":it.name.split(" ")[0])}</span></div>`;
  return `<div class="pv pv-flair" data-flair="${k}"><img src="img/icons/lv-1.webp" alt=""></div>`; }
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
function earnPanel(){ const open=S.get("earnOpen",true);
  return `<div class="shearn${open?" open":""}" id="shearn">
    <div class="sebal"><img src="${ICON}" alt=""><div><b id="shopBal">${fmt(bal)}</b><span>Moonshards</span></div></div>
    <button class="sehead" id="seToggle" aria-expanded="${open}"><span>How to earn Moonshards</span><i>${open?"Hide":"Show"}</i></button>
    <ul class="selist"${open?"":" hidden"}>${earnRows()}</ul></div>`; }
function earnHTML(){ return `<ul class="selist">${earnRows()}</ul>`; }
function showEarn(){ S.set("earnOpen",true);
  if(typeof openStore==="function"){ openStore("shards","#shearn"); return; }
  const on=document.querySelector(".view.on"); if(!(on&&on.id==="v-store")&&typeof go==="function") go("store/shards");
  let n=0; const t=setInterval(()=>{ const el=$("#shearn"); if(el||++n>30){ clearInterval(t); if(el){ if(!el.classList.contains("open")) renderShop(); const e2=$("#shearn"); e2.scrollIntoView({behavior:"smooth",block:"start"}); e2.classList.remove("flash"); void e2.offsetWidth; e2.classList.add("flash"); } } },100); }
function renderShop(){ const el=$("#qshop"); if(!el) return; const e=equip();
  const list=ITEMS.filter(i=>i.type===tab&&(i.type!=="cover"||ART_COVERS.includes(i.id))); /* only covers whose art exists */
  el.innerHTML=`<h3><img class="si h" src="${ICON}" alt="">Moonshard Shop</h3>
    <div class="lead">Moonshards buy looks for your app and Quest Book. They can't buy real merch.</div>
    ${earnPanel()}
    <div class="shtabs">${TABS.map(([k,l])=>`<button data-t="${k}" class="${tab===k?"on":""}">${l}</button>`).join("")}</div>
    <div class="shgrid">${list.map(it=>{ const own=isOwned(it), on=e[it.type]===it.id;
      return `<div class="shitem ${on?"on":""} ${own?"own":""}">${preview(it)}<b>${esc(it.name)}</b><small>${esc(it.desc)}</small>
        ${on?`<span class="shbtn eq">Equipped</span>`:own?`<button class="shbtn" data-eq="${it.id}">Equip</button>`:`<button class="shbtn buy ${bal>=it.cost?"":"short"}" data-buy="${it.id}"><img src="${ICON}" alt="">${fmt(it.cost)}</button>`}</div>`; }).join("")}</div>`;
  $("#seToggle").onclick=()=>{ S.set("earnOpen",!S.get("earnOpen",true)); sfx(); renderShop(); };
  el.querySelectorAll(".shtabs button").forEach(b=>b.onclick=()=>{ tab=b.dataset.t; S.set("shopTab",tab); sfx(); renderShop(); });
  el.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>buy(b.dataset.buy));
  el.querySelectorAll("[data-eq]").forEach(b=>b.onclick=()=>{ const it=ITEMS.find(x=>x.id===b.dataset.eq); setEquip(it.type,it.id); sfx(); note(`${it.name} equipped`); renderShop(); }); }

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
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);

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
window.SHARDS={ award, god, godFill, godUnlock, earn, syncBadges, renderShop, earnHTML, showEarn, apply, title, equipped, balance:()=>bal, icon:ICON, ITEMS, snapshot, restore };
apply(); renderShop();
})();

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
  {id:"ttl-none",type:"title",name:"Your level title",cost:0,desc:"Show the title for your level.",look:"lvl"},
  {id:"ttl-pit",type:"title",name:"Pit Dweller",cost:80,desc:"Front and center, every show.",look:"ember",ic:"img/icons/f-flame.webp"},
  {id:"ttl-moon",type:"title",name:"Moon Chaser",cost:120,desc:"Always after the next show.",look:"frost",ic:"img/icons/f-moon.webp"},
  {id:"ttl-barefoot",type:"title",name:"Barefoot Legend",cost:150,desc:"Grounded. Comfortable. Iconic.",look:"foil",ic:"img/icons/f-foot.webp"},
  {id:"ttl-void",type:"title",name:"Void Walker",cost:200,desc:"Seen things in the dark.",look:"void",ic:"img/icons/f-cape.webp"},
  {id:"ttl-owl",type:"title",name:"Night Owl Royalty",cost:250,desc:"Rules the 2 AM hours.",look:"neon",ic:"img/badges/owl.webp"},
  {id:"fl-none",type:"flair",name:"No flair",cost:0,desc:"A plain level crest."},
  {id:"fl-ember",type:"flair",name:"Ember Crest",cost:100,desc:"Your crest burns orange."},
  {id:"fl-frost",type:"flair",name:"Frost Crest",cost:100,desc:"Your crest glows icy blue."},
  {id:"fl-venom",type:"flair",name:"Venom Crest",cost:100,desc:"Your crest drips green."}
];
const TABS=[["cover","Book covers"],["skin","App skins"],["sleeve","Card sleeves"],["title","Titles"],["flair","Crest flair"]];
/* shop rows: each look type gets its own headed, swipeable row with a sticker icon */
const CATS=[
  {k:"cover", name:"Book covers", ic:"img/icons/u-book.webp", sub:"Dress your Quest Book"},
  {k:"skin",  name:"App skins",   ic:"img/icons/phone.webp",  sub:"Recolor the whole app"},
  {k:"sleeve",name:"Card sleeves",ic:"img/icons/card.webp",   sub:"Every card in your book"},
  {k:"title", name:"Titles",      ic:"img/icons/scroll.webp", sub:"Your name on the top panel"},
  {k:"flair", name:"Crest flair", ic:"img/icons/crest.webp",  sub:"A glow for your level crest"}];
/* app skins: ONE palette per skin. The real app CSS (below) and the shop's phone mock are both built
   from this, so the preview is exactly what the skin does: theme colors, page color, sky filter. */
const SKINS={
  galaxy:{bg:"#04051a",sky:"none",pink:"#ff6fd8",cyan:"#7cc4ff",violet:"#8b62ff",blue:"#4257ff",
    galaxy:"linear-gradient(120deg,#3346ff 0%,#5c8dff 28%,#b98cff 52%,#ff7fd6 66%,#6a5cff 84%,#2d3bff 100%)"},
  blood:{bg:"#14040a",sky:"hue-rotate(130deg) saturate(1.3)",pink:"#ff4d6d",cyan:"#ff9a8a",violet:"#c22a4a",blue:"#8a1530",
    galaxy:"linear-gradient(120deg,#5a0a1c,#c22a4a 30%,#ff6b6b 52%,#ffb38a 66%,#8a1530 84%,#4a0815)"},
  ghost:{bg:"#070b14",sky:"saturate(.25) brightness(1.15)",pink:"#e8f4ff",cyan:"#bfe9ff",violet:"#8fb7d9",blue:"#5f87a8",
    galaxy:"linear-gradient(120deg,#5f87a8,#bfe9ff 35%,#ffffff 52%,#cfe0ff 70%,#5f87a8)"},
  toxic:{bg:"#03100a",sky:"hue-rotate(-120deg) saturate(1.2)",pink:"#b6ff3c",cyan:"#59ffb0",violet:"#2fbf5a",blue:"#0f7a3a",
    galaxy:"linear-gradient(120deg,#0f7a3a,#2fbf5a 30%,#b6ff3c 52%,#e9ff8a 66%,#2fbf5a 84%,#0f5a2a)"},
  sunset:{bg:"#120612",sky:"hue-rotate(70deg) saturate(1.3)",pink:"#ff6fae",cyan:"#ffb36b",violet:"#ff7a59",blue:"#b8456a",
    galaxy:"linear-gradient(120deg,#6a2a6e,#ff7a59 30%,#ffb36b 52%,#ff6fae 70%,#6a2a6e)"}};
const skinVars=p=>`--pink:${p.pink};--cyan:${p.cyan};--violet:${p.violet};--blue:${p.blue};--galaxy:${p.galaxy}`;
function skinCSS(){ return Object.keys(SKINS).filter(k=>k!=="galaxy").map(k=>{ const p=SKINS[k], h=`html[data-skin="${k}"]`;
  return `${h}{${skinVars(p)}}${h} #sky{filter:${p.sky}}${h} body{background:${p.bg}}${h}[data-view="quest"] #app::before{filter:${p.sky}}`; }).join("\n"); }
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
let liveSkin=null; /* "try it live": a skin shown for 10 seconds, never saved */
function apply(){ const e=equip(), root=document.documentElement;
  root.dataset.skin=liveSkin||e.skin.replace("skin-",""); root.dataset.flair=e.flair.replace("fl-","");
  const ts=titleStyle(); if(ts) root.dataset.ttl=ts.cls; else delete root.dataset.ttl;
  document.querySelectorAll(".qbook").forEach(b=>{ b.dataset.cover=e.cover.replace("cov-",""); b.dataset.sleeve=e.sleeve.replace("slv-",""); const c=b.querySelector(".qcover.painted"); if(c){ c.style.setProperty("--cov",`url(img/book/cover-${e.cover.replace("cov-","")}.webp)`); window.__nqPrepOpenArt&&window.__nqPrepOpenArt(); } });
  if(window.QUEST&&QUEST.refreshBar) try{ QUEST.refreshBar(); }catch(_){} }
function title(){ const e=equip(); if(e.title==="ttl-none") return null; const it=ITEMS.find(x=>x.id===e.title); return it?it.name:null; }
/* the equipped title's look: {cls, icon}. html[data-ttl] styles #qbTitle (color + sticker) with no change to quest.js */
function titleStyle(){ const e=equip(); if(e.title==="ttl-none") return null; const it=ITEMS.find(x=>x.id===e.title); return it&&it.look?{cls:it.look,icon:it.ic||null}:null; }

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
const seen=()=>S.get("shopSeen",[]);
function markSeen(id){ const s=seen(); if(!s.includes(id)){ s.push(id); S.set("shopSeen",s.slice(-200)); } }
const isNew=it=>!isOwned(it)&&!seen().includes(it.id);
const CARD_ART="img/cards/2026-12-12-pop-goes-punk.jpg";
/* what the fan sees in the top panel right now, so previews show THEIR level, title and balance */
function me(){ const t=s=>{ const el=document.querySelector(s); return el&&el.textContent.trim(); }, li=document.querySelector("#qbLvImg");
  return {lv:t("#qbLv")||"1", lvImg:li&&li.getAttribute("src")||"img/icons/lv-1.webp", stardust:t("#qbBal")||"0",
    title:(title()||(document.querySelector("#qbTitle")&&!document.documentElement.dataset.ttl?t("#qbTitle"):"")||"Recruit")}; }
const TL_NAME={foil:"Gold foil",ember:"Ember",frost:"Frost",void:"Void",neon:"Neon"};
/* the title nameplate: colored text + sticker, used on tiles, the sheet and the phone mock */
function plate(it,big){ const m=me(), lvl=it.id==="ttl-none";
  return `<div class="ttp${big?" big":""}" data-tl="${it.look||"lvl"}"><span class="ttpic"><img src="${esc(lvl?m.lvImg:it.ic)}" alt="">${lvl?`<b>${esc(m.lv)}</b>`:""}</span>
    <span class="ttpt"><small>${lvl?`Level ${esc(m.lv)} title`:`${TL_NAME[it.look]||""} title`}</small><b class="ttx" data-tl="${it.look||"lvl"}">${esc(lvl?(document.documentElement.dataset.ttl?"Your level title":m.title):it.name)}</b></span></div>`; }
/* a mini phone showing the app in a skin: header, top panel, the Quest Book and the bottom nav */
const WAVE=[.35,.6,.9,.5,.75,1,.55,.8,.4,.7,.95,.5,.65,.3];
function skinMock(k,big){ const p=SKINS[k]||SKINS.galaxy, m=me(), e=equip(), ts=titleStyle();
  const tl=ts?ts.cls:"lvl", tt=title()||m.title;
  return `<div class="skm${big?" big":""}" style="--sb:${p.bg};--sf:${p.sky};${skinVars(p)}" aria-hidden="true">
    <i class="skm-sky"></i><i class="skm-stars"></i>
    <div class="skm-hd"><img class="skm-logo" src="img/logo.webp" alt=""><span class="skm-mini"><img src="img/icons/music.webp" alt=""><i></i><i></i></span><img class="skm-snd" src="img/icons/u-sound.webp" alt=""></div>
    <div class="skm-pn"><div class="skm-top"><span class="skm-cr"><img src="${esc(m.lvImg)}" alt=""><b>${esc(m.lv)}</b></span>
      <span class="skm-md"><span class="skm-tt">${ts&&ts.icon?`<img src="${esc(ts.icon)}" alt="">`:""}<b class="ttx" data-tl="${tl}">${esc(tt)}</b></span><span class="skm-wave">${WAVE.map((h,i)=>`<i style="height:${h*100}%"${i<6?' class="on"':""}></i>`).join("")}</span></span>
      <span class="skm-cur"><span><img src="img/icons/gem.webp" alt=""><b>${esc(m.stardust)}</b></span><span class="msh"><img src="${ICON}" alt=""><b>${fmt(bal)}</b></span></span></div>
      <div class="skm-path"><i></i><i class="on"></i><i></i><i></i><i></i></div></div>
    <div class="skm-h2">Quest Book</div>
    <div class="skm-book"><img src="img/book/cover-${esc(e.cover.replace("cov-",""))}.webp" alt=""></div>
    <div class="skm-nav"><img src="img/icons/home.webp" alt=""><img src="img/icons/shows.webp" alt=""><span class="skm-orb"><img src="img/icons/u-book.webp" alt=""></span><img src="img/icons/music.webp" alt=""><img src="img/icons/hanger.webp" alt=""></div></div>`; }
/* a real card in the sleeve, layered the way the Quest Book layers it */
function sleeveCard(k,cls,art){ return `<div class="slc${cls?" "+cls:""}" data-sleeve="${k}"><img src="${art||CARD_ART}" alt="" loading="lazy">${k==="clear"?"":`<i class="slf"></i>`}<i class="sls"></i></div>`; }
function preview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pv pv-cover pv-art"><img src="img/book/cover-${k}.webp" alt="" loading="lazy"></div>`;
  if(it.type==="skin") return `<div class="pv pv-skin2">${skinMock(k)}</div>`;
  if(it.type==="sleeve") return `<div class="pv pv-sleeve2">${sleeveCard(k)}</div>`;
  if(it.type==="title") return `<div class="pv pv-title2">${plate(it)}</div>`;
  return `<div class="pv pv-flair" data-flair="${k}"><img src="img/icons/lv-1.webp" alt=""></div>`; }
/* big "try it on" previews for the sheet */
function bigPreview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pvbook"><div class="pvb3"><img src="img/book/cover-${k}.webp" alt="${esc(it.name)} cover"><i class="pvspine"></i><i class="pvpages"></i></div></div>`;
  if(it.type==="skin") return `<div class="pvsk">${skinMock(k,true)}</div>`;
  if(it.type==="sleeve") return `<div class="pvsl2">${sleeveCard(k,"back","img/cards/back.jpg")}${sleeveCard(k,"front")}</div>`;
  if(it.type==="title") return `<div class="pvttl">${plate(it,true)}<span class="pvttlh">Shown on your top panel</span></div>`;
  const lf=document.querySelector("#qbLvImg"); return `<div class="pvfl" data-flair="${k}"><img src="${lf&&lf.getAttribute("src")||"img/icons/lv-1.webp"}" alt=""></div>`; }
const TYPE_NAME={cover:"Quest Book cover",skin:"App skin",sleeve:"Card sleeves",title:"Title",flair:"Crest flair"};
/* tap a look: preview sheet, nothing is spent until "Buy" */
function tryOn(id,re){ const it=ITEMS.find(x=>x.id===id); if(!it||typeof openSheet!=="function") return;
  if(!re&&isNew(it)){ markSeen(it.id); setTimeout(renderShop,0); }
  const own=isOwned(it), on=equipped(it.type)===it.id, need=it.cost-bal;
  const act=on?`<button class="btn full shgo2" disabled>Equipped ✓</button>`
    :own?`<button class="btn full shgo2" id="shPvEq">Equip</button>`
    :need>0?`<button class="btn full shgo2 short" disabled>Need ${fmt(need)} more <img src="${ICON}" alt="Moonshards"></button>`
    :`<button class="btn full shgo2" id="shPvBuy">Buy for ${fmt(it.cost)} <img src="${ICON}" alt="Moonshards"></button>`;
  const live=it.type==="skin"&&!on?`<button class="btn ghost full shlivebtn" id="shPvLive"><span class="lvdot"></span>Try it live for 10 seconds</button>`:"";
  const html=`<div class="shpv" id="shPv" data-id="${esc(it.id)}" data-type="${it.type}"><div class="shpvk">${TYPE_NAME[it.type]}</div>
    <div class="shpvstage">${bigPreview(it)}<div class="shburst" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i style="--a:${i*36}deg;--d:${(i%3)*.06}s"></i>`).join("")}</div></div>
    <h3 class="shpvn">${esc(it.name)}</h3><p class="shpvd">${esc(it.desc)}</p>
    <div class="shpvbal"><img src="${ICON}" alt="">You have <b>${fmt(bal)}</b>${own?"":` · costs <b>${fmt(it.cost)}</b>`}</div>
    ${act}${live}${need>0&&!own?`<button class="btn ghost full shpvearn" id="shPvEarn">How to earn Moonshards</button>`:""}
    <button class="btn ghost full" id="shPvX">Cancel</button></div>`;
  if(re){ const sh=$("#sheet"); if(sh) sh.innerHTML='<div class="grab"></div>'+html; } else openSheet(html);
  const x=$("#shPvX"); if(x) x.onclick=()=>{ sfx(); closeSheet(); };
  const eq=$("#shPvEq"); if(eq) eq.onclick=()=>{ stopLive(true); setEquip(it.type,it.id); sfx(); renderShop(); done(it,false); };
  const bu=$("#shPvBuy"); if(bu) bu.onclick=()=>{ stopLive(true); if(buy(it.id,true)) done(it,true); };
  const lv=$("#shPvLive"); if(lv) lv.onclick=()=>{ sfx(); closeSheet(); startLive(it); };
  const ea=$("#shPvEarn"); if(ea) ea.onclick=()=>{ closeSheet(); if(window.NQHELP){ NQHELP.open("moonshards"); return; } S.set("earnOpen2",true); renderShop(); setTimeout(()=>{ const e2=$("#shearn"); if(e2){ e2.scrollIntoView({behavior:"smooth",block:"start"}); e2.classList.remove("flash"); void e2.offsetWidth; e2.classList.add("flash"); } },60); }; }
function done(it,bought){ const pv=$("#shPv"); if(!pv) return; pv.dataset.done="1"; pv.classList.add("won");
  try{ window.__nqBookSfx&&window.__nqBookSfx.play("sparkle"); }catch(_){} if(bought&&typeof confetti==="function") try{ confetti(50); }catch(_){}
  const a=pv.querySelector(".shgo2"); if(a){ a.disabled=false; a.id="shPvOk"; a.textContent=bought?"Unlocked & equipped ✦":"Equipped ✦"; a.classList.add("ok"); a.onclick=()=>closeSheet(); }
  const lv=$("#shPvLive"); if(lv) lv.remove();
  const x=$("#shPvX"); if(x) x.textContent="Close";
  const b=pv.querySelector(".shpvbal"); if(b) b.innerHTML=`<img src="${ICON}" alt="">${bought?`${esc(it.name)} is yours · <b>${fmt(bal)}</b> left`:`${esc(it.name)} is on`}`; }
/* "Try it live": the real app wears the skin for 10 seconds, then goes back unless it was bought */
let liveT=null;
function startLive(it){ stopLive(true); const k=it.id.replace("skin-",""); liveSkin=k; apply();
  let n=10, bar=$("#shLive"); if(!bar){ bar=document.createElement("div"); bar.id="shLive"; bar.setAttribute("role","status"); document.body.appendChild(bar); }
  const draw=()=>{ bar.innerHTML=`<span class="lvdot"></span><span class="lvt">Trying <b>${esc(it.name)}</b></span><span class="lvn">${n}</span><button type="button" id="shLiveBack">Back to shop</button>`;
    $("#shLiveBack").onclick=()=>{ sfx(); stopLive(); tryOn(it.id); }; };
  draw(); bar.classList.add("show");
  liveT=setInterval(()=>{ if(--n<=0){ stopLive(); tryOn(it.id); } else { const c=bar.querySelector(".lvn"); if(c) c.textContent=n; } },1000); }
function stopLive(quiet){ if(liveT){ clearInterval(liveT); liveT=null; } const b=$("#shLive"); if(b) b.classList.remove("show");
  if(liveSkin){ liveSkin=null; apply(); if(!quiet) note("Back to your own skin"); } }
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
function tile(it,e){ const own=isOwned(it), on=e[it.type]===it.id, can=!own&&it.cost<=bal, nw=isNew(it);
  const tag=on?`<span class="shtag eq">Equipped</span>`:own?`<span class="shtag own">Owned</span>`:`<span class="shtag cost${can?" can":""}"><img src="${ICON}" alt="">${fmt(it.cost)}</span>`;
  return `<button type="button" class="shitem t-${it.type}${on?" on":""}${own?" own":""}${can?" can":""}" data-pv="${it.id}" aria-label="${esc(it.name)}${on?", equipped":own?", owned":`, ${it.cost} Moonshards`}: try it on">${nw?`<span class="shnew">New</span>`:""}${preview(it)}${it.type==="title"?`<small class="shtd">${esc(it.desc)}</small>`:`<b>${esc(it.name)}</b>`}${tag}</button>`; }
function catHead(c,list){ const own=list.filter(isOwned).length, nw=list.filter(isNew).length;
  return `<div class="shcat"><img class="shcic" src="${c.ic}" alt=""><div class="shct"><h4>${esc(c.name)}</h4><small>You own <b>${own}</b>${nw?` · <em>${nw} new</em>`:` of ${list.length}`}</small></div>
    <button type="button" class="shall" data-all="${c.k}" aria-label="See all ${esc(c.name)}">See all<span>›</span></button></div>`; }
function seeAll(k){ const c=CATS.find(x=>x.k===k); if(!c||typeof openSheet!=="function") return; const e=equip(), list=shopList(k);
  openSheet(`<div class="shallsh"><div class="shcat"><img class="shcic" src="${c.ic}" alt=""><div class="shct"><h4>${esc(c.name)}</h4><small>${esc(c.sub)}</small></div></div>
    <div class="shgrid g-${k}">${list.map(it=>tile(it,e)).join("")}</div><button class="btn ghost full" id="shAllX">Close</button></div>`);
  const sh=$("#sheet"); sh.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{ sfx(); tryOn(b.dataset.pv,true); markSeen(b.dataset.pv); setTimeout(renderShop,0); });
  $("#shAllX").onclick=()=>{ sfx(); closeSheet(); }; }
function renderShop(){ const el=$("#qshop"); if(!el) return; const e=equip();
  const sx={}; el.querySelectorAll(".shrow[data-row]").forEach(r=>sx[r.dataset.row]=r.scrollLeft);
  const n=affordable();
  el.innerHTML=`<div class="shtop"><h3><img class="si h" src="${ICON}" alt="">Moonshard Shop</h3><button type="button" class="shbal" id="shBalBtn" aria-label="Your Moonshards, how to earn more"><img src="${ICON}" alt=""><b id="shopBal">${fmt(bal)}</b></button></div>
    <p class="shaff${n?" yes":""}">${n?`You can afford <b>${n}</b> look${n>1?"s":""} · tap one to try it on`:`Earn Moonshards to unlock looks · tap one to try it on`}</p>
    ${CATS.map(c=>{ const list=shopList(c.k); return `<section class="shsec s-${c.k}">${catHead(c,list)}<div class="shrow r-${c.k}" data-row="${c.k}">${list.map(it=>tile(it,e)).join("")}</div></section>`; }).join("")}
    ${earnPanel()}
    <div class="lead shnote">Moonshards buy looks for your app and Quest Book. They can't buy real merch.</div>`;
  el.querySelectorAll(".shrow[data-row]").forEach(r=>{ const k=r.dataset.row; if(sx[k]!=null) r.scrollLeft=sx[k]; else { const on=r.querySelector(".shitem.on"); if(on&&on.offsetLeft>r.clientWidth*.6) r.scrollLeft=on.offsetLeft-12; } });
  const openEarn=()=>{ sfx(); if(window.NQHELP) NQHELP.open("moonshards"); else { S.set("earnOpen2",!S.get("earnOpen2",false)); renderShop(); } };
  $("#seToggle").onclick=openEarn;
  $("#shBalBtn").onclick=()=>{ if(!S.get("earnOpen2",false)) openEarn(); const e2=$("#shearn"); if(e2) e2.scrollIntoView({behavior:"smooth",block:"center"}); };
  el.querySelectorAll("[data-all]").forEach(b=>b.onclick=()=>{ sfx(); seeAll(b.dataset.all); });
  el.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{ sfx(); tryOn(b.dataset.pv); }); }

/* ---------- styles ---------- */
const css=`
/* app skins: recolor the theme and the sky, stickers keep their own colors (built from SKINS) */
${skinCSS()}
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
@keyframes shglitch{50%{transform:translate(-48%,-50%) skewX(4deg)}}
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
const css3=`
/* ===== shop rows: one headed, swipeable row per look type ===== */
#qshop .shsec{margin:0 0 4px}
.shcat{display:flex;align-items:center;gap:10px;margin:16px 0 4px}
.shsec:first-of-type .shcat{margin-top:6px}
.shcic{width:46px;height:46px;flex:none;transform:rotate(-7deg);filter:drop-shadow(0 3px 5px rgba(0,0,0,.55))}
.shct{flex:1;min-width:0}
.shct h4{margin:0;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;line-height:1.1;color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.45)}
.shct small{display:block;margin-top:2px;font-size:12.5px;font-weight:700;color:#d6ccf5}
.shct small b{color:#fff}
.shct small em{font-style:normal;display:inline-block;padding:1px 7px;border-radius:7px;background:#ffe28a;color:#1a1030;font-weight:900;box-shadow:0 1.5px 0 #6a4a10}
.shall{flex:none;display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:0 12px 0 14px;border-radius:999px;border:1.5px solid rgba(255,226,138,.55);background:rgba(12,8,38,.55);color:#ffe28a;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
.shall span{font-size:18px;line-height:1;margin-top:-2px}
.shall:active{transform:scale(.96)}
#qshop .shrow{margin-bottom:6px;align-items:stretch}
.shrow .shitem,.shgrid .shitem{background:linear-gradient(165deg,rgba(66,40,130,.5),rgba(14,10,44,.78));border:1.5px solid rgba(217,184,255,.26);border-radius:14px;padding:9px 9px 10px}
.shrow .shitem b{flex:1}
.shitem.can{border-color:rgba(255,226,138,.6)}
.shitem.on{border-color:#d9b8ff;box-shadow:0 0 0 1px #d9b8ff,0 0 16px -4px #b98cff}
.shrow.r-skin .shitem{flex:0 0 40%;max-width:156px}
.shrow.r-sleeve .shitem{flex:0 0 34%;max-width:136px}
.shrow.r-title .shitem{flex:0 0 76%;max-width:290px}
.shrow.r-flair .shitem{flex:0 0 30%;max-width:120px}
.shnew{position:absolute;top:-5px;right:-4px;z-index:4;padding:2px 7px;border-radius:7px;background:#ffe28a;color:#1a1030;font-size:11px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;box-shadow:0 2px 0 #6a4a10;transform:rotate(5deg);pointer-events:none}
#qshop .shrow{padding-top:9px}
.pv.pv-skin2,.pv.pv-sleeve2,.pv.pv-title2{height:auto;background:none;overflow:visible}
/* see-all sheet */
.shallsh .shcat{margin:4px 0 12px}
.shallsh .shgrid{margin-bottom:12px}
.shallsh .g-title{grid-template-columns:1fr}
.shallsh .g-flair{grid-template-columns:1fr 1fr 1fr}
.shallsh .shitem{padding-top:12px}
/* ===== app skin: a mini phone with the app in that skin ===== */
.pv-skin2{display:block;container-type:inline-size}
.skm{--u:calc(100cqw / 22);position:relative;width:22em;height:39em;font-size:5.6px;font-size:var(--u);border-radius:3.2em;overflow:hidden;background:var(--sb);
  border:.5em solid #120e2a;box-shadow:0 0 0 .22em #ffe28a,0 0 0 .5em #3a2a10,0 1.2em 2.4em rgba(0,0,0,.6),0 0 3.4em -.6em var(--violet);font-family:Archivo,sans-serif;color:#fff;text-align:left;line-height:1.1}
.skm::before{content:"";position:absolute;left:50%;top:.7em;z-index:3;width:6em;height:1.3em;margin-left:-3em;border-radius:1em;background:#05030f}
.skm-sky{position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,5,26,.3) 0%,rgba(4,5,26,.5) 38%,rgba(4,5,26,.8) 70%,rgba(4,5,26,.92)),url(img/bg/quest-bg.webp) center top/cover no-repeat;filter:var(--sf)}
.skm-stars{position:absolute;inset:0;filter:var(--sf);background:radial-gradient(.18em .18em at 18% 12%,#fff,transparent),radial-gradient(.14em .14em at 76% 8%,#7cc4ff,transparent),radial-gradient(.2em .2em at 88% 40%,#ff8ad9,transparent),radial-gradient(.14em .14em at 8% 52%,#b58cff,transparent),radial-gradient(.18em .18em at 62% 92%,#fff,transparent),radial-gradient(60% 30% at 85% 5%,rgba(70,90,255,.3),transparent),radial-gradient(55% 30% at 10% 95%,rgba(139,98,255,.25),transparent)}
.skm-hd{position:relative;display:flex;align-items:center;gap:.7em;padding:2.6em 1.1em 0}
.skm-logo{width:3.8em;height:4.3em;object-fit:contain;filter:drop-shadow(0 0 .5em rgba(92,123,255,.6))}
.skm-mini{flex:1;display:flex;align-items:center;gap:.5em;height:2.8em;padding:0 .5em;border-radius:.7em;border:.2em solid #3fae95;background:rgba(10,12,40,.88)}
.skm-mini img{width:2em;height:2em}.skm-mini i{height:.5em;border-radius:.3em;background:rgba(255,255,255,.35);flex:1}.skm-mini i+i{flex:.4;background:var(--galaxy)}
.skm-snd{width:3.2em;height:3.2em}
.skm-pn{position:relative;margin:1em .8em 0;padding:.3em .2em .4em;border:.8em solid transparent;border-image:url(img/frames/hudbar.webp) 56 fill / .8em stretch;background:rgba(9,8,34,.55);border-radius:.6em}
.skm-top{display:flex;align-items:center;gap:.5em}
.skm-cr{position:relative;flex:none;width:3.6em;height:3.6em;display:grid;place-items:center}
.skm-cr img{position:absolute;inset:0;width:100%;height:100%}.skm-cr b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:1.5em;color:#ffe28a;text-shadow:0 0 .3em #000}
.skm-md{flex:1;min-width:0;display:flex;flex-direction:column;gap:.35em}
.skm-md .ttx{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:1.6em;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff}
.skm-tt{display:flex;align-items:center;gap:.25em;min-width:0}.skm-tt img{flex:none;width:2em;height:2em;margin:-.3em 0}.skm-tt .ttx{min-width:0}
.skm-wave{display:flex;align-items:center;gap:.14em;height:1.5em}.skm-wave i{flex:1;border-radius:.1em;background:rgba(255,255,255,.16)}.skm-wave i.on{background:linear-gradient(180deg,#ffe28a,#ff7fd6 55%,#b98cff)}
.skm-cur{flex:none;display:flex;flex-direction:column;align-items:flex-start;gap:.15em;padding-left:.5em;border-left:.12em dashed rgba(255,226,138,.35)}.skm-cur>span{display:flex;align-items:center;gap:.15em}
.skm-cur img{width:1.6em;height:1.6em}.skm-cur b{font-size:1.2em;font-weight:900;color:#ffe28a}.skm-cur .msh b{color:#e3cbff}
.skm-path{position:relative;display:flex;justify-content:space-between;margin:.7em .6em .1em;padding-top:.1em}
.skm-path::before{content:"";position:absolute;left:0;right:0;top:50%;height:.18em;margin-top:-.04em;background:rgba(255,255,255,.18)}
.skm-path i{position:relative;width:1.1em;height:1.1em;border-radius:50%;background:#1a1440;border:.18em solid rgba(255,255,255,.35)}.skm-path i.on{background:#ffe28a;border-color:#ffe28a;box-shadow:0 0 .6em #ffe28a}
.skm-h2{position:relative;display:flex;align-items:center;gap:.4em;margin:1.1em 1.2em .4em;font-size:.95em;font-weight:700;letter-spacing:.28em;text-transform:uppercase;color:var(--cyan);text-shadow:0 0 .6em var(--blue)}
.skm-h2::before{content:"";width:1.1em;height:1.1em;background:var(--galaxy);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.skm-h2::after{content:"";flex:1;height:.14em;border-radius:.1em;background:var(--galaxy);opacity:.7}
.skm-book{position:relative;width:12.4em;margin:0 auto;aspect-ratio:2/3;border-radius:.3em .8em .8em .3em;overflow:hidden;box-shadow:inset .5em 0 0 rgba(0,0,0,.3),0 .6em 1.2em rgba(0,0,0,.6),0 0 2.6em -.2em var(--violet)}
.skm-book img{width:100%;height:100%;object-fit:cover;display:block}
.skm-nav{position:absolute;left:.7em;right:.7em;bottom:.9em;display:flex;align-items:center;justify-content:space-around;height:4.4em;border:.6em solid transparent;border-image:url(img/frames/nav.webp) 60 fill / .6em stretch;background:rgba(9,8,34,.9);border-radius:1.2em}
.skm-nav>img{width:2.3em;height:2.3em;opacity:.85}
.skm-orb{width:4.6em;height:4.6em;margin-top:-2.4em;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#3a2a78,#140c3a);box-shadow:0 0 0 .25em #ffe28a,0 0 0 .45em #2a1a08,0 0 1.6em var(--violet)}
.skm-orb img{width:3.6em;height:3.6em}
.pvsk{padding:4px 0 2px}.pvsk .skm{--u:min(10px,calc((100vh - 430px) / 39));font-size:9px;font-size:var(--u)}
/* ===== titles: each one its own nameplate (color + sticker) ===== */
.ttp{--tb:#ffe28a;--tg:rgba(255,226,138,.55);display:flex;align-items:center;gap:9px;width:100%;min-height:58px;padding:6px 10px 6px 6px;border-radius:14px;border:2px solid var(--tb);text-align:left;
  background:radial-gradient(120% 120% at 0% 50%,color-mix(in srgb,var(--tg) 35%,transparent),transparent 60%),linear-gradient(160deg,#2d1c62,#0d0a2e);box-shadow:0 3px 0 rgba(0,0,0,.55),0 0 18px -6px var(--tg),inset 0 0 0 1px rgba(255,255,255,.06)}
.ttpic{position:relative;flex:none;width:46px;height:46px;display:grid;place-items:center}
.ttpic img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.ttpic b{position:relative;font-family:'Metal Mania',cursive;font-weight:400;font-size:18px;color:#ffe28a;text-shadow:0 0 4px #000,0 0 8px #000}
.ttpt{flex:1;min-width:0}.ttpt small{display:block;font-size:11px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#d9b8ff}
.ttpt .ttx{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:2px}
.ttp.big{width:100%;max-width:340px;padding:10px 20px 10px 10px;border-radius:18px;gap:12px}.ttp.big .ttpic{width:70px;height:70px}.ttp.big .ttpic b{font-size:26px}.ttp.big .ttpt .ttx{font-size:clamp(24px,7.4vw,30px);white-space:normal;line-height:1.05;padding-bottom:2px}.ttp.big .ttpt small{font-size:12px}
.ttp[data-tl="foil"]{--tb:#ffd36e;--tg:rgba(255,200,80,.7)}
.ttp[data-tl="ember"]{--tb:#ff7a2a;--tg:rgba(255,90,30,.75)}
.ttp[data-tl="frost"]{--tb:#9fe0ff;--tg:rgba(111,216,255,.7)}
.ttp[data-tl="void"]{--tb:#9b5cff;--tg:rgba(122,60,255,.8)}
.ttp[data-tl="neon"]{--tb:#ff6fd8;--tg:rgba(255,79,208,.75)}
.ttx[data-tl="lvl"]{color:#ffe28a;text-shadow:0 0 10px rgba(255,190,90,.5)}
.ttx[data-tl]:not([data-tl="lvl"]),html[data-ttl] #qbTitle{-webkit-background-clip:text;background-clip:text;color:transparent!important;text-shadow:none!important;background-size:220% 100%}
.ttx[data-tl="foil"],html[data-ttl="foil"] #qbTitle{background-image:linear-gradient(100deg,#ffd45a 0%,#fff3b8 16%,#ffffff 26%,#ffd45a 40%,#e8a82e 55%,#ffe28a 70%,#fff3b8 84%,#ffd45a 100%);filter:drop-shadow(0 1px 0 #2a1604) drop-shadow(0 0 6px rgba(255,200,90,.55))}
.ttx[data-tl="ember"],html[data-ttl="ember"] #qbTitle{background-image:linear-gradient(180deg,#fff6b0 8%,#ffc04a 38%,#ff6a1f 66%,#d4200a 92%);background-size:100% 100%!important;animation:none!important;filter:drop-shadow(0 1px 0 #3a0a00) drop-shadow(0 0 7px rgba(255,90,30,.7))}
.ttx[data-tl="frost"],html[data-ttl="frost"] #qbTitle{background-image:linear-gradient(100deg,#bfe9ff 0%,#ffffff 20%,#8fd6ff 40%,#e6f7ff 60%,#6fb8ff 80%,#bfe9ff 100%);filter:drop-shadow(0 1px 0 #08203a) drop-shadow(0 0 7px rgba(111,216,255,.7))}
.ttx[data-tl="void"],html[data-ttl="void"] #qbTitle{background-image:linear-gradient(180deg,#ffffff 6%,#dcc6ff 32%,#9a5cff 62%,#5a1fd0 90%);background-size:100% 100%!important;animation:none!important;filter:drop-shadow(-1px 0 0 rgba(255,61,242,.55)) drop-shadow(1px 0 0 rgba(61,200,255,.45)) drop-shadow(0 0 9px rgba(140,70,255,.95))}
.ttx[data-tl="neon"],html[data-ttl="neon"] #qbTitle{background-image:linear-gradient(100deg,#ff5fd2 0%,#ffc2f0 20%,#ff5fd2 38%,#8fe9ff 58%,#ffb3f0 78%,#ff5fd2 100%);filter:drop-shadow(0 1px 0 #2a0020) drop-shadow(0 0 8px rgba(255,79,208,.85))}
@keyframes ttsh{to{background-position:-220% 0}}
.ttx[data-tl]:not([data-tl="lvl"]),html[data-ttl] #qbTitle{animation:ttsh 7s linear infinite}
html[data-ttl] .ttrow:has(> #qbTitle)::before{content:"";flex:none;width:22px;height:22px;margin-right:-2px;background:center/contain no-repeat;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
html[data-ttl="ember"] .ttrow:has(> #qbTitle)::before{background-image:url(img/icons/f-flame.webp)}
html[data-ttl="frost"] .ttrow:has(> #qbTitle)::before{background-image:url(img/icons/f-moon.webp)}
html[data-ttl="foil"] .ttrow:has(> #qbTitle)::before{background-image:url(img/icons/f-foot.webp)}
html[data-ttl="void"] .ttrow:has(> #qbTitle)::before{background-image:url(img/icons/f-cape.webp)}
html[data-ttl="neon"] .ttrow:has(> #qbTitle)::before{background-image:url(img/badges/owl.webp)}
.pvttl{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 0 4px;max-width:100%}
.pvttlh{font-size:12px;font-weight:700;color:#d6ccf5}
.shpv[data-type="title"] .shpvn{display:none}.shpv[data-type="title"] .shpvd{margin-top:6px;font-size:15px;color:#fff}
.shitem .shtd{flex:1;font-size:12.5px;line-height:1.3;color:#d6ccf5;margin-top:2px}
/* ===== card sleeves: a real card in the sleeve ===== */
.pv-sleeve2{display:grid;place-items:center;padding:8px 10px 6px;border-radius:10px;background:radial-gradient(70% 60% at 50% 45%,rgba(185,140,255,.28),transparent 70%)}
.slc{position:relative;width:78%;aspect-ratio:5/7;transform:rotate(-4deg);border-radius:7%/5%;box-shadow:0 6px 12px rgba(0,0,0,.6)}
.slc img{width:100%;height:100%;object-fit:cover;display:block;border-radius:7%/5%}
.slc .slf{position:absolute;inset:0;border-radius:7%/5%;background-size:180% 180%;background-position:20% 20%;pointer-events:none;animation:slfoil 6s ease-in-out infinite alternate}
.slc[data-sleeve="holo"] .slf{background-image:url(img/book/foil-holo.webp);mix-blend-mode:color-dodge;opacity:.42}
.slc[data-sleeve="foil"] .slf{background-image:url(img/book/foil-gold.webp);mix-blend-mode:soft-light;opacity:.7}
.slc[data-sleeve="glitch"] .slf{background-image:url(img/book/foil-glitch.webp);mix-blend-mode:screen;opacity:.55}
.slc .sls{position:absolute;inset:-5%;border-radius:9%/7%;border:2px solid rgba(255,255,255,.55);background:linear-gradient(118deg,rgba(255,255,255,.32) 0 9%,transparent 24%,transparent 62%,rgba(255,255,255,.1) 72%,transparent 80%);pointer-events:none}
.slc[data-sleeve="foil"] .sls{border-color:rgba(255,215,120,.95);background:linear-gradient(118deg,rgba(255,226,138,.42) 0 10%,transparent 24%,transparent 60%,rgba(255,200,90,.25) 72%,transparent 82%);box-shadow:0 0 14px -2px rgba(255,210,110,.8)}
.slc[data-sleeve="holo"] .sls{border-color:#fff;background:linear-gradient(118deg,rgba(255,80,200,.25),rgba(80,200,255,.2) 30%,rgba(120,255,140,.18) 55%,rgba(255,230,90,.25));background-size:220% 220%;box-shadow:0 0 14px -2px rgba(185,220,255,.9);animation:slholo 5s linear infinite}
.slc[data-sleeve="glitch"] .sls{border-color:#3dffb0;box-shadow:3px 0 0 rgba(255,61,242,.6),-3px 0 0 rgba(61,255,176,.6);animation:slglitch 2.6s steps(2) infinite}
@keyframes slfoil{to{background-position:80% 80%}}
@keyframes slholo{to{background-position:220% 0}}
@keyframes slglitch{0%,86%{transform:none}90%{transform:translateX(2px) skewX(3deg)}95%{transform:translateX(-2px)}}
.pvsl2{position:relative;width:250px;height:230px}
.pvsl2 .slc{position:absolute;width:132px;top:20px}
.pvsl2 .slc.back{left:24px;transform:rotate(-11deg);filter:brightness(.8)}
.pvsl2 .slc.front{right:24px;transform:rotate(6deg)}
/* ===== live skin trial bar ===== */
#shLive{position:fixed;top:calc(10px + var(--safe-t,0px));left:50%;z-index:40;display:flex;align-items:center;gap:8px;width:max-content;max-width:94%;min-height:52px;padding:4px 4px 4px 14px;border-radius:999px;background:linear-gradient(160deg,#2a1a5e,#0b0e36);border:2px solid #ffe28a;box-shadow:0 3px 0 #6a4a10,0 0 26px -4px rgba(255,226,138,.7);color:#fff;transform:translate(-50%,-160%);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
#shLive.show{transform:translate(-50%,0)}
#shLive .lvt{font-size:13px;color:#d6ccf5;white-space:nowrap}#shLive .lvt b{color:#fff}
#shLive .lvn{min-width:26px;text-align:center;font-family:'Metal Mania',cursive;font-size:24px;line-height:1;color:#ffe28a}
#shLive button{min-height:44px;padding:0 14px;border-radius:999px;background:#ffe28a;color:#1a1030;font:inherit;font-size:13px;font-weight:900;border:0;cursor:pointer}
.lvdot{flex:none;display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff4d6d;box-shadow:0 0 8px #ff4d6d;animation:lvblink 1s ease-in-out infinite}
@keyframes lvblink{50%{opacity:.35}}
.shpv .shlivebtn{border-color:rgba(217,184,255,.6);color:#e9dcff;font-size:14px;font-weight:800}
.shpv .shlivebtn .lvdot{margin-right:2px}
@media (max-width:370px){.shct h4{font-size:19px}.shcic{width:40px;height:40px}.shall{padding:0 10px 0 12px}.ttpt .ttx{font-size:19px}}
@media (prefers-reduced-motion: reduce){.ttx[data-tl],html[data-ttl] #qbTitle,.slc .slf,.slc .sls,.lvdot,.pvb3{animation:none!important}#shLive{transition:none}}
`;
const st=document.createElement("style"); st.textContent=css+css2+css3; document.head.appendChild(st);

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
window.SHARDS={ award, affordable, tryOn, god, godFill, godUnlock, earn, syncBadges, renderShop, earnHTML, showEarn, apply, title, titleStyle, equipped, balance:()=>bal, icon:ICON, ITEMS, snapshot, restore };
apply(); renderShop();
})();

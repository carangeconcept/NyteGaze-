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
  {id:"cov-midnight",type:"cover",name:"Midnight Grimoire",cost:150,desc:"Violet tooled leather, silver filigree and a crescent medallion."},
  {id:"cov-blood",type:"cover",name:"Blood Moon",cost:200,desc:"Oxblood leather, a coffin plate, bat-wing corners and roses."},
  {id:"cov-leviathan",type:"cover",name:"Abyss Leviathan",cost:250,desc:"A glowing sea monster wrapped around your book."},
  {id:"cov-serpent",type:"cover",name:"Serpent Crown",cost:300,desc:"An emerald serpent coiled around a silver crown."},
  {id:"cov-raven",type:"cover",name:"Raven Cathedral",cost:350,desc:"Stained glass, ravens and blackened iron."},
  {id:"cov-frost",type:"cover",name:"Frostbound",cost:400,desc:"Frost-crusted silver and crystal shards."},
  {id:"cov-ember",type:"cover",name:"Ember Forge",cost:500,desc:"Charred leather split by molten gold."},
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
function bump(n,why,silent){ if(n<=0) return; bal+=n; S.set("shards",bal);
  const log=S.get("shardLog",[]); log.unshift({n,why,at:Date.now()}); S.set("shardLog",log.slice(0,40));
  if(!silent) note(`+${n} Moonshard${n>1?"s":""}${why?" · "+why:""}`);
  refresh(); }
function earn(kind,why){ const amt=EARN[kind]; if(!amt) return;
  const d=S.get("shardDay",{}); const t=today(); if(d.day!==t){ d.day=t; d.c={}; }
  const used=d.c[kind]||0; if(DAILY_CAP[kind]&&used>=DAILY_CAP[kind]) return;
  d.c[kind]=used+1; S.set("shardDay",d); bump(amt,why||{play:"song played",wall:"fan wall post",vote:"vote cast",wish:"wishing star"}[kind], kind==="play"); }
// pay once for every badge earned (including ones earned before Moonshards existed)
function syncBadges(list){ if(!list) return; const paid=S.get("shardPaid",[]); const fresh=list.filter(q=>q.done&&!paid.includes(q.id));
  if(!fresh.length) return; S.set("shardPaid",paid.concat(fresh.map(q=>q.id)));
  bump(fresh.length*EARN.badge, fresh.length>1?`${fresh.length} badges`:`${fresh[0].t} badge`); }

/* ---------- owning and equipping ---------- */
const owned=()=>S.get("shardOwned",[]);
const isOwned=it=>it.cost===0||owned().includes(it.id);
const ART_COVERS=["cov-luna","cov-serpent"]; /* covers whose painted art exists in img/book */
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

/* ---------- shop UI (inside the Quest Book page) ---------- */
let tab=S.get("shopTab","cover");
function preview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pv pv-cover pv-art"><img src="img/book/cover-${k}.webp" alt="" loading="lazy" onerror="this.closest('.shitem')&&this.closest('.shitem').remove()"></div>`;
  if(it.type==="skin") return `<div class="pv pv-skin" data-skin="${k}"><i></i><i></i><i></i></div>`;
  if(it.type==="sleeve") return `<div class="pv pv-sleeve" data-sleeve="${k}">${k==="clear"?"":`<b style="position:absolute;inset:0;background:url(img/book/foil-${k==="foil"?"gold":k}.webp) center/cover;opacity:.9"></b>`}<img src="img/cards/back.jpg" alt="" style="position:relative"><i></i></div>`;
  if(it.type==="title") return `<div class="pv pv-title"><span>${esc(it.id==="ttl-none"?"Lv":it.name.split(" ")[0])}</span></div>`;
  return `<div class="pv pv-flair" data-flair="${k}"><img src="img/icons/lv-1.webp" alt=""></div>`; }
function renderShop(){ const el=$("#qshop"); if(!el) return; const e=equip();
  const list=ITEMS.filter(i=>i.type===tab);
  el.innerHTML=`<h3><img class="si h" src="${ICON}" alt="">Moonshard Shop</h3>
    <div class="lead">Earn Moonshards from badges, listening, fan wall posts, votes and wishing stars. Spend them on looks for your app and Quest Book.</div>
    <div class="shbal"><img src="${ICON}" alt=""><b id="shopBal">${fmt(bal)}</b> Moonshards</div>
    <div class="shtabs">${TABS.map(([k,l])=>`<button data-t="${k}" class="${tab===k?"on":""}">${l}</button>`).join("")}</div>
    <div class="shgrid">${list.map(it=>{ const own=isOwned(it), on=e[it.type]===it.id;
      return `<div class="shitem ${on?"on":""} ${own?"own":""}">${preview(it)}<b>${esc(it.name)}</b><small>${esc(it.desc)}</small>
        ${on?`<span class="shbtn eq">Equipped</span>`:own?`<button class="shbtn" data-eq="${it.id}">Equip</button>`:`<button class="shbtn buy ${bal>=it.cost?"":"short"}" data-buy="${it.id}"><img src="${ICON}" alt="">${fmt(it.cost)}</button>`}</div>`; }).join("")}</div>
    <div class="shhow"><b>How to earn:</b> each badge +25 · song played +1 (up to 20 a day) · fan wall post +10 · vote +5 · wishing star +5</div>`;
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
.shbal{display:flex;align-items:center;gap:8px;font-size:14px;margin:8px 0 10px}.shbal img{width:30px;height:30px;margin:-6px 0}.shbal b{font-size:20px;color:#e3cbff}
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
.shbtn.buy{background:#d9b8ff;color:#1a1030;border-color:#34162a;box-shadow:0 2px 0 #34162a}.shbtn.buy.short{opacity:.55}
.shbtn.eq{background:none;color:#9dffd0;border-color:rgba(157,255,208,.5)}
.shhow{margin-top:12px;font-size:11.5px;line-height:1.45;color:var(--dim)}.shhow b{color:#e3cbff}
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

window.SHARDS={ earn, syncBadges, renderShop, apply, title, equipped, balance:()=>bal, icon:ICON, ITEMS };
apply();
})();

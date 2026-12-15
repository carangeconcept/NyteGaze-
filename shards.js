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
  {id:"fl-ember",type:"flair",name:"Ember Crest",cost:100,desc:"Licking flames crown your crest and sparks rise off it."},
  {id:"fl-frost",type:"flair",name:"Frost Crest",cost:100,desc:"A crystal ice ring turns around your crest while snow glints drift past."},
  {id:"fl-venom",type:"flair",name:"Venom Crest",cost:100,desc:"Toxic slime boils around your crest, drips off the bottom and bubbles up."},
  {id:"fl-void",type:"flair",name:"Void Vortex",cost:300,desc:"A swirling purple vortex opens behind your crest, with stars caught in orbit."},
  {id:"fl-storm",type:"flair",name:"Storm Crown",cost:450,desc:"Live lightning crackles around your crest in white-hot arcs."}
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
  /* Ghost Light: moonlit silver and icy mint, with fog and wisps (GHOST_CSS) and silver frames (img/frames/ghost) */
  ghost:{bg:"#040b0e",sky:"grayscale(1) sepia(.35) hue-rotate(125deg) saturate(1.5) brightness(1.25)",pink:"#effcff",cyan:"#a8f5e2",violet:"#6fd6c4",blue:"#2a8a84",
    galaxy:"linear-gradient(120deg,#4f9a94 0%,#a8f5e2 28%,#ffffff 50%,#cfe3ee 66%,#8fd8cc 84%,#3f8a84 100%)",
    x:{gold:"#e6f1f4",text:"#f2fbfc",dim:"#b4cfd4",line:"rgba(168,245,226,.26)",panel:"rgba(8,26,32,.62)"}},
  toxic:{bg:"#03100a",sky:"hue-rotate(-120deg) saturate(1.2)",pink:"#b6ff3c",cyan:"#59ffb0",violet:"#2fbf5a",blue:"#0f7a3a",
    galaxy:"linear-gradient(120deg,#0f7a3a,#2fbf5a 30%,#b6ff3c 52%,#e9ff8a 66%,#2fbf5a 84%,#0f5a2a)"},
  sunset:{bg:"#120612",sky:"hue-rotate(70deg) saturate(1.3)",pink:"#ff6fae",cyan:"#ffb36b",violet:"#ff7a59",blue:"#b8456a",
    galaxy:"linear-gradient(120deg,#6a2a6e,#ff7a59 30%,#ffb36b 52%,#ff6fae 70%,#6a2a6e)"}};
const skinVars=p=>`--pink:${p.pink};--cyan:${p.cyan};--violet:${p.violet};--blue:${p.blue};--galaxy:${p.galaxy}`+(p.x?Object.keys(p.x).map(k=>`;--${k}:${p.x[k]}`).join(""):"");
function skinCSS(){ return Object.keys(SKINS).filter(k=>k!=="galaxy").map(k=>{ const p=SKINS[k], h=`html[data-skin="${k}"]`;
  return `${h}{${skinVars(p)}}${h} #sky{filter:${p.sky}}${h} body{background:${p.bg}}${h}[data-view="quest"] #app::before{filter:${p.sky}}`; }).join("\n"); }
/* ---------- the starter book: THE ONE SETTING for the first-book walk ----------
   A brand-new fan starts with no Quest Book. "Start my Book" gives them a welcome gift of exactly the starter's
   price in Moonshards, and they buy the starter book with it in this shop (zero net cost).
   Fans from before this change keep LEGACY_COVER for free, forever (grantLegacy). */
const STARTER_BOOK={id:"cov-luna", cost:25};
const LEGACY_COVER="cov-luna";
{ const it=ITEMS.find(i=>i.id===STARTER_BOOK.id); if(it) it.cost=STARTER_BOOK.cost; }
const DEFAULTS={cover:STARTER_BOOK.id,skin:"skin-galaxy",sleeve:"slv-clear",title:"ttl-none",flair:"fl-none"};
/* Ghost Light frames: silver copies of the sticker frames (img/frames/ghost, same names) */
const GHOST_FRAMES={".sp-g0":"g0",".sp-g1":"g1",".sp-g2":"g2",".sp-g3":"g3",".sp-g4":"g4",".sp-g5":"g5",".sp-g6":"g6",".sp-g7":"g7","nav.stkp":"nav","#qhudbar.stkp":"hudbar",
  ".sp-player":"player",".sp-tracks":"tracks",".sp-poll":"poll",".sp-chips":"chips",".sp-mini":"mini",".qhud":"qhud",".qtrack":"qtrack",
  ".qstat:nth-child(1)":"st1",".qstat:nth-child(2)":"st2",".qstat:nth-child(3)":"st3",".qstat:nth-child(4)":"st4"};

/* ---------- crest flair: animated effects layered around the level crest ----------
   Each flair = a back layer (behind the crest art) and a front layer (over it), built from a few
   absolutely placed <i>s that only animate transform/opacity. Sizes use container units (cqw) so the
   same markup works on the 38px HUD crest and the big shop preview. */
const prnd=(i,s)=>{ const x=Math.sin(i*127.1+s*311.7)*43758.5453; return x-Math.floor(x); }; /* stable pseudo random */
const r2=n=>Math.round(n*100)/100;
function fxLayers(k){ const B=[],F=[], st=o=>Object.keys(o).map(a=>`--${a}:${o[a]}`).join(";");
  const add=(arr,c,o,inner,extra)=>arr.push(`<i class="${c}" style="${st(o||{})}${extra?";"+extra:""}">${inner||""}</i>`);
  const rim=(deg,r)=>{ const a=deg*Math.PI/180; return {x:r2(Math.sin(a)*r)+"cqw",y:r2(-Math.cos(a)*r)+"cqw"}; };
  const star=(n,r1,r2_,seed)=>{ const p=[]; for(let j=0;j<n*2;j++){ const a=j*Math.PI/n, r=(j%2?r2_:r1)*(j%2?1:.9+prnd(j,seed)*.2); p.push(`${r2(50+Math.sin(a)*r)}% ${r2(50-Math.cos(a)*r)}%`); } return `clip-path:polygon(${p.join(",")})`; };
  if(k==="ember"){
    add(B,"aura");
    for(let n=0;n<13;n++){ const th=-135+n*22.5, f=.35+.65*((1+Math.cos(th*Math.PI/180))/2);
      add(B,"tng",Object.assign(rim(th,25),{r:r2(th*.42)+"deg",h:r2(34*f+8)+"cqw",d:r2(.42+prnd(n,1)*.38)+"s",dl:-r2(prnd(n,2))+"s"})); }
    for(let n=0;n<7;n++){ const th=-75+n*25, f=.5+.5*((1+Math.cos(th*Math.PI/180))/2);
      add(B,"tng hot",Object.assign(rim(th,27),{r:r2(th*.35)+"deg",h:r2(20*f+5)+"cqw",d:r2(.35+prnd(n,3)*.3)+"s",dl:-r2(prnd(n,4))+"s"})); }
    add(B,"rim");
    for(let n=0;n<10;n++) add(F,"spk",{x:r2((prnd(n,5)-.5)*46)+"cqw",y:r2(-14-prnd(n,6)*12)+"cqw",dx:r2((prnd(n,7)-.5)*26)+"cqw",
      d:r2(1+prnd(n,8)*1.1)+"s",dl:-r2(prnd(n,9)*2.1)+"s",s:r2(1.8+prnd(n,10)*1.8)+"cqw"});
  } else if(k==="frost"){
    add(B,"aura"); add(B,"ice a","","",star(14,49,33,1)); add(B,"ice b","","",star(10,42,31,2)); add(B,"rim");
    for(let n=0;n<6;n++){ const th=n*60+prnd(n,11)*30; add(F,"gl",Object.assign(rim(th,33+prnd(n,12)*10),{d:r2(1.6+prnd(n,13)*1.4)+"s",dl:-r2(prnd(n,14)*3)+"s",s:r2(6+prnd(n,15)*5)+"cqw"})); }
    for(let n=0;n<9;n++) add(F,"snw",{x:r2((prnd(n,16)-.5)*84)+"cqw",dx:r2((prnd(n,17)-.5)*14)+"cqw",d:r2(3+prnd(n,18)*2.5)+"s",dl:-r2(prnd(n,19)*5)+"s",s:r2(1.4+prnd(n,20)*1.4)+"cqw",sy:r2((prnd(n,43)-.1)*80)+"cqh"});
  } else if(k==="venom"){
    add(B,"aura");
    for(let n=0;n<14;n++){ const th=n*360/14, low=(1-Math.cos(th*Math.PI/180))/2; add(B,"blb",Object.assign(rim(th,28+low*3),{s:r2(11+low*8+prnd(n,21)*3)+"cqw",d:r2(.9+prnd(n,22)*.9)+"s",dl:-r2(prnd(n,23)*1.8)+"s"})); }
    add(B,"rim");
    [150,172,192,212].forEach((th,n)=>add(F,"drp",Object.assign(rim(th,30),{d:r2(2.2+prnd(n,24)*1.4)+"s",dl:-r2(prnd(n,25)*3)+"s"})));
    for(let n=0;n<7;n++) add(F,"bub",{x:r2((prnd(n,26)-.5)*50)+"cqw",y:r2(-16-prnd(n,27)*10)+"cqw",dx:r2((prnd(n,28)-.5)*12)+"cqw",d:r2(1.4+prnd(n,29)*1.2)+"s",dl:-r2(prnd(n,30)*2.6)+"s",s:r2(2.6+prnd(n,31)*2.6)+"cqw"});
  } else if(k==="void"){
    add(B,"core"); add(B,"vx",{},Array.from({length:7},(_,n)=>`<b class="vr" style="--k:${n}"></b>`).join("")); add(B,"vx v3"); add(B,"rim");
    [{t:-18,a:44,b:12,d:2.6},{t:22,a:40,b:14,d:3.4}].forEach((o,j)=>{ for(let n=0;n<3;n++){ const ph=-(o.d*n/3)-j*.4;
      add(F,"orb",{t:o.t+"deg",a:o.a+"cqw",b:o.b+"cqw",h:r2(o.d/2)+"s",dl:r2(ph)+"s",dq:r2(ph-o.d/4)+"s",s:r2(4+prnd(n+j*3,32)*2.4)+"cqw"},`<i class="ox"><b class="oy"></b></i>`); } });
  } else if(k==="storm"){
    add(B,"aura"); add(B,"plz");
    const P=[]; for(let g=0;g<7;g++){ const a0=g*51.4+prnd(g,33)*20;
      for(let v=0;v<2;v++){ let d=""; const seg=7, span=38+prnd(g+v,34)*22;
        for(let s=0;s<=seg;s++){ const a=(a0+span*s/seg)*Math.PI/180, r=37+(s%2?1:-1)*(1.5+prnd(g*9+s+v*31,35)*3.2); d+=(s?"L":"M")+r2(50+Math.sin(a)*r)+" "+r2(50-Math.cos(a)*r); }
        const fa=(a0+span*.5)*Math.PI/180, fr=[39,44,42,48]; let fk="M"+r2(50+Math.sin(fa)*37)+" "+r2(50-Math.cos(fa)*37);
        fr.forEach((r,q)=>{ const aa=fa+(q%2?.06:-.05)*(v?1:-1); fk+="L"+r2(50+Math.sin(aa)*r)+" "+r2(50-Math.cos(aa)*r); });
        const dd=r2(.9+prnd(g,36+v)*1.1), dl=-r2(prnd(g,38+v)*2.5);
        P.push(`<g class="zap v${v}" style="--d:${dd}s;--dl:${dl}s"><path class="zg" d="${d}${fk}"/><path class="zc" d="${d}${fk}"/></g>`); } }
    F.push(`<svg viewBox="0 0 100 100" preserveAspectRatio="none">${P.join("")}</svg>`);
    for(let n=0;n<6;n++){ const th=prnd(n,40)*360; add(F,"zsp",Object.assign(rim(th,38),{d:r2(.7+prnd(n,41)*.9)+"s",dl:-r2(prnd(n,42)*1.6)+"s"})); }
  }
  return [`<span class="fx flb" data-f="${k}" aria-hidden="true">${B.join("")}</span>`,`<span class="fx flf" data-f="${k}" aria-hidden="true">${F.join("")}</span>`]; }
/* a stand-alone crest with its flair, for shop tiles and the big preview */
function crestFX(k,src,lv){ const L=k&&k!=="none"?fxLayers(k):["",""];
  return `<span class="fxc" data-f="${k||"none"}">${L[0]}<img src="${esc(src)}" alt="">${lv!=null?`<b>${esc(lv)}</b>`:""}${L[1]}</span>`; }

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
/* a fan with no book yet has no cover at all (null), never a silent fallback to the moth */
const equip=()=>{ const e=Object.assign({},DEFAULTS,S.get("shardEquip",{})); if(needsBook()){ e.cover=null; return e; } if(!ART_COVERS.includes(e.cover)) e.cover=DEFAULTS.cover; return e; };
/* ---------- has this fan got a Quest Book? ----------
   nq_book is decided once by the first script in index.html, before anything else is saved:
   "new" = this phone had never opened the app (no book yet), "old" = a fan from before (keeps the moth, moved to "have"),
   "have" = has a book. Missing or unreadable counts as "old", so any doubt leaves a fan exactly as they were. */
function book(){ const b=S.get("book","old"); return b==="new"||b==="have"?b:"old"; }
function needsBook(){ return book()==="new"; }
function gotBook(){ S.set("book","have"); S.set("bookWalk",0); try{ document.dispatchEvent(new CustomEvent("nq:book")); }catch(_){} }
function keepLegacy(o){ o.owned=o.owned||[]; if(!o.owned.includes(LEGACY_COVER)) o.owned=o.owned.concat(LEGACY_COVER); o.equip=o.equip||{}; if(!o.equip.cover) o.equip.cover=LEGACY_COVER; return o; }
function grantLegacy(){ const o=keepLegacy({owned:owned(),equip:S.get("shardEquip",{})}); S.set("shardOwned",o.owned); S.set("shardEquip",o.equip);
  const g=S.get("godBackup",null); if(g) S.set("godBackup",Object.assign(keepLegacy(g),{book:"have"}));
  if(book()!=="have"){ gotBook(); try{ apply(); refresh(); }catch(_){} } }
function equipped(type){ return equip()[type]; }
function setEquip(type,id){ const e=S.get("shardEquip",{}); e[type]=id; S.set("shardEquip",e); if(type==="cover"&&needsBook()) gotBook(); apply(); }
function buy(id,quiet){ const it=ITEMS.find(x=>x.id===id); if(!it||isOwned(it)) return false;
  if(bal<it.cost){ note(`You need ${fmt(it.cost-bal)} more Moonshards`); sfx("bonk"); return false; }
  const first=it.type==="cover"&&needsBook();
  bal-=it.cost; S.set("shards",bal); S.set("shardOwned",owned().concat(id)); setEquip(it.type,id); sfx("buy");
  if(first){ S.set("bookWalk",0); firstBookJustBought=true; note("Your Quest Book is ready ✦"); } else if(!quiet) note(`${it.name} unlocked and equipped ✦`); refresh(); return true; }
let firstBookJustBought=false;
/* how many looks you could buy right now (not owned, cost within balance) */
function shopList(type){ const l=ITEMS.filter(i=>(!type||i.type===type)&&(i.type!=="cover"||ART_COVERS.includes(i.id))); if(type==="cover"&&needsBook()) l.sort((a,b)=>(b.id===STARTER_BOOK.id)-(a.id===STARTER_BOOK.id)); return l; }
function affordable(){ return shopList().filter(i=>!isOwned(i)&&i.cost<=bal).length; }

/* ---------- apply cosmetics ---------- */
let liveSkin=null, liveFlair=null; /* "try it live": a skin or flair shown for 10 seconds, never saved */
const curFlair=()=>liveFlair||equip().flair.replace("fl-","");
/* put the flair layers on every level crest in the app (HUD crest .lvc, book crest .lvc2) */
function decorate(){ const f=curFlair();
  document.querySelectorAll(".lvc,.lvc2").forEach(el=>{ const b=el.querySelector(":scope>.flb");
    if(b&&b.dataset.f===f) return; el.querySelectorAll(":scope>.fx").forEach(x=>x.remove()); if(f==="none") return;
    const L=fxLayers(f); el.insertAdjacentHTML("afterbegin",L[0]); el.insertAdjacentHTML("beforeend",L[1]); }); }
/* Ghost Light: drifting fog and wisps behind the app */
function ghostFx(on){ let g=document.getElementById("ghostFx"); const app=document.getElementById("app");
  if(!on){ if(g) g.remove(); return; } if(g||!app) return;
  g=document.createElement("div"); g.id="ghostFx"; g.setAttribute("aria-hidden","true");
  g.innerHTML=`<i class="gm"></i><i class="gf g1"></i><i class="gf g2"></i>`+[[12,26,0],[58,34,-9],[80,22,-17],[34,30,-24],[70,28,-31]].map(([x,d,dl],n)=>`<i class="gw" style="--x:${x}vw;--d:${d}s;--dl:${dl}s;--sw:${n%2?-1:1}"></i>`).join("");
  app.insertBefore(g,app.firstChild); }
function apply(){ const e=equip(), root=document.documentElement;
  root.dataset.skin=liveSkin||e.skin.replace("skin-",""); root.dataset.flair=curFlair();
  ghostFx(root.dataset.skin==="ghost");
  const ts=titleStyle(); if(ts) root.dataset.ttl=ts.cls; else delete root.dataset.ttl;
  if(e.cover) document.querySelectorAll(".qbook").forEach(b=>{ b.dataset.cover=e.cover.replace("cov-",""); b.dataset.sleeve=e.sleeve.replace("slv-",""); const c=b.querySelector(".qcover.painted"); if(c){ c.style.setProperty("--cov",`url(img/book/cover-${e.cover.replace("cov-","")}.webp)`); window.__nqPrepOpenArt&&window.__nqPrepOpenArt(); } });
  if(window.QUEST&&QUEST.refreshBar) try{ QUEST.refreshBar(); }catch(_){}
  decorate(); }
/* crests can be (re)built by quest.js after apply(): add the flair when a new one shows up */
let decoT=0; try{ new MutationObserver(()=>{ if(decoT) return; decoT=requestAnimationFrame(()=>{ decoT=0; if(curFlair()!=="none"&&[...document.querySelectorAll(".lvc,.lvc2")].some(el=>!el.querySelector(":scope>.flb"))) decorate(); }); }).observe(document.body,{childList:true,subtree:true}); }catch(_){}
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
  return `<div class="skm${big?" big":""}" data-sk="${k}" style="--sb:${p.bg};--sf:${p.sky};${skinVars(p)}" aria-hidden="true">
    <i class="skm-sky"></i><i class="skm-stars"></i>${k==="ghost"?`<i class="skm-fog"></i><i class="skm-wisp"></i><i class="skm-wisp w2"></i>`:""}
    <div class="skm-hd"><img class="skm-logo" src="img/logo.webp" alt=""><span class="skm-mini"><img src="img/icons/music.webp" alt=""><i></i><i></i></span><img class="skm-snd" src="img/icons/u-sound.webp" alt=""></div>
    <div class="skm-pn"><div class="skm-top"><span class="skm-cr"><img src="${esc(m.lvImg)}" alt=""><b>${esc(m.lv)}</b></span>
      <span class="skm-md"><span class="skm-tt">${ts&&ts.icon?`<img src="${esc(ts.icon)}" alt="">`:""}<b class="ttx" data-tl="${tl}">${esc(tt)}</b></span><span class="skm-wave">${WAVE.map((h,i)=>`<i style="height:${h*100}%"${i<6?' class="on"':""}></i>`).join("")}</span></span>
      <span class="skm-cur"><span><img src="img/icons/gem.webp" alt=""><b>${esc(m.stardust)}</b></span><span class="msh"><img src="${ICON}" alt=""><b>${fmt(bal)}</b></span></span></div>
      <div class="skm-path"><i></i><i class="on"></i><i></i><i></i><i></i></div></div>
    <div class="skm-h2">Quest Book</div>
    <div class="skm-book"><img src="img/book/cover-${esc((e.cover||STARTER_BOOK.id).replace("cov-",""))}.webp" alt=""></div>
    <div class="skm-nav"><img src="img/icons/home.webp" alt=""><img src="img/icons/shows.webp" alt=""><span class="skm-orb"><img src="img/icons/u-book.webp" alt=""></span><img src="img/icons/music.webp" alt=""><img src="img/icons/hanger.webp" alt=""></div></div>`; }
/* a real card in the sleeve, layered the way the Quest Book layers it */
function sleeveCard(k,cls,art){ return `<div class="slc${cls?" "+cls:""}" data-sleeve="${k}"><img src="${art||CARD_ART}" alt="" loading="lazy">${k==="clear"?"":`<i class="slf"></i>`}<i class="sls"></i></div>`; }
function preview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pv pv-cover pv-art"><img src="img/book/cover-${k}.webp" alt="" loading="lazy"></div>`;
  if(it.type==="skin") return `<div class="pv pv-skin2">${skinMock(k)}</div>`;
  if(it.type==="sleeve") return `<div class="pv pv-sleeve2">${sleeveCard(k)}</div>`;
  if(it.type==="title") return `<div class="pv pv-title2">${plate(it)}</div>`;
  const m=me(); return `<div class="pv pv-flair" data-flair="${k}">${crestFX(k,m.lvImg,m.lv)}</div>`; }
/* big "try it on" previews for the sheet */
function bigPreview(it){ const k=it.id.split("-")[1];
  if(it.type==="cover") return `<div class="pvbook"><div class="pvb3"><img src="img/book/cover-${k}.webp" alt="${esc(it.name)} cover"><i class="pvspine"></i><i class="pvpages"></i></div></div>`;
  if(it.type==="skin") return `<div class="pvsk">${skinMock(k,true)}</div>`;
  if(it.type==="sleeve") return `<div class="pvsl2">${sleeveCard(k,"back","img/cards/back.jpg")}${sleeveCard(k,"front")}</div>`;
  if(it.type==="title") return `<div class="pvttl">${plate(it,true)}<span class="pvttlh">Shown on your top panel</span></div>`;
  const m=me(); return `<div class="pvfl" data-flair="${k}"><i class="pvfl-bg"></i>${crestFX(k,m.lvImg,m.lv)}<i class="pvfl-floor"></i><span class="pvttlh">Plays around the level crest on your top panel</span></div>`; }
const TYPE_NAME={cover:"Quest Book cover",skin:"App skin",sleeve:"Card sleeves",title:"Title",flair:"Crest flair"};
/* tap a look: preview sheet, nothing is spent until "Buy" */
function tryOn(id,re){ const it=ITEMS.find(x=>x.id===id); if(!it||typeof openSheet!=="function") return;
  if(!re&&isNew(it)){ markSeen(it.id); setTimeout(renderShop,0); }
  const own=isOwned(it), on=equipped(it.type)===it.id, need=it.cost-bal;
  const act=on?`<button class="btn full shgo2" disabled>Equipped ✓</button>`
    :own?`<button class="btn full shgo2" id="shPvEq">Equip</button>`
    :need>0?`<button class="btn full shgo2 short" disabled>Need ${fmt(need)} more <img src="${ICON}" alt="Moonshards"></button>`
    :`${needsBook()&&it.id===STARTER_BOOK.id?`<div class="shbuytap" aria-hidden="true"><b>Tap to buy your book</b><i></i></div>`:""}<button class="btn full shgo2${needsBook()&&it.id===STARTER_BOOK.id?" shbuyglow":""}" id="shPvBuy">Buy for ${fmt(it.cost)} <img src="${ICON}" alt="Moonshards"></button>`;
  const live=(it.type==="skin"||(it.type==="flair"&&it.id!=="fl-none"))&&!on?`<button class="btn ghost full shlivebtn" id="shPvLive"><span class="lvdot"></span>Try it live for 10 seconds</button>`:"";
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
  if(firstBookJustBought){ firstBookJustBought=false; if(a){ a.innerHTML=`<img src="img/icons/u-book.webp" alt="" style="width:30px;height:30px;margin:-6px 0">Open my Quest Book`; a.onclick=()=>{ sfx(); closeSheet(); if(typeof go==="function") go("quest/cards"); }; }
    const h=pv.querySelector(".shpvn"); if(h) h.textContent="Your Quest Book is ready"; const d=pv.querySelector(".shpvd"); if(d) d.textContent="Every card you scan at a show goes inside. You can change the cover any time in this shop."; }
  const lv=$("#shPvLive"); if(lv) lv.remove();
  const x=$("#shPvX"); if(x) x.textContent="Close";
  const b=pv.querySelector(".shpvbal"); if(b) b.innerHTML=`<img src="${ICON}" alt="">${bought?`${esc(it.name)} is yours · <b>${fmt(bal)}</b> left`:`${esc(it.name)} is on`}`; }
/* "Try it live": the real app wears the skin for 10 seconds, then goes back unless it was bought */
let liveT=null;
function startLive(it){ stopLive(true); const k=it.id.replace(/^(skin|fl)-/,""); if(it.type==="flair") liveFlair=k; else liveSkin=k; apply();
  if(it.type==="flair"){ const m=$("#main"); if(m) m.scrollTo({top:0,behavior:"smooth"}); }
  let n=10, bar=$("#shLive"); if(!bar){ bar=document.createElement("div"); bar.id="shLive"; bar.setAttribute("role","status"); document.body.appendChild(bar); }
  const draw=()=>{ bar.innerHTML=`<span class="lvdot"></span><span class="lvt">Trying <b>${esc(it.name)}</b></span><span class="lvn">${n}</span><button type="button" id="shLiveBack">Back to shop</button>`;
    $("#shLiveBack").onclick=()=>{ sfx(); stopLive(); tryOn(it.id); }; };
  draw(); bar.classList.add("show");
  liveT=setInterval(()=>{ if(--n<=0){ stopLive(); tryOn(it.id); } else { const c=bar.querySelector(".lvn"); if(c) c.textContent=n; } },1000); }
function stopLive(quiet){ if(liveT){ clearInterval(liveT); liveT=null; } const b=$("#shLive"); if(b) b.classList.remove("show");
  if(liveSkin||liveFlair){ const w=liveSkin?"skin":"crest flair"; liveSkin=null; liveFlair=null; apply(); if(!quiet) note(`Back to your own ${w}`); } }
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
function tile(it,e){ const starter=needsBook()&&it.id===STARTER_BOOK.id; return tile0(it,e).replace(/^<button type="button" class="shitem /,starter?'<button type="button" class="shitem shstart ':'<button type="button" class="shitem ').replace(/(data-pv="[^"]+"[^>]*>)/,starter?'$1<em class="shstarter">Your starter book</em><span class="shtapme" aria-hidden="true"><b>Tap me</b><i></i></span><span class="shsweep" aria-hidden="true"></span><span class="shsparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>':'$1'); }
function tile0(it,e){ const own=isOwned(it), on=e[it.type]===it.id, can=!own&&it.cost<=bal, nw=isNew(it);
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
  el.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{ sfx(); tryOn(b.dataset.pv); });
  paintCoach(el); }
/* ---------- the first-book walk: one gold tip under Book covers, pointing at the starter book ----------
   Not a modal: nothing is covered. Tapping the starter opens the normal try-it-on sheet, where "Buy" gets the book.
   The fan always taps the starter and buys it themselves (no skip). */
const walkOn=()=>needsBook()&&(S.get("bookWalk",0)|0)>0;
const waitingCards=()=>{ try{ return window.__nqWaiting?window.__nqWaiting():[]; }catch(_){ return []; } };
function giveGift(){ if(S.get("bookGift",false)) return; S.set("bookGift",true); bump(STARTER_BOOK.cost,"Welcome gift"); }
function startWalk(){ if(!needsBook()){ if(typeof go==="function") go("quest/cards"); return; }
  giveGift(); S.set("bookWalk",1); coachShown=false;
  if(typeof go==="function") go("store/shards"); else renderShop();
  setTimeout(()=>{ const r=document.querySelector("#qshop .s-cover"); if(r) r.scrollIntoView({behavior:"smooth",block:"center"}); const st=document.querySelector("#qshop .shrow.r-cover"); if(st) st.scrollLeft=0; },450); }
function quickBook(){ if(!needsBook()) return; giveGift(); const it=ITEMS.find(i=>i.id===STARTER_BOOK.id)||ITEMS[0];
  if(isOwned(it)) setEquip("cover",it.id); else if(bal>=it.cost) buy(it.id,true);
  else { S.set("shardOwned",owned().concat(it.id)); setEquip("cover",it.id); } /* gift already spent elsewhere: never leave a fan without a book */
  firstBookJustBought=false; S.set("bookWalk",0); refresh(); }
let coachShown=false;
function paintCoach(el){ const sec=el.querySelector(".s-cover"); if(!sec||!walkOn()) return;
  const it=ITEMS.find(i=>i.id===STARTER_BOOK.id), wc=waitingCards();
  sec.classList.add("walking");
  const co=document.createElement("div"); co.className="shcoach"; co.setAttribute("role","note");
  co.innerHTML=`${wc.length?`<span class="cowait" aria-hidden="true"><img src="${esc(wc[0].art)}" alt="">${wc.length>1?`<i>×${wc.length}</i>`:""}</span>`:`<img class="cogift" src="${ICON}" alt="">`}
    <p><b>${fmt(STARTER_BOOK.cost)} Moonshards, on us ✦</b>${wc.length?`Your card is waiting. `:""}Tap the <b>${esc(it.name)}</b> to get your first Quest Book.</p>`;
  sec.querySelector(".shcat").after(co);
  if(!coachShown&&el.offsetParent){ coachShown=true; setTimeout(()=>{ const t=sec.querySelector(".shstart")||sec; t.scrollIntoView({behavior:"smooth",block:"center"}); },120); } }

/* ---------- styles ---------- */
const css=`
/* app skins: recolor the theme and the sky, stickers keep their own colors (built from SKINS) */
${skinCSS()}
/* crest flair */
/* crest flair: see FLAIR_CSS */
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
/* first-book walk: the starter book glows gold, with a ribbon, and a tip sits right under "Book covers" */
.shitem.shstart{outline:3px solid #ffe28a;outline-offset:3px;animation:shstartglow 1.6s ease-in-out infinite;z-index:2}
@keyframes shstartglow{0%,100%{box-shadow:0 0 14px rgba(255,226,138,.45)}50%{box-shadow:0 0 0 5px rgba(255,226,138,.2),0 0 30px rgba(255,226,138,.85)}}
.shstarter{position:absolute;top:-8px;left:50%;transform:translateX(-50%) rotate(-3deg);z-index:5;white-space:nowrap;font-style:normal;font-size:10.5px;font-weight:900;letter-spacing:.05em;color:#1a1030;background:#9dffd0;border-radius:7px;padding:2px 8px;box-shadow:0 2px 0 #1a4a3a}
.shcoach{position:relative;display:flex;align-items:center;gap:10px;margin:2px 0 10px;padding:11px 12px;border-radius:14px;border:2px solid #ffe28a;background:linear-gradient(170deg,#2c1f62,#130d34);box-shadow:0 8px 22px rgba(0,0,0,.45),0 0 22px -6px rgba(255,226,138,.7);flex-wrap:wrap;animation:shcopop .4s cubic-bezier(.2,1.3,.4,1)}
.shcoach:after{content:"";position:absolute;bottom:-9px;left:42px;width:14px;height:14px;background:#130d34;border-right:2px solid #ffe28a;border-bottom:2px solid #ffe28a;transform:rotate(45deg)}
@keyframes shcopop{from{opacity:0;transform:translateY(-6px) scale(.97)}}
.shcoach .cogift{width:40px;height:40px;flex:none;filter:drop-shadow(0 0 10px rgba(200,140,255,.8));animation:shcobob 2.4s ease-in-out infinite}
@keyframes shcobob{50%{transform:translateY(-3px) rotate(-6deg)}}
.shcoach p{flex:1;min-width:0;margin:0;font-size:14px;line-height:1.38;color:#efeaff}
.shcoach p b:first-child{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:19px;color:#ffe28a;line-height:1.1;margin-bottom:2px}
.shcoach p b{color:#ffe28a}
.shcoach .coskip{flex:1 0 100%;min-height:40px;margin-top:2px;background:none;border:0;font:700 13.5px Outfit,sans-serif;color:#cfc4ff;text-decoration:underline;text-underline-offset:3px}
.shcoach .cowait{position:relative;flex:none;width:36px;height:50px}
.shcoach .cowait img{width:36px;height:50px;object-fit:cover;border-radius:4px;border:1.5px solid #ffe28a;transform:rotate(6deg);box-shadow:0 3px 8px rgba(0,0,0,.6),0 0 10px rgba(255,226,138,.5)}
.shcoach .cowait i{position:absolute;right:-6px;bottom:-6px;font-style:normal;font-size:10px;font-weight:900;color:#1a1030;background:#9dffd0;border-radius:6px;padding:1px 4px}
@media (prefers-reduced-motion:reduce){.shitem.shstart,.shcoach,.shcoach .cogift{animation:none}}
/* louder: the starter book pulses, shines and sparkles, with a bouncing "Tap me"; the other covers step back */
.s-cover.walking .shitem:not(.shstart){opacity:.38;filter:saturate(.5) brightness(.8);transform:scale(.94)}
/* room for the starter's glow: the row scrolls sideways, so anything outside its padding would be cut off */
#qshop .s-cover.walking .shrow{padding:40px 14px 40px 40px;margin-top:-30px;margin-bottom:-24px;scroll-padding:0 40px}
.shitem.shstart{outline:3px solid #ffe28a;outline-offset:3px;border-color:#ffe28a!important;animation:shstartglow 1.2s ease-in-out infinite,shstartbeat 1.2s ease-in-out infinite;overflow:visible!important}
@keyframes shstartglow{0%,100%{box-shadow:0 0 18px 2px rgba(255,226,138,.55),0 0 0 0 rgba(255,226,138,.5)}50%{box-shadow:0 0 42px 10px rgba(255,214,120,.95),0 0 0 10px rgba(255,226,138,0)}}
@keyframes shstartbeat{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
.shstart .shsweep{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:3}
.shstart .shsweep:after{content:"";position:absolute;top:-20%;bottom:-20%;width:45%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,250,220,.75),transparent);transform:skewX(-18deg);animation:shsweep 2s ease-in-out infinite}
@keyframes shsweep{0%{left:-60%}55%,100%{left:130%}}
.shstart .shsparks{position:absolute;inset:-14px;pointer-events:none;z-index:4}
.shstart .shsparks i{position:absolute;width:10px;height:10px;background:#fff6cf;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);filter:drop-shadow(0 0 6px #ffd66b);animation:shspark 1.6s ease-in-out infinite}
.shstart .shsparks i:nth-child(1){left:2px;top:22%;animation-delay:0s}.shstart .shsparks i:nth-child(2){right:0;top:12%;animation-delay:.35s;width:14px;height:14px}
.shstart .shsparks i:nth-child(3){right:4px;bottom:26%;animation-delay:.7s}.shstart .shsparks i:nth-child(4){left:8px;bottom:10%;animation-delay:1.05s;width:13px;height:13px}.shstart .shsparks i:nth-child(5){left:46%;bottom:-2px;animation-delay:1.3s}
@keyframes shspark{0%,100%{opacity:0;transform:scale(.2) rotate(0)}50%{opacity:1;transform:scale(1.1) rotate(45deg)}}
.shstart .shtapme{position:absolute;left:50%;top:34%;z-index:6;display:flex;flex-direction:column;align-items:center;transform:translateX(-50%);animation:shtapbounce .9s ease-in-out infinite;pointer-events:none}
.shstart .shtapme b{font:400 17px 'Metal Mania',cursive;letter-spacing:.04em;color:#2a1546;background:linear-gradient(180deg,#fff3c4,#f5c55a);border:2px solid #fff;border-radius:99px;padding:3px 12px;white-space:nowrap;box-shadow:0 3px 0 #8a5a14,0 0 18px rgba(255,214,120,.95)}
.shstart .shtapme i{width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-top:11px solid #f5c55a;filter:drop-shadow(0 2px 0 #8a5a14)}
@keyframes shtapbounce{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,7px)}}
.shstart .shstarter{top:auto;bottom:-10px}
.shstart .shnew{display:none}
/* try-on sheet: the Buy button for the starter book */
.shbuytap{display:flex;flex-direction:column;align-items:center;margin:2px 0 4px;animation:shtapbounce2 .9s ease-in-out infinite}
.shbuytap b{font:400 18px 'Metal Mania',cursive;color:#ffe28a;text-shadow:0 0 12px rgba(255,214,120,.9)}
.shbuytap i{width:0;height:0;border-left:10px solid transparent;border-right:10px solid transparent;border-top:12px solid #ffe28a;filter:drop-shadow(0 0 6px rgba(255,214,120,.9))}
@keyframes shtapbounce2{50%{transform:translateY(6px)}}
.shgo2.shbuyglow{position:relative;overflow:hidden;background:linear-gradient(180deg,#fff2bd,#f6c75a 55%,#d99a2b)!important;color:#2a1546!important;border:2px solid #fff6d6!important;font-size:22px!important;min-height:60px;
  animation:shbuypulse 1.1s ease-in-out infinite;text-shadow:0 1px 0 rgba(255,255,255,.6)!important}
.shgo2.shbuyglow:after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);transform:skewX(-18deg);animation:shsweep 1.8s ease-in-out infinite}
@keyframes shbuypulse{0%,100%{box-shadow:0 4px 0 #8a5a14,0 0 16px 2px rgba(255,214,120,.6);transform:scale(1)}50%{box-shadow:0 4px 0 #8a5a14,0 0 40px 12px rgba(255,214,120,.95);transform:scale(1.035)}}
@media (prefers-reduced-motion:reduce){.shitem.shstart,.shstart .shsweep:after,.shstart .shsparks i,.shstart .shtapme,.shbuytap,.shgo2.shbuyglow,.shgo2.shbuyglow:after{animation:none}}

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
/* ===== crest flair effects (markup from fxLayers) ===== */
const FLAIR_CSS=`
.fx{position:absolute;inset:-40%;pointer-events:none;container-type:size;display:block}
.flb{z-index:0}.flf{z-index:2}
.lvc>img,.lvc2>img,.fxc>img{z-index:1}
.lvc>b,.lvc2>b,.fxc>b{position:relative;z-index:3}
#qhudbar .md{position:relative;z-index:4}
.fx i,.fx svg{position:absolute;left:50%;top:50%;display:block}
.fx svg{left:0;top:0;width:100%;height:100%;overflow:visible}
.fx .aura,.fx .rim,.fx .ice,.fx .core,.fx .vx,.fx .plz{left:0;top:0;width:100%;height:100%;border-radius:50%}
@keyframes fxPulse{50%{transform:scale(1.07);opacity:.78}}
@keyframes fxSpin{to{transform:rotate(360deg)}}
/* Ember: licking flames + rising sparks */
[data-f="ember"] .aura{background:radial-gradient(circle closest-side,rgba(255,170,60,.95) 52%,rgba(255,100,20,.6) 64%,rgba(255,60,0,.22) 80%,transparent 98%);animation:fxPulse 1.6s ease-in-out infinite}
.fx .tng{width:15cqw;height:var(--h);margin:calc(var(--h)*-1) 0 0 -7.5cqw;transform-origin:50% 100%;translate:var(--x) var(--y);rotate:var(--r);border-radius:50% 50% 45% 45%/80% 80% 20% 20%;
  background:radial-gradient(55% 62% at 50% 86%,#fff3b0 0,#ffc94a 24%,#ff7a1a 50%,rgba(235,45,0,.8) 70%,rgba(200,20,0,0) 100%);animation:fxLick var(--d) ease-in-out var(--dl) infinite alternate}
.fx .tng.hot{width:9cqw;margin-left:-4.5cqw;background:radial-gradient(50% 62% at 50% 86%,#fff 0,#fff1a0 30%,#ffb43a 62%,rgba(255,120,20,0) 100%)}
@keyframes fxLick{0%{transform:scale(.8,.7) skewX(-7deg)}45%{transform:scale(1.05,1.08) skewX(5deg)}100%{transform:scale(.92,1.28) skewX(-3deg)}}
[data-f="ember"] .rim{background:radial-gradient(circle closest-side,transparent 57%,rgba(255,230,140,.95) 61%,rgba(255,120,30,.55) 65%,transparent 71%)}
.fx .spk{width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);border-radius:50%;translate:var(--x) var(--y);background:radial-gradient(circle,#fff 0,#ffe08a 30%,rgba(255,120,30,.85) 55%,transparent 72%);animation:fxRise var(--d) linear var(--dl) infinite}
@keyframes fxRise{0%{transform:translate(0,0) scale(1);opacity:0}10%{opacity:1}70%{opacity:.9}100%{transform:translate(var(--dx),-36cqh) scale(.2);opacity:0}}
/* Frost: crystalline ice ring + drifting snow glints */
[data-f="frost"] .aura{background:radial-gradient(circle closest-side,rgba(200,245,255,.9) 52%,rgba(90,200,255,.5) 66%,rgba(60,150,255,.18) 82%,transparent 98%);animation:fxPulse 3s ease-in-out infinite}
.fx .ice.a{background:conic-gradient(from 10deg,#f4fdff,#8fd8ff,#ffffff,#4aa6ea,#e2f7ff,#7cc8ff,#ffffff,#3f96dc,#d4f2ff,#9fe0ff,#f4fdff);opacity:.95;animation:fxSpin 38s linear infinite}
.fx .ice.b{background:conic-gradient(from 40deg,#1f5f9e,#bfeaff,#3f8ed0,#ffffff,#2a74b8,#9fdcff,#1f5f9e);animation:fxSpin 26s linear infinite reverse}
[data-f="frost"] .rim{background:radial-gradient(circle closest-side,transparent 58%,rgba(255,255,255,.95) 61%,rgba(160,225,255,.6) 64%,transparent 69%)}
.fx .gl{width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);translate:var(--x) var(--y);background:radial-gradient(circle,#fff 0,#e8f9ff 30%,#7fd0ff 60%,transparent 72%);clip-path:polygon(50% 0,57% 43%,100% 50%,57% 57%,50% 100%,43% 57%,0 50%,43% 43%);animation:fxTw var(--d) ease-in-out var(--dl) infinite}
@keyframes fxTw{0%,100%{transform:scale(0) rotate(0);opacity:0}45%{transform:scale(1) rotate(45deg);opacity:1}62%{transform:scale(.7) rotate(65deg);opacity:.8}}
.fx .snw{width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);border-radius:50%;translate:var(--x) -46cqh;background:radial-gradient(circle,#fff 0,rgba(225,247,255,.9) 45%,transparent 72%);animation:fxSnow var(--d) linear var(--dl) infinite}
@keyframes fxSnow{0%{transform:translate(0,0);opacity:0}15%{opacity:1}50%{transform:translate(var(--dx),46cqh)}85%{opacity:.9}100%{transform:translate(0,92cqh);opacity:0}}
/* Venom: boiling slime ring, drips, bubbles */
[data-f="venom"] .aura{background:radial-gradient(circle closest-side,rgba(180,255,90,.85) 52%,rgba(60,220,80,.5) 66%,rgba(30,160,60,.18) 82%,transparent 98%);animation:fxPulse 2.2s ease-in-out infinite}
.fx .blb{width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);translate:var(--x) var(--y);border-radius:50%;background:radial-gradient(circle at 38% 32%,#f2ffb0 0,#a8ff3c 22%,#3fcf4a 55%,#127a30 85%,#0a4a1e 100%);animation:fxBoil var(--d) ease-in-out var(--dl) infinite alternate}
@keyframes fxBoil{0%{transform:scale(.72)}100%{transform:scale(1.12)}}
[data-f="venom"] .rim{background:radial-gradient(circle closest-side,transparent 58%,rgba(220,255,140,.8) 61%,transparent 65%)}
.fx .drp{width:5cqw;height:9cqw;margin:-1cqw 0 0 -2.5cqw;translate:var(--x) var(--y);transform-origin:50% 0;border-radius:50% 50% 50% 50%/35% 35% 65% 65%;background:radial-gradient(circle at 40% 70%,#f2ffb0 0,#a8ff3c 30%,#2fbf4a 70%,#0f6a2a 100%);animation:fxDrip var(--d) cubic-bezier(.5,0,.8,.6) var(--dl) infinite}
@keyframes fxDrip{0%{transform:translateY(-2cqh) scale(.5,.2);opacity:1}45%{transform:translateY(0) scale(.85,1)}62%{transform:translateY(2cqh) scale(.75,1.35)}88%{transform:translateY(22cqh) scale(.7,1);opacity:1}100%{transform:translateY(28cqh) scale(.6,.9);opacity:0}}
.fx .bub{width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);translate:var(--x) var(--y);border-radius:50%;box-shadow:inset 0 0 0 .6cqw #c8ff5a;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.95) 0 12%,rgba(160,255,80,.3) 30%,rgba(40,180,60,.15) 70%);animation:fxBub var(--d) ease-out var(--dl) infinite}
@keyframes fxBub{0%{transform:translate(0,0) scale(.3);opacity:0}15%{opacity:1}80%{transform:translate(var(--dx),-26cqh) scale(1);opacity:1}100%{transform:translate(var(--dx),-30cqh) scale(1.7);opacity:0}}
/* Void: swirling vortex + orbiting stars */
[data-f="void"] .core{background:radial-gradient(circle closest-side,#000 50%,rgba(40,0,80,.92) 62%,rgba(90,30,200,.5) 78%,transparent 98%)}
.fx .vx{animation:fxSpin 3.6s linear infinite}
.fx .vr{position:absolute;inset:0;border-radius:50%;rotate:calc(var(--k)*-21deg);opacity:calc(1 - var(--k)*.11);background:repeating-conic-gradient(from 0deg,rgba(40,0,90,0) 0deg,rgba(120,50,255,.75) 34deg,rgba(255,100,230,.9) 62deg,rgba(255,240,255,.95) 72deg,rgba(40,0,90,0) 120deg);
  -webkit-mask:radial-gradient(circle closest-side,transparent calc(58% + var(--k)*5.6%),#000 calc(59.5% + var(--k)*5.6%),#000 calc(63.5% + var(--k)*5.6%),transparent calc(65% + var(--k)*5.6%));mask:radial-gradient(circle closest-side,transparent calc(58% + var(--k)*5.6%),#000 calc(59.5% + var(--k)*5.6%),#000 calc(63.5% + var(--k)*5.6%),transparent calc(65% + var(--k)*5.6%))}
.fx .v3{background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.95) 8deg,transparent 46deg,transparent 180deg,rgba(255,150,240,.9) 188deg,transparent 226deg);-webkit-mask:radial-gradient(circle closest-side,transparent 60%,#000 63%,#000 68%,transparent 74%);mask:radial-gradient(circle closest-side,transparent 60%,#000 63%,#000 68%,transparent 74%);animation:fxSpin 1.3s linear infinite}
[data-f="void"] .rim{background:radial-gradient(circle closest-side,transparent 58%,rgba(210,160,255,.85) 61%,transparent 66%);animation:fxPulse 2s ease-in-out infinite}
.fx .orb{width:0;height:0;rotate:var(--t)}
.fx .ox{left:0;top:0;animation:fxOx var(--h) ease-in-out var(--dl) infinite alternate}
.fx .oy{position:absolute;display:block;width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);border-radius:50%;background:radial-gradient(circle,#fff 0,#f0d8ff 25%,rgba(200,110,255,.9) 45%,rgba(140,60,255,0) 72%);animation:fxOy var(--h) ease-in-out var(--dq) infinite alternate}
@keyframes fxOx{from{transform:translateX(calc(var(--a)*-1))}to{transform:translateX(var(--a))}}
@keyframes fxOy{from{transform:translateY(calc(var(--b)*-1)) scale(.45);opacity:.3}to{transform:translateY(var(--b)) scale(1.15);opacity:1}}
/* Storm: crackling lightning arcs */
[data-f="storm"] .aura{background:radial-gradient(circle closest-side,rgba(205,238,255,.95) 52%,rgba(90,160,255,.55) 66%,rgba(80,90,255,.2) 82%,transparent 98%);animation:fxFlick 2.3s steps(1) infinite}
@keyframes fxFlick{0%,100%{opacity:.75}8%{opacity:1}12%{opacity:.6}40%{opacity:.85}44%{opacity:1}48%{opacity:.7}}
.fx .plz{background:repeating-conic-gradient(rgba(220,240,255,.95) 0 3deg,transparent 3deg 11deg);-webkit-mask:radial-gradient(circle closest-side,transparent 64%,#000 66%,#000 69%,transparent 71%);mask:radial-gradient(circle closest-side,transparent 64%,#000 66%,#000 69%,transparent 71%);animation:fxSpin 3s linear infinite}
.fx .zap{opacity:0;animation:fxZap var(--d) linear var(--dl) infinite}
.fx .zg{fill:none;stroke:rgba(120,190,255,.75);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.fx .zc{fill:none;stroke:#fff;stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}
@keyframes fxZap{0%,100%{opacity:0}3%{opacity:1}6%{opacity:.3}9%{opacity:1}20%{opacity:.85}24%{opacity:.2}27%{opacity:.9}34%{opacity:0}}
.fx .zsp{width:2.6cqw;height:2.6cqw;margin:-1.3cqw 0 0 -1.3cqw;translate:var(--x) var(--y);border-radius:50%;background:radial-gradient(circle,#fff 0,#bfe6ff 40%,transparent 70%);animation:fxPop var(--d) ease-out var(--dl) infinite}
@keyframes fxPop{0%{transform:scale(0);opacity:1}30%{transform:scale(1.5);opacity:1}100%{transform:translateY(-4cqh) scale(.2);opacity:0}}
/* the crest art takes a matching glow */
html[data-flair="ember"] :is(.lvc,.lvc2)>img,.fxc[data-f="ember"]>img{filter:drop-shadow(0 0 3px rgba(255,150,50,.95))!important}
html[data-flair="frost"] :is(.lvc,.lvc2)>img,.fxc[data-f="frost"]>img{filter:drop-shadow(0 0 3px rgba(190,240,255,.95))!important}
html[data-flair="venom"] :is(.lvc,.lvc2)>img,.fxc[data-f="venom"]>img{filter:drop-shadow(0 0 3px rgba(160,255,80,.95))!important}
html[data-flair="void"] :is(.lvc,.lvc2)>img,.fxc[data-f="void"]>img{filter:drop-shadow(0 0 3px rgba(200,140,255,.95))!important}
html[data-flair="storm"] :is(.lvc,.lvc2)>img,.fxc[data-f="storm"]>img{filter:drop-shadow(0 0 3px rgba(200,235,255,1))!important}
/* stand-alone crest (shop) */
.fxc{position:relative;display:grid;place-items:center;width:46px;height:46px}
.fxc>img{position:absolute;inset:-6%;width:112%;height:112%;object-fit:contain;filter:drop-shadow(0 2px 5px rgba(0,0,0,.55))}
.fxc>b{font-family:'Metal Mania',cursive;font-weight:400;font-size:20px;line-height:1;color:#ffe28a;text-shadow:0 1px 2px #000,0 0 8px #000}
.pv.pv-flair{height:100px;background:radial-gradient(60% 60% at 50% 50%,rgba(70,44,150,.55),#07061c 85%)}
.pv-flair[data-flair="ember"]{background:radial-gradient(60% 60% at 50% 55%,rgba(150,50,10,.6),#0d0509 85%)}
.pv-flair[data-flair="frost"]{background:radial-gradient(60% 60% at 50% 55%,rgba(40,110,170,.6),#040a1a 85%)}
.pv-flair[data-flair="venom"]{background:radial-gradient(60% 60% at 50% 55%,rgba(30,110,40,.6),#030d07 85%)}
.pv-flair[data-flair="void"]{background:radial-gradient(60% 60% at 50% 55%,rgba(90,30,170,.6),#06020f 85%)}
.pv-flair[data-flair="storm"]{background:radial-gradient(60% 60% at 50% 55%,rgba(40,80,190,.6),#030617 85%)}
.pvfl{position:relative;display:flex;flex-direction:column;align-items:center;width:100%;padding:58px 0 0}
.pvfl .fxc{width:118px;height:118px}.pvfl .fxc>b{font-size:46px}
.pvfl-bg{position:absolute;left:50%;top:117px;width:300px;height:300px;margin:-150px 0 0 -150px;border-radius:50%;background:radial-gradient(circle closest-side,rgba(110,70,220,.42),rgba(10,8,40,0))}
.pvfl[data-flair="ember"] .pvfl-bg{background:radial-gradient(circle closest-side,rgba(255,100,20,.38),rgba(40,8,0,0))}
.pvfl[data-flair="frost"] .pvfl-bg{background:radial-gradient(circle closest-side,rgba(90,190,255,.36),rgba(0,20,40,0))}
.pvfl[data-flair="venom"] .pvfl-bg{background:radial-gradient(circle closest-side,rgba(110,255,60,.3),rgba(0,30,0,0))}
.pvfl[data-flair="void"] .pvfl-bg{background:radial-gradient(circle closest-side,rgba(150,60,255,.42),rgba(20,0,40,0))}
.pvfl[data-flair="storm"] .pvfl-bg{background:radial-gradient(circle closest-side,rgba(110,170,255,.4),rgba(0,10,40,0))}
.pvfl-floor{position:relative;width:150px;height:16px;margin-top:44px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.65),transparent)}
.pvfl .pvttlh{position:relative;margin-top:2px}
.shpv[data-type="flair"] .shpvstage{overflow:hidden;margin:0 -16px 4px;padding:0 16px}
@media (max-height:760px){.pvfl{padding-top:46px}.pvfl .fxc{width:96px;height:96px}.pvfl .fxc>b{font-size:38px}.pvfl-bg{top:94px}.pvfl-floor{margin-top:34px}}
@media (prefers-reduced-motion: reduce){.fx *{animation:none!important}.fx .zap.v0{opacity:1}.fx .orb{display:none}.fx .snw{transform:translateY(var(--sy,0))}.fx .spk{transform:translateY(-8cqh)}.fx .bub{transform:translateY(-14cqh)}}
`;
/* ===== Ghost Light skin: silver frames and trim, fog, wisps ===== */
const GH='html[data-skin="ghost"]';
const GHOST_CSS=Object.keys(GHOST_FRAMES).map(s=>`${GH} ${s}{border-image-source:url(img/frames/ghost/${GHOST_FRAMES[s]}.webp)!important}`).join("\n")+`
${GH} body{background:radial-gradient(130% 70% at 75% -5%,#16363c 0%,#071519 45%,#03090c 100%) fixed #040b0e}
#ghostFx{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
#ghostFx i{position:absolute;display:block}
#ghostFx .gm{inset:0;background:radial-gradient(55% 38% at 84% 3%,rgba(225,255,248,.26),transparent 70%),radial-gradient(90% 45% at 0% 100%,rgba(110,230,205,.13),transparent 70%)}
#ghostFx .gf{left:-60%;width:220%;height:46%;background:radial-gradient(26% 48% at 18% 55%,rgba(215,248,242,.19),transparent 70%),radial-gradient(22% 40% at 47% 40%,rgba(195,242,235,.12),transparent 70%),radial-gradient(30% 55% at 80% 60%,rgba(225,252,247,.18),transparent 70%);animation:ghFog 46s ease-in-out infinite alternate}
#ghostFx .g1{bottom:-10%}
#ghostFx .g2{top:24%;height:40%;opacity:.75;animation-duration:64s;animation-direction:alternate-reverse}
@keyframes ghFog{to{transform:translateX(26%)}}
#ghostFx .gw{left:var(--x);bottom:-36vh;width:24vw;max-width:130px;height:36vh;border-radius:50% 50% 45% 45%/60% 60% 40% 40%;background:radial-gradient(42% 20% at 50% 18%,rgba(235,255,250,.32),transparent 100%),radial-gradient(28% 62% at 50% 58%,rgba(170,245,225,.15),transparent 100%);animation:ghWisp var(--d) linear var(--dl) infinite}
@keyframes ghWisp{0%{transform:translate(0,0) scaleX(1);opacity:0}15%{opacity:1}50%{transform:translate(calc(var(--sw)*7vw),-70vh) scaleX(.75)}85%{opacity:.8}100%{transform:translate(calc(var(--sw)*-4vw),-145vh) scaleX(1.1);opacity:0}}
${GH}{--gb-fill:radial-gradient(120% 90% at 50% 0%,rgba(168,245,226,.28),transparent 60%),repeating-linear-gradient(115deg,rgba(255,255,255,.03) 0 2px,transparent 2px 5px),linear-gradient(180deg,#1f4f56,#12343a 55%,#0a2024);
  --gb-rim:#cfe2e6;--gb-sh:inset 0 0 0 1.5px rgba(220,250,245,.28),inset 0 2px 0 rgba(255,255,255,.16),inset 0 -3px 6px rgba(0,0,0,.35),0 4px 0 #031014,0 0 20px -6px rgba(160,255,230,.55);
  --gb-shp:inset 0 0 0 1.5px rgba(220,250,245,.22),inset 0 3px 8px rgba(0,0,0,.45),0 1px 0 #031014,0 0 12px -6px rgba(160,255,230,.5)}
${GH} #logo img{filter:grayscale(1) sepia(.25) hue-rotate(125deg) saturate(1.6) brightness(1.4) drop-shadow(0 0 6px rgba(160,255,230,.55))}
${GH} .mini #miniAp b{background:linear-gradient(180deg,#ffffff,#c3d9de);border-color:#2f4a52;color:#0b1a20}
${GH} .mini #miniAp[aria-pressed="false"] b{background:rgba(6,20,24,.7);border-color:rgba(220,240,240,.45);color:rgba(230,241,244,.7)}
${GH} :is(#nav .qcen.on,.qarcade .go){color:#eef7f9!important}
/* gold trim becomes moonlit silver with a mint glow */
${GH} :is(#miniT span,#helpBtn,#qbProg .qmini-hd b,#qbProg .qmn b,#homeArcade .tx b,#homeArcade .go,#qshop .shtop h3,.shct h4,.shpvn,.qpage h3,.qpage h3 span,.qreward b,#qbLv,.fxc>b,#apBtn .apt b,.shall,.shaff b,.sehead span){color:#eef7f9!important;text-shadow:0 0 10px rgba(140,255,225,.5),0 1px 2px #000!important}
${GH} :is(#qhudbar .st.sd,#qhudbar .st.sd *,#qhudbar .qha.stamp,#qhudbar .qha.stamp *,#qhudbar .pl i,#qhudbar .pl em){color:#e2eef1!important}
${GH} #qhudbar .qha.stamp{border-color:rgba(200,240,235,.55)!important}
${GH} :is(#qhudbar .qha.scan,#nextSoon>i,.shtag.can,.shnew,.shct small em,.shpv .shgo2:not([disabled]):not(.ok),#shToast .sgo,#shLive button){background:linear-gradient(180deg,#ffffff,#c3d9de)!important;color:#0b1a20!important;border-color:#3c5a62!important;box-shadow:0 3px 0 #2f4a52,0 0 14px -4px rgba(160,255,230,.7)!important}
${GH} :is(.shbal,#shToast,#shLive,#helpBtn,.shall,.shhelp){border-color:#cfe6ea!important}
${GH} .shbal,${GH} #shToast,${GH} #shLive{background:linear-gradient(160deg,#16363c,#071519)!important;box-shadow:0 2px 0 #2f4a52,0 0 16px -4px rgba(160,255,230,.7)!important}
${GH} .qmn.you0{background:#eef7f9!important;box-shadow:0 0 10px #a8f5e2!important}
${GH} :is(.shrow .shitem,.shgrid .shitem){background:linear-gradient(165deg,rgba(40,90,96,.45),rgba(6,20,24,.82));border-color:rgba(168,245,226,.26)}
${GH} .shitem.on{border-color:#a8f5e2;box-shadow:0 0 0 1px #a8f5e2,0 0 16px -4px #6fd6c4}
${GH} .shitem.can{border-color:rgba(230,241,244,.6)}
${GH} .shpvk{color:#a8f5e2}
${GH} .sheet{background:radial-gradient(120% 50% at 50% 0%,rgba(110,230,205,.12),transparent 60%),#061317;border-top-color:#a8f5e2}
.skm[data-sk="ghost"] .skm-logo{filter:grayscale(1) sepia(.25) hue-rotate(125deg) saturate(1.6) brightness(1.4) drop-shadow(0 0 .5em rgba(160,255,230,.6))}
/* the mini phone in the shop shows the same silver + fog */
.skm[data-sk="ghost"]{border-color:#0b1a1e;box-shadow:0 0 0 .22em #dfeef2,0 0 0 .5em #2a3c40,0 1.2em 2.4em rgba(0,0,0,.6),0 0 3.4em -.4em #8ff0dc}
.skm[data-sk="ghost"] .skm-pn{border-image-source:url(img/frames/ghost/hudbar.webp);background:rgba(6,20,24,.55)}
.skm[data-sk="ghost"] .skm-nav{border-image-source:url(img/frames/ghost/nav.webp);background:rgba(6,20,24,.9)}
.skm[data-sk="ghost"] .skm-mini{border-color:#cfe6ea;background:rgba(6,20,24,.88)}
.skm[data-sk="ghost"] .skm-orb{background:radial-gradient(circle at 50% 35%,#2a5a60,#0b1e22);box-shadow:0 0 0 .25em #e6f1f4,0 0 0 .45em #1e3034,0 0 1.6em #8ff0dc}
.skm[data-sk="ghost"] :is(.skm-cr b,.skm-cur b,.skm-cur .msh b){color:#eef7f9;text-shadow:0 0 .4em rgba(140,255,225,.7)}
.skm[data-sk="ghost"] .skm-cur{border-left-color:rgba(220,240,240,.4)}
.skm[data-sk="ghost"] .skm-wave i.on{background:linear-gradient(180deg,#ffffff,#a8f5e2 55%,#4f9a94)}
.skm[data-sk="ghost"] .skm-path i.on{background:#eef7f9;border-color:#eef7f9;box-shadow:0 0 .6em #a8f5e2}
.skm-fog,.skm-wisp{position:absolute;pointer-events:none}
.skm-fog{left:-40%;right:-40%;bottom:6em;height:16em;background:radial-gradient(30% 45% at 25% 55%,rgba(215,248,242,.2),transparent 70%),radial-gradient(28% 40% at 70% 45%,rgba(215,248,242,.16),transparent 70%);animation:ghFog 14s ease-in-out infinite alternate}
.skm-wisp{left:8%;top:30%;width:6em;height:10em;border-radius:50%;background:radial-gradient(42% 22% at 50% 20%,rgba(235,255,250,.38),transparent 100%),radial-gradient(28% 60% at 50% 58%,rgba(170,245,225,.18),transparent 100%);animation:skmWisp 7s ease-in-out infinite alternate}
.skm-wisp.w2{left:auto;right:4%;top:48%;animation-duration:9s;animation-direction:alternate-reverse}
@keyframes skmWisp{to{transform:translate(1.5em,-4em) scaleX(.8);opacity:.5}}
@media (prefers-reduced-motion: reduce){#ghostFx i,.skm-fog,.skm-wisp{animation:none!important}#ghostFx .gw{bottom:auto;top:calc(20vh + var(--x)*.4);opacity:.6}}
`;
const st=document.createElement("style"); st.textContent=css+css2+css3+FLAIR_CSS+GHOST_CSS; document.head.appendChild(st);

/* ---------- God mode (secret: tap the header logo 5 times) ---------- */
const GOD_MAX=999999;
function god(on){
  if(on){ if(!S.get("godBackup",null)) S.set("godBackup",{bal,owned:owned(),equip:S.get("shardEquip",{}),book:book(),gift:S.get("bookGift",false)}); bal=GOD_MAX; S.set("shards",bal); }
  else { const b=S.get("godBackup",null); if(b){ bal=b.bal||0; S.set("shards",bal); S.set("shardOwned",b.owned||[]); S.set("shardEquip",b.equip||{});
      S.set("book",b.book||"old"); S.set("bookGift",!!b.gift); S.set("bookWalk",0); S.set("godBackup",null); if(book()==="old") grantLegacy(); } else S.set("godBackup",null); }
  apply(); refresh(); }
/* tester only (God mode on, real things kept in godBackup): back to a brand-new phone with no book and 0 Moonshards */
function godReplay(){ if(!S.get("godBackup",null)) S.set("godBackup",{bal,owned:owned(),equip:S.get("shardEquip",{}),book:book(),gift:S.get("bookGift",false)}); /* real things kept safe first */
  bal=0; S.set("shards",0);
  S.set("shardOwned",owned().filter(id=>!/^cov-/.test(id))); const e=S.get("shardEquip",{}); delete e.cover; S.set("shardEquip",e);
  S.set("book","new"); S.set("bookGift",false); S.set("bookWalk",0); S.set("bookWait",[]); coachShown=false; apply(); refresh(); return true; }
function godFill(){ bal=GOD_MAX; S.set("shards",bal); refresh(); }
function godUnlock(){ S.set("shardOwned",ITEMS.map(i=>i.id)); refresh(); }
/* ---------- optional cloud backup ("Save my progress" in quest.js): plain data in, plain data out. God mode values never leave the phone. ---------- */
function snapshot(){ const g=S.get("godBackup",null); const b=g?{bal:g.bal||0,owned:g.owned||[],equip:g.equip||{}}:{bal,owned:owned(),equip:S.get("shardEquip",{})};
  return {v:1,bal:Math.max(0,Math.min(GOD_MAX-1,b.bal|0)),owned:[...new Set(b.owned||[])],equip:b.equip||{},paid:S.get("shardPaid",[])}; }
function restore(o){ if(!o||typeof o!=="object") return; const ids=new Set(ITEMS.map(i=>i.id));
  const nb=Math.max(0,Math.min(GOD_MAX-1,Math.floor(+o.bal||0))), ow=(Array.isArray(o.owned)?o.owned:[]).filter(x=>ids.has(x)), eq={};
  if(o.equip&&typeof o.equip==="object") for(const k of Object.keys(DEFAULTS)){ const v=o.equip[k]; if(typeof v==="string"&&ids.has(v)) eq[k]=v; }
  if(Array.isArray(o.paid)) S.set("shardPaid",[...new Set(S.get("shardPaid",[]).concat(o.paid.filter(x=>typeof x==="string")))]);
  const bringsBook=ow.some(x=>/^cov-/.test(x))||nb>0||ow.length>0; /* any saved progress means a fan from before: they have a book */
  if(S.get("godBackup",null)){ const g0=S.get("godBackup",null); S.set("godBackup",Object.assign({},g0,{bal:nb,owned:ow,equip:eq,book:g0.book==="new"&&bringsBook?"have":g0.book||"old"})); return; }
  bal=nb; S.set("shards",bal); S.set("shardOwned",ow); S.set("shardEquip",eq);
  if(needsBook()&&bringsBook) grantLegacy(); else if(book()!=="new"&&!ow.some(x=>/^cov-/.test(x))) grantLegacy(); /* a book on this phone never goes away */
  apply(); refresh(); }
/* Skull Arcade payouts: capped per call (arcade.js also caps 15 a round, 50 a day) */
function award(n,why){ n=Math.max(0,Math.min(50,n|0)); if(n) bump(n,why||"Skull Arcade"); }
window.SHARDS={ award, affordable, tryOn, god, godFill, godUnlock, godReplay, needsBook, startWalk, quickBook, grantLegacy, walkStep:()=>walkOn()?1:0, starter:()=>Object.assign({},STARTER_BOOK), earn, syncBadges, renderShop, earnHTML, showEarn, apply, title, titleStyle, equipped, balance:()=>bal, icon:ICON, ITEMS, snapshot, restore };
if(book()==="old") grantLegacy(); /* a fan from before: keep their book, once */
apply(); renderShop();
})();

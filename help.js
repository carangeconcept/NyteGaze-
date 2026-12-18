/* NYTEGAZE help: a small "?" by the sound button opens one guide for everything
   (Stardust, Moonshards, the Book and quests, rewards, saving progress, music, what's new).
   NQHELP.open("stardust" | "moonshards" | "book" | "rewards" | "save" | "music" | "new") jumps to a section. */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tap=()=>{ try{ typeof SFX!=="undefined"&&SFX.tap&&SFX.tap(); }catch(_){} };
const go2=r=>{ close(); setTimeout(()=>{ try{ go(r); }catch(_){} },180); };

function rewardsList(){ let shop=[]; try{ const st=window.QUEST&&QUEST.state&&QUEST.state(); shop=(st&&st.shop&&st.shop.length)?st.shop:[]; }catch(_){}
  if(!shop.length) shop=[{name:"Die-cut logo sticker",cost:300},{name:"$5 off any NYTEGAZE merch",cost:500},{name:"Free NYTEGAZE shirt",cost:1000}];
  return shop.slice().sort((a,b)=>a.cost-b.cost).map(it=>`<li><b>${esc(it.name)}</b><span>${Number(it.cost).toLocaleString()} Stardust · ${Math.ceil(it.cost/100)} cards</span></li>`).join(""); }

const SECTIONS=[
  {id:"book", ic:"img/icons/u-book.webp", t:"Your Book", s:"How collecting works", body:()=>`
    <ol class="nqh-steps"><li><b>Get a card at a show</b><span>Free with every shirt, or grab one at the merch table. Every show has a new design.</span></li>
    <li><b>Scan it</b><span>Tap <b>Scan a card</b> in the top panel and hold the card inside the frame.</span></li>
    <li><b>Fill your book</b><span>Each card drops into its sleeve and gives you <b>100 Stardust</b>. Open the book and flip to <b>Quests</b> for badges.</span></li></ol>
    <button class="nqh-go" data-go2="quest/cards">Open my Book ›</button>`},
  {id:"stardust", ic:"img/icons/gem.webp", t:"Stardust", s:"Real merch currency", body:()=>`
    <p>Stardust gets you <b>real NYTEGAZE merch</b>. Moonshards can't buy merch.</p>
    <ul class="nqh-earn"><li><img src="img/icons/scan.webp" alt=""><span><b>Scan a collector card</b><small>At NYTEGAZE shows</small></span><em>+100</em></li>
    <li><img src="img/icons/crest.webp" alt=""><span><b>Get a quest stamped</b><small>Do a merch-table quest, show the band your code</small></span><em>+50</em></li></ul>
    <div class="nqh-sub">What you can get</div><ul class="nqh-list">${rewardsList()}</ul>
    <button class="nqh-go" data-go2="store/merch">Open the Merch Vault ›</button>`},
  {id:"moonshards", ic:"img/icons/m-shard.webp", t:"Moonshards", s:"Looks for your app and book", body:()=>`
    <p>Moonshards unlock <b>looks</b>: Quest Book covers, app skins, card sleeves, titles and flair. You can try any look on before you buy.</p>
    ${window.SHARDS&&SHARDS.earnHTML?`<div class="nqh-shards">${SHARDS.earnHTML()}</div>`:""}
    <button class="nqh-go" data-go2="store/shards">Open Looks ›</button>`},
  {id:"rewards", ic:"img/badges/treasure.webp", t:"Redeeming rewards", s:"At the merch table", body:()=>`
    <ol class="nqh-steps"><li><b>Spend Stardust</b><span>Pick a reward in the Merch Vault. You get a one-time code.</span></li>
    <li><b>Show the code</b><span>Your code shows big at the top of Rewards. Show it at the NYTEGAZE merch table.</span></li>
    <li><b>Grab your merch</b><span>The band marks it as used. Each code works once.</span></li></ol>
    <button class="nqh-go" data-go2="quest/rewards">See my rewards ›</button>`},
  {id:"save", ic:"img/icons/lock.webp", t:"Saving your progress", s:"New phone? Keep your book", body:()=>`
    <p>Your book is saved on this phone automatically. To keep it on a new phone:</p>
    <ul class="nqh-list"><li><b>Quest key</b><span>Your key brings your book back on a new phone. Screenshot it.</span></li>
    <li><b>Save my progress</b><span>Google sign-in is optional. It backs up cards, Stardust, Moonshards and cosmetics. RPG saves stay on this device.</span></li></ul>
    <button class="nqh-go" data-key="1">Open my quest key &amp; settings ›</button>`},
  {id:"music", ic:"img/icons/u-sound.webp", t:"Music and sound", s:"Player, autoplay, effects", body:()=>`
    <ul class="nqh-list"><li><b>Music bar</b><span>Play NYTEGAZE songs at the top of the app. AUTO keeps the next song playing.</span></li>
    <li><b>Speaker button</b><span>Turns the app's sound effects on or off.</span></li></ul>`},
  {id:"privacy", ic:"img/icons/lock.webp", t:"Privacy & account", s:"Your choices and data removal", body:()=>`
    <p>Play as a guest. Other players can see your RPG screen name. Voice is optional. You can mute it in the game.</p>
    <p>On show nights, location helps verify attendance. You can decline and still scan a card.</p>
    <a class="nqh-go" href="privacy.html" target="_blank" rel="noopener">Read the privacy policy ›</a>
    <a class="nqh-go" href="mailto:band@nytegaze.com?subject=NYTEGAZE%20data%20removal">Request account or data deletion by email ›</a>`},
  {id:"new", ic:"img/icons/f-sparkle.webp", t:"What's new", s:"Big updates to the app", body:()=>`<div class="nqh-notes" id="nqhNotes">Loading…</div>`}
];

function addCSS(){ if($("#nqhCss")) return; const st=document.createElement("style"); st.id="nqhCss"; st.textContent=`
#helpBtn{width:30px;height:30px;flex:none;align-self:center;display:grid;place-items:center;border-radius:50%;border:1.5px solid rgba(255,226,138,.7);background:rgba(20,12,50,.75);color:#ffe28a;font:900 16px/1 'Archivo',system-ui,sans-serif;cursor:pointer;box-shadow:0 0 10px rgba(255,226,138,.25);padding:0;position:relative}
#helpBtn::after{content:"";position:absolute;inset:-8px}
#helpBtn:active{transform:scale(.92)}
.nqh{position:fixed;inset:0;z-index:120;display:flex;align-items:flex-end;justify-content:center;background:rgba(4,3,16,.6);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .22s}
.nqh.on{opacity:1}
.nqh-box{width:min(520px,100%);max-height:86vh;overflow:auto;padding:14px 14px calc(18px + env(safe-area-inset-bottom));border-radius:22px 22px 0 0;background:linear-gradient(180deg,#1d1550,#0c0928);border:1px solid rgba(255,226,138,.35);border-bottom:0;transform:translateY(30px);transition:transform .26s cubic-bezier(.3,1.2,.5,1);color:#fff}
.nqh.on .nqh-box{transform:none}
.nqh-hd{display:flex;align-items:center;gap:10px;margin:0 2px 10px}
.nqh-hd h3{flex:1;margin:0;font-family:'Metal Mania',cursive;font-weight:400;font-size:26px;color:#ffe28a}
.nqh-set{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:99px;border:1px solid rgba(255,226,138,.4);background:rgba(255,226,138,.08);color:#ffe28a;font:inherit;font-weight:800;font-size:13px;cursor:pointer}
.nqh-set svg{width:20px;height:20px;fill:none;stroke:#ffe28a;stroke-width:1.6;stroke-linejoin:round}
.nqh-x{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font-size:22px;cursor:pointer}
.nqh-sec{border-radius:14px;margin-bottom:8px;background:rgba(10,8,34,.6);border:1px solid rgba(255,255,255,.1);overflow:hidden}
.nqh-sec.open{border-color:rgba(255,226,138,.45)}
.nqh-sec.lit{animation:nqhlit 1.6s ease-out}
@keyframes nqhlit{0%{box-shadow:0 0 0 2px #ffe28a,0 0 24px rgba(255,226,138,.6)}100%{box-shadow:none}}
.nqh-h{width:100%;display:flex;align-items:center;gap:10px;min-height:56px;padding:6px 12px;border:0;background:none;color:#fff;font:inherit;text-align:left;cursor:pointer}
.nqh-h img{width:38px;height:38px;flex:none}
.nqh-h span{flex:1}.nqh-h b{display:block;font-size:15.5px}.nqh-h small{display:block;font-size:12px;color:#d6ccf5}
.nqh-h i{font-style:normal;color:#ffe28a;font-size:18px;transition:transform .2s}.nqh-sec.open .nqh-h i{transform:rotate(90deg)}
.nqh-b{padding:0 12px 12px;font-size:13.5px;line-height:1.45;color:#e6e0ff}
.nqh-b p{margin:0 0 10px}.nqh-b b{color:#ffe28a}
.nqh-steps{margin:0 0 10px;padding:0;list-style:none;counter-reset:s}
.nqh-steps li{position:relative;padding:6px 0 6px 34px;counter-increment:s}
.nqh-steps li::before{content:counter(s);position:absolute;left:0;top:6px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#ffe28a;color:#1a1030;font-weight:900;font-size:13px}
.nqh-steps b,.nqh-list b{display:block;color:#fff}.nqh-steps span,.nqh-list span{display:block;font-size:12.5px;color:#d6ccf5}
.nqh-list{margin:0 0 10px;padding:0;list-style:none}.nqh-list li{padding:7px 0;border-bottom:1px dashed rgba(255,255,255,.1)}.nqh-list li:last-child{border:0}
.nqh-earn{margin:0 0 10px;padding:0;list-style:none}.nqh-earn li{display:flex;align-items:center;gap:10px;padding:6px 0}
.nqh-earn img{width:34px;height:34px}.nqh-earn span{flex:1}.nqh-earn b{display:block;color:#fff}.nqh-earn small{display:block;font-size:12px;color:#d6ccf5}.nqh-earn em{font-style:normal;font-weight:900;color:#ffe28a}
.nqh-sub{font-family:'Metal Mania',cursive;font-size:17px;color:#ffe28a;margin:6px 0 2px}
.nqh-go{display:block;width:100%;min-height:46px;margin-top:6px;border-radius:12px;border:0;background:linear-gradient(180deg,#fff0b8,#ffd56a);color:#1a1030;font:inherit;font-weight:900;font-size:14.5px;cursor:pointer;box-shadow:0 3px 0 #8a5a12}
a.nqh-go{display:grid;place-items:center;text-align:center;padding:10px;text-decoration:none}
.nqh-go:active{transform:translateY(2px);box-shadow:0 1px 0 #8a5a12}
.nqh-shards .selist{margin:0 0 6px;padding:0}
.nqh-notes .nqn{padding:8px 0;border-bottom:1px dashed rgba(255,255,255,.12)}.nqh-notes .nqn:last-child{border:0}
.nqh-notes .nqn b{display:block;color:#ffe28a;font-size:14.5px}.nqh-notes .nqn time{font-size:11.5px;color:#a99fd0}
.nqh-notes ul{margin:4px 0 0;padding-left:18px}.nqh-notes li{margin:2px 0;font-size:13px}
@media (prefers-reduced-motion: reduce){.nqh,.nqh-box{transition:none}.nqh-sec.lit{animation:none}}`;
  document.head.appendChild(st); }

let el=null;
function close(){ if(!el) return; const o=el; el=null; o.classList.remove("on"); setTimeout(()=>o.remove(),230); document.removeEventListener("keydown",onKey); }
function onKey(e){ if(e.key==="Escape") close(); }
function sectionHTML(x,open){ return `<section class="nqh-sec${open?" open":""}" data-sec="${x.id}"><button class="nqh-h" type="button" aria-expanded="${open}"><img src="${x.ic}" alt=""><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><i>›</i></button><div class="nqh-b"${open?"":" hidden"}>${open?x.body():""}</div></section>`; }
function toggle(sec,force){ const x=SECTIONS.find(s=>s.id===sec.dataset.sec), b=sec.querySelector(".nqh-b"), open=force!=null?force:!sec.classList.contains("open");
  sec.classList.toggle("open",open); sec.querySelector(".nqh-h").setAttribute("aria-expanded",open); b.hidden=!open;
  if(open){ b.innerHTML=x.body(); bindBody(sec); if(x.id==="new") loadNotes(); } }
function bindBody(root){ root.querySelectorAll("[data-go2]").forEach(b=>b.onclick=()=>{ tap(); go2(b.dataset.go2); });
  root.querySelectorAll("[data-key]").forEach(b=>b.onclick=()=>{ tap(); close(); setTimeout(()=>{ try{ QUEST.keyModal(); }catch(_){} },200); }); }
async function loadNotes(){ const box=$("#nqhNotes"); if(!box) return;
  try{ const r=await fetch("patch-notes.json",{cache:"no-cache"}); const d=await r.json();
    box.innerHTML=(d.updates||[]).map(u=>`<div class="nqn"><b>${esc(u.title)}</b><time>${esc(new Date(u.date+"T12:00:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}))}</time><ul>${(u.items||[]).map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")||"Nothing yet.";
  }catch(_){ box.textContent="Can't load updates right now. Try again when you're online."; } }
function open(which){ addCSS(); tap(); if(el) close();
  const o=document.createElement("div"); o.className="nqh"; o.setAttribute("role","dialog"); o.setAttribute("aria-modal","true"); o.setAttribute("aria-label","Help");
  o.innerHTML=`<div class="nqh-box"><div class="nqh-hd"><h3>Need help?</h3><button class="nqh-set" type="button" data-key="1" aria-label="Settings and your quest key"><svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.2 4.7-.1-2.4 2-1.6-2-3.4-2.4.9-2-1.2L13.3 3H9.8l-.4 2.5-2 1.2-2.4-.9-2 3.4 2 1.6v2.4l-2 1.6 2 3.4 2.4-.9 2 1.2.4 2.5h3.5l.4-2.5 2-1.2 2.4.9 2-3.4Z"/></svg>Settings</button><button class="nqh-x" type="button" aria-label="Close help">×</button></div><button class="nqh-go nqh-tour" type="button" data-tour="1">New here? Take the welcome tour ›</button>${SECTIONS.map(x=>sectionHTML(x,x.id===which)).join("")}</div>`;
  document.body.appendChild(o); el=o; requestAnimationFrame(()=>o.classList.add("on"));
  o.addEventListener("click",e=>{ if(e.target===o) close(); });
  o.querySelector(".nqh-x").onclick=close; { const tb=o.querySelector("[data-tour]"); if(tb) tb.onclick=()=>{ tap(); close(); setTimeout(()=>{ try{ NQWELCOME.open(); }catch(_){} },250); }; } bindBody(o.querySelector(".nqh-hd")); document.addEventListener("keydown",onKey);
  o.querySelectorAll(".nqh-sec").forEach(sec=>{ sec.querySelector(".nqh-h").onclick=()=>{ tap(); toggle(sec); }; if(sec.classList.contains("open")) bindBody(sec); });
  if(which){ const sec=o.querySelector(`[data-sec="${which}"]`); if(sec){ if(which==="new") loadNotes(); setTimeout(()=>{ sec.scrollIntoView({block:"start",behavior:"smooth"}); sec.classList.add("lit"); },260); } } }

function mount(){ addCSS(); if($("#helpBtn")) return; const s=document.querySelector("#app>header"); if(!s) return;
  const b=document.createElement("button"); b.id="helpBtn"; b.type="button"; b.setAttribute("aria-label","Need help? How Stardust, Moonshards and the Book work"); b.textContent="?";
  b.onclick=()=>open(); const t=document.getElementById("qtabrow"); s.insertBefore(b,t&&t.parentNode===s?t:null); }   /* top right of the header panel */
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",mount); else mount();
window.NQHELP={ open, close };
})();

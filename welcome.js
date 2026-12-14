/* NYTEGAZE welcome tour: shown once to a brand-new fan right after the splash (then the music question).
   Explains the Quest Book, Stardust (real merch), Moonshards (cosmetics), quests and badges, then starts the book.
   Open again any time: NQWELCOME.open() (Help sheet has a button). Numbers mirror quest.js / shards.js. */
(function(){
const $=s=>document.querySelector(s);
const KEY="nq_welcomed";
const seen=()=>{ try{ return localStorage.getItem(KEY)==="1"; }catch(_){ return true; } };
const mark=()=>{ try{ localStorage.setItem(KEY,"1"); }catch(_){} };
const tap=()=>{ try{ SFX.tap(); }catch(_){} };
const I=n=>`img/icons/${n}.webp`;

const css=`
#nqw{position:fixed;inset:0;z-index:9990;display:flex;flex-direction:column;background:radial-gradient(120% 70% at 50% 0%,#2a1660 0%,#120a33 45%,#04051a 100%);color:#eef1ff;
  font-family:Outfit,system-ui,sans-serif;opacity:0;transition:opacity .35s;padding:calc(10px + env(safe-area-inset-top,0px)) 0 calc(14px + env(safe-area-inset-bottom,0px));overflow:hidden}
#nqw.on{opacity:1}
#nqw .wtop{flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px;min-height:40px}
#nqw .wdots{display:flex;gap:7px}
#nqw .wdots i{width:8px;height:8px;border-radius:50%;background:rgba(201,184,255,.3);transition:all .3s}
#nqw .wdots i.on{width:22px;border-radius:5px;background:#ffe28a;box-shadow:0 0 10px rgba(255,226,138,.6)}
#nqw .wskip{font:600 14px Outfit,sans-serif;color:#b9b0e6;padding:8px 4px;background:none;border:0}
#nqw .wrail{flex:1 1 0;min-height:0;display:flex;transition:transform .45s cubic-bezier(.3,1,.4,1);touch-action:pan-y}
#nqw .wpg{flex:0 0 100%;min-height:0;max-height:100%;overflow-y:auto;overscroll-behavior:contain;padding:6px 22px 10px;display:flex;flex-direction:column;align-items:center;text-align:center}
#nqw .wpg::-webkit-scrollbar{display:none}
#nqw .wpg::before,#nqw .wpg::after{content:"";flex:1 1 0;min-height:0}
#nqw .whero{width:112px;height:112px;object-fit:contain;margin:8px 0 6px;filter:drop-shadow(0 8px 22px rgba(140,100,255,.55));animation:nqwbob 4s ease-in-out infinite}
#nqw .wlogo{width:min(50vw,210px);max-height:22vh;object-fit:contain;margin:8px 0 2px;filter:drop-shadow(0 0 24px rgba(110,120,255,.6))}
@keyframes nqwbob{50%{transform:translateY(-6px) rotate(-2deg)}}
#nqw h2::before{display:none}
#nqw h2{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:33px;line-height:1.05;margin:4px 0 6px;letter-spacing:.02em;text-transform:none;color:#ffe28a;text-shadow:0 0 16px rgba(255,200,110,.45)}
#nqw .wkick{font:800 11px Outfit,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:#c9b8ff;margin-top:6px}
#nqw p.wlead{font-size:16px;line-height:1.45;color:#d6d2f5;max-width:330px;margin:0 0 14px}
#nqw p.wlead b{color:#fff}
#nqw .wbox{width:100%;max-width:360px;border-radius:18px;padding:12px 14px;margin-bottom:10px;text-align:left;
  background:linear-gradient(180deg,rgba(43,26,96,.75),rgba(20,12,52,.85));border:1.5px solid rgba(217,178,90,.55);box-shadow:inset 0 0 0 1px rgba(255,236,170,.12),0 8px 22px rgba(0,0,0,.35)}
#nqw .wbox h4{font:800 12px Outfit,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#ffe28a;margin:0 0 8px}
#nqw .wrow{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid rgba(201,184,255,.12);font-size:14.5px;line-height:1.3}
#nqw .wrow:first-of-type{border-top:0}
#nqw .wrow img{width:34px;height:34px;object-fit:contain;flex:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
#nqw .wrow span{flex:1}
#nqw .wrow small{display:block;color:#a9a3d6;font-size:12.5px}
#nqw .wrow b.amt{flex:none;font:800 15px Outfit,sans-serif;color:#ffe28a;white-space:nowrap}
#nqw .wrow b.amt.ms{color:#d7b8ff}
#nqw .wpair{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:360px;margin-bottom:10px}
#nqw .wcur{border-radius:18px;padding:12px 10px;text-align:center;background:linear-gradient(180deg,rgba(43,26,96,.75),rgba(20,12,52,.85));border:1.5px solid rgba(217,178,90,.55)}
#nqw .wcur img{width:44px;height:44px;object-fit:contain}
#nqw .wcur b{display:block;font-family:'Metal Mania',cursive;font-weight:400;font-size:21px;color:#ffe28a;margin-top:2px}
#nqw .wcur.ms b{color:#d7b8ff}
#nqw .wcur small{display:block;font-size:12.5px;color:#c4bdea;line-height:1.3;margin-top:2px}
#nqw .wladder{display:flex;justify-content:space-between;gap:6px;margin-top:4px}
#nqw .wladder div{flex:1;text-align:center;border-radius:12px;padding:8px 4px;background:rgba(255,226,138,.08);border:1px solid rgba(255,226,138,.3);font-size:12.5px;color:#e9e4ff;line-height:1.25}
#nqw .wladder div b{display:block;font:800 18px Outfit,sans-serif;color:#ffe28a}
#nqw .wtags{display:flex;flex-wrap:wrap;gap:6px}
#nqw .wtags span{font-size:13px;padding:5px 10px;border-radius:99px;background:rgba(215,184,255,.12);border:1px solid rgba(215,184,255,.35);color:#efe6ff}
#nqw .wnote{font-size:13px;color:#a9a3d6;max-width:330px;margin:2px 0 6px;line-height:1.4}
#nqw .wbot{flex:none;display:flex;gap:10px;padding:10px 18px 0}
#nqw .wbot button{flex:1;min-height:52px;border-radius:14px;font-family:'Metal Mania',cursive;font-size:21px;letter-spacing:.03em;color:#ffeab8;cursor:pointer;
  background:radial-gradient(120% 90% at 50% 0%,rgba(185,140,255,.32),transparent 60%),linear-gradient(180deg,#3b2384,#24135e 55%,#170b40);border:2px solid #d9b25a;
  box-shadow:inset 0 0 0 1.5px rgba(255,236,170,.28),0 4px 0 #0b0624,0 0 20px -6px rgba(255,205,110,.55);text-shadow:0 1px 0 #1a0b3a}
#nqw .wbot button:active{transform:translateY(3px);box-shadow:inset 0 3px 8px rgba(0,0,0,.45),0 1px 0 #0b0624}
#nqw .wbot button.ghost{flex:0 0 34%;background:rgba(255,255,255,.04);border-color:rgba(201,184,255,.4);color:#d6ccff;box-shadow:none}
#nqw .wbot button.gold{background:linear-gradient(180deg,#ffe9a6,#f2c866 60%,#c99a3a);color:#2a1546;text-shadow:none;border-color:#fff2c4}
@media (max-height:900px){#nqw .whero{width:76px;height:76px;margin:2px 0 2px}#nqw h2{font-size:29px;margin:2px 0 4px}#nqw p.wlead{font-size:15px;margin-bottom:10px}
  #nqw .wrow{padding:4px 0;font-size:14px}#nqw .wrow img{width:28px;height:28px}#nqw .wbox{padding:9px 12px;margin-bottom:8px}#nqw .wbox h4{margin-bottom:4px}#nqw .wladder div{padding:6px 3px}}
@media (max-height:760px){#nqw .whero{width:58px;height:58px}#nqw h2{font-size:26px}#nqw p.wlead{font-size:14px;line-height:1.38;margin-bottom:8px}#nqw .wkick{margin-top:0}
  #nqw .wrow{padding:3px 0;font-size:13.5px}#nqw .wrow small{font-size:11.5px}#nqw .wrow img{width:24px;height:24px}#nqw .wnote{font-size:12px;margin:0 0 4px}#nqw .wtags span{font-size:12px;padding:4px 9px}
  #nqw .wbot button{min-height:48px;font-size:19px}#nqw .wlogo{max-height:18vh}}
@media (max-height:690px){#nqw .whero{display:none}#nqw .wrow small{display:none}}
@media (prefers-reduced-motion:reduce){#nqw .whero{animation:none}#nqw .wrail{transition:none}}
`;

function pages(){
  const quests=["Snap with the Band","Bring a Friend","Dressed for the Gaze","Meet the Crew","Shout It Out"];
  return [
`<img class="wlogo" src="img/logo.webp" alt="NYTEGAZE">
 <div class="wkick">Welcome to the night crew</div>
 <h2>This is your NYTEGAZE app</h2>
 <p class="wlead">Shows, music, videos, and a <b>Quest Book</b> that turns every show you come to into a collectible. Here's how it all works, in 30 seconds.</p>
 <div class="wbox"><div class="wrow"><img src="${I("u-book")}" alt=""><span><b>Collect</b> a card at every show</span></div>
 <div class="wrow"><img src="${I("gem")}" alt=""><span><b>Earn Stardust</b> for real, free merch</span></div>
 <div class="wrow"><img src="${I("m-shard")}" alt=""><span><b>Earn Moonshards</b> to make the app yours</span></div></div>
 <p class="wnote">No sign-up. Everything saves on your phone.</p>`,

`<img class="whero" src="${I("card")}" alt="">
 <div class="wkick">Step 1</div><h2>Collect the cards</h2>
 <p class="wlead">Every NYTEGAZE show has its <b>own holo card</b>, and each one is only handed out at that show. Miss the show, miss the card.</p>
 <div class="wbox"><h4>How to add a card</h4>
 <div class="wrow"><img src="${I("shows")}" alt=""><span>Get the card at the merch table<small>Free with every shirt, or grab one on its own</small></span></div>
 <div class="wrow"><img src="${I("scan")}" alt=""><span>Tap <b>Scan a card</b> and hold it in the frame<small>Got a secret word instead? Tap "Type a code"</small></span></div>
 <div class="wrow"><img src="${I("u-book")}" alt=""><span>Drag it into its sleeve in your Book</span></div></div>`,

`<img class="whero" src="${I("gem")}" alt="">
 <div class="wkick">Currency 1 · real merch</div><h2>Stardust</h2>
 <p class="wlead">Stardust is what you trade for <b>real NYTEGAZE merch</b>, free. You earn it at shows.</p>
 <div class="wbox"><h4>How you earn it</h4>
 <div class="wrow"><img src="${I("card")}" alt=""><span>Collect a show card</span><b class="amt">+100</b></div>
 <div class="wrow"><img src="${I("crest")}" alt=""><span>Get a quest stamped at the merch table</span><b class="amt">+50</b></div></div>
 <div class="wbox"><h4>What it gets you</h4><div class="wladder">
 <div><b>300</b>Die-cut sticker<br><small>3 cards</small></div><div><b>500</b>$5 off merch<br><small>5 cards</small></div><div><b>1,000</b>Free shirt<br><small>10 cards</small></div></div></div>
 <p class="wnote">Rewards land in your Merch Vault as a code. Show it at the merch table to pick it up.</p>`,

`<img class="whero" src="${I("m-shard")}" alt="">
 <div class="wkick">Currency 2 · just for fun</div><h2>Moonshards</h2>
 <p class="wlead">Moonshards come from <b>using the app</b>, anywhere, any day. Spend them on looks, never real money.</p>
 <div class="wbox"><h4>How you earn them</h4>
 <div class="wrow"><img src="${I("music")}" alt=""><span>Listen to a song<small>Up to 20 a day</small></span><b class="amt ms">+1</b></div>
 <div class="wrow"><img src="${I("quill")}" alt=""><span>Post on the fan wall<small>Once a day</small></span><b class="amt ms">+10</b></div>
 <div class="wrow"><img src="${I("scroll")}" alt=""><span>Vote in a poll<small>Up to 3 a day</small></span><b class="amt ms">+5</b></div>
 <div class="wrow"><img src="${I("f-sparkle")}" alt=""><span>Catch the wishing star<small>Up to 10 a day</small></span><b class="amt ms">+5</b></div>
 <div class="wrow"><img src="${I("f-controller")}" alt=""><span>Play Skull Arcade<small>Catch Moonshards, dodge skulls</small></span><b class="amt ms">up to 50/day</b></div>
 <div class="wrow"><img src="${I("crest")}" alt=""><span>Earn a quest badge</span><b class="amt ms">+25</b></div></div>
 <div class="wbox"><h4>Spend them in the Shop</h4><div class="wtags"><span>Book covers</span><span>App skins</span><span>Card sleeves</span><span>Titles</span><span>Crest flair</span></div></div>`,

`<img class="whero" src="${I("crest")}" alt="">
 <div class="wkick">Side quests</div><h2>Quests & badges</h2>
 <p class="wlead">Your Book has a <b>Quest Log</b>. Finish a quest and you earn its badge.</p>
 <div class="wbox"><h4>Do these at a show · +50 Stardust each</h4><div class="wtags">${quests.map(q=>`<span>${q}</span>`).join("")}</div>
 <p class="wnote" style="margin:8px 0 0">Tap <b>Get stamped</b> and show your code at the merch table.</p></div>
 <div class="wbox"><h4>And along the way</h4>
 <div class="wrow"><img src="${I("lv-3")}" alt=""><span>Collector badges at 1, 3, 5 and 10 cards</span></div>
 <div class="wrow"><img src="${I("f-owl")}" alt=""><span>Secret badges to find on your own</span></div></div>`,

`<img class="whero" src="${I("u-book")}" alt="">
 <div class="wkick">That's it</div><h2>Start your Quest Book</h2>
 <p class="wlead">Your level goes up with every card. The top panel always shows your Stardust, Moonshards and your next reward.</p>
 <div class="wbox"><div class="wrow"><img src="${I("lock")}" alt=""><span>Your progress saves on this phone<small>Your quest key in Settings brings it back on a new phone</small></span></div>
 <div class="wrow"><img src="${I("more")}" alt=""><span>Forget something?<small>Tap the <b>?</b> at the top any time</small></span></div></div>`
  ];
}

let el=null, i=0, N=0, onDone=null;
function addCSS(){ if($("#nqwcss")) return; const s=document.createElement("style"); s.id="nqwcss"; s.textContent=css; document.head.appendChild(s); }
function draw(){ if(!el) return;
  el.querySelector(".wrail").style.transform=`translateX(${-i*100}%)`;
  el.querySelectorAll(".wdots i").forEach((d,k)=>d.classList.toggle("on",k===i));
  const last=i===N-1, b=el.querySelector(".wbot");
  b.innerHTML = last ? `<button type="button" class="ghost" data-w="look">Look around</button><button type="button" class="gold" data-w="start">Start my Book</button>`
    : `${i?'<button type="button" class="ghost" data-w="back">Back</button>':""}<button type="button" data-w="next">${i?"Next":"Show me"}</button>`;
  el.querySelector(".wskip").style.visibility = last ? "hidden" : "visible";
  el.querySelectorAll(".wpg").forEach((p,k)=>{ p.setAttribute("aria-hidden",k!==i); if(k===i) p.scrollTop=0; });
  el.scrollTop=0; el.scrollLeft=0; const r=el.querySelector(".wrail"); r.scrollLeft=0; if(r.parentNode) r.parentNode.scrollLeft=0; }
function go(n){ const k=Math.max(0,Math.min(N-1,n)); if(k===i) return; i=k; tap(); draw(); }
function finish(how){ if(!el) return; mark(); const w=el; el=null; w.classList.remove("on"); setTimeout(()=>w.remove(),350);
  document.removeEventListener("keydown",onKey);
  if(how==="start"){
    try{ window.go && window.go("quest"); }catch(_){} try{ localStorage.setItem("nq_qstarted","true"); window.QUEST && QUEST.render && QUEST.render(); window.QUEST && QUEST.refreshBar && QUEST.refreshBar(); }catch(_){} }
  const cb=onDone; onDone=null; if(cb) setTimeout(cb,450); }
function onKey(e){ if(!el) return; if(e.key==="ArrowRight") go(i+1); else if(e.key==="ArrowLeft") go(i-1); else if(e.key==="Escape") finish("skip"); }
function open(done){ addCSS(); if(el) return; onDone=done||null; const P=pages(); N=P.length; i=0;
  el=document.createElement("div"); el.id="nqw"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Welcome to NYTEGAZE");
  el.innerHTML=`<div class="wtop"><div class="wdots">${P.map(()=>"<i></i>").join("")}</div><button type="button" class="wskip">Skip</button></div>
    <div class="wrail">${P.map(h=>`<section class="wpg">${h}</section>`).join("")}</div><div class="wbot"></div>`;
  document.body.appendChild(el); requestAnimationFrame(()=>el.classList.add("on")); draw();
  el.querySelector(".wskip").onclick=()=>{ tap(); finish("skip"); };
  el.querySelector(".wbot").onclick=e=>{ const b=e.target.closest("[data-w]"); if(!b) return; const w=b.dataset.w;
    if(w==="next") go(i+1); else if(w==="back") go(i-1); else { tap(); finish(w); } };
  el.querySelectorAll(".wdots i").forEach((d,k)=>d.onclick=()=>go(k));
  /* swipe between pages */
  let sx=0, sy=0, on=false; const rail=el.querySelector(".wrail");
  rail.addEventListener("touchstart",e=>{ const t=e.touches[0]; sx=t.clientX; sy=t.clientY; on=true; },{passive:true});
  rail.addEventListener("touchend",e=>{ if(!on) return; on=false; const t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3) go(i+(dx<0?1:-1)); },{passive:true});
  document.addEventListener("keydown",onKey); }
/* called by the splash: a brand-new fan (no cards, never welcomed) sees the tour; returns true if it opened */
function maybe(done){ let fresh=!seen();
  try{ if(fresh&&window.QUEST&&QUEST.state&&(QUEST.state().claims||[]).length&&localStorage.getItem("nq_tester")!=="1"){ mark(); fresh=false; } }catch(_){}
  if(!fresh) return false; open(done); return true; }
window.NQWELCOME={ open, maybe, isOpen:()=>!!el, reset:()=>{ try{ localStorage.removeItem(KEY); }catch(_){} } };
})();

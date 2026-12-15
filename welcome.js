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

#nqw .wpg h2{font-size:30px}
#nqw p.wsub{font-size:14.5px;line-height:1.42;color:#cfc9f2;max-width:320px;margin:10px 0 0}
#nqw p.wsub b{color:#ffe28a}
/* page 1: a fan of cards */
#nqw .wfan{position:relative;width:min(78vw,300px);height:min(48vh,250px);margin:8px 0 6px}
#nqw .wc{position:absolute;left:50%;top:50%;width:42%;aspect-ratio:5/7;border-radius:10px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.6),0 0 0 2px rgba(255,226,138,.6);transform:translate(-50%,-50%);opacity:0}
#nqw .wc img{width:100%;height:100%;object-fit:cover;display:block}
#nqw .wc b{position:absolute;inset:0;display:grid;place-items:center;font:400 54px 'Metal Mania',cursive;color:#ffe28a;text-shadow:0 0 16px rgba(0,0,0,.9);background:rgba(10,6,30,.45)}
#nqw .wc.l b{justify-items:start;padding-left:14%}
#nqw .wc.r b{justify-items:end;padding-right:14%}
#nqw .wc small{position:absolute;left:0;right:0;bottom:6px;text-align:center;font:800 10px Outfit,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e9e1ff}
#nqw .wc.m{width:50%;z-index:2}
#nqw .wc .holo{position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.55) 45%,rgba(160,120,255,.35) 52%,transparent 65%);background-size:250% 100%;mix-blend-mode:screen}
#nqw .wpg.on .wc.m{animation:nqwdealm .7s cubic-bezier(.2,1.3,.4,1) .15s forwards,nqwfloat 4s ease-in-out 1s infinite}
#nqw .wpg.on .wc.m .holo{animation:nqwholo 2.6s ease-in-out .9s infinite}
#nqw .wpg.on .wc.l{animation:nqwdeall .6s cubic-bezier(.2,1.2,.4,1) .35s forwards}
#nqw .wpg.on .wc.r{animation:nqwdealr .6s cubic-bezier(.2,1.2,.4,1) .5s forwards}
@keyframes nqwdealm{from{opacity:0;transform:translate(-50%,10%) scale(.6) rotate(8deg)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@keyframes nqwdeall{from{opacity:0;transform:translate(-50%,-50%) rotate(0)}to{opacity:.9;transform:translate(-112%,-44%) rotate(-13deg)}}
@keyframes nqwdealr{from{opacity:0;transform:translate(-50%,-50%) rotate(0)}to{opacity:.9;transform:translate(12%,-44%) rotate(13deg)}}
@keyframes nqwfloat{0%,100%{transform:translate(-50%,-50%)}50%{transform:translate(-50%,-53%) rotate(-1.5deg)}}
@keyframes nqwholo{0%{background-position:120% 0}60%,100%{background-position:-60% 0}}
#nqw .wsteps{display:flex;gap:6px;width:100%;max-width:360px}
#nqw .wsteps span{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12.5px;line-height:1.2;color:#e9e4ff;padding:8px 4px;border-radius:14px;background:rgba(43,26,96,.6);border:1px solid rgba(217,178,90,.45)}
#nqw .wsteps span{position:relative;justify-content:flex-start;padding:10px 4px 8px}
#nqw .wsteps span>img{width:30px;height:30px;object-fit:contain}
#nqw .wsteps span>b{font-size:12.5px;line-height:1.2;color:#fff;font-weight:700}
#nqw .wsteps span>small{font-size:11px;line-height:1.2;color:#b9b0e6}
#nqw .wsteps span>small.gain{display:flex;align-items:center;justify-content:center;gap:3px;font-weight:800;color:#ffe28a;font-size:11.5px;white-space:nowrap}
#nqw .wsteps span>small.gain img{width:14px;height:14px;flex:none}
#nqw .wsteps em{position:absolute;top:-8px;left:50%;transform:translateX(-50%);width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:800 11px Outfit,sans-serif;font-style:normal;color:#2a1546;background:linear-gradient(180deg,#fff0b8,#f2c866);box-shadow:0 2px 0 #8a5a14}
/* page 2: currencies */
#nqw .wcurx{display:flex;gap:12px;align-items:flex-start;width:100%;max-width:370px;text-align:left;border-radius:18px;padding:12px;margin-top:10px;
  background:linear-gradient(180deg,rgba(43,26,96,.75),rgba(20,12,52,.85));border:1.5px solid rgba(217,178,90,.55);opacity:0}
#nqw .wpg.on .wcurx{animation:nqwup .55s cubic-bezier(.2,1.2,.4,1) .15s forwards}
#nqw .wpg.on .wcurx.ms{animation-delay:.45s}
@keyframes nqwup{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
#nqw .wico{position:relative;flex:none;width:58px;height:58px}
#nqw .wico img{width:100%;height:100%;object-fit:contain;animation:nqwbob 3s ease-in-out infinite;filter:drop-shadow(0 0 12px rgba(120,190,255,.7))}
#nqw .ms .wico img{filter:drop-shadow(0 0 12px rgba(200,140,255,.8))}
#nqw .wico em{position:absolute;left:50%;top:0;transform:translateX(-50%);font:800 14px Outfit,sans-serif;font-style:normal;color:#ffe28a;opacity:0;text-shadow:0 0 8px rgba(0,0,0,.8)}
#nqw .ms .wico em{color:#e0c4ff}
#nqw .wpg.on .wico em{animation:nqwplus 2.4s ease-out 1s infinite}
@keyframes nqwplus{0%{opacity:0;transform:translate(-50%,14px)}15%{opacity:1}70%{opacity:1;transform:translate(-50%,-6px)}100%{opacity:0;transform:translate(-50%,-12px)}}
#nqw .wico i{position:absolute;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 8px 2px #9fd0ff;animation:nqwtw 2s ease-in-out infinite}
#nqw .ms .wico i{box-shadow:0 0 8px 2px #c99bff}
#nqw .wico i:nth-of-type(1){left:-2px;top:12px}#nqw .wico i:nth-of-type(2){right:-3px;top:4px;animation-delay:.7s}#nqw .wico i:nth-of-type(3){right:6px;bottom:-2px;animation-delay:1.3s}
@keyframes nqwtw{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1)}}
#nqw .wtxt{flex:1;min-width:0}
#nqw .wtxt>b{display:block;font:400 22px 'Metal Mania',cursive;color:#ffe28a;line-height:1}
#nqw .ms .wtxt>b{color:#d7b8ff}
#nqw .wtxt>span{display:block;font-size:13.5px;line-height:1.35;color:#d6d2f5;margin:3px 0 8px}
#nqw .wtxt>span b{color:#fff}
#nqw .wloot{display:flex;gap:6px}
#nqw .wloot figure{flex:1;margin:0;text-align:center}
#nqw .wloot img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;border:1.5px solid rgba(255,226,138,.5);background:#120a33;display:block}
#nqw .wloot img.ct{object-fit:contain;padding:4px}
#nqw .wloot figcaption{font-size:11.5px;line-height:1.15;color:#efe9ff;margin-top:3px}
#nqw .wloot figcaption small{color:#a9a3d6;font-size:10.5px}
#nqw .wloot.covers img{aspect-ratio:2/3;object-fit:cover;border-color:rgba(215,184,255,.5)}
/* page 3: badges */
#nqw .wbadges{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 6px;max-width:340px;margin:8px 0 2px}
#nqw .wbadges figure{width:30%;margin:0;opacity:0}
#nqw .wbadges img{width:100%;max-width:96px;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 6px 12px rgba(0,0,0,.55))}
#nqw .wbadges figcaption{font-size:12px;line-height:1.2;color:#e9e4ff}
#nqw .wpg.on .wbadges figure{animation:nqwpop .55s cubic-bezier(.2,1.5,.4,1) var(--d) forwards}
@keyframes nqwpop{from{opacity:0;transform:scale(.3) rotate(-12deg)}to{opacity:1;transform:none}}
/* page 4: the book opens */
#nqw .wbook{position:relative;width:min(52vw,210px);aspect-ratio:2/3;margin:6px 0 2px;filter:drop-shadow(0 14px 30px rgba(0,0,0,.6)) drop-shadow(0 0 30px rgba(140,110,255,.35))}
#nqw .wbook img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#nqw .wbook{--p:0}
/* the first page: shaded to sit with the dark strap and velvet lining, lit a little more as the cover comes away,
   with a soft gold glow around it so it never ends in a hard edge against the night sky */
#nqw .wbook .o{opacity:clamp(0,calc(var(--o)*2.5),1);border-radius:4px 10px 10px 4px;filter:brightness(calc(.5 + var(--o)*.22)) saturate(.85);
  box-shadow:0 0 22px 4px rgba(255,210,120,calc(var(--o)*.28)),0 0 60px 10px rgba(150,110,255,calc(var(--o)*.22))}
/* the cover's shadow falling across the page from the spine, softening as it opens */
#nqw .wbook .os{position:absolute;inset:0;border-radius:4px 10px 10px 4px;pointer-events:none;opacity:clamp(0,calc(var(--o)*2.5),1);
  background:linear-gradient(90deg,rgba(4,2,14,calc(.85 - var(--o)*.35)) 0%,rgba(4,2,14,calc(.5 - var(--o)*.3)) 22%,rgba(4,2,14,calc(.2 - var(--o)*.15)) 55%,rgba(4,2,14,.18) 100%),
    radial-gradient(120% 90% at 60% 45%,transparent 55%,rgba(4,2,14,.45) 100%)}
/* two beats, both driven by --p (0 closed, 1 open): the clasp flap swings off (first 30%), then the cover opens */
#nqw .wbook{--f:clamp(0,calc(var(--p)/.18),1);--o:clamp(0,calc((var(--p) - .18)/.82),1)}
/* the cover: a front (the art) and an inside (velvet lining), hinged on the left. The book's own perspective is centred on the
   hinge side so the swinging edge never bulges out over the strap. Past halfway you see the inside of the cover, never the background. */
#nqw .wbook{perspective:1100px;perspective-origin:35% 50%}
#nqw .wbook .c{position:absolute;inset:0;transform-origin:left center;transform-style:preserve-3d;transform:rotateY(calc(var(--o)*-168deg));z-index:1}
#nqw .wbook .cf,#nqw .wbook .cb{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:4px 10px 10px 4px}
#nqw .wbook .cf{background-size:100% 100%}
#nqw .wbook .cb{transform:rotateY(180deg);
  background:radial-gradient(90% 70% at 50% 40%,rgba(150,110,255,.22),transparent 70%),repeating-linear-gradient(45deg,rgba(255,226,138,.05) 0 2px,transparent 2px 14px),repeating-linear-gradient(-45deg,rgba(255,226,138,.05) 0 2px,transparent 2px 14px),linear-gradient(160deg,#2a1660,#140a38 60%,#0c0626);
  box-shadow:inset 0 0 0 5px #120830,inset 0 0 0 7px rgba(217,178,90,.85),inset 0 0 0 9px #120830,inset 0 0 0 10px rgba(217,178,90,.45),inset -14px 0 18px rgba(0,0,0,.55);
  filter:brightness(calc(.45 + var(--o)*.28))}
/* opening: the book eases right and a little smaller so the open spread (lining | first page | strap) fits on screen */
#nqw .wbook.drag,#nqw .wbook.opened{transform:translateX(calc(var(--o)*24%)) scale(calc(1 - var(--o)*.22))}
/* the strap and its glow: the same look and motion as the real book in the app (quest.js .qcover .flap / .flapglow / .flapbed).
   It is not dragged by the finger: the moment a swipe starts (or on a tap) it peels off in one springy half second. */
/* the strap and its glow: the same look and path as the real book in the app (quest.js .qcover .flap / .flapglow / .flapbed),
   but it follows the finger: --f goes 0 to 1 over the first 18% of the swipe */
#nqw .wbook .flap{position:absolute;right:0;top:36%;width:34%;height:28%;z-index:2;background-size:294.1% 357%;background-position:100% 50%;transform-origin:100% 50%;
  clip-path:inset(9% 0 28% 3.5% round 39% 0 0 39% / 32% 0 0 32%);
  /* the loose end lifts toward you on its hinge at the book's edge, swings over and lies flat beside the book, its darker back showing.
     It never fades: once past edge-on it is the back of the strap, so it darkens like shaded leather. */
  transform:perspective(var(--fp,260px)) rotateY(calc(var(--f)*var(--fa,168deg)));
  filter:brightness(clamp(.2,calc(1.18 - (var(--f) - .42)*1.9),1.18)) saturate(clamp(.4,calc(1.3 - var(--f)*.9),1));z-index:4}
#nqw .wbook .flapbed{position:absolute;right:0;top:41%;width:30%;height:16%;z-index:1;pointer-events:none;border-radius:50%;filter:blur(5px);
  background:radial-gradient(closest-side,rgba(0,0,0,.55),transparent);opacity:calc(var(--f)*(1 - var(--f))*3.5)}
#nqw .wbook .fglow{position:absolute;right:5.7%;top:47.1%;width:15%;aspect-ratio:1;border-radius:50%;z-index:3;pointer-events:none;margin-top:-7.5%;
  background:radial-gradient(circle,rgba(255,255,255,.85),rgba(217,184,255,.55) 35%,transparent 70%);mix-blend-mode:screen;animation:nqwfglow 1.8s ease-in-out infinite}
#nqw .wbook .fglow::after{content:"";position:absolute;inset:-22%;border-radius:50%;border:2px solid rgba(217,184,255,.8);animation:nqwfring 1.8s ease-out infinite}
@keyframes nqwfglow{50%{transform:scale(1.25);opacity:.65}}
@keyframes nqwfring{from{transform:scale(.6);opacity:1}to{transform:scale(1.6);opacity:0}}
/* the glow bursts as the strap starts to move, like the app's unlatch */
#nqw .wbook.moving .fglow{animation:none;transform:scale(calc(1 + var(--f)*3));opacity:clamp(0,calc(1 - var(--f)*2),1)}
#nqw .wbook.moving .fglow::after{animation:none;opacity:0}
#nqw .wpg.on .wbook:not(.drag):not(.opened){animation:nqwwiggle 2.6s ease-in-out .4s infinite}
@keyframes nqwwiggle{0%,100%{transform:rotate(0) translateY(0)}12%{transform:rotate(-3deg) translateY(-3px)}24%{transform:rotate(2.5deg) translateY(-5px)}36%{transform:rotate(-1.5deg) translateY(-3px)}48%{transform:rotate(0) translateY(0)}}
#nqw .wbook:after{content:"";position:absolute;inset:-10%;border-radius:30%;background:radial-gradient(closest-side,rgba(255,214,120,.35),transparent);z-index:-1;animation:nqwhalo 2.6s ease-in-out infinite}
@keyframes nqwhalo{50%{opacity:.4;transform:scale(1.08)}}
/* swipe to open: drag the book knob from right to left */
#nqw .wbot.col{flex-direction:column;gap:4px}
#nqw .wbot.col .wswipe{width:100%;flex:none}
#nqw .wbot.col .wlook{min-height:38px;font-size:14px}
#nqw .wswipe{position:relative;flex:1;height:60px;border-radius:30px;overflow:visible;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;
  background:linear-gradient(180deg,#fff0b8,#f5cd6a 55%,#c9962f);border:2px solid #fff4cc;box-shadow:inset 0 0 0 2px rgba(150,100,20,.45),0 5px 0 #6b4a12,0 0 28px -4px rgba(255,210,110,.9)}
#nqw .wswipe .fill{position:absolute;top:0;bottom:0;left:0;width:calc(56px + var(--s,0) * (100% - 56px));background:linear-gradient(90deg,rgba(255,255,255,.55),rgba(255,255,255,.15));border-radius:30px}
#nqw .wswipe .lbl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 14px 0 64px;font:400 20px 'Metal Mania',cursive;color:#3a1d6e;letter-spacing:.03em;opacity:calc(1 - var(--s,0)*1.6);white-space:nowrap}
#nqw .wswipe .lbl i{font-style:normal;display:inline-block;margin-left:8px;animation:nqwhint 1.2s ease-in-out infinite;color:#7a4f10}
@keyframes nqwhint{0%,100%{transform:translateX(0);opacity:.5}50%{transform:translateX(6px);opacity:1}}
#nqw .wswipe .knob{position:absolute;top:3px;left:3px;width:50px;height:50px;border-radius:50%;display:grid;place-items:center;transform:translateX(calc(var(--s,0) * (var(--w,300px) - 56px)));
  background:radial-gradient(circle at 40% 30%,#4a2a9c,#1d0f4f);border:2px solid #fff4cc;box-shadow:0 3px 8px rgba(80,40,0,.5),0 0 16px rgba(255,214,120,.9)}
#nqw .wswipe .knob img{width:34px;height:34px;object-fit:contain;pointer-events:none;-webkit-user-drag:none}
#nqw .wswipe>*{pointer-events:none}
#nqw .wswipe:not(.drag) .knob,#nqw .wswipe:not(.drag) .fill{transition:transform .35s cubic-bezier(.3,1.3,.5,1),width .35s cubic-bezier(.3,1.3,.5,1)}
#nqw .wswipe:not(.drag):not(.done) .knob{animation:nqwknob 1.6s ease-in-out 1s infinite}
@keyframes nqwknob{0%,70%,100%{margin-left:0}35%{margin-left:14px}}
#nqw .wswipe:focus-visible{outline:3px solid #9dffd0;outline-offset:3px}
@media (prefers-reduced-motion:reduce){#nqw .wpg.on .wbook,#nqw .wswipe .knob,#nqw .wswipe .lbl i{animation:none!important}}
@keyframes nqwshut{to{opacity:0;transform:perspective(600px) rotateY(-70deg);transform-origin:left center}}
@keyframes nqwopen{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@media (max-height:760px){#nqw .wfan{height:min(38vh,210px)}#nqw .wbadges figure{width:28%}#nqw .wbadges img{max-width:76px}#nqw .wbook{width:min(44vw,170px)}#nqw .wloot figcaption{font-size:10.5px}#nqw .wcurx{padding:9px;margin-top:8px}#nqw .wico{width:48px;height:48px}}
@media (prefers-reduced-motion:reduce){#nqw .wc,#nqw .wcurx,#nqw .wbadges figure{opacity:1!important;animation:none!important}#nqw .wc.l{transform:translate(-112%,-44%) rotate(-13deg)}#nqw .wc.r{transform:translate(12%,-44%) rotate(13deg)}}


/* buttons: gold-trimmed leather plaques with a light sweep */
#nqw .wbot{align-items:center;gap:10px}
#nqw .wbot button.wgo{position:relative;flex:1;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;border-radius:16px;
  font:400 23px 'Metal Mania',cursive;letter-spacing:.04em;color:#ffeab8;text-shadow:0 1px 0 #1a0b3a,0 0 12px rgba(255,200,110,.55);
  background:radial-gradient(120% 100% at 50% 0%,rgba(200,150,255,.38),transparent 60%),repeating-linear-gradient(115deg,rgba(255,255,255,.03) 0 2px,transparent 2px 5px),linear-gradient(180deg,#4a2a9c,#2a166a 55%,#170b40);
  border:2px solid #e8c56c;box-shadow:inset 0 0 0 2px rgba(23,11,64,.9),inset 0 0 0 3.5px rgba(255,226,138,.45),inset 0 2px 0 rgba(255,255,255,.18),0 5px 0 #0b0624,0 0 26px -6px rgba(255,205,110,.7)}
#nqw .wbot button.wgo::before{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,240,200,.32) 48%,transparent 60%);transform:translateX(-120%);animation:nqwsheen 3.2s ease-in-out 1s infinite;pointer-events:none}
@keyframes nqwsheen{0%{transform:translateX(-120%)}45%,100%{transform:translateX(120%)}}
#nqw .wbot button.wgo::after{content:"✦";position:absolute;left:12px;top:50%;transform:translateY(-50%);font:14px serif;color:rgba(255,226,138,.75);text-shadow:0 0 8px #ffe28a}
#nqw .wbot button.wgo .arr{width:22px;height:22px;flex:none;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff3c4,#f2c866 60%,#b8862e);box-shadow:0 0 10px rgba(255,210,120,.8);position:relative}
#nqw .wbot button.wgo .arr::after{content:"";position:absolute;left:7px;top:6.5px;width:6px;height:6px;border:solid #3a1d6e;border-width:0 2.5px 2.5px 0;transform:rotate(-45deg)}
#nqw .wbot button.wgo:active{transform:translateY(4px);box-shadow:inset 0 0 0 2px rgba(23,11,64,.9),inset 0 3px 10px rgba(0,0,0,.5),0 1px 0 #0b0624}
#nqw .wbot button.wgo.gold{color:#2a1546;text-shadow:0 1px 0 rgba(255,255,255,.5);border-color:#fff4cc;
  background:radial-gradient(120% 100% at 50% 0%,rgba(255,255,255,.65),transparent 55%),linear-gradient(180deg,#fff0b8,#f5cd6a 55%,#c9962f);
  box-shadow:inset 0 0 0 2px rgba(150,100,20,.5),inset 0 2px 0 rgba(255,255,255,.7),0 5px 0 #6b4a12,0 0 30px -4px rgba(255,210,110,.9);animation:nqwglow 2.2s ease-in-out infinite}
#nqw .wbot button.wgo.gold::after{color:#7a4f10;text-shadow:none}
#nqw .wbot button.wgo.gold img{width:30px;height:30px;object-fit:contain;filter:drop-shadow(0 2px 3px rgba(80,40,0,.5))}
@keyframes nqwglow{50%{box-shadow:inset 0 0 0 2px rgba(150,100,20,.5),inset 0 2px 0 rgba(255,255,255,.7),0 5px 0 #6b4a12,0 0 42px 2px rgba(255,210,110,1)}}
#nqw .wbot button.wback{flex:none;width:56px;height:56px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle at 50% 30%,#3b2384,#170b40);border:2px solid rgba(232,197,108,.75);box-shadow:inset 0 0 0 2px rgba(23,11,64,.9),0 4px 0 #0b0624}
#nqw .wbot button.wback img{width:34px;height:34px;object-fit:contain}
#nqw .wbot button.wback:active{transform:translateY(3px);box-shadow:0 1px 0 #0b0624}
#nqw .wbot button.wlook{flex:none;width:auto;min-height:56px;padding:0 10px;background:none;border:0;box-shadow:none;font:600 15px Outfit,sans-serif;color:#cfc4ff;text-decoration:underline;text-underline-offset:4px;text-shadow:none}
@media (prefers-reduced-motion:reduce){#nqw .wbot button.wgo::before,#nqw .wbot button.wgo.gold{animation:none}}

@media (max-height:900px){#nqw .whero{width:76px;height:76px;margin:2px 0 2px}#nqw h2{font-size:29px;margin:2px 0 4px}#nqw p.wlead{font-size:15px;margin-bottom:10px}
  #nqw .wrow{padding:4px 0;font-size:14px}#nqw .wrow img{width:28px;height:28px}#nqw .wbox{padding:9px 12px;margin-bottom:8px}#nqw .wbox h4{margin-bottom:4px}#nqw .wladder div{padding:6px 3px}}
@media (max-height:760px){#nqw .whero{width:58px;height:58px}#nqw h2{font-size:26px}#nqw p.wlead{font-size:14px;line-height:1.38;margin-bottom:8px}#nqw .wkick{margin-top:0}
  #nqw .wrow{padding:3px 0;font-size:13.5px}#nqw .wrow small{font-size:11.5px}#nqw .wrow img{width:24px;height:24px}#nqw .wnote{font-size:12px;margin:0 0 4px}#nqw .wtags span{font-size:12px;padding:4px 9px}
  #nqw .wbot button{min-height:48px;font-size:19px}#nqw .wlogo{max-height:18vh}}
@media (max-height:690px){#nqw .whero{display:none}#nqw .wrow small{display:none}}
@media (prefers-reduced-motion:reduce){#nqw .whero{animation:none}#nqw .wrail{transition:none}}
`;

function pages(){
  const C="img/cards/", B="img/badges/", K="img/book/", M="img/merch/";
  const badges=[["firstlight","First Light"],["snap","Snap with the Band"],["friend","Bring a Friend"],["shout","Shout It Out"],["owl","Night Owl"]];
  return [
`<div class="wkick">Welcome to NYTEGAZE</div><h2>Collect a card at every show</h2>
 <div class="wfan">
  <div class="wc l"><img src="${C}back.jpg" alt=""><b>?</b></div>
  <div class="wc r"><img src="${C}back.jpg" alt=""><b>?</b></div>
  <div class="wc m"><img src="${C}2026-12-12-pop-goes-punk.jpg" alt="Pop Goes Punk card"><i class="holo"></i></div>
 </div>
 <div class="wsteps">
  <span><em>1</em><img src="${I("shows")}" alt=""><b>Grab it at the merch table</b><small>Free with any shirt</small></span>
  <span><em>2</em><img src="${I("scan")}" alt=""><b>Scan it</b><small class="gain"><img src="${I("gem")}" alt="">+100 Stardust</small></span>
  <span><em>3</em><img src="${I("u-book")}" alt=""><b>Added to your Book</b><small>Your collection lives here</small></span></div>
 <p class="wsub">Your <b>Quest Book</b> holds every card you collect, plus your quests and badges. The <b>?</b> cards are shows still to come.</p>`,

`<div class="wkick">Two currencies</div><h2>Earn while you play</h2>
 <div class="wcurx sd">
  <div class="wico"><img src="${I("gem")}" alt=""><em>+100</em><i></i><i></i><i></i></div>
  <div class="wtxt"><b>Stardust</b><span>Real merch, free. <b>+100</b> per card, <b>+50</b> per quest.</span>
   <div class="wloot"><figure><img src="${M}nytegaze-sticker-pack.jpg" alt=""><figcaption>Sticker<br><small>3 cards</small></figcaption></figure>
   <figure><img src="${B}devoted.webp" alt="" class="ct"><figcaption>$5 off<br><small>5 cards</small></figcaption></figure>
   <figure><img src="${M}nytegaze-logo-tee.jpg" alt=""><figcaption>Free shirt<br><small>10 cards</small></figcaption></figure></div></div>
 </div>
 <div class="wcurx ms">
  <div class="wico"><img src="${I("m-shard")}" alt=""><em>+5</em><i></i><i></i><i></i></div>
  <div class="wtxt"><b>Moonshards</b><span>Just for looks. Earn them by listening, voting, posting and playing.</span>
   <div class="wloot covers"><figure><img src="${K}cover-luna.webp" alt=""></figure><figure><img src="${K}cover-blood.webp" alt=""></figure><figure><img src="${K}cover-ember.webp" alt=""></figure><figure><img src="${K}cover-frost.webp" alt=""></figure></div></div>
 </div>`,

`<div class="wkick">Side quests</div><h2>Quests &amp; badges</h2>
 <div class="wbadges">${badges.map((x,k)=>`<figure style="--d:${.1+k*.12}s"><img src="${B}${x[0]}.webp" alt=""><figcaption>${x[1]}</figcaption></figure>`).join("")}</div>
 <p class="wsub">Do quests at shows, then tap <b>Get stamped</b> at the merch table. Each one earns a badge and <b>+50 Stardust</b>.</p>`,

`<div class="wkick">Your Quest Book</div><h2>Every show, in one book</h2>
 <div class="wbook"><img class="o" src="${K}page-title.webp" alt=""><i class="os" aria-hidden="true"></i><div class="c" role="img" aria-label="Your Quest Book"><div class="cf" style="background-image:url(${K}cover-luna-open.webp)"><div class="flapbed"></div></div><div class="cb"></div></div><div class="flap" style="background-image:url(${K}cover-luna.webp)"></div><span class="fglow"></span></div>
 <p class="wsub">Your level grows with every card. Stuck? Tap <b>?</b> at the top.</p>`
  ];
}

let el=null, i=0, N=0, onDone=null;
function addCSS(){ if($("#nqwcss")) return; const s=document.createElement("style"); s.id="nqwcss"; s.textContent=css; document.head.appendChild(s); }
function draw(){ if(!el) return;
  el.querySelector(".wrail").style.transform=`translateX(${-i*100}%)`;
  el.querySelectorAll(".wdots i").forEach((d,k)=>d.classList.toggle("on",k===i));
  const last=i===N-1, b=el.querySelector(".wbot");
  b.classList.toggle("col",last);
  b.innerHTML = last ? `<div class="wswipe" role="button" tabindex="0" aria-label="Start my Book: swipe right, or tap, to open your book"><span class="fill"></span><span class="lbl">Swipe to open your Book<i>››</i></span><span class="knob"><img src="${I("u-book")}" alt="" draggable="false"></span></div><button type="button" class="wlook" data-w="look">Not now, let me look around</button>`
    : `${i?`<button type="button" class="wback" data-w="back" aria-label="Back"><img src="${I("u-back")}" alt=""></button>`:""}<button type="button" class="wgo" data-w="next"><span>${i?"Next":"Let's go"}</span><i class="arr"></i></button>`;
  el.querySelector(".wskip").style.visibility = last ? "hidden" : "visible";
  if(last) bindSwipe();
  el.querySelectorAll(".wpg").forEach((p,k)=>{ p.setAttribute("aria-hidden",k!==i); p.classList.toggle("on",k===i); if(k===i) p.scrollTop=0; });
  el.scrollTop=0; el.scrollLeft=0; const r=el.querySelector(".wrail"); r.scrollLeft=0; if(r.parentNode) r.parentNode.scrollLeft=0; }
/* "Start my Book": drag the book knob left to right. The strap follows the finger along the app's own path (first 18% of the swipe),
   then the cover opens with the finger. Past halfway it finishes opening and starts; let go early and it springs back.
   A tap (or Enter) plays the same opening by itself. */
function bindSwipe(){ const sw=el&&el.querySelector(".wswipe"), bk=el&&el.querySelector(".wpg:last-child .wbook"); if(!sw) return;
  let x0=null, p=0, moved=false, busy=false, off=false, tw=0; const cov=bk&&bk.querySelector(".c");
  const set=v=>{ p=Math.max(0,Math.min(1,v)); sw.style.setProperty("--s",p); if(!bk) return; bk.style.setProperty("--p",p); bk.classList.toggle("moving",p>0.005);
    const now=p>=.18; if(now!==off){ off=now; if(off){ try{ SFX.tap(); }catch(_){} try{ navigator.vibrate&&navigator.vibrate(18); }catch(_){} } } };   /* a click as the strap comes clear */
  const tween=(to,T,done)=>{ cancelAnimationFrame(tw); const from=p, t0=performance.now();
    const f=now=>{ const k=Math.min(1,(now-t0)/T), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2; set(from+(to-from)*e); if(k<1) tw=requestAnimationFrame(f); else if(done) done(); };
    tw=requestAnimationFrame(f); };
  const width=()=>{ const w=sw.getBoundingClientRect().width; sw.style.setProperty("--w",w+"px"); return w; };
  const openIt=()=>{ if(busy) return; busy=true; sw.classList.add("drag","done"); if(bk) bk.classList.add("drag","opened"); width();
    tween(1,Math.max(600,1700*(1-p)),()=>{ try{ SFX.win(); }catch(_){} try{ navigator.vibrate&&navigator.vibrate([15,30,25]); }catch(_){} setTimeout(()=>finish("start"),450); }); };
  const back=()=>tween(0,380,()=>{ sw.classList.remove("drag"); if(bk) bk.classList.remove("drag"); });
  width();
  sw.addEventListener("dragstart",e=>e.preventDefault());
  sw.addEventListener("pointerdown",e=>{ if(busy) return; e.preventDefault(); cancelAnimationFrame(tw); x0=e.clientX-p*(width()-56); moved=false; sw.setPointerCapture(e.pointerId); sw.classList.add("drag"); if(bk) bk.classList.add("drag"); });
  sw.addEventListener("pointermove",e=>{ if(x0==null||busy) return; const d=e.clientX-x0; if(Math.abs(d)>6) moved=true; set(d/(width()-56)); });
  sw.addEventListener("pointerup",()=>{ if(x0==null||busy) return; x0=null; if(!moved||p>.5) openIt(); else back(); });
  sw.addEventListener("pointercancel",()=>{ x0=null; if(!busy) back(); });
  sw.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); openIt(); } }); }
function go(n){ const k=Math.max(0,Math.min(N-1,n)); if(k===i) return; i=k; tap(); draw(); }
function finish(how){ if(!el) return; mark(); const w=el; el=null; w.classList.remove("on"); setTimeout(()=>w.remove(),350);
  document.removeEventListener("keydown",onKey);
  const cb=onDone; onDone=null;
  if(how==="start"){
    try{ localStorage.setItem("nq_qstarted","true"); }catch(_){}
    /* straight on: no book yet -> the Moonshard Shop for the starter book; otherwise the Book */
    let walked=false;
    try{ if(window.SHARDS&&SHARDS.needsBook&&SHARDS.needsBook()){ SHARDS.startWalk(); walked=true; } }catch(e){ walked=false; }
    if(!walked){ try{ window.go && window.go("quest"); window.QUEST && QUEST.render && QUEST.render(); window.QUEST && QUEST.refreshBar && QUEST.refreshBar(); }catch(_){} }
    /* the music question waits until the fan has their book and nothing else is on screen */
    if(cb){ let t=0; const iv=setInterval(()=>{ t+=500;
      const busy=document.querySelector("#sheetBg.show,.qdrop,.qmodal,.qinsp,#nqw")||(window.SHARDS&&SHARDS.needsBook&&SHARDS.needsBook());
      if(!busy||t>120000){ clearInterval(iv); setTimeout(cb,600); } },500); }
    return; }
  if(cb) setTimeout(cb,450); }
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

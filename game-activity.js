/* Shared Home activity. Report actual game starts, without passing any account or save identifiers. */
(()=>{
"use strict";

const home = document.querySelector("#v-home");
if (!home || !/^(www\.)?nytegaze\.com$/.test(location.hostname)) return;

const endpoint = new URL("/last-played", window.RPG_ROOM_URL);
endpoint.protocol = "https:";
const tiles = { arcade:"#homeArcade .tx", rpg:"#rpgEntry .tx" };
const names = {};
const publishing = new Set();
let reading = false, writeVersion = 0;

function paint(){
  for (const [game, selector] of Object.entries(tiles)) {
    const tile = home.querySelector(selector);
    if (!tile || typeof names[game] !== "string") continue;
    let line = tile.querySelector(".last-played");
    if (!line) {
      line = document.createElement("em");
      line.id = game + "-last-played";
      line.className = "last-played";
      tile.append(line);
      tile.parentElement.setAttribute("aria-describedby", line.id);
    }
    const label = "Last played by " + names[game];
    if (line.textContent !== label) line.textContent = label;
  }
}

async function refresh(){
  if (reading || publishing.size || document.hidden || !home.classList.contains("on")) return;
  reading = true;
  const before = writeVersion;
  try {
    const response = await fetch(endpoint, { cache:"no-store", credentials:"omit" });
    if (!response.ok) return;
    const latest = await response.json();
    if (before !== writeVersion) return;
    for (const game of Object.keys(tiles)) {
      if (typeof latest[game] === "string") {
        names[game] = latest[game];
      }
    }
    paint();
  } catch (_) {
    // Keep the most recently displayed names during a connection loss.
  } finally {
    reading = false;
  }
}

async function played(game, username){
  if (location.hostname !== "nytegaze.com" || publishing.has(game)) return;
  try {
    if (localStorage.getItem("nq_tester") === "1" || localStorage.getItem("nq_god") === "1") return;
    const name = username || window.QUEST?.name() || "Guest";
    publishing.add(game);
    writeVersion++;
    const response = await fetch(endpoint, {
      method:"POST", credentials:"omit", keepalive:true,
      body:JSON.stringify({ game, name })
    });
    if (!response.ok) return;
    const result = await response.json();
    if (typeof result.name === "string") names[game] = result.name;
    paint();
  } catch (_) {
    // A dropped connection must never interrupt the game.
  } finally {
    publishing.delete(game);
  }
}

// Arcade's Play and Play again buttons start a round. Its Resume button doesn't.
document.addEventListener("click", event=>{
  if (!(event.target instanceof Element)) return;
  const panel = event.target.closest("#arcGo, #arcAgain")?.closest("#nqArcade #arcPanel");
  if (panel) setTimeout(()=>{ if (panel.hidden) played("arcade"); }, 0);
}, true);
document.addEventListener("nytegaze:rpg-play", event=>played("rpg", event.detail));

new MutationObserver(paint).observe(home, { childList:true, subtree:true });
new MutationObserver(refresh).observe(home, { attributes:true, attributeFilter:["class"] });
document.addEventListener("visibilitychange", refresh);
setInterval(refresh, 60_000);
refresh();
})();

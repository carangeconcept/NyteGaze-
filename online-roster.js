/* The Home roster reads the same Realtime Presence channel as the online counter. */
(() => {
  "use strict";

  const trigger = document.getElementById("onlineRosterOpen");
  const dialog = document.getElementById("onlineRoster");
  const status = document.getElementById("onlineRosterStatus");
  const list = document.getElementById("onlineRosterList");
  if (!trigger || !dialog || !status || !list) return;

  let channel;
  let participantKey;
  let connected = false;
  let starting = false;
  let received = false;
  let publishedName = "";
  let players = [];

  function displayName(value) {
    if (typeof value !== "string") return "";
    return Array.from(value.replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim()).slice(0, 24).join("");
  }

  function canPublish() {
    try {
      return location.hostname === "nytegaze.com" &&
        localStorage.getItem("nq_tester") !== "1" &&
        localStorage.getItem("nq_god") !== "1";
    } catch (_) {
      return false;
    }
  }

  async function participantId() {
    try {
      const key = JSON.parse(localStorage.getItem("nq_key") || "null");
      if (!key || !globalThis.crypto?.subtle) return "";
      const input = new TextEncoder().encode("nytegaze-live:" + key);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
      return Array.from(digest.slice(0, 8), byte => byte.toString(16).padStart(2, "0")).join("");
    } catch (_) {
      return "";
    }
  }

  function render() {
    if (!dialog.open) return;
    if (!received) {
      status.textContent = starting || connected ? "Connecting…" : "The online list is unavailable.";
      list.replaceChildren();
      return;
    }

    status.textContent = players.length ? players.length + " online now" : "Nobody is online right now.";
    let guest = 0;
    const items = players.map(name => {
      const item = document.createElement("li");
      item.textContent = name || "Guest " + (++guest);
      return item;
    });
    list.replaceChildren(...items);
  }

  function sync() {
    received = true;
    players = Object.values(channel.presenceState()).map(sessions => {
      const names = sessions.map(session => displayName(session.onlineNickname));
      return names.find(Boolean) || "";
    });
    players.sort((a, b) => a && b ? a.localeCompare(b) : Number(!!b) - Number(!!a));
    render();
  }

  async function updateNickname() {
    if (!connected || !participantKey) return;
    const next = !document.hidden && canPublish() ? displayName(window.QUEST?.name?.()) : "";
    if (next === publishedName) return;

    publishedName = next;
    try {
      const result = next ? await channel.track({ onlineNickname: next }) : await channel.untrack();
      if (result !== "ok" && publishedName === next) publishedName = next ? "" : null;
    } catch (_) {
      if (publishedName === next) publishedName = next ? "" : null;
    }
  }

  async function connect() {
    if (channel || starting) return;
    starting = true;
    render();
    try {
      // live.js loads the SDK. Use the public configuration already used by Home.
      for (let retry = 0; !window.supabase?.createClient && retry < 40; retry++) {
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      if (!window.supabase?.createClient) return;

      const client = window.supabase.createClient(new URL(WALL_API).origin, wallHdr.apikey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      participantKey = await participantId();
      // The existing counter deduplicates by this key. Anonymous sessions remain guests.
      channel = client.channel("nytegaze-online", participantKey ? { config: { presence: { key: participantKey } } } : undefined);
      channel.on("presence", { event: "sync" }, sync).subscribe(state => {
        connected = state === "SUBSCRIBED";
        publishedName = "";
        if (connected) updateNickname();
        else {
          received = false;
          render();
        }
      });
    } finally {
      starting = false;
      render();
    }
  }

  function start() {
    connect().catch(render);
  }

  trigger.addEventListener("click", () => {
    dialog.showModal();
    start();
    render();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom) dialog.close();
  });
  document.addEventListener("visibilitychange", updateNickname);
  window.addEventListener("storage", event => {
    if (event.key === "nq_name" || event.key === "nq_tester" || event.key === "nq_god") updateNickname();
  });
  setInterval(updateNickname, 15000);
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();

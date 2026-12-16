// NYTEGAZE offline support.
// The app always checks GitHub for a newer page first, so updates show up the next time it opens.
// Bump VERSION when you change images or icons so phones pick up the new files.
const VERSION = "nytegaze-v90";
const CORE = ["./", "index.html", "manifest.webmanifest", "img/logo.webp", "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png", "img/favicon.png",
  // the Quest Book, Moonshards and earn effects, so a first visit still works offline
  "quest.js", "shards.js", "fx-earn.js", "god.js", "arcade.js", "rpg.js", "live.js", "online-roster.js", "help.js", "welcome.js",
  // sticker frames, nav / header / HUD icons and the default book cover + pages (~2.2 MB)
  "img/badges/treasure.webp", "img/book/cover-luna-open.webp", "img/book/cover-luna.webp", "img/book/page-title.webp", "img/book/page.webp", "img/frames/chips.webp",
  "img/frames/g0.webp", "img/frames/g1.webp", "img/frames/g2.webp", "img/frames/g3.webp", "img/frames/g4.webp", "img/frames/g5.webp",
  "img/frames/g6.webp", "img/frames/g7.webp", "img/frames/hudbar.webp", "img/frames/mini.webp", "img/frames/nav.webp", "img/frames/player.webp",
  "img/frames/poll.webp", "img/frames/st1.webp", "img/frames/st2.webp", "img/frames/st3.webp", "img/frames/tracks.webp", "img/icons/band.webp",
  "img/icons/card.webp", "img/icons/crest.webp", "img/icons/gem.webp", "img/icons/hanger.webp", "img/icons/home.webp", "img/icons/lock.webp",
  "img/icons/lv-0.webp", "img/icons/m-shard.webp", "img/icons/mail.webp", "img/icons/music.webp", "img/icons/p-next.webp", "img/icons/p-play.webp",
  "img/icons/p-pause.webp", "img/icons/p-prev.webp", "img/icons/quill.webp", "img/icons/scan.webp", "img/icons/scroll.webp", "img/icons/shows.webp",
  "img/icons/signal.webp", "img/icons/u-back.webp", "img/icons/u-book.webp", "img/icons/u-play.webp", "img/icons/u-sound.webp",
  "img/icons/u-calendar.webp", "img/icons/u-news.webp", "img/icons/video.webp", "img/icons/phone.webp"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.all(CORE.map(u => fetch(u, { cache: "reload" }).then(r => r.ok && c.put(u, r)).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    // older versions saved every update check (./?vcheck=...) as its own copy; clear those out
    .then(() => caches.open(VERSION)).then(c => c.keys().then(reqs => Promise.all(reqs.filter(r => new URL(r.url).searchParams.has("vcheck")).map(r => c.delete(r)))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Songs and videos stream straight from the server (phones request them in pieces).
  if (req.headers.has("range") || /\.(mp3|m4a|wav|mp4|mov|webm)$/i.test(url.pathname)) return;
  // The app page itself: always ask GitHub for the newest version (skipping the browser's own cache),
  // and only use the saved copy when there's no signal.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req, { cache: "no-cache" })
      .then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); } return r; })
      .catch(() => caches.match("index.html").then(hit => hit || caches.match("./"))));
    return;
  }
  // Live data and sign-in (Supabase) always go straight to the network and are never saved.
  if (/\.supabase\.co$/.test(url.hostname)) return;
  // Room lists and scores need a live response.
  if (url.hostname === "nytegaze-rpg-test.nytegaze.workers.dev") return;
  // Our own files (flyers, icons, manifest): network first, saved copy offline.
  // Update checks (./?vcheck=...) always go to the network and are never saved.
  if (url.origin === location.origin && url.searchParams.has("vcheck")) return;
  if (url.origin === location.origin) {
    // files with a ?v= stamp are saved under their plain name, so each update replaces the old copy instead of piling up
    const key = url.search ? url.origin + url.pathname : req;
    e.respondWith(fetch(req, { cache: "no-cache" })
      .then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(key, copy)); } return r; })
      .catch(() => caches.match(key).then(hit => hit || caches.match(req))));
    return;
  }
  // Other sites (fonts, Drive thumbnails): saved copy first, refresh in the background.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

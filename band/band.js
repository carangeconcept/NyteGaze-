/* NYTEGAZE band room (https://nytegaze.com/band/)
 *
 * IMPORTANT: the email check below is cosmetic only. Anyone can read this file
 * and change it in their own browser. Real protection comes later from database
 * row rules (Supabase Row Level Security on the band tables) that only let the
 * band's emails read or write band data. Never put a secret, a PIN or anyone's
 * home address in this file or in the seed lists: this whole page is public code.
 *
 * Lists are shared through one row (id 'main') in the Supabase table band_docs
 * (see tools/sql/band-room.sql). localStorage keeps an offline copy; until the
 * table exists, edits simply stay on this device.
 */
(function () {
  "use strict";

  // ---------- config ----------
  var SUPABASE_URL = "https://esvvokfsfawespsetiea.supabase.co";
  var SUPABASE_KEY = "sb_publishable_VCwK0mSUrG74lo6j-VseGw_2R17j2id"; // public publishable key (same one the fan app uses)
  var SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  var BAND_EMAILS = [
    "dana@nytegaze.com", "augie@nytegaze.com", "naya@nytegaze.com",
    "josh@nytegaze.com", "band@nytegaze.com", "nytegaze.ca@gmail.com"
  ];
  var STORE_KEY = "nytegaze-band-v1";
  var NOT_ON_MSG = "Google sign-in isn't switched on yet. The band still has to finish the Google setup, so check back soon.";

  // ---------- tiny helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var uidN = 0;
  function uid() { return "i" + Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 5); }
  function it(text, who, extra) {
    var o = { id: uid(), text: text, who: who || "", done: false };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  var toastT;

  // ---------- in-app "Are you sure?" sheet (instead of the browser's "nytegaze.com says") ----------
  // ask({title, text, yes, no, fields:[{name,label,value}]}) -> Promise of false, or true / {fieldValues}
  function ask(o) {
    return new Promise(function (done) {
      var bg = document.createElement("div"); bg.className = "askbg";
      var f = (o.fields || []).map(function (x) {
        return '<label class="askf"><span>' + esc(x.label) + '</span><input name="' + esc(x.name) + '" value="' + esc(x.value || "") + '" autocomplete="off"></label>';
      }).join("");
      bg.innerHTML = '<form class="ask panel" role="dialog" aria-modal="true">' +
        '<h3 class="gothic">' + esc(o.title || "Are you sure?") + '</h3>' +
        (o.text ? '<p class="muted">' + esc(o.text) + '</p>' : '') + f +
        '<div class="askb"><button type="button" class="btn ghost" data-no>' + esc(o.no || "No") + '</button>' +
        '<button type="submit" class="btn' + (o.danger ? ' danger' : '') + '">' + esc(o.yes || "Yes") + '</button></div></form>';
      document.body.appendChild(bg);
      requestAnimationFrame(function () { bg.classList.add("on"); });
      var form = bg.querySelector("form");
      function close(v) { bg.classList.remove("on"); document.removeEventListener("keydown", key); setTimeout(function () { bg.remove(); }, 180); done(v); }
      function key(e) { if (e.key === "Escape") close(false); }
      document.addEventListener("keydown", key);
      bg.addEventListener("click", function (e) { if (e.target === bg || e.target.hasAttribute("data-no")) close(false); });
      form.addEventListener("submit", function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!o.fields) return close(true);
        var v = {}; o.fields.forEach(function (x) { v[x.name] = form.elements[x.name].value; }); close(v);
      });
      var first = form.querySelector("input") || form.querySelector("[type=submit]"); if (first) first.focus();
    });
  }

  function toast(t) {
    var el = $("toast"); el.textContent = t; el.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("on"); }, 1600);
  }
  function show(view) {
    ["v-loading", "v-signin", "v-denied", "v-dash"].forEach(function (v) { $(v).hidden = v !== view; });
    window.scrollTo(0, 0);
  }
  function signinMsg(t) { var m = $("signin-msg"); m.textContent = t || ""; m.hidden = !t; }

  // ---------- seed content ----------
  var IDEA_STATUS = ["New", "Talk about it", "Doing", "Done", "Parked"];
  var ACCT_STATUS = ["Band", "Personal: move", "Check", "Forwards"];
  function seed() { var d = seedV1(); upgrade(d); return d; }
  function seedV1() {
    return {
      v: 1,
      now: [
        it("Print the merch-booth QR sign", "Dana"),
        it("Member questionnaires", "Josh, Naya, Augie"),
        it("Drummer info: name, bio, photo", ""),
        it("Next show's card design", "Band"),
        it("Move accounts to the band email", "Dana")
      ],
      areas: [
        { id: "app", name: "App", icon: "signal", items: [
          it("Real social links"), it("Pick 4 fan poll options"), it("Skull Arcade mini game"),
          it("Optional \"Save my progress\" sign-in for fans")] },
        { id: "merch", name: "Merch", icon: "hanger", items: [
          it("Restock Lilac shirt L and 2XL"), it("Next show's collector card")] },
        { id: "content", name: "Content & Music", icon: "u-book", items: [
          it("Member questionnaires", "Josh, Naya, Augie"), it("Drummer info"),
          it("Kitty's photo credit link"), it("Listen to compressed songs")] },
        { id: "biz", name: "Business", icon: "crest", items: [
          it("Move accounts to nytegaze.ca@gmail.com", "Dana"), it("Decide App Store and Google Play"),
          it("Apple $99/yr, Google $25 once")] }
      ],
      ideas: [
        it("Band website with logins", "", { status: "Doing" }),
        it("App Store and Google Play", "", { status: "Talk about it" }),
        it("New collector card every show", "", { status: "Doing" }),
        it("Weekly Update videos", "", { status: "Doing" }),
        it("Skull Arcade mini game", "", { status: "New" })
      ],
      meeting: {
        when: "",
        items: [
          it("App Store / Google Play"), it("Moving accounts to the band email"),
          it("Who gets admin access to what"), it("Next show's card design"),
          it("Merch restock and new designs")
        ]
      },
      merch: [
        { id: "shirt", name: "Lilac NYTEGAZE Logo Shirt", price: "$20", note: "",
          sizes: [["S", 1], ["M", 1], ["L", 0], ["XL", 3], ["2XL", 0], ["3XL", 1]] },
        { id: "card", name: "Limited Collectors Card", price: "$5 to $20",
          note: "New design every show. 4-pack $20.", sizes: null }
      ],
      accounts: [
        it("Band email: nytegaze.ca@gmail.com", "", { status: "Band" }),
        it("nytegaze.com on Cloudflare", "", { status: "Band" }),
        it("GitHub Pages hosting", "", { status: "Personal: move" }),
        it("Supabase database", "", { status: "Personal: move" }),
        it("Square", "", { status: "Check" }),
        it("Google Drive photos", "", { status: "Personal: move" }),
        it("band@ / dana@ / augie@ / naya@ / josh@nytegaze.com forward to the band Gmail", "", { status: "Forwards" })
      ]
    };
  }


  // ---------- Master Plan upgrade (mp:1) ----------
  // Merges the full NYTEGAZE Master Plan (Google Doc, Dec 2026) into a saved copy, without undoing band edits:
  // only adds items that aren't there, fills in empty notes, and adds the new "The App" list.
  var FEAT_STATUS = ["Live", "Testing", "Planned", "Idea"];
  function upgrade(d) {
    if (!d || d.v !== 1 || d.mp >= 1) return false;
    function find(list, text) {
      var t = text.toLowerCase();
      for (var i = 0; i < list.length; i++) if (String(list[i].text).toLowerCase() === t) return list[i];
      return null;
    }
    function note(list, text, n, extra) { var x = find(list, text); if (x) { if (!x.note) x.note = n; if (extra) for (var k in extra) if (!x[k]) x[k] = extra[k]; } return x; }
    function add(list, text, who, extra) { if (find(list, text)) return; list.push(it(text, who, extra)); }
    function area(id) { for (var i = 0; i < d.areas.length; i++) if (d.areas[i].id === id) return d.areas[i].items; return null; }

    note(d.now, "Print the merch-booth QR sign", "So fans can grab the app at the next show. Letter and 11x17 versions are ready.");
    note(d.now, "Member questionnaires", "Josh, Naya and Augie fill in their pages.");
    note(d.now, "Drummer info: name, bio, photo", "For the app.");
    note(d.now, "Next show's card design", "Ready for slot 2.");
    note(d.now, "Move accounts to the band email", "See Accounts.");

    var A = area("app");
    if (A) {
      add(A, "Connect nytegaze.com to the app", "Dana", { done: true, note: "Live since Dec 13. The old link forwards here." });
      note(A, "Real social links", "TikTok, Facebook, Spotify, YouTube. Or hide the ones we don't use.");
      note(A, "Pick 4 fan poll options", "", { who: "Band" });
      add(A, "Lock God mode before a wide launch", "", { done: true, note: "Now needs 5 logo taps plus a secret keyword. Barefoot only unlocks the card." });
      add(A, "Keep the free database awake", "", { done: true, note: "An automatic daily visit keeps it from pausing." });
      var sk = note(A, "Skull Arcade mini game", "Live in Quests. Pays out Moonshards, up to 50 a day."); if (sk) sk.done = true;
      var sp = note(A, "Optional \"Save my progress\" sign-in for fans", "Fans can sign in with Google to back up their cards. Never required."); if (sp) sp.done = true;
      add(A, "Band Room with band logins", "", { done: true, note: "You're in it: nytegaze.com/band, sign in with your @nytegaze.com Google account." });
    }
    var M = area("merch");
    if (M) {
      add(M, "Print the merch-booth QR code sign", "Dana", { note: "Points to nytegaze.com. Letter and 11x17 versions are ready." });
      note(M, "Next show's collector card", "Goes in slot 2 of the Quest Book.");
      note(M, "Restock Lilac shirt L and 2XL", "Both sold out in Square.");
    }
    var C = area("content");
    if (C) {
      note(C, "Member questionnaires", "Fills in each member's page in the app.");
      note(C, "Drummer info", "Name, bio and a photo.");
      note(C, "Kitty's photo credit link", "For the photo credits in Shows.");
      note(C, "Listen to compressed songs", "Beat It and Night Menu were shrunk to load faster.", { who: "Band" });
    }
    var B = area("biz");
    if (B) {
      note(B, "Move accounts to nytegaze.ca@gmail.com", "In progress.");
      note(B, "Decide App Store and Google Play", "Apple $99/yr, Google $25 once.", { who: "Band" });
      for (var i = B.length - 1; i >= 0; i--) if (B[i].text === "Apple $99/yr, Google $25 once" && !B[i].done && !B[i].who) B.splice(i, 1);
      add(B, "Set up band@nytegaze.com email forwarding", "", { done: true, note: "band@, dana@, augie@, naya@ and josh@ all forward to the band Gmail." });
    }

    var bw = find(d.ideas, "Band website with logins"); if (bw && bw.status === "Doing") bw.status = "Done";
    note(d.ideas, "Weekly Update videos", "At the top of the app.");

    var MT = d.meeting.items;
    note(MT, "App Store / Google Play", "Do we list the app?");
    add(MT, "Pick the 4 fan poll options", "");

    d.merch.forEach(function (m) {
      if (m.id === "shirt") { if (!m.note) m.note = "Comes with a free collector card."; if (!m.link) m.link = "https://square.link/u/wO5Ka4Ge"; }
      if (m.id === "card") { m.note = m.note && m.note !== "New design every show. 4-pack $20." ? m.note : "Pop Goes Punk: 27 left · 4-Pack: 5 left. New design every show."; if (!m.link) m.link = "https://square.link/u/2Rflm4ac"; }
    });
    if (!d.merch.some(function (m) { return m.id === "giveaway"; }))
      d.merch.push({ id: "giveaway", name: "Giveaway: Signed Drumhead Bundle", price: "Free",
        note: "Drumhead signed by the band, plus a tee and a card. 1 bundle. Ends Dec 20.", sizes: null });

    var AC = d.accounts;
    note(AC, "Band email: nytegaze.ca@gmail.com", "Gmail · Free");
    note(AC, "nytegaze.com on Cloudflare", "Signed in as nytegaze.ca@gmail.com · about $10.50/yr");
    note(AC, "GitHub Pages hosting", "App hosting · personal account · Free");
    note(AC, "Supabase database", "Fan cards, sign-ins and this Band Room · personal account · Free");
    note(AC, "Square", "Payments and stock · card fees");
    note(AC, "Google Drive photos", "Show photos · personal account · Free");
    add(AC, "Google sign-in (Google Cloud project \"nytegaze\")", "", { status: "Band", note: "Owned by dana@nytegaze.com · Free" });
    add(AC, "This Master Plan: Band Room on nytegaze.com", "", { status: "Band", note: "Free. The old Google Doc is retired." });

    if (!d.features) d.features = [
      it("Splash + Home", "", { status: "Live", note: "Logo splash every time it opens, then news, the band and the music player." }),
      it("Shows", "", { status: "Live", note: "Flyers for upcoming shows, photos and videos from past ones, every photographer credited." }),
      it("Quest Book", "", { status: "Live", note: "Fans scan the card from each show into a collector's book. Cards go in show order." }),
      it("Stardust", "", { status: "Live", note: "Real-merch currency: 100 per card collected." }),
      it("Moonshards + shop", "", { status: "Live", note: "Cosmetic currency for book covers, app skins, sleeves, titles and flair." }),
      it("Skull Arcade", "", { status: "Live", note: "Mini game in Quests that pays out Moonshards, up to 50 a day." }),
      it("Media", "", { status: "Live", note: "Our songs and videos, with an autoplay switch." }),
      it("Store", "", { status: "Live", note: "Merch with Square checkout. Stock syncs from Square every night." }),
      it("Fan counter", "", { status: "Live", note: "Shows how many fans are online now and in total. Testing doesn't count." }),
      it("Save my progress", "", { status: "Live", note: "Optional Google sign-in so fans can move their cards to a new phone." }),
      it("God mode", "", { status: "Testing", note: "Tap the logo 5 times and enter the secret keyword to test the app from scratch." }),
      it("Band Room", "", { status: "Live", note: "This page. Band logins and the shared Master Plan." }),
      it("App stores", "", { status: "Idea", note: "Listing the app on the App Store and Google Play." })
    ];
    d.mp = 1;
    return true;
  }

  // ---------- local storage ----------
  var S;
  function load() {
    try { var raw = localStorage.getItem(STORE_KEY); if (raw) { var d = JSON.parse(raw); if (d && d.v === 1) { upgrade(d); return d; } } } catch (e) {}
    return seed();
  }
  function cacheLocal() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} }
  // Sync bookkeeping kept next to the cache: {dirty:bool, at:iso} = local edits not yet in the cloud.
  var SYNC_KEY = STORE_KEY + "-sync";
  function syncMeta() { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } }
  function setSyncMeta(m) { try { localStorage.setItem(SYNC_KEY, JSON.stringify(m)); } catch (e) {} }
  function save() {
    cacheLocal();
    if (cloud.on) { setSyncMeta({ dirty: true, at: new Date().toISOString() }); queuePush(); }
  }

  // ---------- shared cloud copy (Supabase table band_docs, one row id 'main') ----------
  // Last write wins. Our own pending/just-made change always beats an older remote copy.
  var DOC_ID = "main";
  var cloud = {
    on: false, me: "", off: false, live: false, offline: false,
    timer: null, inflight: false, again: false,
    lastWriteAt: 0,   // ms of our latest upsert
    remoteAt: 0,      // ms of the cloud copy we currently show
    remoteBy: "", deferred: null, chan: null, poll: null, tick: null
  };
  var NAMES = { "dana@nytegaze.com": "Dana", "augie@nytegaze.com": "Augie", "naya@nytegaze.com": "Naya",
    "josh@nytegaze.com": "Josh", "band@nytegaze.com": "the band account", "nytegaze.ca@gmail.com": "the band account" };
  function who(email) {
    var e = String(email || "").toLowerCase();
    if (!e) return "";
    if (e === cloud.me) return "you";
    return NAMES[e] || e.split("@")[0];
  }
  function ago(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return "just now";
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " hr ago";
    var d = Math.round(s / 86400); return d + (d === 1 ? " day ago" : " days ago");
  }
  var cloudState = "local";
  function setStatus(st) {
    cloudState = st || cloudState;
    var t;
    if (cloudState === "ok") {
      t = "Saved for the whole band ✓";
      if (cloud.remoteBy && cloud.remoteAt) t += " · last change by " + who(cloud.remoteBy) + ", " + ago(cloud.remoteAt);
    } else if (cloudState === "saving") t = "Saving…";
    else if (cloudState === "offline") t = "Offline: saved on this device, will sync";
    else if (cloudState === "off") t = "Cloud saving switches on soon. Saved on this device for now.";
    else if (cloudState === "preview") t = "Local preview: saved on this device only.";
    else t = "Saved on this device.";
    var el = $("cloud"); if (!el) return;
    el.setAttribute("data-state", cloudState === "preview" ? "local" : cloudState);
    if ($("cloud-txt").textContent !== t) $("cloud-txt").textContent = t;
    // Resetting a shared copy would wipe everyone's lists, so only offer it while working locally.
    $("b-reset").hidden = cloud.on && !cloud.off;
  }
  function savedMsg() { return cloud.on && !cloud.off ? "Saved" : "Saved on this device"; }

  function tms(iso) { var n = Date.parse(iso || ""); return isNaN(n) ? 0 : n; }
  function isMissingTable(e) {
    var code = String((e && e.code) || ""), msg = String((e && (e.message || e.hint || e.details)) || "");
    return code === "42P01" || code === "PGRST205" || code === "PGRST204" || (e && e.status === 404) ||
      /does not exist|could not find the table|schema cache/i.test(msg);
  }
  function cloudFail(e) {
    if (isMissingTable(e)) { cloud.off = true; cloud.offline = false; setStatus("off"); }
    else { cloud.offline = true; setStatus(cloud.off ? "off" : "offline"); }
  }
  function cloudOk() {
    var wasOff = cloud.off;
    cloud.off = false; cloud.offline = false;
    if (wasOff) setStatus(); // re-show the reset button state
  }

  // Someone may be typing: an open item editor, or focus in any field in the dashboard.
  function editing() {
    if (document.querySelector("#panes form[data-editing]")) return true;
    var a = document.activeElement;
    return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && $("v-dash").contains(a));
  }

  function useRow(row, rerender) {
    var upgraded = upgrade(row.data);
    S = row.data; cacheLocal();
    if (upgraded) setTimeout(save, 0); // share the upgraded plan with the band
    cloud.remoteAt = tms(row.updated_at); cloud.remoteBy = row.updated_by || "";
    cloud.deferred = null;
    if (rerender && !$("v-dash").hidden) renderPane();
  }
  // Swap in a waiting remote copy without redrawing (used right before the user's own action,
  // so their action lands on top of the newest band copy instead of overwriting it).
  function takeDeferred() { if (cloud.deferred) useRow(cloud.deferred, false); }
  function flushDeferred() {
    if (cloud.deferred && !editing()) { useRow(cloud.deferred, true); setStatus("ok"); }
  }

  function handleRow(row) {
    if (!row || !row.data || row.data.v !== 1) return;
    var at = tms(row.updated_at);
    if (cloud.timer || cloud.inflight) return;               // our newer write is on its way
    var m = syncMeta();
    if (m.dirty && tms(m.at) > at) { pushNow(); return; }     // unsynced local edit is newer
    if (cloud.lastWriteAt && at <= cloud.lastWriteAt) { setStatus("ok"); return; } // our own echo / older
    if (cloud.remoteAt && at <= cloud.remoteAt) { setStatus("ok"); return; }        // already showing it
    if (m.dirty) setSyncMeta({ dirty: false });
    if (JSON.stringify(row.data) === JSON.stringify(S)) {
      cloud.remoteAt = at; cloud.remoteBy = row.updated_by || ""; cloud.deferred = null; setStatus("ok"); return;
    }
    if (editing()) { cloud.deferred = row; cloud.remoteAt = at; cloud.remoteBy = row.updated_by || ""; setStatus("ok"); return; }
    useRow(row, true); setStatus("ok");
  }

  function pull() {
    if (!cloud.on) return;
    sb.from("band_docs").select("data,updated_at,updated_by").eq("id", DOC_ID).maybeSingle().then(function (r) {
      if (!cloud.on) return;
      if (r.error) { cloudFail(r.error); return; }
      cloudOk();
      if (!r.data) { if (!cloud.inflight) pushNow(); return; } // no cloud copy yet: ours becomes the first one
      handleRow(r.data);
    }, cloudFail);
  }

  function queuePush() {
    if (!cloud.on) return;
    if (!cloud.off) setStatus("saving");
    clearTimeout(cloud.timer);
    cloud.timer = setTimeout(pushNow, 600);
  }
  function pushNow() {
    clearTimeout(cloud.timer); cloud.timer = null;
    if (!cloud.on) return;
    if (cloud.inflight) { cloud.again = true; return; }
    var iso = new Date().toISOString(), at = tms(iso);
    cloud.inflight = true; cloud.lastWriteAt = at;
    if (!cloud.off) setStatus("saving");
    var startedMeta = syncMeta();
    sb.from("band_docs").upsert({ id: DOC_ID, data: S, updated_at: iso, updated_by: cloud.me }).then(function (r) {
      cloud.inflight = false;
      if (!cloud.on) return;
      if (r.error) { cloudFail(r.error); return; }
      cloudOk();
      cloud.remoteAt = at; cloud.remoteBy = cloud.me;
      var m = syncMeta(); if (!m.dirty || m.at === startedMeta.at || tms(m.at) <= at) setSyncMeta({ dirty: false });
      if (cloud.again || cloud.timer) { cloud.again = false; if (!cloud.timer) pushNow(); return; }
      setStatus("ok");
    }, function (e) { cloud.inflight = false; cloudFail(e); });
  }

  function tick() {
    if (!cloud.on || document.hidden) return;
    if (cloud.timer || cloud.inflight) return;
    if (syncMeta().dirty) { pushNow(); return; }               // retry unsynced edits
    if (!cloud.live || cloud.off || cloud.offline) pull();     // realtime down: poll
  }

  function cloudStart(email) {
    if (cloud.on && cloud.me === email) return;
    cloudStop();
    cloud.on = true; cloud.me = email; cloud.off = false; cloud.offline = false; cloud.live = false;
    cloud.lastWriteAt = 0; cloud.remoteAt = 0; cloud.remoteBy = "";
    setStatus("saving");
    pull();
    try {
      cloud.chan = sb.channel("band_docs")
        .on("postgres_changes", { event: "*", schema: "public", table: "band_docs", filter: "id=eq." + DOC_ID }, function (p) {
          if (cloud.on && p && p["new"]) { cloudOk(); handleRow(p["new"]); }
        })
        .subscribe(function (status) {
          var was = cloud.live; cloud.live = status === "SUBSCRIBED";
          if (cloud.live && !was) pull(); // catch anything missed while connecting
        });
    } catch (e) { cloud.chan = null; cloud.live = false; }
    cloud.poll = setInterval(tick, 20000);
    cloud.tick = setInterval(function () { if (cloudState === "ok") setStatus(); flushDeferred(); }, 30000);
  }
  function cloudStop() {
    clearTimeout(cloud.timer); cloud.timer = null;
    clearInterval(cloud.poll); clearInterval(cloud.tick);
    if (cloud.chan && sb) { try { sb.removeChannel(cloud.chan); } catch (e) {} }
    cloud.chan = null; cloud.on = false; cloud.live = false; cloud.deferred = null;
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden && cloud.on) { if (syncMeta().dirty) pushNow(); else pull(); } });
  window.addEventListener("online", function () { if (cloud.on) { if (syncMeta().dirty) pushNow(); else pull(); } });
  window.addEventListener("offline", function () { if (cloud.on && !cloud.off) { cloud.offline = true; setStatus("offline"); } });
  document.addEventListener("focusout", function () { setTimeout(flushDeferred, 400); });

  // ---------- list widget ----------
  // opts: {who:bool, status:[...]|null, check:bool, addPh:string}
  function pillClass(s) {
    return ({ "Doing": "ok", "Band": "ok", "Done": "ok", "Talk about it": "gold", "Check": "gold",
      "Personal: move": "warn", "New": "new", "Parked": "", "Forwards": "",
      "Live": "ok", "Testing": "gold", "Planned": "new", "Idea": "" })[s] || "";
  }

  // ---------- "Who" picker: tap colour-coded member chips instead of typing ----------
  var MEMBERS = [
    { n: "Dana", c: "#ffb46b" }, { n: "Augie", c: "#7fe0c8" },
    { n: "Naya", c: "#c9b8ff" }, { n: "Josh", c: "#ff9ec4" }
  ];
  function memberColor(n) { for (var i = 0; i < MEMBERS.length; i++) if (MEMBERS[i].n.toLowerCase() === n.toLowerCase()) return MEMBERS[i].c; return ""; }
  function whoList(v) { return String(v || "").split(/\s*,\s*/).filter(Boolean); }
  function whoPills(v) {
    return whoList(v).map(function (n) {
      var c = memberColor(n);
      return c ? '<span class="pill who" style="--c:' + c + '">' + esc(n) + "</span>" : '<span class="pill gold">' + esc(n) + "</span>";
    }).join("");
  }
  function whoPicker(v) {
    var on = whoList(v).map(function (n) { return n.toLowerCase(); });
    var extra = whoList(v).filter(function (n) { return !memberColor(n); }); // keep old free-text names like "Band"
    return '<div class="whopick" role="group" aria-label="Who">' + MEMBERS.map(function (m) {
      var p = on.indexOf(m.n.toLowerCase()) >= 0;
      return '<button type="button" class="wchip" style="--c:' + m.c + '" data-who="' + m.n + '" aria-pressed="' + p + '">' + m.n + "</button>";
    }).join("") + '<input type="hidden" name="w" value="' + esc(whoList(v).join(", ")) + '" data-extra="' + esc(extra.join(", ")) + '"></div>';
  }
  document.addEventListener("click", function (e) {
    var c = e.target.closest(".wchip"); if (!c) return;
    e.preventDefault();
    c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true");
    var box = c.closest(".whopick"), inp = box.querySelector("input[name=w]");
    var names = whoList(inp.getAttribute("data-extra"));
    box.querySelectorAll('.wchip[aria-pressed="true"]').forEach(function (b) { names.push(b.getAttribute("data-who")); });
    inp.value = names.join(", ");
  });

  function listHTML(key, list, opts) {
    var h = '<ul class="items" data-list="' + key + '">';
    if (!list.length) h += '<li class="empty">Nothing here yet.</li>';
    list.forEach(function (x) {
      h += '<li class="item' + (opts.check && x.done ? " done" : "") + '" data-id="' + x.id + '">';
      if (opts.check) h += '<button class="chk" data-act="toggle" aria-label="' + (x.done ? "Mark not done" : "Mark done") + '" aria-pressed="' + !!x.done + '"></button>';
      h += '<div class="body"><div class="txt">' + esc(x.text) + "</div>";
      if (x.note) h += '<div class="note">' + esc(x.note) + "</div>";
      var meta = "";
      if (opts.who && x.who) meta += whoPills(x.who);
      if (opts.status) meta += '<button class="pill ' + pillClass(x.status) + '" data-act="cycle" title="Tap to change">' + esc(x.status || opts.status[0]) + "</button>";
      if (meta) h += '<div class="meta">' + meta + "</div>";
      h += '</div><div class="acts"><button class="ib" data-act="edit" aria-label="Edit">&#9998;</button><button class="ib" data-act="del" aria-label="Delete">&#10005;</button></div></li>';
    });
    h += "</ul>";
    h += '<form class="addrow" data-add="' + key + '"><input name="t" placeholder="' + esc(opts.addPh || "Add an item") + '" aria-label="New item" autocomplete="off">';
    h += '<button class="btn small" type="submit">Add</button>';
    if (opts.who) h += whoPicker("");
    h += '</form>';
    return h;
  }

  var LISTS = {}; // key -> {get:()=>array, opts}
  function reg(key, get, opts) { LISTS[key] = { get: get, opts: opts }; return listHTML(key, get(), opts); }

  // ---------- tabs ----------
  var TABS = [
    { id: "plan", label: "Game Plan", icon: "scroll" },
    { id: "app", label: "The App", icon: "phone" },
    { id: "ideas", label: "Ideas", icon: "quill" },
    { id: "meeting", label: "Next Band Meeting", icon: "u-calendar" },
    { id: "merch", label: "Merch", icon: "hanger" },
    { id: "accounts", label: "Accounts", icon: "lock" }
  ];
  var current = "plan";
  try { var saved = sessionStorage.getItem("nytegaze-band-tab"); if (saved) current = saved; } catch (e) {}
  if (/^#(plan|app|ideas|meeting|merch|accounts)$/.test(location.hash)) current = location.hash.slice(1);

  function icon(n) { return '<img src="../img/icons/' + n + '.webp" alt="" width="40" height="40">'; }
  function head(n, t, tag) { return '<div class="card-h">' + icon(n) + "<" + (tag || "h2") + ' class="' + (tag === "h3" ? "" : "gothic") + '">' + esc(t) + "</" + (tag || "h2") + "></div>"; }

  function renderTabs() {
    $("tabs").innerHTML = TABS.map(function (t) {
      return '<button class="tab" role="tab" data-tab="' + t.id + '" aria-selected="' + (t.id === current) + '"><img src="../img/icons/' + t.icon + '.webp" alt="">' + esc(t.label) + "</button>";
    }).join("");
  }

  function renderPane() {
    LISTS = {};
    var h = "";
    if (current === "plan") {
      h += '<div class="mphead"><h2 class="gothic">Master Plan</h2><p class="muted">The whole band\u2019s game plan, in one place. Everyone can edit. Tick things off when they\u2019re done, tap your name when you take something on, and put big decisions under Next Band Meeting.</p></div>';
      h += '<div class="panel">' + head("shows", "Right now") + reg("now", function () { return S.now; }, { who: true, check: true, addPh: "Add a to-do" }) + "</div>";
      h += '<div class="grid2">';
      S.areas.forEach(function (a, i) {
        h += '<div class="panel">' + head(a.icon, a.name, "h3") + reg("area:" + i, function () { return S.areas[i].items; }, { who: true, check: true, addPh: "Add to " + a.name }) + "</div>";
      });
      h += "</div>";
    } else if (current === "app") {
      if (!S.features) S.features = [];
      h += '<div class="panel">' + head("phone", "The App") + '<p class="muted" style="font-size:13px;margin:-4px 0 10px">nytegaze.com: what\u2019s live and what\u2019s next. Tap a status to change it.</p>' +
        reg("features", function () { return S.features; }, { status: FEAT_STATUS, addPh: "Add a feature" }) + "</div>";
    } else if (current === "ideas") {
      h += '<div class="panel">' + head("quill", "Ideas") + '<p class="muted" style="font-size:13px;margin:-4px 0 10px">Tap a status to change it.</p>' +
        reg("ideas", function () { return S.ideas; }, { status: IDEA_STATUS, addPh: "Drop an idea" }) + "</div>";
    } else if (current === "meeting") {
      h += '<div class="panel">' + head("u-calendar", "Next Band Meeting") +
        '<form class="edit" data-when style="margin-bottom:12px"><div class="row"><input name="when" placeholder="When and where? (e.g. Sun 7pm, practice space)" value="' + esc(S.meeting.when) + '" aria-label="Meeting time and place"><button class="btn small" type="submit" style="flex:0 0 auto">Save</button></div></form>' +
        '<h3 class="ui" style="font-size:13px;color:var(--lilac);letter-spacing:1px;margin-bottom:8px">TOPICS</h3>' +
        reg("meeting", function () { return S.meeting.items; }, { who: true, check: true, addPh: "Add a topic" }) + "</div>";
    } else if (current === "merch") {
      h += '<div class="merch">';
      S.merch.forEach(function (m, i) {
        h += '<div class="panel product" data-merch="' + i + '">' + head(m.sizes ? "hanger" : "card", m.name, "h3") +
          '<div class="price">' + esc(m.price) + "</div>" + (m.note ? '<p class="muted" style="margin-top:4px">' + esc(m.note) + "</p>" : "");
        if (m.sizes) {
          var tot = 0, out = [];
          h += '<div class="sizes">';
          m.sizes.forEach(function (s, j) {
            tot += s[1]; if (!s[1]) out.push(s[0]);
            h += '<div class="size' + (s[1] ? "" : " zero") + '"><div class="lab">' + esc(s[0]) + '</div><div class="n">' + s[1] +
              '</div><div class="step"><button data-act="dec" data-s="' + j + '" aria-label="One less ' + esc(s[0]) + '">&minus;</button><button data-act="inc" data-s="' + j + '" aria-label="One more ' + esc(s[0]) + '">+</button></div></div>';
          });
          h += '</div><p class="total muted">' + tot + " in stock" + (out.length ? ' · <span style="color:var(--bad)">out: ' + esc(out.join(", ")) + "</span>" : "") + "</p>";
        }
        h += '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost small" data-act="medit">Edit name / price</button>' +
          (m.link ? '<a class="btn ghost small" href="' + esc(m.link) + '" target="_blank" rel="noopener">Checkout link</a>' : "") + "</div></div>";
      });
      h += "</div>";
      var mi = -1; S.areas.forEach(function (a, i) { if (a.id === "merch") mi = i; });
      if (mi >= 0) h += '<div class="panel" style="margin-top:14px">' + head("gift", "Merch to-dos", "h3") + reg("area:" + mi, function () { return S.areas[mi].items; }, { who: true, check: true, addPh: "Add a merch to-do" }) + "</div>";
    } else if (current === "accounts") {
      h += '<div class="panel">' + head("lock", "Accounts") +
        '<p class="muted" style="font-size:13px;margin:-4px 0 10px">Where everything lives and who owns it. Tap a tag to change it. No passwords or PINs here, ever.</p>' +
        reg("accounts", function () { return S.accounts; }, { status: ACCT_STATUS, addPh: "Add an account" }) + "</div>";
    }
    $("panes").innerHTML = '<div class="sec">' + h + "</div>";
  }

  function render() { renderTabs(); renderPane(); }

  // ---------- events ----------
  function findItem(el) {
    var li = el.closest(".item"), ul = el.closest("[data-list]");
    if (!li || !ul) return null;
    var L = LISTS[ul.getAttribute("data-list")]; if (!L) return null;
    var arr = L.get(), id = li.getAttribute("data-id");
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return { arr: arr, i: i, x: arr[i], opts: L.opts, li: li };
    return null;
  }

  function openEditor(f) {
    var x = f.x, o = f.opts, h = '<form class="edit" data-editing><input name="t" value="' + esc(x.text) + '" aria-label="Text" required><div class="row">';
    h += '<input name="n" value="' + esc(x.note || "") + '" placeholder="Notes (optional)" aria-label="Notes">';
    if (o.who) h += whoPicker(x.who);
    if (o.status) h += '<select name="s" aria-label="Status">' + o.status.map(function (s) { return "<option" + (s === x.status ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select>";
    h += '<button class="btn small" type="submit">Save</button><button class="btn ghost small" type="button" data-act="cancel">Cancel</button></div></form>';
    f.li.querySelector(".body").innerHTML = h;
    f.li.querySelector(".acts").hidden = true;
    var inp = f.li.querySelector("input[name=t]"); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
  }

  document.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-tab]");
    if (tab) {
      current = tab.getAttribute("data-tab");
      try { sessionStorage.setItem("nytegaze-band-tab", current); } catch (er) {}
      history.replaceState(null, "", location.pathname + location.search + "#" + current);
      takeDeferred(); render(); tab = document.querySelector('[data-tab="' + current + '"]'); if (tab && tab.scrollIntoView) tab.scrollIntoView({ inline: "nearest", block: "nearest" });
      return;
    }
    var b = e.target.closest("[data-act]"); if (!b || !$("v-dash").contains(b)) return;
    var act = b.getAttribute("data-act");
    takeDeferred(); // act on the newest band copy
    if (act === "inc" || act === "dec" || act === "medit") {
      var m = S.merch[+b.closest("[data-merch]").getAttribute("data-merch")];
      if (act === "medit") {
        var mi = +b.closest("[data-merch]").getAttribute("data-merch");
        ask({ title: "Edit item", yes: "Save", no: "Cancel", fields: [
          { name: "n", label: "Item name", value: m.name }, { name: "p", label: "Price", value: m.price },
          { name: "nt", label: "Note (optional)", value: m.note || "" }] }).then(function (v) {
          if (!v) return; takeDeferred(); var mm = S.merch[mi]; if (!mm) return;
          mm.name = v.n.trim() || mm.name; mm.price = v.p.trim() || mm.price; mm.note = v.nt.trim();
          save(); renderPane(); toast(savedMsg());
        });
        return;
      } else {
        var s = m.sizes[+b.getAttribute("data-s")];
        s[1] = Math.max(0, s[1] + (act === "inc" ? 1 : -1));
      }
      save(); renderPane(); return;
    }
    var f = findItem(b); if (!f) return;
    if (act === "toggle") { f.x.done = !f.x.done; save(); renderPane(); }
    else if (act === "cycle") {
      var st = f.opts.status, k = st.indexOf(f.x.status);
      f.x.status = st[(k + 1) % st.length]; save(); renderPane();
    } else if (act === "del") {
      var gone = f.x, listKey = b.closest("[data-list]").getAttribute("data-list");
      ask({ title: "Are you sure?", text: "Delete \u201c" + gone.text + "\u201d?", yes: "Yes, delete", no: "No", danger: true }).then(function (ok) {
        if (!ok) return; takeDeferred();
        var arr = LISTS[listKey] && LISTS[listKey].get();
        var i = arr ? arr.findIndex(function (y) { return y.id === gone.id; }) : -1;
        if (i >= 0) { arr.splice(i, 1); save(); renderPane(); toast("Deleted"); }
      });
    } else if (act === "edit") openEditor(f);
    else if (act === "cancel") renderPane();
  });

  document.addEventListener("submit", function (e) {
    var form = e.target; if (!$("v-dash").contains(form)) return;
    e.preventDefault();
    takeDeferred(); // a band-mate's change that arrived while typing: apply it first, then this edit on top
    if (form.hasAttribute("data-when")) { S.meeting.when = form.when.value.trim(); save(); toast(savedMsg()); return; }
    if (form.hasAttribute("data-editing")) {
      var f = findItem(form); if (!f) return;
      var t = form.t.value.trim(); if (!t) return;
      f.x.text = t; if (form.w) f.x.who = form.w.value.trim(); if (form.s) f.x.status = form.s.value; if (form.n) f.x.note = form.n.value.trim();
      save(); renderPane(); toast(savedMsg()); return;
    }
    var key = form.getAttribute("data-add"); var L = LISTS[key]; if (!L) return;
    var text = form.t.value.trim(); if (!text) { form.t.focus(); return; }
    var x = it(text, form.w ? form.w.value.trim() : "");
    if (L.opts.status) x.status = L.opts.status[0];
    L.get().push(x); save(); renderPane();
    var again = document.querySelector('[data-add="' + key + '"] input[name=t]'); if (again) again.focus();
  });

  window.addEventListener("hashchange", function () {
    var m = /^#(plan|app|ideas|meeting|merch|accounts)$/.exec(location.hash);
    if (m && m[1] !== current && !$("v-dash").hidden) { current = m[1]; render(); }
  });

  $("b-reset").addEventListener("click", function () {
    ask({ title: "Are you sure?", text: "Put this device back to the starting list? Your local edits will be lost.", yes: "Yes, reset", no: "No", danger: true }).then(function (ok) {
      if (!ok) return; S = seed(); save(); render(); toast("Reset");
    });
  });

  // ---------- auth ----------
  var sb = null, previewMode = false;
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var params = new URLSearchParams(location.search);

  function isBand(email) { return BAND_EMAILS.indexOf(String(email || "").toLowerCase().trim()) >= 0; }

  function route(user) {
    if (!user) { cloudStop(); show("v-signin"); return; }
    var email = user.email || "";
    if (!isBand(email)) { cloudStop(); $("denied-email").textContent = email || "this account"; show("v-denied"); return; }
    if (!$("v-dash").hidden && $("me-email").textContent === email && S) { if (sb && !previewMode) cloudStart(email.toLowerCase()); return; } // token refresh: don't redraw
    $("me-email").textContent = email;
    if (!S) S = load();
    render(); show("v-dash");
    if (sb && !previewMode) cloudStart(email.toLowerCase().trim());
    else setStatus(previewMode ? "preview" : "local");
  }

  function friendly(err) {
    var t = String((err && (err.message || err.msg || err.error_description || err)) || "");
    if (/provider is not enabled|unsupported provider|not enabled|validation_failed/i.test(t)) return NOT_ON_MSG;
    if (/access_denied|cancel/i.test(t)) return "Sign-in was cancelled. Try again whenever you're ready.";
    return "Sign-in didn't work this time. " + (t ? "(" + t.slice(0, 140) + ") " : "") + "Please try again in a bit.";
  }

  // Ask Supabase whether the Google provider is on before leaving the page,
  // so a disabled provider shows a friendly message instead of a raw error page.
  function providerReady(url) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(url, { redirect: "manual", credentials: "omit" }).then(function (r) {
      if (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400) || r.ok) return { ok: true };
      return r.text().then(function (t) { return { ok: false, text: t }; }, function () { return { ok: false, text: "" }; });
    }, function () { return null; }); // network/CORS: unknown, let the redirect decide
  }

  function signIn() {
    signinMsg("");
    if (!sb) { signinMsg(NOT_ON_MSG); return; }
    var btn = $("b-google"); btn.disabled = true;
    sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/band/", skipBrowserRedirect: true } })
      .then(function (res) {
        if (res.error) throw res.error;
        var url = res.data && res.data.url; if (!url) throw new Error("not enabled");
        return providerReady(url).then(function (chk) {
          if (chk && chk.ok === false) {
            btn.disabled = false;
            signinMsg(/not enabled|unsupported provider/i.test(chk.text) || !chk.text ? NOT_ON_MSG : friendly(chk.text));
            return;
          }
          location.assign(url);
        });
      })
      .catch(function (e) { btn.disabled = false; signinMsg(friendly(e)); });
  }

  function signOut() {
    if (previewMode) { location.href = location.pathname; return; }
    cloudStop();
    var done = function () { show("v-signin"); };
    if (sb) sb.auth.signOut().then(done, done); else done();
  }

  $("b-google").addEventListener("click", signIn);
  $("b-signout").addEventListener("click", signOut);
  $("b-signout-denied").addEventListener("click", signOut);

  // Errors that Supabase/Google send back in the URL after a failed sign-in.
  function urlError() {
    var h = new URLSearchParams(location.hash.replace(/^#/, ""));
    var d = params.get("error_description") || h.get("error_description") || params.get("error") || h.get("error");
    if (d) history.replaceState(null, "", location.pathname);
    return d ? friendly(d.replace(/\+/g, " ")) : "";
  }

  function loadScript(src, ms) {
    return new Promise(function (ok, fail) {
      var s = document.createElement("script"), t = setTimeout(function () { fail(new Error("timeout")); }, ms);
      s.src = src; s.async = true;
      s.onload = function () { clearTimeout(t); ok(); };
      s.onerror = function () { clearTimeout(t); fail(new Error("load failed")); };
      document.head.appendChild(s);
    });
  }

  function boot() {
    // Local testing only: ?preview=1 (dashboard), ?preview=denied, ?preview=signin. Ignored on the real site.
    var pv = isLocal ? params.get("preview") : null;
    if (pv) {
      previewMode = true;
      var flag = document.createElement("div"); flag.className = "preview-flag"; flag.textContent = "LOCAL PREVIEW"; document.body.appendChild(flag);
      if (pv === "signin") { show("v-signin"); signinMsg(NOT_ON_MSG); return; }
      route({ email: pv === "denied" ? "someone@example.com" : "dana@nytegaze.com" });
      return;
    }
    var errMsg = urlError();
    loadScript(SUPABASE_JS, 9000).then(function () {
      if (!window.supabase || !window.supabase.createClient) throw new Error("no supabase");
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "nytegaze-band-auth" }
      });
      sb.auth.onAuthStateChange(function (evt, session) {
        if (evt === "SIGNED_IN" || evt === "SIGNED_OUT" || evt === "USER_UPDATED") route(session && session.user);
      });
      return sb.auth.getSession().then(function (r) {
        route(r && r.data && r.data.session && r.data.session.user);
        if (errMsg) signinMsg(errMsg);
      });
    }).catch(function () {
      // supabase-js could not load (offline, blocked CDN): still show the sign-in screen.
      sb = null; show("v-signin"); signinMsg(errMsg || NOT_ON_MSG);
    });
  }

  boot();
})();

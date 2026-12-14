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

  // ---------- people: member colours, photos, "Who" picker ----------
  function pillClass(s) {
    return ({ "Doing": "ok", "Band": "ok", "Done": "ok", "Talk about it": "gold", "Check": "gold",
      "Personal: move": "warn", "New": "new", "Parked": "plain", "Forwards": "plain",
      "Live": "ok", "Testing": "gold", "Planned": "new", "Idea": "plain" })[s] || "plain";
  }
  var MEMBERS = [
    { n: "Dana", c: "#ffb46b" }, { n: "Augie", c: "#7fe0c8" },
    { n: "Naya", c: "#c9b8ff" }, { n: "Josh", c: "#ff9ec4" }
  ];
  function memberColor(n) { for (var i = 0; i < MEMBERS.length; i++) if (MEMBERS[i].n.toLowerCase() === String(n).toLowerCase()) return MEMBERS[i].c; return ""; }
  function whoList(v) { return String(v || "").split(/\s*,\s*/).filter(Boolean); }
  // Round photo for a band member (img/members/<name>-profile.jpg), a coloured initial if the photo is missing.
  function avatar(n) {
    n = String(n || ""); var c = memberColor(n), k = n.toLowerCase();
    if (c) return '<span class="av" style="--c:' + c + '" title="' + esc(n) + '"><b>' + esc(n.charAt(0).toUpperCase()) + '</b><img src="../img/members/' + esc(k) + '-profile.jpg" alt="" loading="lazy" onerror="this.remove()"></span>';
    if (k === "band" || k === "the band") return '<span class="av band" title="The whole band"><img src="../img/brand/ng-mark-white.png" alt=""></span>';
    return '<span class="av" title="' + esc(n) + '"><b>' + esc(n.charAt(0).toUpperCase()) + "</b></span>";
  }
  function avatars(v) { var l = whoList(v); return l.length ? '<span class="avs">' + l.map(function (n) { return avatar(n); }).join("") + "</span>" : ""; }
  function whoPills(v) {
    return whoList(v).map(function (n) {
      var c = memberColor(n) || (/^(the )?band$/i.test(n) ? "#ffe28a" : "#b3a8cf");
      return '<span class="wp" style="--c:' + c + '">' + avatar(n) + esc(n) + "</span>";
    }).join("");
  }
  function whoPicker(v) {
    var on = whoList(v).map(function (n) { return n.toLowerCase(); });
    var extra = whoList(v).filter(function (n) { return !memberColor(n); }); // keep old free-text names like "Band"
    return '<div class="whopick" role="group" aria-label="Who">' + MEMBERS.map(function (m) {
      var p = on.indexOf(m.n.toLowerCase()) >= 0;
      return '<button type="button" class="wchip" style="--c:' + m.c + '" data-who="' + m.n + '" aria-pressed="' + p + '">' + avatar(m.n) + m.n + "</button>";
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
  // The member chips under an "Add" box only show once you start adding something.
  document.addEventListener("focusin", function (e) {
    var f = e.target.closest && e.target.closest(".addrow"); if (f && e.target.name === "t") f.classList.add("open");
  });

  // ---------- list widget (the editable lists) ----------
  // opts: {who:bool, status:[...]|null, check:bool, addPh:string, cls:string, lead:fn(x)->html}
  function itemHTML(x, opts) {
    var h = '<li class="item' + (opts.check && x.done ? " done" : "") + '" data-id="' + esc(x.id) + '">';
    if (opts.lead) h += opts.lead(x);
    if (opts.check) h += '<button class="chk" data-act="toggle" aria-label="' + (x.done ? "Mark not done" : "Mark done") + '" aria-pressed="' + !!x.done + '"></button>';
    h += '<div class="body"><div class="txt">' + esc(x.text) + "</div>";
    if (x.note) h += '<div class="note">' + esc(x.note) + "</div>";
    var meta = "";
    if (opts.who && x.who) meta += whoPills(x.who);
    if (opts.status) meta += '<button class="pill ' + pillClass(x.status || opts.status[0]) + '" data-act="cycle" title="Tap to change">' + esc(x.status || opts.status[0]) + "</button>";
    h += '<div class="meta">' + meta + "</div>";
    h += '</div><div class="acts"><button class="ib" data-act="edit" aria-label="Edit">&#9998;</button><button class="ib" data-act="del" aria-label="Delete">&#10005;</button></div></li>';
    return h;
  }
  function addForm(key, opts) {
    return '<form class="addrow" data-add="' + key + '"><input name="t" placeholder="' + esc(opts.addPh || "Add an item") + '" aria-label="New item" autocomplete="off">' +
      '<button class="btn small" type="submit">Add</button>' + (opts.who ? whoPicker("") : "") + "</form>";
  }
  function listHTML(key, list, opts) {
    var h = '<ul class="items ' + (opts.cls || "") + '" data-list="' + key + '">';
    if (!list.length) h += '<li class="empty">Nothing here yet.</li>';
    list.forEach(function (x) { h += itemHTML(x, opts); });
    return h + "</ul>" + addForm(key, opts);
  }
  var LISTS = {}; // key -> {get:()=>array, opts}
  function reg(key, get, opts) { LISTS[key] = { get: get, opts: opts }; return listHTML(key, get(), opts); }

  // ---------- plan maths ----------
  var AREA_COL = { app: "#7ab8ff", merch: "#ffd36b", content: "#b9ec7c", biz: "#ff9fb0" };
  var EXTRA_COL = ["#9fe7ff", "#ffc59f", "#d7b8ff", "#a8f0c8"];
  function areaColor(a, i) { return a.color || AREA_COL[a.id] || EXTRA_COL[i % EXTRA_COL.length]; }
  function stats(list) { var d = 0; list.forEach(function (x) { if (x.done) d++; }); return { d: d, t: list.length, p: list.length ? Math.round(d * 100 / list.length) : 0 }; }
  function allStats() { var d = 0, t = 0; S.areas.forEach(function (a) { var s = stats(a.items); d += s.d; t += s.t; }); return { d: d, t: t, p: t ? Math.round(d * 100 / t) : 0 }; }
  function words(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, "").split(/\s+/).filter(Boolean); }
  function sameThing(a, b) {
    var A = words(a), B = words(b); if (!A.length || !B.length) return false;
    var sa = A.join(" "), sb2 = B.join(" ");
    if (sa === sb2 || sa.indexOf(sb2) === 0 || sb2.indexOf(sa) === 0) return true;
    var inter = 0; A.forEach(function (w) { if (B.indexOf(w) >= 0) inter++; });
    var uni = A.length + B.length - inter; return uni && inter / uni >= 0.6;
  }
  function matchNow(text) { for (var i = 0; i < S.now.length; i++) if (sameThing(S.now[i].text, text)) return S.now[i]; return null; }
  // Done / Now / Next lanes from every area item (+ "this week" items that aren't in an area).
  function roadmap() {
    var L = { done: [], now: [], next: [] }, used = {};
    S.areas.forEach(function (a, i) {
      var c = areaColor(a, i);
      a.items.forEach(function (x) {
        var n = matchNow(x.text); if (n) used[n.id] = 1;
        var lane = x.done ? "done" : (x.who || n) ? "now" : "next";
        L[lane].push({ x: x, area: a.name, aid: a.id, c: c, who: x.who || (n && n.who) || "" });
      });
    });
    S.now.forEach(function (n) { if (!used[n.id]) L[n.done ? "done" : "now"].push({ x: n, area: "This week", aid: "now", c: "#ffe28a", who: n.who }); });
    return L;
  }
  function openNow() { return S.now.filter(function (x) { return !x.done; }); }
  function shirts() {
    var tot = 0, out = [], has = false;
    S.merch.forEach(function (m) { if (m.sizes) { has = true; m.sizes.forEach(function (s) { tot += s[1]; if (!s[1]) out.push(s[0]); }); } });
    return { has: has, tot: tot, out: out };
  }
  function firstName() {
    var n = NAMES[String(cloud.me || $("me-email").textContent || "").toLowerCase()] || "";
    return /^the /.test(n) ? "NYTEGAZE" : n;
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : (many || one + "s")); }

  // ---------- icons & pictures ----------
  function icon(n) { return '<img src="../img/icons/' + n + '.webp" alt="" width="64" height="64">'; }
  var FEAT_ICON = { "splash + home": "home", "shows": "shows", "quest book": "u-book", "stardust": "f-sparkle", "moonshards + shop": "m-shard",
    "skull arcade": "f-controller", "media": "music", "store": "hanger", "fan counter": "signal", "save my progress": "lock",
    "god mode": "f-bolt", "band room": "band", "app stores": "phone" };
  var FEAT_SPARE = ["f-moon", "gem", "f-owl", "f-flame", "f-vinyl", "f-guitar", "f-mic", "f-keys"];
  function featIcon(x) {
    var k = String(x.text).toLowerCase(); if (FEAT_ICON[k]) return FEAT_ICON[k];
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
    return FEAT_SPARE[h % FEAT_SPARE.length];
  }
  function merchPic(m) {
    if (m.id === "shirt") return { src: "../img/merch/nytegaze-logo-tee.jpg", cls: "" };
    if (m.id === "card") return { src: "../img/cards/2026-12-12-pop-goes-punk.jpg", cls: "card" };
    return { src: "../img/merch/logo-crescent.png", cls: "contain" };
  }
  function featCounts() {
    var c = { Live: 0, Testing: 0, Planned: 0, Idea: 0 };
    (S.features || []).forEach(function (f) { c[f.status || "Idea"] = (c[f.status || "Idea"] || 0) + 1; });
    return c;
  }

  // ---------- views ----------
  var VIEWS = ["home", "plan-view", "playbook", "board", "meeting", "ideas", "merch", "app", "accounts"];
  var TITLES = { "home": "Home", "plan-view": "Master Plan", "playbook": "Playbook", "board": "To-Do Board", "meeting": "Next Band Meeting", "ideas": "Ideas",
    "merch": "Merch", "app": "The App", "accounts": "Accounts" };
  var ALIAS = { plan: "board", todo: "board", masterplan: "plan-view", "master-plan": "plan-view", fans: "app", shows: "playbook", "show-night": "playbook", "merch-table": "playbook" };
  function viewFromHash(h) { var k = String(h || "").replace(/^#/, ""); k = ALIAS[k] || k; return VIEWS.indexOf(k) >= 0 ? k : null; }
  var current = viewFromHash(location.hash) || "home";
  var pendingAnchor = "";

  function sh(num, title, sub, right) {
    return '<div class="sh"><div class="sh-row"><div><span class="sh-n">' + num + '</span><h2 class="gothic">' + esc(title) + "</h2></div>" + (right || "") + "</div>" +
      (sub ? '<p class="muted">' + sub + "</p>" : "") + "</div>";
  }
  function pageHead(ic, title, sub) {
    return '<header class="ph">' + icon(ic) + '<div><h1 class="gothic">' + esc(title) + "</h1>" + (sub ? '<p class="muted">' + sub + "</p>" : "") + "</div></header>";
  }

  function viewHome() {
    var name = firstName(), open = openNow(), all = allStats();
    var day = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    var h = '<section class="hello"><p class="kick">NYTEGAZE · Band Room</p><h1 class="gothic">Welcome back' + (name ? ", " + esc(name) : "") + "</h1>" +
      '<p class="muted">' + esc(day) + ". " + (open.length ? "The band has " + plural(open.length, "thing") + " on the go this week." : "Nothing urgent this week. Nice.") + "</p></section>";
    // Master Plan: the big door
    h += '<a class="door door-plan" href="#plan-view"><img class="art" src="../img/brand/plan-banner.png" alt="">' +
      '<div class="door-in"><p class="kick">The band’s roadmap</p><h2 class="gothic">Master Plan</h2>' +
      '<p class="door-fact">' + all.p + "% of the plan done · " + plural(open.length, "thing") + " this week</p><div class=\"minibars\">";
    S.areas.forEach(function (a, i) {
      var s = stats(a.items);
      h += '<div class="mb" style="--c:' + areaColor(a, i) + '"><b>' + esc(a.name) + "</b> · " + s.d + "/" + s.t + '<span class="tr"><i style="width:' + s.p + '%"></i></span></div>';
    });
    h += '</div><span class="cta-line">Open the plan →</span></div></a>';

    var owners = []; open.forEach(function (x) { whoList(x.who).forEach(function (n) { if (memberColor(n) && owners.indexOf(n) < 0) owners.push(n); }); });
    var mopen = S.meeting.items.filter(function (x) { return !x.done; }).length;
    var sh2 = shirts(), fc = featCounts();
    var ideasGoing = S.ideas.filter(function (x) { return x.status === "Doing" || x.status === "Talk about it"; }).length;
    var toMove = S.accounts.filter(function (x) { return x.status === "Personal: move" || x.status === "Check"; }).length;
    function door(view, art, title, fact, sub, hue) {
      return '<a class="door" href="#' + view + '" style="--h:' + hue + '">' + art + '<span class="door-arrow" aria-hidden="true">→</span>' +
        "<h3>" + esc(title) + '</h3><p class="door-fact">' + fact + "</p>" + (sub ? '<p class="door-sub">' + sub + "</p>" : "") + "</a>";
    }
    h += '<a class="door door-pb" href="#playbook" style="--h:#ff9ec4"><span class="door-stk">' + icon("crest") + icon("shows") + icon("gift") + '</span><span class="door-arrow" aria-hidden="true">→</span>' +
      '<div><h3>Playbook</h3><p class="door-fact">Stamps, rewards &amp; show night</p><p class="door-sub">How to run the app at shows, step by step</p></div></a>';
    h += '<div class="doors">';
    h += door("board", icon("scroll"), "To-Do Board", open.length ? plural(open.length, "thing") + " this week" : "All caught up", owners.length ? avatars(owners.join(",")) + " on it" : "Tick things off together", "#ffb46b");
    h += door("meeting", icon("u-calendar"), "Band Meeting", S.meeting.when ? "Next: " + esc(S.meeting.when) : "No meeting set", plural(mopen, "topic") + " to talk about", "#7fe0c8");
    h += door("merch", '<img class="door-photo" src="../img/merch/nytegaze-logo-tee.jpg" alt="">', "Merch",
      sh2.has ? plural(sh2.tot, "shirt") + " in stock" : plural(S.merch.length, "item"), sh2.out.length ? esc(sh2.out.join(", ")) + " sold out" : "All sizes in stock", "#ff9ec4");
    h += door("app", icon("phone"), "The App", plural(fc.Live, "feature") + " live", '<span id="door-fans">' + fansFact() + "</span>", "#7ab8ff");
    h += door("ideas", icon("quill"), "Ideas", plural(S.ideas.length, "idea"), ideasGoing + " in motion", "#c9b8ff");
    h += door("accounts", icon("lock"), "Accounts", plural(S.accounts.length, "account"), toMove ? toMove + " to move or check" : "All with the band", "#ffd36b");
    h += "</div>";
    return h;
  }

  function weekCard(x) {
    var l = whoList(x.who), c = memberColor(l[0] || "") || (l.length ? "#ffe28a" : "#c9b8ff");
    return '<article class="wk' + (x.done ? " done" : "") + '" style="--c:' + c + '"><div class="wk-who">' +
      (l.length ? avatars(x.who) + "<span>" + esc(l.join(", ")) + "</span>" : '<span class="av open">?</span><span>Up for grabs</span>') + "</div>" +
      "<h3>" + esc(x.text) + "</h3>" + (x.note ? "<p>" + esc(x.note) + "</p>" : "") + (x.done ? '<span class="wk-done">Done ✓</span>' : "") + "</article>";
  }
  function ring(a, i) {
    var s = stats(a.items), C = 2 * Math.PI * 52, len = (s.p / 100 * C).toFixed(1);
    return '<a class="ring" href="#board" data-anchor="sec-' + esc(a.id) + '" aria-label="Open ' + esc(a.name) + ' on the To-Do Board" style="--c:' + areaColor(a, i) + '"><div class="ring-g"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="52"/>' +
      '<circle class="arc' + (s.p ? "" : " zero") + '" cx="60" cy="60" r="52" stroke-dasharray="' + len + ' 400"/></svg>' + icon(a.icon) + "</div>" +
      '<div class="ring-t"><b>' + s.p + "%</b><span>" + esc(a.name) + "</span><small>" + s.d + " of " + s.t + " done</small></div></a>";
  }
  function rmItem(r, lane) {
    var anchor = r.aid === "now" ? "sec-now" : "sec-" + r.aid;
    if (lane === "done") return '<li><a class="rm" href="#board" data-anchor="' + esc(anchor) + '" style="--c:' + r.c + '"><span class="t">' + esc(r.x.text) + '</span><span class="dot" title="' + esc(r.area) + '"></span></a></li>';
    return '<li><a class="rm" href="#board" data-anchor="' + esc(anchor) + '" style="--c:' + r.c + '"><div class="t">' + esc(r.x.text) + '</div><div class="rm-f"><span class="tag">' + esc(r.area) + "</span>" + avatars(r.who) + "</div></a></li>";
  }
  function viewPlan() {
    var all = allStats(), L = roadmap(), fc = featCounts();
    var h = '<article class="mp"><header class="mp-hero"><img class="art" src="../img/brand/plan-banner.png" alt="NYTEGAZE">' +
      '<div class="mp-title"><p class="kick">NYTEGAZE · The band’s roadmap</p><h1 class="gothic">Master Plan</h1>' +
      '<p class="mission">Grow NYTEGAZE from the merch table up: the app, the shows, the merch.</p>' +
      '<div class="mp-ctas"><a class="btn" href="#board">Edit the plan</a><a class="link" href="#plan-view" data-anchor="mp-road">See the roadmap ↓</a></div></div></header>';

    h += sh("01", "Where we’re at");
    h += '<div class="overall"><b>' + all.p + '%</b><span class="muted">of the whole plan is done: ' + all.d + " of " + all.t + " things.</span></div>";
    h += '<div class="bigbar" aria-hidden="true">';
    S.areas.forEach(function (a, i) { var s = stats(a.items); if (s.d && all.t) h += '<i style="--c:' + areaColor(a, i) + ";width:" + (s.d * 100 / all.t) + '%"></i>'; });
    h += '</div><div class="rings">' + S.areas.map(ring).join("") + "</div>";

    var wk = S.now.slice().sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });
    h += sh("02", "This week", "Who’s on what right now.");
    h += wk.length ? '<div class="week">' + wk.map(weekCard).join("") + "</div>" : '<p class="muted">Nothing set for this week yet.</p>';

    h += '<div id="mp-road">' + sh("03", "The road", "Everything in the plan, from done to what’s next. Tap anything to work on it.") + "</div>";
    h += '<div class="road">';
    [["done", "✓", "Done"], ["now", "●", "Now"], ["next", "→", "Next"]].forEach(function (z) {
      var arr = L[z[0]];
      h += '<section class="lane ' + z[0] + '"><div class="lane-h"><span class="mk">' + z[1] + "</span><div><h3>" + z[2] + "</h3><small>" + plural(arr.length, "thing") + "</small></div></div>" +
        '<ul class="rm-list">' + (arr.length ? arr.map(function (r) { return rmItem(r, z[0]); }).join("") : '<li class="muted">Nothing here yet.</li>') + "</ul></section>";
    });
    h += "</div>";

    h += sh("04", "The app", "nytegaze.com, the fan app: what fans can do today.", '<a class="link" href="#app">Open The App →</a>');
    h += '<div class="stats"><div class="stat" style="--c:var(--ok)"><b>' + fc.Live + '</b><span>live</span></div><div class="stat"><b>' + fc.Testing + '</b><span>testing</span></div>' +
      '<div class="stat" style="--c:var(--lilac)"><b>' + ((fc.Planned || 0) + (fc.Idea || 0)) + "</b><span>ideas &amp; planned</span></div></div>";
    h += '<div class="fg">' + (S.features || []).map(function (f) {
      var st = f.status || "Idea";
      return '<div class="fi ' + st.toLowerCase() + '">' + icon(featIcon(f)) + "<b>" + esc(f.text) + '</b><span class="bdg ' + st.toLowerCase() + '">' + esc(st) + "</span></div>";
    }).join("") + "</div>";

    var topics = S.meeting.items.filter(function (x) { return !x.done; });
    h += sh("05", "Big decisions", S.meeting.when ? "On the table for the next band meeting: " + esc(S.meeting.when) + "." : "On the table for the next band meeting.", '<a class="link" href="#meeting">Meeting →</a>');
    h += topics.length ? '<div class="notes">' + topics.map(function (x) { return '<div class="nc">' + esc(x.text) + (x.note ? "<small>" + esc(x.note) + "</small>" : "") + "</div>"; }).join("") + "</div>" : '<p class="muted">No open topics. Add one on the meeting page.</p>';
    var ideas = S.ideas.filter(function (x) { return x.status !== "Done"; });
    h += '<div style="height:34px"></div><div class="sh-row"><p class="board-h">Ideas on the wall</p><a class="link" href="#ideas">All ideas →</a></div>';
    h += '<div class="notes">' + ideas.map(function (x) { return '<div class="nc">' + esc(x.text) + (x.note ? "<small>" + esc(x.note) + "</small>" : "") + '<span class="stamp">' + esc(x.status || "New") + "</span></div>"; }).join("") + "</div>";

    h += '<section class="endcta"><h2 class="gothic">Something changed?</h2><p class="muted">Tick things off, add to-dos and pick who’s on what on the To-Do Board. This page updates by itself.</p><a class="btn" href="#board">Edit the plan</a></section></article>';
    return h;
  }

  // ---------- Playbook: how to run the app at shows (static, read-first) ----------
  // Never put the staff PIN, God-mode keyword or card keywords in here: this repo is public.
  function badge(n) { return '<img src="../img/badges/' + n + '.webp" alt="" width="64" height="64" loading="lazy">'; }
  function steps(list) {
    return '<ol class="pb-steps">' + list.map(function (s) { return "<li><span>" + s + "</span></li>"; }).join("") + "</ol>";
  }
  function pbTip(kind, title, text) {
    return '<div class="pb-tip ' + kind + '"><b>' + title + "</b><span>" + text + "</span></div>";
  }
  var PB = [
    { id: "pb-before", n: "01", ic: "shows", c: "#ffb46b", title: "Before the show", sub: "Pack these, and the night runs itself.",
      body: function () {
        return steps([
          "<b>Bring the night’s collector cards.</b> One design per show. Fans get one free with every shirt, or at the merch table.",
          "<b>Print or stand up the QR sign.</b> It points to <b>nytegaze.com</b>. Put it where fans line up.",
          "<b>Check a phone at the merch table</b> can open the merch table screen (see 02). Do it before doors, not during the rush."
        ]) + pbTip("gold", "Set up the card first", "Each show’s card has to be added to the app ahead of time. Ask Dana or Claude, and send them: the new card art, the show date, and a keyword for fans who lose their card.");
      } },
    { id: "pb-open", n: "02", ic: "phone", c: "#7ab8ff", title: "Open the merch table screen", sub: "The staff screen for stamps and rewards. Fans never see it.",
      body: function () {
        return steps([
          "Open the fan app on <b>nytegaze.com</b>.",
          "<b>Press and hold the NYTEGAZE logo</b> at the top for 3 seconds. The phone buzzes.",
          "Pick <b>Merch table screen</b>.",
          "Enter <b>the staff PIN</b> (Dana has it). That phone remembers it, so you only type it once."
        ]) + pbTip("lilac", "Tester phones", "On a tester (God mode) phone there’s also a <b>Merch table</b> button at the bottom of Shop.");
      } },
    { id: "pb-stamp", n: "03", ic: "crest", c: "#ff9ec4", title: "Stamp a quest", sub: "“Get stamped”: things fans do at a show.",
      body: function () {
        var q = [["snap", "Snap with the Band"], ["friend", "Bring a Friend"], ["merch", "Dressed for the Gaze"], ["crew", "Meet the Crew"], ["shout", "Shout It Out"]];
        return '<div class="pb-quests">' + q.map(function (x) { return '<span class="pb-q">' + badge(x[0]) + "<b>" + x[1] + "</b></span>"; }).join("") + "</div>" +
          steps([
            "The fan taps <b>Get stamped</b> (top panel of their book) and shows you a <b>5-letter code</b>.",
            "On the merch table screen, type it under <b>Stamp a quest</b> and tap <b>Look up fan</b>.",
            "You see their cards and stamps. <b>Tap the quest they did</b>, then <b>Stamp it</b>.",
            "Done. They get <b>+50 Stardust</b> right away and a wax seal in their book."
          ]) +
          pbTip("gold", "Fair play", "Each quest can be stamped once per fan. Only stamp it if they really did it.");
      } },
    { id: "pb-reward", n: "04", ic: "gift", c: "#7fe0c8", title: "Hand out a reward", sub: "Fans spend Stardust in the Merch Vault and show you a reward code.",
      body: function () {
        return '<div class="pb-tiers"><div><b>300</b><span>Die-cut sticker</span></div><div><b>500</b><span>$5 off merch</span></div><div><b>1,000</b><span>Free shirt</span></div></div>' +
          '<p class="pb-cap">Stardust prices in the Merch Vault</p>' +
          steps([
            "The fan opens <b>Rewards</b>. Their one-time reward code is shown big at the top.",
            "On the merch table screen, type it in <b>Voucher code</b> and tap <b>Check voucher</b>.",
            "If it says <b>Valid</b>: hand over the item and tap <b>Mark as used</b>.",
            "<b>Ring it up in Square</b> as a reward / comp, so the stock count stays right."
          ]) +
          pbTip("bad", "Warning on screen?", "If the code shows as used or unknown, don’t hand anything over.");
      } },
    { id: "pb-lost", n: "05", ic: "scan", c: "#c9b8ff", title: "Lost card or camera won’t work", sub: "Nobody misses out on the night’s card.",
      body: function () {
        return steps([
          "In the scanner, tap <b>Type a code instead</b>.",
          "Type the card’s <b>keyword</b>. It unlocks the card just like a scan.",
          "Dana shares the night’s keyword at the show. Say it out loud, don’t post it."
        ]);
      } },
    { id: "pb-phone", n: "06", ic: "lock", c: "#ffd36b", title: "Fan has a new phone", sub: "Their book can come with them.",
      body: function () {
        return steps([
          "<b>Quest key:</b> on the old phone it’s under <b>Help ? → Settings</b>. They enter it on the new phone and their book comes back.",
          "<b>Or Google:</b> if they turned on <b>Save my progress</b>, they sign in with Google on the new phone."
        ]) + pbTip("lilac", "Never forced", "Signing in is always optional for fans. Don’t make anyone log in.");
      } },
    { id: "pb-test", n: "07", ic: "f-bolt", c: "#ffe28a", title: "Testing without counting as a fan", sub: "For band phones and anyone trying things out.",
      body: function () {
        return steps([
          "<b>Tap the NYTEGAZE logo 5 times</b> in the fan app.",
          "Enter the God mode keyword (ask Dana).",
          "That phone is now a tester. It never counts in “online now” or in the fan totals."
        ]);
      } },
    { id: "pb-fix", n: "08", ic: "signal", c: "#ff8a9a", title: "Quick fixes", sub: "What to say when something looks off.",
      body: function () {
        var f = [
          ["“No signal”", "The venue Wi-Fi or data dropped. Codes show up again once the phone is back online. Try near the door or switch Wi-Fi off."],
          ["Wrong PIN", "Check with Dana for the staff PIN and type it again. It’s remembered once it works."],
          ["“Already stamped”", "That fan already has this quest. Each quest is stamped once per fan, so nothing to do."],
          ["Reward code already used", "It was handed out before. Don’t give the item again. Ask the fan to check their Rewards."]
        ];
        return '<dl class="pb-fix">' + f.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + x[1] + "</dd></div>"; }).join("") + "</dl>";
      } }
  ];
  function viewPlaybook() {
    var h = '<article class="mp pb"><header class="pb-hero"><div class="pb-stk" aria-hidden="true">' + icon("crest") + icon("shows") + icon("gift") + "</div>" +
      '<p class="kick">NYTEGAZE · Show night</p><h1 class="gothic">Playbook</h1>' +
      '<p class="mission">How to run the app at shows. Read it once before the gig, keep it open at the merch table.</p>' +
      '<nav class="pb-jump" aria-label="Playbook sections">' + PB.map(function (s) {
        return '<a href="#playbook" data-anchor="' + s.id + '" style="--c:' + s.c + '"><span>' + s.n + "</span>" + esc(s.title) + "</a>";
      }).join("") + "</nav></header>";
    PB.forEach(function (s) {
      h += '<section class="pb-sec" id="' + s.id + '" style="--c:' + s.c + '"><div class="pb-card"><div class="pb-head">' + icon(s.ic) +
        '<div><span class="sh-n">' + s.n + '</span><h2 class="gothic">' + esc(s.title) + "</h2><p class=\"muted\">" + s.sub + "</p></div></div>" + s.body() + "</div></section>";
    });
    h += '<section class="endcta"><h2 class="gothic">Something not covered?</h2><p class="muted">Ask Dana, or drop it on the Ideas wall so it ends up in here.</p><a class="btn" href="#ideas">Open Ideas</a></section></article>';
    return h;
  }

  function boardSec(key, id, title, ic, color, get, ph, wide) {
    var s = stats(get());
    return '<section class="lsec' + (wide ? " wide" : "") + '" id="' + id + '" style="--c:' + color + '"><header class="lh">' + icon(ic) +
      "<div><h2>" + esc(title) + '</h2><span class="lh-c">' + s.d + " of " + s.t + ' done</span></div><span class="lh-bar"><i style="width:' + s.p + '%"></i></span></header>' +
      reg(key, get, { who: true, check: true, addPh: ph }) + "</section>";
  }
  function viewBoard() {
    var h = pageHead("scroll", "To-Do Board", "Where the plan gets worked on. Tick things off, tap your name when you take something on. <a class=\"link\" href=\"#plan-view\">See the Master Plan →</a>");
    h += '<div class="board">' + boardSec("now", "sec-now", "This week", "shows", "#ffe28a", function () { return S.now; }, "+ Add a to-do for this week", true);
    S.areas.forEach(function (a, i) {
      h += boardSec("area:" + i, "sec-" + a.id, a.name, a.icon, areaColor(a, i), function () { return S.areas[i].items; }, "+ Add to " + a.name);
    });
    return h + "</div>";
  }
  function viewMeeting() {
    var h = pageHead("u-calendar", "Band Meeting", "Big decisions go here so we talk them through together.");
    h += '<section class="meet-hero">' + icon("f-hourglass") + '<div style="flex:1;min-width:0"><p class="kick">Next band meeting</p><p class="when gothic' + (S.meeting.when ? "" : " unset") + '">' + esc(S.meeting.when || "Not set yet") + "</p></div></section>";
    h += '<form class="edit whenform" data-when><div class="row"><input name="when" placeholder="When &amp; where? e.g. Sun 7pm" value="' + esc(S.meeting.when) + '" aria-label="Meeting time and place"><button class="btn small" type="submit">Save</button></div></form>';
    h += '<div class="lsec" style="--c:#7fe0c8"><header class="lh">' + icon("quill") + '<div><h2>Topics</h2><span class="lh-c">Tick them off once they’re decided</span></div></header>' +
      reg("meeting", function () { return S.meeting.items; }, { who: true, check: true, addPh: "+ Add a topic" }) + "</div>";
    return h;
  }
  function viewIdeas() {
    return pageHead("quill", "Ideas", "The wall. Drop anything. Tap the stamp on a note to move it along.") + '<div style="height:20px"></div>' +
      reg("ideas", function () { return S.ideas; }, { status: IDEA_STATUS, addPh: "+ Drop an idea", cls: "notes" });
  }
  function viewMerch() {
    var h = pageHead("hanger", "Merch", "What’s on the table, what’s in stock. Tap + and − as things sell.");
    S.merch.forEach(function (m, i) {
      var pic = merchPic(m);
      h += '<article class="prod" data-merch="' + i + '"><div class="prod-ph ' + pic.cls + '"><img src="' + pic.src + '" alt="" loading="lazy" onerror="this.src=\'../img/merch/logo-crescent.png\';this.parentNode.className=\'prod-ph contain\'"></div><div>' +
        "<h2>" + esc(m.name) + '</h2><p class="price">' + esc(m.price) + "</p>" + (m.note ? '<p class="pnote">' + esc(m.note) + "</p>" : "");
      if (m.sizes) {
        var tot = 0, out = [];
        h += '<div class="sizes">';
        m.sizes.forEach(function (s, j) {
          tot += s[1]; if (!s[1]) out.push(s[0]);
          h += '<div class="sz' + (s[1] ? "" : " zero") + '"><div class="sz-l">' + esc(s[0]) + '</div><div class="sz-n">' + s[1] +
            '</div><div class="step"><button data-act="dec" data-s="' + j + '" aria-label="One less ' + esc(s[0]) + '">&minus;</button><button data-act="inc" data-s="' + j + '" aria-label="One more ' + esc(s[0]) + '">+</button></div></div>';
        });
        h += '</div><p class="stock"><b>' + tot + " in stock</b>" + (out.length ? ' · <span class="out">sold out: ' + esc(out.join(", ")) + "</span>" : "") + "</p>";
      }
      h += '<div class="prod-acts"><button class="btn ghost small" data-act="medit">Edit name / price</button>' +
        (m.link ? '<a class="btn ghost small" href="' + esc(m.link) + '" target="_blank" rel="noopener">Checkout link ↗</a>' : "") + "</div></div></article>";
    });
    var mi = -1; S.areas.forEach(function (a, i) { if (a.id === "merch") mi = i; });
    if (mi >= 0) h += boardSec("area:" + mi, "sec-merch", "Merch to-dos", "gift", areaColor(S.areas[mi], mi), function () { return S.areas[mi].items; }, "+ Add a merch to-do");
    return h;
  }
  function viewApp() {
    if (!S.features) S.features = [];
    var fc = featCounts();
    var h = pageHead("phone", "The App", "nytegaze.com: what’s live and what’s next. Tap a status to change it.");
    h += '<div class="stats" style="margin-top:20px"><div class="stat" style="--c:var(--ok)"><b>' + fc.Live + '</b><span>live</span></div><div class="stat"><b>' + fc.Testing +
      '</b><span>testing</span></div><div class="stat" style="--c:var(--lilac)"><b>' + ((fc.Planned || 0) + (fc.Idea || 0)) + "</b><span>ideas &amp; planned</span></div></div>";
    h += reg("features", function () { return S.features; }, { status: FEAT_STATUS, addPh: "+ Add a feature", cls: "feats",
      lead: function (x) { return '<img class="fic" src="../img/icons/' + featIcon(x) + '.webp" alt="">'; } });
    h += '<section id="fans">' + sh("FANS", "Fans & currency", "Every fan gets a random fan number. Names show only if a fan gave one (Google sign-in or a giveaway). Testing phones may show up too.",
      '<button class="btn ghost small" type="button" data-fan="refresh">Refresh</button>') +
      '<div class="fan-tools"><input type="search" id="fan-q" placeholder="Search fan # or name" aria-label="Search fans" autocomplete="off" value="' + esc(fans.q) + '">' +
      '<div class="seg" role="group" aria-label="Sort fans">' + [["stardust", "Most Stardust"], ["cards", "Most cards"], ["newest", "Newest"]].map(function (s) {
        return '<button type="button" data-fsort="' + s[0] + '" aria-pressed="' + (fans.sort === s[0]) + '">' + s[1] + "</button>";
      }).join("") + '</div></div><div id="fans-body">' + fansBody() + "</div></section>";
    h += '<section id="mailing-list">' + sh("MAIL", "Mailing list", "Fans who joined from the app. Write an announcement here and it opens in the band Gmail with everyone hidden in BCC.",
      '<button class="btn ghost small" type="button" data-mail-refresh>Refresh</button>') + '<div id="mail-body">' + mailBody() + "</div></section>";
    h += '<section id="cover-poll">' + sh("POLL", "Cover poll", "“What should we cover next?” on the fan app. Fans add songs themselves (a junk filter checks them first). Remove anything that slips through.",
      '<button class="btn ghost small" type="button" data-cpoll-refresh>Refresh</button>') + '<div id="poll-body">' + pollBody() + "</div></section>";
    return h;
  }
  var ACCT_GROUP = { "Band": ["Owned by the band", "#8fe3a8"], "Personal: move": ["On a personal account: move to the band", "#ffb36b"],
    "Check": ["Needs a look", "#ffe28a"], "Forwards": ["Email forwarding", "#c9b8ff"] };
  function viewAccounts() {
    var opts = { status: ACCT_STATUS, addPh: "+ Add an account" };
    LISTS.accounts = { get: function () { return S.accounts; }, opts: opts };
    var h = pageHead("lock", "Accounts", "Where everything lives and who owns it. Tap a tag to change it.");
    var order = ACCT_STATUS.slice(); S.accounts.forEach(function (x) { if (order.indexOf(x.status) < 0) order.push(x.status); });
    order.forEach(function (st) {
      var g = S.accounts.filter(function (x) { return (x.status || ACCT_STATUS[0]) === st; }); if (!g.length) return;
      var lab = ACCT_GROUP[st] || [st || "Other", "#b3a8cf"];
      h += '<section class="agroup" style="--c:' + lab[1] + '"><h3>' + esc(lab[0]) + " <small>" + g.length + '</small></h3><ul class="items" data-list="accounts">' +
        g.map(function (x) { return itemHTML(x, opts); }).join("") + "</ul></section>";
    });
    if (!S.accounts.length) h += '<ul class="items" data-list="accounts"><li class="empty">Nothing here yet.</li></ul>';
    h += '<div style="margin-top:20px">' + addForm("accounts", opts) + "</div>";
    h += '<p class="safe">' + icon("lock") + "<span>No passwords, PINs or home addresses here, ever. This page is for who-owns-what only.</span></p>";
    return h;
  }

  // ---------- fans & currency (band_fans() in Supabase, band only) ----------
  var fans = { rows: null, state: "idle", at: 0, busy: false, sort: "stardust", q: "" };
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function fanFlag(r) { return num(r.word_unlocks) >= 3 || num(r.stardust_spent) > num(r.stardust_earned) || num(r.rewards) > num(r.cards); }
  function fansFact() {
    if (fans.state !== "ok" || !fans.rows) return "";
    var k = fans.rows.filter(fanFlag).length;
    return plural(fans.rows.length, "fan") + (k ? " · " + k + " to check" : "");
  }
  function fakeFans() {
    var d = function (n) { return new Date(Date.now() - n * 3600e3).toISOString(); };
    return [
      { fan_no: "#3F9A2C", name: "Preview Fan", email: "fan1@example.com", signed_in: true, cards: 3, word_unlocks: 0, stamps: 2, stardust_earned: 300, stardust_spent: 100, stardust_left: 200, rewards: 1, redeemed: 1, moonshards: 140, first_seen: d(400), last_active: d(50) },
      { fan_no: "#A1B2C3", name: null, email: null, signed_in: false, cards: 2, word_unlocks: 0, stamps: 1, stardust_earned: 200, stardust_spent: 0, stardust_left: 200, rewards: 0, redeemed: 0, moonshards: null, first_seen: d(90), last_active: d(5) },
      { fan_no: "#77E0D1", name: "Giveaway Entrant", email: "fan3@example.com", signed_in: false, cards: 1, word_unlocks: 0, stamps: 0, stardust_earned: 100, stardust_spent: 0, stardust_left: 100, rewards: 0, redeemed: 0, moonshards: null, first_seen: d(30), last_active: d(30) },
      { fan_no: "#C0FFEE", name: null, email: null, signed_in: false, cards: 4, word_unlocks: 4, stamps: 0, stardust_earned: 400, stardust_spent: 0, stardust_left: 400, rewards: 0, redeemed: 0, moonshards: null, first_seen: d(20), last_active: d(1) },
      { fan_no: "#5EED42", name: null, email: "fan5@example.com", signed_in: true, cards: 1, word_unlocks: 0, stamps: 1, stardust_earned: 100, stardust_spent: 200, stardust_left: -100, rewards: 2, redeemed: 0, moonshards: 35, first_seen: d(200), last_active: d(120) },
      { fan_no: "#0DD5EE", name: null, email: null, signed_in: false, cards: 0, word_unlocks: 0, stamps: 1, stardust_earned: 0, stardust_spent: 0, stardust_left: 0, rewards: 0, redeemed: 0, moonshards: null, first_seen: d(3), last_active: d(3) }
    ];
  }
  function fanMissing(e) {
    var code = String((e && e.code) || ""), msg = String((e && (e.message || e.hint)) || "");
    return code === "PGRST202" || code === "42883" || code === "42501" || (e && (e.status === 404 || e.status === 401 || e.status === 403)) ||
      /could not find the function|does not exist|band members only|permission denied/i.test(msg);
  }
  function loadFans(force) {
    if (previewMode || !sb) {
      if (previewMode && !fans.rows) { fans.rows = fakeFans(); fans.state = "ok"; fans.at = Date.now(); }
      if (!previewMode) fans.state = "off";
      refreshFans(); return;
    }
    if (fans.busy || (!force && fans.at && Date.now() - fans.at < 30000)) return;
    fans.busy = true; if (!fans.rows) { fans.state = "loading"; refreshFans(); }
    sb.rpc("band_fans").then(function (r) {
      fans.busy = false; fans.at = Date.now();
      if (r.error) fans.state = fanMissing(r.error) ? "off" : (fans.rows ? "ok" : "err");
      else { fans.rows = Array.isArray(r.data) ? r.data : []; fans.state = "ok"; }
      refreshFans();
    }, function () { fans.busy = false; fans.at = Date.now(); fans.state = fans.rows ? "ok" : "err"; refreshFans(); });
  }
  function refreshFans() {
    var b = $("fans-body"); if (b) b.innerHTML = fansBody();
    var d = $("door-fans"); if (d) d.textContent = fansFact();
  }
  function fanWhen(iso) { var t = tms(iso); return t ? ago(t) : "—"; }
  function fanWho(r) {
    var nm = r.name || r.email || "";
    return '<span class="fno">' + esc(r.fan_no || "#??????") + "</span>" + (r.signed_in ? '<span class="gbadge">G Google</span>' : "") +
      '<div class="fname">' + (nm ? "<b>" + esc(nm) + "</b>" + (r.name && r.email ? " · " + esc(r.email) : "") : "Anonymous fan") + "</div>";
  }
  function fansBody() {
    if (fans.state === "off") return '<p class="fan-msg">Fan table switches on soon.</p>';
    if (fans.state === "err") return '<p class="fan-msg">Couldn’t load the fans just now. Tap Refresh to try again.</p>';
    if (!fans.rows) return '<p class="fan-msg">Loading fans…</p>';
    var q = fans.q.trim().toLowerCase().replace(/^#/, "");
    var rows = fans.rows.filter(function (r) {
      return !q || [r.fan_no, r.name, r.email].some(function (v) { return String(v || "").toLowerCase().replace(/^#/, "").indexOf(q) >= 0; });
    });
    var key = { stardust: function (r) { return num(r.stardust_earned); }, cards: function (r) { return num(r.cards); }, newest: function (r) { return tms(r.first_seen); } }[fans.sort];
    rows.sort(function (a, b) { return key(b) - key(a); });
    var flagged = fans.rows.filter(fanFlag).length, signed = fans.rows.filter(function (r) { return r.signed_in; }).length, sd = 0;
    fans.rows.forEach(function (r) { sd += num(r.stardust_earned); });
    var h = '<div class="stats"><div class="stat"><b>' + fans.rows.length + '</b><span>fans</span></div><div class="stat" style="--c:#a9cdff"><b>' + signed +
      '</b><span>signed in</span></div><div class="stat"><b>' + sd.toLocaleString("en-US") + '</b><span>Stardust earned</span></div>' +
      (flagged ? '<div class="stat" style="--c:var(--warn)"><b>' + flagged + "</b><span>to check</span></div>" : "") + "</div>";
    if (!rows.length) return h + '<p class="fan-msg">' + (fans.rows.length ? "No fans match that search." : "No fans yet.") + "</p>";
    function moon(r) { return r.moonshards == null ? '<span class="muted">on phone</span>' : num(r.moonshards).toLocaleString("en-US"); }
    function chk(r) { return fanFlag(r) ? '<span class="chkpill" title="Word unlocks 3+, more Stardust spent than earned, or more rewards than cards">⚠ Check</span>' : ""; }
    h += '<div class="fan-wide"><table class="ftab"><thead><tr><th>Fan</th><th class="num">Cards</th><th class="num">Stardust left / earned</th><th class="num">Rewards</th><th class="num">Moonshards</th><th>Last active</th><th></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += "<tr><td>" + fanWho(r) + '</td><td class="num">' + num(r.cards) + '</td><td class="num sd"><b>' + num(r.stardust_left).toLocaleString("en-US") + "</b> <small>/ " + num(r.stardust_earned).toLocaleString("en-US") +
        '</small></td><td class="num">' + num(r.redeemed) + "/" + num(r.rewards) + ' <small class="muted">used</small></td><td class="num">' + moon(r) + "</td><td>" + fanWhen(r.last_active) + "</td><td>" + chk(r) + "</td></tr>";
    });
    h += '</tbody></table></div><div class="fcards">';
    rows.forEach(function (r) {
      h += '<div class="fc' + (fanFlag(r) ? " flag" : "") + '"><div class="fc-h"><div>' + fanWho(r) + "</div>" + chk(r) + '</div><div class="fc-g">' +
        "<div><b>" + num(r.cards) + '</b>cards</div><div><b class="sdv">' + num(r.stardust_left).toLocaleString("en-US") + "</b>Stardust left of " + num(r.stardust_earned).toLocaleString("en-US") +
        "</div><div><b>" + num(r.redeemed) + "/" + num(r.rewards) + "</b>rewards used</div><div><b>" + moon(r) + "</b>Moonshards</div></div>" +
        '<p class="note" style="margin-top:10px">Last active ' + fanWhen(r.last_active) + "</p></div>";
    });
    return h + "</div>";
  }
  document.addEventListener("click", function (e) {
    var s = e.target.closest("[data-fsort]");
    if (s) { fans.sort = s.getAttribute("data-fsort"); document.querySelectorAll("[data-fsort]").forEach(function (b) { b.setAttribute("aria-pressed", b === s); }); refreshFans(); return; }
    if (e.target.closest('[data-fan="refresh"]')) { if (previewMode) { fans.rows = null; } loadFans(true); toast("Refreshing fans"); }
  });
  document.addEventListener("input", function (e) { if (e.target.id === "fan-q") { fans.q = e.target.value; refreshFans(); } });

  // ---------- cover poll (cover_admin_list / cover_remove / cover_restore in Supabase, band only) ----------
  var cpoll = { rows: null, state: "idle", at: 0, busy: false };
  function fakePoll() {
    var d = function (n) { return new Date(Date.now() - n * 3600e3).toISOString(); };
    return [
      { id: 1, title: "Beat It", artist: "Michael Jackson", votes: 14, fan_no: "#3F9A2C", created_at: d(200), removed: false },
      { id: 2, title: "Toxic", artist: "Britney Spears", votes: 9, fan_no: "#A1B2C3", created_at: d(80), removed: false },
      { id: 3, title: "Bring Me to Life", artist: "Evanescence", votes: 3, fan_no: "#77E0D1", created_at: d(20), removed: false },
      { id: 4, title: "Song with a bad joke", artist: "", votes: 0, fan_no: "#C0FFEE", created_at: d(10), removed: true, removed_by: "band", removed_at: d(9) },
      { id: 5, title: "Old Filler", artist: "Someone", votes: 0, fan_no: "#5EED42", created_at: d(400), removed: true, removed_by: "replaced", removed_at: d(30) }
    ];
  }
  function loadPoll(force) {
    if (previewMode || !sb) {
      if (previewMode && !cpoll.rows) { cpoll.rows = fakePoll(); cpoll.state = "ok"; cpoll.at = Date.now(); }
      if (!previewMode) cpoll.state = "off";
      refreshPoll(); return;
    }
    if (cpoll.busy || (!force && cpoll.at && Date.now() - cpoll.at < 30000)) return;
    cpoll.busy = true; if (!cpoll.rows) { cpoll.state = "loading"; refreshPoll(); }
    sb.rpc("cover_admin_list").then(function (r) {
      cpoll.busy = false; cpoll.at = Date.now();
      if (r.error) cpoll.state = fanMissing(r.error) ? "off" : (cpoll.rows ? "ok" : "err");
      else { cpoll.rows = Array.isArray(r.data) ? r.data : []; cpoll.state = "ok"; }
      refreshPoll();
    }, function () { cpoll.busy = false; cpoll.at = Date.now(); cpoll.state = cpoll.rows ? "ok" : "err"; refreshPoll(); });
  }
  function refreshPoll() { var b = $("poll-body"); if (b) b.innerHTML = pollBody(); }
  function pollBody() {
    if (cpoll.state === "off") return '<p class="fan-msg">The cover poll switches on soon.</p>';
    if (cpoll.state === "err") return '<p class="fan-msg">Couldn’t load the poll just now. Tap Refresh to try again.</p>';
    if (!cpoll.rows) return '<p class="fan-msg">Loading the poll…</p>';
    var open = cpoll.rows.filter(function (r) { return !r.removed; }), gone = cpoll.rows.filter(function (r) { return r.removed; });
    var tot = 0; open.forEach(function (r) { tot += num(r.votes); });
    var max = 1; open.forEach(function (r) { max = Math.max(max, num(r.votes)); });
    var h = '<div class="stats"><div class="stat"><b>' + open.length + '</b><span>songs open</span></div><div class="stat" style="--c:var(--lilac)"><b>' + tot +
      '</b><span>votes</span></div><div class="stat" style="--c:var(--dim)"><b>' + gone.length + "</b><span>removed</span></div></div>";
    if (!cpoll.rows.length) return h + '<p class="fan-msg">No songs yet. Fans add them from the Media page.</p>';
    function row(r) {
      var why = r.removed ? (r.removed_by === "band" ? "Removed by the band" : "Bumped from a full poll") : "";
      return '<li class="cp-row' + (r.removed ? " off" : "") + '"><div class="cp-bar" style="width:' + (r.removed ? 0 : num(r.votes) / max * 100) + '%"></div>' +
        '<div class="cp-main"><b>' + esc(r.title) + "</b>" + (r.artist ? ' <span class="muted">· ' + esc(r.artist) + "</span>" : "") +
        '<div class="note">' + (why ? esc(why) + " · " : "") + "suggested by " + esc(r.fan_no || "a fan") + " · " + fanWhen(r.created_at) + "</div></div>" +
        '<div class="cp-v"><b>' + num(r.votes) + "</b>" + (num(r.votes) === 1 ? "vote" : "votes") + "</div>" +
        '<button type="button" class="btn small ' + (r.removed ? "ghost" : "danger") + '" data-cpoll="' + (r.removed ? "restore" : "remove") + '" data-id="' + esc(r.id) + '">' + (r.removed ? "Restore" : "Remove") + "</button></li>";
    }
    h += '<ul class="cp-list">' + (open.length ? open.map(row).join("") : '<li class="fan-msg">No open songs right now.</li>') + "</ul>";
    if (gone.length) h += '<h4 class="cp-h">Removed</h4><ul class="cp-list">' + gone.map(row).join("") + "</ul>";
    return h;
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest('[data-cpoll-refresh]')) { if (previewMode) cpoll.rows = null; loadPoll(true); toast("Refreshing the poll"); return; }
    var b = e.target.closest("[data-cpoll]"); if (!b) return;
    var act = b.getAttribute("data-cpoll"), id = +b.getAttribute("data-id");
    var r = (cpoll.rows || []).filter(function (x) { return +x.id === id; })[0]; if (!r) return;
    var rm = act === "remove";
    ask({ title: rm ? "Remove this song?" : "Put this song back?", danger: rm, yes: rm ? "Remove" : "Restore", no: "Cancel",
      text: rm ? "“" + r.title + "” leaves the poll for every fan. Its " + plural(num(r.votes), "vote") + " are cleared so those fans can vote again, and it can’t be suggested again."
               : "“" + r.title + "” goes back into the poll (with no votes yet)." }).then(function (ok) {
      if (!ok) return;
      if (previewMode || !sb) {
        r.removed = rm; r.removed_by = rm ? "band" : null; if (rm) r.votes = 0;
        refreshPoll(); toast(rm ? "Removed (preview)" : "Restored (preview)"); return;
      }
      sb.rpc(rm ? "cover_remove" : "cover_restore", { p_id: id }).then(function (res) {
        if (res.error) { toast(fanMissing(res.error) ? "The poll isn’t switched on yet" : "Couldn’t save that. Try again."); return; }
        cpoll.rows = Array.isArray(res.data) ? res.data : cpoll.rows; cpoll.at = Date.now(); refreshPoll(); toast(rm ? "Removed from the poll" : "Back in the poll");
      }, function () { toast("No connection. Nothing changed."); });
    });
  });


  // ---------- mailing list (band_mail_list / band_mail_remove in Supabase, band only) ----------
  // Sending happens in the band's own Gmail: we open a ready-made email with every fan in BCC (hidden from each other).
  var mail = { rows: null, state: "idle", at: 0, busy: false, subj: "", msg: "" };
  var MAIL_FROM = "nytegaze.ca@gmail.com", MAIL_BATCH = 90;
  var MAIL_FOOT = "\n\n—\nYou’re getting this because you joined the NYTEGAZE mailing list at nytegaze.com. Reply “unsubscribe” and we’ll take you off the list.";
  function fakeMail() {
    var d = function (n) { return new Date(Date.now() - n * 3600e3).toISOString(); };
    return [{ email: "fan1@example.com", source: "app", created_at: d(2) }, { email: "fan2@example.com", source: "app", created_at: d(30) }, { email: "fan3@example.com", source: "app", created_at: d(300) }];
  }
  function loadMail(force) {
    if (previewMode || !sb) {
      if (previewMode && !mail.rows) { mail.rows = fakeMail(); mail.state = "ok"; mail.at = Date.now(); }
      if (!previewMode) mail.state = "off";
      refreshMail(); return;
    }
    if (mail.busy || (!force && mail.at && Date.now() - mail.at < 30000)) return;
    mail.busy = true; if (!mail.rows) { mail.state = "loading"; refreshMail(); }
    sb.rpc("band_mail_list").then(function (r) {
      mail.busy = false; mail.at = Date.now();
      if (r.error) mail.state = fanMissing(r.error) ? "off" : (mail.rows ? "ok" : "err");
      else { mail.rows = Array.isArray(r.data) ? r.data : []; mail.state = "ok"; }
      refreshMail();
    }, function () { mail.busy = false; mail.at = Date.now(); mail.state = mail.rows ? "ok" : "err"; refreshMail(); });
  }
  function refreshMail() { var b = $("mail-body"); if (b) b.innerHTML = mailBody(); }
  function mailBatches() {
    var em = (mail.rows || []).map(function (r) { return r.email; }), out = [];
    for (var i = 0; i < em.length; i += MAIL_BATCH) out.push(em.slice(i, i + MAIL_BATCH));
    return out;
  }
  function gmailURL(list) {
    return "https://mail.google.com/mail/?authuser=" + encodeURIComponent(MAIL_FROM) + "&view=cm&fs=1&to=" + encodeURIComponent(MAIL_FROM) +
      "&bcc=" + encodeURIComponent(list.join(",")) + "&su=" + encodeURIComponent(mail.subj.trim()) + "&body=" + encodeURIComponent(mail.msg.trim() + MAIL_FOOT);
  }
  function mailBody() {
    if (mail.state === "off") return '<p class="fan-msg">The mailing list card switches on soon.</p>';
    if (mail.state === "err") return '<p class="fan-msg">Couldn’t load the list just now. Tap Refresh to try again.</p>';
    if (!mail.rows) return '<p class="fan-msg">Loading the list…</p>';
    var wk = mail.rows.filter(function (r) { return Date.now() - tms(r.created_at) < 7 * 864e5; }).length;
    var h = '<div class="stats"><div class="stat"><b>' + mail.rows.length + '</b><span>on the list</span></div><div class="stat" style="--c:var(--lilac)"><b>' + wk + "</b><span>this week</span></div></div>";
    if (!mail.rows.length) return h + '<p class="fan-msg">No signups yet. Fans join from the app’s mailing list box.</p>';
    var bs = mailBatches();
    h += '<div class="ml-comp"><label>Subject<input type="text" id="ml-subj" maxlength="140" placeholder="e.g. New show this Friday 🌙" value="' + esc(mail.subj) + '"></label>' +
      '<label>Message<textarea id="ml-msg" rows="6" placeholder="Write the announcement. An unsubscribe line is added at the bottom for you.">' + esc(mail.msg) + "</textarea></label>" +
      '<div class="ml-btns">' + bs.map(function (b, i) {
        return '<button type="button" class="btn small" data-mail="send" data-i="' + i + '">' + (bs.length > 1 ? "Open batch " + (i + 1) + " of " + bs.length + " in Gmail" : "Open in band Gmail") + "</button>";
      }).join("") + '<button type="button" class="btn ghost small" data-mail="copy">Copy all emails</button></div>' +
      '<p class="note">Opens a draft in the band Gmail (' + esc(MAIL_FROM) + ") with " + plural(mail.rows.length, "fan") +
      " hidden in BCC. Nothing sends until you press Send in Gmail. If Gmail opens the wrong account, switch to the band account first." +
      (bs.length > 1 ? " Big lists go out in batches of " + MAIL_BATCH + "." : "") + "</p></div>";
    h += '<ul class="ml-list">' + mail.rows.map(function (r) {
      return '<li><div class="ml-e"><b>' + esc(r.email) + '</b><div class="note">joined ' + fanWhen(r.created_at) + (r.source ? " · from the " + esc(r.source) : "") +
        '</div></div><button type="button" class="btn small ghost" data-mail="remove" data-em="' + esc(r.email) + '">Remove</button></li>';
    }).join("") + "</ul>";
    return h;
  }
  document.addEventListener("input", function (e) {
    if (e.target.id === "ml-subj") mail.subj = e.target.value;
    if (e.target.id === "ml-msg") mail.msg = e.target.value;
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-mail-refresh]")) { if (previewMode) mail.rows = null; loadMail(true); toast("Refreshing the list"); return; }
    var b = e.target.closest("[data-mail]"); if (!b) return;
    var act = b.getAttribute("data-mail");
    if (act === "copy") {
      var all = (mail.rows || []).map(function (r) { return r.email; }).join(", ");
      (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(function () { toast("Copied " + plural(mail.rows.length, "email")); },
        function () { toast("Couldn’t copy. Long-press the list to copy instead."); });
      return;
    }
    if (act === "send") {
      if (!mail.subj.trim() || !mail.msg.trim()) { toast("Add a subject and a message first"); return; }
      var list = mailBatches()[+b.getAttribute("data-i")] || [];
      window.open(gmailURL(list), "_blank", "noopener"); return;
    }
    if (act === "remove") {
      var em = b.getAttribute("data-em");
      ask({ title: "Take this email off the list?", danger: true, yes: "Remove", no: "Cancel",
        text: em + " won’t get band emails anymore. Use this when someone replies “unsubscribe”. They can join again from the app." }).then(function (ok) {
        if (!ok) return;
        if (previewMode || !sb) { mail.rows = mail.rows.filter(function (r) { return r.email !== em; }); refreshMail(); toast("Removed (preview)"); return; }
        sb.rpc("band_mail_remove", { p_email: em }).then(function (res) {
          if (res.error) { toast(fanMissing(res.error) ? "The mailing list isn’t switched on yet" : "Couldn’t save that. Try again."); return; }
          mail.rows = Array.isArray(res.data) ? res.data : mail.rows; mail.at = Date.now(); refreshMail(); toast("Taken off the list");
        }, function () { toast("No connection. Nothing changed."); });
      });
    }
  });

  // ---------- render ----------
  var NAV = ["home", "plan-view", "playbook", "board", "meeting", "ideas", "merch", "app", "accounts"];
  function renderNav() {
    $("tabs").innerHTML = NAV.map(function (v) {
      return '<a class="tab" href="#' + v + '"' + (v === current ? ' aria-current="page"' : "") + ">" + esc(TITLES[v]) + "</a>";
    }).join("");
    $("bar-title").innerHTML = current === "home" ? "NYTEGAZE<small>BAND ROOM</small>" : esc(TITLES[current]) + "<small>NYTEGAZE BAND ROOM</small>";
    document.body.setAttribute("data-view", current);
  }
  function renderPane() {
    LISTS = {};
    var V = { "home": viewHome, "plan-view": viewPlan, "playbook": viewPlaybook, "board": viewBoard, "meeting": viewMeeting, "ideas": viewIdeas,
      "merch": viewMerch, "app": viewApp, "accounts": viewAccounts }[current] || viewHome;
    $("panes").innerHTML = V();
    if (current === "home" || current === "app") loadFans(false);
    if (current === "app") { loadPoll(false); loadMail(false); }
  }
  function render() { renderNav(); renderPane(); }
  function go(v) {
    current = v; takeDeferred(); render();
    var a = pendingAnchor && $(pendingAnchor); pendingAnchor = "";
    if (a && a.scrollIntoView) a.scrollIntoView({ block: "start" }); else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (v === "app") { loadFans(true); loadPoll(true); loadMail(true); }
  }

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
    var an = e.target.closest("[data-anchor]");
    if (an) {
      pendingAnchor = an.getAttribute("data-anchor");
      if (viewFromHash(an.getAttribute("href")) === current) { e.preventDefault(); go(current); }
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
      ask({ title: "Are you sure?", text: "Delete “" + gone.text + "”?", yes: "Yes, delete", no: "No", danger: true }).then(function (ok) {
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
    if (form.hasAttribute("data-when")) { S.meeting.when = form.when.value.trim(); save(); renderPane(); toast(savedMsg()); return; }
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
    var v = viewFromHash(location.hash);
    if (v && !$("v-dash").hidden && (v !== current || pendingAnchor)) go(v);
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

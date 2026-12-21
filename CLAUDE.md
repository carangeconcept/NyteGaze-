# NYTEGAZE app: guide for Claude sessions

This repo is the NYTEGAZE fan app (a PWA) and the band's private Band Room. Read this first in any new chat,
including the game-planning one. This repo is public: never put passwords, PINs, keywords, keys or a home address in it.

## The band
- Always spelled **NYTEGAZE** (never "Night Gaze"). A 5-person band. Members with Band Room logins: Dana, Augie, Naya, Josh.
- Band email: nytegaze.ca@gmail.com. Domain email (dana@, augie@, naya@, josh@, band@nytegaze.com) forwards there.
  Codes and sign-in emails go to that shared inbox. Nothing routes through one person's personal email.
- Bookings: band@nytegaze.com.

## Where things live
- Live site: https://nytegaze.com (GitHub Pages from `main`; `CNAME` file). DNS on Cloudflare (DNS only).
- Database: Supabase project `esvvokfsfawespsetiea`. Only the publishable key is used in code. Never the secret key.
- SQL that has been run lives in `tools/sql/`. Every database change needs the bandleader's explicit OK before it is run.
- Payments and stock: Square (writes need a preview and an explicit yes).

## The fan app (index.html + scripts)
- `index.html`: core app, BAND config (shows, cards, merch, socials), splash, Home. Bump `APP_BUILD` and each changed
  script's `?v=` on every change; bump `VERSION` in `sw.js` when cached files change.
- `quest.js`: Quest Book. Fans scan the physical card from each show into a collector's book (cards in show order).
  Server RPCs: quest_claim, quest_state, quest_merge, quest_fan. A keyword can unlock a card for fans without it.
- Two currencies:
  - **Stardust** (server side): 100 per card; buys real merch rewards (vouchers shown at the merch table).
  - **Moonshards** (`shards.js`, stored on the phone): earned by using the app; buys cosmetics only
    (Quest Book covers, app skins, card sleeves, titles, flair). `SHARDS.award(n, why)` pays out, max 50 per call.
- `arcade.js`: "Skull Arcade" / Catch the Moonshards mini game (tile on Home). Pays Moonshards: 15 per round, 50 per day.
  **The new game should plug in the same way**: earn Moonshards through `SHARDS.award`, respect a daily cap.
  High scores: `arcade_submit(p_fan,p_game,p_score)` / `arcade_board` (tools/sql/arcade-scores.sql), top 5 per game with the fan's name
  (fan_names) or fan number. A new game passes its own `p_game` id. Testers never submit.
- `god.js`: hidden tester mode (secret gesture + keyword). Turns the phone into a tester so it doesn't count as a fan.
- `live.js`: "online now" and "total fans" counter. Testers and non-nytegaze.com hosts never count.
- `welcome.js`: one-time welcome tour for brand-new fans after the splash (Quest Book, Stardust, Moonshards, quests), then the
  music question. `NQWELCOME.open()`; Help has a "welcome tour" button. Keep its numbers in step with quest.js/shards.js.
- **First book**: a brand-new phone (nq_book "new", decided by the first <head> script) has no Quest Book. Welcome → "Start my Book" →
  `SHARDS.startWalk()`: 25 Moonshards gift, shop tip on the Luna Moth starter (`STARTER_BOOK` in shards.js, 25), try-on sheet → Buy →
  "Open my Quest Book". Cards claimed before a book wait by an empty stand (quest.js `nq_bookWait`). Fans from before keep the moth free.
- `rpg.js` + `rpg/`: the NYTEGAZE RPG. **Generated: never edit these here.** The source is the private `nytegaze-rpg` repo ("Band Game");
  `python3 sync-game.py` in the project folder copies a new build in.
- `last-played.js`: "Last played by" on the game tiles. Reads and writes `/last-played` on the game server; only named fans, never testers.
- `fx-earn.js`: earn animations. `sw.js`: offline cache.
- Optional "Save my progress" Google sign-in for fans (`fan_accounts`, `fan_link`). Fans are never forced to log in.

## Fan app layout (Dec 21 redesign)
- Bottom nav: Home · Shows · **Book** (centre) · Media · **Shop**.
- Header: logo (Back takes its place on inner pages), music bar, sound button, **?** help. No frame. It slides away while a fan
  scrolls down (`html.tight`) and comes back on the way up.
- Top panel (#qhudbar, quest.js `refreshBar`) on every page: one slim row with the level crest (tap: set your name), title, sound-wave
  progress, Stardust and Moonshards (tap: what they are).
- Home, top to bottom: who's online (#liveStats, tap for the list, live.js) and "name joined 5m" (`paintLive`); next show; the crew card
  (#homeCrew, `renderCrew`: set a name, **Scan a card / Get stamped**, the 10-step reward path); the two game tiles with "Last played by"
  (last-played.js, names kept by the game server); latest song and weekly update; the band; fan wall; Instagram and socials; email; install; booking.
- Panels: sticker frames only for the top panel, nav, next show, game tiles, player and posters. Everything else is `.card.calm`. Tabs use `.tabs`.
  Text is 12px or bigger and buttons are 44px or taller, outside the painted book pages.
- A social button shows only when its link in `BAND.socials` goes to the band's own page, not just the site's front page.
- Help: **?** (help.js → `NQHELP.open(section)`: book, stardust, moonshards, rewards, save, music, new) holds Settings/quest key and the patch notes.
- Book page: just the closed book (whole book fits on phones). Tapping opens the fullscreen book: Cards pages, then the
  **Quest Log** (parchment art img/book/quest-page.webp + quest-title.webp, purple wax-seal.webp), reached by leather
  Cards/Quests index tabs that match the equipped cover. Badges = rewards for finishing quests.
- Shop: **Looks** tab first (covers row, skins on a mini phone, sleeves, titles with colour + icon, crest flair; try-it-on
  sheet before buying), then **Merch** (Square merch + Merch Vault for Stardust rewards; ready reward codes show big).
- Band-only: hold the header logo 3s → merch table screen (staff PIN). Tester/God-mode phones see extra tools.

## Patch notes
- `patch-notes.json` holds the fan-facing patch notes (shown in Help → What's new). **Always add an entry for every
  major update as you ship it** (major only, plain fan language, newest first). The bandleader asked for this.
- AI art prompts are logged in `tools/image-log.md` (no duplicate generations; one prompt at a time).

## Band Room (`band/`)
- nytegaze.com/band. Google sign-in, band emails only. Shared plan saved in Supabase table `band_docs` (row `main`),
  live updates. Home hub, Master Plan view, To-Do Board, Meeting, Ideas, Merch, The App (with fan currency table via
  `band_fans()`, the Cover poll, and a **Mailing list** card: `band_mail_list()`/`band_mail_remove()`; announcements open as a
  draft in the band Gmail with fans in BCC, nothing auto-sends), Accounts, and a **Playbook** (show night, stamping quests, redeeming rewards, troubleshooting). Member colours: Dana orange, Augie mint, Naya purple, Josh pink.
- Never use browser `confirm/alert/prompt`; use the in-app `ask()` sheet.

## Style rules
- Look: night sky purple, gold (#ffe28a) and lilac. Fonts: Metal Mania (headings), Outfit (UI), JetBrains Mono (numbers).
- Icons are stickers: die-cut, unique colours and borders, worn print, gold rim. Never raw single-colour sheets.
- Cover logo shape never changes; only its colours adapt to the theme.
- Photos are sorted by folder/file names only; never identify people by face. Always credit photographers
  (shootwithsilence → instagram.com/cxoto, photography_by_amauri → instagram.com/photography_by_amauri, kitty).
- Testing must never count as fans. Fans should never be forced to log in.

## Working here
- Test locally: `python3 -m http.server 8765`, phone size 390x844 (Playwright works; Supabase may be blocked, so mock it).
- Commit only your own files; `git pull --rebase` before pushing to `main` (pushing deploys the live site).

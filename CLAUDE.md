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
- `arcade.js`: "Skull Arcade" / Catch the Moonshards mini game in Quests. Pays Moonshards: 15 per round, 50 per day.
  **The new game should plug in the same way**: earn Moonshards through `SHARDS.award`, respect a daily cap.
- `god.js`: hidden tester mode (secret gesture + keyword). Turns the phone into a tester so it doesn't count as a fan.
- `live.js`: "online now" and "total fans" counter. Testers and non-nytegaze.com hosts never count.
- `fx-earn.js`: earn animations. `sw.js`: offline cache.
- Optional "Save my progress" Google sign-in for fans (`fan_accounts`, `fan_link`). Fans are never forced to log in.

## Band Room (`band/`)
- nytegaze.com/band. Google sign-in, band emails only. Shared plan saved in Supabase table `band_docs` (row `main`),
  live updates. Home hub, Master Plan view, To-Do Board, Meeting, Ideas, Merch, The App (with fan currency table via
  `band_fans()`), Accounts. Member colours: Dana orange, Augie mint, Naya purple, Josh pink.
- Never use browser `confirm/alert/prompt`; use the in-app `ask()` sheet.

## Style rules
- Look: night sky purple, gold (#ffe28a) and lilac. Fonts: Metal Mania (headings), Archivo (UI).
- Icons are stickers: die-cut, unique colours and borders, worn print, gold rim. Never raw single-colour sheets.
- Cover logo shape never changes; only its colours adapt to the theme.
- Photos are sorted by folder/file names only; never identify people by face. Always credit photographers
  (shootwithsilence → instagram.com/cxoto, photography_by_amauri → instagram.com/photography_by_amauri, kitty).
- Testing must never count as fans. Fans should never be forced to log in.

## Working here
- Test locally: `python3 -m http.server 8765`, phone size 390x844 (Playwright works; Supabase may be blocked, so mock it).
- Commit only your own files; `git pull --rebase` before pushing to `main` (pushing deploys the live site).

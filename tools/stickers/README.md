# NYTEGAZE sticker icon rule (applies to EVERY icon and badge in this app)

Every icon, badge or small panel graphic in the app must be a die-cut sticker in this exact style.
A raw ChatGPT sheet (purple and gold line art) is NEVER used directly in the app.

Each sticker must have:
1. Its own art color (hue shift of the center art). No two icons share a color.
2. Its own border color that matches/complements the art. No repeats across the set.
3. Its own die-cut edge: wavy, burst (starburst), scallop, gear, octa, or circle.
4. Its own border detail: stitch, studs (tiny stars), dots, rivets, double ring, ticks, or notch (circle edge only).
5. The same worn screen-print finish: hand-cut wobble, ink grain, halftone shading, scuffs, misregistered ink details, dark rim and gold inner ring, soft flat shadow, no gloss.

## Making new ones
1. In ChatGPT (chat "Create RPG Achievement Badge"), ask for a 3x3 sheet in the same style:
   same round patch size and gold rims, purple and gold screen-print look, dark navy background,
   no text, no letters, no faces, bold simple symbols. List the 9 symbols row by row.
2. Save the 1254px sheet, then run grunge.py's make() on each badge (see proc.find for detection)
   with a unique hue, edge, detail and border color. Set grunge.POP=True for sheets whose art is
   all one color (new icon sheets) so each center shows its own color.
   The original 18 quest badges (img/badges) were made with POP=False. Leave them as they are.
3. Save as webp: badges 320px in img/badges/, UI icons 160px in img/icons/.

## Colors already used (OpenCV hue / border)
Quest badges: snap 95/#ff6fb5, friend 0/#ffe14d, merch 140/#7dffc9, crew 10/#8fb8ff, shout 165/#b6ff5c,
double 55/#ff9a3c, road 108/#ffd27a, listener 78/#c9a6ff, wall 25/#6ff3ff, owl 118/#7a8cff,
firstlight 28/#fff1a8, regular 150/#ff8ad8, devoted 176/#ff5a5a, nytecrew 22/#ffcf3a, frontrow 88/#5cffd8,
keeper 40/#d9b26f, shark 102/#4fb3ff, treasure 14/#ffa347.
App icons: home 84/#4dffe0, shows 168/#ff4fa8, music 12/#ff8a3d, band 31/#ffd84a, more 135/#a98bff,
video 0/#ff4a4a, gift 150/#ff7ae6, hanger 62/#7dff6a, gem 100/#6fd0ff, card 48/#c6ff4a, scroll 18/#ffb066,
crest 128/#8f7bff, scan 92/#38f0e8, quill 158/#ff6ec7, signal 112/#5aa8ff, mail 5/#ff6b6b, phone 70/#5dffa3, lock 34/#ffe066.
Member fact icons (img/icons/f-*.webp, POP=True): pin 172/#ff5c8a, hourglass 26/#ffc94d, bolt 45/#f5ff5c, drums 8/#ff7a45,
guitar 120/#6f86ff, moon 140/#c08bff, sparkle 160/#ff8ff0, repeat 82/#4fffc8, vinyl 104/#4ac6ff, controller 90/#39e6d6,
chili 2/#ff4545, owl 125/#8a7dff, flame 16/#ff9b3d, cape 155/#ff5fd2, foot 20/#ffb38a, mic 145/#d6b3ff, bass 58/#8cff5a, keys 98/#59c8ff.
Fact questions without a sticker yet still fall back to an emoji. Make stickers for them (same rule) when a member answers one.
Level number stickers (img/icons/lv-0..10.webp, made by shells.py with drawn centers; the number is HTML text in Metal Mania on top):
0 120/#9aa6ff, 1 84/#5cf2d6, 2 48/#c3ff57, 3 26/#ffcc4d, 4 14/#ff9550, 5 176/#ff5f7a, 6 160/#ff79d9, 7 140/#bc8cff, 8 104/#55bfff, 9 66/#7dff8c, 10 30/#ffd94a.
UI button icons (img/icons/u-*.webp, POP=True): book 22/#ffb84d, sound 110/#6c9cff, back 165/#ff6fae, play 135/#9c7bff,
draw 50/#d8ff4d, camera 0/#ff5e5e, film 75/#55ffb0, news 28/#ffe38a, calendar 88/#4cf0ff.

## Panels follow the same rule
Every panel in the app is a die-cut sticker frame (img/frames/*.webp, made by frame.py, used with CSS border-image).
- General panels are tagged automatically by tagPanels() in index.html: 8 frames g0..g7 repeating in page order
  (g0 #b98cff studs/scallop, g1 #5cf2d6 dots/wavy, g2 #ff79d9 stitch/zig, g3 #ffcc4d rivets/wavy,
   g4 #6c9cff ticks/scallop, g5 #ff9550 stitch/notch, g6 #c3ff57 dots/zig, g7 #ff5f7a studs/wavy).
- Special frames: player, tracks, poll, chips, mini (Music); qhud, qtrack, st1..st4 (Quest Book); nav, hudbar.
- Rows inside a framed panel get a dashed ink outline, never a second frame.
- Player controls (p-*.webp) and song covers (cover-0..5.webp) were made with controls.py / covers.py.

## Future plans (from the band)
- Mini game inside the app, launched from the Skull Arcade art (keep img/game/arcade.webp): the pixel skull on the
  screen animates with a big green PLAY button. Playing the game earns Moonshards.
- Book covers must look like real crafted objects (like Midnight Grimoire and Blood Moon): real materials, slim spine,
  strap clasp flap, no rendered characters or glossy "AI" fantasy art.

## LOGO RULE (user mandated, zero exceptions)
The NYTEGAZE logo is NEVER redrawn, restyled, re-lettered or turned into a horizontal wordmark.
It must be the ORIGINAL stacked logo ("NYTE" over "GAZE", galaxy fill, spiky chrome letters)
exactly as it appears in the Luna Moth cover (img/book/cover-luna.webp, the reference).
- Every generation: attach cover-luna.webp as the logo reference and say "copy the logo pixel-for-pixel,
  do not redraw, re-letter or restyle it; only the theme around the medallion changes".
- Preferred method: EDIT the Luna Moth image (keep medallion + logo + NG clasp untouched, change only the theme).
- QA gate: before any cover ships, crop its medallion and compare it side by side with Luna's.
  Horizontal wordmark, different letterforms, missing stack = REJECT. Never ship a failed cover.
- Approved with correct logo: Luna Moth, Serpent Crown (pack1 version).
- Rejected for redrawn logo: Raven Cathedral, Blood Moon v2, Abyss Leviathan v2, Frostbound, Ember Forge, later Serpent.

## NO DUPLICATE GENERATIONS (user mandated)
Duplicates happened because (1) automatic in-page queues lost their memory whenever the browser pane closed and got
rebuilt from scratch, (2) the chat is virtualized so already-sent prompts weren't visible and were sent again,
(3) failed covers were re-requested under new names instead of being fixed once.
Rules: one prompt at a time, sent by hand; check tools/stickers/gen-ledger.md and search the full chat first;
ask for exactly one image; log every send in the ledger immediately; never run a background send loop.

## COVER RULES (final, user mandated 2026-12-13)
1. ONLY the NYTEGAZE logo SHAPE stays the same on every cover (stacked NYTE/GAZE, exact letterforms, same size and
   position in a round medallion). Never redrawn.
2. The logo's COLORS change to match each cover's theme (crimson for Blood Moon, icy blue for Frostbound, molten
   orange for Ember, teal for Leviathan...), and must still stand out. Done by hue-remapping the logo fill in code so
   the shape can never change.
3. Everything else on each cover is a brand-new unique design. No moth, wings or lilies from Luna on other covers.
4. Luna format standard on all: portrait 2:3, straight on, edge to edge, slim left spine, metal corner guards,
   NG crescent strap clasp on the right edge (same spot), crafted collector-binder look, not glossy AI.
5. Each cover gets a strapless twin for the opening animation.

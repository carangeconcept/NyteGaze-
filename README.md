# NYTEGAZE App

The official NYTEGAZE fan app: shows, music, band pages, merch, giveaways and video.
It's a web app, so fans don't need an app store. They scan the QR code, open the app and save it to their home screen.

**Live app:** https://nytegaze.com

## Get it on your phone
- **iPhone:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the link in Chrome and tap **Install** when it pops up (or ⋮ menu → **Install app**).

## QR codes (in the `qr` folder)
- `nytegaze-app-qr.png`: the QR code on its own, for flyers, merch tags and stickers.
- `nytegaze-get-the-app-card.png`: a printable 4×6 "Get the app" card for the merch table.

## How to update the app
All the band info lives in one block near the top of the `<script>` in `index.html`, marked **EDIT YOUR BAND INFO HERE**:

| What | Where in that block |
|---|---|
| Band bio, booking email | `bio`, `bookingEmail` |
| Band social links | `socials` |
| Member names, bios, facts, socials, photo | `members` (add `photo:"img/name.jpg"`) |
| Shows | `shows`: dates are `YYYY-MM-DD`. Put flyers in `img/flyers/` and set `flyer:"img/flyers/name.jpg"` |
| Past-show photos & videos | `media:[ ...links... ]` on that show. Paste Google Drive, YouTube, Instagram or TikTok links. Add `#video` to the end of a Drive video link. `driveFolder:` adds the whole folder. |
| Songs | `tracks` (add `src:"music/song.mp3"`). `bg:true` makes a song the soft background music, `loop:true` repeats it. |
| Videos | `videos` (add `src:"video/clip.mp4"`) |
| Merch | `merch` |
| Giveaway | `giveaway` (title, description, end date) |

On GitHub you can edit `index.html` right in the browser (pencil icon) and upload images, songs and videos with **Add file → Upload files**.
Changes go live about a minute after you save. Fans see them the next time they open the app.

If you change any image or icon, also change `VERSION` in `sw.js` (for example `nytegaze-v2`) so phones pick up the new files.

## Google Drive folders (synced nightly)
**Easiest: drag anything into `Inbox (drop everything here)`.** Every night at 11:37 PM the sync sorts it and adds it to the app:
- Flyers become upcoming shows. Show photos/videos go to the show from the date they were taken (after-midnight counts as the night before).
- Photographers are credited automatically: `_AS…` files = photography_by_amauri, `shootwithsilence-…` = shootwithsilence, a folder or name with "kitty" = Kitty.
- A member's photos: put them in a sub-folder named after them (`Inbox/Naya/…`) or put their name in the file name. People are never sorted by face.
- A weekly update: put "update" or "weekly" in the video's name or folder.
- Anything it can't place stays in the Inbox and is listed in the nightly summary.

You can also drop files straight into these folders:
- `Weekly Updates`: your weekly video. The file name becomes the title (e.g. `Strummers recap and whats next.mp4`); the Drive file's description becomes the text under it. The newest one shows at the top of the home screen with a NEW badge.
- `Members/Naya`, `Members/Dana`, `Members/Augie`, `Members/Josh`, `Members/Drummer`: photos of that person.
- `Shows/YYYY-MM-DD Venue`: photos and videos from that show.
- `Flyers`: new show flyers. The date, time, venue and lineup are read from the flyer.

## Showing photos from Google Drive
Share each file or folder as **Anyone with the link → Viewer**, or it won't appear in the app.
Shows move from Upcoming to Past on their own once the date passes.

## Still to do
- See the "NYTEGAZE app review and game plan" doc.

## Files
- `index.html`: the core app, the band info block and Home
- `quest.js` (Quest Book), `shards.js` (Moonshards and Looks), `arcade.js` (Skull Arcade), `welcome.js`, `help.js`, `live.js`, `fx-earn.js`, `god.js`
- `rpg.js` and `rpg/`: the NYTEGAZE RPG, copied in from the Band Game folder. Don't edit it here.
- `band/`: the private Band Room
- `manifest.webmanifest`: app name, colors and icons for "Add to Home Screen"
- `sw.js`: lets the app open offline and load fast
- `img/`: logo and app icons
- `qr/`: QR codes for printing

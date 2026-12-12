# Stephi's Secret Santa Game: "Heimweg nach Orth" (working title)

A mobile web game Stephi plays on her Pixel. She travels across a cartoon map of Orth an der Donau and clears a mini game at each station. The last station is home at Neusiedlzeile 62, and only there does she unlock her present: **Blundstones or a dive day**.

Target play time is **1.5–2.5 h**, with a hard ceiling of about 3 h.

---

## 1. Platform decision

| Decision | Choice | Why |
|---|---|---|
| App type | **Web app (PWA)**, not a native Android app | Nothing to sideload and no Play Store. She opens a link and can "Add to Home screen" to play fullscreen like an app. Updates are instant, which matters if a bug turns up on Christmas Day. |
| Engine | **Phaser 3 (latest 3.x) + Vite + TypeScript** | It is the most widely used HTML5 2D game framework. It has scenes, sprites, touch input, physics, tweens and audio, and the most examples and community code by far, so it is fastest to build with an AI assistant. Phaser 4 is stable now but younger, and its extra power isn't needed here. KAPLAY is less mature. Plain canvas would mean rewriting scene, input and audio plumbing that Phaser already has. |
| Hosting | **GitHub Pages or Cloudflare Pages** (free) | A static site with an unguessable URL and `noindex`. |
| Access gate | An in-game passcode screen (e.g. her birthday or a family in-joke) | Free hosting has no password protection. A passcode stops strangers who find the URL; it isn't real security, and doesn't need to be. |
| Save state | `localStorage` | Progress survives closing the browser, so she can play over several sittings. |
| Format | Portrait, touch only, about 9:19.5 aspect, scaled to fit | Built for a Pixel. It still works on desktop with the mouse, for testing. |
| Testing (no Android available) | Chrome DevTools Pixel emulation (Claude drives it via browser automation) + the giver's own phone (any phone, iOS is fine) + ideally one Android friend or family member for a final pass | Phaser on Android Chrome is the best-supported target, so the risk is low. |

Technical gotchas to handle (known, low risk):
- **Audio** only starts after the first tap. The passcode screen's "Start" tap unlocks it.
- **Pull-to-refresh and scrolling:** `overscroll-behavior: none` and `touch-action: none` on the canvas.
- **Fullscreen and portrait lock** only work after a user gesture and only in Chrome. Treat them as nice-to-have and handle a refusal quietly.
- **PWA install** needs a manifest with 192 px and 512 px icons. A small service worker also caches assets so she isn't dependent on mobile data.

---

## 2. Structure and flow

```
Passcode screen ("Wer bist du?") → Intro cutscene (Dolores: "Stephi! Come home for Christmas!")
   → MAP OF ORTH (hub)
        Station 1 … Station 8 (unlock in order, path animates between them)
   → Station 9: Neusiedlzeile 62 (final game)
   → PRESENT REVEAL: two wrapped presents → she picks → confirmation + WhatsApp button to you
```

- **Map:** a hand-drawn-style illustrated map of Orth (stylised, roughly based on the real street layout from OpenStreetMap), with the Danube, the Au and the castle. A dotted path connects the stations. Stephi's avatar (or a dog) walks along it. Completed stations get a star/paw stamp.
- **Each station:** a title card ("Station 3 — Schloss Orth"), a one-line story by the pet who hosts it, a 3-tap tutorial, then the game. A win gives a short celebration and a "postcard" (a real photo of that place, or of you two there as kids?).
- **Anti-frustration (important):** after 3–4 failed attempts the game offers an easier mode ("Dolores hat Mitleid"). After about 8 failures it offers a skip. Nobody should be stuck at Christmas, and no game should run over about 20 min.
- **Hidden debug mode** for you: a URL parameter that unlocks all stations, for testing.

---

## 3. Mini games (9 stations, all different mechanics)

Stations use real Orth landmarks, chosen freely, with no special meaning attached.

| # | Station (placeholder) | Game | Classic it borrows from | Pets starring | Win condition | Est. time |
|---|---|---|---|---|---|---|
| 1 | Ortseinfahrt Orth | **Wer ist wer? Memory**: flip cards and match pairs of all 11 pets. Matching a pair shows the pet's name plus a fun fact (gentle intro to the cast) | Memory | All 11 | Clear the board (11 pairs) | 5–8 min |
| 2 | Schloss Orth | **Flappy Dolores**: fat red cat flaps between the castle towers. Wobbly physics because she's fat | Flappy Bird | Dolores | Pass 15 towers (easy mode: 8) | 10–20 min |
| 3 | Donaustrand beim Uferhaus | **Fetch!**: a golden retriever runs left/right catching tennis balls and sausages; avoid the bath bucket / vacuum cleaner | Catch / Kaboom | Golden #1 | Catch 40 items, 3 lives | 8–12 min |
| 4 | Hauptplatz | **Whack-a-Cat**: cats pop out of flower pots; tap the cats, **don't tap the dogs** | Whack-a-Mole | 4–5 cats + both goldens | 30 points in 60 s | 5–10 min |
| 5 | Hochwasserschutzdamm | **Aussie Run**: the Aussie runs along the dam; tap to jump over logs, bikes and ducks. Speeds up gradually | Chrome Dino runner | Aussie | Run 1000 m | 10–15 min |
| 6 | Schlossinsel / Donau-Auen | **Katzen hüten**: the Aussie herds cats into a conga line | Snake | Aussie + all 8 cats | Line of 8 cats | 8–12 min |
| 7 | Pfarrkirche | **Schiebepuzzle**: restore a family photo (3×3, 4×4 bonus) | 15-puzzle | Family photo | Solve 3×3 | 5–15 min |
| 8 | Beim Greißler | **Wo ist die Katze?**: a cat hides under one of 3 cardboard boxes (cats love boxes), then the boxes shuffle. Tap the right one. Each round is faster and adds a box, up to 5 boxes; a decoy dog box appears in later rounds | Shell game (Hütchenspiel) | Rotating cats + Golden #2 as decoy | Win 6 rounds in a row (easy mode: 4) | 5–10 min |

**Total: about 65–120 min** of active play, plus retries, stories and map time, which fits comfortably in 3 h.

Alternatives in case you dislike any: **Simon Says** (pets barking/meowing in sequence), **Spot the Difference** (two photos of your living room), **Hidden Cats** (find 8 cats hidden in a drawing of the house), **2048 with cats** (merge kittens into Dolores), **Rhythm tap** to a Christmas song.

Delivery: the link is sent to her in the family chat.

### Present reveal (after station 9)
1. The front door opens and all the pets run out (animation).
2. Two wrapped presents under the tree: 🥾 **Blundstones** and 🤿 **Ein Tag Tauchen in Australien**.
3. She taps one and gets a short description ("Pick your pair, any model, I'll pay" / "A dive day of your choice"), then a "Sicher?" confirmation.
4. A final screen with a personal message from you (text, and optionally a short video of you and the pets waving), plus a **"Tell Seb!" button**. It opens WhatsApp with a prefilled message: "Ich hab mich entschieden: …".
5. She can come back to it any time, and the choice is saved.

---

## 4. Art direction

- **Style:** bright, flat, cartoon "sticker" look. Pets are **real photo heads cut out (background removed) on simple cartoon bodies** ("big-head" style). That instantly reads as *our* animals, is funny, and doesn't need an artist.
- **Palette:** warm Christmas tones on the map (snowy Orth, which contrasts nicely with her Australian summer), with each game in its own colour theme.
- **Font:** one rounded, playful font (e.g. "Fredoka" or "Baloo 2", free from Google Fonts).
- **Sound:** free CC0 sound effects (meows, barks, boings) plus one chiptune Christmas loop. Recording the real pets' meows and barks would be gold.
- **Language:** German, with Austrian flavour.

---

## 5. The gift itself (research results)

- **No need to buy upfront.** She chooses in the game, the WhatsApp button tells you, and you buy afterwards. This avoids buying the wrong thing.
- **Blundstone:** roughly **AUD 200–280** (e.g. 550 Chelsea about AUD 200–230; Myer lists Originals at AUD 225). There is **no confirmed Blundstone AU gift card**. Most practical: she picks model and size, and you order on blundstone.com.au with delivery to her address. Check that it accepts a European card, or just send her the money. ⚠️ Blundstones are very common in Australia: **does she maybe already own a pair?**
- **Diving:** she lives in **Sydney** and is **AOW-certified**, so no reef flights are needed. A Sydney boat double-dive with gear hire costs roughly **AUD 200–350** (to verify when buying). Good spots include Manly's Shelly Beach and Cabbage Tree Bay, Bare Island, and grey nurse shark sites like Magic Point. A step up is a day trip to Jervis Bay or Port Stephens. Delivery: a gift voucher from a Sydney dive centre (Dive Centre Manly, Abyss Scuba Bondi) or a **RedBalloon** e-voucher (money amount, valid 5 years, emailed). Whether RedBalloon takes European cards is unconfirmed.
- **Fair value:** both options land at about AUD 200–400, so they're comparable. Is that within your Secret Santa budget?

---

## 6. Timeline (today: Fri 11 Dec 2026)

| When | What |
|---|---|
| Dec 11–13 | You: send photos and pet info (checklist below) |
| Dec 12–15 | Build: project skeleton, map, passcode, save system, stations 1–4 |
| Dec 15–17 | Build: stations 5–9, reveal, sounds, polish |
| Dec 17–19 | **You playtest the whole thing on your phone** (I test in Pixel emulation) (ideally someone who doesn't know the games). Tune difficulty and timing |
| Dec 20–22 | Fixes, final art polish, deploy to the final URL, test on mobile data |
| Dec 24 | Send her the link (she's **9–10 h ahead**, so Christmas morning in Australia is Christmas Eve night for you) |

It is tight but realistic. Biggest risk: assets arriving late, especially clean pet photos.

---

## 7. What I need from you

### Photos (phone photos are fine; the higher-res the better)
For **each of the 11 pets**:
- 1–2 photos with the **face clearly visible, looking roughly at the camera**, good light, nothing covering the head. A plain background helps but isn't required (I'll cut them out).
- **Dolores additionally:** a **side profile** (for flying) and the funniest/fattest full-body shot.
- **Aussie additionally:** a running or side shot, if you have one.
- **Both goldens:** a full-body side shot each.

Places and people:
- **Neusiedlzeile 62:** the front of the house (for the final station and reveal), plus ideally the living room / Christmas tree.
- **1 photo per station place** for the "postcards" (or I'll draw them).
- **1 family photo** for the sliding puzzle (square-ish works best).
- Optional: a photo of Stephi (avatar head on the map), a photo of you (for the final message), and recordings of the pets meowing or barking.

### Info
- Each pet: **name, species/colour, one personality trait or funny fact** (e.g. "steals socks", "afraid of the hoover").
- Your personal message for the end screen.

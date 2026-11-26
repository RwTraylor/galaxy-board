# SKYPIN — a living pinball table

Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026, Category 3 (event mini game).
Phase 1: playable core. Web-native, single-page HTML5 Canvas + vanilla
JavaScript, **zero dependencies, no build step, no network calls at runtime**.

**Play it:** https://rwtraylor.github.io/galaxy-board/
**Repo:** https://github.com/RwTraylor/galaxy-board
**Demo video:** [demo/galaxy-board-demo.mp4](demo/galaxy-board-demo.mp4) (81.9s, H.264 High, yuv420p, avc1, faststart)
The concept art IS the table: the v2 board image is the playfield
background (pre-rendered once at load, blitted per frame), with the ship,
bumper flashes, black-hole swirl, slime animation, chevrons, and flipper
wings drawn live on top of it. Sound is WebAudio synth effects plus a
quiet background synth loop (pad + bass, 100 BPM) with a mute toggle
(HUD speaker button or M key).

Theme: **1990s arcade — aliens vs black holes vs spaceships.**
The ball is a tiny spaceship. Bumpers are alien faces. Lanes are warp gates
(G-A-L). Flippers are energy deflector wings. The storm (Phase 2) is a
black hole. Chunky pixel type, neon on black, starfield, scanlines.

## Run it

```bash
python3 -m http.server
# open http://localhost:8000/ — or just double-click index.html
```

## How to play

- **Touch / mouse:** tap or click the left / right half of the table to flip.
  On touch devices there are also two big flipper pads under the table.
- **Keyboard:** Left / Right arrows, A / D, or Z / M. Enter / Space to start.
- **Goal:** 60-second rounds, 3 ships. Score on bumpers (100), slingshots
  (50), warp-gate lanes (150, 300 when hot), ramps (500). Rapid hits chain
  a combo up to x5. Light all three lanes (G-A-L) to arm the mothership
  shot — hit the open mothership ramp for the +2,500 jackpot.
- **Table layout v3 (the art IS the table):** the v2 board image
  (`assets/table-bg.webp`, 1184×2096) is drawn cover-fit into the
  480:800 stage, and every physics element is aligned to the art —
  G-A-L warp lanes in the art's top portals (drop targets between
  them), four bumpers on the art heads (teal planet, yellow planet,
  big green alien center, pink orb), the yellow-diamond standup, ramp
  mouths ("3,000 WHEN LIT" left, "5,000 WARP" right, purple arrow),
  a warp corridor of green chevrons feeding the black hole (printed
  center anchor with a live swirl overlay; gravity is Phase 2), the
  Slime Lake lower center, slingshots, and flippers at the bottom.
  Garbled baked-in words are covered by clean plates in the
  pre-rendered background ("3,000 COSMIC", "5,000 POINTS",
  "SPECIAL WHEN LIT"); the bottom price plate is covered — the game is
  free. Outlane kickers labeled "ADVANCE BONUS" / "SPECIAL WHEN LIT",
  and a SHOOT AGAIN circle between the flippers that flips to "SAVED!"
  when the lake rescues a ship. The apron strip under the table carries
  an instructions plate, a star / ringed-planet emblem, and a coin slot —
  **no words, and the game name appears nowhere on the table art**
  (it lives in the marquee and the menu title only). Printed labels use
  only the doc's approved words: ADVANCE BONUS, SPECIAL WHEN LIT,
  3,000 WHEN LIT, 5,000 WARP, SLIME LAKE, WARP 1/2/3, SHOOT AGAIN,
  3,000 COSMIC, 5,000 POINTS. The shift glide is small on purpose
  (±10–12px) so the live flash rings never detach from the static
  art faces.
- **The living table:** every 20 seconds the table shifts — bumpers glide to
  new anchor positions (announced 1 second ahead), ramps toggle open/closed,
  the hot lane rotates. A shift never fires while the ship is in the top
  third at speed.
- **Slime Lake:** a squishy green pit on the lower table. Fall in and the
  ship sinks, the slime stretches, and after ~0.5s it launches the ship back
  out with a splat — +250 points and a SPLAT! popup. It catches ships that
  would otherwise drain. Three lake hits in one round trigger **SLIME TIME**
  (10s, all bumpers pay double).
- **Attract mode:** on the menu screen the table plays itself — auto-flippers,
  ghost ship — until you tap to start.

## Responsive layout — one page, three postures

Detected automatically (screen width + touch vs mouse):

- **Phone portrait (< 600px):** the table fills the screen vertically, no
  scrolling; flippers at the bottom under your thumbs (table halves + big
  flipper pads); score/timer at the top.
- **Tablet (600–1024px):** bigger table, two-thumb play, bracket screen
  readable from a few feet away.
- **Computer (≥ 1024px):** mouse click halves + arrow keys / Z-M fallback;
  full table with more detail.

The sizing is a pure function (`fitSize` in game.js) that preserves the
table's 480:800 aspect inside whatever box the stage gets — tested in node
at phone (390×844), tablet (820×1180) and desktop (1440×900) widths.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell: marquee, HUD, stage, overlays, apron strip, flipper pads |
| `style.css` | 1990s arcade cabinet styling, apron plates, responsive flex layout |
| `game.js` | Everything: physics engine, living table, Slime Lake, rendering, input, SFX, leaderboard |
| `assets/table-bg.webp` | The v2 concept board art — the playfield background |
| `build-single.py` | Builds `galaxy-board-play.html` (inlines CSS + JS, embeds the art as base64) |
| `galaxy-board-play.html` | Single self-contained file — open it anywhere, no server needed |
| `test/test-physics.js` | Headless node smoke tests (see below) |
| `test/test-phase2.js` | Phase 2 headless tests: SCOREBREAK, storm, jackpot, challenge, champion, QR (43 assertions) |
| `README.md` | This file |

## Verification (proof, not promises)

```bash
node --check game.js            # syntax
node test/test-physics.js       # 40 headless assertions
node test/test-phase2.js        # 43 headless assertions (Phase 2)
node /tmp/draw-smoke.js         # 40 rendered frames incl. attract mode + Mission Card render with QR
python3 build-single.py         # regenerate galaxy-board-play.html
grep -c http galaxy-board-play.html   # 0 — zero external URLs
```

What the tests cover: 10,000-step chaotic play (ball stays in bounds, no
NaN, score finite); directed bumper / lane / slingshot / flipper collision
checks; shift fires on schedule and advances bumper anchors; drain → next
ship serves, 3rd drain ends the round; a full 60-second round scores;
Slime Lake catch → sink → launch (+250), three hits trigger SLIME TIME,
bumpers pay double during it; `fitSize` keeps the 480:800 aspect at phone /
tablet / desktop stage sizes; posture detection at the 600/1024 boundaries.
Phase 2: SCOREBREAK triggers once on crossing the champion score (15s,
double points, early black hole, mothership +5,000); storm starts at 20s
left, pulls toward the hole, ends after 10s; hot lane pays base 900 in the
storm; all lanes lit arms the +2,500 mothership jackpot (no +1,000) and a
shift cannot close the armed ramp; `parseChallenge` parsing; champion
pass-the-crown logic; QR matrix finder patterns + quiet zone.

What the tests cover: 10,000-step chaotic play (ball stays in bounds, no
NaN, score finite); directed bumper / lane / slingshot / flipper collision
checks; shift fires on schedule and advances bumper anchors; drain → next
ship serves, 3rd drain ends the round; a full 60-second round scores;
Slime Lake catch → sink → launch (+250), three hits trigger SLIME TIME,
bumpers pay double during it; `fitSize` keeps the 480:800 aspect at phone /
tablet / desktop stage sizes; posture detection at the 600/1024 boundaries.

Also verified: all three files serve HTTP 200 from `python3 -m http.server`,
and the source contains **no external URLs** — no fonts, no assets, no
network calls at runtime. The single-file build embeds the table art as a
base64 data URI inside the file (it travels with it); the multi-file
version loads `assets/table-bg.webp` from the same folder.

Known bug found and fixed by the tests (2026-11-26): the flipper tip moves
~17px per physics tick — wider than the ball — so a fast flipper tunneled
straight through a resting ball. The flipper collision now checks 4
substeps across the swept arc. A second, subtler tunnel was found the same
day: at 120 Hz a 1300 px/s ball could jump a wall line in one tick and get
resolved out the wrong side, escaping the table. The fixed step is now
240 Hz, so the ball moves at most 5.4px per tick — less than its own radius
— which makes tunneling geometrically impossible. A second bug found during
the responsive pass: the menu/game-over overlays sit on top of the canvas
and swallowed all taps, so "TAP TO START" did nothing — the overlays now
start the round themselves.

**Not verified:** fun, feel, or playability on a real device — only
Ricket's eyes and thumbs can do that. The flipper feel, lake forgiveness,
and outlane width are the three things to judge first.

## Phase 2 — BUILT 2026-11-26 (verified, see above)

- **SCOREBREAK + Champion Mode:** beating the champion score mid-round
  triggers 15s of double points, early black hole, triple event-horizon
  lane (base 900), mothership shot +5,000, NEW CHAMPION flash, gold table
  glow and gold Mission Card. Champion persists in localStorage
  (`galaxyBoardChampion`); the next round the champion defends in Champion
  Mode — golden ship, 15s shifts, 1.5x black-hole pull, x1.25 payouts.
  The attract screen advertises the champion to beat.
- **Tournament mode:** SOLO / TOURNAMENT on the menu; setup for 2–8
  players with 3-letter arcade tags (auto-uppercase, A-Z 0-9) and QUICK
  TOURNAMENT vs BRACKET formats; live bracket/standings screen between
  rounds with a 5s countdown to the next player; Bracket sends the top 2
  to one final round each. Winners are crowned Champion and written to
  tournament history (last 5, `galaxyBoardTournaments`).
- **Black hole (0:40):** opens at 20s left, pulls ~600 px/s² (900 in
  Champion Mode) for 10s, swirl speeds up, low thud; no banner text.
- **Mothership jackpot:** all lanes lit arms the shot (the +1,000 warp
  bonus is gone) — mothership ramp forced open with a gold beacon until
  hit; the shot pays +2,500, and a shift cannot close the armed ramp.
- **Mission Card + QR:** the game-over overlay is now the Mission Card
  (score, best combo, jackpots, motherships, rank vs top 5, champion tag,
  gold when the round broke the champion score) with a QR code to
  `https://rwtraylor.github.io/galaxy-board/?challenge=<score>`; opening
  the game with `?challenge=N` shows a CHALLENGE: BEAT N banner and a
  win/lose line on the card. QR uses the vendored qrcode-generator 1.4.4
  (MIT), cleaned of all URLs and inlined into game.js.
- **Debug hook:** `window.__gb = { sim(), startRound, startTournamentRound, tourney() }`
  for headless demo-video capture; browser-only, no UI, no network.

## Remaining (not Phase 2)

- **Tuning:** flipper feel, lake forgiveness, outlane width — from real play.
- **Devpost submission** (deadline Jan 12, 2027, 1:00 PM CT). Demo video,
  repo, and write-up are done (see above). Ricket's touches only: final
  review, submit tap.

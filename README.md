<p align="center"><img src="assets/brand/spacelys-logo-light.png" width="320" alt="Spacelys"></p>

# SKYPIN — a living pinball table

**A Spacelys game.** Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026, Category 3 (event mini game).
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
| `test/test-phase2.js` | Phase 2 headless tests: SCOREBREAK, storm, jackpot, challenge, champion, QR (49 assertions) |
| `test/test-phase3.js` | Phase 3 headless tests: bigger ball, multiball, black-hole event (27 assertions) |
| `test/test-phase3-1.js` | Phase 3.1 headless tests: 2.5x comet ball, sparkles, music pattern (16 assertions) |
| `test/test-stall.js` | Stall tests: the five hunt-found spots, the anti-stall kick, the safety-net nudge (9 assertions) |
| `test/test-stall-topright.js` | Top-right pocket tests: position-net rescue + player NUDGE (16 assertions) |
| `test/stall-hunt.js` | Stall-hunt soak: grid + targeted probes + multiball chaos + storm grid; speed + position-trap detection; prints every stall found (diagnostic) |
| `test/repro-topright.js` | Repro for the top-right pocket: drops the ball at the pocket spots and reports whether it stays parked (diagnostic) |
| `test/audio-probe.js` | Real headless-browser audio capture: records the actual WebAudio mix via MediaRecorder |
| `test/audio-analyze.js` | Decodes a probe recording and reports RMS + per-frequency energy per second |
| `test/draw-smoke.js` | Headless Chromium draw smoke: attract mode, black-hole event + multiball, player-nudge pocket rescue, Mission Card render |
| `test/parallax-motion.js` | Four-plane depth verification: gated camera follow + tilt dead zone — stillness sweep (ball in the lower two-thirds moves nothing), ball-bottom vs ball-top frame pair (per-layer offsets + rates), attract gating, synthetic tilt dead zone + clamp + TILT OFF toggle, edge-exposure probe; encodes the still-play + camera-engage + tilt-dead-zone clips |
| `README.md` | This file |

## Verification (proof, not promises)

```bash
node --check game.js            # syntax
node test/test-physics.js       # 40 headless assertions
node test/test-phase2.js        # 49 headless assertions (Phase 2)
node test/test-phase3.js        # 27 headless assertions (Phase 3)
node test/test-phase3-1.js      # 16 headless assertions (Phase 3.1: comet ball + music pattern)
node test/test-stall.js         # 9 headless assertions (stall fix: five spots, kick, nudge)
node test/test-stall-topright.js # 16 headless assertions (top-right pocket rescue + player NUDGE)
node test/stall-hunt.js         # stall-hunt soak (diagnostic: prints any stall found)
node test/draw-smoke.js         # headless Chromium: attract mode, black-hole event + multiball, player-nudge rescue, Mission Card render
node test/parallax-motion.js     # four-plane depth: no-sway, frame pair, attract ratios, tilt clamp + toggle, edge probe, clips
node test/audio-probe.js --seconds 12 --out /tmp/audio-probe.webm   # real-audio capture of the mix
node test/audio-analyze.js /tmp/audio-probe.webm                     # RMS + per-frequency energy per second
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
Phase 3: bigger ball (radius 11) threads both outlane gaps and the drain
channel; a ball in the hole's core triggers the event (swallow → flat
+1,000 → 10s payout window → spit-back alive, never a drain); cooldown
blocks an instant re-trigger and allows one after it expires; the event
launches multiball (3 ships live, counted in stats); draining one ship
keeps the round going, draining the primary during multiball neither ends
nor serves, the last drain serves the next ball, timer expiry ends the
round; bumpers pay double and the hot lane pays triple during the event
window. The draw smoke drives the real build in headless Chromium:
attract mode, the black-hole event with multiball, and the Mission Card
with its MULTIBALL line — no page exceptions. The audio probe records
the real WebAudio mix in headless Chromium and the analyzer proves the
music is present in it.
Phase 3.1: the 27.5px ball fits the drain gap (62px) and never wedges
in the outlane mouths; multiball serve spots are clear of each other
and of the primary serve; a fast ball sheds twinkling star sparkles
and the particle pool stays capped at 200; the music loop is 32
eighth-note steps at 100 BPM, the arp plays every step on a chord tone
one octave up (349–784 Hz), the bass pulses root then root an octave
up every 8th step.
Stall fix: the five hunt-found spots (right/left wall + closed ramp,
planet top, both ramp tops) never hold the ball; a slow ball touching
a closed ramp leaves at 320 px/s; the safety net fires on a ball held
still for ~1s and never fires on a ball cradled on a flipper; the
stall-hunt soak re-run finds 0 stalls.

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

## Phase 3 — BUILT 2026-11-26 (verified, see above)

Real players tested it — "it's a hit" — and asked for three things:

- **Bigger ball:** radius 8 → 11 (+37%), ship sprite 56 → 76px, flame
  and glow scaled with it. Outlane gaps widened (20 → 26px between the
  funnel ends) so the bigger ball still threads them; the 240 Hz step
  still guarantees no tunneling (5.4px per tick < 11px radius).
- **Multiball:** the black-hole event launches 2 extra ships (3 in play).
  Balls drain individually; the round continues while any ship is live,
  and the next ball only serves when the table is empty. Rounds stay
  60 seconds — the game lasts longer because balls survive longer and
  there are three of them. HUD shows ● for ships in play and ▲ for
  ships in reserve; the Mission Card reports MULTIBALL xN.
- **Black-hole event:** a ball that reaches the hole's core is swallowed
  — it spirals into the center while the board dims, the portal ring
  opens, the swirl intensifies, and the screen shakes. Then the event
  pays out: flat +1,000, event-horizon lane triple and ALL bumpers
  double for 10s, and multiball launches. The swallowed ball is always
  spat back out through the warp corridor (downward, lake-immune) — the
  hole never drains. 10s cooldown between events. The 0:40 storm still
  works and can trigger the event; a direct hit outside the storm can
  too. New SFX: hole-open sweep, payout chime, multiball blips.

## Phase 3.1 — BUILT 2026-11-26 (verified, see above)

Ricket played the Phase 3 build and asked for three things:

- **The comet ball (2.5x bigger):** he meant two-to-three *times* bigger,
  not two-thirds — radius 11 → 27.5 (55px across), ship sprite 76 →
  190px, flame and glow scaled with it. The table re-tuned around it:
  flipper pivots moved outward so the drain gap (62px) is wider than
  the ball; the outlane mouths are now narrower than the ball on purpose
  (it bridges them and rolls on to the flipper instead of draining —
  fewer cheap drains, never a wedge); multiball serve spots spread
  84px apart. The 240 Hz step still guarantees no tunneling
  (5.4px per tick < 27.5px radius). The ball wears a bright highlight
  ring with a specular arc and sheds a sparkling comet tail — twinkling
  4-point star particles, capped with the rest of the particle pool
  (200) so it holds 60fps on a phone.
- **Music fix:** the background track was not playing on his phone. The
  scheduler always ran — the bug was level, not scheduling: pad 0.02
  and bass 0.05 gave a mix of about −32 dBFS with the bass below
  130 Hz, a whisper on a phone speaker. Proved with a real
  headless-browser audio capture (`test/audio-probe.js` +
  `test/audio-analyze.js`), then fixed: pad 0.06, bass 0.10 as a
  driving 8th-note pulse, plus a new 8th-note arp layer (chord tones
  one octave up, 349–784 Hz — the band a phone speaker actually
  plays). Post-fix capture: mix −24 to −29 dBFS, pad energy 3x,
  50 arp oscillators scheduled in 12s. A scheduler catch-up guard
  resyncs the loop after the tab is backgrounded instead of firing a
  burst of past-due notes. Mute (M key + HUD speaker button, one mute
  for all audio, persisted) still works. Round timer, multiball rules,
  and the black-hole event are unchanged.

## Stall fix — BUILT 2026-11-26 (verified, see above)

Ricket played the Phase 3.1 build and reported: "The ball is getting
stuck." A headless stall hunt (`test/stall-hunt.js` — 4,200 grid trials
plus targeted probes plus multiball chaos) found the 2.5x ball parking
in exactly five spots, every one a circular blocker with no
minimum-speed kick (bumpers and slingshots have the kick and never
stalled): the right wall + closed mothership ramp (70 stalls), the left
wall + closed warp ramp (10), balanced on top of the planet (2), and
balanced on top of each closed ramp (1 each). The funnel V, outlane
gap, bumper pockets, and flipper V were all probed and do not stall.
Fix: closed ramps and the planet now carry the same anti-stall kick
bumpers have — minimum 320 px/s outward on contact, with the kick
mirrored off a side wall the ball is wedged against so it carries the
ball back into play instead of ricocheting, plus a small center-ward
push so a ball can never balance on a circle's apex. Backup: a stall
safety net — a ball nearly still for ~1s outside a legal rest state
gets a downward, center-ward nudge; it never fires on a ball cradled
on a flipper. Re-running the hunt after the fix: **0 stalls**.
New tests: `test/test-stall.js` (9 assertions — the five spots fail on
the old code at the exact coordinates the hunt found, pass on the
fixed code). Ball stays 27.5px; round timer, multiball, and the
black-hole event are unchanged.

## Ball resize — BUILT 2026-11-26 (verified, see above)

Ricket played the 2.5x ball and said: "Make it smaller by a 3rd."
Radius 27.5 → **18.3** (27.5 × 2/3). Ship sprite, flame, glow,
highlight ring, and comet tail all scaled by 2/3 with it. Flipper
pivots back to 150/330 — drain gap ~48px, about 1.3x the ~37px ball.
Outlane mouths widened to ~39px, just wider than the ball: a ball
centered on the gap threads it and drains, a ball rolling along the
wall bridges to the flipper — an outlane soak measured 29% drains,
44% bridged to the flipper. The stall fix (anti-stall kick +
safety-net nudge) is unchanged; the full stall hunt re-run at the new
size found **0 stalls**. Tests updated: phase3-1 (16) and stall (9)
now assert the 18.3px ball and the new clearances.

## Top-right pocket + player NUDGE — BUILT 2026-11-26 (verified, see above)

Ricket sent a screenshot: the ball parked at the top-right, by the
mothership ramp, while BLACK HOLE EVENT counted down. The first stall
fix had missed it — the old hunt only checked for a ball sitting
nearly still, and this ball keeps its speed up: it pogoes in a pocket
bounded by the planet (372,165), bumper 4 (403,211), the top arc, and
the right wall, the bumper kick feeding the rattle. Repro
(`test/repro-topright.js`): every spot near the pocket ended in a
10-second timeout inside a ~30px box, zero nudges. Two things were
wrong: the rescue impulse and the detector. A sideways shove fails —
the planet reflects it straight back into the pocket (1/5 spots
freed); the escape has to go UP, over the planet, so the rescue jolt
is now a sharp upward launch with a center-ward bias (vy −700, vx
±200 toward the middle — 5/5 spots freed). And the position net's
anchor now uses a 100×100 box, not a 50px radius, because the rattle
spans ~35×60px and the radius measure kept resetting. The hunt
(`test/stall-hunt.js`) now detects position traps too and runs the
grid with the black-hole storm pulling: **0 stalls, 0 trapped**
across all four phases. Ricket also asked for a way to free the ball
himself, so there is now a **NUDGE** button on the phone layout
(between the flip pads) and the **N** key on computer: one tap jolts
every live ball with the same rescue jolt (a swallowed ball is
exempt), with a ~3s cooldown shown by the button dimming. No tilt
penalty — it is a rescue, not a punishment. It works in every state,
including during the black-hole event. New tests:
`test/test-stall-topright.js` (16 assertions — the pocket spots, the
cooldown, the swallowed-ball exemption, multiball, the event), and the
draw smoke now parks a ball in the pocket in the real build and
verifies the nudge frees it. Ball stays 18.3px; round timer,
multiball, and the black-hole event are unchanged.

## Remaining (not Phase 2)

- **Tuning:** flipper feel, lake forgiveness — from real play.
- **Devpost submission** (deadline Jan 12, 2027, 1:00 PM CT). Demo video,
  repo, and write-up are done (see above). Ricket's touches only: final
  review, submit tap.

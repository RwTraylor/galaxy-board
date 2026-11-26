# SKYPIN — methodology

Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026, Category 3 (event mini
game). A living pinball table: the table itself is the opponent — bumpers
migrate, ramps open and close, and a black hole wakes up at 0:40.

**Play it:** https://rwtraylor.github.io/galaxy-board/
**Demo video:** [demo/galaxy-board-demo.mp4](demo/galaxy-board-demo.mp4) (81.9s)
**Submission deadline:** Jan 12, 2027, 1:00 PM CT

## Stack

- HTML5 Canvas + vanilla JavaScript, **zero dependencies, no build step,
  no runtime network calls**. Built in JetBrains WebStorm with an
  AI-assisted workflow (see `AI_SHOWCASE.md`).
- Sound: WebAudio-synthesized SFX plus a quiet background synth loop (100 BPM, Am–F–C–G pad + bass pulse) under the effects, with a mute toggle. No audio files.
- The concept board image is the playfield background
  (`assets/table-bg.webp`), pre-rendered once at load and blitted per
  frame; the ship, bumper flashes, black-hole swirl, slime animation,
  chevrons, and flipper wings are drawn live on top.
- `build-single.py` inlines CSS + JS and embeds the art as base64 into
  `galaxy-board-play.html` — one self-contained file, openable anywhere.

## Architecture

`game.js` is split into two layers:

1. **The pure simulation** (`createSim` / `stepSim`) — table definition,
   physics, scoring, shifts, lake, storm, SCOREBREAK, jackpot. No DOM,
   no canvas, no audio. It runs in node, which is what makes it testable.
2. **The browser layer** — rendering, input, sound, HUD, overlays,
   leaderboard, tournament flow, Mission Card + QR. Runs only in a
   browser, behind the `isBrowser` guard.

### Physics

Custom 2D engine: circle-vs-line-segment walls, circle-vs-circle bumpers,
flipper as a rotating segment with contact-point velocity. Fixed 240 Hz
timestep — at max ball speed (1300 px/s) the ball moves 5.4 px per tick,
less than its own radius, so tunneling is geometrically impossible.
The flipper tip moves ~17 px per tick, so flipper collision runs in
4 substeps across the swept arc.

### The living table

Every 20 seconds (15 in Champion Mode) the table shifts: bumpers glide to
new anchors, ramps toggle open/closed, the hot lane rotates. Every shift
is announced 1 second ahead, and never fires while the ship is in the top
third at speed — the table is a rival, never a cheat.

### Systems

- **Warp lanes (G-A-L):** lighting all three arms the mothership shot.
  Hitting the open mothership ramp pays the **+2,500 jackpot**.
- **Slime Lake:** catches ships that would drain, launches them back
  with a splat (+250). Three lake hits in a round trigger **SLIME TIME**
  (10s, bumpers pay double).
- **Black hole (0:40):** 10 seconds of sideways gravity pull toward the
  table center; the hot lane becomes the event-horizon lane at triple
  value.
- **SCOREBREAK:** beating the stored champion score mid-round triggers
  15s of gold overdrive — double points, early black hole, triple
  event-horizon lane, and the mothership appears for a **+5,000** shot.
  The champion persists in localStorage; the defending champion's next
  round starts in Champion Mode (golden ship, faster shifts, stronger
  pull, bigger payouts). The crown passes when someone beats it.
- **Tournament mode:** hotseat bracket for 2–8 players on one device,
  3-letter arcade tags, Quick Tournament and Bracket (top 2 play a
  final) formats, live standings screen, tournament history.
- **Mission Card + QR:** the end card shows score, best combo, jackpots,
  motherships, and rank, with a QR code generated fully offline
  (vendored qrcode-generator 1.4.4, MIT) encoding the demo URL plus
  `?challenge=<score>`. Scanning it opens the game with that score as
  the target to beat.

## Platforms

One link, one codebase, three postures detected automatically: phone
portrait (one-handed, tap halves to flip), tablet (the booth platform,
bracket readable from a few feet away), computer (mouse halves + arrow
keys / Z–M). Same table, same rules, same 60-second rounds everywhere;
scores save locally per device.

## Verification (proof, not promises)

```bash
node --check game.js                 # syntax OK
node test/test-physics.js            # 40 assertions, ALL PASSED
node test/test-phase2.js             # 49 assertions, ALL PASSED
node test/test-phase3.js             # 27 assertions, ALL PASSED (Phase 3: bigger ball, multiball, black-hole event)
node test/test-phase3-1.js           # 16 assertions, ALL PASSED (Phase 3.1: 2.5x comet ball + music fix and drive)
node test/test-stall.js              # 9 assertions, ALL PASSED (stall fix: five hunt-found spots, anti-stall kick, safety-net nudge)
node test/test-stall-topright.js      # 16 assertions, ALL PASSED (top-right pocket rescue + player NUDGE)
node test/stall-hunt.js              # stall-hunt soak, 0 stalls and 0 trapped after the fix (was 84 stalls before the first fix)
node test/draw-smoke.js              # headless Chromium: attract mode, black-hole event + multiball, player-nudge pocket rescue, Mission Card render
python3 build-single.py              # regenerate galaxy-board-play.html
grep -c http galaxy-board-play.html  # 0 — zero external URLs
```

- QR round-trip verified offline: the inlined encoder's output decodes
  (jsqr) to exactly `https://rwtraylor.github.io/galaxy-board/?challenge=12500`.
- Demo video captured in headless Chromium (real gameplay, staged
  moments via a debug hook) and verified with ffprobe: H.264, High
  profile, yuv420p, avc1 tag, faststart, 81.9s, 480×900, 30fps.
- What is NOT verified by any of the above: fun and feel on a real
  device — that is Ricket's eyes and thumbs.

## Run it

```bash
python3 -m http.server
# open http://localhost:8000/ — or just double-click galaxy-board-play.html
```

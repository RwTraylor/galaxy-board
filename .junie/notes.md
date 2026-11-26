# Junie work notes — Galaxy Board

Session log of AI-assisted builds in this WebStorm project. Ricket directed
every creative decision; the AI agent implemented and verified.

## Phase 1 — playable table (Nov 26, 2026)

- Custom 2D physics engine (circle-vs-segment, gravity, flipper torque,
  bumper bounce), 240 Hz fixed step. No library.
- Flippers, alien bumpers, slingshots, 3 warp lanes (G-A-L), 2 ramps,
  outlanes + drain, 3 ships per 60s round, living-table shift every 20s,
  Slime Lake + SLIME TIME, attract mode, local top-5 leaderboard.
- Bugs the tests caught: flipper tunneling (fixed with 4-substep swept
  collision), wall tunneling at 120 Hz (fixed with the 240 Hz step),
  overlay taps swallowed (overlays now start the round).
- Verification: `node test/test-physics.js` — 40 assertions, all passed.

## Layout v2 — classic playfield placement (Nov 26, 2026)

- Table reworked to follow a classic pinball playfield's placement,
  reskinned to the aliens vs black holes vs spaceships theme.
- Bumpers 3 → 4 in the reference triangle; ringed-planet standup;
  warp-gate ramp ("3,000 WHEN LIT") and mothership ramp ("5,000 WARP");
  center warp corridor feeding the black hole; SHOOT AGAIN circle.

## Art-as-table pass (Nov 26, 2026)

- The concept board image became the playfield background
  (`assets/table-bg.webp`), pre-rendered once and blitted per frame.
- Physics re-aligned to the art's elements; garbled baked-in words
  covered with clean plates in approved vocabulary; the 50c price plate
  blacked out (the game is free). Ricket's call: the name never prints
  on the table art.

## Phase 2 — systems (Nov 26, 2026)

- SCOREBREAK + Champion Mode (15s gold overdrive, double points, early
  black hole, triple event-horizon lane, mothership +5,000, champion
  persists in localStorage, Champion Mode next round: golden ship,
  15s shifts, 1.5x pull, x1.25 payouts).
- Tournament mode (hotseat bracket 2–8 players, 3-letter tags, Quick
  and Bracket formats, live standings screen, tournament history).
- Black-hole storm at 0:40 (10s gravity pull, triple-value hot lane).
- Mothership jackpot (all lanes lit arms the shot, +2,500; replaces the
  +1,000 warp-bonus placeholder).
- Mission Card + offline QR (vendored qrcode-generator 1.4.4, MIT;
  QR encodes the GitHub Pages demo URL + `?challenge=<score>`).
- Verification: 40/40 Phase 1 tests untouched, 43 new Phase 2
  assertions all passed, headless draw smoke incl. Mission Card + QR,
  QR round-trip decoded offline with jsqr, demo video captured in
  headless Chromium and ffprobe-verified (H.264 High, yuv420p, avc1,
  faststart, 78.7s).

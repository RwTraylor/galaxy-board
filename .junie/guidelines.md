# Junie guidelines — Galaxy Board

How the AI assistant (Junie) works on this project. These are the standing
rules for every task in this repo; Ricket set them, Junie follows them.

## The spec is the concept doc

`galaxy-board-concept-2026-11-26.md` (kept outside the repo, in the project
notes) is the source of truth. Build only what it describes. Never invent a
mechanic, a label, or a payout. If the doc and a good idea disagree, the doc
wins and the idea waits for Ricket's call.

## One change per build

One feature per pass, verified before the next starts. Never stack fixes.
Nothing is reported as progress until it is verified — by tests first, then
by Ricket's own eyes on a real device.

## Proof, not promises

Every change must pass before it counts:

```bash
node --check game.js            # syntax
node test/test-physics.js       # 40 assertions, all must pass
node test/test-phase2.js        # Phase 2 assertions, all must pass
node /tmp/draw-smoke.js         # 40+ rendered frames incl. attract mode
python3 build-single.py         # regenerate the single-file build
grep -c http galaxy-board-play.html   # must be 0
```

New behavior gets new tests in `test/` — never edit the existing 40
assertions in `test-physics.js` to make them pass. If a test fails, the
code is wrong, not the test (unless coordinates legitimately moved).

## Hard constraints

- **No music anywhere.** WebAudio synth effects only.
- **The game name never appears on the table art.** It lives in the
  marquee, the menu title, and the page title only.
- **Labels only from the approved vocabulary** in the concept doc
  (ADVANCE BONUS, SPECIAL WHEN LIT, 3,000 COSMIC, 5,000 POINTS,
  SLIME LAKE, WARP 1/2/3, SHOOT AGAIN, G/A/L, and the dynamic event
  words SPLAT!, SLIME TIME, TABLE SHIFT, SAVED!, WARP BONUS,
  SCOREBREAK, CHAMPION, MISSION CARD). No invented words.
- **Zero dependencies, zero runtime network calls.** The single-file
  build (`galaxy-board-play.html`) is self-contained; the table art is
  embedded as base64.
- **Keep the art-as-table alignment.** Physics coordinates are measured
  from the board image (`assets/table-bg.webp`). If art changes, the
  coordinates move with it — and the tests prove it.
- **60fps on a phone is a hard requirement.** Pre-render sprites, blit
  per frame, no per-frame `shadowBlur` or gradient creation in the
  frame loop beyond what already exists.
- **Fairness is the design.** Every table shift is announced a beat
  ahead; no shift fires while the ship is in the top third at speed.

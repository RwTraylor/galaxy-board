# AI workflow story — SKYPIN

*How WebStorm + an AI assistant built this game, and who decided what.
Written for the Cloud9 x JetBrains "Best AI-Powered Workflow Story"
bonus prize.*

## The setup

SKYPIN was built in **JetBrains WebStorm**, in a project configured
for **Junie** (`.idea/` project files and `.junie/guidelines.md` +
`.junie/notes.md` are committed in this repo). The work itself was done by
an AI coding agent working inside that WebStorm project, in a tight loop
with the human — Ricket — who directed everything creative and verified
everything playable.

## Who decided what

**Ricket decided (all creative direction, all approvals):**

- The game itself: a living pinball table, Category 3, after four other
  concepts were proposed and rejected (Beatline, Reroute, Skyhook,
  Current — each killed with a reason, not a shrug).
- The theme: aliens vs black holes vs spaceships, 1990s arcade style.
- The name: the game is SKYPIN. "Galaxy Board" is the board style (the 1990s arcade board aesthetic), never the title.
- The systems: SCOREBREAK, the Slime Lake, tournament mode, the
  platforms requirement ("it makes a difference, so do that well").
- The hard rules: **no music anywhere** (SFX only), the game name never
  prints on the table art, and the table must be fair — every shift
  announced, never while the ship is at speed up top.
- The art direction: the concept board image *is* the table. When the
  first code-drawn table came back "too simple… doesn't look at all
  alike," he sent it back and the art became the background.
- The final call on everything playable: only his eyes and thumbs count.

**The AI built (implementation + verification):**

- The custom physics engine, the living-table systems, the tournament
  flow, the Mission Card + offline QR, the responsive layout — all in
  `game.js`, zero dependencies.
- The verification loop: node physics tests (40 Phase 1 + 43 Phase 2
  assertions), headless render smoke tests, the single-file build, the
  QR round-trip decode, and the demo-video capture in headless Chromium.
- The submission package: this repo, the methodology write-up, and the
  demo video file.

## The workflow, step by step

1. **Spec first.** The concept doc was written before any code, from a
   winning-patterns analysis of the 2025 edition (booth-first design,
   competition structure, sponsor-theme fit, completeness over
   cleverness). Every feature traces to a line in that doc.
2. **One change per build.** Each pass did one thing — playable table,
   then classic playfield layout, then art-as-table, then Phase 2
   systems — and each pass was verified before the next started. Nothing
   was reported as progress until tests passed.
3. **The tests caught the real bugs.** Flipper tunneling (fixed with
   swept collision), wall tunneling at 120 Hz (fixed with the 240 Hz
   step), overlay taps swallowed (overlays now start the round). All
   three were found by headless tests, not by playing.
4. **The human loop stayed short.** Ricket's touches were approvals and
   direction only: concept picks, art verdicts, the registration, and
   the final submit tap. The machine did the hours.
5. **Proof, not promises.** Every claim in this repo is backed by a
   command you can re-run: the test files, the build script, the
   ffprobe-verified demo video. The one thing no automation can verify
   — fun on a real device — is explicitly marked as unverified, and
   left to Ricket.

## What Junie changed about the work

The `.junie/guidelines.md` in this repo is the standing brief the agent
worked under: spec-first, one change per build, verify before reporting,
and the hard constraints (no music, name off the art, approved labels
only, zero network calls, 60fps on a phone). It turned a one-day build
into a sequence of small, checkable steps — and it is why the 40
original physics assertions still pass untouched after Phase 2 landed
on top of them.

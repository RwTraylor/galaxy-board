/* SKYPIN — stall tests.
   The 2026-11-26 stall hunt (test/stall-hunt.js, 4,200 grid trials +
   targeted probes + multiball chaos) found the 2.5x ball parking in
   exactly five spots — every one a circular blocker with no minimum-
   speed kick (bumpers and slingshots have the kick and never stalled):
     (428.6, 319.4) right wall + closed mothership ramp — 70 stalls
     (51.5, 283.0)  left wall + closed warp ramp — 10 stalls
     (372.0, 111.5)  balanced on top of the planet — 2 stalls
     (59.0, 282.5)   balanced on top of the closed left ramp — 1 stall
     (384.0, 295.5)  balanced on top of the closed right ramp — 1 stall
   Fix: closed ramps and the planet now carry the same anti-stall kick
   bumpers have (min 320 px/s outward + a center-ward push off the apex),
   plus a stall safety-net nudge as backup. Each test below FAILS on the
   old code (the ball sits at the spot) and PASSES on the fixed code.
   Usage: node test/test-stall.js — exits non-zero on any failure. */
'use strict';

var g = require('../game.js');

var failures = 0;
var count = 0;
function check(name, cond, extra) {
  count++;
  if (cond) console.log('PASS  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}
function stepN(sim, n) {
  for (var i = 0; i < n; i++) g.stepSim(sim, {}, g.STEP);
}
function playingSim() {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.roundTime = 99999;   // no round end, no storm
  sim.shiftTimer = 99999;  // no living-table shift
  sim.stormDone = true;
  sim.championScore = 1e9; // no SCOREBREAK
  return sim;
}
function placeBall(sim, x, y, vx, vy) {
  sim.ball = { x: x, y: y, vx: vx || 0, vy: vy || 0, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 };
  sim.extraBalls = [];
}
function dist(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
/* A ball placed at a stall spot with zero speed must be gone within 3s:
   drained, caught/swallowed (legal, transient), or moved well clear. */
function freedFrom(sim, x, y) {
  stepN(sim, 720); // 3s at 240 Hz
  var b = sim.ball;
  if (!b.live) return { ok: true, why: 'drained' };
  var d = dist(b.x, b.y, x, y);
  if (d > 40) return { ok: true, why: 'moved ' + d.toFixed(0) + 'px' };
  if (b.caught || b.swallowed > 0) return { ok: true, why: 'held legally' };
  return { ok: false, why: 'still at (' + b.x.toFixed(1) + ', ' + b.y.toFixed(1) + ')' };
}

/* ---- wall + closed-ramp wedges ------------------------------------------ */
(function () {
  var sim = playingSim(); // default: right ramp closed, left open
  placeBall(sim, 428.5, 320, 0, 0);
  var r = freedFrom(sim, 428.5, 320);
  check('ball never parks in the right wall + closed ramp wedge', r.ok, r.why);
})();
(function () {
  var sim = playingSim();
  sim.ramps[0].open = false; sim.ramps[1].open = true; // left ramp closed
  placeBall(sim, 42.3, 285, 0, 0);
  var r = freedFrom(sim, 42.3, 285);
  check('ball never parks in the left wall + closed ramp wedge', r.ok, r.why);
})();

/* ---- balanced on top of a circular blocker ------------------------------ */
(function () {
  var sim = playingSim();
  placeBall(sim, 372, 120.5, 0, 0);
  var r = freedFrom(sim, 372, 120.5);
  check('ball never balances on top of the planet', r.ok, r.why);
})();
(function () {
  var sim = playingSim();
  sim.ramps[0].open = false; sim.ramps[1].open = true; // left ramp closed
  placeBall(sim, 59, 287.7, 0, 0);
  var r = freedFrom(sim, 59, 287.7);
  check('ball never balances on top of the closed left ramp', r.ok, r.why);
})();
(function () {
  var sim = playingSim(); // default: right ramp closed
  placeBall(sim, 384, 300.7, 0, 0);
  var r = freedFrom(sim, 384, 300.7);
  check('ball never balances on top of the closed right ramp', r.ok, r.why);
})();

/* ---- the kick itself: a slow ball touching a closed ramp leaves fast ---- */
(function () {
  var sim = playingSim();
  placeBall(sim, 428.5, 320, 0, 0);
  var maxSp = 0;
  for (var i = 0; i < 240; i++) { // 1s — the ball falls onto the ramp ~0.16s in
    g.stepSim(sim, {}, g.STEP);
    var b = sim.ball;
    if (!b.live) break;
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp > maxSp) maxSp = sp;
  }
  // the kick sets the outward speed to 320 on contact; a plain bounce
  // off the same ramp never tops ~250 in the first second
  check('closed-ramp contact kicks the ball away (min outward speed)', maxSp >= 300,
    'max speed in first second=' + maxSp.toFixed(0));
})();

/* ---- stall safety net: fires on a ball held still for ~1s --------------- */
(function () {
  var sim = playingSim();
  placeBall(sim, 240, 500, 0, 0); // open table, no colliders
  var nudged = false, nudgeVy = 0;
  for (var i = 0; i < 480 && !nudged; i++) { // up to 2s
    g.stepSim(sim, {}, g.STEP);
    if ((sim.stats.nudges || 0) > 0) { nudged = true; nudgeVy = sim.ball.vy; break; }
    // hold the ball still, simulating a wedge the physics cannot free
    sim.ball.x = 240; sim.ball.y = 500; sim.ball.vx = 0; sim.ball.vy = 0;
  }
  check('stall net fires on a ball held still for ~1s', nudged && nudgeVy >= 200,
    'nudges=' + (sim.stats.nudges || 0) + ' nudgeVy=' + nudgeVy.toFixed(0));
})();

/* ---- stall safety net: NEVER fires on a ball cradled on a flipper ------ */
(function () {
  var sim = playingSim();
  // ball center resting on the left flipper (midpoint + normal * BALL_R):
  // pivot (150,650), rest 0.56 rad, BALL_R 18.3 -> (192.8, 655.2)
  placeBall(sim, 192.8, 655.2, 0, 0);
  for (var i = 0; i < 480; i++) { // 2s, held still on the flipper
    g.stepSim(sim, {}, g.STEP);
    sim.ball.x = 192.8; sim.ball.y = 655.2; sim.ball.vx = 0; sim.ball.vy = 0;
  }
  check('stall net never fires on a ball cradled on a flipper', (sim.stats.nudges || 0) === 0,
    'nudges=' + (sim.stats.nudges || 0));
})();

/* ---- ball size: the resize (one third smaller than the 2.5x ball) ------ */
check('BALL_R is 18.3 (one third smaller than the 27.5px comet ball)', g.BALL_R === 18.3, 'BALL_R=' + g.BALL_R);

console.log('\n' + (count - failures) + '/' + count + ' stall assertions passed');
process.exit(failures ? 1 : 0);

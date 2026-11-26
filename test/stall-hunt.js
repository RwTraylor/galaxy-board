/* SKYPIN — stall hunt (diagnostic, not a pass/fail test).
   Spawns the ball at many positions/velocities, runs the real 240 Hz
   physics, and logs every spot where the ball sits nearly still for >1s
   while NOT in a legal rest state (cradled on a flipper, swallowed by the
   black hole, or sinking in the slime lake) — AND every spot where the
   ball keeps its speed up but never leaves a 50px box for >2s (a jitter
   trap: the top-right pocket held balls for 10s+ with speed above the
   stall threshold, so the speed check alone was blind to it).
   Phase D runs the same grid with the black-hole storm pulling.
   Usage: node test/stall-hunt.js — prints stalls and exits 0. */
'use strict';

var g = require('../game.js');

var SPEED_STALL = 25;      // px/s — below this the ball is effectively still
var STALL_TICKS = 240;     // 1s at 240 Hz
var MAX_TICKS = 1800;      // 7.5s cap per trial

function freshSim() {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.roundTime = 99999;   // no round end, no storm
  sim.shiftTimer = 99999;  // no living-table shift
  sim.stormDone = true;
  sim.championScore = 1e9; // no SCOREBREAK
  sim.holeActive = false;
  sim.serveTimer = 0;
  return sim;
}
function placeBall(sim, x, y, vx, vy) {
  sim.ball = { x: x, y: y, vx: vx, vy: vy, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0 };
  sim.extraBalls = [];
}

/* Distance from a point to a flipper segment. */
function distToFlipper(ball, fl) {
  var tx = fl.px + Math.cos(fl.angle) * fl.len;
  var ty = fl.py + Math.sin(fl.angle) * fl.len;
  var dx = tx - fl.px, dy = ty - fl.py;
  var len2 = dx * dx + dy * dy;
  var t = ((ball.x - fl.px) * dx + (ball.y - fl.py) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  var cx = fl.px + dx * t, cy = fl.py + dy * t;
  return Math.sqrt((ball.x - cx) * (ball.x - cx) + (ball.y - cy) * (ball.y - cy));
}
function onFlipper(sim, ball) {
  return sim.flippers.some(function (fl) { return distToFlipper(ball, fl) < g.BALL_R + 2; });
}

/* Run one trial. Returns { outcome, x, y, ticks }.
   outcome: 'stall' | 'trapped' | 'cradled' | 'drain' | 'timeout' | 'swallowed' | 'caught' */
function runTrial(sim, maxTicks, inputs) {
  var slowRun = 0;
  var ax = null, ay = null, posRun = 0;
  for (var t = 0; t < maxTicks; t++) {
    g.stepSim(sim, inputs || { left: false, right: false }, g.STEP);
    var b = sim.ball;
    if (!b.live) return { outcome: 'drain', x: b.x, y: b.y, ticks: t };
    if (b.swallowed > 0) return { outcome: 'swallowed', x: b.x, y: b.y, ticks: t };
    if (b.caught) return { outcome: 'caught', x: b.x, y: b.y, ticks: t };
    if (onFlipper(sim, b)) {
      // cradled on a flipper: legal rest — but only if it stays put.
      // Track it separately so a flipper-V wedge still shows up.
      var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp < SPEED_STALL) {
        slowRun++;
        if (slowRun >= STALL_TICKS) return { outcome: 'cradled', x: b.x, y: b.y, ticks: t };
      } else slowRun = 0;
      ax = null; posRun = 0; // cradled is legal; reset the position anchor
      continue;
    }
    // Position trap: the ball keeps its speed up (bumper kick) but never
    // leaves a 50px box. The sim's own rescue jolt fires at 1.5s and
    // re-fires on a 1.5s-detect + 2s-cooldown cycle, so only call it a
    // trap if the ball is STILL boxed at 5.0s (two full rescue cycles).
    if (ax === null) { ax = b.x; ay = b.y; posRun = 0; }
    else if (Math.abs(b.x - ax) > 50 || Math.abs(b.y - ay) > 50) { ax = b.x; ay = b.y; posRun = 0; }
    else {
      posRun++;
      if (posRun >= 1200) return { outcome: 'trapped', x: b.x, y: b.y, ticks: t };
    }
    var sp2 = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp2 < SPEED_STALL) {
      slowRun++;
      if (slowRun >= STALL_TICKS) return { outcome: 'stall', x: b.x, y: b.y, ticks: t };
    } else slowRun = 0;
  }
  var bb = sim.ball;
  return { outcome: 'timeout', x: bb.x, y: bb.y, ticks: maxTicks };
}

var stalls = [];
var cradled = [];
var counts = { stall: 0, trapped: 0, cradled: 0, drain: 0, timeout: 0, swallowed: 0, caught: 0 };

function record(res, sx, sy, svx, svy, rampState) {
  counts[res.outcome] = (counts[res.outcome] || 0) + 1;
  if (res.outcome === 'stall' || res.outcome === 'trapped') {
    stalls.push({ outcome: res.outcome, from: [sx, sy, svx, svy], at: [Math.round(res.x * 10) / 10, Math.round(res.y * 10) / 10], ticks: res.ticks, ramps: rampState });
  } else if (res.outcome === 'cradled') {
    cradled.push({ from: [sx, sy, svx, svy], at: [Math.round(res.x * 10) / 10, Math.round(res.y * 10) / 10], ticks: res.ticks, ramps: rampState });
  }
}

/* ---- Phase A: broad grid soak, both ramp states ---- */
var vels = [[0, 0], [60, 0], [-60, 0], [0, 80], [0, -80], [200, 100], [-200, 100], [120, -160]];
var trial = 0;
for (var y = 60; y <= 780; y += 30) {
  for (var x = 40; x <= 440; x += 20) {
    for (var vi = 0; vi < vels.length; vi++) {
      var sim = freshSim();
      // alternate ramp states so both closed-ramp configurations get hunted
      var swapped = (trial % 2 === 1);
      if (swapped) { sim.ramps[0].open = false; sim.ramps[1].open = true; }
      placeBall(sim, x, y, vels[vi][0], vels[vi][1]);
      var res = runTrial(sim, MAX_TICKS);
      record(res, x, y, vels[vi][0], vels[vi][1], swapped ? 'swapped' : 'default');
      trial++;
    }
  }
}
console.log('Phase A grid soak: ' + trial + ' trials');
console.log('  outcomes: ' + JSON.stringify(counts));

/* ---- Phase B: targeted probes at the computed wedge equilibria ---- */
var probes = [
  ['funnel V, left wall + seg1', 51.5, 537],
  ['funnel V, right wall + seg1', 428.5, 537],
  ['wall + closed ramp, left', 51.5, 283],
  ['wall + closed ramp, right', 428.5, 312.6],
  ['outlane gap, left', 86, 580],
  ['outlane gap, right', 394, 580],
  ['slingshot top end + wall, left', 51.5, 444],
  ['slingshot top end + wall, right', 428.5, 444],
  ['bumper pocket 0-2', 195, 210],
  ['bumper pocket 2-1', 261, 200],
  ['planet + bumper3 pocket', 387, 150],
  ['flipper V', 240, 670],
  ['top of closed ramp, left', 59, 280],
  ['top of closed ramp, right', 384, 293],
  ['top of planet', 372, 110]
];
probes.forEach(function (p) {
  ['default', 'swapped'].forEach(function (rs) {
    var sim = freshSim();
    if (rs === 'swapped') { sim.ramps[0].open = false; sim.ramps[1].open = true; }
    placeBall(sim, p[1], p[2], 0, 0);
    var res = runTrial(sim, MAX_TICKS);
    record(res, p[1], p[2], 0, 0, rs);
    console.log('  probe ' + p[0] + ' [' + rs + ']: ' + res.outcome + ' at (' + res.x.toFixed(1) + ', ' + res.y.toFixed(1) + ') after ' + (res.ticks / 240).toFixed(1) + 's');
  });
});

/* ---- Phase C: multiball chaos — hole event, then 3 balls + flipper mash ---- */
var chaosStalls = 0;
for (var c = 0; c < 20; c++) {
  var sim2 = freshSim();
  placeBall(sim2, 240, 64, 0, 0);
  // drive the ball into the hole to trigger multiball, then mash flippers
  var inputs = { left: false, right: false };
  var found = null;
  for (var t2 = 0; t2 < 60 * 240; t2++) {
    inputs.left = (Math.floor(t2 / 30) % 2 === 0);
    inputs.right = (Math.floor(t2 / 30) % 2 === 1);
    // nudge the primary toward the hole early so multiball actually fires
    if (t2 < 240 && sim2.ball.live) { sim2.ball.x += (222 - sim2.ball.x) * 0.01; sim2.ball.y += (375 - sim2.ball.y) * 0.01; }
    g.stepSim(sim2, inputs, g.STEP);
    var balls = [sim2.ball].concat(sim2.extraBalls);
    for (var bi = 0; bi < balls.length; bi++) {
      var b = balls[bi];
      if (!b.live || b.swallowed > 0 || b.caught) continue;
      if (onFlipper(sim2, b)) continue;
      var s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      b._slow = (s < SPEED_STALL) ? (b._slow || 0) + 1 : 0;
      if (b._slow >= STALL_TICKS) { found = { x: b.x, y: b.y, ball: bi }; break; }
    }
    if (found) break;
    if (sim2.state === 'gameover') break;
  }
  if (found) {
    chaosStalls++;
    stalls.push({ outcome: 'stall', from: ['multiball chaos', c, 0, 0], at: [Math.round(found.x * 10) / 10, Math.round(found.y * 10) / 10], ticks: t2, ramps: 'default' });
  }
}
console.log('Phase C multiball chaos: ' + chaosStalls + ' stalls in 20 runs');

/* ---- Phase D: storm-on grid soak — the black hole pulls toward (222,375)
   for the whole trial. The pull can pin a ball against a wall or in a
   pocket the calm-state hunt never sees. ---- */
function stormSim() {
  var sim = freshSim();
  sim.holeActive = true;
  sim.stormT = 9999;
  return sim;
}
var stormTrials = 0;
for (var y = 60; y <= 780; y += 30) {
  for (var x = 40; x <= 440; x += 20) {
    for (var vi = 0; vi < vels.length; vi++) {
      var sim = stormSim();
      var swapped = (stormTrials % 2 === 1);
      if (swapped) { sim.ramps[0].open = false; sim.ramps[1].open = true; }
      placeBall(sim, x, y, vels[vi][0], vels[vi][1]);
      var res = runTrial(sim, MAX_TICKS);
      record(res, x, y, vels[vi][0], vels[vi][1], (swapped ? 'swapped' : 'default') + '+storm');
      stormTrials++;
    }
  }
}
console.log('Phase D storm grid soak: ' + stormTrials + ' trials');
console.log('  outcomes: ' + JSON.stringify(counts));

/* ---- Report ---- */
console.log('\n=== STALLS (' + stalls.length + ') ===');
stalls.forEach(function (s) {
  console.log((s.outcome === 'trapped' ? 'TRAPPED' : 'STALL') + ' at (' + s.at[0] + ', ' + s.at[1] + ') from (' + s.from.join(', ') + ') ramps=' + s.ramps);
});
console.log('\n=== CRADLED ON FLIPPER (' + cradled.length + ', legal) ===');
cradled.slice(0, 20).forEach(function (s) {
  console.log('CRADLED at (' + s.at[0] + ', ' + s.at[1] + ') from (' + s.from.join(', ') + ') ramps=' + s.ramps);
});
if (cradled.length > 20) console.log('  ... and ' + (cradled.length - 20) + ' more');
console.log('\nFinal counts: ' + JSON.stringify(counts));

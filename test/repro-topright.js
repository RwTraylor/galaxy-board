/* Repro: ball parked top-right by the mothership ramp (Ricket's screenshot).
   Places the ball at/near the top of bumper 4 (403,211) and around the
   top-right corner, runs the real 240 Hz physics for 10s, and reports
   whether the ball stays in a small region (looks stuck) instead of
   draining, being swallowed, or rolling away. */
'use strict';

var g = require('../game.js');

function freshSim() {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.roundTime = 99999;
  sim.shiftTimer = 99999;
  sim.stormDone = true;
  sim.championScore = 1e9;
  sim.holeActive = false;
  sim.serveTimer = 0;
  return sim;
}

function run(x, y, vx, vy, secs) {
  var sim = freshSim();
  sim.ball = { x: x, y: y, vx: vx, vy: vy, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 };
  sim.extraBalls = [];
  var ticks = Math.floor(secs * 240);
  var minX = x, maxX = x, minY = y, maxY = y;
  var nudges = 0;
  var outcome = 'timeout';
  for (var t = 0; t < ticks; t++) {
    g.stepSim(sim, { left: false, right: false }, g.STEP);
    var b = sim.ball;
    if (!b.live) { outcome = 'drain'; break; }
    if (b.swallowed > 0) { outcome = 'swallowed'; break; }
    if (b.caught) { outcome = 'caught'; break; }
    if (b.x < minX) minX = b.x;
    if (b.x > maxX) maxX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.y > maxY) maxY = b.y;
    nudges = sim.stats.nudges || 0;
  }
  var bb = sim.ball;
  return {
    outcome: outcome,
    box: [Math.round((maxX - minX) * 10) / 10, Math.round((maxY - minY) * 10) / 10],
    end: [Math.round(bb.x * 10) / 10, Math.round(bb.y * 10) / 10],
    nudges: nudges
  };
}

var spots = [
  ['bumper4 apex (403,166.7)', 403, 166.7, 0, 0],
  ['bumper4 apex +2px right', 405, 166.9, 0, 0],
  ['bumper4 apex -2px left', 401, 166.9, 0, 0],
  ['bumper4 apex, slow drop', 403, 150, 0, 40],
  ['bumper4 upper right', 420, 175, 0, 0],
  ['bumper4 upper right, drift', 420, 175, -20, 30],
  ['top-right corner pocket', 435, 130, 0, 0],
  ['top-right, above bumper', 415, 150, 0, 0],
  ['top-right, wall slide', 440, 110, 0, 0],
  ['bumper4 top, small vx', 403, 167, 15, 0],
  ['bumper4 top, small vx -', 403, 167, -15, 0]
];
spots.forEach(function (s) {
  var r = run(s[1], s[2], s[3], s[4], 10);
  console.log(s[0] + ' -> ' + r.outcome + ' box=' + JSON.stringify(r.box) +
    ' end=' + JSON.stringify(r.end) + ' nudges=' + r.nudges);
});

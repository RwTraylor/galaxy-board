/* SKYPIN — top-right pocket regression + player NUDGE (2026-11-26).
   Ricket's screenshot: the ball parked by the mothership ramp at the
   top-right, bouncing in place while the stall net never fired. Root
   cause: the ball pogoes in a pocket bounded by the planet (372,165),
   bumper 4 (403,211), the top arc, and the right wall — the bumper
   kick keeps its speed above the 30 px/s stall threshold, so the
   speed-based net is blind to it. Fix: (1) bumpers push a nearly
   vertical ball sideways toward the middle so it rolls off the apex,
   (2) a position-based net fires the rescue jolt when the ball has not
   moved 50px in 1.5s, (3) a player NUDGE control fires the same jolt.
   The jolt is UP + center-ward: a sideways shove was tried first and
   failed — the planet reflects it straight back into the pocket
   (1/5 spots freed); the up-jolt frees 5/5.
   NOTE: pocket spots must be VALID placements (not inside any collider).
   The first version of this test used (403,166.7) — inside the planet —
   and the planet launch, not the pocket, drove the result. */
'use strict';

var g = require('../game.js');

var passed = 0, failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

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
function placeBall(sim, x, y, vx, vy) {
  sim.ball = { x: x, y: y, vx: vx || 0, vy: vy || 0, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 };
  sim.extraBalls = [];
}
function inPocket(b) {
  return b.live && b.swallowed <= 0 && !b.caught && b.x > 370 && b.y < 260;
}

/* The pocket: valid spots a real ball can sit in (checked against the
   planet, bumper 4, arc, and right wall by hand). */
var POCKET = [[430, 150], [436, 149], [432, 155], [436, 160], [428, 158]];

/* 1. Automatic rescue: the position net must free a ball parked in the
   pocket within 3.5s (1.5s detect + jolt + time to leave). */
POCKET.forEach(function (s) {
  var sim = freshSim();
  placeBall(sim, s[0], s[1]);
  var out = false;
  for (var t = 0; t < 3.5 * 240; t++) {
    g.stepSim(sim, { left: false, right: false }, g.STEP);
    if (!inPocket(sim.ball)) { out = true; break; }
  }
  check('position net frees pocket spot (' + s[0] + ',' + s[1] + ')', out,
    out ? '' : ('still at (' + sim.ball.x.toFixed(1) + ', ' + sim.ball.y.toFixed(1) + ')'));
});

/* 2. Player NUDGE: a ball parked in the pocket gets freed by one nudge. */
POCKET.forEach(function (s) {
  var sim = freshSim();
  placeBall(sim, s[0], s[1]);
  for (var t = 0; t < 1 * 240; t++) g.stepSim(sim, { left: false, right: false }, g.STEP);
  var ok = g.playerNudge(sim);
  var out = false;
  for (var t2 = 0; t2 < 3 * 240; t2++) {
    g.stepSim(sim, { left: false, right: false }, g.STEP);
    if (!inPocket(sim.ball)) { out = true; break; }
  }
  check('player nudge frees pocket spot (' + s[0] + ',' + s[1] + ')', ok && out,
    'nudge=' + ok + ' out=' + out + ' end=(' + sim.ball.x.toFixed(1) + ', ' + sim.ball.y.toFixed(1) + ')');
});

/* 3. Nudge cooldown: a second nudge inside ~3s is refused, and it works
   again once the cooldown has run down. */
(function () {
  var sim = freshSim();
  placeBall(sim, 240, 300, 0, 0);
  var first = g.playerNudge(sim);
  var second = g.playerNudge(sim);
  for (var t = 0; t < 3.1 * 240; t++) g.stepSim(sim, { left: false, right: false }, g.STEP);
  var third = g.playerNudge(sim);
  check('nudge cooldown blocks a second tap, then re-arms', first && !second && third,
    'first=' + first + ' second=' + second + ' third=' + third);
})();

/* 4. Nudge jolts the ball up with a center-ward bias. */
(function () {
  var sim = freshSim();
  placeBall(sim, 430, 150, 0, 0);
  g.playerNudge(sim);
  check('nudge launches the ball up and toward the middle',
    sim.ball.vy === -700 && sim.ball.vx < 0,
    'vel=(' + sim.ball.vx + ',' + sim.ball.vy + ')');
})();

/* 5. A swallowed ball is exempt from the nudge. */
(function () {
  var sim = freshSim();
  placeBall(sim, 222, 375, 10, 10);
  sim.ball.swallowed = 0.5;
  var before = [sim.ball.vx, sim.ball.vy];
  var ok = g.playerNudge(sim);
  check('swallowed ball is exempt from the nudge', !ok &&
    sim.ball.vx === before[0] && sim.ball.vy === before[1],
    'nudge=' + ok + ' vel=(' + sim.ball.vx + ',' + sim.ball.vy + ')');
})();

/* 6. Multiball: every live extra ball gets the jolt too. */
(function () {
  var sim = freshSim();
  placeBall(sim, 240, 300, 0, 0);
  sim.extraBalls = [
    { x: 150, y: 300, vx: 0, vy: 0, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 },
    { x: 330, y: 300, vx: 0, vy: 0, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 }
  ];
  var ok = g.playerNudge(sim);
  check('nudge jolts multiball extras too', ok &&
    sim.ball.vy === -700 &&
    sim.extraBalls[0].vy === -700 && sim.extraBalls[0].vx > 0 &&
    sim.extraBalls[1].vy === -700 && sim.extraBalls[1].vx < 0,
    'primary vy=' + sim.ball.vy + ' extras=' +
    sim.extraBalls.map(function (b) { return '(' + b.vx + ',' + b.vy + ')'; }).join(' '));
})();

/* 7. Nudge works during the black-hole event (storm pull active). */
(function () {
  var sim = freshSim();
  sim.stormT = 5;
  sim.holeActive = true;
  sim.holeEventT = 5;
  placeBall(sim, 300, 300, 0, 0);
  var ok = g.playerNudge(sim);
  check('nudge works during the black-hole event', ok && sim.ball.vy === -700,
    'nudge=' + ok + ' vy=' + sim.ball.vy);
})();

/* 8. Sanity: a normal bumper still bounces the ball away — drop onto
   bumper 1's apex and the ball must leave its neighborhood within 3s. */
(function () {
  var sim = freshSim();
  placeBall(sim, 168, 227);
  var moved = false;
  for (var t = 0; t < 3 * 240; t++) {
    g.stepSim(sim, { left: false, right: false }, g.STEP);
    var b = sim.ball;
    if (!b.live || b.swallowed > 0 || b.caught) { moved = true; break; }
    if (Math.abs(b.x - 168) > 60 || Math.abs(b.y - 227) > 60) { moved = true; break; }
  }
  check('bumper 1 still bounces the ball away', moved);
})();

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

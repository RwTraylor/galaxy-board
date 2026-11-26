/* SKYPIN — Phase 3 headless tests.
   Bigger ball (11px), multiball, black-hole event sequence.
   Pure-sim coverage only: no DOM, no canvas, no audio.
   Usage: node test/test-phase3.js — exits non-zero on any failure. */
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
  g.serveBall(sim);
  return sim;
}

/* ---- Bigger ball -------------------------------------------------------- */
check('BALL_R is 18.3 (was 27.5, one third smaller)', g.BALL_R === 18.3, 'BALL_R=' + g.BALL_R);

/* The bigger ball must never get STUCK in a gap it used to fit. A ball
   may bounce off the funnel corners and go back up-table — that is normal
   play, and kinder to the player. What must never happen is wedging
   motionless in the gap mouth. Each test drops a ball at the gap and
   checks after 3s that it drained, left the gap region, or is still
   moving (not wedged). */
function gapNeverStalls(sim, label) {
  var drainsBefore = sim.stats.drains;
  stepN(sim, 600); // 2.5s
  var y1 = sim.ball.y, x1 = sim.ball.x;
  stepN(sim, 120); // +0.5s
  var moved = Math.abs(sim.ball.y - y1) + Math.abs(sim.ball.x - x1);
  var inGap = sim.ball.y >= 575 && sim.ball.y <= 645;
  var ok = sim.stats.drains > drainsBefore || !inGap || moved > 2 || !sim.ball.live;
  check(label, ok, 'drains=' + sim.stats.drains + ' y=' + sim.ball.y.toFixed(0) +
    ' moved=' + moved.toFixed(1) + ' live=' + sim.ball.live);
}
(function () {
  // left outlane gap
  var sim = playingSim();
  sim.ball = { x: 84, y: 580, vx: 0, vy: 250, live: true, trail: [], caught: false, lakeImmune: 0 };
  gapNeverStalls(sim, 'bigger ball never stalls in the left outlane gap');
})();
(function () {
  // right outlane gap
  var sim = playingSim();
  sim.ball = { x: 396, y: 580, vx: 0, vy: 250, live: true, trail: [], caught: false, lakeImmune: 0 };
  gapNeverStalls(sim, 'bigger ball never stalls in the right outlane gap');
})();
(function () {
  // the flipper gap (the drain channel itself)
  var sim = playingSim();
  sim.ball = { x: 240, y: 660, vx: 0, vy: 200, live: true, trail: [], caught: false, lakeImmune: 0 };
  gapNeverStalls(sim, 'bigger ball never stalls in the drain channel');
})();

/* ---- Black-hole event: trigger, swallow, payout, spit-back -------------- */
(function () {
  var sim = playingSim();
  // a ball dead-center in the hole triggers the event
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  check('ball in the hole core triggers the event', sim.ball.swallowed > 0,
    'swallowed=' + sim.ball.swallowed);
  var scoreBefore = sim.score;
  stepN(sim, 240); // ~1s: the 0.9s spiral finishes and pays out
  check('event pays flat +1,000', sim.score - scoreBefore === 1000,
    'gained=' + (sim.score - scoreBefore));
  check('event opens the 10s payout window', sim.holeEventT > 9,
    'holeEventT=' + sim.holeEventT.toFixed(1));
  check('swallowed ball is spat back out alive', sim.ball.live === true && sim.ball.swallowed === 0,
    'live=' + sim.ball.live + ' swallowed=' + sim.ball.swallowed);
  check('spat-out ball exits downward through the corridor', sim.ball.vy > 300,
    'vy=' + sim.ball.vy.toFixed(0));
  check('event sets a cooldown', sim.holeCooldown > 0,
    'holeCooldown=' + sim.holeCooldown.toFixed(1));
})();
(function () {
  // the event cannot re-trigger while the cooldown runs
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240); // payout done, cooldown still running
  sim.ball.x = 222; sim.ball.y = 375; sim.ball.vx = 0; sim.ball.vy = 50;
  stepN(sim, 6);
  check('cooldown blocks an instant re-trigger', !(sim.ball.swallowed > 0),
    'swallowed=' + sim.ball.swallowed + ' cooldown=' + sim.holeCooldown.toFixed(1));
  // ... and it CAN trigger again once the cooldown expires
  sim.holeCooldown = 0;
  sim.ball.x = 222; sim.ball.y = 375; sim.ball.vx = 0; sim.ball.vy = 50;
  stepN(sim, 6);
  check('event re-triggers after the cooldown expires', sim.ball.swallowed > 0,
    'swallowed=' + sim.ball.swallowed);
})();
(function () {
  // the event banner + event type fire
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  var texts = sim.popups.map(function (p) { return p.text; }).join('|');
  check('event flashes BLACK HOLE EVENT', texts.indexOf('BLACK HOLE EVENT') >= 0, texts);
  stepN(sim, 240);
  texts = sim.popups.map(function (p) { return p.text; }).join('|');
  check('payout flashes BLACK HOLE +1,000', texts.indexOf('BLACK HOLE +1,000') >= 0, texts);
})();

/* ---- Multiball ------------------------------------------------------------ */
(function () {
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240); // payout + multiball launch
  check('event launches multiball: 3 ships live', g.liveBallCount(sim) === 3,
    'live=' + g.liveBallCount(sim) + ' extras=' + sim.extraBalls.length);
  check('multiball counted in stats', sim.stats.multiball === 1,
    'multiball=' + sim.stats.multiball);
  check('extra ships are live balls', sim.extraBalls.every(function (b) { return b.live; }),
    'extras live=' + sim.extraBalls.map(function (b) { return b.live; }).join(','));
})();
(function () {
  // draining ONE multiball ship keeps the round going
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240);
  var extra = sim.extraBalls[0];
  g.drainBall(sim, extra);
  check('draining one extra ship keeps the round going', sim.state === 'playing',
    'state=' + sim.state);
  check('round continues while the primary is live', sim.ball.live === true,
    'primary live=' + sim.ball.live);
  check('drained extra is off the table', sim.extraBalls.length === 1,
    'extras=' + sim.extraBalls.length);
})();
(function () {
  // draining the PRIMARY while extras are live does not serve or end
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240);
  g.drainBall(sim, sim.ball);
  check('primary drain during multiball does not end the round', sim.state === 'playing',
    'state=' + sim.state);
  check('no next ball served while extras are live', sim.serveTimer === 0 && !sim.ball.live,
    'serveTimer=' + sim.serveTimer + ' primary live=' + sim.ball.live);
  check('round continues on the extras', g.liveBallCount(sim) === 2,
    'live=' + g.liveBallCount(sim));
})();
(function () {
  // when the LAST ball drains, the next ball serves (ballsLeft > 0)
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240);
  var extras = sim.extraBalls.slice();
  extras.forEach(function (b) { g.drainBall(sim, b); });
  g.drainBall(sim, sim.ball);
  check('last ball drained: next ball serves', sim.serveTimer > 0 && sim.state === 'playing',
    'serveTimer=' + sim.serveTimer + ' state=' + sim.state);
})();
(function () {
  // timer expiry with multiball ends the round
  var sim = playingSim();
  sim.ball = { x: 222, y: 375, vx: 0, vy: 50, live: true, trail: [], caught: false, lakeImmune: 0 };
  stepN(sim, 6);
  stepN(sim, 240);
  sim.roundTime = 0.05;
  stepN(sim, 30);
  check('timer expiry with multiball ends the round', sim.state === 'gameover',
    'state=' + sim.state + ' roundTime=' + sim.roundTime);
})();

/* ---- Event-window payouts -------------------------------------------------- */
(function () {
  // bumpers pay double during the event window
  function bumperGain(setup) {
    var sim = playingSim();
    setup(sim);
    sim.combo = 0; sim.comboTimer = 0;
    var bm = sim.bumpers[0];
    sim.ball = { x: bm.x, y: bm.y - 80, vx: 0, vy: 300, live: true, trail: [], caught: false, lakeImmune: 0 };
    var before = sim.score;
    for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
    return sim.score - before;
  }
  check('bumper pays double during the event window', bumperGain(function (s) { s.holeEventT = 10; }) === 200,
    'gained=' + bumperGain(function (s) { s.holeEventT = 10; }));
})();
(function () {
  // the hot lane pays triple (900) during the event window
  var sim = playingSim();
  sim.holeEventT = 10;
  var hot = sim.lanes.filter(function (l) { return l.hot; })[0];
  sim.ball = { x: hot.x, y: hot.y - 40, vx: 0, vy: 300, live: true, trail: [], caught: false, lakeImmune: 0 };
  sim.combo = 0; sim.comboTimer = 0;
  var before = sim.score;
  for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('hot lane pays triple during the event window', sim.score - before === 900,
    'gained=' + (sim.score - before));
})();

console.log('\n' + count + ' assertions, ' + (failures === 0 ? 'ALL PASSED' : failures + ' FAILED'));
process.exit(failures === 0 ? 0 : 1);

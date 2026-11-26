/* SKYPIN — headless physics smoke test.
   Runs the pure simulation in node (no DOM, no canvas, no audio).
   Usage: node test/test-physics.js — exits non-zero on any failure. */
'use strict';

var g = require('../game.js');

var failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('PASS  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}
function finite(n) { return typeof n === 'number' && isFinite(n); }

/* ---- Test 1: 10,000 steps of chaotic play — ball stays in bounds, no NaN -- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  var inputs = { left: false, right: false };
  var minX = 1e9, maxX = -1e9, maxY = -1e9, nan = false;
  for (var i = 0; i < 10000; i++) {
    // scripted flipper mashing: alternate sides every 18 steps, plus holds
    inputs.left = (Math.floor(i / 18) % 4 === 0) || (Math.floor(i / 18) % 4 === 3);
    inputs.right = (Math.floor(i / 18) % 4 === 1) || (Math.floor(i / 18) % 4 === 3);
    g.stepSim(sim, inputs, g.STEP);
    var b = sim.ball;
    if (b.live) {
      if (b.x < minX) minX = b.x;
      if (b.x > maxX) maxX = b.x;
      if (b.y > maxY) maxY = b.y;
      if (!finite(b.x) || !finite(b.y) || !finite(b.vx) || !finite(b.vy)) nan = true;
    }
    if (sim.state === 'gameover') {
      // restart a fresh round and keep going
      sim = g.createSim();
      sim.state = 'playing';
      g.serveBall(sim);
    }
  }
  check('10k steps: ball X stays in table bounds', minX >= -5 && maxX <= g.W + 5,
    'minX=' + minX.toFixed(1) + ' maxX=' + maxX.toFixed(1));
  check('10k steps: ball Y never tunnels below the drain line', maxY <= g.H + 40,
    'maxY=' + maxY.toFixed(1));
  check('10k steps: no NaN in ball state', !nan);
  check('10k steps: score is finite', finite(sim.score));
})();

/* ---- Test 2: directed collision checks ----------------------------------- */
(function () {
  // bumper: ball driven straight at bumper 0
  var sim = g.createSim();
  sim.state = 'playing';
  var bm = sim.bumpers[0];
  sim.ball = { x: bm.x, y: bm.y - 80, vx: 0, vy: 300, live: true, trail: [] };
  var before = sim.score;
  for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('bumper collision fires and scores', sim.score > before && sim.stats.bumpers >= 1,
    'score=' + sim.score + ' bumperHits=' + sim.stats.bumpers);

  // lane: ball dropped through the middle warp gate
  sim = g.createSim();
  sim.state = 'playing';
  var lane = sim.lanes[1];
  sim.ball = { x: lane.x, y: lane.y - 40, vx: 0, vy: 200, live: true, trail: [] };
  var litBefore = sim.lanesLit;
  for (i = 0; i < 120 && sim.lanesLit === litBefore; i++) g.stepSim(sim, {}, g.STEP);
  check('warp-gate lane triggers and lights', sim.lanesLit === litBefore + 1,
    'lanesLit=' + sim.lanesLit);

  // slingshot: ball driven at the left sling face (art-aligned position)
  sim = g.createSim();
  sim.state = 'playing';
  sim.ball = { x: 100, y: 430, vx: 0, vy: 260, live: true, trail: [] };
  var slingsBefore = sim.stats.slings;
  for (i = 0; i < 240 && sim.stats.slings === slingsBefore; i++) g.stepSim(sim, {}, g.STEP);
  check('slingshot kick fires', sim.stats.slings > slingsBefore,
    'slings=' + sim.stats.slings);

  // flipper: ball resting on the left flipper, press it, ball must go up
  sim = g.createSim();
  sim.state = 'playing';
  var fl = sim.flippers[0];
  var tipX = fl.px + Math.cos(fl.angle) * fl.len * 0.8;
  var tipY = fl.py + Math.sin(fl.angle) * fl.len * 0.8 - g.BALL_R - 1;
  sim.ball = { x: tipX, y: tipY, vx: 0, vy: 0, live: true, trail: [] };
  var y0 = sim.ball.y;
  for (i = 0; i < 40; i++) g.stepSim(sim, { left: true }, g.STEP);
  check('flipper launches the ball upward', sim.ball.vy < -50 || sim.ball.y < y0 - 20,
    'vy=' + sim.ball.vy.toFixed(0) + ' y0=' + y0.toFixed(0) + ' y=' + sim.ball.y.toFixed(0));
})();

/* ---- Test 3: living-table shift fires on schedule ------------------------ */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  // park the ball somewhere harmless so the fairness deferral never triggers
  sim.ball.x = 240; sim.ball.y = 700; sim.ball.vx = 0; sim.ball.vy = 0;
  var anchorsBefore = sim.anchorSet;
  for (var i = 0; i < Math.ceil(26 / g.STEP); i++) {
    g.stepSim(sim, {}, g.STEP);
    // keep the ball parked (it would otherwise fall and drain)
    if (sim.ball.live) { sim.ball.x = 240; sim.ball.y = 700; sim.ball.vx = 0; sim.ball.vy = 0; }
    if (sim.state === 'gameover') break;
  }
  check('shift fires within 26s of play', sim.stats.shifts >= 1, 'shifts=' + sim.stats.shifts);
  check('bumper anchor set advances on shift', sim.anchorSet !== anchorsBefore,
    'anchorSet=' + sim.anchorSet);
  check('ramps toggle on shift', sim.ramps[0].open === false || sim.ramps[1].open === true,
    'r0.open=' + sim.ramps[0].open + ' r1.open=' + sim.ramps[1].open);
})();

/* ---- Test 4: drain -> next ball serves; round ends after 3 drains -------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  check('round starts with 3 ships', sim.ballsLeft === 3);
  var drains = 0;
  for (var round = 0; round < 3; round++) {
    sim.ball.y = g.H + g.BALL_R + 20; // force a drain (past the drain line for this ball size)
    g.stepSim(sim, {}, g.STEP);
    drains++;
    if (round < 2) {
      check('drain ' + (round + 1) + ' decrements ships', sim.ballsLeft === 3 - drains,
        'ballsLeft=' + sim.ballsLeft);
      // run the serve timer out
      for (var i = 0; i < Math.ceil(1 / g.STEP); i++) g.stepSim(sim, {}, g.STEP);
      check('next ship serves after drain ' + (round + 1), sim.ball.live === true);
    }
  }
  check('3rd drain ends the round', sim.state === 'gameover', 'state=' + sim.state);
})();

/* ---- Test 5: a full 60-second round with flipper mashing scores points --- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  var inputs = { left: false, right: false };
  for (var i = 0; i < Math.ceil(60 / g.STEP); i++) {
    inputs.left = (Math.floor(i / 15) % 2 === 0);
    inputs.right = (Math.floor(i / 15) % 2 === 1);
    g.stepSim(sim, inputs, g.STEP);
    if (sim.state === 'gameover') break;
  }
  check('60s of play produces a score', sim.score > 0, 'score=' + sim.score);
  check('60s of play records bumper/lane/sling hits',
    (sim.stats.bumpers + sim.stats.lanes + sim.stats.slings) > 0,
    JSON.stringify(sim.stats));
  check('round ends at or before 60s', sim.state === 'gameover' || sim.roundTime <= 0,
    'state=' + sim.state + ' roundTime=' + sim.roundTime.toFixed(1));
})();

/* ---- Test 6: Slime Lake catches, sinks, launches with +250 ---------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  // drop the ship straight down the middle into the lake
  sim.ball.x = 240; sim.ball.y = 600; sim.ball.vx = 0; sim.ball.vy = 300;
  var caught = false;
  for (var i = 0; i < Math.ceil(1 / g.STEP); i++) {
    g.stepSim(sim, {}, g.STEP);
    if (sim.ball.caught) { caught = true; break; }
  }
  check('lake catches a falling ship', caught, 'caught=' + caught);
  var scoreBefore = sim.score;
  // let it sink (~0.5s) and launch — stop the instant the launch fires,
  // before the launched ship can travel and score anything else (with the
  // 2.5x ball it can clip a slingshot on the way up, which is legitimate
  // play, not a lake-payout error)
  for (i = 0; i < Math.ceil(1 / g.STEP) && sim.ball.caught; i++) g.stepSim(sim, {}, g.STEP);
  check('lake launches the ship back up', sim.ball.caught === false && sim.ball.vy < 0,
    'caught=' + sim.ball.caught + ' vy=' + sim.ball.vy.toFixed(0));
  check('lake pays +250 on launch', sim.score === scoreBefore + 250,
    'score=' + sim.score + ' before=' + scoreBefore);
  check('lake counts the hit', sim.lakeHits === 1, 'lakeHits=' + sim.lakeHits);
  check('launch spawns splash particles', sim.particles.length > 0, 'particles=' + sim.particles.length);
})();

/* ---- Test 7: three lake hits trigger SLIME TIME; bumpers pay double ------ */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  function dropIntoLake() {
    // park above the lake until cooldown/immunity expire, then drop it in
    for (var i = 0; i < Math.ceil(1.3 / g.STEP); i++) {
      sim.ball.x = 240; sim.ball.y = 600; sim.ball.vx = 0; sim.ball.vy = 0;
      sim.ball.live = true; sim.ball.caught = false;
      g.stepSim(sim, {}, g.STEP);
    }
    for (i = 0; i < Math.ceil(1 / g.STEP); i++) {
      g.stepSim(sim, {}, g.STEP);
      if (sim.ball.caught) return true;
    }
    return false;
  }
  var hits = 0;
  for (var h = 0; h < 3; h++) {
    if (!dropIntoLake()) break;
    hits++;
    // let the sink + launch finish
    for (var i = 0; i < Math.ceil(0.7 / g.STEP); i++) g.stepSim(sim, {}, g.STEP);
  }
  check('three lake catches land', hits === 3 && sim.lakeHits === 3,
    'hits=' + hits + ' lakeHits=' + sim.lakeHits);
  check('third lake hit triggers SLIME TIME', sim.slimeTime > 9,
    'slimeTime=' + sim.slimeTime.toFixed(1));
  // bumper pays double during SLIME TIME
  sim.combo = 0; sim.comboTimer = 0;
  var bm = sim.bumpers[0];
  sim.ball = { x: bm.x, y: bm.y - 80, vx: 0, vy: 300, live: true, trail: [], caught: false, lakeImmune: 0 };
  var before = sim.score;
  for (i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('bumper pays double during SLIME TIME', sim.score - before === 200,
    'gained=' + (sim.score - before));
})();

/* ---- Test 8: responsive layout — fitSize at phone / tablet / desktop ----- */
(function () {
  function aspectOk(sz, label) {
    var a = sz.w / sz.h;
    check(label + ': keeps the 480:800 aspect', Math.abs(a - 0.6) < 0.01, 'aspect=' + a.toFixed(3));
  }
  // phone portrait: narrow stage, height is the constraint
  var phone = g.fitSize(374, 624);
  check('phone stage: canvas fits the box', phone.w <= 374 && phone.h <= 624, JSON.stringify(phone));
  aspectOk(phone, 'phone stage');
  // tablet: wider stage
  var tablet = g.fitSize(800, 1000);
  check('tablet stage: canvas fits the box', tablet.w <= 800 && tablet.h <= 1000, JSON.stringify(tablet));
  aspectOk(tablet, 'tablet stage');
  check('tablet stage is bigger than phone', tablet.w > phone.w && tablet.h > phone.h);
  // desktop: stage box 520x760
  var desk = g.fitSize(520, 760);
  check('desktop stage: canvas fits the box', desk.w <= 520 && desk.h <= 760, JSON.stringify(desk));
  aspectOk(desk, 'desktop stage');
})();

/* ---- Test 9: posture detection -------------------------------------------- */
(function () {
  check('390px touch = phone posture', g.postureFor(390, true) === 'phone');
  check('820px touch = tablet posture', g.postureFor(820, true) === 'tablet');
  check('1440px mouse = desktop posture', g.postureFor(1440, false) === 'desktop');
  check('820px mouse = tablet posture', g.postureFor(820, false) === 'tablet');
  check('599px = phone, 600px = tablet boundary', g.postureFor(599, true) === 'phone' && g.postureFor(600, true) === 'tablet');
})();

console.log(failures === 0 ? '\nALL TESTS PASSED' : '\n' + failures + ' TEST(S) FAILED');
process.exit(failures === 0 ? 0 : 1);

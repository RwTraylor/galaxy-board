/* SKYPIN — Phase 2 headless tests.
   Pure-sim + helper coverage: SCOREBREAK, storm, mothership jackpot,
   parseChallenge, champion logic, QR matrix. No DOM, no canvas, no audio.
   Usage: node test/test-phase2.js — exits non-zero on any failure. */
'use strict';

var g = require('../game.js');

var failures = 0;
var count = 0;
function check(name, cond, extra) {
  count++;
  if (cond) console.log('PASS  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---- SCOREBREAK trigger ----------------------------------------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.championScore = 1000;
  sim.championTag = 'ACE';
  g.serveBall(sim);
  sim.score = 999;
  g.stepSim(sim, {}, g.STEP);
  check('scorebreak does not trigger at/below champion', sim.scorebreakT === 0 && !sim.scorebreakDone,
    'scorebreakT=' + sim.scorebreakT);
  sim.score = 1001;
  g.stepSim(sim, {}, g.STEP);
  check('scorebreak triggers on crossing above champion', sim.scorebreakT > 14 && sim.scorebreakDone,
    'scorebreakT=' + sim.scorebreakT.toFixed(2));
  check('scorebreak opens the black hole early', sim.holeActive === true);
  check('scorebreak spawns the mothership', sim.mothershipLive === true);
  check('scorebreak forces the mothership ramp open', sim.ramps[1].open === true);
  var popups = sim.popups.map(function (p) { return p.text; }).join('|');
  check('scorebreak flashes SCOREBREAK + NEW CHAMPION', popups.indexOf('SCOREBREAK') >= 0 && popups.indexOf('NEW CHAMPION') >= 0,
    popups);
  var before = sim.scorebreakT;
  sim.score = 5000;
  g.stepSim(sim, {}, g.STEP);
  check('scorebreak fires only once per round', sim.scorebreakT <= before && sim.scorebreakDone,
    'scorebreakT=' + sim.scorebreakT.toFixed(2));
})();

/* ---- SCOREBREAK double points + Champion Mode x1.25 ------------------- */
(function () {
  function bumperGain(setup) {
    var sim = g.createSim();
    sim.state = 'playing';
    setup(sim);
    sim.combo = 0; sim.comboTimer = 0;
    var bm = sim.bumpers[0];
    sim.ball = { x: bm.x, y: bm.y - 80, vx: 0, vy: 300, live: true, trail: [], caught: false, lakeImmune: 0 };
    var before = sim.score;
    for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
    return sim.score - before;
  }
  check('bumper pays double during SCOREBREAK', bumperGain(function (s) { s.scorebreakT = 10; }) === 200,
    'gained=' + bumperGain(function (s) { s.scorebreakT = 10; }));
  check('bumper pays x1.25 in Champion Mode', bumperGain(function (s) { s.championMode = true; }) === 125,
    'gained=' + bumperGain(function (s) { s.championMode = true; }));
  check('SCOREBREAK x Champion Mode stack (100 x 2 x 1.25)', bumperGain(function (s) { s.scorebreakT = 10; s.championMode = true; }) === 250,
    'gained=' + bumperGain(function (s) { s.scorebreakT = 10; s.championMode = true; }));
})();

/* ---- SCOREBREAK mothership +5,000 -------------------------------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.mothershipLive = true;
  sim.ramps[1].open = true;
  sim.ball = { x: 384, y: 349, vx: 0, vy: 0, live: true, trail: [], caught: false, lakeImmune: 0 };
  var before = sim.score;
  for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('mothership ramp hit pays +5,000', sim.score - before === 5000, 'gained=' + (sim.score - before));
  check('mothership destroyed after the hit', sim.mothershipLive === false && sim.stats.mothership === 1,
    'live=' + sim.mothershipLive + ' mothership=' + sim.stats.mothership);
})();

/* ---- Storm: starts at 20s left, pulls, ends after 10s ------------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  g.serveBall(sim);
  sim.roundTime = 20;
  g.stepSim(sim, {}, g.STEP);
  check('storm starts at roundTime<=20', sim.stormT > 9 && sim.stormDone && sim.holeActive,
    'stormT=' + sim.stormT.toFixed(2));
  // pull: ball parked left of the hole must gain +x velocity
  sim.ball.x = 100; sim.ball.y = 375; sim.ball.vx = 0; sim.ball.vy = 0;
  var vx0 = sim.ball.vx;
  g.stepSim(sim, {}, g.STEP);
  check('storm pull accelerates the ball toward the hole', sim.ball.vx > vx0,
    'vx=' + sim.ball.vx.toFixed(1));
  // run the storm out (ball re-parked each step so it cannot drain)
  for (var i = 0; i < Math.ceil(11 / g.STEP); i++) {
    sim.ball.x = 240; sim.ball.y = 700; sim.ball.vx = 0; sim.ball.vy = 0;
    sim.ball.live = true;
    g.stepSim(sim, {}, g.STEP);
    if (sim.state === 'gameover') break;
  }
  check('storm ends after 10s and the hole closes', sim.stormT === 0 && sim.holeActive === false,
    'stormT=' + sim.stormT + ' holeActive=' + sim.holeActive);
  check('storm fires only once per round', sim.stormDone === true);
})();

/* ---- Hot lane pays triple (base 900) during the storm -------------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.stormT = 5;
  sim.combo = 0; sim.comboTimer = 0;
  var lane = sim.lanes[1]; // hot by default
  sim.ball = { x: lane.x, y: lane.y - 40, vx: 0, vy: 200, live: true, trail: [], caught: false, lakeImmune: 0 };
  var before = sim.score;
  for (var i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('hot lane pays base 900 during the storm', sim.score - before === 900,
    'gained=' + (sim.score - before));
})();

/* ---- Mothership jackpot: all lanes lit arms it (no +1,000) ------------- */
(function () {
  var sim = g.createSim();
  sim.state = 'playing';
  sim.lanes[0].lit = true;
  sim.lanes[1].lit = true;
  sim.lanesLit = 2;
  var lane = sim.lanes[2];
  sim.ball = { x: lane.x, y: lane.y - 40, vx: 0, vy: 200, live: true, trail: [], caught: false, lakeImmune: 0 };
  var before = sim.score;
  for (var i = 0; i < 120 && sim.lanesLit !== 0; i++) g.stepSim(sim, {}, g.STEP);
  check('all lanes lit arms the jackpot instead of +1,000', sim.mothershipAvailable === true && sim.score - before === 150,
    'available=' + sim.mothershipAvailable + ' gained=' + (sim.score - before));
  check('jackpot arming forces the mothership ramp open', sim.ramps[1].open === true);
  var popups = sim.popups.map(function (p) { return p.text; }).join('|');
  check('jackpot arming flashes WARP BONUS', popups.indexOf('WARP BONUS') >= 0, popups);
  // a shift must not close the armed ramp
  sim.ball.x = 240; sim.ball.y = 700; sim.ball.vx = 0; sim.ball.vy = 0;
  g.startShift(sim);
  check('shift does not close the armed mothership ramp', sim.ramps[1].open === true);
  // hitting the open ramp pays the +2,500 jackpot
  sim.ball = { x: 384, y: 349, vx: 0, vy: 0, live: true, trail: [], caught: false, lakeImmune: 0 };
  before = sim.score;
  for (i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('jackpot ramp hit pays +2,500', sim.score - before === 2500, 'gained=' + (sim.score - before));
  check('jackpot disarms after the hit', sim.mothershipAvailable === false && sim.stats.jackpots === 1,
    'available=' + sim.mothershipAvailable + ' jackpots=' + sim.stats.jackpots);
  // normal open ramp (not armed) still pays 500
  sim = g.createSim();
  sim.state = 'playing';
  sim.ramps[0].open = true;
  sim.ball = { x: 59, y: 336, vx: 0, vy: 0, live: true, trail: [], caught: false, lakeImmune: 0 };
  before = sim.score;
  for (i = 0; i < 120 && sim.score === before; i++) g.stepSim(sim, {}, g.STEP);
  check('un-armed open ramp still pays 500', sim.score - before === 500, 'gained=' + (sim.score - before));
})();

/* ---- parseChallenge ------------------------------------------------------ */
(function () {
  check('parseChallenge reads ?challenge=N', g.parseChallenge('?challenge=12345') === 12345);
  check('parseChallenge works without the ?', g.parseChallenge('challenge=999') === 999);
  check('parseChallenge finds it among other params', g.parseChallenge('?foo=1&challenge=42') === 42);
  check('parseChallenge rejects non-numbers', g.parseChallenge('?challenge=abc') === null);
  check('parseChallenge rejects zero', g.parseChallenge('?challenge=0') === null);
  check('parseChallenge rejects empty input', g.parseChallenge('') === null && g.parseChallenge(null) === null);
  check('challenge URL format', g.buildChallengeUrl(12345) === 'https://rwtraylor.github.io/galaxy-board/?challenge=12345');
})();

/* ---- Champion persistence logic (pure helper) ---------------------------- */
(function () {
  var c = g.nextChampion(null, 5000, 'YOU');
  check('first score becomes champion', c.score === 5000 && c.tag === 'YOU');
  check('lower score keeps the champion', g.nextChampion({ score: 8000, tag: 'ACE' }, 5000, 'YOU').tag === 'ACE');
  c = g.nextChampion({ score: 8000, tag: 'ACE' }, 9000, 'BOB');
  check('higher score passes the crown', c.score === 9000 && c.tag === 'BOB');
  check('equal score keeps the champion', g.nextChampion({ score: 8000, tag: 'ACE' }, 8000, 'YOU').tag === 'ACE');
})();

/* ---- QR matrix sanity ----------------------------------------------------- */
(function () {
  var m = g.qrMatrix(g.buildChallengeUrl(12345));
  check('QR auto version gives a square matrix >= 21', m.count >= 21 && m.count <= 177 && m.modules.length === m.count,
    'count=' + m.count);
  function finderAt(r0, c0) {
    // 7x7 finder: dark border + dark 3x3 center, light ring between
    for (var r = 0; r < 7; r++) {
      for (var c = 0; c < 7; c++) {
        var dark = m.modules[r0 + r][c0 + c];
        var edge = (r === 0 || r === 6 || c === 0 || c === 6);
        var center = (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        if (dark !== (edge || center)) return false;
      }
    }
    return true;
  }
  check('QR top-left finder pattern present', finderAt(0, 0));
  check('QR top-right finder pattern present', finderAt(0, m.count - 7));
  check('QR bottom-left finder pattern present', finderAt(m.count - 7, 0));
  var dark = 0;
  m.modules.forEach(function (row) { row.forEach(function (v) { if (v) dark++; }); });
  check('QR matrix has dark modules', dark > 100, 'dark=' + dark);
  // drawQRCode: white background + modules, quiet zone respected
  var calls = [];
  var fake = {
    set fillStyle(v) { this._fs = v; },
    get fillStyle() { return this._fs; },
    fillRect: function (x, y, w, h) { calls.push({ x: x, y: y, w: w, h: h, fs: this._fs }); }
  };
  var res = g.drawQRCode(fake, g.buildChallengeUrl(12345), 168);
  check('drawQRCode covers the full quiet-zone square first', calls.length > 0 && calls[0].fs === '#ffffff' && calls[0].w === res.px,
    'first=' + JSON.stringify(calls[0]) + ' px=' + res.px);
  check('drawQRCode draws black modules', calls.filter(function (c) { return c.fs === '#000000'; }).length > 100,
    'blackCalls=' + calls.filter(function (c) { return c.fs === '#000000'; }).length);
  check('drawQRCode quiet zone shifts the first module in', (function () {
    var blacks = calls.filter(function (c) { return c.fs === '#000000'; });
    var minX = Math.min.apply(null, blacks.map(function (c) { return c.x; }));
    return minX >= 4 * res.cell;
  })());
})();

/* ---- background music pattern (pure data) ------------------------------ */
// The loop: 100 BPM, 4 one-bar chords, 8 eighth-note steps per bar.
(function () {
  check('music loop is 32 eighth-note steps at 100 BPM',
    g.MUSIC_BPM === 100 && g.MUSIC_LOOP_STEPS === 32 && g.MUSIC_BARS === 4);
  check('music has 4 bars that wrap seamlessly',
    g.musicChordForBar(4) === g.musicChordForBar(0) &&
    g.musicChordForBar(7) === g.musicChordForBar(3));
  check('music chords each have 3 pad tones above 0 Hz',
    [0, 1, 2, 3].every(function (b) {
      var c = g.musicChordForBar(b);
      return c.pad.length === 3 && c.pad.every(function (f) { return f > 0; });
    }));
  check('music pad tones sit in a soft register (150-450 Hz)',
    [0, 1, 2, 3].every(function (b) {
      return g.musicChordForBar(b).pad.every(function (f) { return f >= 150 && f <= 450; });
    }));
  check('music bass roots match the chords (Am F C G)',
    g.musicBassForBar(0) === 110 && g.musicBassForBar(1) === 87.31 &&
    g.musicBassForBar(2) === 130.81 && g.musicBassForBar(3) === 98);
  check('music bass sits below the pad (root < lowest pad tone)',
    [0, 1, 2, 3].every(function (b) {
      var c = g.musicChordForBar(b);
      return c.root < Math.min.apply(null, c.pad);
    }));
})();

console.log('\n' + count + ' assertions, ' + (failures === 0 ? 'ALL PASSED' : failures + ' FAILED'));
process.exit(failures === 0 ? 0 : 1);

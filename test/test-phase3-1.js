/* SKYPIN — Phase 3.1 headless tests, updated for the resize.
   Ball one third smaller (18.3px, was 27.5px), highlight ring +
   sparkling tail (sim-side: star particles), music fix + drive
   (arp + 8th-note bass pulse).
   Pure-sim coverage only: no DOM, no canvas, no audio.
   Usage: node test/test-phase3-1.js — exits non-zero on any failure. */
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
function dist(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/* ---- smaller ball -------------------------------------------------------- */
check('BALL_R is 18.3 (one third smaller than the 27.5px comet ball)', g.BALL_R === 18.3, 'BALL_R=' + g.BALL_R);

/* The drain gap between the flipper tips at rest must be wider than the
   ball, or the ball could never leave the table — and not so wide that
   it drains constantly (about 1.3x the ball is the target). */
(function () {
  var sim = g.createSim();
  var fl = sim.flippers;
  var lt = { x: fl[0].px + Math.cos(fl[0].rest) * fl[0].len, y: fl[0].py + Math.sin(fl[0].rest) * fl[0].len };
  var rt = { x: fl[1].px + Math.cos(fl[1].rest) * fl[1].len, y: fl[1].py + Math.sin(fl[1].rest) * fl[1].len };
  var gap = rt.x - lt.x;
  check('drain gap between flipper tips fits the ~37px ball', gap > 2 * g.BALL_R && gap < 1.6 * 2 * g.BALL_R,
    'gap=' + gap.toFixed(1) + ' ball=' + (2 * g.BALL_R));
})();

/* The outlane mouth is now just wider than the ball (since the resize):
   a ball centered on the gap threads it and drains, while a ball rolling
   along the wall bridges the mouth and rolls on to the flipper.
   Forgiving, but real outlane drains happen. What must hold: the mouth
   is only a little wider than the ball, and it never wedges. */
(function () {
  var walls = g.buildWalls();
  var seg1 = walls[8], seg2 = walls[9]; // left funnel segments
  var mouth = dist(seg1.x2, seg1.y2, seg2.x1, seg2.y1);
  check('left outlane mouth is just wider than the ball', mouth > 2 * g.BALL_R && mouth < 1.3 * 2 * g.BALL_R,
    'mouth=' + mouth.toFixed(1) + ' ball=' + (2 * g.BALL_R));
  var seg1r = walls[10], seg2r = walls[11]; // right funnel segments
  var mouthR = dist(seg1r.x2, seg1r.y2, seg2r.x1, seg2r.y1);
  check('right outlane mouth is just wider than the ball', mouthR > 2 * g.BALL_R && mouthR < 1.3 * 2 * g.BALL_R,
    'mouth=' + mouthR.toFixed(1) + ' ball=' + (2 * g.BALL_R));
})();
(function () {
  // a ball dropped at the outlane mouth never wedges: after 3s it has
  // drained, left the mouth region, or is still moving
  var sim = playingSim();
  sim.ball = { x: 84, y: 580, vx: 0, vy: 250, live: true, trail: [], caught: false, lakeImmune: 0 };
  var drainsBefore = sim.stats.drains;
  stepN(sim, 600);
  var y1 = sim.ball.y, x1 = sim.ball.x;
  stepN(sim, 120);
  var moved = Math.abs(sim.ball.y - y1) + Math.abs(sim.ball.x - x1);
  var inMouth = sim.ball.y >= 575 && sim.ball.y <= 645 && sim.ball.x < 150;
  var ok = sim.stats.drains > drainsBefore || !inMouth || moved > 2 || !sim.ball.live;
  check('smaller ball never wedges in the outlane mouth', ok,
    'drains=' + sim.stats.drains + ' y=' + sim.ball.y.toFixed(0) + ' moved=' + moved.toFixed(1));
})();

/* Multiball serve spots must be clear of each other and of the primary
   serve for the ~37px ball. */
(function () {
  var sim = playingSim();
  var ok = g.launchMultiball(sim);
  var xs = sim.extraBalls.map(function (b) { return b.x; });
  check('multiball launches', ok && sim.extraBalls.length === 2, 'extras=' + sim.extraBalls.length);
  check('extra ships are clear of each other', Math.abs(xs[0] - xs[1]) >= 2 * g.BALL_R,
    'gap=' + Math.abs(xs[0] - xs[1]).toFixed(0));
  check('extra ships are clear of the primary serve', xs.every(function (x) { return Math.abs(x - 240) >= g.BALL_R; }),
    'xs=' + xs.join(','));
})();

/* ---- Comet tail ------------------------------------------------------------ */
/* A fast ball sheds twinkling star particles; the pool stays capped.
   Sampled over the run (not just at the end): a ball swallowed by the
   black hole mid-run stops shedding, and sparkles fade within 0.5s, so
   an end-of-run count can read 0 even when the tail worked. */
(function () {
  var sim = playingSim();
  sim.ball = { x: 240, y: 200, vx: 300, vy: 400, live: true, trail: [], caught: false, lakeImmune: 0 };
  var maxStars = 0, colors = [];
  for (var i = 0; i < 240; i++) { // 1s of fast play
    g.stepSim(sim, {}, g.STEP);
    if (i % 12 === 0) {
      var stars = sim.particles.filter(function (p) { return p.star; });
      if (stars.length > maxStars) maxStars = stars.length;
      stars.forEach(function (p) { if (colors.indexOf(p.color) < 0) colors.push(p.color); });
    }
  }
  check('fast ball sheds star sparkles', maxStars > 0, 'maxStars=' + maxStars);
  check('sparkles carry the comet colors', colors.length > 0 && colors.every(function (c) {
    return c === '#ffffff' || c === '#00f0ff' || c === '#ffe600';
  }), 'colors=' + colors.join(','));
})();
(function () {
  // the particle pool stays capped under sustained chaotic play
  var sim = playingSim();
  for (var i = 0; i < 2400; i++) { // 10s
    g.stepSim(sim, { left: i % 480 < 240, right: i % 480 >= 240 }, g.STEP);
    if (i % 240 === 0 && !sim.ball.live && sim.state === 'playing') g.serveBall(sim);
  }
  check('particle pool stays capped at 200', sim.particles.length <= 200,
    'particles=' + sim.particles.length);
})();

/* ---- Music: arp + driving 8th-note bass ------------------------------------ */
/* Pure pattern checks — the scheduler itself is proven by the real-audio
   probe (test/audio-probe.js), which records the actual WebAudio mix. */
(function () {
  check('music loop is 32 eighth-note steps', g.MUSIC_LOOP_STEPS === 32, 'steps=' + g.MUSIC_LOOP_STEPS);
  check('music tempo is 100 BPM', g.MUSIC_BPM === 100, 'bpm=' + g.MUSIC_BPM);
  var arpOk = true, arpDetail = '';
  for (var s = 0; s < g.MUSIC_LOOP_STEPS; s++) {
    var bar = Math.floor(s / 8);
    var chord = g.musicChordForBar(bar);
    var f = g.musicArpForStep(s);
    if (chord.pad.indexOf(f / 2) < 0) { arpOk = false; arpDetail = 'step ' + s + ' freq ' + f; break; }
  }
  check('arp plays every step on a chord tone one octave up', arpOk, arpDetail);
  var bassOk = true, bassDetail = '';
  for (var s2 = 0; s2 < g.MUSIC_LOOP_STEPS; s2++) {
    var bar2 = Math.floor(s2 / 8);
    var root = g.musicChordForBar(bar2).root;
    var want = (s2 % 2 === 0) ? root : root * 2;
    if (Math.abs(g.musicBassForStep(s2) - want) > 0.01) { bassOk = false; bassDetail = 'step ' + s2; break; }
  }
  check('bass pulses every 8th step, root then root an octave up', bassOk, bassDetail);
  check('arp sits in the phone-speaker band (349–784 Hz)', (function () {
    for (var s3 = 0; s3 < g.MUSIC_LOOP_STEPS; s3++) {
      var f3 = g.musicArpForStep(s3);
      if (f3 < 349 || f3 > 784) return false;
    }
    return true;
  })(), '');
})();

console.log('\n' + count + ' assertions, ' + (failures === 0 ? 'ALL PASSED' : failures + ' FAILED'));
process.exit(failures === 0 ? 0 : 1);

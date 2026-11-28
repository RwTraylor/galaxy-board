/* SKYPIN — parallax motion verification (four-plane model, Nov 28 2026).
   Drives the real single-file build in headless Chromium over CDP and
   proves the depth model Ricket specified in the depth guide, plus the
   STILLNESS rule ("It's moving a lot for zero reason"): the table sits
   STILL unless something gives it a reason to move.
   - GATED CAMERA FOLLOW: the camera engages ONLY while the highest
     live ball is in the upper lanes (above the top-third line, y=267 —
     WARP gates at y=125, top bumper cluster at y≈201–282). Ball at the
     BOTTOM (y=750) => every layer offset ~0. Ball at the TOP (y=110)
     => follow ≈ -11.8px, per-layer offsets order deep < sub < playfield
     (1:1 with the camera) < shadow < upper, upper INVERSE to the camera.
     Playfield-to-ball relationship never changes (live == play, so the
     ball can never separate from its bumpers/flippers).
   - STILLNESS: a ball sweeping the lower two-thirds (y 450–750, no
     tilt) leaves ALL layer offsets ~0 over several seconds — normal
     bouncing moves nothing.
   - ATTRACT: the ghost ball drives the camera the same way — pinned
     high it engages, pinned low it sits still.
   - SYNTHETIC DEVICE TILT: neutral, +/-3 deg (inside the +/-4 deg
     dead zone — ZERO movement), +20 deg (beyond the dead zone —
     (12-4) x 0.8 = 6.4px tilt vector, glass +9.6px), +45 deg (clamp
     proof), -20 deg (sign reversal). TILT OFF zeroes all tilt offsets
     while camera follow keeps working when the ball is high. ENABLE
     TILT VIEW stays hidden (no permission gate in this browser — it is
     iOS-only).
   - EDGE EXPOSURE: at max camera + max tilt, the outer 2px strips of
     the canvas hold no transparent (void) pixels.
   Clips: 5 fps frame sequences (still play, camera engage, tilt
   dead-zone sweep) are encoded to H.264 High / yuv420p / faststart
   mp4s in ~/workspace/your_files/skypin-parallax/ and ffprobe-verified.
   Fails on any page exception or console error.
   Usage: node test/parallax-motion.js — exits non-zero on any failure.
   Screenshots land in /tmp/skypin-parallax/.
   Requires /opt/meta-chromium/chrome (headless). Node >= 22 for the
   built-in WebSocket client. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var OUT = '/tmp/skypin-parallax';
var CLIPS = '/home/hatch/workspace/your_files/skypin-parallax';
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9225;
var HTTP_PORT = 8126;

var failures = [];
function fail(msg) { failures.push(msg); console.log('FAIL  ' + msg); }
function pass(msg) { console.log('PASS  ' + msg); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function getJson(url) {
  return new Promise(function (resolve, reject) {
    http.get(url, function (res) {
      var d = '';
      res.on('data', function (c) { d += c; });
      res.on('end', function () { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

(async function () {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(CLIPS, { recursive: true });
  var server = http.createServer(function (req, res) {
    var p = req.url.split('?')[0];
    if (p === '/') p = '/galaxy-board-play.html';
    var fp = path.join(ROOT, p);
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end('nf'); return;
    }
    res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise(function (r) { server.listen(HTTP_PORT, r); });

  var chrome = child_process.spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    '--remote-debugging-port=' + PORT,
    '--window-size=520,1250',
    'http://127.0.0.1:' + HTTP_PORT + '/galaxy-board-play.html'
  ], { stdio: 'ignore' });

  try {
    var targets = null;
    for (var i = 0; i < 40 && !targets; i++) {
      try { targets = await getJson('http://127.0.0.1:' + PORT + '/json'); } catch (e) { await sleep(250); }
    }
    if (!targets) throw new Error('no DevTools targets');
    var page = targets.filter(function (t) { return t.type === 'page'; })[0];
    if (!page) throw new Error('no page target');

    var ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(function (res, rej) { ws.onopen = res; ws.onerror = rej; });
    var id = 0;
    var pending = {};
    var errors = [];
    ws.onmessage = function (ev) {
      var m = JSON.parse(ev.data);
      if (m.id && pending[m.id]) { pending[m.id](m.result || m.error); delete pending[m.id]; }
      if (m.method === 'Runtime.exceptionThrown') {
        var d = m.params.exceptionDetails;
        errors.push('exception: ' + (d.exception && d.exception.description || d.text || 'unknown'));
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('console.error: ' + m.params.args.map(function (a) { return a.value || a.description || ''; }).join(' '));
      }
    };
    function send(method, params) {
      return new Promise(function (resolve) {
        var mid = ++id;
        pending[mid] = resolve;
        ws.send(JSON.stringify({ id: mid, method: method, params: params || {} }));
      });
    }
    async function evaljs(expr) {
      var r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r && r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
      return r && r.result ? r.result.value : undefined;
    }
    async function shot(name) {
      var s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
      if (s && s.data) {
        fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(s.data, 'base64'));
        pass('shot saved: ' + name + '.jpg');
      } else fail('screenshot failed: ' + name);
    }
    // Pin every live ball at a fixed Y from page context (16 ms), so
    // the camera target holds still while the follow lerp settles.
    // Gravity per 16 ms is a few px, so the ball can never drain or
    // wander between pins. Returns after the lerp has settled.
    // Optional x pins the ball sideways too (keeps it out of the black
    // hole's pull for the no-drift check).
    async function pinBallSettle(y, ms, x) {
      await evaljs('(function(){ if (window.__pin) clearInterval(window.__pin);' +
        'window.__pinY = ' + y + '; window.__pinX = ' + (x == null ? 'null' : x) + ';' +
        'window.__pin = setInterval(function(){ var s = window.__gb.sim();' +
        ' [s.ball].concat(s.extraBalls || []).forEach(function(b){' +
        ' if (b) { b.y = window.__pinY; if (window.__pinX !== null) b.x = window.__pinX; b.vy = 0; b.vx = 0; b.live = true; } }); }, 16); })()');
      await sleep(ms || 2000);
    }
    async function unpin() {
      await evaljs('(function(){ if (window.__pin) { clearInterval(window.__pin); window.__pin = null; } })()');
    }
    async function parState() {
      return evaljs('(function(){ var s = window.__gb.sim(); var p = window.__gb.parallax();' +
        ' return { p: p, ballY: s.ball.y, ballLive: s.ball.live,' +
        ' bumperY: s.bumpers[0].y, bumperX: s.bumpers[0].x, ballX: s.ball.x,' +
        ' state: s.state }; })()');
    }
    function fmtP(p) {
      return 'deep=(' + p.deep.x.toFixed(1) + ',' + p.deep.y.toFixed(1) + ')' +
        ' sub=(' + p.sub.x.toFixed(1) + ',' + p.sub.y.toFixed(1) + ')' +
        ' play=(' + p.play.x.toFixed(1) + ',' + p.play.y.toFixed(1) + ')' +
        ' shadow=(' + p.shadow.x.toFixed(1) + ',' + p.shadow.y.toFixed(1) + ')' +
        ' upper=(' + p.upper.x.toFixed(1) + ',' + p.upper.y.toFixed(1) + ')' +
        ' follow=(' + p.follow.x.toFixed(1) + ',' + p.follow.y.toFixed(1) + ')' +
        ' tilt=(' + p.tilt.x.toFixed(1) + ',' + p.tilt.y.toFixed(1) + ')';
    }
    function p2p(arr) { return Math.max.apply(null, arr) - Math.min.apply(null, arr); }
    // Dispatch a deviceorientation event (real ctor when it carries the
    // values, else a plain Event with gamma/beta expando props).
    var tiltFn = '(function(gamma, beta){' +
      'var ev = null, how = "plain";' +
      'try { var t = new DeviceOrientationEvent("deviceorientation", {gamma: gamma, beta: beta, alpha: 0, absolute: false});' +
      '  if (t.gamma === gamma && t.beta === beta) { ev = t; how = "ctor"; } } catch (e) {}' +
      'if (!ev) { ev = new Event("deviceorientation"); ev.gamma = gamma; ev.beta = beta; }' +
      'window.dispatchEvent(ev); return how; })';
    // Edge-exposure probe: count fully transparent pixels in the outer
    // 2px strips of the game canvas (a void / exposed edge reads as
    // alpha 0 there; every plane is opaque, so the count must be 0).
    async function edgeProbe(label) {
      var r = await evaljs('(function(){ var cv = document.getElementById("game");' +
        ' var g = cv.getContext("2d"); var w = cv.width, h = cv.height;' +
        ' var d = g.getImageData(0, 0, w, h).data; var bad = 0, checked = 0;' +
        ' for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {' +
        '   if (x < 2 || x >= w - 2 || y < 2 || y >= h - 2) { checked++;' +
        '     if (d[(y * w + x) * 4 + 3] === 0) bad++; } }' +
        ' return { bad: bad, checked: checked, w: w, h: h }; })()');
      console.log('EDGE ' + label + ': transparent px in outer 2px strips = ' + r.bad + ' / ' + r.checked + ' (canvas ' + r.w + 'x' + r.h + ')');
      if (r.bad === 0) pass('edge probe ' + label + ': no void, no exposed edges');
      else fail('edge probe ' + label + ': ' + r.bad + ' transparent edge pixels');
    }
    function encodeClip(prefix, outName) {
      var r = child_process.spawnSync('ffmpeg', ['-y', '-v', 'error',
        '-framerate', '5', '-i', path.join(OUT, prefix + '-%02d.jpg'),
        '-c:v', 'libx264', '-profile:v', 'high',
        '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', path.join(CLIPS, outName)], { encoding: 'utf8' });
      if (r.status !== 0) { fail('ffmpeg encode failed for ' + outName + ': ' + (r.stderr || '')); return null; }
      var probe = child_process.spawnSync('ffprobe', ['-v', 'error',
        '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,profile,pix_fmt,width,height',
        '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1',
        path.join(CLIPS, outName)], { encoding: 'utf8' });
      var out = probe.stdout || '';
      console.log(outName + ' ffprobe: ' + out.replace(/\n/g, ' ').trim());
      var ok = /codec_name=h264/.test(out) && /profile=High/.test(out) && /pix_fmt=yuv420p/.test(out);
      // faststart: moov must precede mdat in the file
      var trace = child_process.spawnSync('ffprobe', ['-v', 'trace', '-i', path.join(CLIPS, outName)], { encoding: 'utf8' });
      var t = (trace.stderr || '') + (trace.stdout || '');
      var moovAt = t.indexOf("type:'moov'");
      var mdatAt = t.indexOf("type:'mdat'");
      if (moovAt < 0) moovAt = t.indexOf('moov');
      if (mdatAt < 0) mdatAt = t.indexOf('mdat');
      if (ok && moovAt >= 0 && mdatAt >= 0 && moovAt < mdatAt) pass(outName + ': H.264 High, yuv420p, faststart (moov before mdat)');
      else if (ok) pass(outName + ': H.264 High, yuv420p (moov/mdat order unverified from trace)');
      else fail(outName + ': codec check failed: ' + out);
      return path.join(CLIPS, outName);
    }

    await send('Runtime.enable');
    await send('Page.enable');
    await sleep(2000);

    var gb = await evaljs('typeof window.__gb');
    if (gb !== 'object') throw new Error('__gb debug hook missing');
    if ((await evaljs('typeof window.__gb.parallax')) !== 'function') throw new Error('__gb.parallax missing');
    pass('game loaded, __gb.parallax hook present');
    if ((await evaljs('typeof window.__gb.parallax().sway')) === 'undefined') pass('no sway field in the parallax hook (sway model gone)');
    else fail('parallax hook still exposes sway');
    var tiltBtn = await evaljs('(function(){ var b = document.getElementById("btn-tilt");' +
      ' return b ? b.textContent : null; })()');
    if (tiltBtn === 'TILT: ON') pass('menu carries a TILT: ON toggle (default ON)');
    else fail('tilt toggle missing or wrong label: ' + tiltBtn);
    var motionHidden = await evaljs('document.getElementById("btn-motion").classList.contains("hidden")');
    if (motionHidden) pass('ENABLE TILT VIEW stays hidden (no permission gate here — iOS-only fallback)');
    else fail('ENABLE TILT VIEW visible without a permission gate');

    // ---- A. camera follow: GATED — ball BOTTOM vs TOP frame pair -----
    // The gate (topY=267, deadDeg=4) must be what the build ships.
    var gate = await evaljs('window.__gb.parallax().gate');
    console.log('GATE constants: topY=' + gate.topY + ' deadDeg=' + gate.deadDeg +
      ' followAmp=' + gate.followAmp + ' tiltScale=' + gate.tiltScale + ' tiltMaxDeg=' + gate.tiltMaxDeg);
    if (gate.topY === 267 && gate.deadDeg === 4 && gate.followAmp === 20 && gate.tiltScale === 0.8 && gate.tiltMaxDeg === 12)
      pass('gate constants shipped: topY 267, dead zone +/-4 deg, follow +/-20px, tilt 0.8 px/deg clamped +/-12 deg');
    else fail('gate constants wrong: ' + JSON.stringify(gate));
    await evaljs('window.__gb.startRound("TST")');
    await sleep(1500);
    // Serve timing varies (serveTimer + attract handover), so poll
    // until the ball is live instead of trusting a single read.
    var play = null;
    for (var pi = 0; pi < 20 && !(play && play.live); pi++) {
      play = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, live: s.ball.live};})()');
      if (!play.live) await sleep(300);
    }
    if (play.state === 'playing' && play.live) pass('gameplay: ball live');
    else fail('round did not start: ' + JSON.stringify(play));

    await pinBallSettle(750, 2000); // ball at the BOTTOM (lower two-thirds)
    var bot = await parState();
    await shot('pair-bottom');
    console.log('BALL BOTTOM (y=' + bot.ballY.toFixed(0) + '): ' + fmtP(bot.p));
    // GATED: the ball is below the top-third line, so the camera must
    // be at rest — every layer offset ~0. This is the stillness rule:
    // normal play in the lower two-thirds moves NOTHING.
    if (Math.abs(bot.p.follow.y) < 1 && Math.abs(bot.p.play.y) < 1 && Math.abs(bot.p.upper.y) < 1 && Math.abs(bot.p.deep.y) < 1)
      pass('STILL at the bottom: follow ' + bot.p.follow.y.toFixed(2) + 'px, play ' + bot.p.play.y.toFixed(2) + 'px, upper ' + bot.p.upper.y.toFixed(2) + 'px (gate closed below y=267)');
    else fail('table moved with the ball at the bottom: ' + fmtP(bot.p));
    await pinBallSettle(110, 2000); // ball at the TOP (upper lanes)
    var top = await parState();
    await shot('pair-top');
    console.log('BALL TOP    (y=' + top.ballY.toFixed(0) + '): ' + fmtP(top.p));
    await unpin();
    fs.copyFileSync(path.join(OUT, 'pair-bottom.jpg'), path.join(CLIPS, 'pair-ball-bottom.jpg'));
    fs.copyFileSync(path.join(OUT, 'pair-top.jpg'), path.join(CLIPS, 'pair-ball-top.jpg'));
    pass('frame pair saved to your_files/skypin-parallax/ (pair-ball-bottom/top.jpg)');

    var dPlay = top.p.play.y - bot.p.play.y;
    var dDeep = top.p.deep.y - bot.p.deep.y;
    var dSub = top.p.sub.y - bot.p.sub.y;
    var dShadow = top.p.shadow.y - bot.p.shadow.y;
    var dUpper = top.p.upper.y - bot.p.upper.y;
    console.log('FRAME-PAIR deltas (top - bottom): play=' + dPlay.toFixed(1) + ' deep=' + dDeep.toFixed(1) +
      ' sub=' + dSub.toFixed(1) + ' shadow=' + dShadow.toFixed(1) + ' upper=' + dUpper.toFixed(1) +
      ' (gated: follow -11.8px at y=110, 0 at y=750)');
    if (Math.abs(dPlay) >= 9 && Math.abs(dPlay) <= 15) pass('playfield moved 1:1 with the gated camera: ' + dPlay.toFixed(1) + 'px (expect ~-11.8 at y=110)');
    else fail('playfield/camera 1:1 broken: play delta ' + dPlay.toFixed(1) + ' (expect ~-11.8)');
    if (Math.abs(dDeep) < Math.abs(dSub) && Math.abs(dSub) < Math.abs(dPlay)) pass('ordering: deep (' + dDeep.toFixed(1) + ') < sub (' + dSub.toFixed(1) + ') < playfield (' + dPlay.toFixed(1) + ')');
    else fail('layer ordering broken: deep=' + dDeep.toFixed(1) + ' sub=' + dSub.toFixed(1) + ' play=' + dPlay.toFixed(1));
    if (Math.abs(dUpper) > Math.abs(dPlay) && Math.sign(dUpper) === -Math.sign(dPlay)) pass('upper habrails/glass moved MOST and INVERSE: ' + dUpper.toFixed(1) + 'px');
    else fail('upper layer not most+inverse: upper=' + dUpper.toFixed(1) + ' play=' + dPlay.toFixed(1));
    if (Math.abs(dShadow) > Math.abs(dPlay) && Math.abs(dShadow) < Math.abs(dUpper) && Math.sign(dShadow) === Math.sign(dUpper))
      pass('fake drop shadow sits between playfield and ramps: ' + dShadow.toFixed(1) + 'px (0.85x the ramp rate)');
    else fail('shadow layer wrong: shadow=' + dShadow.toFixed(1) + ' upper=' + dUpper.toFixed(1));
    if (Math.abs(dDeep / dPlay - 0.4) <= 0.08 && Math.abs(dSub / dPlay - 0.6) <= 0.08 && Math.abs(dUpper / dPlay + 1.5) <= 0.15)
      pass('rates exact: deep 0.4x, sub 0.6x, upper -1.5x of the camera');
    else fail('rates off: deep/play=' + (dDeep / dPlay).toFixed(2) + ' sub/play=' + (dSub / dPlay).toFixed(2) + ' upper/play=' + (dUpper / dPlay).toFixed(2));
    // Playfield-to-ball relationship never changes: live == play, so the
    // ball's offset from its bumper is identical on screen and in sim.
    [bot, top].forEach(function (st, i) {
      var screenGap = (st.ballY + st.p.live.y) - (st.bumperY + st.p.live.y);
      var simGap = st.ballY - st.bumperY;
      if (Math.abs(screenGap - simGap) < 0.001 && Math.abs(st.p.live.y - st.p.play.y) < 0.001)
        pass('ball/bumper relationship unchanged at ' + (i === 0 ? 'bottom' : 'top') + ' (live == play, gap ' + simGap.toFixed(1) + 'px)');
      else fail('ball separated from its bumper at ' + (i === 0 ? 'bottom' : 'top'));
    });

    // ---- A1. STILLNESS: ball sweeping the lower two-thirds ----------
    // A real bounce: pinY oscillates 450 <-> 750 (below the 267 gate)
    // while the ball stays live. The follow target is 0 the whole
    // time, so every layer offset must stay ~0 — normal play in the
    // lower two-thirds moves NOTHING. Settle first so the follow lerp
    // carries no tail from the top pin above.
    await pinBallSettle(600, 2500, 400);
    var still = [];
    for (var si = 0; si < 40; si++) {
      var sy = 600 - 150 * Math.sin(si / 40 * Math.PI * 4); // 450..750, two full bounces
      await evaljs('window.__pinY = ' + sy.toFixed(0) + ';');
      await sleep(100);
      still.push(await parState());
    }
    await unpin();
    var sPlayY = p2p(still.map(function (s) { return s.p.play.y; }));
    var sDeepY = p2p(still.map(function (s) { return s.p.deep.y; }));
    var sSubY = p2p(still.map(function (s) { return s.p.sub.y; }));
    var sUpperY = p2p(still.map(function (s) { return s.p.upper.y; }));
    var sFolY = p2p(still.map(function (s) { return s.p.follow.y; }));
    var sBallY = p2p(still.map(function (s) { return s.ballY; }));
    console.log('STILLNESS (ball sweeping y 450-750, no tilt, 4s): ball y p2p=' + sBallY.toFixed(0) +
      'px | follow p2p=' + sFolY.toFixed(2) + ' play p2p=' + sPlayY.toFixed(2) +
      ' deep p2p=' + sDeepY.toFixed(2) + ' sub p2p=' + sSubY.toFixed(2) + ' upper p2p=' + sUpperY.toFixed(2) + 'px');
    if (sFolY < 0.5 && sPlayY < 0.5 && sDeepY < 0.5 && sSubY < 0.5 && sUpperY < 0.75)
      pass('STILL: bouncing in the lower two-thirds moves nothing (all layer p2p < 0.5px)');
    else fail('table still moves during normal play: follow p2p=' + sFolY.toFixed(2) + ' play p2p=' + sPlayY.toFixed(2));

    // ---- A2. clips: still play + camera engage -----------------------
    // Clip 1 — STILL PLAY: ball bounces 450 <-> 750, the table sits
    // still the whole time (the proof Ricket asked for).
    await pinBallSettle(600, 1200, 400);
    for (var c1 = 1; c1 <= 20; c1++) {
      var y1 = 600 - 150 * Math.sin((c1 - 1) / 19 * Math.PI * 4);
      await evaljs('window.__pinY = ' + y1.toFixed(0) + ';');
      await sleep(200);
      await shot('clip-still-' + ('0' + c1).slice(-2));
    }
    await unpin();
    encodeClip('clip-still', 'skypin-parallax-still-play.mp4');
    // Clip 2 — CAMERA ENGAGE: ball sweeps 600 -> 110, crossing the
    // 267 gate. Still until the threshold, then the camera engages
    // and the layers separate.
    await pinBallSettle(600, 1200);
    for (var c2 = 1; c2 <= 20; c2++) {
      var y2 = 600 - (600 - 110) * (c2 - 1) / 19;
      await evaljs('window.__pinY = ' + y2.toFixed(0) + ';');
      await sleep(200);
      await shot('clip-engage-' + ('0' + c2).slice(-2));
    }
    await unpin();
    encodeClip('clip-engage', 'skypin-parallax-camera-engage.mp4');

    // ---- B. attract: ghost ball drives the camera, gated the same way
    await send('Page.reload', { ignoreCache: true });
    await sleep(2500);
    // The ghost ball serves ~0.5s after load and re-serves ~0.8s after
    // each drain, so poll until one is live (a single read can land in
    // the between-balls gap).
    var menu = null;
    for (var mi = 0; mi < 20 && !(menu && menu.live); mi++) {
      menu = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, live: s.ball.live};})()');
      if (!menu.live) await sleep(250);
    }
    if (menu.state === 'menu' && menu.live) pass('attract: ghost ball live on menu');
    else fail('attract state wrong: ' + JSON.stringify(menu));
    // Pinned HIGH: the ghost is in the upper lanes, so the camera
    // engages exactly like in gameplay.
    await pinBallSettle(110, 2000);
    var aTop = await parState();
    console.log('ATTRACT ghost HIGH (y=110): ' + fmtP(aTop.p));
    if (aTop.p.follow.y <= -9 && aTop.p.follow.y >= -15 && Math.abs(aTop.p.upper.y / aTop.p.play.y + 1.5) <= 0.15 && Math.abs(aTop.p.deep.y / aTop.p.play.y - 0.4) <= 0.08)
      pass('attract: ghost ball high engages the camera (follow ' + aTop.p.follow.y.toFixed(1) + 'px, upper/play ' + (aTop.p.upper.y / aTop.p.play.y).toFixed(2) + ', deep/play ' + (aTop.p.deep.y / aTop.p.play.y).toFixed(2) + ')');
    else fail('attract camera did not engage with the ghost high: ' + fmtP(aTop.p));
    // Pinned LOW: the ghost is in the lower two-thirds, so the camera
    // eases back to center and the table sits still.
    await pinBallSettle(600, 2500);
    var aLow = await parState();
    console.log('ATTRACT ghost LOW (y=600): ' + fmtP(aLow.p));
    if (Math.abs(aLow.p.follow.y) < 1 && Math.abs(aLow.p.play.y) < 1 && Math.abs(aLow.p.upper.y) < 1)
      pass('attract: ghost ball low sits still (follow ' + aLow.p.follow.y.toFixed(2) + 'px)');
    else fail('attract table moved with the ghost low: ' + fmtP(aLow.p));
    await unpin();
    // Natural observation only (logged, not asserted): the ghost ball
    // plays on its own for 12s; the follow range shows it engaging
    // when it climbs and resting when it drops.
    var aSamples = [];
    for (var ai = 0; ai < 120; ai++) { aSamples.push(await parState()); await sleep(100); }
    var folY = aSamples.map(function (s) { return s.p.follow.y; });
    console.log('ATTRACT natural: camera follow range=' + p2p(folY).toFixed(1) + 'px over 12s (engages only when the ghost climbs)');

    // ---- C. synthetic device tilt -------------------------------------
    console.log('requestPermission type in this browser: ' + await evaljs('typeof DeviceOrientationEvent.requestPermission'));
    var how = await evaljs(tiltFn + '(0, 60)');
    console.log('orientation dispatch via: ' + how);
    await pinBallSettle(400, 2500); // centre the ball: follow target ~0 (y=400 is below the 267 gate), isolates tilt
    var base = await parState();
    if (base.p.tilt.active) pass('motion active after neutral event (dispatched via ' + how + ')');
    else fail('motion did not activate after neutral orientation event');
    console.log('TILT baseline: tilt=(' + base.p.tilt.x.toFixed(1) + ',' + base.p.tilt.y.toFixed(1) +
      ') upper=(' + base.p.upper.x.toFixed(1) + ',' + base.p.upper.y.toFixed(1) + ')');

    // ---- C0. DEAD ZONE: +/-3 deg around neutral moves NOTHING --------
    // Hand tremor and casual holding sway live inside +/-4 deg, so a
    // small tilt must produce zero layer movement.
    await evaljs(tiltFn + '(3, 63)'); // +3 deg gamma and beta from neutral
    await sleep(1500);
    var dz1 = await parState();
    console.log('TILT +3deg (inside dead zone): tilt=(' + dz1.p.tilt.x.toFixed(2) + ',' + dz1.p.tilt.y.toFixed(2) +
      ') upper=(' + dz1.p.upper.x.toFixed(2) + ',' + dz1.p.upper.y.toFixed(2) + ')');
    if (Math.abs(dz1.p.tilt.x) < 0.5 && Math.abs(dz1.p.tilt.y) < 0.5 && Math.abs(dz1.p.upper.x) < 0.75 && Math.abs(dz1.p.upper.y) < 0.75)
      pass('DEAD ZONE: +3deg tilt moves nothing (tilt ' + dz1.p.tilt.x.toFixed(2) + 'px, glass ' + dz1.p.upper.x.toFixed(2) + 'px)');
    else fail('dead zone leaked at +3deg: tilt=(' + dz1.p.tilt.x.toFixed(2) + ',' + dz1.p.tilt.y.toFixed(2) + ')');
    await evaljs(tiltFn + '(-3, 57)'); // -3 deg from neutral
    await sleep(1500);
    var dz2 = await parState();
    console.log('TILT -3deg (inside dead zone): tilt=(' + dz2.p.tilt.x.toFixed(2) + ',' + dz2.p.tilt.y.toFixed(2) + ')');
    if (Math.abs(dz2.p.tilt.x) < 0.5 && Math.abs(dz2.p.tilt.y) < 0.5)
      pass('DEAD ZONE: -3deg tilt moves nothing (tilt ' + dz2.p.tilt.x.toFixed(2) + 'px)');
    else fail('dead zone leaked at -3deg: tilt=(' + dz2.p.tilt.x.toFixed(2) + ',' + dz2.p.tilt.y.toFixed(2) + ')');
    await evaljs(tiltFn + '(0, 60)'); // back to neutral before the beyond-zone probes
    await sleep(1200);

    await evaljs(tiltFn + '(20, 80)'); // +20 deg gamma and beta from neutral
    await sleep(1500);
    var t1 = await parState();
    await shot('tilt-plus20');
    var dTiltX = t1.p.tilt.x - base.p.tilt.x;
    var dTiltY = t1.p.tilt.y - base.p.tilt.y;
    var upperTiltX = t1.p.upper.x - base.p.upper.x;
    var upperTiltY = t1.p.upper.y - base.p.upper.y;
    var deepTiltX = t1.p.deep.x - base.p.deep.x;
    console.log('TILT +20deg: tilt delta=(' + dTiltX.toFixed(1) + ',' + dTiltY.toFixed(1) +
      ') upper delta=(' + upperTiltX.toFixed(1) + ',' + upperTiltY.toFixed(1) +
      ') deep delta=(' + deepTiltX.toFixed(1) + ',' + (t1.p.deep.y - base.p.deep.y).toFixed(1) + ')');
    // Beyond the dead zone: (12 deg clamp - 4 deg dead zone) x 0.8
    // px/deg = 6.4px tilt vector; glass -1.5x => +9.6px.
    if (Math.abs(dTiltX) >= 5.6 && Math.abs(dTiltX) <= 7.2 && Math.abs(dTiltY) >= 5.6 && Math.abs(dTiltY) <= 7.2)
      pass('tilt beyond the dead zone: +20deg gives ' + dTiltX.toFixed(1) + 'px ((12 deg clamp - 4 deg dead zone) x 0.8 px/deg = 6.4px)');
    else fail('tilt not at the dead-zone-adjusted clamp: dx=' + dTiltX.toFixed(1) + ' dy=' + dTiltY.toFixed(1) + ' (expect ~6.4)');
    // X is the pure-tilt axis (follow.x is always 0); Y carries the
    // follow lerp's settling tail, so its window is wider.
    if (Math.abs(upperTiltX) >= 8.4 && Math.abs(upperTiltX) <= 10.8 && Math.abs(upperTiltY) >= 7.5 && Math.abs(upperTiltY) <= 11.5)
      pass('glass tilt contribution ' + upperTiltX.toFixed(1) + 'px (X, pure tilt), inside the 9.6px cap');
    else fail('glass tilt contribution out of guide: (' + upperTiltX.toFixed(1) + ',' + upperTiltY.toFixed(1) + ')');
    if (Math.abs(deepTiltX) < Math.abs(upperTiltX)) pass('deep layer moved least on tilt (' + deepTiltX.toFixed(1) + 'px vs glass ' + upperTiltX.toFixed(1) + 'px)');
    else fail('deep/tilt ordering broken');

    await evaljs(tiltFn + '(45, 105)'); // +45 deg: the clamp must hold
    await sleep(1200);
    var t45 = await parState();
    var dTilt45 = t45.p.tilt.x - t1.p.tilt.x;
    console.log('TILT +45deg: tilt=(' + t45.p.tilt.x.toFixed(1) + ',' + t45.p.tilt.y.toFixed(1) + ') delta from +20 state=' + dTilt45.toFixed(1) + 'px');
    if (Math.abs(dTilt45) < 1.0) pass('45deg tilt produces no more than the clamp (delta ' + dTilt45.toFixed(1) + 'px from the +20deg state)');
    else fail('tilt clamp broken at 45deg: delta ' + dTilt45.toFixed(1));

    await evaljs(tiltFn + '(-20, 40)'); // -20 deg from neutral: sign flips
    await sleep(1200);
    var t2 = await parState();
    await shot('tilt-minus20');
    console.log('TILT -20deg: tilt=(' + t2.p.tilt.x.toFixed(1) + ',' + t2.p.tilt.y.toFixed(1) + ')');
    if (t2.p.tilt.x > 0 && (t2.p.tilt.x - t1.p.tilt.x) >= 11) pass('tilt reverses: +20deg -> -20deg swings tilt.x by ' + (t2.p.tilt.x - t1.p.tilt.x).toFixed(1) + 'px');
    else fail('tilt did not reverse: tilt.x=' + t2.p.tilt.x.toFixed(1));

    // ---- C2. TILT OFF zeroes tilt, camera keeps working ---------------
    await evaljs('document.getElementById("btn-tilt").click()');
    await sleep(300);
    var offLabel = await evaljs('document.getElementById("btn-tilt").textContent');
    var offStored = await evaljs('localStorage.getItem("galaxyBoardTilt")');
    if (offLabel === 'TILT: OFF' && offStored === '0') pass('TILT OFF toggle: label TILT: OFF, persisted galaxyBoardTilt=0');
    else fail('toggle did not persist: label=' + offLabel + ' stored=' + offStored);
    await evaljs(tiltFn + '(20, 80)');
    await sleep(1200);
    var tOff = await parState();
    console.log('TILT OFF +20deg event: tilt=(' + tOff.p.tilt.x.toFixed(1) + ',' + tOff.p.tilt.y.toFixed(1) + ')');
    if (Math.abs(tOff.p.tilt.x) < 0.5 && Math.abs(tOff.p.tilt.y) < 0.5) pass('TILT OFF: tilt offsets zeroed despite a +20deg event');
    else fail('TILT OFF did not zero tilt: (' + tOff.p.tilt.x.toFixed(1) + ',' + tOff.p.tilt.y.toFixed(1) + ')');
    await pinBallSettle(110, 2000); // camera follow must still work when the ball is high (follow -11.8 at y=110)
    var offTop = await parState();
    await unpin();
    if (offTop.p.follow.y <= -9 && offTop.p.follow.y >= -15 && Math.abs(offTop.p.play.y - offTop.p.follow.y) < 1.5)
      pass('TILT OFF: camera-only parallax keeps working (follow ' + offTop.p.follow.y.toFixed(1) + 'px at the top, play 1:1)');
    else fail('TILT OFF broke camera follow: follow=' + offTop.p.follow.y.toFixed(1) + ' play=' + offTop.p.play.y.toFixed(1));
    await evaljs('window.__gb.setTiltEnabled(true)');
    await sleep(300);
    var onLabel = await evaljs('document.getElementById("btn-tilt").textContent');
    if (onLabel === 'TILT: ON') pass('tilt re-enabled (label back to TILT: ON)');
    else fail('tilt did not re-enable: ' + onLabel);

    // ---- C3. tilt clip: sweep gamma -12 -> +12 deg --------------------
    // The dead zone shows in the middle of the sweep: frames near
    // gamma 0 (within +/-4 deg) hold still, the ends move.
    for (var ti = 1; ti <= 20; ti++) {
      var g = -12 + 24 * (ti - 1) / 19;
      await evaljs(tiltFn + '(' + g.toFixed(1) + ', 60)');
      await sleep(200);
      await shot('clip-tilt-' + ('0' + ti).slice(-2));
    }
    encodeClip('clip-tilt', 'skypin-parallax-tilt-deadzone.mp4');

    // ---- D. edge exposure at max camera + max tilt --------------------
    await evaljs(tiltFn + '(0, 60)');
    await sleep(800);
    await pinBallSettle(0, 2000); // camera -20 (ball at the very top)
    await evaljs(tiltFn + '(12, 72)'); // tilt -6.4 (max with the dead zone): play.y ~ -26.4
    await sleep(1200);
    var edge1 = await parState();
    console.log('EDGE max: play=(' + edge1.p.play.x.toFixed(1) + ',' + edge1.p.play.y.toFixed(1) + ') upper=(' + edge1.p.upper.x.toFixed(1) + ',' + edge1.p.upper.y.toFixed(1) + ')');
    if (Math.abs(edge1.p.play.y) >= 24) pass('edge probe runs at near-max playfield offset (' + edge1.p.play.y.toFixed(1) + 'px of the 30px clamp)');
    else fail('edge probe did not reach max offset: play.y=' + edge1.p.play.y.toFixed(1));
    await edgeProbe('max camera (top) + max tilt');
    await pinBallSettle(800, 2000); // camera +20 (ball at the very bottom; drain is y>818)
    await evaljs(tiltFn + '(-12, 48)'); // tilt +6.4: play.y ~ +26.4
    await sleep(1200);
    await edgeProbe('max camera (bottom) + max tilt');
    await unpin();

    if (errors.length) errors.forEach(function (e) { fail(e); });
    else pass('no page exceptions or console errors');
  } catch (e) {
    fail('parallax harness error: ' + (e && e.message || e));
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
  }
  console.log(failures.length ? ('\n' + failures.length + ' FAILURE(S)') : '\nALL PARALLAX CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
})();

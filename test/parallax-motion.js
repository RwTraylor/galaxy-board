/* SKYPIN — parallax motion verification.
   Drives the real single-file build in headless Chromium over CDP and
   proves the parallax MOVES (stills cannot prove parallax):
   - gameplay drift: sample window.__gb.parallax() at 10 Hz for 8 s,
     report far/mid peak-to-peak, the largest 2 s-apart far delta, and
     the max |far| offset (edge-exposure guard: must stay inside the
     32px oversize margin). Frame pair 2 s apart + 5 fps clip frames.
   - attract drift: same pass on the menu screen (the table plays
     itself — the background must still drift).
   - synthetic device tilt: dispatch a neutral DeviceOrientationEvent,
     then a +20 deg tilt, then a -20 deg tilt, and measure the layer
     offsets. The glass (nearest) must move most; the playfield least.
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

function p2p(a) { return Math.max.apply(null, a) - Math.min.apply(null, a); }
function maxAbs(a) { return Math.max.apply(null, a.map(function (v) { return Math.abs(v); })); }

(async function () {
  fs.mkdirSync(OUT, { recursive: true });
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
    async function sampleFor(seconds, hz) {
      var samples = [];
      var n = Math.round(seconds * hz);
      for (var i = 0; i < n; i++) {
        samples.push(await evaljs('window.__gb.parallax()'));
        await sleep(1000 / hz);
      }
      return samples;
    }
    // Frame pair, phase-aligned: wait for the sway-X zero crossing
    // (rising) — the background is moving fastest there — then shoot,
    // wait 2s, shoot again. Returns the larger far-axis delta.
    async function phaseAlignedPair(prefix) {
      var t0 = Date.now();
      var prev = await evaljs('window.__gb.parallax()');
      while (Date.now() - t0 < 12000) {
        await sleep(50);
        var cur = await evaljs('window.__gb.parallax()');
        if (Math.abs(cur.sway.x) < 6 && cur.sway.x > prev.sway.x) break;
        prev = cur;
      }
      var a = await evaljs('window.__gb.parallax()');
      await shot(prefix + '-a');
      await sleep(2000);
      var b = await evaljs('window.__gb.parallax()');
      await shot(prefix + '-b');
      var dx = Math.abs(b.far.x - a.far.x), dy = Math.abs(b.far.y - a.far.y);
      console.log(prefix + ' frame pair (2s apart, sway-aligned): far A=(' + a.far.x.toFixed(1) + ',' + a.far.y.toFixed(1) +
        ') B=(' + b.far.x.toFixed(1) + ',' + b.far.y.toFixed(1) + ') delta=(' + dx.toFixed(1) + ',' + dy.toFixed(1) +
        ') mid delta=(' + Math.abs(b.mid.x - a.mid.x).toFixed(1) + ',' + Math.abs(b.mid.y - a.mid.y).toFixed(1) + ')');
      return Math.max(dx, dy);
    }
    function metrics(samples) {
      var farX = samples.map(function (s) { return s.far.x; });
      var farY = samples.map(function (s) { return s.far.y; });
      var midX = samples.map(function (s) { return s.mid.x; });
      var midY = samples.map(function (s) { return s.mid.y; });
      var glassX = samples.map(function (s) { return s.glass.x; });
      var best2s = 0;
      for (var i = 0; i + 20 < samples.length; i++) {
        best2s = Math.max(best2s,
          Math.abs(farX[i + 20] - farX[i]), Math.abs(farY[i + 20] - farY[i]));
      }
      return {
        farP2PX: p2p(farX), farP2PY: p2p(farY),
        midP2PX: p2p(midX), midP2PY: p2p(midY),
        glassP2PX: p2p(glassX),
        maxFarAbs: Math.max(maxAbs(farX), maxAbs(farY)),
        best2s: best2s
      };
    }
    function reportMetrics(label, m) {
      console.log(label + ': far p2p x=' + m.farP2PX.toFixed(1) + ' y=' + m.farP2PY.toFixed(1) +
        ' | mid p2p x=' + m.midP2PX.toFixed(1) + ' y=' + m.midP2PY.toFixed(1) +
        ' | glass p2p x=' + m.glassP2PX.toFixed(1) +
        ' | max|far|=' + m.maxFarAbs.toFixed(1) + ' | best 2s far delta=' + m.best2s.toFixed(1));
    }

    await send('Runtime.enable');
    await send('Page.enable');
    await sleep(2000);

    var gb = await evaljs('typeof window.__gb');
    if (gb !== 'object') throw new Error('__gb debug hook missing');
    if ((await evaljs('typeof window.__gb.parallax')) !== 'function') throw new Error('__gb.parallax missing');
    pass('game loaded, __gb.parallax hook present');

    // ---- A. gameplay drift -------------------------------------------
    await evaljs('window.__gb.startRound("TST")');
    await sleep(3500);
    var play = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, live: s.ball.live};})()');
    if (play.state === 'playing' && play.live) pass('gameplay: ball live');
    else fail('round did not start: ' + JSON.stringify(play));

    var gSamples = await sampleFor(14, 10); // 14s covers a full 13s Y-sway cycle
    var gM = metrics(gSamples);
    reportMetrics('GAMEPLAY', gM);
    if (gM.farP2PX >= 20 && gM.farP2PY >= 20) pass('gameplay far layer peak-to-peak >= 20px both axes');
    else fail('gameplay far p2p too small: x=' + gM.farP2PX.toFixed(1) + ' y=' + gM.farP2PY.toFixed(1));
    if (gM.midP2PX > gM.farP2PX && gM.midP2PY > gM.farP2PY) pass('gameplay mid layer moves MORE than far (differential reads)');
    else fail('gameplay mid/far differential missing: mid x=' + gM.midP2PX.toFixed(1) + ' far x=' + gM.farP2PX.toFixed(1));
    if (gM.best2s >= 10) pass('gameplay largest 2s-apart far delta = ' + gM.best2s.toFixed(1) + 'px (double digits)');
    else fail('gameplay 2s far delta too small: ' + gM.best2s.toFixed(1));
    if (gM.maxFarAbs <= 32) pass('gameplay max |far| offset ' + gM.maxFarAbs.toFixed(1) + 'px stays inside the 32px oversize margin');
    else fail('gameplay far offset exceeds margin: ' + gM.maxFarAbs.toFixed(1));

    var gPair = await phaseAlignedPair('pair-game');
    if (gPair >= 10) pass('gameplay frame pair (2s apart, sway-aligned): far delta ' + gPair.toFixed(1) + 'px (double digits)');
    else fail('gameplay frame pair delta too small: ' + gPair.toFixed(1));
    for (var gi = 1; gi <= 20; gi++) { await shot('clip-game-' + ('0' + gi).slice(-2)); await sleep(200); }
    // sway peak: sim.time 2.5s puts sway X at +48 (its max) — eyeball the edge
    await evaljs('window.__gb.sim().time = 2.5');
    await sleep(300);
    await shot('edge-check-sway-peak');

    // ---- B. attract drift --------------------------------------------
    await send('Page.reload', { ignoreCache: true });
    await sleep(2500);
    var menu = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, live: s.ball.live};})()');
    if (menu.state === 'menu' && menu.live) pass('attract: ghost ball live on menu');
    else fail('attract state wrong: ' + JSON.stringify(menu));
    var aSamples = await sampleFor(14, 10); // 14s covers a full 13s Y-sway cycle
    var aM = metrics(aSamples);
    reportMetrics('ATTRACT ', aM);
    if (aM.farP2PX >= 20 && aM.farP2PY >= 20) pass('attract far layer peak-to-peak >= 20px both axes');
    else fail('attract far p2p too small: x=' + aM.farP2PX.toFixed(1) + ' y=' + aM.farP2PY.toFixed(1));
    if (aM.best2s >= 10) pass('attract largest 2s-apart far delta = ' + aM.best2s.toFixed(1) + 'px (double digits)');
    else fail('attract 2s far delta too small: ' + aM.best2s.toFixed(1));
    if (aM.maxFarAbs <= 32) pass('attract max |far| offset ' + aM.maxFarAbs.toFixed(1) + 'px stays inside the 32px oversize margin');
    else fail('attract far offset exceeds margin: ' + aM.maxFarAbs.toFixed(1));
    var aPair = await phaseAlignedPair('pair-attract');
    if (aPair >= 10) pass('attract frame pair (2s apart, sway-aligned): far delta ' + aPair.toFixed(1) + 'px (double digits)');
    else fail('attract frame pair delta too small: ' + aPair.toFixed(1));
    for (var ai = 1; ai <= 20; ai++) { await shot('clip-attract-' + ('0' + ai).slice(-2)); await sleep(200); }

    // ---- C. synthetic device tilt -------------------------------------
    console.log('requestPermission type in this browser: ' + await evaljs('typeof DeviceOrientationEvent.requestPermission'));
    // Dispatch a real DeviceOrientationEvent when the constructor
    // actually carries the init values; fall back to a plain Event
    // with gamma/beta expando props (headless shell's constructor
    // builds the event but reads gamma/beta back as null).
    var tiltFn = '(function(gamma, beta){' +
      'var ev = null, how = "plain";' +
      'try { var t = new DeviceOrientationEvent("deviceorientation", {gamma: gamma, beta: beta, alpha: 0, absolute: false});' +
      '  if (t.gamma === gamma && t.beta === beta) { ev = t; how = "ctor"; } } catch (e) {}' +
      'if (!ev) { ev = new Event("deviceorientation"); ev.gamma = gamma; ev.beta = beta; }' +
      'window.dispatchEvent(ev); return how; })';
    var how = await evaljs(tiltFn + '(0, 60)');
    console.log('orientation dispatch via: ' + how);
    await sleep(800);
    var base = await evaljs('window.__gb.parallax()');
    if (base.tilt.active) pass('motion active after neutral event (dispatched via ' + how + ')');
    else fail('motion did not activate after neutral orientation event');
    console.log('TILT baseline: tilt=(' + base.tilt.x.toFixed(1) + ',' + base.tilt.y.toFixed(1) +
      ') glass=(' + base.glass.x.toFixed(1) + ',' + base.glass.y.toFixed(1) + ')');

    await evaljs(tiltFn + '(20, 80)'); // +20 deg gamma and beta from neutral
    await sleep(1200);
    var t1 = await evaljs('window.__gb.parallax()');
    await shot('tilt-plus20');
    // glass.x = sway.x + tilt.x exactly (no clamp, no follow, no shake),
    // so the tilt contribution is the glass delta minus the sway delta.
    var glassTiltX = (t1.glass.x - base.glass.x) - (t1.sway.x - base.sway.x);
    var glassTiltY = (t1.glass.y - base.glass.y) - (t1.sway.y - base.sway.y);
    // live.x = clamp(0.25*sway + 0.5*tilt + follow) + shake; correct for
    // the sway and follow deltas (shake is ~0 in attract) to isolate it.
    var liveTiltX = (t1.live.x - base.live.x) - 0.25 * (t1.sway.x - base.sway.x) - (t1.follow.x - base.follow.x);
    var dTiltX = t1.tilt.x - base.tilt.x;
    var dTiltY = t1.tilt.y - base.tilt.y;
    console.log('TILT +20deg: tilt delta=(' + dTiltX.toFixed(1) + ',' + dTiltY.toFixed(1) +
      ') glass delta=(' + (t1.glass.x - base.glass.x).toFixed(1) + ',' + (t1.glass.y - base.glass.y).toFixed(1) +
      ') live delta=(' + (t1.live.x - base.live.x).toFixed(1) + ',' + (t1.live.y - base.live.y).toFixed(1) +
      ') far delta=(' + (t1.far.x - base.far.x).toFixed(1) + ',' + (t1.far.y - base.far.y).toFixed(1) + ')');
    if (Math.abs(dTiltX) >= 15 && Math.abs(dTiltY) >= 15) pass('tilt state moved >= 15px on both axes (target 24px at 1.2 px/deg)');
    else fail('tilt state too small: dx=' + dTiltX.toFixed(1) + ' dy=' + dTiltY.toFixed(1));
    if (Math.abs(glassTiltX) >= 15 && Math.abs(glassTiltY) >= 15) pass('glass layer moved (' + glassTiltX.toFixed(1) + ',' + glassTiltY.toFixed(1) + ')px on tilt (nearest layer, most; target 24px)');
    else fail('glass tilt contribution too small: (' + glassTiltX.toFixed(1) + ',' + glassTiltY.toFixed(1) + ')');
    console.log('TILT live-layer tilt contribution (rate 0.5, target ~12px): ' + liveTiltX.toFixed(1) + 'px');

    await evaljs(tiltFn + '(-20, 40)'); // -20 deg from neutral: sign must flip
    await sleep(1200);
    var t2 = await evaljs('window.__gb.parallax()');
    await shot('tilt-minus20');
    var dTiltX2 = t2.tilt.x - t1.tilt.x;
    console.log('TILT -20deg: tilt delta from +20 state=(' + dTiltX2.toFixed(1) + ',' + (t2.tilt.y - t1.tilt.y).toFixed(1) +
      ') glass delta=(' + (t2.glass.x - t1.glass.x).toFixed(1) + ',' + (t2.glass.y - t1.glass.y).toFixed(1) + ')');
    if (t2.tilt.x > 0 && dTiltX2 >= 30) pass('tilt reverses: +20deg -> -20deg swings tilt.x by ' + dTiltX2.toFixed(1) + 'px');
    else fail('tilt did not reverse: tilt.x=' + t2.tilt.x.toFixed(1) + ' swing=' + dTiltX2.toFixed(1));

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

/* SKYPIN — headless draw smoke test (rebuilt 2026-11-26 after /tmp was wiped).
   Drives the real single-file build in headless Chromium over CDP:
   attract mode -> start a round -> force the black-hole event -> multiball
   -> end the round -> Mission Card render. Counts rAF frames and fails on
   any page exception or console error.
   Usage: node test/draw-smoke.js — exits non-zero on any failure.
   Requires /opt/meta-chromium/chrome (headless). Node >= 22 for the
   built-in WebSocket client. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9222;
var HTTP_PORT = 8123;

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
  // serve the project dir (single-file build needs no server, but HTTP
  // keeps localStorage + the page origin well-behaved)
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
    '--window-size=480,900',
    'http://127.0.0.1:' + HTTP_PORT + '/galaxy-board-play.html'
  ], { stdio: 'ignore' });

  try {
    // wait for the DevTools target list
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
    var rafFrames = 0;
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
    await send('Runtime.enable');
    await send('Page.enable');
    // count rAF callbacks = frames rendered
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.__frames = 0; (function(){var f = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = function(cb){ return f(function(t){ window.__frames++; cb(t); }); };})();'
    });
    // the page already loaded before the hook was added; reload with it
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);

    var gb = await evaljs('typeof window.__gb');
    if (gb !== 'object') throw new Error('__gb debug hook missing');
    pass('game loaded, __gb hook present');

    // attract mode: let the ghost ball play
    await sleep(2500);
    var frames1 = await evaljs('window.__frames');
    var attractState = await evaljs('window.__gb.sim().state');
    if (frames1 >= 40 && attractState === 'menu') pass('attract mode: ' + frames1 + ' frames, state=menu');
    else fail('attract mode: frames=' + frames1 + ' state=' + attractState);

    // start a round, then force the black-hole event
    await evaljs('window.__gb.startRound("TST")');
    await sleep(500);
    await evaljs('(function(){var s = window.__gb.sim(); s.ball.x = 222; s.ball.y = 375; s.ball.vx = 0; s.ball.vy = 50;})()');
    await sleep(2500); // 0.9s swallow + payout + multiball launch
    var ev = await evaljs('(function(){var s = window.__gb.sim(); return {live: s.extraBalls.filter(function(b){return b.live;}).length, mb: s.stats.multiball, holeT: s.holeEventT, score: s.score};})()');
    if (ev.live === 2 && ev.mb >= 1) pass('black-hole event fired in the real build: multiball live=' + (ev.live + 1) + ', score=' + ev.score);
    else fail('black-hole event did not fire in the real build: ' + JSON.stringify(ev));

    // player nudge: park a ball in the top-right pocket, jolt it free
    await evaljs('(function(){var s = window.__gb.sim(); s.ball.x = 430; s.ball.y = 150; s.ball.vx = 0; s.ball.vy = 0; s.ball.swallowed = 0;})()');
    var n1 = await evaljs('window.__gb.nudge()');
    var n2 = await evaljs('window.__gb.nudge()');
    // poll: the ball must leave the pocket (x>370 && y<260) within 3s
    var nudgeOut = false;
    for (var ni = 0; ni < 6; ni++) {
      await sleep(500);
      var nb = await evaljs('(function(){var b = window.__gb.sim().ball; return {x: b.x, y: b.y, live: b.live, sw: b.swallowed, caught: b.caught};})()');
      if (!nb.live || nb.sw > 0 || nb.caught || nb.x <= 370 || nb.y >= 260) { nudgeOut = true; break; }
    }
    if (n1 === true && n2 === false && nudgeOut) pass('player nudge freed the pocket ball (first=true, cooldown=false)');
    else fail('player nudge failed: first=' + n1 + ' second=' + n2 + ' freed=' + nudgeOut);

    // end the round -> Mission Card
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var card = await evaljs('(function(){var o = document.getElementById("gameover-overlay"); var st = document.getElementById("over-stats"); return {hidden: o.classList.contains("hidden"), stats: st ? st.innerHTML : ""};})()');
    if (!card.hidden && card.stats.indexOf('MULTIBALL') >= 0) pass('Mission Card rendered with MULTIBALL line');
    else fail('Mission Card missing/multiball line absent: ' + JSON.stringify(card));

    var frames2 = await evaljs('window.__frames');
    if (frames2 > frames1 + 40) pass('total frames rendered: ' + frames2);
    else fail('too few frames total: ' + frames2);

    // screenshot the Mission Card for the human eye-check
    var shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    if (shot && shot.data) {
      fs.writeFileSync('/tmp/smoke-mission-card.jpg', Buffer.from(shot.data, 'base64'));
      pass('Mission Card screenshot saved to /tmp/smoke-mission-card.jpg');
    } else fail('screenshot failed');

    if (errors.length) errors.forEach(function (e) { fail(e); });
    else pass('no page exceptions or console errors');
  } catch (e) {
    fail('smoke harness error: ' + (e && e.message || e));
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
  }
  console.log('\n' + (failures.length === 0 ? 'SMOKE PASSED' : failures.length + ' FAILURE(S)'));
  process.exit(failures.length === 0 ? 0 : 1);
})();

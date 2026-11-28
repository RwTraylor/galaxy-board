/* SKYPIN — visual-upgrade screenshot pass.
   Drives the real single-file build in headless Chromium over CDP and
   captures: menu (mascot + animated background), mid-gameplay
   (+points popups, HUD), storm callout strip, black-hole event strip +
   multiball, Mission Card with happy mascot (new champion), Mission Card
   with sad mascot (seeded champion, scoreless round). Fails on any page
   exception or console error.
   Usage: node test/visual-shots.js — exits non-zero on any failure.
   Screenshots land in /tmp/skypin-visual/.
   Requires /opt/meta-chromium/chrome (headless). Node >= 22 for the
   built-in WebSocket client. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var OUT = '/tmp/skypin-visual';
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9223;
var HTTP_PORT = 8124;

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
    await send('Runtime.enable');
    await send('Page.enable');
    await sleep(2000);

    var gb = await evaljs('typeof window.__gb');
    if (gb !== 'object') throw new Error('__gb debug hook missing');
    pass('game loaded, __gb hook present');

    // 1 — menu overlay: mascot + animated background + attract mode
    await sleep(2500);
    var menuOk = await evaljs('(function(){var m = document.getElementById("menu-mascot"); var o = document.getElementById("menu-overlay"); return {src: m && m.src.slice(0, 30), natural: m && m.naturalWidth, hidden: o.classList.contains("hidden"), state: window.__gb.sim().state};})()');
    if (menuOk.natural > 0 && !menuOk.hidden && menuOk.state === 'menu') pass('menu mascot loaded (naturalWidth=' + menuOk.natural + '), overlay visible, attract running');
    else fail('menu mascot/overlay problem: ' + JSON.stringify(menuOk));
    await shot('01-menu');

    // 2 — mid-gameplay: start a round, let the ball play, popups + HUD
    await evaljs('window.__gb.startRound("TST")');
    await sleep(4000);
    var play = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, score: s.score, popups: s.popups.length, balls: s.ball.live};})()');
    if (play.state === 'playing') pass('mid-gameplay: state=playing score=' + play.score + ' popups=' + play.popups);
    else fail('round did not start: ' + JSON.stringify(play));
    await shot('02-gameplay');

    // 3 — storm callout strip: drop the clock to 0:40 and catch the strip
    await evaljs('window.__gb.sim().roundTime = 19.5');
    await sleep(1200);
    var storm = await evaljs('(function(){var s = window.__gb.sim(); return {stormT: s.stormT, callout: s.stormCallout};})()');
    if (storm.stormT > 0 && storm.callout > 0) pass('storm live: stormT=' + storm.stormT.toFixed(1) + ' callout=' + storm.callout.toFixed(1));
    else fail('storm did not trigger: ' + JSON.stringify(storm));
    await shot('03-storm');

    // 4 — black-hole event strip + multiball (revive the primary ball at
    // the hole in case it drained during the gameplay/storm shots)
    await evaljs('(function(){var s = window.__gb.sim(); var b = s.ball; b.live = true; b.caught = false; b.swallowed = 0; b.x = 222; b.y = 375; b.vx = 0; b.vy = 50;})()');
    await sleep(2500);
    var ev = await evaljs('(function(){var s = window.__gb.sim(); return {holeT: s.holeEventT, mb: s.stats.multiball, live: s.extraBalls.filter(function(b){return b.live;}).length};})()');
    if (ev.holeT > 0 && ev.mb >= 1) pass('black-hole event: holeEventT=' + ev.holeT.toFixed(1) + ' multiball=' + ev.mb);
    else fail('black-hole event did not fire: ' + JSON.stringify(ev));
    await shot('04-blackhole');

    // 5 — Mission Card, happy mascot (first run: any score crowns a champion)
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var card = await evaljs('(function(){var o = document.getElementById("gameover-overlay"); var m = document.getElementById("over-mascot"); return {hidden: o.classList.contains("hidden"), gold: o.classList.contains("gold"), src: m && m.src.slice(0, 30), happy: window.SKYPIN_MASCOT_HAPPY ? (m.src === window.SKYPIN_MASCOT_HAPPY) : null};})()');
    if (!card.hidden && card.happy === true) pass('Mission Card happy mascot (new champion, gold=' + card.gold + ')');
    else fail('Mission Card happy mascot problem: ' + JSON.stringify(card));
    await shot('05-mission-happy');

    // 6 — Mission Card, sad mascot: seed an unbeatable champion, scoreless round
    await evaljs('localStorage.setItem("galaxyBoardChampion", JSON.stringify({score: 999999, tag: "ACE"}))');
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);
    await evaljs('window.__gb.startRound("TST")');
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var card2 = await evaljs('(function(){var o = document.getElementById("gameover-overlay"); var m = document.getElementById("over-mascot"); return {hidden: o.classList.contains("hidden"), gold: o.classList.contains("gold"), sad: window.SKYPIN_MASCOT_SAD ? (m.src === window.SKYPIN_MASCOT_SAD) : null};})()');
    if (!card2.hidden && card2.sad === true) pass('Mission Card sad mascot (no new champion, gold=' + card2.gold + ')');
    else fail('Mission Card sad mascot problem: ' + JSON.stringify(card2));
    await shot('06-mission-sad');

    if (errors.length) errors.forEach(function (e) { fail(e); });
    else pass('no page exceptions or console errors');
  } catch (e) {
    fail('shots harness error: ' + (e && e.message || e));
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
  }
  console.log('\n' + (failures.length === 0 ? 'SHOTS PASSED' : failures.length + ' FAILURE(S)'));
  process.exit(failures.length === 0 ? 0 : 1);
})();

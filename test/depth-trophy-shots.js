/* SKYPIN — depth + trophies + mothership spectacle screenshot pass.
   Drives the real single-file build in headless Chromium over CDP and
   captures: menu with trophy case (earned + locked), mid-gameplay depth
   (ball shadow / parallax / glare), storm strip, mothership entrance
   (forced SCOREBREAK: descent + strip + trophy toast), mothership
   hovering big, Mission Card with newly earned trophies. Also checks
   the cabinet tilt on NUDGE. Fails on any page exception or console
   error.
   Usage: node test/depth-trophy-shots.js — exits non-zero on any failure.
   Screenshots land in /tmp/skypin-depth/.
   Requires /opt/meta-chromium/chrome (headless). Node >= 22 for the
   built-in WebSocket client. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var OUT = '/tmp/skypin-depth';
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9224;
var HTTP_PORT = 8125;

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

    // 1 — trophy case: seed 2 earned trophies + 5 scored rows with a
    // feat trophy stored, reload, check the case + row badges.
    await evaljs('localStorage.setItem("galaxyBoardTrophies", JSON.stringify(["slimetime", "bronze"]))');
    await evaljs('localStorage.setItem("galaxyBoardScores", JSON.stringify([{score: 45, date: "2026-11-28", trophies: ["slimetime"]}, {score: 30, date: "2026-11-28", trophies: []}, {score: 20, date: "2026-11-28", trophies: []}, {score: 15, date: "2026-11-28", trophies: []}, {score: 10, date: "2026-11-28", trophies: []}]))');
    await send('Page.reload', { ignoreCache: true });
    await sleep(2000);
    var kase = await evaljs('(function(){var c = document.getElementById("trophy-case"); var cells = c.querySelectorAll(".trophy"); var earned = c.querySelectorAll(".trophy.earned").length; var locked = c.querySelectorAll(".trophy.locked").length; var badges = document.querySelectorAll("#menu-scores .row-badges .t-icon").length; var medal = document.querySelectorAll("#menu-scores .row-badges .medal-bronze").length; return {cells: cells.length, earned: earned, locked: locked, badges: badges, medal: medal};})()');
    if (kase.cells === 10 && kase.earned === 2 && kase.locked === 8 && kase.badges === 6 && kase.medal >= 1) pass('trophy case: 10 trophies, 2 earned, 8 locked; 5 rows carry 6 badges incl. bronze medal');
    else fail('trophy case problem: ' + JSON.stringify(kase));
    await shot('01-trophy-case');

    // 2 — mid-gameplay depth: start a round, ball live, NUDGE tilts
    // the cabinet (render only — the ball is never touched by it).
    await evaljs('window.__gb.startRound("TST")');
    await sleep(3500);
    var play = await evaljs('(function(){var s = window.__gb.sim(); return {state: s.state, live: s.ball.live, score: s.score};})()');
    if (play.state === 'playing' && play.live) pass('mid-gameplay: ball live, score=' + play.score);
    else fail('round did not start: ' + JSON.stringify(play));
    var tilt = await evaljs('(function(){var b = document.getElementById("btn-nudge"); b.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true})); return document.getElementById("cabinet").classList.contains("tilt");})()');
    if (tilt) pass('cabinet tilt fires on NUDGE');
    else fail('cabinet tilt did not fire');
    await shot('02-depth-gameplay');

    // 3 — storm strip
    await evaljs('window.__gb.sim().roundTime = 19.5');
    await sleep(1200);
    var storm = await evaljs('(function(){var s = window.__gb.sim(); return {stormT: s.stormT, callout: s.stormCallout};})()');
    if (storm.stormT > 0 && storm.callout > 0) pass('storm live: stormT=' + storm.stormT.toFixed(1));
    else fail('storm did not trigger: ' + JSON.stringify(storm));
    await shot('03-storm');

    // 4 — mothership entrance: seed a low champion, cross the score,
    // catch the descent + the strip + the trophy toast mid-flight.
    await evaljs('localStorage.setItem("galaxyBoardChampion", JSON.stringify({score: 50, tag: "ACE"}))');
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);
    await evaljs('window.__gb.startRound("TST")');
    await evaljs('window.__gb.sim().score = 60');
    await sleep(600);
    var ms = await evaljs('(function(){var s = window.__gb.sim(); var toast = document.getElementById("trophy-toast"); return {sb: s.scorebreakT, live: s.mothershipLive, toastHidden: toast.classList.contains("hidden"), toastText: toast.textContent};})()');
    if (ms.sb > 0 && ms.live && !ms.toastHidden && ms.toastText.indexOf('CROWNBREAKER') >= 0) pass('mothership entrance: SCOREBREAK live, toast shows CROWNBREAKER');
    else fail('mothership entrance problem: ' + JSON.stringify(ms));
    await shot('04-mothership-entrance');
    await sleep(2500);
    // The ship stays up for the whole SCOREBREAK window UNLESS the ball
    // shoots it down (+5,000) — a legit kill also clears mothershipLive.
    // If the ball got it, re-arm the render state (harness only, via the
    // debug hook) so the hover shot still shows the landed saucer.
    var ms2 = await evaljs('(function(){var s = window.__gb.sim(); return {sb: s.scorebreakT, live: s.mothershipLive, kills: s.stats.mothership};})()');
    if (!ms2.live && ms2.kills > 0) {
      pass('ball shot the mothership down mid-window (+5,000, kills=' + ms2.kills + ') — re-arming for the hover shot');
      await evaljs('(function(){var s = window.__gb.sim(); s.mothershipLive = true; s.scorebreakT = 12;})()');
      await sleep(300);
      ms2 = await evaljs('(function(){var s = window.__gb.sim(); return {sb: s.scorebreakT, live: s.mothershipLive, kills: s.stats.mothership};})()');
    }
    if (ms2.live && ms2.sb > 0) pass('mothership hovering big (scorebreakT=' + ms2.sb.toFixed(1) + ')');
    else fail('mothership did not stay up: ' + JSON.stringify(ms2));
    await shot('05-mothership-hover');

    // 5 — Mission Card with newly earned trophies: end the round.
    // Score 60 beats the seeded board (45) -> rank #1 -> GOLD PILOT.
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var card = await evaljs('(function(){var o = document.getElementById("gameover-overlay"); var t = document.getElementById("over-trophies"); var rows = document.querySelectorAll("#over-scores .row-badges .t-icon").length; return {hidden: o.classList.contains("hidden"), trophiesHidden: t.classList.contains("hidden"), trophiesText: t.textContent, rowBadges: rows};})()');
    if (!card.hidden && !card.trophiesHidden && card.rowBadges >= 2) pass('Mission Card shows new trophies; leaderboard row carries badges');
    else fail('Mission Card trophies problem: ' + JSON.stringify(card));
    await shot('06-mission-trophies');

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

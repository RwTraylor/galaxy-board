/* SKYPIN — leaderboard medals + Master of the Universe + Hall of Fame
   headless pass. Drives the real single-file build in headless Chromium
   over CDP: seeds a board where ACE sits at 9 golds (NOT a Master yet)
   plus pre-existing saves (trophies, tilt OFF, champion), plays ACE to
   a 1st-place finish (10th gold -> Master + Hall of Fame enshrinement),
   checks the Mission Card medal line, the attract-mode champion display,
   the Hall of Fame screen from the menu, and that a low BOB round earns
   no medal and leaves the old saves intact. Fails on any page exception
   or console error.
   Usage: node test/medals-hall-of-fame-shots.js — exits non-zero on any failure.
   Screenshots land in /tmp/skypin-medals/.
   Requires /opt/meta-chromium/chrome (headless). Node >= 22 for the
   built-in WebSocket client. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var OUT = '/tmp/skypin-medals';
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9226;
var HTTP_PORT = 8127;
var TODAY = new Date().toISOString().slice(0, 10);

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

    // 1 — seed: ACE at 9 golds (NOT a Master), BOB with 1 silver, a full
    // board with tags, and pre-existing saves (trophies, tilt OFF,
    // champion ACE 500). Reload and read the menu.
    await evaljs('localStorage.setItem("galaxyBoardScores", JSON.stringify([{score: 500, date: "2026-12-07", trophies: [], tag: "ACE"}, {score: 400, date: "2026-12-07", trophies: [], tag: "BOB"}, {score: 300, date: "2026-12-07", trophies: [], tag: "CY"}, {score: 200, date: "2026-12-07", trophies: [], tag: "DEE"}, {score: 100, date: "2026-12-07", trophies: [], tag: "EVE"}]))');
    await evaljs('localStorage.setItem("galaxyBoardMedals", JSON.stringify({ACE: {gold: 9, silver: 2, bronze: 1}, BOB: {gold: 0, silver: 1, bronze: 0}}))');
    await evaljs('localStorage.setItem("galaxyBoardTrophies", JSON.stringify(["bronze"]))');
    await evaljs('localStorage.setItem("galaxyBoardTilt", "0")');
    await evaljs('localStorage.setItem("galaxyBoardChampion", JSON.stringify({score: 500, tag: "ACE"}))');
    await send('Page.reload', { ignoreCache: true });
    await sleep(2000);
    var menu = await evaljs('(function(){var rows = document.querySelectorAll("#menu-scores li"); var chips = document.querySelectorAll("#menu-scores .medal-chip").length; var masters = document.querySelectorAll("#menu-scores .master-badge").length; var champ = document.getElementById("menu-champion"); return {rows: rows.length, chips: chips, masters: masters, champText: champ.textContent, champHidden: champ.classList.contains("hidden"), row0: rows[0] ? rows[0].textContent : ""};})()');
    if (menu.rows === 5 && menu.chips >= 4 && menu.masters === 0 && !menu.champHidden &&
        menu.champText.indexOf('ACE') >= 0 && menu.champText.indexOf('MASTER') < 0 &&
        menu.row0.indexOf('×9') >= 0) {
      pass('menu at 9 golds: 5 rows carry medal chips (ACE ×9), NO Master badge, champion line has no title');
    } else fail('menu at 9 golds problem: ' + JSON.stringify(menu));
    var old = await evaljs('(function(){return {tilt: localStorage.getItem("galaxyBoardTilt"), trophies: localStorage.getItem("galaxyBoardTrophies"), champ: localStorage.getItem("galaxyBoardChampion"), hof: localStorage.getItem("galaxyBoardHallOfFame")};})()');
    if (old.tilt === '0' && old.trophies === '["bronze"]' && JSON.parse(old.champ).tag === 'ACE' && old.hof === null) {
      pass('pre-existing saves intact on load (tilt OFF, trophies, champion; no Hall of Fame yet)');
    } else fail('pre-existing saves problem: ' + JSON.stringify(old));
    await shot('01-menu-medals-9-gold');

    // 2 — ACE plays a 1st-place round (600 beats the 500 board and the
    // 500 champion): the 10th gold lands, Master is earned, the Hall of
    // Fame enshrines ACE. End the round and read the Mission Card.
    await evaljs('window.__gb.startRound("ACE")');
    await sleep(1200);
    await evaljs('window.__gb.sim().score = 600');
    await sleep(800);
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var card = await evaljs('(function(){var o = document.getElementById("gameover-overlay"); var m = document.getElementById("over-medals"); var medals = window.__gb.medals(); var hof = window.__gb.hallOfFame(); return {hidden: o.classList.contains("hidden"), medalsHidden: m.classList.contains("hidden"), medalsText: m.textContent, ace: medals.ACE, hof: hof};})()');
    if (!card.hidden && !card.medalsHidden && card.medalsText.indexOf('MASTER OF THE UNIVERSE') >= 0 &&
        card.medalsText.indexOf('×10') >= 0 && card.ace && card.ace.gold === 10 && card.ace.silver === 2 &&
        card.hof.length === 1 && card.hof[0].tag === 'ACE' && card.hof[0].gold === 10 &&
        card.hof[0].silver === 2 && card.hof[0].bronze === 1 && card.hof[0].date === TODAY) {
      pass('Mission Card: MASTER OF THE UNIVERSE, ×10 gold; Hall of Fame enshrined ACE 10/2/1 on ' + TODAY);
    } else fail('Master / enshrinement problem: ' + JSON.stringify(card));
    await shot('02-mission-card-master');

    // 3 — back on the menu: the attract-mode champion display now
    // carries the title, the leaderboard row shows the badge, and the
    // Hall of Fame screen opens from the menu and renders ACE.
    await send('Page.reload', { ignoreCache: true });
    await sleep(2000);
    var after = await evaljs('(function(){var champ = document.getElementById("menu-champion"); var masters = document.querySelectorAll("#menu-scores .master-badge").length; var btn = document.getElementById("btn-hof"); return {champText: champ.textContent, champHidden: champ.classList.contains("hidden"), masters: masters, hofBtn: !!btn};})()');
    if (!after.champHidden && after.champText.indexOf('MASTER OF THE UNIVERSE') >= 0 && after.masters >= 1 && after.hofBtn) {
      pass('attract champion display carries MASTER OF THE UNIVERSE; leaderboard row shows the badge; HALL OF FAME button on menu');
    } else fail('post-Master menu problem: ' + JSON.stringify(after));
    await evaljs('document.getElementById("btn-hof").click()');
    await sleep(600);
    var hof = await evaljs('(function(){var o = document.getElementById("hof-overlay"); var items = document.querySelectorAll("#hof-list li"); var menu = document.getElementById("menu-overlay"); return {hidden: o.classList.contains("hidden"), items: items.length, text: items[0] ? items[0].textContent : "", menuHidden: menu.classList.contains("hidden")};})()');
    if (!hof.hidden && hof.items === 1 && hof.text.indexOf('ACE') >= 0 && hof.text.indexOf('×10') >= 0 &&
        hof.text.indexOf(TODAY) >= 0 && hof.text.indexOf('MASTER OF THE UNIVERSE') >= 0 && hof.menuHidden) {
      pass('Hall of Fame screen: ACE enshrined with ×10 gold, date ' + TODAY + ', title shown');
    } else fail('Hall of Fame screen problem: ' + JSON.stringify(hof));
    await shot('03-hall-of-fame');
    await evaljs('document.getElementById("btn-hof-back").click()');
    await sleep(600);
    var back = await evaljs('(function(){return {hofHidden: document.getElementById("hof-overlay").classList.contains("hidden"), menuHidden: document.getElementById("menu-overlay").classList.contains("hidden")};})()');
    if (back.hofHidden && !back.menuHidden) pass('Hall of Fame BACK returns to the menu');
    else fail('Hall of Fame BACK problem: ' + JSON.stringify(back));

    // 4 — a low BOB round (score 0, off the board) earns no medal and
    // leaves the old saves alone: BOB stays {0,1,0}, HoF stays 1 entry,
    // tilt stays OFF, trophies still hold the pre-existing bronze.
    await evaljs('window.__gb.startRound("BOB")');
    await sleep(800);
    await evaljs('window.__gb.sim().roundTime = 0.05');
    await sleep(2000);
    var bob = await evaljs('(function(){var m = document.getElementById("over-medals"); var medals = window.__gb.medals(); var hof = window.__gb.hallOfFame(); return {medalsText: m.textContent, medalsHidden: m.classList.contains("hidden"), bob: medals.BOB, hofLen: hof.length, tilt: localStorage.getItem("galaxyBoardTilt"), trophies: JSON.parse(localStorage.getItem("galaxyBoardTrophies") || "[]"), champ: JSON.parse(localStorage.getItem("galaxyBoardChampion") || "null")};})()');
    if (bob.bob && bob.bob.gold === 0 && bob.bob.silver === 1 && bob.bob.bronze === 0 &&
        bob.hofLen === 1 && bob.tilt === '0' && bob.trophies.indexOf('bronze') >= 0 &&
        bob.champ && bob.champ.tag === 'ACE' && bob.champ.score === 600 &&
        !bob.medalsHidden && bob.medalsText.indexOf('×1') >= 0 && bob.medalsText.indexOf('MASTER') < 0) {
      pass('low BOB round: no medal (still 0/1/0), HoF still 1 entry, tilt OFF, bronze trophy kept, champion ACE 600 intact; card shows ×1 silver, no title');
    } else fail('low-round / save-survival problem: ' + JSON.stringify(bob));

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

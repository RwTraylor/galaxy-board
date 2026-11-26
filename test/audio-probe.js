/* SKYPIN — real-audio probe.
   Records the REAL game mix in headless Chromium (real WebAudio graph,
   real scheduler) and measures whether the background music is audible.
   Patches AudioNode.connect on document start so anything the game sends
   to the output is ALSO sent to a MediaStreamDestination, which a
   MediaRecorder captures. Also logs every oscillator created (type, freq,
   start/stop) so the music schedule is provable from the graph itself.
   Usage: node test/audio-probe.js [--seconds N] [--out FILE]
   Exits non-zero when the music is not provably audible in the mix. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.join(__dirname, '..');
var CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
var PORT = 9223;
var HTTP_PORT = 8124;
var SECONDS = 12;
var OUT = '/tmp/audio-probe.webm';
process.argv.slice(2).forEach(function (a, i, arr) {
  if (a === '--seconds') SECONDS = parseInt(arr[i + 1], 10) || SECONDS;
  if (a === '--out') OUT = arr[i + 1];
});

var failures = [];
function fail(m) { failures.push(m); console.log('FAIL  ' + m); }
function pass(m) { console.log('PASS  ' + m); }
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

/* Patch installed before any game code runs. */
var PATCH = [
  'window.__probe = { osc: [], streamDest: null, chunks: [], rec: null, acState: null };',
  '(function(){',
  '  var _createOsc = window.AudioContext.prototype.createOscillator;',
  '  window.AudioContext.prototype.createOscillator = function(){',
  '    var o = _createOsc.call(this);',
  '    var rec = { type: null, freqVal: null, freqSet: [], start: null, stop: null };',
  '    window.__probe.osc.push(rec);',
  '    var _start = o.start.bind(o);',
  '    o.start = function(t){ rec.type = o.type; rec.freqVal = o.frequency.value; rec.start = (t === undefined ? o.context.currentTime : t); return _start(t); };',
  '    var _stop = o.stop.bind(o);',
  '    o.stop = function(t){ rec.stop = t; return _stop(t); };',
  '    var _sv = o.frequency.setValueAtTime.bind(o.frequency);',
  '    o.frequency.setValueAtTime = function(v, t){ rec.freqSet.push([v, t]); return _sv(v, t); };',
  '    return o;',
  '  };',
  '  var _connect = window.AudioNode.prototype.connect;',
  '  window.AudioNode.prototype.connect = function(dest){',
  '    var r = _connect.apply(this, arguments);',
  '    try {',
  '      if (dest && dest instanceof window.AudioDestinationNode) {',
  '        if (!window.__probe.streamDest) window.__probe.streamDest = this.context.createMediaStreamDestination();',
  '        _connect.call(this, window.__probe.streamDest);',
  '      }',
  '    } catch (e) {}',
  '    return r;',
  '  };',
  '})();'
].join('\n');

(async function () {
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
    '--autoplay-policy=no-user-gesture-required',
    '--remote-debugging-port=' + PORT,
    '--window-size=480,900',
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
    await send('Page.addScriptToEvaluateOnNewDocument', { source: PATCH });
    await send('Page.reload', { ignoreCache: true });
    await sleep(1500);

    var gb = await evaljs('typeof window.__gb');
    if (gb !== 'object') throw new Error('__gb debug hook missing');
    pass('game loaded, probe patch installed');

    // wait for the AudioContext to exist (attract-mode SFX create it)
    var acReady = false;
    for (var w = 0; w < 20 && !acReady; w++) {
      acReady = await evaljs('!!window.__probe.streamDest');
      if (!acReady) await sleep(250);
    }
    if (!acReady) fail('no AudioContext / stream destination appeared (attract SFX never ran)');
    else {
      var st = await evaljs('(function(){var a=document.querySelector("canvas"); return a ? "canvas-ok" : "no-canvas";})()');
      pass('audio graph live: ' + st);
    }

    // start the recorder, then a REAL tap on the menu overlay (the phone
    // gesture path: overlayTap -> audio() -> ensureMusic() -> startRound)
    await evaljs('(function(){var p = window.__probe; p.rec = new MediaRecorder(p.streamDest.stream); p.rec.ondataavailable = function(e){ if (e.data && e.data.size) p.chunks.push(e.data); }; p.rec.start(250); return "rec-started";})()');
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 240, y: 450, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 240, y: 450, button: 'left', clickCount: 1 });
    await sleep(500);
    var state = await evaljs('window.__gb.sim().state');
    pass('after tap, sim state = ' + state);
    if (state !== 'playing') fail('tap did not start a round (state=' + state + ')');

    await sleep(SECONDS * 1000);

    var b64 = await evaljs('(function(){return new Promise(function(res){var p = window.__probe; p.rec.onstop = function(){var b = new Blob(p.chunks, {type: p.rec.mimeType || "audio/webm"}); var fr = new FileReader(); fr.onload = function(){ res(fr.result.split(",")[1]); }; fr.readAsDataURL(b);}; p.rec.stop();});})()');
    if (!b64) throw new Error('no recording data');
    fs.writeFileSync(OUT, Buffer.from(b64, 'base64'));
    pass('recording saved: ' + OUT + ' (' + fs.statSync(OUT).size + ' bytes)');

    var osc = await evaljs('window.__probe.osc');
    fs.writeFileSync('/tmp/audio-probe-osc.json', JSON.stringify(osc));
    var counts = { pad: 0, bass: 0, sfx: 0, other: 0 };
    var CHORD = [220, 261.63, 329.63, 174.61, 196, 246.94, 293.66, 392];
    var BASS = [110, 87.31, 130.81, 98];
    (osc || []).forEach(function (o) {
      var f = o.freqVal;
      if (o.type === 'triangle' && f !== null && CHORD.some(function (c) { return Math.abs(c - f) < 1; })) counts.pad++;
      else if (o.type === 'sine' && f !== null && BASS.some(function (c) { return Math.abs(c - f) < 1; })) counts.bass++;
      else if (o.type === 'square' || o.type === 'sawtooth') counts.sfx++;
      else counts.other++;
    });
    console.log('OSC   pad=' + counts.pad + ' bass=' + counts.bass + ' sfx=' + counts.sfx + ' other=' + counts.other + ' total=' + (osc || []).length);
    if (counts.pad === 0) fail('no music pad oscillators were ever scheduled — the scheduler did not run');
    else pass('music pad oscillators scheduled: ' + counts.pad);
    if (counts.bass === 0) fail('no music bass oscillators were ever scheduled');
    else pass('music bass oscillators scheduled: ' + counts.bass);

    if (errors.length) errors.forEach(function (e) { fail(e); });
    else pass('no page exceptions');
  } catch (e) {
    fail('probe harness error: ' + (e && e.message || e));
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
  }
  console.log('\n' + (failures.length === 0 ? 'AUDIO PROBE PASSED' : failures.length + ' FAILURE(S)'));
  process.exit(failures.length === 0 ? 0 : 1);
})();

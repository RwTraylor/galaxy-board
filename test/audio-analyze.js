/* SKYPIN — audio mix analyzer for audio-probe.js recordings.
   Decodes a webm to raw PCM (ffmpeg) and measures, per second:
   overall RMS (dBFS) and Goertzel magnitudes at the music frequencies
   (pad + bass) vs SFX reference frequencies. Proves whether the music
   is continuously present in the mix and at what level.
   Usage: node test/audio-analyze.js [FILE.webm] */
'use strict';
var fs = require('fs');
var child_process = require('child_process');
var FILE = process.argv[2] || '/tmp/audio-probe.webm';
var SR = 16000;

var pcm = child_process.spawnSync('ffmpeg', ['-v', 'error', '-i', FILE, '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 64 * 1024 * 1024 });
if (pcm.status !== 0) { console.log('FAIL ffmpeg decode failed'); process.exit(1); }
var buf = pcm.stdout;
var n = Math.floor(buf.length / 2);
var samples = new Float32Array(n);
for (var i = 0; i < n; i++) samples[i] = buf.readInt16LE(i * 2) / 32768;
var dur = n / SR;
console.log('DUR   ' + dur.toFixed(1) + 's  samples=' + n);

function goertzel(x, freq, sr) {
  var k = Math.floor(0.5 + (x.length * freq) / sr);
  var w = 2 * Math.PI * k / x.length;
  var cw = Math.cos(w), coeff = 2 * cw;
  var s0 = 0, s1 = 0, s2 = 0;
  for (var i = 0; i < x.length; i++) { s0 = x[i] + coeff * s1 - s2; s2 = s1; s1 = s0; }
  var mag = Math.sqrt(s1 * s1 + s2 * s2 - coeff * s1 * s2) / x.length;
  return mag;
}
var FREQS = { pad220: 220, pad261: 261.63, pad329: 329.63, bass110: 110, bass98: 98, bass87: 87.31, sfx880: 880, sfx1200: 1200, sfx1500: 1500 };
var winSec = 1;
var wins = Math.floor(dur / winSec);
var agg = {};
Object.keys(FREQS).forEach(function (k) { agg[k] = 0; });
var musicPresent = 0;
console.log('SEC   rms_dBFS  pad220 pad261 pad329 bass110 bass98 | sfx880 sfx1200');
for (var w = 0; w < wins; w++) {
  var seg = samples.subarray(w * SR * winSec, (w + 1) * SR * winSec);
  var sum = 0;
  for (var j = 0; j < seg.length; j++) sum += seg[j] * seg[j];
  var rms = Math.sqrt(sum / seg.length);
  var row = {};
  Object.keys(FREQS).forEach(function (k) { row[k] = goertzel(seg, FREQS[k], SR); agg[k] += row[k]; });
  var padE = (row.pad220 + row.pad261 + row.pad329) / 3;
  var sfxE = (row.sfx880 + row.sfx1200) / 2;
  if (padE > 0.001) musicPresent++;
  console.log(
    String(w).padStart(3) + '  ' + (20 * Math.log10(rms + 1e-9)).toFixed(1).padStart(6) +
    '  ' + row.pad220.toFixed(4) + ' ' + row.pad261.toFixed(4) + ' ' + row.pad329.toFixed(4) +
    ' ' + row.bass110.toFixed(4) + ' ' + row.bass98.toFixed(4) +
    ' | ' + row.sfx880.toFixed(4) + ' ' + row.sfx1200.toFixed(4)
  );
}
console.log('MEAN  music-pad=' + ((agg.pad220 + agg.pad261 + agg.pad329) / 3 / wins).toFixed(4) +
  ' music-bass=' + ((agg.bass110 + agg.bass98 + agg.bass87) / 3 / wins).toFixed(4) +
  ' sfx=' + ((agg.sfx880 + agg.sfx1200 + agg.sfx1500) / 3 / wins).toFixed(4));
console.log('MUSIC seconds with pad energy > 0.001: ' + musicPresent + '/' + wins);
if (musicPresent >= Math.max(1, wins - 2)) console.log('VERDICT music is continuously present in the mix');
else if (musicPresent === 0) console.log('VERDICT music is ABSENT from the mix');
else console.log('VERDICT music is intermittent in the mix');

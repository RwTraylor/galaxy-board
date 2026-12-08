/* SKYPIN — leaderboard medals + Master of the Universe + Hall of Fame.
   Pure-logic coverage (no DOM, no storage): medal kind per finish place,
   counts accumulating across rounds, Master triggering at EXACTLY 10
   first-place finishes (not 9, already earned at 10 — not 11), Hall of
   Fame enshrinement (tag, medal counts, date; once per tag; persists as
   plain data), and tolerance for old/partial saves.
   Usage: node test/medals-hall-of-fame.js — exits non-zero on any failure. */
'use strict';

var g = require('../game.js');

var failures = 0;
var count = 0;
function check(name, cond, extra) {
  count++;
  if (cond) console.log('PASS  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---- medal kind per finish place --------------------------------------- */
check('MASTER_GOLD is 10', g.MASTER_GOLD === 10, 'MASTER_GOLD=' + g.MASTER_GOLD);
check('rank 1 earns gold', g.medalForRank(1) === 'gold');
check('rank 2 earns silver', g.medalForRank(2) === 'silver');
check('rank 3 earns bronze', g.medalForRank(3) === 'bronze');
check('rank 4 earns no medal', g.medalForRank(4) === null);
check('rank 5 earns no medal', g.medalForRank(5) === null);
check('rank -1 (off the board) earns no medal', g.medalForRank(-1) === null);
check('rank 0 earns no medal', g.medalForRank(0) === null);

/* ---- counts accumulate across rounds ------------------------------------ */
(function () {
  var map = {};
  var c = g.addMedal(map, 'ACE', 'gold');
  check('first gold: counts {1,0,0}', c.gold === 1 && c.silver === 0 && c.bronze === 0, JSON.stringify(c));
  g.addMedal(map, 'ACE', 'silver');
  g.addMedal(map, 'ACE', 'gold');
  c = g.medalsFor(map, 'ACE');
  check('counts accumulate across rounds: {2,1,0}', c.gold === 2 && c.silver === 1 && c.bronze === 0, JSON.stringify(c));
  var other = g.medalsFor(map, 'BOB');
  check('other tags start empty', other.gold === 0 && other.silver === 0 && other.bronze === 0, JSON.stringify(other));
  check('medalsFor returns a copy (mutating it leaves the map alone)',
    (function () { var copy = g.medalsFor(map, 'ACE'); copy.gold = 99; return g.medalsFor(map, 'ACE').gold === 2; })());
  check('addMedal with a null kind is a no-op', g.addMedal(map, 'ACE', null).gold === 2);
  check('addMedal with no tag is a no-op', g.addMedal(map, '', 'gold').gold === 0 && !map['']);
  check('emptyMedals is all zeros',
    (function () { var e = g.emptyMedals(); return e.gold === 0 && e.silver === 0 && e.bronze === 0; })());
  check('medalsFor tolerates a partial saved entry (missing kinds read 0)',
    (function () { var m2 = { CY: { gold: 4 } }; var r = g.medalsFor(m2, 'CY'); return r.gold === 4 && r.silver === 0 && r.bronze === 0; })());
})();

/* ---- Master of the Universe: exactly 10 golds --------------------------- */
(function () {
  var map = {};
  for (var i = 0; i < 9; i++) g.addMedal(map, 'ACE', 'gold');
  var nine = g.medalsFor(map, 'ACE');
  check('NOT Master at 9 first-place finishes', !g.isMaster(nine), JSON.stringify(nine));
  var ten = g.addMedal(map, 'ACE', 'gold');
  check('Master at EXACTLY 10 first-place finishes', g.isMaster(ten), JSON.stringify(ten));
  var eleven = g.addMedal(map, 'ACE', 'gold');
  check('still Master at 11 (title held, not re-earned)', g.isMaster(eleven), JSON.stringify(eleven));
  check('silver/bronze alone never make a Master',
    !g.isMaster({ gold: 0, silver: 25, bronze: 25 }));
})();

/* ---- Hall of Fame enshrinement ------------------------------------------ */
(function () {
  var hof = [];
  var counts9 = { gold: 9, silver: 2, bronze: 1 };
  check('no enshrinement before Master', g.enshrineMaster(hof, 'ACE', counts9, '2026-12-08') === false && hof.length === 0);
  var counts10 = { gold: 10, silver: 2, bronze: 1 };
  check('enshrinement on earning the title', g.enshrineMaster(hof, 'ACE', counts10, '2026-12-08') === true);
  check('Hall of Fame records the tag', hof[0].tag === 'ACE', JSON.stringify(hof[0]));
  check('Hall of Fame records medal counts at enshrinement',
    hof[0].gold === 10 && hof[0].silver === 2 && hof[0].bronze === 1, JSON.stringify(hof[0]));
  check('Hall of Fame records the enshrinement date', hof[0].date === '2026-12-08', JSON.stringify(hof[0]));
  check('isEnshrined is true after enshrinement', g.isEnshrined(hof, 'ACE'));
  check('isEnshrined is false for other tags', !g.isEnshrined(hof, 'BOB'));
  var counts11 = { gold: 11, silver: 2, bronze: 1 };
  check('no second enshrinement at 11 golds (already earned at 10)',
    g.enshrineMaster(hof, 'ACE', counts11, '2026-12-09') === false && hof.length === 1,
    JSON.stringify(hof));
  check('enshrined entry keeps its original date and counts',
    hof[0].date === '2026-12-08' && hof[0].gold === 10, JSON.stringify(hof[0]));
  check('a second Master enshrines alongside the first',
    g.enshrineMaster(hof, 'BOB', { gold: 10, silver: 0, bronze: 3 }, '2026-12-08') === true && hof.length === 2,
    JSON.stringify(hof));
  check('Hall of Fame is plain JSON data (round-trips through storage)',
    (function () { var back = JSON.parse(JSON.stringify(hof)); return back.length === 2 && back[0].tag === 'ACE' && back[1].tag === 'BOB'; })());
})();

console.log('\n' + count + ' checks, ' + (failures === 0 ? 'ALL PASSED' : failures + ' FAILURE(S)'));
process.exit(failures === 0 ? 0 : 1);

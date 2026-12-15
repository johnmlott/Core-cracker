// M29 automated validation for a candidate level (developer only): node m29-dev/validate.js <level.json>
// Physics-side checks; the browser check (stars, shot counter, Retry, phone sizes) is browser_check.py.
// Reads the level's scorecard (m29-dev/scorecards/<name>.scorecard.json) for its strategy routes.
'use strict';
const path = require('path'), fs = require('fs');
const file = process.argv[2], name = path.basename(file, '.json');
const A = require('./scorecard/adapters.js')(file);
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'scorecards', name + '.scorecard.json'), 'utf8'));
let pass = 0, fail = 0; const out = [];
const ok = (n, c, i) => { c ? pass++ : fail++; out.push((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  — ' + i : '')); };
const snap = g => JSON.stringify(g.parts.map(b => [b.getUserData().name, b.isActive(), b.getPosition().x, b.getPosition().y, b.getAngle()]));

// stability
{ const g = A.fresh(), s0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]); for (let i = 0; i < 1800; i++) g.step();
  let d = 0; g.parts.forEach((b, i) => { d = Math.max(d, Math.abs(b.getPosition().x - s0[i][0]), Math.abs(b.getPosition().y - s0[i][1]), Math.abs(b.getAngle() - s0[i][2])); });
  ok('Stable: nothing moves in 30 s before the first shot', d < 1e-3, 'max drift ' + d.toExponential(2)); }
// every strategy family's cheapest route, replayed twice
for (const r of S.routeWindows) {
  const a = A.replay(r.route), b = A.replay(r.route);
  ok(`Strategy "${r.methods}" wins in ${r.route.length} shots, bit-identically twice`, a.won && b.won && snap(a) === snap(b));
  const gem = a.byName.gem.getPosition(), B = A.L.P.basin;
  ok('  …and the win is geometric: the gem rests inside the basin', gem.x > B.x0 && gem.x < B.x1 && gem.y > B.lip, `gem at ${gem.x.toFixed(2)}, ${gem.y.toFixed(2)}`);
}
// players pause between shots while the world keeps running (the crane never sleeps, balls keep rolling): replay each
// route with 0.5 s, 1 s, 2 s and 4 s of extra time after every shot settles
for (const r of S.routeWindows) { const res = [];
  for (const pause of [30, 60, 120, 240]) { const g = A.fresh(); for (const a of r.route) { g.shootAndSettle(a, A.P, 25); if (g.won) break; for (let i = 0; i < pause && !g.won; i++) g.step(); }
    for (let i = 0; i < 900 && !g.won; i++) g.step(); res.push(g.won); }
  ok(`Strategy "${r.methods}" still wins when the player pauses between shots`, res.every(x => x), res.map((x, i) => ['0.5 s', '1 s', '2 s', '4 s'][i] + (x ? ' win' : ' NO WIN')).join(', ')); }
// no win in one shot (every angle, 0.25° apart); two-shot wins are covered exhaustively by the scorecard search
{ const w = []; for (let a = 1; a <= 89; a = +(a + 0.25).toFixed(2)) if (A.replay([a]).won) w.push(a);
  ok('No one-shot win at any angle (1°–89°, every 0.25°)', !w.length, w.join(', ') || 'none'); }
ok('No two-shot win (scorecard: every hittable target, exhaustively)', !S.shortcuts.winsInTwoOrFewer.length, S.shortcuts.winsInTwoOrFewer.join('; ') || 'none');
// shot counting and stars, as the page computes them
{ const r = S.routeWindows[0], g = A.fresh(); for (const a of r.route) g.shootAndSettle(a, A.P, 25);
  const stars = g.shots <= A.stars.three ? 3 : g.shots <= A.stars.two ? 2 : 1;
  ok('Shots are counted per firing and map to the level\'s own stars', g.shots === r.route.length && g.won, `${g.shots} shots → ${'★'.repeat(stars)} (★★★ ≤ ${A.stars.three}, ★★ ≤ ${A.stars.two})`); }
// resource conflict and consequences, from the scorecard
for (const res of S.resources.filter(x => x.competing)) ok(`Resource "${res.resource}" has competing uses and no win spends it twice`, res.exclusive, res.usableFor.join('; '));
ok('Mistakes were probed (recoverable and not)', S.mistakeProbes.length > 0, S.mistakeProbes.map(p => p.after + ': ' + p.result).join(' | '));
console.log(out.join('\n') + `\n\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

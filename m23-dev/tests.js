// Milestone 23 graybox physics tests for The Last Support: node m23-dev/tests.js [--quick]
// Runs the exact engine and level code the prototype page loads. Fixed steps make runs reproducible.
const CC = require('../m23/engine.js'); require('../m23/level.js');
const L = CC.levels.M23, P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const head = t => out.push('\n== ' + t);
const play = (seq, cap = 25) => { const g = new CC.Game(L); let n = 0; for (const a of seq) { g.shootAndSettle(a, P, cap); n++; if (g.won) break; } g.n = n; return g; };
const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
const rng = (xs, step) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const gone = (g, n) => !g.byName[n].isActive();
const pos = (g, n) => { const p = g.byName[n].getPosition(); return [+p.x.toFixed(2), +p.y.toFixed(2)]; };
const crane = g => +(g.byName.crane.getAngle() * 57.2958).toFixed(1);
const gateLift = g => +(13.61 - g.byName.gate.getPosition().y).toFixed(2);
const sweep = (pre, a0, a1, step, test) => { const hits = []; for (let a = a0; a <= a1 + 1e-9; a = Math.round((a + step) * 100) / 100) { const g = play(pre.concat([a])); if (test(g)) hits.push(a); } return hits; };
const t0 = Date.now();
const MASTER = [55, 47], BRUTE = [28, 28, 28];

head('stability, preview, replay, cost');
{ const g = new CC.Game(L); const p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]);
  for (let i = 0; i < 60 * 30; i++) g.step();
  let moved = 0, who = ''; g.parts.forEach((b, i) => { const p = b.getPosition(); const d = Math.max(Math.hypot(p.x - p0[i][0], p.y - p0[i][1]), Math.abs(b.getAngle() - p0[i][2])); if (d > moved) { moved = d; who = b.getUserData().name; } });
  ok('Stands still for 30 s untouched', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' ' + who); }
{ let worst = 0, n = 0;
  for (const a of [10, 25, 30, 44, 47, 52, 58, 63, 70, 74, 81]) { const g = new CC.Game(L); const pv = g.preview(a, P, 500); const s = g.fire(a, P);
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
  ok('Aim preview matches the real flight to the first contact', worst < 1e-9 && n > 300, { steps: n, worst }); }
{ const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
  for (const seq of [MASTER, BRUTE, [47, 55]]) { const a = play(seq), b = play(seq); ok('Replays identically ' + JSON.stringify(seq), snap(a) === snap(b) && a.steps === b.steps); } }
{ const g = new CC.Game(L); g.shootAndSettle(55, P, 25); g.fire(47, P); const s = process.hrtime.bigint(); for (let i = 0; i < 900; i++) g.step(); const ms = Number(process.hrtime.bigint() - s) / 1e6 / 900;
  ok('Physics step is cheap through the whole chain', ms < 2, ms.toFixed(3) + ' ms per 1/60 s step (Node)'); }

head('the mechanism, step by step (real physics only)');
{ const g = play([55]); ok('Shot 1 at Prop A: the stone rolls off the shelf, down Support B, and stops against Pin C', gone(g, 'propA') && !gone(g, 'pinC') && Math.abs(pos(g, 'stone')[0] - 23.3) < 0.5 && !g.won, { stone: pos(g, 'stone') }); }
{ const g = play(MASTER); ok('Shot 2 at Pin C: the stone drops into the bucket, the crane tips, the chain lifts the gate, the gem rolls into the basin', g.won && g.n === 2 && crane(g) > 5 && gateLift(g) > 1.5 && pos(g, 'stone')[0] < 22.5, { crane: crane(g), gateLift: gateLift(g), gem: pos(g, 'gem') }); }
{ const g = play(MASTER); for (let i = 0; i < 600; i++) g.step(); ok('The gem stays in the basin', L.won(g), pos(g, 'gem')); }
{ const g = play([47, 55]); ok('Reversed order (pin first, then prop): the stone runs down B with nothing to stop it, overshoots the bucket and ends on the floor', !g.won && pos(g, 'stone')[1] > 18 && crane(g) < 0, { stone: pos(g, 'stone'), crane: crane(g) }); }
{ const g = play([69, 69]); ok('Support B can be broken early (two hits)', gone(g, 'supportB')); }
{ const g = play([69, 69, 55]); ok('Support B gone, then Prop A: the stone falls straight to the floor (the crane route is lost)', !g.won && pos(g, 'stone')[1] > 18 && crane(g) < 0, { stone: pos(g, 'stone') }); }
{ const g = play([55]); const b = sweep([55], 60, 75, 1, h => gone(h, 'supportB')); ok('With the stone resting on Support B, B is no longer an easy break', b.length === 0, b.length ? rng(b, 1) : 'no single follow-up breaks it'); }

head('routes and stars (stars: 3 = 2 shots, 2 = 3–4, 1 = more)');
for (const [name, seq, want] of [['Mastery', MASTER, 3], ['Mastery, other pin approach', [60, 71], 3], ['Brute force: break the pavilion gate', BRUTE, 2],
  ['Prop first, then brute', [55, 28, 28, 28], 2], ['Reversed order, then recover by brute force', [47, 55, 28, 28, 28], 1], ['Support B broken first, then recover', [69, 69, 55, 28, 28, 28], 1]]) {
  const g = play(seq); ok(name + ' ' + JSON.stringify(seq), g.won && stars(g.n) === want, { won: g.won, shots: g.n, stars: stars(g.n) }); }
{ const g = play([73, 73, 73]); ok('Alternative discovery: lobbing three cannonballs into the crane bucket also tips it (3 shots, not a 3★ shortcut)', g.won && g.n === 3, { shots: g.n }); }

head('forgiving aim (fixed power, 0.5° census)');
const wA = sweep([], 40, 75, 0.5, g => gone(g, 'propA') && !gone(g, 'pinC'));
ok('Prop A clean-release window ≥ 8°', wA.length * 0.5 >= 8, rng(wA, 0.5));
const wC = sweep([55], 35, 80, 0.5, g => g.won);
ok('Pin C (after shot 1) winning window ≥ 6° total', wC.length * 0.5 >= 6, rng(wC, 0.5));
const wG = sweep([], 15, 40, 0.5, g => g.byName.gate.getUserData().damage > 30);
ok('Gate hit window ≥ 6°', wG.length * 0.5 >= 6, rng(wG, 0.5));
{ let won = 0, n = QUICK ? 40 : 150, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = 51 + rnd() * 12, c = 44 + rnd() * 6; if (play([a, c]).won) won++; }
  ok('A player aiming anywhere at Prop A then anywhere at Pin C wins in 2 shots ≥ 90%', won / n >= 0.9, won + '/' + n); }

head('shortcut census (no immunity flags, no shot-order code)');
{ const S = QUICK ? 0.5 : 0.25, ws = sweep([], 0, 89, S, g => g.won); ok('No one-shot win', ws.length === 0, ws.length ? rng(ws, S) : 'none (' + S + '° census)'); }
if (!QUICK) { const bad = [];
  for (let a = 0; a <= 88; a += 2) { const g1 = play([a]); if (gone(g1, 'propA') && !gone(g1, 'pinC')) continue;   // a clean Prop A release is the intended first shot
    for (let b = 0; b <= 88; b += 2) { if (play([a, b]).won) bad.push([a, b]); } }
  ok('Every 2-shot win starts by releasing the stone onto Pin C (2° grid)', bad.length === 0, bad.length ? JSON.stringify(bad) : 'none'); }

head('failure feedback');
for (const seq of [[], [55], [47, 55], [69, 69, 55], [73, 73], [28]]) { const g = play(seq); ok('Not declared stuck while the gate can still be broken ' + JSON.stringify(seq), !L.lost(g)); }

out.push('\n' + pass + ' passed, ' + fail + ' failed  (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
console.log(out.join('\n'));
process.exitCode = fail ? 1 : 0;

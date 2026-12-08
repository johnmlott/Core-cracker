// Milestone 24 physics tests for The Stone Orchard: node m24-dev/tests.js [--quick]
// Runs the exact engine and level code the player page loads. Fixed 1/60 s steps make every run reproducible.
const CC = require('../m24/engine.js'); require('../m24/level.js');
const S = require('./solver.js');
const L = CC.levels.M24, P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const head = t => out.push('\n== ' + t);
const play = seq => S.replay(seq);
const settle = g => { for (const b of g.parts) b.setAwake(true); for (let i = 0; i < 900; i++) g.step(); return g; };
const knock = (names) => { const g = new CC.Game(L); for (const n of names) { g.byName[n].setActive(false); settle(g); } return g; };   // remove a part outright, as a perfect shot would
const pos = (g, n) => { const p = g.byName[n].getPosition(); return [+p.x.toFixed(1), +p.y.toFixed(1)]; };
const deg = (g, n) => +(g.byName[n].getAngle() * 57.2958).toFixed(0);
const zone = (g, n) => { const b = g.byName[n]; return b.isActive() ? S.zone(b.getPosition().x, b.getPosition().y, g) : 'gone'; };
const rng = (xs, st) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= st + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const t0 = Date.now();

head('stability, preview, replay');
{ const g = new CC.Game(L), p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y]);
  for (let i = 0; i < 60 * 30; i++) g.step();
  let moved = 0, who = ''; g.parts.forEach((b, i) => { const d = Math.hypot(b.getPosition().x - p0[i][0], b.getPosition().y - p0[i][1]); if (d > moved) { moved = d; who = b.getUserData().name; } });
  ok('Stands still for 30 s untouched', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' m (' + who + ')'); }
{ let worst = 0, n = 0;
  for (const a of [12, 16, 25, 32, 44, 49, 53, 60, 66, 74, 80]) { const g = new CC.Game(L), pv = g.preview(a, P, 600), s = g.fire(a, P);
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
  ok('Aim preview matches the real flight to the first contact', worst < 1e-9 && n > 300, { steps: n, worst }); }
{ const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
  for (const seq of [[32, 49, 16.5], [16.5, 52.5, 31.75, 31.75]]) { const a = play(seq), b = play(seq); ok('Replays identically ' + JSON.stringify(seq), snap(a) === snap(b)); } }

head('each mechanism on its own (real physics, no scripts)');
{ const g = knock(['ledge']); ok('Ledge gone: the great stone drops into the crane bucket, the crane tips, the rod sinks the gate, the gem rolls down to the bridge',
  zone(g, 'big') === 'bucket' && deg(g, 'crane') < 0 && g.byName.gate.getPosition().y > 15.5 && pos(g, 'gem')[0] < 23 && deg(g, 'bridge') > 0, { big: zone(g, 'big'), crane: deg(g, 'crane'), gem: pos(g, 'gem') }); }
{ const g = knock(['curb', 'chock']); ok('Chock gone: the great stone rolls off the open end into the bridge basket and its weight lowers the drawbridge flat',
  deg(g, 'bridge') < -80 && deg(g, 'crane') > 0, { bridge: deg(g, 'bridge') }); }
{ const g = knock(['curb']); ok('Curb gone: both orchard stones roll down the causeway into the basin', zone(g, 'stone1') === 'basin' && zone(g, 'stone2') === 'basin'); }
{ const g = knock(['ledge']); ok('The upright bridge holds back the gem (and anything else rolling down the orchard)', pos(g, 'gem')[0] > 21 && !L.lost(g), pos(g, 'gem')); }

head('consequences that cannot be undone');
{ const g = knock(['ledge', 'chock']); ok('Use the great stone for the crane and it is gone for the bridge (removing the chock afterwards does nothing)', zone(g, 'big') === 'bucket' && deg(g, 'bridge') > 0); }
{ const g = knock(['chock', 'ledge']); ok('Use it for the bridge and the crane stays shut (breaking the ledge afterwards drops nothing)', deg(g, 'crane') > 0 && g.byName.gate.getPosition().y < 14.3); }
{ const g = knock(['chock']); ok('Lower the bridge before clearing the causeway and it comes down on the stones (it does not lie flat)', deg(g, 'bridge') > -80, { bridge: deg(g, 'bridge') }); }
{ const g = knock(['ledge', 'bridge']); ok('Break the bridge instead of lowering it and the gem falls into the ravine: the page says it is stuck', !!L.lost(g), L.lost(g)); }

head('the collection basin and victory');
{ const B = L.P.basin, g = new CC.Game(L);
  ok('The basin is a pit sunk into the table between x ' + B.x0 + ' and ' + B.x1 + ' m, ' + (B.pit - CC.FLOOR).toFixed(1) + ' m deep, with a low stone lip on its far side',
    !!g.byName.pitFloor && !!g.byName.basinL && g.byName.table.getPosition().x - (CC.W + 1 - B.x1) / 2 > B.x1 - 0.01); }
const drop = (x, y) => { const g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V(x, y), 0); gm.setLinearVelocity(CC.V(0, 0)); gm.setAwake(true); for (let i = 0; i < 600 && !g.won; i++) g.step(); return g; };
{ const B = L.P.basin; ok('A gem dropped into the basin wins', drop((B.x0 + B.x1) / 2, 18.0).won);
  ok('A gem stopped on the causeway behind the orchard stones does not win', !drop(16.4, 16.0).won);
  ok('A gem resting on the table outside the basin lip does not win', !drop(B.x0 - 1.5, 18.5).won); }
{ const B = L.P.basin, g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V((B.x0 + B.x1) / 2, 18.0), 0); gm.setAwake(true);
  let first = null; for (let i = 0; i < 300 && first === null; i++) { g.step(); if (g.won) first = i; }
  ok('Victory needs the gem to stay in the basin for a moment (a gem bouncing across does not count)', first !== null && g.inBasinSteps >= 20, 'won after ' + first + ' steps'); }
for (const seq of [[16.5, 52.5, 31.75, 31.75], [68.5, 66.25, 16.5]]) { const g = new CC.Game(L); let at = null;
  for (const a of seq) { g.fire(a, P); for (let i = 0; i < 1500 && !g.won; i++) g.step(); if (g.won) { at = g.byName.gem.getPosition(); break; } let still = 0; for (let i = 0; i < 1500 && still < 18; i++) { g.step(); if (g.won) { at = g.byName.gem.getPosition(); break; } still = g.quiet() ? still + 1 : 0; } if (at) break; }
  ok('Route ' + JSON.stringify(seq) + ' wins only once the gem has rolled down the causeway into the basin', !!at && at.x > L.P.basin.x0 && at.x < L.P.basin.x1 && at.y > CC.FLOOR - 1.4, at ? [+at.x.toFixed(1), +at.y.toFixed(1)] : 'no win'); }

head('routes found by the strategy explorer, replayed in the real game (stars: 3 = 4 or fewer, 2 = 5, 1 = 6–10)');
const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
ok('Score thresholds: 3 stars for 4 shots or fewer, 2 stars for 5, 1 star for 6–10', L.stars.three === 4 && L.stars.two === 5 && L.maxShots === 10 &&
  JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(stars)) === JSON.stringify([3, 3, 3, 3, 2, 1, 1, 1, 1, 1]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(stars).join(''));
for (const [pre, want] of [[0, 3], [1, 2], [2, 1], [3, 1]]) { const seq = Array(pre).fill(4).concat([16.5, 52.5, 31.75, 31.75]), g = play(seq);
  ok(`A win in ${seq.length} shots (four-shot route after ${pre} wasted shot${pre === 1 ? '' : 's'}) scores ${want} star${want > 1 ? 's' : ''}`, g.won && g.shots === seq.length && stars(g.shots) === want, { won: g.won, shots: g.shots, stars: stars(g.shots) }); }
for (const [name, seq, want] of [
  ['Expert: a ball into the bridge basket, the ledge, the curb', [32, 49, 16.5], 3],
  ['Great stone to the bridge, break the gate', [16.5, 52.5, 31.75, 31.75], 3],
  ['Great stone to the crane, two balls into the bridge basket', [49, 28, 28, 16.5], 3],
]) { const g = play(seq); ok(name + ' ' + JSON.stringify(seq), g.won && g.shots === seq.length && stars(g.shots) === want, { won: g.won, shots: g.shots, stars: stars(g.shots), approach: S.approach(g) }); }

head('aiming windows (fixed power, 0.25° census from the start)');
{ const w = S.windows(new CC.Game(L), 0.25), span = n => w.filter(x => x.hit === n).reduce((m, x) => Math.max(m, x.a1 - x.a0 + 0.25), 0);
  for (const [n, min] of [['curb', 6], ['bridge', 6], ['big', 6], ['ledge', 2], ['chock', 2]]) ok(`${n} can be hit across at least ${min}°`, span(n) >= min, span(n) + '°'); }
{ const tol = (seq, d) => { let good = 0, n = 0; const rec = (i, cur) => { if (i === seq.length) { n++; if (play(cur).won) good++; return; } for (const e of [-d, 0, d]) rec(i + 1, cur.concat([seq[i] + e])); }; rec(0, []); return [good, n]; };
  const [a, n] = tol([16.5, 52.5, 31.75, 31.75], 0.5); ok('A four-shot route survives ±0.5° on every shot in most combinations', a / n >= 0.5, a + '/' + n);
  const [b, m] = tol([32, 49, 16.5], 0.5); ok('The three-shot route survives ±0.5° on every shot', b === m, b + '/' + m); }

head('shortcut census');
{ const st = QUICK ? 0.5 : 0.25, wins = []; for (let a = 1; a <= 89; a = +(a + st).toFixed(2)) if (play([a]).won) wins.push(a); ok('No one-shot win', wins.length === 0, wins.length ? rng(wins, st) : 'none (' + st + '° census)'); }
if (!QUICK) { const wins = [];
  for (let a = 2; a <= 88; a += 2) { const g1 = play([a]); if (g1.won) continue; for (let b = 2; b <= 88; b += 2) if (play([a, b]).won) wins.push([a, b]); }
  ok('No two-shot win (2° grid of both shots)', wins.length === 0, wins.length ? JSON.stringify(wins) : 'none'); }

head('shot limit and failure feedback');
ok('The level allows ' + L.maxShots + ' shots', L.maxShots === 10);
for (const seq of [[], [16.5], [52.5], [49], [16.5, 52.5]]) ok('Not declared stuck while still winnable ' + JSON.stringify(seq), !L.lost(play(seq)));

out.push('\n' + pass + ' passed, ' + fail + ' failed  (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
console.log(out.join('\n'));
process.exitCode = fail ? 1 : 0;

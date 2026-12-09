// Milestone 27 physics tests (developer only): node m27-dev/tests.js [--quick]
// Stability, the high viaduct, the lower-support (crib) variant, the sunken causeway, early release and recovery, wrong
// supports, the gem's traversal, snags and shortcuts, aim tolerance and deterministic replay.
// Lines marked INFO record honest measurements that are limitations rather than pass/fail requirements.
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L), CC = require('../m27/shared/engine.js');
const QUICK = process.argv.includes('--quick'), P = CC.FIXED_POWER;
let pass = 0, fail = 0; const t0 = Date.now();
const ok = (name, cond, info) => { if (cond) pass++; else fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  — ' + info : '')); };
const info = (name, v) => console.log('INFO ' + name + (v !== undefined ? '  — ' + v : ''));
const settle = g => { for (const b of g.parts) b.setAwake(true); for (let i = 0; i < 4000; i++) { g.step(); if (i > 120 && g.quiet()) break; } };
const kill = seq => { const g = new CC.Game(L); for (const n of seq) { g.byName[n].setActive(false); settle(g); } return g; };
const release = g => { g.byName.gate.setActive(false); settle(g); for (let i = 0; i < 600 && !g.won; i++) g.step(); return g; };
const play = seq => { const g = M.replay(seq); for (let i = 0; i < 900 && !g.won && !L.lost(g); i++) g.step(); return g; };   // the page keeps running after the last shot
const deg = b => b.getAngle() * 180 / Math.PI;
const rng = (a, st) => a.length ? a[0] + '…' + a[a.length - 1] + ' (' + a.length + ' angles at ' + st + '°)' : 'none';

// canonical shots: the centre of each target's aim window at the fixed power (from the aim preview, see explore.js)
const A = { crib1L: 0.5, leg1L: 11.75, leg2L: 21.75, gate: 35.75 };
const HIGH = [A.leg1L, A.leg2L, A.gate], CRIB = [A.crib1L, A.leg2L, A.gate];

console.log('— 1. stability before the first shot');
{ const g = new CC.Game(L), s0 = g.snapshot(); for (let i = 0; i < 1800; i++) g.step();
  let d = 0; g.snapshot().forEach((b, i) => { d = Math.max(d, Math.abs(b[1] - s0[i][1]), Math.abs(b[2] - s0[i][2]), Math.abs(b[3] - s0[i][3])); });
  ok('At rest for 30 s nothing moves (piers, spans, gem)', d < 1e-3, 'max drift ' + d.toExponential(2));
  ok('The gem sits on the far bank behind its gate', M.zone(g.byName.gem, g) === 'far bank' && !g.won); }
{ const g = release(new CC.Game(L)), p = g.byName.gem.getPosition();
  ok('Opening the gate with the viaduct untouched does not win: the spans lean back and the gem stops on them', !g.won && !L.lost(g), 'gem at ' + p.x.toFixed(1) + ',' + p.y.toFixed(1)); }
for (const n of ['crib1L', 'crib1R', 'leg1L', 'leg1R', 'crib2L', 'crib2R', 'leg2L', 'leg2R']) {
  const g = kill([n]); const s1 = g.byName.span1, s2 = g.byName.span2;
  ok(`Removing ${n} alone gives a gentle, contained collapse (spans stay on their piers, under 20°)`, Math.abs(deg(s1)) < 20 && Math.abs(deg(s2)) < 20 && Math.abs(s1.getPosition().x - 18.6) < 1.5 && Math.abs(s2.getPosition().x - 26.85) < 1.5,
    'span1 ' + deg(s1).toFixed(0) + '°, span2 ' + deg(s2).toFixed(0) + '°'); }
{ const a = kill(['leg1L']), b = kill(['leg1R']);
  ok('Upper supports have opposite consequences: a left leg tips its span toward the basin, a right leg tips it back', deg(a.byName.span1) < -5 && deg(b.byName.span1) > 5, deg(a.byName.span1).toFixed(0) + '° vs ' + deg(b.byName.span1).toFixed(0) + '°'); }
{ const a = kill(['crib1L']), b = kill(['leg1L']);
  ok('A lower support tips the whole pier (block and span), an upper support only the span', Math.abs(deg(a.byName.block1)) > 8 && Math.abs(deg(b.byName.block1)) < 1, 'block1 ' + deg(a.byName.block1).toFixed(0) + '° vs ' + deg(b.byName.block1).toFixed(0) + '°'); }

console.log('— 2. the high viaduct (upper supports)');
{ const g = play(HIGH); ok('leg1L > leg2L > gate wins', g.won, JSON.stringify(HIGH));
  const h = play([A.leg2L, A.leg1L, A.gate]); ok('…and in the other order', h.won); }

console.log('— 3. lower supports and the sunken causeway');
{ const g = play(CRIB); ok('Lower instead of upper support on the near pier: crib1L > leg2L > gate opens a gap between the spans and the gem drops into the trench', !g.won && /trench/.test(L.lost(g)), L.lost(g));
  info('So the near pier must keep its block level: only its upper support (leg1L) gives a crossing'); }
{ // a true sunken causeway needs the far pier lowered by its cribs; record honestly whether any such route exists
  const parts = ['crib1L', 'crib1R', 'crib2L', 'crib2R'], wins = [];
  const rec = cur => { if (cur.length) { const g = release(kill(cur)); if (g.won) wins.push(cur.join('>')); } if (cur.length < 3) for (const p of parts) if (!cur.includes(p)) rec(cur.concat([p])); };
  rec([]); info('Crib-only (fully sunken) removals that win if the cannon could reach them', wins.length ? wins.join(', ') : 'none');
  const vis = Object.keys(Object.fromEntries(M.windows(new CC.Game(L), 0.25).map(w => [w.hit, 1])));
  info('Supports the cannon can see at the start', vis.filter(n => /crib|leg/.test(n)).join(', ') + ' (right-hand supports and the far pier\'s cribs are always behind something)'); }

console.log('— 4. hybrid routes and recovery');
{ const g = play([A.gate, A.leg2L, A.leg1L]); ok('Early release then recovery: gate > leg2L > leg1L still wins', g.won);
  const h = play([A.leg2L, A.gate, A.leg1L]); ok('leg2L > gate > leg1L wins (the gem waits on the near span until it tips)', h.won); }
{ const g = play([A.leg1L, 25, A.leg2L, A.gate]); ok('A wasted shot into a span does not break the plan', g.won, 'shot at 25° hits ' + play([A.leg1L]).preview(25, P, 600).hit); }

console.log('— 5. early gem release');
{ const g = play([A.gate]), p = g.byName.gem.getPosition();
  ok('Gate first: the gem rolls onto the far span and waits there (not lost)', !g.won && !L.lost(g) && p.x > 23 && p.x < 31, 'gem at ' + p.x.toFixed(1) + ',' + p.y.toFixed(1));
  const w = M.windows(g, 0.25).filter(x => x.hit === 'leg2L').reduce((m, x) => Math.max(m, x.a1 - x.a0 + 0.25), 0);
  info('After an early release the gem partly screens leg2L; its aim window shrinks to', w + '°'); }

console.log('— 6. destroying the wrong support');
{ const g = play([A.leg2L, A.gate, A.crib1L]);
  ok('With the gem waiting on the near span, its crib instead of its leg pitches the gem into the trench', !g.won && /trench/.test(L.lost(g)), L.lost(g)); }
{ const g = play([A.leg1L, A.leg2L, A.crib1L, A.gate]); ok('Over-destruction: leg1L, leg2L and then crib1L as well loses the gem', !g.won, L.lost(g) || 'stopped'); }
{ const g = play([A.leg1L, A.gate]), p = g.byName.gem.getPosition(); ok('Only the near pier tipped: the gem stops on the far span', !g.won && !L.lost(g), p.x.toFixed(1) + ',' + p.y.toFixed(1)); }
{ const g = release(kill(['leg1R', 'leg2L'])); ok('Tipping a span the wrong way (leg1R) blocks the crossing', !g.won); }

console.log('— 7. the gem crosses the viaduct');
{ const g = play([A.leg1L, A.leg2L]); g.byName.gate.setActive(false); const seen = new Set(); let t = 0;
  for (; t < 1800 && !g.won; t++) { g.step(); for (let c = g.world.getContactList(); c; c = c.getNext()) if (c.isTouching()) { const a = c.getFixtureA().getBody().getUserData().name, b = c.getFixtureB().getBody().getUserData().name; if (a === 'gem') seen.add(b); if (b === 'gem') seen.add(a); } }
  ok('The gem rolls physically across span2, span1 and the near bank into the basin', g.won && seen.has('span2') && seen.has('span1') && seen.has('nearBank'), [...seen].join(', ') + ' in ' + (t / 60).toFixed(1) + ' s');
  ok('Victory is physical: the gem is inside the basin', M.zone(g.byName.gem, g) === 'basin'); }

console.log('— 8. snags and shortcuts');
{ const st = QUICK ? 1 : 0.25, wins = []; for (let a = -35; a <= 89; a = +(a + st).toFixed(2)) if (play([a]).won) wins.push(a);
  ok('No one-shot win', wins.length === 0, rng(wins, st)); }
if (!QUICK) { const wins = []; for (let a = -20; a <= 88; a += 2) { const g1 = play([a]); if (g1.won || L.lost(g1)) continue; for (let b = -20; b <= 88; b += 2) if (play([a, b]).won) wins.push([a, b]); }
  ok('No two-shot win (2° grid of both shots)', wins.length === 0, wins.length ? JSON.stringify(wins.slice(0, 8)) : 'none'); }
{ let worst = 0; for (const seq of [HIGH, CRIB, [A.leg2L, A.gate, A.leg1L]]) { const g = new CC.Game(L); for (const a of seq.slice(0, -1)) g.shootAndSettle(a, P, 25); g.fire ? 0 : 0; const s = M.snap(g), h = M.restore(s); h.shootAndSettle(seq[seq.length - 1], P, 25); worst = Math.max(worst, h.won ? 0 : 1); }
  ok('No snag on the winning routes: the last shot always ends with the gem in the basin', worst === 0); }

console.log('— 9. aiming tolerance');
{ const ws = M.windows(new CC.Game(L), 0.25), span = n => ws.filter(w => w.hit === n).reduce((m, w) => Math.max(m, w.a1 - w.a0 + 0.25), 0);
  for (const [n, min] of [['gate', 4], ['crib1L', 2.5], ['leg1L', 2.5], ['leg2L', 1.5]]) ok(`${n} can be hit across at least ${min}° from the start`, span(n) >= min, span(n) + '°'); }
for (const [name, seq] of [['high viaduct', HIGH], ['crib1L route (loses at the centre angles)', CRIB], ['leg2L first', [A.leg2L, A.leg1L, A.gate]]]) {
  if (QUICK) continue; const [g, n] = M.tolerance(seq, 0.5); info(`${name}: every shot ±0.5° (all 27 combinations) still wins`, g + '/' + n); }

console.log('— 10. deterministic replay');
{ const a = play(HIGH).snapshot(), b = play(HIGH).snapshot(); let d = 0; a.forEach((x, i) => x.forEach((v, j) => { if (typeof v === 'number') d = Math.max(d, Math.abs(v - b[i][j])); }));
  ok('Replaying the same shots gives bit-identical results', d === 0, 'max difference ' + d); }

console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

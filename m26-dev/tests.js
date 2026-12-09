// Milestone 26 physics tests (developer only): node m26-dev/tests.js [--quick]
// Water conservation, buoyancy, intermediate levels, routes, consequences, shortcuts, aim tolerance, the basin.
const S = require('./solver.js'), L = S.load(), M = S.make(L), CC = require('../m26/shared/engine.js'), Hy = require('../m26/shared/hydro.js');
const QUICK = process.argv.includes('--quick'), P = CC.FIXED_POWER;
let pass = 0, fail = 0; const t0 = Date.now();
const ok = (name, cond, info) => { if (cond) pass++; else fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  — ' + info : '')); };
const kill = (seq) => { const g = new CC.Game(L); for (const n of seq) { g.byName[n].setActive(false); for (const b of g.parts) b.setAwake(true); for (let i = 0; i < 4000; i++) { g.step(); if (i > 120 && g.quiet()) break; } } return g; };
const H = g => g.hydro, surf = (g, n) => g.hydro.tanks[n].surf, deck = (g, n) => g.byName[n].getPosition().y - L.P.raft.h / 2;

// canonical shots (angles at the fixed power) for each target, from the aim preview
const A = { spoutHi: 64.25, lockGate: 55.75, spoutLo: 61, exitGate: 50, equaliser: 17.25, drainLo: 26.25, poolWall: 69.75 };

// ---- the water model ----
{ const g = new CC.Game(L), v0 = Hy.volume(g); let worst = 0;
  for (const seq of [['spoutHi', 'lockGate', 'spoutLo', 'exitGate'], ['lockGate', 'equaliser', 'drainLo', 'exitGate']]) {
    const h = new CC.Game(L), tot = Hy.volume(h);
    for (const n of seq) { h.byName[n].setActive(false); for (let i = 0; i < 1500; i++) { h.step(); worst = Math.max(worst, Math.abs(Hy.volume(h) - tot)); } }
  }
  ok('Water is conserved every step (tanks + drained away), through transfers, equalising and drains', worst < 1e-9, 'worst drift ' + worst.toExponential(2) + ' m² of ' + v0.toFixed(2)); }
{ const g = new CC.Game(L), r = g.byName.poolRaft; g.byName.gem.setActive(false); r.setAwake(true); for (let i = 0; i < 900; i++) g.step();
  const sub = Hy.submerged(r, surf(g, 'pool')).A, need = r.getMass() / 1.0;
  ok('Buoyancy: a free-floating raft displaces exactly its own weight of water at rest', Math.abs(sub - need) / need < 0.01, 'displaced ' + sub.toFixed(4) + ' m², raft ' + need.toFixed(4) + ' kg');
  const g2 = new CC.Game(L), r2 = g2.byName.poolRaft, s2 = Hy.submerged(r2, surf(g2, 'pool')).A, w2 = r2.getMass() + g2.byName.gem.getMass();
  ok('Buoyancy: with the gem resting against the wall the raft carries the gem (friction between gem and wall shifts the load by at most 15%)', s2 >= w2 * 0.98 && s2 <= w2 * 1.15, 'displaced ' + s2.toFixed(3) + ', raft+gem ' + w2.toFixed(3));
  const l = g.byName.lockRaft; ok('Buoyancy: the empty lock raft rests on the lock floor (no water under it)', surf(g, 'lock') > L.P.lock.floor - 0.01 && Math.abs(l.getLinearVelocity().y) < 1e-3); }
{ const g = new CC.Game(L), s0 = g.snapshot(), w0 = Hy.save(g); for (let i = 0; i < 1200; i++) g.step();
  const s1 = g.snapshot(); let d = 0; s0.forEach((b, i) => { d = Math.max(d, Math.abs(b[1] - s1[i][1]), Math.abs(b[2] - s1[i][2])); });
  ok('At rest for 20 s nothing drifts and no water moves', d < 1e-3 && Math.abs(Hy.save(g).V[0] - w0.V[0]) < 1e-9, 'max drift ' + d.toExponential(2)); }
{ // a platform pushed down and let go settles back without growing oscillation
  const g = new CC.Game(L), r = g.byName.poolRaft, y0 = r.getPosition().y; r.setLinearVelocity(CC.V(0, 2)); r.setAwake(true);
  let peak = 0, late = 0; for (let i = 0; i < 600; i++) { g.step(); const dy = Math.abs(r.getPosition().y - y0); if (i < 120) peak = Math.max(peak, dy); else late = Math.max(late, dy); if (i === 599) late = dy; }
  ok('Buoyancy is stable: a platform knocked down 2 m/s bobs and settles back (no growing oscillation)', late < 0.03 && peak < 1.5, 'first dip ' + peak.toFixed(2) + ' m, after 10 s ' + late.toFixed(3) + ' m'); }
// intermediate levels: every outlet stops exactly where it physically should
{ const tol = 0.03;
  let g = kill(['spoutHi']); ok('Upper spout drains the pool to its mouth height and stops', Math.abs(surf(g, 'pool') - L.P.spoutHi.y) < tol, surf(g, 'pool').toFixed(3) + ' vs mouth ' + L.P.spoutHi.y);
  g = kill(['spoutLo']); ok('Lower spout drains the pool to its mouth height and stops', Math.abs(surf(g, 'pool') - L.P.spoutLo.y) < tol, surf(g, 'pool').toFixed(3) + ' vs mouth ' + L.P.spoutLo.y);
  g = kill(['lockGate']); ok('An open Lock Gate drains the pool down to its sill and no further', Math.abs(surf(g, 'pool') - L.P.gate.sill) < tol, surf(g, 'pool').toFixed(3) + ' vs sill ' + L.P.gate.sill);
  g = kill(['equaliser']); ok('The equaliser brings both chambers to one level (or empties the pool if that level is below its floor)',
    Math.abs(surf(g, 'pool') - surf(g, 'lock')) < tol || (H(g).tanks.pool.V < 0.05 && surf(g, 'lock') > L.P.pool.floor - tol), 'pool ' + surf(g, 'pool').toFixed(3) + ', lock ' + surf(g, 'lock').toFixed(3));
  g = kill(['spoutHi', 'lockGate', 'equaliser', 'drainLo']); ok('The low drain empties the lock to its own height', Math.abs(surf(g, 'lock') - L.P.drainLo.y) < tol, surf(g, 'lock').toFixed(3));
  g = kill(['spoutHi', 'lockGate', 'equaliser', 'exitGate']); ok('An open Exit Gate lets an over-full lock spill down to the gate sill', surf(g, 'lock') > L.P.exit.sill - tol, surf(g, 'lock').toFixed(3) + ' vs sill ' + L.P.exit.sill);
  g = kill(['spoutHi']); const a = deck(g, 'poolRaft'); g = kill(['spoutLo']); const b = deck(g, 'poolRaft');
  ok('Lowering the pool lowers its platform by the same amount (it floats)', Math.abs((b - a) - (L.P.spoutLo.y - L.P.spoutHi.y)) < 0.08, 'platform moved ' + (b - a).toFixed(2) + ' m, water ' + (L.P.spoutLo.y - L.P.spoutHi.y).toFixed(2) + ' m'); }
// the visible water is the simulated water (the renderer reads tank.surf directly; checked in the browser by e2e.py)

// ---- routes (real shots, full replays) ----
const ROUTES = [
  ['Valves: upper spout lines the pool platform up, Lock Gate, lower spout raises the lock, Exit Gate', [A.spoutHi, A.lockGate, A.spoutLo, A.exitGate]],
  ['Gate first: the Lock Gate drains the pool to its sill (platform too high), then the upper spout', [A.lockGate, A.spoutHi, A.spoutLo, A.exitGate]],
  ['Ballast: Lock Gate, then a cannonball dropped on the pool platform sinks it into line', [A.lockGate, A.poolWall, A.spoutLo, A.exitGate]],
  ['Equalise afterwards: once the gem is in the lock, the equaliser fills it from the pool', [A.spoutHi, A.lockGate, A.exitGate, A.equaliser]],
];
for (const [name, seq] of ROUTES) { const g = M.replay(seq), st = g.won ? (g.shots <= L.stars.three ? 3 : g.shots <= L.stars.two ? 2 : 1) : 0;
  ok('Route wins: ' + name, g.won && M.zone(g.byName.gem, g) === 'basin', JSON.stringify(seq) + ' → ' + st + '★, water ' + Hy.volume(g).toFixed(3) + ' (drained ' + H(g).drained.toFixed(1) + ')'); }

// ---- consequences of mistakes ----
const TRAPS = [
  ['Lower spout before the gem has left: the pool platform drops below the Lock Gate for good', [A.spoutLo], g => /sank below the Lock Gate/.test(L.lost(g))],
  ['Equaliser before the gem has left: same, the pool falls to the lock level', [A.equaliser], g => /sank below the Lock Gate/.test(L.lost(g))],
  ['Lock Gate alone: the pool settles at the sill and its platform rides too high for the doorway', [A.lockGate], g => M.zone(g.byName.gem, g) === 'pool' && !L.lost(g)],
  ['Upper spout, Lock Gate, Exit Gate only: the lock is far too low, the gem stays in the lock', [A.spoutHi, A.lockGate, A.exitGate], g => !g.won && M.zone(g.byName.gem, g) === 'lock'],
  ['The low drain, once open, leaks for good: the lock can never reach the Exit Gate (declared stuck)', [A.spoutHi, A.lockGate, A.equaliser, A.drainLo], g => /low drain is open/.test(L.lost(g))],
];
for (const [name, seq, test] of TRAPS) { const g = M.replay(seq); ok('Consequence: ' + name, test(g), (L.lost(g) || 'not lost') + '; pool ' + surf(g, 'pool').toFixed(2) + ', lock ' + surf(g, 'lock').toFixed(2)); }
for (const seq of [[], [A.spoutHi], [A.spoutHi, A.lockGate], [A.lockGate], [A.exitGate], [A.lockGate, A.poolWall]]) ok('Not declared stuck while still winnable ' + JSON.stringify(seq), !L.lost(M.replay(seq)));

// ---- shortcuts ----
{ const st = QUICK ? 0.5 : 0.25, wins = []; for (let a = 1; a <= 89; a = +(a + st).toFixed(2)) if (M.replay([a]).won) wins.push(a); ok('No one-shot win (' + st + '° census)', wins.length === 0, wins.join(' ') || 'none'); }
if (!QUICK) { const wins = []; for (let a = 4; a <= 86; a += 2) { const g1 = M.replay([a]), snap = M.snap(g1); if (L.lost(g1)) continue; for (let b = 4; b <= 86; b += 2) { const g = M.restore(snap); g.shootAndSettle(b, P, 25); if (g.won) wins.push([a, b]); } }
  ok('No two-shot win (2° grid, from restored states)', wins.length === 0, wins.length ? JSON.stringify(wins.slice(0, 6)) : 'none'); }
{ // every combination of three target-centre shots (the aim windows from the start and after each shot)
  const wins = []; let n = 0; const g0 = new CC.Game(L);
  for (const w1 of M.windows(g0, 0.25)) { const g1 = M.replay([w1.a]); if (L.lost(g1)) continue;
    for (const w2 of M.windows(g1, 0.25)) { const g2 = M.replay([w1.a, w2.a]); if (L.lost(g2) || g2.won) { if (g2.won) wins.push([w1.a, w2.a]); continue; }
      for (const w3 of M.windows(g2, QUICK ? 1 : 0.5)) { n++; const s2 = M.snap(g2), g3 = M.restore(s2); g3.shootAndSettle(w3.a, P, 25); if (g3.won) wins.push([w1.a, w2.a, w3.a]); } } }
  ok('No win in three shots at the centre of every visible target (' + n + ' sequences)', wins.length === 0, wins.length ? JSON.stringify(wins.slice(0, 5)) : 'none'); }

// ---- aim ----
{ const ws = M.windows(new CC.Game(L), 0.25), span = n => ws.filter(w => w.hit === n).reduce((m, w) => Math.max(m, w.a1 - w.a0 + 0.25), 0);
  for (const [n, min] of [['exitGate', 4], ['equaliser', 4], ['drainLo', 4], ['lockGate', 3], ['spoutHi', 3], ['spoutLo', 3]]) ok(`Aim: ${n} can be hit across at least ${min}° from the start`, span(n) >= min, span(n) + '°'); }
{ const seq = [A.spoutHi, A.lockGate, A.spoutLo, A.exitGate]; let won = 0, tot = 0; const grid = [-0.5, 0, 0.5];
  const rec = (i, cur) => { if (i === seq.length) { tot++; if (M.replay(cur).won) won++; return; } for (const d of grid) rec(i + 1, cur.concat([seq[i] + d])); };
  if (!QUICK) rec(0, []); else { tot = 1; won = M.replay(seq).won ? 1 : 0; }
  ok('Tolerance: the valve route survives ±0.5° on every shot (all combinations)', won === tot, won + '/' + tot);
  const r = M.reliability(seq, QUICK ? 8 : 24); ok('Repeatability: random ±0.5–1° error on every shot of the valve route still wins at least 80%', r >= 0.8, (100 * r).toFixed(0) + '%'); }
{ const a = M.replay([A.spoutHi, A.lockGate, A.spoutLo, A.exitGate]), b = M.replay([A.spoutHi, A.lockGate, A.spoutLo, A.exitGate]);
  ok('Deterministic: the same shots give the same bodies and the same water', JSON.stringify(a.snapshot()) === JSON.stringify(b.snapshot()) && JSON.stringify(Hy.save(a)) === JSON.stringify(Hy.save(b))); }

// ---- the basin ----
{ const drop = (x, y) => { const g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V(x, y), 0); gm.setLinearVelocity(CC.V(0, 0)); for (let i = 0; i < 300; i++) g.step(); return g; };
  const B = L.P.basin; ok('Basin: the gem dropped into the basin wins', drop((B.x0 + B.x1) / 2, 17).won);
  ok('Basin: a gem on the table outside the basin does not win', !drop(B.x0 - 1.6, 18.6).won);
  const g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V(B.x0 + 0.8, 18.6), 0); gm.setLinearVelocity(CC.V(14, -3)); let won = false; for (let i = 0; i < 40; i++) { g.step(); won = won || g.won; }
  ok('Basin: a gem flying across the basin does not count', !won);
  const w = M.replay([A.spoutHi, A.lockGate, A.spoutLo, A.exitGate]);
  ok('Victory is physical: the winning gem is inside the basin, and nothing awards the win for water levels or broken gates', w.won && M.zone(w.byName.gem, w) === 'basin' && !/surf|hydro/.test(L.won.toString())); }
console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

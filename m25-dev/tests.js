// Milestone 25 physics tests for the three difficulty-ladder levels: node m25-dev/tests.js [level] [--quick]
// Runs the exact engine, kit and level code the player pages load. Fixed 1/60 s steps make every run reproducible.
const { make, load, CC } = require('./solver.js');
const P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
const only = process.argv.slice(2).find(a => !a.startsWith('--'));
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };

// per level: winning routes (with expected stars), irreversible traps, targets whose aim windows must be forgiving
const CASES = {
  'mill-gate': {
    routes: [['Millstone into the sluice board, then the gate', [52.75, 31.5, 31.5], 3], ['Millstone into the crane, then break the sluice board', [49, 21, 21, 21], 2]],
    traps: [['Use the millstone on the crane and the sluice board must be broken by hand (3 hits)', [49], g => !g.won && g.byName.board.isActive() && g.byName.board.getAngle() > 0]],
    windows: [['board', 8], ['gate', 3], ['ledge', 3], ['chock', 2]], tol: [52.75, 31.5, 31.5], census2: true },
  'broken-crossing': {
    routes: [['Push the old span over, break the rotten bridge, open the door', [20, 32, 38, 38], 3], ['Cut the rope post, open the door', [46, 46, 46, 46, 38, 38], 2]],
    traps: [['Open the door, then break the bridge: the gem falls into the ravine', [38, 38, 31, 31], g => !g.won],
            ['Push the span over first: it leans on the drawbridge, so cutting the rope no longer lowers it', [20, 46, 46, 46, 46], g => g.byName.bridge.isActive() && g.byName.bridge.getAngle() > -1]],
    windows: [['span', 8], ['gate', 4], ['post', 8]], after: [[20], 'bridge', 5], tol: [20, 32, 38, 38], census2: true },
  'kings-balance': {
    routes: [['Chock first (stone to the bridge basket), curb, then break the gate', [52, 16, 32, 32, 32, 32], 3], ['Ledge first (one stone to the bucket, one rolls on to the bridge), curb, gate', [49, 16, 32, 32, 32, 32], 3]],
    traps: [['Clear the curb before the bridge comes down: three stones fill the basin and the gem bounces out', [16, 52, 32, 32, 32, 32], g => !g.won],
            ['One stone alone cannot tip the crane', [52, 49], g => g.byName.crane.getAngle() > 0]],
    windows: [['curb', 8], ['bridge', 8], ['ledge', 3], ['chock', 2]], tol: null, census2: false },
};

for (const name of Object.keys(CASES)) {
  if (only && only !== name) continue;
  const L = load(name), S = make(L), C = CASES[name], t0 = Date.now();
  out.push(`\n==================== ${L.title} (${name}) ====================`);
  const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
  // stability, preview, determinism
  { const g = new CC.Game(L), p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y]); for (let i = 0; i < 60 * 20; i++) g.step();
    let moved = 0, who = ''; g.parts.forEach((b, i) => { const d = Math.hypot(b.getPosition().x - p0[i][0], b.getPosition().y - p0[i][1]); if (d > moved) { moved = d; who = b.getUserData().name; } });
    ok('Stands still for 20 s untouched', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' m (' + who + ')'); }
  { let worst = 0, n = 0; for (const a of [12, 20, 32, 45, 55, 65, 75]) { const g = new CC.Game(L), pv = g.preview(a, P, 600), s = g.fire(a, P);
      for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
    ok('Aim preview matches the real flight', worst < 1e-9 && n > 150, { steps: n, worst }); }
  { const r = C.routes[0][1], snapA = S.replay(r).snapshot(), snapB = S.replay(r).snapshot(); ok('Replays identically', JSON.stringify(snapA) === JSON.stringify(snapB)); }
  // basin and victory
  { const B = L.P.basin, drop = (x, y) => { const g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V(x, y), 0); gm.setLinearVelocity(CC.V(0, 0)); gm.setAwake(true); for (let i = 0; i < 600 && !g.won; i++) g.step(); return g; };
    ok('Basin: a gem dropped into it wins', drop((B.x0 + B.x1) / 2, 18.0).won);
    ok('Basin: a gem on the table outside its lip does not win', !drop(B.x0 - 1.5, 18.5).won); }
  // routes, stars, the gem's physical arrival
  ok(`Score thresholds: ★★★ ≤${L.stars.three}, ★★ ≤${L.stars.two}, ★ ≤${L.maxShots}`, [1, L.stars.three, L.stars.three + 1, L.stars.two, L.stars.two + 1, L.maxShots].map(stars).join('') === '332211');
  for (const [title, seq, want] of C.routes) { const g = S.replay(seq), p = g.byName.gem.getPosition();
    ok(`Route: ${title} ${JSON.stringify(seq)}`, g.won && g.shots === seq.length && stars(g.shots) === want && p.x > L.P.basin.x0 && p.x < L.P.basin.x1, { shots: g.shots, stars: stars(g.shots), approach: S.approach(g) }); }
  if (C.tol) { const [a, n] = S.tolerance(C.tol, 0.5); ok('Best route survives ±0.5° on every shot in most combinations', a / n >= 0.7, a + '/' + n); }
  { const rel = S.reliability(C.routes[0][1]); ok('Best route wins under random ±0.5–1° aim error on every shot at least 60% of the time', rel >= 0.6, Math.round(rel * 100) + '%'); }
  for (const [title, seq, test] of C.traps) { const g = S.replay(seq); ok('Consequence: ' + title, test(g), L.lost(g) || S.approach(g)); }
  // aim windows from the start
  { const w = S.windows(new CC.Game(L), 0.25), span = n => w.filter(x => x.hit === n).reduce((m, x) => Math.max(m, x.a1 - x.a0 + 0.25), 0);
    for (const [n, min] of C.windows) ok(`${n} can be hit across at least ${min}° from the start`, span(n) >= min, span(n) + '°');
    if (C.after) { const [pre, n, min] = C.after, w2 = S.windows(S.replay(pre), 0.25), sp = w2.filter(x => x.hit === n).reduce((m, x) => Math.max(m, x.a1 - x.a0 + 0.25), 0);
      ok(`${n} can be hit across at least ${min}° after ${JSON.stringify(pre)}`, sp >= min, sp + '°'); } }
  // shortcuts
  { const st = QUICK ? 0.5 : 0.25, wins = []; for (let a = 1; a <= 89; a = +(a + st).toFixed(2)) if (S.replay([a]).won) wins.push(a); ok('No one-shot win (' + st + '° census)', wins.length === 0, wins.join(' ') || 'none'); }
  if (C.census2 && !QUICK) { const wins = []; for (let a = 2; a <= 88; a += 2) for (let b = 2; b <= 88; b += 2) if (S.replay([a, b]).won) wins.push([a, b]);
    const robust = wins.map(w => [w, S.tolerance(w, 1)]).filter(([, [g]]) => g > 2);
    ok('No forgiving two-shot win (2° grid of both shots; any 2-shot win must fail under ±1° aim error in at least 7 of 9 cases)', robust.length === 0,
      wins.length ? 'precision-only flukes: ' + wins.map(w => JSON.stringify(w) + ' (±1°: ' + S.tolerance(w, 1).join('/') + ')').join(', ') : 'none'); }
  for (const seq of [[], [C.routes[0][1][0]]]) ok('Not declared stuck while still winnable ' + JSON.stringify(seq), !L.lost(S.replay(seq)));
  out.push(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
out.push('\n' + pass + ' passed, ' + fail + ' failed');
console.log(out.join('\n'));
process.exitCode = fail ? 1 : 0;

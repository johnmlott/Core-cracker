// Milestone 25 physics tests for the three difficulty-ladder levels: node m25-dev/tests.js [level] [--quick]
// Runs the exact engine, kit and level code the player pages load. Fixed 1/60 s steps make every run reproducible.
const { make, load, CC } = require('./solver.js');
const P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
const only = process.argv.slice(2).find(a => !a.startsWith('--'));
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };

// per level: winning routes (with expected stars), irreversible traps and consequences, targets whose aim windows must
// be forgiving, and where a single shot may land a ball. Variety correction (v2): each level has a different machine.
const D2R = Math.PI / 180, pan = (g, z) => g.balls.filter(b => b.isActive()).length;
const CASES = {
  'mill-gate': {
    routes: [['Knock out the prop: the weight drops into the mill bucket and the chain lifts the gate', [42.5], 3],
             ['Strike the weight: it runs down the slope onto the tipping floor and the gem drops to the lower race', [47.75], 3]],
    traps: [['With the weight in the bucket, the tipping floor stays level (the weight was spent on the gate)', [42.5], g => g.byName.tray.getAngle() / D2R < 5 && g.byName.weight.getPosition().y < 15],
            ['With the weight sent down the slope, the bucket stays empty and the gate stays shut', [47.75], g => g.byName.gate.getPosition().y > 10.9],
            ['Three cannonballs dropped on the tipping floor do not tip it (the weight is needed)', [53.25, 53.25, 53.25], g => !g.won && g.byName.tray.getAngle() / D2R < 5]],
    windows: [['prop', 4], ['weight', 2.5]], tol: [42.5], oneShot: 'weight', census2: false },
  'broken-crossing': {
    routes: [['Topple the near leaf, then the pier leaf, then knock out the prop', [34, 40, 39], 3],
             ['Pier leaf first (over the near leaf), then the near leaf, then the prop', [45.5, 34, 38.75], 3]],
    traps: [['Knock out the prop before the crossing is built: the gem rolls into the ravine', [68.25, 68.25], g => L_lost(g) === 'The gem fell into the ravine.'],
            ['Only the near leaf down: the gem still falls into the ravine', [26, 68.25, 68.25], g => L_lost(g) === 'The gem fell into the ravine.'],
            ['Nothing here is a weight or a gate: the leaves stay put until struck', [], g => g.byName.leafA.getAngle() === 0 || Math.abs(g.byName.leafA.getAngle()) < 1e-3]],
    windows: [['leafA', 8]], after: [[34], 'leafB', 5], after2: [[34, 40], 'prop', 3], tol: [34, 40, 39], oneShot: 'forbid', census2: 'fullBuild' },
  'kings-balance': {
    routes: [['Ball in the gate pan, break the bridge-side hook (the King\'s weight swings onto the Gate Balance), ball in the bridge pan, last ball in the gate pan', [74.75, 44.25, 64.5, 73.5], 3]],
    traps: [['Without breaking a hook, only half the King\'s weight helps the Gate Balance: two balls in the gate pan lift the gate less than the gem needs', [74.75, 73.5], g => g.byName.gate.getPosition().y > 11.3 && g.byName.gem.getPosition().x < 13],
            ['Break the bridge-side hook and open the gate before the bridge is down: the gem falls into the ravine', [44.25, 74.75, 73.75], g => L_lost(g) === 'The gem fell into the ravine.'],
            ['The hook moves when the Bridge Balance tips: load the bridge first and the same aim no longer breaks it', [64.5, 44.25], g => g.byName.hookB.isActive()],
            ['Break the gate-side hook instead: the King\'s weight goes to the Bridge Balance and one ball no longer lowers the bridge', [71.75, 64.5], g => g.byName.deck.getAngle() / D2R > 30]],
    outside: 39.3, windows: [['hookB', 1.5]], landing: [['bridge pan', 3], ['gate pan', 3]], tol: [74.75, 44.25, 64.5, 73.5], oneShot: 'forbid', census2: false },
};
let L_lost = () => '';
for (const name of Object.keys(CASES)) {
  if (only && only !== name) continue;
  const L = load(name), S = make(L), C = CASES[name], t0 = Date.now(); L_lost = L.lost;
  out.push(`\n==================== ${L.title} (${name}) ====================`);
  const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
  // stability, preview, determinism
  { const g = new CC.Game(L), p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y]); for (let i = 0; i < 60 * 20; i++) g.step();
    let moved = 0, who = ''; g.parts.forEach((b, i) => { const d = Math.hypot(b.getPosition().x - p0[i][0], b.getPosition().y - p0[i][1]); if (d > moved) { moved = d; who = b.getUserData().name; } });
    ok('Stands still for 20 s untouched', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' m (' + who + ')'); }
  { let worst = 0, n = 0; for (const a of [12, 20, 32, 45, 55, 65, 75]) { const g = new CC.Game(L), pv = g.preview(a, P, 600), s = g.fire(a, P);
      for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
    ok('Aim preview matches the real flight', worst < 1e-9 && n > 150, { steps: n, worst }); }
  { const r = C.routes[0][1].length ? C.routes[0][1] : [45], snapA = S.replay(r).snapshot(), snapB = S.replay(r).snapshot(); ok('Replays identically', JSON.stringify(snapA) === JSON.stringify(snapB)); }
  // basin and victory
  { const B = L.P.basin, drop = (x, y) => { const g = new CC.Game(L), gm = g.byName.gem; gm.setTransform(CC.V(x, y), 0); gm.setLinearVelocity(CC.V(0, 0)); gm.setAwake(true); for (let i = 0; i < 600 && !g.won; i++) g.step(); return g; };
    ok('Basin: a gem dropped into it wins', drop((B.x0 + B.x1) / 2, 18.0).won);
    const ox = C.outside || B.x0 - 1.5; ok('Basin: a gem on the table outside its lip does not win', !drop(ox, 18.5).won, 'x ' + ox); }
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
    for (const af of [C.after, C.after2]) { if (!af) continue; const [pre, n, min] = af, w2 = S.windows(S.replay(pre), 0.25), sp = w2.filter(x => x.hit === n).reduce((m, x) => Math.max(m, x.a1 - x.a0 + 0.25), 0);
      ok(`${n} can be hit across at least ${min}° after ${JSON.stringify(pre)}`, sp >= min, sp + '°'); } }
  for (const [zone, min] of C.landing || []) {   // a single shot from the start lands a ball in the pan: widest run of angles
    let best = 0, run = 0, a0 = 0; for (let a = 40; a <= 85; a = +(a + 0.25).toFixed(2)) { const g = S.replay([a]); if (g.balls.some(b => b.isActive() && S.zone(b, g) === zone)) { run += 0.25; if (run > best) { best = run; a0 = +(a - run + 0.25).toFixed(2); } } else run = 0; }
    ok(`A shot lands in the ${zone} across at least ${min}° (from the start)`, best >= min, best + '° from ' + a0 + '°'); }
  // shortcuts
  { const st = QUICK ? 0.5 : 0.25, wins = []; for (let a = 1; a <= 89; a = +(a + st).toFixed(2)) { const g = S.replay([a]); if (g.won) wins.push([a, S.zone(g.byName.weight || g.byName.gem, g)]); }
    if (C.oneShot === 'weight') ok('Every one-shot win uses the weight (' + st + '° census)', wins.length > 0 && wins.every(([, z]) => z === 'bucket' || z === 'basin' || z === 'race'), wins.map(w => w.join(':')).join(' '));
    else ok('No one-shot win (' + st + '° census)', wins.length === 0, wins.map(w => w[0]).join(' ') || 'none'); }
  if (C.census2 === 'fullBuild' && !QUICK) { const wins = [], partial = []; for (let a = 2; a <= 88; a += 2) for (let b = 2; b <= 88; b += 2) { const g = S.replay([a, b]); if (g.won) { wins.push([a, b]); const f = S.facts(g); if (!(f.leafA && f.leafB && f['prop broken'])) partial.push([a, b]); } }
    ok('Every two-shot win still builds the whole crossing (both leaves down, prop out): one shot can fell both leaves', partial.length === 0, wins.length + ' two-shot wins on a 2° grid' + (partial.length ? '; without the full build: ' + JSON.stringify(partial) : '')); }
  if (C.census2 === true && !QUICK) { const wins = []; for (let a = 2; a <= 88; a += 2) for (let b = 2; b <= 88; b += 2) if (S.replay([a, b]).won) wins.push([a, b]);
    const robust = wins.map(w => [w, S.tolerance(w, 1)]).filter(([, [g]]) => g > 2);
    ok('No forgiving two-shot win (2° grid of both shots; any 2-shot win must fail under ±1° aim error in at least 7 of 9 cases)', robust.length === 0,
      wins.length ? 'precision-only flukes: ' + wins.map(w => JSON.stringify(w) + ' (±1°: ' + S.tolerance(w, 1).join('/') + ')').join(', ') : 'none'); }
  for (const seq of [[], C.routes[0][1].slice(0, -1)]) ok('Not declared stuck while still winnable ' + JSON.stringify(seq), !L.lost(S.replay(seq)));
  out.push(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
out.push('\n' + pass + ' passed, ' + fail + ' failed');
console.log(out.join('\n'));
process.exitCode = fail ? 1 : 0;

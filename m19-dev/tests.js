// Milestone 19 automated physics tests: node m19-dev/tests.js [--quick]
// Everything runs the same engine and level code the player pages load (m19/engine.js, m19/levels.js).
// Fixed 1/60 s steps and fixed solver settings make every run reproducible, so each check is exact.
const CC = require('../m19/engine.js'); require('../m19/levels.js');
const LV = CC.levels, P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const play = (id, seq, cap = 25) => { const g = new CC.Game(LV[id]); let n = 0; for (const a of seq) { n++; g.shootAndSettle(a, P, cap); if (g.won) break; } return { g, won: g.won, shots: g.shots }; };
const stars = (id, shots) => { const s = LV[id].stars; return shots <= s.three ? 3 : shots <= s.two ? 2 : 1; };
const rng = (xs, step) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const t0 = Date.now();

// ---------- 1. stability: every puzzle stands still on its own ----------
for (const id of 'ABC') {
  const g = new CC.Game(LV[id]); const p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]);
  for (let i = 0; i < 60 * 30; i++) g.step();
  let moved = 0; g.parts.forEach((b, i) => { const p = b.getPosition(); moved = Math.max(moved, Math.hypot(p.x - p0[i][0], p.y - p0[i][1]), Math.abs(b.getAngle() - p0[i][2])); });
  ok(`${id} stands still for 30 s untouched`, moved < 0.01 && !g.won && g.events.filter(e => e.type === 'shatter').length === 0, 'max drift ' + moved.toExponential(1) + ', settle ' + g.settleSteps + ' steps');
}

// ---------- 2. determinism ----------
const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
for (const [id, seq] of [['A', [15, 7, 20]], ['B', [35, 35]], ['C', [20, 20]]]) {
  const a = play(id, seq), b = play(id, seq);
  ok(`${id} replays identically ${JSON.stringify(seq)}`, snap(a.g) === snap(b.g) && a.g.steps === b.g.steps);
}

// ---------- 3. the aim preview is the real flight ----------
for (const id of 'ABC') {
  let worst = 0, n = 0;
  for (const a of [8, 20, 33, 47, 52, 58, 61, 66, 72, 80]) {
    const g = new CC.Game(LV[id]); const pv = g.preview(a, P, 500); const s = g.fire(a, P);
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; }
  }
  ok(`${id} preview matches the flight to the first contact`, worst < 1e-9 && n > 300, { steps: n, worst });
}

// ---------- 4. intended routes and their stars ----------
const ROUTES = {
  A: [['3★ push the tower over to the right', [51], 3], ['2★ open the tailgate, then knock out the prop', [6, 20], 2],
      ['2★ after the wrong shot: prop out, then open the tailgate', [15, 3], 2], ['1★ wrong shot, recovery in two more', [15, 7, 20], 1]],
  B: [['3★ one ball in the far scoop', [59], 3], ['2★ two balls in the near scoop', [35, 35], 2], ['1★ break the door', [15, 15, 15], 1]],
  C: [['3★ knock the boulder loose', [55], 3], ['3★ break the chock', [60], 3], ['2★ shutter, then the prop', [20, 20], 2], ['1★ a miss, then shutter and prop', [40, 20, 20], 1]]
};
for (const id in ROUTES) for (const [name, seq, want] of ROUTES[id]) {
  const r = play(id, seq); ok(`${id} ${name} ${JSON.stringify(seq)}`, r.won && r.shots === seq.length && stars(id, r.shots) === want, { won: r.won, shots: r.shots, stars: stars(id, r.shots) });
}

// ---------- 5. plausible wrong moves have understandable consequences ----------
{ const r = play('A', [15]), gm = r.g.byName.gem.getPosition();
  ok('A knocking out the prop drops the tower the wrong way: gem caught in the trough', !r.won && r.g.byName.tower.getAngle() < -0.5 && gm.x < 17.5 && gm.y < CC.FLOOR - 1.2, { gem: [gm.x.toFixed(2), gm.y.toFixed(2)] }); }
{ const r = play('A', [35]); ok('A a hit low on the braced frame does nothing', !r.won && Math.abs(r.g.byName.tower.getAngle()) < 0.05); }
{ const r = play('B', [35]); ok('B one ball near the pivot is not enough', !r.won && r.g.byName.lever.getAngle() < -0.2, 'lever ' + (r.g.byName.lever.getAngle() * 57.3).toFixed(1) + '°'); }
{ const r = play('B', [15, 15]); ok('B two hits only crack the door', !r.won && r.g.byName.door.isActive() && r.g.byName.door.getUserData().damage > 0, 'damage ' + r.g.byName.door.getUserData().damage.toFixed(0) + '/' + r.g.byName.door.getUserData().hp); }
{ const r = play('C', [20]); ok('C breaking the shutter alone does not drop the gem', !r.won && !r.g.byName.shutter.isActive() && r.g.byName.prop.isActive()); }
{ const r = play('C', [65]); ok('C a cannonball rolled down the ramp is too light to knock out the prop', !r.won && r.g.byName.prop.isActive()); }

// ---------- 6. recovery after mistakes ----------
for (const [id, pre, need] of [['A', [15], 'A after the wrong shot'], ['B', [35], 'B after one near ball'], ['C', [65], 'C after a ball on the ramp'], ['B', [15], 'B after one door hit']]) {
  const w = []; for (let a = 2; a <= 88; a += 0.5) { const g = new CC.Game(LV[id]); for (const x of pre) g.shootAndSettle(x, P, 25); g.shootAndSettle(a, P, 25); if (g.won) w.push(a); }
  ok(`${need}: some next shot still wins`, w.length > 0, (w.length * 0.5) + '° of next shots win: ' + rng(w, 0.5));
}

// ---------- 7. shortcut census: every one-shot angle at 0.1° ----------
const STEP = QUICK ? 0.5 : 0.1, census = {};
// what makes a one-shot win the intended idea: A the tower is pushed over; B a ball ends up in the far scoop; C the boulder rolls down
const INTENDED = {
  A: (g, hit) => hit === 'tower' && g.byName.tower.getAngle() > 0.5,
  B: (g, hit) => g.balls.some(b => { const q = g.byName.lever.getLocalPoint(b.getPosition()); return q.x > 7.6 && q.y < 0 && q.y > -1.4; }),
  C: (g, hit) => g.byName.boulder.getPosition().x < LV.C.P.shelf.x1 };
for (const id of 'ABC') {
  const wins = [], by = {};
  for (let i = 0; 2 + i * STEP <= 88 + 1e-9; i++) {
    const a = Math.round((2 + i * STEP) * 10) / 10, g = new CC.Game(LV[id]); const pv = g.preview(a, P, 500); g.shootAndSettle(a, P, 25);
    if (g.won) { wins.push(a); const k = INTENDED[id](g, pv.hit) ? 'intended (first touch: ' + pv.hit + ')' : 'OTHER (first touch: ' + pv.hit + ')'; (by[k] = by[k] || []).push(a); }
  }
  census[id] = { degrees: +(wins.length * STEP).toFixed(1), ranges: rng(wins, STEP), byFirstHit: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, +(v.length * STEP).toFixed(1)])) };
  const stray = Object.keys(by).filter(k => k.startsWith('OTHER'));
  ok(`${id} every one-shot win is the intended idea`, stray.length === 0 && wins.length > 0, census[id]);
}
ok('A 3★ window is not a pinhole (≥ 4°)', census.A.degrees >= 4, census.A.degrees + '°');
ok('B 3★ window is not a pinhole (≥ 4°)', census.B.degrees >= 4, census.B.degrees + '°');
ok('C 3★ window is not a pinhole (≥ 4°)', census.C.degrees >= 4, census.C.degrees + '°');

// ---------- 8. multi-shot sampling: random two-shot plans ----------
{ let seed = 19; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = QUICK ? 60 : 240;
  for (const id of 'ABC') {
    let w2 = 0, w1 = 0;
    for (let i = 0; i < N; i++) { const a = Math.round((2 + rnd() * 86) * 10) / 10, b = Math.round((2 + rnd() * 86) * 10) / 10; const r = play(id, [a, b]); if (r.won) { r.shots === 1 ? w1++ : w2++; } }
    ok(`${id} random two-shot plans: most fail (the puzzle needs a plan)`, (w1 + w2) / N < 0.5, `${N} random pairs: ${w1} won on the first shot, ${w2} more on the second`);
  }
}

// ---------- 9. impacts (Milestone 18C system unchanged) ----------
{ const g = new CC.Game(LV.B); g.shootAndSettle(15, P, 25); const h = g.events.find(e => e.type === 'hit' && e.target === 'door');
  ok('B a square hit on the door is measured and damages it', h && !h.glancing && h.blow > 30 && g.byName.door.getUserData().damage === h.damage, h && { blow: +h.blow.toFixed(1), damage: +h.damage.toFixed(1) }); }
{ const g = new CC.Game(LV.C); g.shootAndSettle(20, P, 25); ok('C one square hit breaks the shutter', !g.byName.shutter.isActive() && g.events.some(e => e.type === 'shatter' && e.name === 'shutter')); }

// ---------- 10. cost per physics step ----------
for (const id of 'ABC') { const g = new CC.Game(LV[id]); g.fire(55, P); const s = process.hrtime.bigint(); for (let i = 0; i < 600; i++) g.step(); const ms = Number(process.hrtime.bigint() - s) / 1e6 / 600;
  ok(`${id} physics step is cheap`, ms < 2, ms.toFixed(3) + ' ms per 1/60 s step in Node'); }

console.log(out.join('\n'));
console.log(`\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
console.log('\nONE-SHOT WINDOWS (' + STEP + '° census): ' + JSON.stringify(census));
process.exit(fail ? 1 : 0);

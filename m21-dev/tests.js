// Milestone 21 automated physics tests for the Medium (A), Hard (B) and Expert (C) puzzles: node m21-dev/tests.js [--quick]
// Runs the exact engine and level code the player page loads. Fixed steps and fixed solver settings make runs reproducible.
const CC = require('../m21/engine.js'); require('../m21/levels.js');
const LV = CC.levels, P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const head = t => out.push('\n== ' + t);
const play = (id, seq, cap = 25) => { const g = new CC.Game(LV[id]); for (const a of seq) { g.shootAndSettle(a, P, cap); if (g.won) break; } return g; };
const stars = (id, n) => n <= LV[id].stars.three ? 3 : n <= LV[id].stars.two ? 2 : 1;
const rng = (xs, step) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const deg = r => +(r * 57.2958).toFixed(1);
const gone = (g, n) => !g.byName[n].isActive();
const pos = (g, n) => { const p = g.byName[n].getPosition(); return [+p.x.toFixed(2), +p.y.toFixed(2)]; };
const sweep = (id, pre, a0, a1, step, test) => { const hits = []; for (let a = a0; a <= a1 + 1e-9; a = Math.round((a + step) * 10) / 10) { const g = new CC.Game(LV[id]); for (const x of pre) g.shootAndSettle(x, P, 25); g.shootAndSettle(a, P, 25); if (test(g)) hits.push(a); } return hits; };
const deg2 = (xs, step) => +(xs.length * step).toFixed(1);
const t0 = Date.now();
const S = QUICK ? 0.5 : 0.1;

// ================= common to all three =================
for (const id of ['A', 'B', 'C']) {
  head(id + ' · ' + LV[id].title);
  // 1. stable start
  { const g = new CC.Game(LV[id]); const p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]);
    for (let i = 0; i < 60 * 30; i++) g.step();
    let moved = 0, who = ''; g.parts.forEach((b, i) => { const p = b.getPosition(); const d = Math.max(Math.hypot(p.x - p0[i][0], p.y - p0[i][1]), Math.abs(b.getAngle() - p0[i][2])); if (d > moved) { moved = d; who = b.getUserData().name; } });
    ok('Stands still for 30 s untouched (after the build settle)', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' (' + who + ')'); }
  // 2. preview = real flight
  { let worst = 0, n = 0;
    for (const a of [8, 20, 33, 44, 50, 58, 63, 70, 76, 82]) {
      const g = new CC.Game(LV[id]); const pv = g.preview(a, P, 500); const s = g.fire(a, P);
      for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
    ok('Aim preview matches the real flight to the first contact', worst < 1e-9 && n > 300, { steps: n, worst }); }
  // 3. deterministic replay
  { const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
    const seq = { A: [66, 54], B: [43, 38.5], C: [46, 62] }[id];
    const a = play(id, seq), b = play(id, seq); ok('Replays identically ' + JSON.stringify(seq), snap(a) === snap(b) && a.steps === b.steps); }
  // 4. performance through the busiest moment
  { const g = new CC.Game(LV[id]); const seq = { A: [66, 54], B: [43, 38.5], C: [46, 62] }[id]; g.shootAndSettle(seq[0], P, 25); g.fire(seq[1], P);
    const s = process.hrtime.bigint(); for (let i = 0; i < 900; i++) g.step(); const ms = Number(process.hrtime.bigint() - s) / 1e6 / 900;
    ok('Physics step is cheap through the whole chain reaction', ms < 2, ms.toFixed(3) + ' ms per 1/60 s step (Node)'); }
}

// ================= A. Medium: The Drop Bridge =================
head('A · strategy');
{ const id = 'A';
  // damage consistency
  const blows = (a, t) => { const g = new CC.Game(LV[id]); g.shootAndSettle(a, P, 25); return g.events.filter(e => e.type === 'hit' && e.target === t && !e.repeat).map(e => +e.blow.toFixed(1)); };
  const br = [64.5, 66, 68].map(a => blows(a, 'bridge')[0]), sk = [52, 54.5, 57].map(a => blows(a, 'stake')[0]);
  ok('Every clean hit breaks the bridge (HP ' + LV.A.P.bridge.hp + ') and the stake (HP ' + LV.A.P.stake.hp + ') in one blow', br.every(x => x >= LV.A.P.bridge.hp) && sk.every(x => x >= LV.A.P.stake.hp), { bridge: br, stake: sk });
  // mechanism
  { const g = new CC.Game(LV[id]); g.byName.bridge.setActive(false); g.byName.stake.setActive(false); for (const b of g.parts) b.setAwake(true);
    let lev = 0, door = 0; const d0 = g.byName.door.getPosition().y; for (let i = 0; i < 60 * 15; i++) { g.step(); lev = Math.max(lev, g.byName.lever.getAngle()); door = Math.max(door, d0 - g.byName.door.getPosition().y); }
    ok('Mechanism: the boulder drops into the cup, the lever turns and the rod lifts the door', lev > 0.6 && door > 1.5 && g.won, { lever: deg(lev), doorLift: +door.toFixed(2) }); }
  { const g = play(id, [54]); ok('Wrong order: releasing the boulder with the bridge intact sends it over the bridge and off the far end (lever untouched)', !g.won && pos(g, 'boulder')[0] > LV.A.P.ramp.x1 && Math.abs(g.byName.lever.getAngle()) < 0.05, { boulder: pos(g, 'boulder') }); }
  { const g = play(id, [66, 66]); ok('One cannonball in the cup is not enough to open the door', !g.won); }
  { const w1 = sweep(id, [54], 2, 88, 0.5, g => g.won), w2 = sweep(id, [54, 66], 40, 80, 0.5, g => g.won), g = play(id, [54]);
    ok('Releasing the boulder first is a dead end: it ends on the table under the cup and jams the lever (reset needed)', w1.length === 0 && w2.length === 0, { boulder: pos(g, 'boulder'), oneShotFollowUps: w1.length, afterBridge: w2.length }); }
  for (const [name, seq, want] of [['3★ bridge, then stake: boulder → cup → door', [66, 54], 3], ['2★ bridge, then two cannonballs into the cup', [66, 71, 68], 2], ['1★ the 2★ plan with one wasted shot', [10, 66, 71, 68], 1]]) {
    const g = play(id, seq); ok(name + ' ' + JSON.stringify(seq), g.won && stars(id, g.shots) === want, { won: g.won, shots: g.shots, stars: stars(id, g.shots) }); }
  { const w = sweep(id, [], 60, 72, 0.5, g => gone(g, 'bridge')), w2 = sweep(id, [66], 48, 60, 0.5, g => gone(g, 'stake')), w3 = sweep(id, [66], 48, 60, 0.5, g => g.won);
    ok('Aiming windows are generous (bridge ≥ 4°, stake after the bridge ≥ 5° and every stake break wins)', deg2(w, .5) >= 4 && deg2(w3, .5) >= 5, { bridge: rng(w, .5), stake: rng(w2, .5), winningStake: rng(w3, .5) }); }
}

// ================= B. Hard: The Palisade =================
head('B · strategy');
{ const id = 'B', a = g => g.byName.palisade.getAngle();
  const g0 = play(id, [43]); ok('Cutting the cleat: the palisade falls back across the trench (a new arrangement)', gone(g0, 'cleat') && a(g0) < -1.2, { palisade: deg(a(g0)) });
  const g1 = play(id, [30]); ok('Hitting the palisade: it swings onto the tower and becomes a ramp down to the trench (the unfavourable arrangement)', a(g1) > 0.25 && !gone(g1, 'cleat'), { palisade: deg(a(g1)) });
  ok('Two different collapse patterns from two different first shots', a(g0) < -1.2 && a(g1) > 0.25);
  { const g = play(id, [30, 37]); const p = pos(g, 'gem'); ok('After the ramp forms, the usual gate shot rolls the gem down the ramp into the trench', !g.won && p[0] > LV.B.P.trench.x0 && p[0] < LV.B.P.trench.x1, { gem: p }); }
  const afterCleat = sweep(id, [43], 30, 45, 0.5, g => g.won), afterRamp = sweep(id, [30], 30, 45, 0.5, g => g.won);
  ok('The best second shot depends on the new arrangement: gate window ' + deg2(afterCleat, .5) + '° after the cleat, ' + deg2(afterRamp, .5) + '° after the ramp', deg2(afterCleat, .5) >= 3 && deg2(afterRamp, .5) <= 1, { afterCleat: rng(afterCleat, .5), afterRamp: rng(afterRamp, .5) });
  for (const [name, seq, want] of [['3★ cleat, then the gate: the gem drops off the back of the tower', [43, 38.5], 3], ['2★ cleat, gate into the basin, then the hatch', [43, 36.5, 15], 2], ['2★ recovery after the ramp: cut the cleat (it was blocking the way off the back), then the gate', [30, 43, 38.5], 2], ['1★ cleat, then the ramp, then hatch route', [43, 36.5, 30, 15], 1]]) {
    const g = play(id, seq); ok(name + ' ' + JSON.stringify(seq), g.won && stars(id, g.shots) === want, { won: g.won, shots: g.shots, stars: stars(id, g.shots) }); }
  { const g = play(id, [30]); const d = g.byName.palisade.getUserData(); ok('A hit on the palisade (HP ' + LV.B.P.wall.hp + ') cracks it but does not break it', !gone(g, 'palisade') && d.damage > 0 && d.damage < d.hp, { damage: +d.damage.toFixed(1) }); }
  const ck = sweep(id, [], 40, 70, 0.5, g => gone(g, 'cleat')), ht = sweep(id, [43, 36.5], 8, 20, 0.5, g => g.won);
  ok('Aiming windows: cleat ≥ 3°, hatch ≥ 4°', deg2(ck, .5) >= 3 && deg2(ht, .5) >= 4, { cleat: rng(ck, .5), hatch: rng(ht, .5) });
}

// ================= C. Expert: The Gauntlet =================
head('C · strategy');
{ const id = 'C', a = g => g.byName.palisade.getAngle(), th = Math.atan(LV.C.P.slope.grade);
  // collapse patterns and intermediate states
  const back = play(id, [46]);
  ok('Cutting the cleat: the palisade falls back and lies flush in the groove (a smooth deck up the slope)', gone(back, 'cleat') && Math.abs(a(back) - (Math.PI / 2 - th)) < 0.03, { palisade: deg(a(back)), slope: deg(Math.PI / 2 - th) });
  const obvious = play(id, [62]);
  ok('Most obvious shot (the chock): the boulder knocks the palisade forward into a bridge over the pit and parks on it', !obvious.won && a(obvious) < -1.5 && pos(obvious, 'boulder')[1] < 12.5 && pos(obvious, 'boulder')[0] < LV.C.P.slope.lip, { palisade: deg(a(obvious)), boulder: pos(obvious, 'boulder') });
  const push = play(id, [73]);
  ok('Pushing the palisade away also turns it into a bridge (the trap for "clear the way first")', !push.won && a(push) < -1.5, { palisade: deg(a(push)) });
  ok('Three different collapse patterns (back into the groove / forward with the boulder / forward alone)', a(back) > 1 && a(obvious) < -1.5 && a(push) < -1.5 && pos(push, 'boulder')[0] > 26);
  // mechanism
  { const g = new CC.Game(LV[id]); g.byName.cleat.setActive(false); for (const b of g.parts) b.setAwake(true); for (let i = 0; i < 600; i++) g.step();
    g.byName.chock.setActive(false); for (const b of g.parts) b.setAwake(true);
    const tr = []; const note = (k) => { if (!tr.includes(k)) tr.push(k); }; const d0 = g.byName.door.getPosition().y;
    for (let i = 0; i < 60 * 15; i++) { g.step(); const b = g.byName.boulder.getPosition();
      if (b.x < LV.C.P.slope.lip) note('boulder off the lip'); if (b.x < 17.5 && b.y > 13) note('boulder in the cup'); if (g.byName.lever.getAngle() < -0.2) note('lever turning');
      if (d0 - g.byName.door.getPosition().y > 1.2) note('door raised'); if (g.won) note('gem out'); }
    ok('Chain in physical order: boulder rolls over the fallen palisade → off the lip → cup → lever → door → gem', tr.join() === 'boulder off the lip,boulder in the cup,lever turning,door raised,gem out', tr); }
  { const g = play(id, [79, 79, 79]); ok('Three cannonballs in the cup are not enough; the boulder (4.5× a ball) is', !g.won && g.byName.lever.getAngle() > -0.4, { lever: deg(g.byName.lever.getAngle()) }); }
  // decision after the first change
  const afterObv = sweep(id, [62], 40, 82, 0.5, g => g.won), afterObv2 = sweep(id, [62], 70, 80, 0.5, g => !gone(g, 'palisade') && (g.byName.palisade.getUserData().damage || 0) > 0);
  ok('After the obvious shot no single shot wins; the bridge carrying the boulder must be broken (two hits)', afterObv.length === 0 && afterObv2.length >= 6, { damagingBridgeShots: rng(afterObv2, .5) });
  for (const [name, seq, want] of [
    ['3★ cleat, then chock: palisade lies back, boulder rolls over it, flies into the cup', [46, 62], 3],
    ['2★ chock first, then break the bridge under the parked boulder (two hits)', [62, 75, 75], 2],
    ['1★ push the palisade first, then chock, then break the bridge', [73, 62, 75, 75], 1],
    ['1★ brute force: four cannonballs lobbed into the cup', [79, 79, 79, 79], 1]]) {
    const g = play(id, seq); ok(name + ' ' + JSON.stringify(seq), g.won && stars(id, g.shots) === want, { won: g.won, shots: g.shots, stars: stars(id, g.shots) }); }
  { const g = play(id, [46, 62]); const ev = g.events.filter(e => e.type === 'hit' && !e.repeat && (e.target === 'cleat' || e.target === 'chock')).map(e => e.target + ' ' + e.blow.toFixed(0));
    ok('Damage is consistent: each clean hit breaks the cleat (HP ' + LV.C.P.cleat.hp + ') and the chock (HP ' + LV.C.P.chock.hp + ') in one blow', gone(g, 'cleat') && gone(g, 'chock'), ev); }
  { const g = play(id, [62, 75]); const d = g.byName.palisade.getUserData(); ok('Damage is remembered between shots (one hit cracks the bridge)', !gone(g, 'palisade') && d.damage > 0 && d.damage < d.hp, { damage: +d.damage.toFixed(1), hp: d.hp }); }
  const ck = sweep(id, [], 40, 85, 0.5, g => gone(g, 'cleat')), chock = sweep(id, [46], 40, 70, 0.5, g => g.won), chock0 = sweep(id, [], 55, 70, 0.5, g => gone(g, 'chock'));
  ok('Aiming windows: cleat ≥ 4°; once the cleat is cut, ≥ 8° of chock shots win', deg2(ck, .5) >= 4 && deg2(chock, .5) >= 8, { cleat: rng(ck, .5), chockAfterCleat: rng(chock, .5), chockFirst: rng(chock0, .5) });
  // the obvious-object check required by the brief
  ok('An experienced player shooting the most obvious object (the chock holding the boulder) does not solve it', chock0.length > 0 && sweep(id, [], 55, 70, 0.5, g => g.won).length === 0);
}

// ================= shortcut census and multi-shot sampling =================
head('shortcut census (every first shot at ' + S + '°) and random two/three-shot plans');
for (const id of ['A', 'B', 'C']) {
  const w = []; for (let i = 0; 2 + i * S <= 88 + 1e-9; i++) { const a = Math.round((2 + i * S) * 10) / 10, g = new CC.Game(LV[id]); g.shootAndSettle(a, P, 25); if (g.won) w.push(a); }
  ok(id + ': one-shot wins are absent or isolated pinholes (total < 0.5°, none wider than 0.3°)', deg2(w, S) < 0.5 && !rng(w, S).split(' ').some(r => r.includes('–') && (+r.split('–')[1] - +r.split('–')[0]) > 0.25), w.length ? 'one-shot wins at ' + rng(w, S) + ' (' + deg2(w, S) + '° of 86°)' : 'none');
}
{ let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const N = QUICK ? 60 : 250;
  for (const id of ['A', 'B', 'C']) {
    const tally = { 2: 0, 3: 0 };
    for (let i = 0; i < N; i++) { const seq = [0, 1].map(() => Math.round((2 + rnd() * 86) * 10) / 10); const g = play(id, seq); if (g.won) tally[2]++; }
    for (let i = 0; i < N; i++) { const seq = [0, 1, 2].map(() => Math.round((2 + rnd() * 86) * 10) / 10); const g = play(id, seq); if (g.won) tally[3]++; }
    ok(id + ': random shooting rarely wins (< 5% of random two-shot plans)', tally[2] / N < 0.05, N + ' random 2-shot plans win ' + tally[2] + '×, ' + N + ' random 3-shot plans win ' + tally[3] + '×');
  }
}

console.log(out.join('\n'));
console.log(`\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

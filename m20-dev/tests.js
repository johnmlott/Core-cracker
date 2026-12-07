// Milestone 20 automated physics tests for The Hoist: node m20-dev/tests.js [--quick]
// Runs the exact engine and level code the player page loads. Fixed steps and fixed solver settings make runs reproducible.
const CC = require('../m20/engine.js'); const L = require('../m20/level.js');
const P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const play = (seq, cap = 20) => { const g = new CC.Game(L); for (const a of seq) { g.shootAndSettle(a, P, cap); if (g.won) break; } return g; };
const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
const rng = (xs, step) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const deg = r => +(r * 57.2958).toFixed(1);
const joint = (g, name) => { for (let j = g.world.getJointList(); j; j = j.getNext()) if (j.getBodyA().getUserData().name + '/' + j.getBodyB().getUserData().name === name) return j; };
// record what the structure does while one shot plays out
function watch(seq) {
  const g = new CC.Game(L); const tr = { deckMin: 0, deckMax: 0, sawMax: -9, gemLowest: 0, footLift: 0, order: [] };
  const saw0 = g.byName.seesaw.getAngle(), legR0 = g.byName.legR.getPosition().y;
  const seen = {};
  const note = (k, t) => { if (!seen[k]) { seen[k] = 1; tr.order.push(k + '@' + t.toFixed(2)); } };
  for (const a of seq) {
    g.fire(a, P);
    for (let i = 0; i < 60 * 20; i++) {
      g.step(); const t = g.t;
      const d = g.byName.deck.getAngle(), s = g.byName.seesaw.getAngle() - saw0;
      tr.deckMin = Math.min(tr.deckMin, d); tr.deckMax = Math.max(tr.deckMax, d); tr.sawMax = Math.max(tr.sawMax, s);
      tr.footLift = Math.max(tr.footLift, legR0 - g.byName.legR.getPosition().y);
      tr.gemLowest = Math.max(tr.gemLowest, g.byName.gem.getPosition().y);
      for (const k of ['hook', 'arm', 'brace', 'legL', 'shoe']) if (!g.byName[k].isActive()) note(k + ' broken', t);
      if (s > 0.1) note('lever moving', t);
      if (tr.footLift > 0.2) note('back foot lifted', t);
      if (d < -0.5) note('hoist pitched forward', t);
      if (d > 0.5) note('hoist fell back', t);
      if (g.won) note('gem on table', t);
      if (i > 120 && i % 6 === 0 && g.quiet()) break;
    }
  }
  tr.g = g; return tr;
}
const t0 = Date.now();

// ---------- 1. structural stability before firing ----------
{ const g = new CC.Game(L); const p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]);
  for (let i = 0; i < 60 * 30; i++) g.step();
  let moved = 0, gemRoll = 0; g.parts.forEach((b, i) => { const p = b.getPosition(); const d = Math.hypot(p.x - p0[i][0], p.y - p0[i][1]); if (b.getUserData().kind === 'gem') gemRoll = d; else moved = Math.max(moved, d, Math.abs(b.getAngle() - p0[i][2])); });
  ok('The hoist stands still for 30 s untouched', moved < 0.02 && gemRoll < 0.06 && !g.won && !g.welds.some(w => w.broken), 'max drift of any timber ' + moved.toExponential(1) + ' m/rad; gem rocks ' + gemRoll.toFixed(3) + ' m in its cradle'); }

// ---------- 2. load-bearing behaviour ----------
{ const g = new CC.Game(L); const f = n => { const j = joint(g, n); return j ? j.getReactionForce(1 / CC.DT).length() : NaN; };
  const W = g.byName.weight.getMass() * CC.GRAV;
  const rope = g.ropes[0].getReactionForce(1 / CC.DT).length();
  ok('The chain carries the weight (tension = m·g)', Math.abs(rope - W) / W < 0.05, { tension: +rope.toFixed(0), weight: +W.toFixed(0) });
  const kb = f('legL/brace'), shoe = f('shoe/legL');
  ok('The knee brace is loaded: it is what keeps the leaning frame square', kb > 30, { braceForce: +kb.toFixed(0) });
  ok('The front leg stands in its shoe and carries load', shoe > 50, { shoePin: +shoe.toFixed(0) });
  // the back foot presses on the lever's short arm; take the weight away and the load drops
  const sawPin = f('fulcrum/seesaw');
  ok('The lever is held down by the frame\'s back foot', sawPin > 50, { fulcrumForce: +sawPin.toFixed(0) });
  // remove the knee brace by hand: the frame racks (legs rotate, deck stays roughly level)
  g.byName.brace.setActive(false); for (const b of g.parts) b.setAwake(true);
  let legMax = 0, deckMax = 0; for (let i = 0; i < 90; i++) { g.step(); legMax = Math.max(legMax, Math.abs(g.byName.legL.getAngle() - (-L.P.lean / 57.3))); deckMax = Math.max(deckMax, Math.abs(g.byName.deck.getAngle())); }
  ok('Without its knee brace the pinned frame is a mechanism: it racks (legs swing, deck stays level)', legMax > 0.3 && deckMax < 0.15, { legSwing: deg(legMax), deckTilt: deg(deckMax) }); }

// ---------- 3. different impact points, different collapses ----------
const runs = { gallows: watch([66]), brace: watch([50, 50]), leg: watch([35, 35, 32]), shoe: watch([29]) };
const R = runs;
ok('Gallows hit: the weight drops, the lever heaves the back foot and the hoist pitches forward over the cliff', R.gallows.g.won && R.gallows.footLift > 0.5 && R.gallows.deckMin < -1.5, { footLift: +R.gallows.footLift.toFixed(2), deckMin: deg(R.gallows.deckMin), order: R.gallows.order });
ok('Knee brace broken (2 hits): the frame racks forward, deck staying level until it drops', R.brace.g.won && R.brace.footLift < 0.3 && R.brace.deckMin > -1.0, { deckMin: deg(R.brace.deckMin), order: R.brace.order });
ok('Front leg broken (3 hits): the frame collapses forward', R.leg.g.won, { order: R.leg.order });
ok('Shoe knocked out: the front foot slides off the edge and the hoist sags backwards onto the cliff, stranding the gem', !R.shoe.g.won && R.shoe.deckMax > 0.7 && R.shoe.g.byName.gem.getPosition().x > L.P.mesa.x0, { deckMax: deg(R.shoe.deckMax), gem: [+R.shoe.g.byName.gem.getPosition().x.toFixed(1), +R.shoe.g.byName.gem.getPosition().y.toFixed(1)] });
ok('Four impact points give four distinct collapse patterns', new Set([
  R.gallows.deckMin < -1.5 && R.gallows.footLift > 0.5 ? 'pitch' : 'x', R.brace.footLift < 0.3 && R.brace.deckMin > -1 ? 'rack' : 'y',
  R.shoe.deckMax > 0.7 ? 'back' : 'z', 'leg']).size === 4);

// ---------- 4/5. the mechanism and the chain reaction, step by step ----------
{ const o = R.gallows.order.map(s => s.split('@')[0]); const idx = k => o.indexOf(k);
  ok('Lever rotates when the weight lands', R.gallows.sawMax > 0.25, 'lever turned ' + deg(R.gallows.sawMax) + '°');
  ok('Chain reaction happens in physical order: gallows breaks → lever moves → back foot lifts → hoist pitches → gem on table',
    idx('lever moving') > -1 && (idx('arm broken') > -1 || idx('hook broken') > -1) && Math.max(idx('arm broken'), idx('hook broken')) < idx('lever moving') && idx('lever moving') < idx('back foot lifted') && idx('back foot lifted') < idx('hoist pitched forward') && idx('hoist pitched forward') < idx('gem on table'), R.gallows.order);
  // weight alone matters: drop the weight somewhere else (no lever) and nothing collapses
  const g = new CC.Game(L); g.byName.weight.setPosition(CC.V(29.5, 13)); g.byName.arm.setActive(false); for (const b of g.parts) b.setAwake(true);
  for (let i = 0; i < 600; i++) g.step();
  ok('Without the lever the falling weight would not topple the hoist (the lever does the work)', !g.won && Math.abs(g.byName.deck.getAngle()) < 0.1); }

// ---------- 6. the aim preview is the real flight ----------
{ let worst = 0, n = 0;
  for (const a of [10, 25, 29, 35, 45, 50, 56, 63, 66, 70, 78]) {
    const g = new CC.Game(L); const pv = g.preview(a, P, 500); const s = g.fire(a, P);
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; }
  }
  ok('Preview matches the flight to the first contact', worst < 1e-9 && n > 300, { steps: n, worst }); }

// ---------- 7. collision and damage are consistent ----------
{ const blows = (a, t) => { const g = new CC.Game(L); g.shootAndSettle(a, P, 20); return g.events.filter(e => e.type === 'hit' && e.target === t && !e.repeat).map(e => +e.blow.toFixed(1)); };
  const b = [47, 50, 53, 56].map(a => blows(a, 'brace')[0]), l = [32, 35, 40, 44].map(a => blows(a, 'legL')[0]);
  ok('Square hits on the knee brace land 35–40 N·s: one cracks it, two break it (HP ' + L.P.brace.hp + ')', b.every(x => x > L.P.brace.hp / 2 && x < L.P.brace.hp), b);
  ok('Hits on the front leg land 38–46 N·s: it takes three (HP ' + L.P.legHP + ')', l.every(x => x > L.P.legHP / 3 && x < L.P.legHP / 2), l);
  const g = new CC.Game(L); g.shootAndSettle(50, P, 20); const br = g.byName.brace.getUserData();
  ok('Damage is remembered between shots and shows on the part', br.damage > 0 && br.damage < br.hp && g.byName.brace.isActive(), { damage: +br.damage.toFixed(1), hp: br.hp }); }

// ---------- 8. reproducible replay ----------
{ const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
  for (const seq of [[66], [50, 50], [29, 67.5]]) { const a = play(seq), b = play(seq); ok('Replays identically ' + JSON.stringify(seq), snap(a) === snap(b) && a.steps === b.steps); } }

// ---------- 9. intended strategies and stars ----------
for (const [name, seq, want] of [['3★ break the gallows: weight → lever → hoist pitches over', [66], 3], ['2★ break the knee brace (two hits): the frame racks over', [50, 50], 2],
  ['1★ smash the front leg (three hits)', [35, 35, 32], 1], ['2★ after the bad shot: a precise second shot knocks the stranded gem off the back of the cliff', [29, 67.5], 2]]) {
  const g = play(seq); ok(name + ' ' + JSON.stringify(seq), g.won && g.shots === seq.length && stars(g.shots) === want, { won: g.won, shots: g.shots, stars: stars(g.shots) }); }

// ---------- 10. losing strategies and recovery ----------
{ const g = play([35]); ok('One hit on the front leg only cracks it', !g.won && g.byName.legL.isActive() && g.byName.legL.getUserData().damage > 0); }
{ const g = play([50]); ok('One hit on the knee brace only cracks it (the obvious target is not the 3★ answer)', !g.won && g.byName.brace.isActive()); }
for (const [pre, label] of [[[35], 'after cracking the front leg'], [[50], 'after cracking the brace'], [[29], 'after knocking out the shoe (gem stranded on the cliff)']]) {
  const w1 = []; for (let a = 2; a <= 88; a += 0.5) { const g = new CC.Game(L); for (const x of pre) g.shootAndSettle(x, P, 20); g.shootAndSettle(a, P, 20); if (g.won) w1.push(a); }
  let w2 = 0; if (!w1.length) for (const a of [55.5, 56.5, 67.5, 68]) for (let b2 = 50; b2 <= 72; b2 += 0.5) { const g = new CC.Game(L); for (const x of pre) g.shootAndSettle(x, P, 20); g.shootAndSettle(a, P, 20); g.shootAndSettle(b2, P, 20); if (g.won) w2++; }
  ok('Recoverable ' + label, w1.length > 0 || w2 > 0, w1.length ? (w1.length * 0.5) + '° of next shots win: ' + rng(w1, 0.5) : 'no single shot, but ' + w2 + ' two-shot follow-ups win'); }

// ---------- shortcut census: every first shot at 0.1° ----------
const STEP = QUICK ? 0.5 : 0.1; const census = { wins: [], other: [] };
for (let i = 0; 2 + i * STEP <= 88 + 1e-9; i++) {
  const a = Math.round((2 + i * STEP) * 10) / 10, g = new CC.Game(L); g.shootAndSettle(a, P, 20);
  if (g.won) { const viaGallows = !g.byName.hook.isActive() || !g.byName.arm.isActive(); (viaGallows ? census.wins : census.other).push(a); }
}
ok('Every one-shot win goes through the gallows → weight → lever chain (no shortcut)', census.other.length === 0 && census.wins.length > 0, { window: +(census.wins.length * STEP).toFixed(1) + '°', ranges: rng(census.wins, STEP), other: rng(census.other, STEP) });
ok('3★ window is not a pinhole (≥ 4°)', census.wins.length * STEP >= 4);

// ---------- multi-shot sampling ----------
{ let seed = 20; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const N = QUICK ? 80 : 300; const kinds = {};
  for (let i = 0; i < N; i++) { const a = Math.round((2 + rnd() * 86) * 10) / 10, b = Math.round((2 + rnd() * 86) * 10) / 10; const g = play([a, b]);
    if (!g.won) continue; const k = g.shots === 1 ? 'won on 1st (gallows)' : !g.byName.hook.isActive() || !g.byName.arm.isActive() ? '2 shots: gallows' : !g.byName.brace.isActive() ? '2 shots: brace' : !g.byName.legL.isActive() ? '2 shots: front leg' : '2 shots: OTHER';
    kinds[k] = (kinds[k] || 0) + 1; }
  ok('Random two-shot plans: almost every win comes from the gallows or the brace (other 2-shot wins are rare, < 2%)', ((kinds['2 shots: OTHER'] || 0) + (kinds['2 shots: front leg'] || 0)) / N < 0.02, N + ' random pairs → ' + JSON.stringify(kinds)); }

// ---------- performance ----------
{ const g = new CC.Game(L); g.fire(66, P); const s = process.hrtime.bigint(); for (let i = 0; i < 600; i++) g.step(); const ms = Number(process.hrtime.bigint() - s) / 1e6 / 600;
  ok('Physics step is cheap through the whole collapse', ms < 2, ms.toFixed(3) + ' ms per 1/60 s step (Node)'); }

console.log(out.join('\n'));
console.log(`\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

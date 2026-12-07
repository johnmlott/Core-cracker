// Automated physics tests for "The Counterweight Gate" (Milestone 18B). Run: node counterweight-dev/tests.js
const H = require('../counterweight/sim.js');
const P = H.FIXED_POWER;
let pass = 0, fail = 0; const out = [];
function t(name, ok, info = '') { (ok ? pass++ : fail++); out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
const play = seq => { const g = new H.Game(); let k = 0; for (const a of seq) { if (g.won) break; g.shootAndSettle(a, P, 12); k++; } return [g, k]; };
const stars = n => n <= 1 ? 3 : n <= 2 ? 2 : 1;
const angles = step => { const r = []; for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) r.push(Math.round((2 + i * step) * 100) / 100); return r; };

// rest
{ const g = new H.Game(); const s0 = g.snapshot(); for (let i = 0; i < 1800; i++) g.step(); const s1 = g.snapshot();
  const moved = s1.filter((r, i) => Math.hypot(r[1] - s0[i][1], r[2] - s0[i][2]) > 0.01).map(r => r[0]);
  t('rest: 30 s untouched, nothing moves, nothing breaks, no win', !moved.length && !g.won && g.byName.catch.isActive(), 'settled in ' + g.settleSteps + ' steps'); }
// determinism
for (const seq of [[62.5], [79, 79], [34, 34, 34], [57, 50, 79]]) {
  const r = []; for (let i = 0; i < 5; i++) { const [g] = play(seq); r.push(JSON.stringify(g.snapshot()) + g.won + g.steps); }
  t('replay ×5 bit-identical ' + JSON.stringify(seq), r.every(x => x === r[0]));
}
{ const a = new H.Game(); a.shootAndSettle(62.5, P, 12); const b = new H.Game(); for (let i = 0; i < 400; i++) b.step(); b.shootAndSettle(62.5, P, 12);
  t('idle time before a shot does not change the outcome', JSON.stringify(a.snapshot()) === JSON.stringify(b.snapshot())); }
// preview
{ let n = 0, same = 0, near = 0, bad = [], under = 0, worst = 0;
  for (const a of angles(0.5)) {
    const g = new H.Game(); const pv = g.preview(a, P, 500); let first = null, at = null;
    g.world.on('begin-contact', c => { if (first) return; const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody();
      if (A.getUserData().kind === 'shot' || B.getUserData().kind === 'shot') { const s = A.getUserData().kind === 'shot' ? A : B; first = (s === A ? B : A).getUserData().name; at = { x: s.getPosition().x, y: s.getPosition().y }; } });
    g.fire(a, P); for (let i = 0; i < 500 && !first; i++) { g.step(); const q = g.byName.shot1.getPosition(); if (q.x > 0 && q.x < H.W && q.y > H.FLOOR + 0.05) under++; }
    n++; const gap = at && pv.at ? Math.hypot(at.x - pv.at.x, at.y - pv.at.y) : 0;
    if (first === (pv.hit || null)) { same++; worst = Math.max(worst, gap); } else if (gap < 0.35) near++; else bad.push(a + ' ' + pv.hit + '/' + first);
  }
  t('preview names the first thing the shot really touches (' + n + ' angles)', (same + near) / n > 0.99, same + ' same part, ' + near + ' adjacent part at the same spot, ' + bad.length + ' misses ' + bad.slice(0, 3).join(' '));
  t('no tunnelling into the table', under === 0); }
{ let worst = 0; for (const a of [10, 35, 62.5, 79, 86]) { const g = new H.Game(); const pv = g.preview(a, P, 500); g.fire(a, P); const s = g.byName.shot1;
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); } }
  t('preview arc equals the simulated flight before contact', worst < 1e-9, 'max deviation ' + worst + ' m'); }
// mechanism physics
{ const m = n => new H.Game().byName[n].getMass(); const g0 = new H.Game(); const gate = ['gate1', 'gate2', 'gate3', 'shackle'].reduce((s, n) => s + g0.byName[n].getMass(), 0), bucket = g0.byName.bucket.getMass(), ball = 9 * Math.PI * 0.09;
  t('masses: gate side outweighs bucket + 1 cannonball, but not bucket + 2', bucket + ball < gate && bucket + 2 * ball > gate, 'gate ' + gate.toFixed(2) + ' kg, bucket ' + bucket.toFixed(2) + ', ball ' + ball.toFixed(2) + ', iron weight ' + g0.byName.weight.getMass().toFixed(2));
  const rise = (g) => (new H.Game().byName.gate1.getPosition().y) - g.byName.gate1.getPosition().y;
  const one = new H.Game(); one.shootAndSettle(79, P, 12); t('one ball in the bucket is not enough: the gate jolts up, the gem only gets half under it, and the gate settles on top of it', !one.won && one.balls[0].getPosition().y < 10, 'gate left ' + rise(one).toFixed(2) + ' m up, resting on the gem');
  const two = new H.Game(); two.shootAndSettle(79, P, 12); two.shootAndSettle(79, P, 12); t('two balls in the bucket: the gate rises fully and the gem rolls out', two.won, 'rise ' + rise(two).toFixed(2) + ' m');
  const w = new H.Game(); w.shootAndSettle(62.5, P, 12); t('catch hit: trapdoor drops, iron weight falls into the bucket, gate shoots up, gem out', w.won && !w.byName.catch.isActive() && Math.abs(w.byName.weight.getPosition().x - H.BUCKET.x) < 2, 'weight ends at x ' + w.byName.weight.getPosition().x.toFixed(1));
  const hits = []; const b = new H.Game(); for (let i = 0; i < 4 && b.byName.gate3.isActive(); i++) { b.shootAndSettle(34, P, 12); hits.push(Math.round(b.byName.gate3.getUserData().damage || 0)); }
  t('the bottom gate section takes 3 direct hits to splinter', hits.length === 3 && !b.byName.gate3.isActive(), 'damage after each hit ' + hits.join(' → ') + ' (HP ' + H.VAULT.sectionHP + ')'); }
// strategies and stars
for (const [name, seq, want] of [['★★★ knock out the catch', [62.5], 3], ['★★ two balls in the bucket', [79, 79], 2], ['★ smash the bottom of the gate', [34, 34, 34], 1]]) {
  const [g, k] = play(seq); t('strategy ' + name + ' ' + JSON.stringify(seq), g.won && k === seq.length && stars(k) === want, 'won=' + g.won + ' in ' + k + ' → ' + stars(k) + '★'); }
// census of every one-shot win at 0.1°
{ const wins = [], other = []; for (const a of angles(0.1)) { const g = new H.Game(); g.shootAndSettle(a, P, 12); if (g.won) (g.byName.catch.isActive() ? other : wins).push(a); }
  const deg = wins.length * 0.1;
  t('every one-shot win comes from knocking out the catch (861 angles at 0.1°)', other.length === 0, wins.length + ' winning angles, ' + other.length + ' without the catch');
  t('the ★★★ window is not a precision shot (≥ 2° in total)', deg >= 2, deg.toFixed(1) + '° in total: ' + wins[0] + '–' + wins[wins.length - 1] + ' (two bands)'); }
// the obvious shots don't give three stars
{ const cls = {}; for (const a of angles(0.5)) { const g = new H.Game(); const h = g.preview(a, P, 500).hit || 'none'; g.shootAndSettle(a, P, 12); const c = /^gate/.test(h) ? 'gate' : h; cls[c] = cls[c] || [0, 0]; cls[c][0]++; if (g.won) cls[c][1]++; }
  for (const c of ['gate', 'bucket', 'weight', 'plinth', 'table']) t('first shot at the ' + c + ' never wins outright', cls[c] && cls[c][1] === 0, (cls[c] ? cls[c][0] : 0) + ' angles hit it first, ' + (cls[c] ? cls[c][1] : 0) + ' win'); }
// mistakes
for (const m of [[57], [50], [34], [10], [86], [34, 34]]) { const [g] = play(m.concat([62.5])); t('still solvable after ' + JSON.stringify(m) + ': the catch shot still works', g.won); }
{ const [g] = play([42, 42, 42]); const cut = !g.byName.gate1.isActive();
  const [g2] = play([42, 42, 42, 62.5]); const [g3] = play([42, 42, 42, 34, 34, 34]);
  t('unfavourable: smashing the TOP of the gate cuts it from its rope; the weight no longer helps, but brute force still works', cut && !g2.won && g3.won, 'top section gone=' + cut + ', catch afterwards wins=' + g2.won + ', bottom smashed afterwards wins=' + g3.won); }
{ const [g] = play([57]); t('plausible but wrong: hitting the iron weight itself does nothing useful', !g.won && g.byName.catch.isActive() && g.byName.weight.getPosition().y < 6); }
// speed
{ const g = new H.Game(); g.fire(62.5, P); const t0 = process.hrtime.bigint(); for (let i = 0; i < 600; i++) g.step(); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  t('step cost during the chain reaction', ms / 600 < 2, (ms / 600).toFixed(3) + ' ms per step (Node)'); }
console.log(out.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

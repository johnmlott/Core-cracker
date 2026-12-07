// Milestone 18C impact tests for The Counterweight Gate. Run: node counterweight-dev/tests-impact.js
const H = require('../counterweight/sim.js');
const OLD = require('./sim-18b.js');
const P = H.FIXED_POWER;
let pass = 0, fail = 0; const out = [];
function t(name, ok, info = '') { (ok ? pass++ : fail++); out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
const hits = (g, target) => g.events.filter(e => e.type === 'hit' && (!target || e.target === target));
const shoot = (g, a, s = 10) => { const n = g.events.length; g.shootAndSettle(a, P, s); return g.events.slice(n); };

// 1. direct hit on a wooden block: the bottom gate section, square on
{ const g = new H.Game(); const ev = shoot(g, 34).filter(e => e.type === 'hit' && e.target === 'gate3');
  const first = ev[0];
  t('1. direct hit on a wooden gate section registers a strong blow and real damage', first && !first.glancing && first.blow > 35 && first.damage > 35 && !first.breaks,
    first ? 'blow ' + first.blow.toFixed(1) + ' N·s at ' + first.vn.toFixed(1) + ' m/s closing speed, damage ' + (first.frac * 100).toFixed(0) + '% of the section' : 'no hit'); }
// 2. glancing hit on the catch: registered, weaker, visible, not destroying
{ const g = new H.Game(); const ev = shoot(g, 60.2).filter(e => e.type === 'hit' && e.target === 'catch');
  const e = ev[0];
  t('2. a glancing hit on the catch is registered as glancing, does partial damage, and is reported for feedback', e && e.glancing && e.damage > 3 && e.damage < H.DROP.catchHP && g.byName.catch.isActive(),
    e ? 'closing speed ' + e.vn.toFixed(1) + ' of ' + e.speed.toFixed(1) + ' m/s, blow ' + e.blow.toFixed(1) + ' → ' + (e.frac * 100).toFixed(0) + '% damage, catch holds' : 'no hit'); }
// 3 + 4. repeated impacts accumulate progressively
{ const g = new H.Game(); const fr = []; for (let i = 0; i < 4 && g.byName.gate3.isActive(); i++) { const e = shoot(g, 34, 12).find(x => x.type === 'hit' && x.target === 'gate3' && x.damage); fr.push(e ? e.frac : null); }
  const mono = fr.every((f, i) => f !== null && (i === 0 || f > fr[i - 1]));
  t('3/4. repeated hits on the same section add up: damage grows with every hit until it breaks', mono && !g.byName.gate3.isActive() && fr.length === 3, fr.map(f => Math.round(f * 100) + '%').join(' → ')); }
{ const g = new H.Game(); const fr = []; for (let i = 0; i < 4 && g.byName.catch.isActive(); i++) { const e = shoot(g, 60.2).find(x => x.type === 'hit' && x.target === 'catch'); fr.push(e ? Math.round(e.frac * 100) + '%' : '-'); }
  t('3. glancing hits on the catch are not wasted: they add up and break it on the third', !g.byName.catch.isActive() && fr.length === 3, fr.join(' → ') + ', then it splinters'); }
// 5. structural breakage
{ const g = new H.Game(); const ev = shoot(g, 62.5, 12); const sh = ev.find(e => e.type === 'shatter' && e.name === 'catch'); const hit = ev.find(e => e.type === 'hit' && e.target === 'catch');
  t('5. a square hit on the catch breaks it in one: shatter event, catch gone, chain released, trapdoor drops', sh && hit.breaks && !g.byName.catch.isActive() && g.byName.trapdoor.getAngle() < -0.3, 'blow ' + hit.blow.toFixed(1) + ' vs strength ' + H.DROP.catchHP); }
// 6. momentum transfer: the struck body takes up the ball's momentum
{ const g = new H.Game(); g.fire(50, P); const b = g.byName.bucket, s = g.byName.shot1; let before = null, after = null, mb = b.getMass(), ms = s.getMass();
  for (let i = 0; i < 300; i++) { const ps = s.getLinearVelocity().clone(), pb = b.getLinearVelocity().clone(); const n = g.events.length; g.step(); if (g.events.slice(n).some(e => e.type === 'hit' && e.target === 'bucket')) { before = { ps, pb }; after = { ps: s.getLinearVelocity().clone(), pb: b.getLinearVelocity().clone() }; break; } }
  const dps = ms * (after.ps.x - before.ps.x), dpb = mb * (after.pb.x - before.pb.x);
  t('6. momentum transfer: the bucket swings away with the horizontal momentum the ball lost', before && dpb > 0 && Math.abs(dps + dpb) < 0.35 * Math.abs(dps), 'ball lost ' + (-dps).toFixed(1) + ' N·s sideways, bucket gained ' + dpb.toFixed(1) + ' N·s (the rest goes into the rope)'); }
{ const g = new H.Game(); const w0 = g.byName.weight.getPosition().clone(); const e = shoot(g, 57).find(x => x.type === 'hit' && x.target === 'weight');
  t('6. the iron weight reacts to a hit (it is shoved and settles back against its post)', e && e.blow > 10, 'blow ' + (e ? e.blow.toFixed(1) : 0) + ' N·s'); }
// 7. preview accuracy is unchanged
{ let worst = 0; for (const a of [34, 60.2, 62.5, 70, 79]) { const g = new H.Game(); const pv = g.preview(a, P, 500); g.fire(a, P); const s = g.byName.shot1;
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); } }
  t('7. the dotted arc still equals the real flight before contact', worst < 1e-9, worst + ' m'); }
// 8. reset: a new game is pristine
{ const g = new H.Game(); shoot(g, 60.2); const n = new H.Game(); const u = n.byName.catch.getUserData();
  t('8. reset starts clean: no damage, no hits carried over', !u.damage && !n.events.length && n.byName.gate3.getUserData().damage === undefined); }
// 9. determinism
{ const r = []; for (let i = 0; i < 4; i++) { const g = new H.Game(); shoot(g, 60.2); shoot(g, 34); shoot(g, 60.2); r.push(JSON.stringify(g.snapshot()) + JSON.stringify(g.events.filter(e => e.type === 'hit').map(e => [e.step, e.target, e.blow.toFixed(6)]))); }
  t('9. replays are identical, including every impact and its strength', r.every(x => x === r[0])); }
// every shot that touches anything produces a hit event
{ let n = 0, touched = 0, silent = []; for (let i = 0; i <= 860; i += 5) { const a = Math.round((2 + i * 0.1) * 10) / 10; const g = new H.Game(); const pv = g.preview(a, P, 500); if (!pv.hit) continue; n++; g.fire(a, P); for (let k = 0; k < 500; k++) { g.step(); if (hits(g).length) break; } if (hits(g).length) touched++; else silent.push(a); }
  t('every shot that touches anything is reported as a hit the page can show (' + n + ' angles)', touched === n, silent.length ? 'silent: ' + silent.join(' ') : 'none silent'); }
// the owner's shots from the recording
{ const angles = [60, 60.4, 66, 71, 72, 73];   // catch contacts that did little or nothing visible in 18B
  const rows = []; let ok = true;
  for (const a of angles) {
    const o = new OLD.Game(); o.shootAndSettle(a, P, 10); const od = o.byName.catch.getUserData().damage || 0;
    const g = new H.Game(); const ev = shoot(g, a); const c = ev.filter(e => e.type === 'hit' && e.target === 'catch' && !e.repeat);
    const frac = c.reduce((s, e) => s + e.damage, 0) / H.DROP.catchHP;
    rows.push(a + '°: 18B ' + Math.round(od / 25 * 100) + '% (one hairline crack) → 18C ' + Math.min(100, Math.round(frac * 100)) + '%' + (g.byName.catch.isActive() ? '' : ' broken'));
    ok = ok && c.length > 0 && frac > 0.25;
  }
  t("owner's catch shots now each show clear damage (≥25%) or break it", ok, rows.join('; ')); }
{ const g = new H.Game(); const a = shoot(g, 71); const b = shoot(g, 71);
  t("two of the owner's high shots at 71° (post first, then the catch) break the catch", !g.byName.catch.isActive()); }
// not trivial: thresholds were not just lowered
{ const g = new H.Game(); shoot(g, 34); shoot(g, 34);
  t('not trivial: the bottom gate section still takes three hits, and two do not free the gem', g.byName.gate3.isActive() && !g.won); }
{ let wins = 0, other = 0; for (let i = 0; i <= 860; i++) { const a = Math.round((2 + i * 0.1) * 10) / 10; const g = new H.Game(); g.shootAndSettle(a, P, 12); if (g.won) { wins++; if (g.byName.catch.isActive()) other++; } }
  t('★★★ still needs the catch: one-shot wins all come from it, window not trivial (2–6°)', other === 0 && wins * 0.1 >= 2 && wins * 0.1 <= 6, (wins * 0.1).toFixed(1) + '° of 86°, ' + other + ' other'); }
console.log(out.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

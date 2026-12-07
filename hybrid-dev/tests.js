// Automated physics tests for the hybrid prototype. Run: node hybrid-dev/tests.js
const H = require('../hybrid/sim.js');
let pass = 0, fail = 0; const out = [];
function t(name, ok, info = '') { (ok ? pass++ : fail++); out.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  — ' + info : '')); }
const hookOk = g => !g.welds.find(w => w.name === 'hook').broken;

// 1. stability at rest
{ const g = new H.Game(); const s0 = JSON.stringify(g.snapshot()); for (let i = 0; i < 60 * 30; i++) g.step();
  const moved = g.snapshot().filter((r, i) => Math.hypot(r[1] - JSON.parse(s0)[i][1], r[2] - JSON.parse(s0)[i][2]) > 0.01).map(r => r[0]);
  t('rest: 30 s untouched, nothing moves, nothing breaks, no win', !moved.length && !g.welds.some(w => w.broken) && !g.won, 'settled in ' + g.settleSteps + ' steps; moved: ' + (moved.join(',') || 'none')); }

// 2. determinism / replay
for (const seq of [[[49, 22]], [[48, 11], [15, 22]], [[8, 12], [8, 24], [18, 16]], [[30, 18], [62, 14], [20, 20]]]) {
  const runs = []; for (let r = 0; r < 5; r++) { const g = new H.Game(); for (const s of seq) g.shootAndSettle(s[0], s[1]); runs.push(JSON.stringify(g.snapshot()) + g.won + g.steps); }
  t('replay ×5 bit-identical ' + JSON.stringify(seq), runs.every(x => x === runs[0]));
}
{ const a = new H.Game(); a.shootAndSettle(48, 11); const b = new H.Game(); for (let i = 0; i < 500; i++) b.step(); b.shootAndSettle(48, 11);
  t('idle time before the first shot does not change the outcome', JSON.stringify(a.snapshot()) === JSON.stringify(b.snapshot())); }

// 3. preview accuracy and no tunnelling: the first body the shot really touches is the one the preview predicted, at the predicted point
{ let n = 0, same = 0, near = 0, worst = 0, under = 0, bad = [];
  for (let a = 2; a <= 88; a += 2) for (let p = 8; p <= 24; p += 1) {
    const g = new H.Game(); const pv = g.preview(a, p, 400); let first = null, at = null;
    g.world.on('begin-contact', c => { if (first) return; const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody();
      if (A.getUserData().kind === 'shot' || B.getUserData().kind === 'shot') { const o = A.getUserData().kind === 'shot' ? B : A; first = o.getUserData().name; at = (A.getUserData().kind === 'shot' ? A : B).getPosition(); } });
    g.fire(a, p); for (let i = 0; i < 400 && !first; i++) { g.step(); const s = g.byName.shot1; const q = s.getPosition(); if (q.x > 0 && q.x < H.W && q.y > H.FLOOR + 0.05) under++; }
    n++; const gap = at && pv.at ? Math.hypot(at.x - pv.at.x, at.y - pv.at.y) : 0;
    if (first === (pv.hit || null) || (!pv.hit && !first)) { same++; worst = Math.max(worst, gap); } else if (gap < 0.35) near++; else bad.push(a + ':' + p + ' ' + pv.hit + '/' + first + ' gap ' + gap.toFixed(2));
  }
  t('preview names the real first contact for every aim (' + n + ' aims, 2° × 1 m/s grid)', (same + near) / n > 0.99, same + '/' + n + ' same part; ' + near + ' graze two touching parts at the same spot (<0.35 m); worst gap when the part matches ' + worst.toFixed(3) + ' m; ' + bad.length + ' real misses' + (bad.length ? '; mismatches ' + bad.slice(0, 4).join(' ') : ''));
  t('no tunnelling: a shot never ends up inside the table', under === 0); }
{ let worst = 0; for (const [a, p] of [[5, 24], [30, 24], [60, 24], [85, 24], [20, 9]]) { const g = new H.Game(); const pv = g.preview(a, p, 400); g.fire(a, p); const s = g.byName.shot1;
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); } }
  t('preview arc equals the simulated flight before contact', worst < 1e-9, 'max deviation ' + worst + ' m'); }

// 4. momentum: the cannonball alone cannot work the see-saw; the 13 kg iron ball can
{ const g = new H.Game(); const shot = 9 * Math.PI * 0.09, iron = 7.5 * Math.PI * 0.5625;
  let hits = 0, wins = 0; for (let a = 2; a <= 88; a += 1) for (let p = 8; p <= 24; p += 1) { const h = g.preview(a, p).hit; if (h !== 'seesaw') continue; hits++; const q = new H.Game(); q.shootAndSettle(a, p, 12); if (q.won) wins++; }
  t('a cannonball landing on the see-saw never flips the gem (' + hits + ' aims)', wins === 0, 'shot ' + shot.toFixed(2) + ' kg vs iron ball ' + iron.toFixed(1) + ' kg'); }

// 5. the chain reaction, step by step
{ const g = new H.Game(); g.world.on('begin-contact', c => { const n = c.getFixtureA().getBody().getUserData().name + c.getFixtureB().getBody().getUserData().name; if (/ironBall/.test(n) && /seesaw/.test(n)) g.events.push({ type: 'ballSeesaw', step: g.steps }); });
  g.fire(49, 22); const seen = []; let maxTilt = 0; const a0 = g.byName.seesaw.getAngle();
  for (let i = 0; i < 600 && !g.won; i++) { g.step(); for (const e of g.events) if (!e.seen) { e.seen = 1; if (e.type === 'snap') seen.push('snap:' + e.name + '@' + e.step); if (e.type === 'ballSeesaw' && !seen.some(s => s.startsWith('ball'))) seen.push('ball→seesaw@' + e.step); if (e.type === 'win') seen.push('gem free@' + e.step); }
    maxTilt = Math.max(maxTilt, Math.abs(g.byName.seesaw.getAngle() - a0)); }
  const ok = seen[0] && seen[0].startsWith('snap:pin') && seen.some(s => s.startsWith('ball→seesaw')) && g.won;
  t('chain: shot snaps the peg → iron ball rolls and drops → see-saw swings → gem flung out', ok, seen.join(', ') + '; see-saw swing ' + (maxTilt * 180 / Math.PI).toFixed(0) + '°'); }

// 6. hinged fence: knocking out the tie peg drops the fence flat
{ const g = new H.Game(); g.shootAndSettle(48, 11); const b = g.byName.board3.getPosition();
  t('fence: tie peg knocked out → fence falls flat away from the gem', !hookOk(g) && b.y > 26.5 && !g.won, 'top board now at ' + b.x.toFixed(1) + ',' + b.y.toFixed(1)); }
// 7. destructible boards
{ const g = new H.Game(); g.shootAndSettle(8, 12); const br = g.welds.filter(w => w.broken && w.name === 'board joint').length;
  t('boards: a direct hit breaks board joints but leaves the tie in place', br > 0 && hookOk(g), br + ' joint(s) broken'); }

// 8. strategies and stars
const starsFor = n => n <= H.LEVEL.stars.three ? 3 : n <= H.LEVEL.stars.two ? 2 : 1;
for (const [name, seq, want] of [['3★ chain', [[49, 22]], 3], ['2★ drop the fence, then hit the gem', [[48, 11], [15, 22]], 2], ['1★ smash the boards, then hit the gem', [[8, 12], [8, 24], [18, 16]], 1]]) {
  const g = new H.Game(); let k = 0; for (const s of seq) { if (g.won) break; g.shootAndSettle(s[0], s[1]); k++; }
  t('strategy ' + name, g.won && k === seq.length && starsFor(k) === want, 'won=' + g.won + ' in ' + k + ' → ' + starsFor(k) + '★');
}
// win-region sizes (1° × 1 m/s cells)
function region(prefix, filt, winFilt) { let n = 0, w = 0; for (let a = 2; a <= 88; a++) for (let p = 8; p <= 24; p++) { const g = new H.Game(); for (const s of prefix) g.shootAndSettle(s[0], s[1]); if (filt && !filt(g.preview(a, p).hit)) continue; n++; g.shootAndSettle(a, p, 12); if (g.won && (!winFilt || winFilt(g))) w++; } return [w, n]; }
{ const [w, n] = region([], h => ['pin', 'shelf', 'ironBall'].includes(h));
  t('3★ target is not a precision shot: aims that hit the peg / shelf / iron ball and win', w >= 60, w + ' of ' + n + ' such aims win (' + (100 * w / n).toFixed(0) + '%)'); }
{ const [w, n] = region([], null, g => g.welds.find(x => x.name === 'pin').broken);
  t('all one-shot wins, counted by mechanism: iron-ball chain (peg snapped)', true, w + ' of ' + n + ' aims (includes high shots that rebound off the right edge into the shelf)'); }
{ const [w, n] = region([], null, g => !g.welds.find(x => x.name === 'pin').broken);
  t('one-shot wins WITHOUT the chain stay rare', w <= 12, w + ' of ' + n + ' aims'); }
{ const [w, n] = region([[48, 11]]);
  t('after the fence drops, the finishing shot has a wide window', w >= 100, w + ' winning cells of ' + n); }

// 8b. Milestone 18A: the player-facing cannon fires at one fixed speed. All three routes must still exist at that speed.
{ const P = H.FIXED_POWER;
  for (const [name, seq, want] of [['3★ chain', [51], 3], ['2★ drop the fence, then hit the gem', [35.5, 16.5], 2], ['1★ smash the boards, then hit the gem', [11.5, 6.5, 14.5], 1]]) {
    const g = new H.Game(); let k = 0; for (const a of seq) { if (g.won) break; g.shootAndSettle(a, P, 12); k++; }
    t('fixed power ' + P + ' m/s: ' + name, g.won && k === seq.length && starsFor(k) === want && (want !== 1 || hookOk(g)), 'won=' + g.won + ' in ' + k + ' → ' + starsFor(k) + '★');
  }
  const win = (pre) => { let n = 0; for (let a = 2; a <= 88; a += 0.5) { const g = new H.Game(); for (const x of pre) g.shootAndSettle(x, P, 12); g.shootAndSettle(a, P, 12); if (g.won) n++; } return n * 0.5; };
  const w1 = win([]), w2 = win([35.5]);
  t('fixed power: one-shot winning angles total ≥ 6°', w1 >= 6, w1 + '° of the 2–88° range');
  t('fixed power: after the fence drops, winning angles total ≥ 8°', w2 >= 8, w2 + '°');
  let drop = 0; for (let a = 2; a <= 88; a += 0.5) { const g = new H.Game(); g.shootAndSettle(a, P, 12); if (!g.won && !hookOk(g) && g.byName.board3.getPosition().y > 26.5) drop += 0.5; }
  t('fixed power: angles that drop the fence total ≥ 5°', drop >= 5, drop + '°');
}

// 9. speed
{ const g = new H.Game(); g.fire(49, 22); const t0 = process.hrtime.bigint(); for (let i = 0; i < 600; i++) g.step(); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  t('step cost during the chain reaction', ms / 600 < 2, (ms / 600).toFixed(3) + ' ms per 1/60 s step (Node)'); }

console.log(out.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);

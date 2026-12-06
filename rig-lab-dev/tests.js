/* Rig Lab automated validation. SPOILERS: contains the solutions.
   Run from the repository root:  node rig-lab-dev/tests.js            */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../rig-lab/rig.js');
const S = require('./solver.js');
const LV = id => JSON.parse(fs.readFileSync(path.join(__dirname, '../rig-lab/levels', id + '.json'), 'utf8'));

let passed = 0, failed = 0;
const fails = [];
function check(ok, msg) { if (ok) passed++; else { failed++; fails.push(msg); } }

// Expected design properties of each puzzle. Plans are written as first-contact target ids.
const EXPECT = require('./expectations.js');

function play(lv, seq) {
  let s = R.init(lv), frames = [], log = [];
  for (const target of seq) {
    const w = R.windows(s, lv).filter(x => x.hit === target);
    if (!w.length) return { s, error: 'target ' + target + ' not reachable', frames, log };
    const widest = w.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
    const r = R.shoot(s, lv, (widest.from + widest.to) / 2);
    frames.push(...r.frames); log.push(...r.log); s = r.state;
  }
  return { s, frames, log };
}

// Independent first-contact check: sample the flight finely and confirm nothing solid is touched before the reported contact.
function inside(pt, sh, pad) {
  const c = Math.cos(sh.a), sn = Math.sin(sh.a), x = pt.x - sh.cx, y = pt.y - sh.cy;
  const u = x * c + y * sn, v = -x * sn + y * c;
  return Math.abs(u) <= sh.hw + pad && Math.abs(v) <= sh.hh + pad;
}
function firstContactOK(s, lv, angle) {
  const t = R.trace(s, lv, angle);
  const shapes = R.shapes(s);
  const pts = t.points;
  // every sampled point strictly before the contact point must be clear of all shapes (with a small tolerance)
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    for (let k = 0; k < 4; k++) {
      const p = { x: a.x + (b.x - a.x) * k / 4, y: a.y + (b.y - a.y) * k / 4 };
      if (Math.hypot(p.x - t.at.x, p.y - t.at.y) < 1.5) continue;
      for (const sh of shapes) if (inside(p, sh, R.BALL_R - 0.6)) return 'touched ' + sh.id + ' before ' + t.hit + ' at ' + angle;
    }
  }
  if (t.hit) { const sh = shapes.find(x => x.id === t.hit); if (!inside(t.at, sh, R.BALL_R + 0.6)) return 'contact point not on ' + t.hit; }
  return null;
}

const report = [];
for (const id of Object.keys(EXPECT)) {
  const lv = LV(id), ex = EXPECT[id];
  const tag = id + ' ';
  // 1. level integrity
  const s0 = R.init(lv);
  check(R.unsettled(s0) === 0, tag + 'initial rig is at rest');
  check(R.invariants(s0).length === 0, tag + 'initial invariants ' + R.invariants(s0));
  const ids = lv.parts.map(p => p.id);
  check(new Set(ids).size === ids.length, tag + 'unique part ids');
  check(lv.ammo === ex.ammo, tag + 'ammo');

  // 2. exhaustive solve (also asserts every angle inside a window gives the identical outcome)
  let r;
  try { r = S.solve(lv); } catch (e) { check(false, tag + 'solver: ' + e.message); continue; }
  report.push(S.summary(r));
  check(r.minShots === ex.minShots, tag + 'minimum shots ' + r.minShots + ' expected ' + ex.minShots + ' (no shortcut)');
  const causes = new Set(r.strategies.map(st => st.why));
  check(r.strategies.length >= ex.strategies, tag + 'distinct strategies ' + r.strategies.length + ' >= ' + ex.strategies);
  if (ex.causes) check(causes.size >= ex.causes, tag + 'distinct win causes ' + causes.size + ' >= ' + ex.causes);
  const firstTraps = r.firstMoves.filter(m => m.effect && !m.winnable).map(m => m.hit);
  for (const t of ex.trapsFirst || []) check(firstTraps.includes(t), tag + 'first-move trap present: ' + t);
  // every winning strategy only uses comfortable aim windows
  for (const st of r.strategies) check(st.minWindow >= ex.minWindow, tag + 'aim window ' + st.minWindow + '° in [' + st.targets + '] >= ' + ex.minWindow + '°');

  // 3. scripted wins, losses, alternate orders
  for (const plan of ex.wins) {
    const g = play(lv, plan);
    check(!g.error && g.s.won, tag + 'win ' + plan.join('>') + (g.error ? ' (' + g.error + ')' : ''));
  }
  for (const plan of ex.losses) {
    const g = play(lv, plan);
    check(!g.s.won, tag + 'loss ' + plan.join('>') + ' should not win');
  }
  // 4. intended reasoning is necessary: every winning plan uses the required targets
  for (const p of r.plans) {
    const used = p.seq.map(e => e.hit);
    for (const need of ex.requiredAny || []) check(need.some(n => used.includes(n)), tag + 'plan ' + used.join('>') + ' uses one of ' + need.join('/'));
  }
  // 5. deterministic replay: identical state, log and every animation frame, 20 times
  const ref = play(lv, ex.wins[0]);
  const refJ = JSON.stringify([R.key(ref.s), ref.log, ref.frames]);
  let same = true; for (let i = 0; i < 20; i++) { const g = play(lv, ex.wins[0]); if (JSON.stringify([R.key(g.s), g.log, g.frames]) !== refJ) same = false; }
  check(same, tag + 'deterministic replay x20');
  // 6. mechanism consistency in every reachable state + first contact for every target in every state
  let invOK = true, fcOK = null, fcCount = 0;
  for (const [, n] of r.nodes) {
    if (R.invariants(n.s).length || R.unsettled(n.s)) invOK = false;
    if (n.s.won || n.s.shots >= n.s.ammo) continue;
    for (const e of n.edges) { const bad = firstContactOK(n.s, lv, e.angle); fcCount++; if (bad && !fcOK) fcOK = bad; }
  }
  check(invOK, tag + 'every reachable state is settled and self-consistent');
  // 6b. nothing falls through another object (falls are resolved against surfaces, so check bodies separately)
  let ghost = null;
  for (const [, n] of r.nodes) {
    if (n.s.won || n.s.shots >= n.s.ammo) continue;
    for (const e of n.edges) {
      const res = R.shoot(n.s, lv, e.angle);
      let base = n.s;
      for (const f of res.frames) {
        const a = f.anim;
        if (a.t === 'fall' && !a.lost) {
          const o = f.state.parts[a.id], h = R.objH(o);
          for (const q of R.parts(base)) {
            if (q.id === a.id || (q.type !== 'weight' && q.type !== 'ball')) continue;
            const c = R.posOf(base, q); if (!c) continue;
            const qh = R.objH(q) / 2;
            const overlapX = Math.abs(c.x - a.from.x) < qh + h / 2 - 2;
            const overlapY = c.y + qh > Math.min(a.from.y, a.to.y) - h / 2 + 2 && c.y - qh < Math.max(a.from.y, a.to.y) + h / 2 - 2;
            if (overlapX && overlapY && !ghost) ghost = a.id + ' falls through ' + q.id + ' after ' + e.hit;
          }
        }
        base = f.state;
      }
    }
  }
  check(!ghost, tag + 'no object falls through another object ' + (ghost || ''));
  check(!fcOK, tag + 'first-contact independently verified on ' + fcCount + ' shots ' + (fcOK || ''));
  // 7. preview == fired shot path
  const t = R.trace(s0, lv, 33.25), sh = R.shoot(s0, lv, 33.25);
  check(JSON.stringify(t.points) === JSON.stringify(sh.frames[0].anim.path), tag + 'aim preview equals the fired path');
  // 8. a shot is consumed and nothing else changes when the cannonball hits steel or flies clear
  for (const m of r.firstMoves.filter(m => !m.effect)) check(m.log.join(' ').includes('Nothing moved'), tag + 'no-effect hit is reported plainly: ' + m.hit);
}

fs.writeFileSync(path.join(__dirname, 'solver-report.txt'), report.join('\n\n') + '\n');
console.log(report.join('\n\n'));
console.log('\n' + (failed ? 'FAILED ' + failed + ':\n  ' + fails.join('\n  ') : 'ALL PASSED') + '  (' + passed + ' checks passed)');
process.exit(failed ? 1 : 0);

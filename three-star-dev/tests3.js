/* Three-Star Challenge validation. SPOILERS. Run from the repository root: node three-star-dev/tests3.js */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../three-star/rig.js');
const { analyze, report } = require('./solver3.js');
const Reach = require('../three-star/reach.js');
const EX = require('./expect3.js');
let passed = 0; const fails = [];
const check = (ok, msg) => { if (ok) passed++; else fails.push(msg); };
const LV = id => JSON.parse(fs.readFileSync(path.join(__dirname, '../three-star/levels', id + '.json'), 'utf8'));
const starsFor = (lv, n) => n <= lv.stars.three ? 3 : n <= lv.stars.two ? 2 : 1;   // same rule as play.js

function play(lv, seq, record) {
  let s = R.init(lv), frames = [], log = [];
  for (const t of seq) {
    const w = R.windows(s, lv).filter(x => x.hit === t);
    if (!w.length) return { s, error: t + ' not reachable', frames, log };
    const b = w.reduce((a, c) => (c.to - c.from > a.to - a.from ? c : a));
    const r = R.shoot(s, lv, (b.from + b.to) / 2, record); s = r.state; frames.push(...r.frames); log.push(...r.log);
    if (s.won) break;
  }
  return { s, frames, log };
}
function inside(pt, sh, pad) { const c = Math.cos(sh.a), sn = Math.sin(sh.a), x = pt.x - sh.cx, y = pt.y - sh.cy; return Math.abs(x * c + y * sn) <= sh.hw + pad && Math.abs(-x * sn + y * c) <= sh.hh + pad; }
function firstContactOK(s, lv, a) {
  const t = R.trace(s, lv, a), shapes = R.shapes(s);
  for (let i = 0; i < t.points.length - 1; i++) for (let k = 0; k < 4; k++) {
    const p = { x: t.points[i].x + (t.points[i + 1].x - t.points[i].x) * k / 4, y: t.points[i].y + (t.points[i + 1].y - t.points[i].y) * k / 4 };
    if (Math.hypot(p.x - t.at.x, p.y - t.at.y) < 1.5) continue;
    for (const sh of shapes) if (inside(p, sh, R.BALL_R - 0.6)) return 'touched ' + sh.id + ' before ' + t.hit;
  }
  return null;
}
const out = [];
for (const [id, ex] of Object.entries(EX)) {
  const lv = LV(id), tag = id + ' ';
  const s0 = R.init(lv);
  check(R.unsettled(s0) === 0 && !R.invariants(s0).length, tag + 'initial rig at rest and consistent');
  check(lv.ammo >= 50, tag + 'no practical shot limit (ammo ' + lv.ammo + ')');
  check(JSON.stringify(lv.stars) === JSON.stringify(ex.stars), tag + 'star thresholds');
  const r = analyze(lv);
  out.push(report(r));
  // tiers
  check(r.minShots === ex.minShots, tag + 'verified minimum shots ' + r.minShots);
  check(r.minShots <= lv.stars.three, tag + 'three stars achievable');
  for (const t of ['three', 'two', 'one']) check(r.tiers[t].length === ex.tiersExpected[t], tag + t + '-star strategies: ' + r.tiers[t].length + ' (expected ' + ex.tiersExpected[t] + ')');
  // no shortcut: every winning plan shorter than or equal to the 3-star threshold is an intended 3-star plan
  const intended3 = new Set(ex.three.map(p => p.slice().sort().join('+')));
  for (const p of r.minimalPlans.filter(p => p.length <= lv.stars.three)) check(intended3.has(p.slice().sort().join('+')), tag + 'no unintended 3-star shortcut: ' + p.join('>'));
  const intended2 = new Set(ex.two.map(p => p.slice().sort().join('+')));
  for (const p of r.minimalPlans.filter(p => p.length > lv.stars.three && p.length <= lv.stars.two)) check(intended2.has(p.slice().sort().join('+')), tag + 'no unintended 2-star shortcut: ' + p.join('>'));
  // the tiers are different approaches: no lower-tier strategy contains a higher-tier strategy's targets
  for (const lo of [...r.tiers.two, ...r.tiers.one]) for (const hi of r.tiers.three) check(!hi.targets.every(t => lo.targets.includes(t)), tag + 'tier strategies are not supersets: [' + lo.targets + '] vs [' + hi.targets + ']');
  // padding: every counted strategy is minimal (no subset of its shots wins), repeated toggles excluded
  for (const p of r.minimalPlans) { check(r.minimal(p), tag + 'minimal ' + p.join('>')); check(new Set(p).size === p.length, tag + 'no repeated target in ' + p.join('>')); }
  // scripted plans and star awards
  for (const [t, n] of [['three', 3], ['two', 2], ['one', 1]]) for (const plan of ex[t]) {
    const g = play(lv, plan);
    check(!g.error && g.s.won, tag + t + '-star plan wins: ' + plan.join('>') + (g.error ? ' (' + g.error + ')' : ''));
    check(g.s.won && starsFor(lv, g.s.shots) === n, tag + plan.join('>') + ' earns ' + n + '★ (' + g.s.shots + ' shots)');
    check(r.minimal(plan), tag + plan.join('>') + ' is not padded');
  }
  for (const plan of ex.losses) check(!play(lv, plan).s.won, tag + 'plausible non-winning sequence does not win: ' + plan.join('>'));
  for (const plan of ex.jams) { const g = play(lv, plan); check(Reach.shotsToWin(lv, g.s, 8) === Infinity, tag + 'jam detected after ' + plan.join('>')); }
  // jam detector never cries wolf: every reachable configuration it calls jammed really cannot win
  let falseJam = 0, missedJam = 0;
  for (const [k, n] of r.graph.nodes) { const d = r.dist(k), j = Reach.shotsToWin(lv, n.s, 8); if (j === Infinity && d < Infinity) falseJam++; if (j < Infinity && d === Infinity) missedJam++; }
  check(falseJam === 0, tag + 'jam detector never reports a solvable rig as jammed (' + falseJam + ')');
  check(missedJam === 0, tag + 'jam detector finds every jammed rig (' + missedJam + ')');
  // determinism x20 on the 3-star plan with all animation frames
  const ref = JSON.stringify((g => [R.key(g.s), g.log, g.frames])(play(lv, ex.three[0], true)));
  let same = true; for (let i = 0; i < 20; i++) if (JSON.stringify((g => [R.key(g.s), g.log, g.frames])(play(lv, ex.three[0], true))) !== ref) same = false;
  check(same, tag + 'deterministic replay x20');
  // consistency and first contact over every reachable configuration
  let inv = true, fc = null, n = 0;
  for (const [, node] of r.graph.nodes) {
    if (node.won) continue; // a won rig stops settling the moment the vault cracks
    if (R.invariants(node.s).length || R.unsettled(node.s)) inv = false;
    for (const e of node.edges) { n++; const bad = firstContactOK(node.s, lv, e.angle); if (bad && !fc) fc = bad; }
  }
  check(inv, tag + 'every reachable configuration settled and consistent');
  check(!fc, tag + 'first contact verified on ' + n + ' shots ' + (fc || ''));
  // every angle in a first-contact window gives the identical outcome
  let incons = null;
  for (const [, node] of r.graph.nodes) {
    if (node.won) continue;
    for (const w of R.windows(node.s, lv)) for (const a of [w.from, w.to]) {
      const e = node.edges.find(x => x.hit === w.hit);
      const k = Reach.Graph.prototype.node.call(r.graph, R.shoot(node.s, lv, a, false).state).key;
      if (k !== e.to && !incons) incons = w.hit + ' at ' + a;
    }
  }
  check(!incons, tag + 'outcome identical across each aim window ' + (incons || ''));
}
fs.writeFileSync(path.join(__dirname, 'solver-report-3star.txt'), out.join('\n\n') + '\n');
console.log(out.join('\n\n'));
console.log('\n' + (fails.length ? 'FAILED ' + fails.length + ':\n  ' + fails.join('\n  ') : 'ALL PASSED') + '  (' + passed + ' checks passed)');
process.exit(fails.length ? 1 : 0);

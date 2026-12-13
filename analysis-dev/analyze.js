// Turns a profile (analysis-dev/out/*.json) into the strategic metrics used in the report (developer only).
//   node analysis-dev/analyze.js out/m24-d4.json [threeStarShots]
// Metrics are about TARGETS and PLANS, never angle counts:
//  - target menu: distinct hittable targets per state
//  - families: win classes by mechanisms used, with the fewest shots each needs
//  - decision points: states on a ★★★ line where at least two good targets lead to DIFFERENT sets of still-reachable
//    families (the choice commits you to a plan), as opposed to equivalent orders
//  - action outcomes (each distinct target once per state): progress / detour (+k shots) / dead (no win within the
//    horizon) / lost (the level reports the gem lost) / no effect
'use strict';
const fs = require('fs');
const file = process.argv[2], J = JSON.parse(fs.readFileSync(file)), D = J.depth;
const N = new Map(J.nodes.map(n => [n.sig, n]));
const tot = n => n.rem === null ? Infinity : n.depth + n.rem;
const root = J.nodes.find(n => n.depth === 0), par = root.rem;
const B3 = +(process.argv[3] || par + 1);
const out = { level: J.level + (J.variant ? ' / ' + J.variant : ''), horizon: D, sims: J.sims, states: J.nodes.length, par, threeStar: B3 };

// winning sequences (what naive metrics count) vs families
const wins = J.nodes.filter(n => n.won);
// a shot that pushes the gem itself is a mechanism too (it never shows in the final structure)
for (const n of wins) { if (n.hits.includes('gem')) n.family += ' + gem shoved';
  if (J.level === 'm26' && n.hits.some(h => h === 'poolWall' || h === 'poolRaft')) n.family += ' + ballast ball on the pool raft'; }
{ const ord = [...J.nodes].sort((a, b) => b.depth - a.depth);       // recompute reachable families with these labels
  for (let p = 0; p < 3; p++) for (const n of ord) { if (n.won) { n.fams = [n.family]; continue; } if (n.lost) { n.fams = []; continue; }
    const f = new Set(); for (const k of n.kids) { const c = N.get(k.sig); if (c && c !== n && c.fams) for (const x of c.fams) f.add(x); } n.fams = [...f]; } }
out.winningStates = wins.length;
const fam = {}; for (const w of wins) { const f = fam[w.family] = fam[w.family] || { min: 99, n: 0, example: w.hits }; f.n++; if (w.seq.length < f.min) { f.min = w.seq.length; f.example = w.hits; } }
out.families = Object.entries(fam).map(([k, v]) => ({ family: k, minShots: v.min, winningStates: v.n, example: v.example.join(' > ') })).sort((a, b) => a.minShots - b.minShots);
out.familiesWithin3Star = out.families.filter(f => f.minShots <= B3).length;
// minimal plans: families whose mechanism set does not strictly contain another family's (extra destruction is not a new plan)
const toks = f => new Set(f.split(' + ')), sub = (a, b) => [...a].every(x => b.has(x)) && a.size < b.size;
const MIN = new Set(out.families.map(f => f.family).filter(f => !out.families.some(o => o.family !== f && sub(toks(o.family), toks(f)))));
out.minimalPlans = out.families.filter(f => MIN.has(f.family)).map(f => f.family + '  (' + f.minShots + ' shots)');
for (const n of J.nodes) n.plans = n.fams.filter(f => MIN.has(f));

// target menu
const inner = J.nodes.filter(n => n.depth < D && !n.won && !n.lost && n.targets.length);
out.targetsPerState = +(inner.reduce((s, n) => s + n.targets.length, 0) / inner.length).toFixed(1);
out.targetsAtStart = root.targets.length;

// classify each distinct target once per state (its first window = the centre of its widest-first window)
function outcomes(n) {
  const seen = new Set(), r = [];
  for (const k of n.kids) { if (seen.has(k.hit)) continue; seen.add(k.hit);
    const c = N.get(k.sig); let cls;
    if (k.sig === n.sig) cls = 'no effect';
    else if (c.lost) cls = 'lost';
    else if (c.rem === null) cls = 'dead';
    else { const t = n.depth + 1 + c.rem, dt = t - tot(n); cls = dt <= 0 ? 'progress' : 'detour +' + dt; }
    r.push({ hit: k.hit, cls, width: k.width, child: c }); }
  return r;
}
const tally = states => { const t = {}; let n = 0; for (const s of states) for (const o of outcomes(s)) { t[o.cls] = (t[o.cls] || 0) + 1; n++; }
  for (const k in t) t[k] = Math.round(100 * t[k] / n) + '%'; t.targetsCounted = n; return t; };
out.startOutcomes = Object.fromEntries(outcomes(root).map(o => [o.hit, o.cls]));
// states a strong player passes through: reachable at the depth they were found, and still on a ★★★ line
const strong = J.nodes.filter(n => !n.won && !n.lost && n.depth < D && tot(n) <= B3);
out.strongStates = strong.length;

// decision points: on a ★★★ line, ≥ 2 good targets whose reachable-family sets differ
let dp = 0, commits = 0, good = 0; const dpByDepth = {}, examples = [];
for (const n of strong) {
  const g = outcomes(n).filter(o => o.child.rem !== null && !o.child.lost && n.depth + 1 + o.child.rem <= B3 && o.cls !== 'no effect');
  good += g.length;
  for (const o of g) if (o.child.plans.length < n.plans.length) commits++;
  const sets = new Set(g.map(o => [...o.child.plans].sort().join(' | ')));
  if (sets.size >= 2) { dp++; dpByDepth[n.depth] = (dpByDepth[n.depth] || 0) + 1; if (examples.length < 4) examples.push({ after: n.hits.join(' > ') || 'start', choices: g.map(o => o.hit + ' → ' + o.child.plans.length + ' plans').join('; ') }); }
}
// context sensitivity: a target that is the right move in some strong states and a mistake (detour, dead, lost) in others
const role = {};
for (const n of strong) for (const o of outcomes(n)) { if (o.cls === 'no effect') continue; const r = role[o.hit] = role[o.hit] || { good: 0, bad: 0 };
  if (o.cls === 'progress') r.good++; else r.bad++; }
out.targetRoles = Object.fromEntries(Object.entries(role).map(([k, v]) => [k, v.good + ' right / ' + v.bad + ' wrong']));
const flip = new Set(Object.entries(role).filter(([k, v]) => v.good && v.bad).map(([k]) => k));
out.contextSensitiveTargets = [...flip];
// consequential decision point: on a ★★★ line, a right move AND a plan-relevant wrong move (one that is right elsewhere)
let cdp = 0; const cex = [];
for (const n of strong) { const o = outcomes(n); const right = o.filter(x => x.cls === 'progress'), wrong = o.filter(x => x.cls !== 'progress' && x.cls !== 'no effect' && role[x.hit] && role[x.hit].good);
  if (right.length && wrong.length) { cdp++; if (cex.length < 4) cex.push({ after: n.hits.join(' > ') || 'start', right: right.map(x => x.hit).join(', '), wrong: wrong.map(x => x.hit + ' (' + x.cls + ')').join(', ') }); } }
out.consequentialDecisions = cdp; out.consequentialShare = strong.length ? Math.round(100 * cdp / strong.length) + '%' : '-'; out.consequentialExamples = cex;
// effective outcomes only (targets that change something)
const eff = states => { const t = {}; let k = 0; for (const n of states) for (const o of outcomes(n)) { if (o.cls === 'no effect') continue; const c = o.cls.startsWith('detour') ? 'detour' : o.cls; t[c] = (t[c] || 0) + 1; k++; }
  for (const x in t) t[x] = Math.round(100 * t[x] / k) + '%'; t.effectiveTargets = k; return t; };
out.effectiveOutcomesOnStrongLines = eff(strong);
out.effectiveTargetsPerStrongState = +(strong.reduce((s2, n) => s2 + outcomes(n).filter(o => o.cls !== 'no effect').length, 0) / Math.max(1, strong.length)).toFixed(1);
out.decisionPoints = dp; out.decisionPointsByDepth = dpByDepth; out.decisionPointShare = strong.length ? Math.round(100 * dp / strong.length) + '%' : '-';
out.goodTargetsOnStrongLines = good; out.goodTargetsThatCommit = good ? Math.round(100 * commits / good) + '%' : '-';
out.decisionExamples = examples;

// aim: widths of the targets used by the shortest wins
const widths = [];
for (const w of wins.filter(w => w.seq.length === par)) { let n = root; for (const a of w.seq) { const k = n.kids.find(k => k.a === a); if (!k) break; widths.push(k.width); n = N.get(k.sig); } }
widths.sort((a, b) => a - b);
out.parRouteWindows = widths.length ? { min: widths[0], median: widths[Math.floor(widths.length / 2)], max: widths[widths.length - 1] } : null;
console.log(JSON.stringify(out, null, 1));

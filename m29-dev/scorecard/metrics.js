// Scorecard metrics from an explored graph (developer only). Everything here is about TARGETS, PLANS and
// CONSEQUENCES — never about how many shot sequences win (that number is reported only to show it is not depth).
'use strict';

function graph(G) {
  const N = new Map(G.nodes.map(n => [n.sig, n])), D = G.depth;
  const ord = [...G.nodes].sort((a, b) => b.depth - a.depth);
  for (let p = 0; p < 3; p++) for (const n of ord) {          // fewest further shots to a win inside the explored horizon
    if (n.won) { n.rem = 0; continue; } if (n.lost) { n.rem = Infinity; continue; }
    let best = Infinity; for (const k of n.kids) { const c = N.get(k.sig); if (c && c !== n && c.rem !== undefined) best = Math.min(best, 1 + c.rem); } n.rem = best;
  }
  for (const n of G.nodes) n.famKeys = new Set();
  for (let p = 0; p < 3; p++) for (const n of ord) { if (n.won) { n.famKeys = new Set([n.famKey]); continue; } if (n.lost) continue;
    for (const k of n.kids) { const c = N.get(k.sig); if (c && c !== n) for (const f of c.famKeys) n.famKeys.add(f); } }
  return { N, D };
}

// each distinct target once per state, classified by what it does to the best result still reachable
function outcomes(n, N, B3) {
  const seen = new Set(), r = [];
  for (const k of n.kids) { if (seen.has(k.hit)) continue; seen.add(k.hit);
    const c = N.get(k.sig); let cls;
    if (k.sig === n.sig) cls = 'no effect';
    else if (c.lost) cls = 'gem lost';
    else if (n.depth + 1 + c.rem <= Math.min(B3, n.depth + n.rem)) cls = 'right';
    else if (n.depth + 1 + c.rem <= B3) cls = 'costs a shot';
    else cls = 'ends ★★★';
    r.push({ hit: k.hit, a: k.a, cls, width: k.width, child: c }); }
  return r;
}

function compute(G, A, opts = {}) {
  const spec = A.an.spec, B3 = A.stars.three, B2 = A.stars.two;
  const subgoals = spec.subgoals || [], methodInfo = {};
  for (const sg of subgoals) for (const m of sg.methods) methodInfo[sg.id + '::' + m.name] = m;
  const isUnintended = m => m.intended === false, isRedundant = m => !!m.redundant;
  for (const n of G.nodes) if (n.won) n.famKey = subgoals.map(sg => n.methods[sg.id]).join(' | ');
  const { N, D } = graph(G);
  const root = G.nodes.find(n => n.depth === 0), par = root.rem === Infinity ? null : root.rem;
  const R = { level: A.name, stars: A.stars, maxShots: A.maxShots, horizon: D, statesExplored: G.nodes.length, shotsSimulated: G.sims };

  // ---- 1. minimum shots ----
  R.minimumShots = par;
  const wins = G.nodes.filter(n => n.won);
  R.winningStatesNaive = wins.length;

  // ---- 2. strategy families (sub-goal × method combinations) ----
  const fam = {};
  for (const w of wins) { const f = fam[w.famKey] = fam[w.famKey] || { key: w.famKey, methods: w.methods, cost: 99, states: 0, route: null };
    f.states++; if (w.seq.length < f.cost) { f.cost = w.seq.length; f.route = { seq: w.seq, hits: w.hits }; } }
  const famList = Object.values(fam).sort((a, b) => a.cost - b.cost);
  for (const f of famList) {
    const ms = subgoals.map(sg => methodInfo[sg.id + '::' + f.methods[sg.id]] || { name: 'unclassified', intended: false });
    f.unintended = ms.filter(m => !m || isUnintended(m) || m.name === 'unclassified').map(m => m.name);
    f.redundant = ms.some(isRedundant);
    f.stars = f.cost <= B3 ? 3 : f.cost <= B2 ? 2 : 1;
  }
  R.families = famList.map(f => ({ methods: f.methods, cost: f.cost, stars: f.stars, winningStates: f.states, unintended: f.unintended, redundant: f.redundant }));
  const minimal = famList.filter(f => !f.unintended.length && !f.redundant);
  R.minimalFamilies = minimal.length;
  R.minimalFamilyCosts = [...new Set(minimal.map(f => f.cost))].sort((a, b) => a - b);
  R.familiesEarning3Stars = minimal.filter(f => f.stars === 3).length;

  // ---- 4. alternative methods per sub-goal, with the cheapest plan using each ----
  R.methods = subgoals.map(sg => ({ subgoal: sg.id, methods: sg.methods.filter((m, i, all) => !isUnintended(m) && !isRedundant(m) && all.findIndex(x => x.name === m.name) === i).map(m => {
    const fs = minimal.filter(f => f.methods[sg.id] === m.name); return { method: m.name, uses: m.uses || [], cheapestPlan: fs.length ? fs[0].cost : null }; }) }));

  // ---- 3. shared resources with competing uses ----
  R.resources = (spec.resources || []).map(res => {
    const users = subgoals.map(sg => ({ sg: sg.id, ms: sg.methods.filter(m => (m.uses || []).includes(res.id) && !isUnintended(m)).map(m => m.name) })).filter(u => u.ms.length);
    const both = wins.filter(w => subgoals.filter(sg => (methodInfo[sg.id + '::' + w.methods[sg.id]] || {}).uses && methodInfo[sg.id + '::' + w.methods[sg.id]].uses.includes(res.id)).length >= 2).length;
    const competing = !!res.scarce && users.length >= 2;
    const r = { resource: res.id, scarce: !!res.scarce, usableFor: users.map(u => u.sg + ' (' + [...new Set(u.ms)].join(', ') + ')'), competing, winsUsingItTwice: both };
    if (competing) {    // what the choice costs: the cheapest plan with the resource spent on each sub-goal
      r.spendOptions = users.map(u => { const fs = minimal.filter(f => u.ms.includes(f.methods[u.sg])); return { on: u.sg, cheapestPlan: fs.length ? fs[0].cost : null }; });
      r.exclusive = both === 0;
    }
    return r; });
  R.competingResources = R.resources.filter(r => r.competing && r.exclusive).map(r => r.resource);

  // ---- 5. context-sensitive decisions (on lines that can still earn ★★★) ----
  const strong = G.nodes.filter(n => !n.won && !n.lost && n.depth < D && n.depth + n.rem <= B3);
  const role = {};
  for (const n of strong) for (const o of outcomes(n, N, B3)) { if (o.cls === 'no effect') continue; const r = role[o.hit] = role[o.hit] || { right: 0, wrong: 0 }; o.cls === 'right' ? r.right++ : r.wrong++; }
  const ctx = Object.entries(role).filter(([, v]) => v.right && v.wrong).map(([k]) => k);
  R.contextSensitiveTargets = ctx; R.targetsWithAnEffect = Object.keys(role).length;
  let cdp = 0; const tally = {}; let plausibleWrong = 0;
  for (const n of strong) { const o = outcomes(n, N, B3), right = o.filter(x => x.cls === 'right'), wrong = o.filter(x => x.cls !== 'right' && x.cls !== 'no effect' && role[x.hit] && role[x.hit].right);
    if (right.length && wrong.length) cdp++;
    for (const x of wrong) { tally[x.cls] = (tally[x.cls] || 0) + 1; plausibleWrong++; } }
  R.strongStates = strong.length;
  R.consequentialDecisions = cdp;
  R.plausibleWrongMoves = Object.fromEntries(Object.entries(tally).map(([k, v]) => [k, Math.round(100 * v / Math.max(1, plausibleWrong)) + '%']));
  R.plausibleWrongMoveCount = plausibleWrong;
  R.startMoves = Object.fromEntries(outcomes(root, N, B3).filter(o => o.cls !== 'no effect').map(o => [o.hit, o.cls]));
  R.visibleAtStart = root.targets;

  // ---- 7. aim windows of the cheapest route of each family ----
  R.routeWindows = minimal.map(f => { const w = []; let n = root;
    for (const a of f.route.seq) { const k = n.kids.find(k => k.a === a); if (!k) break; w.push({ target: k.hit, width: k.width, fine: k.fine }); n = N.get(k.sig); }
    return { methods: f.key, cost: f.cost, route: f.route.seq, targets: f.route.hits, windows: w }; });

  // ---- 8. unintended shortcuts ----
  R.shortcuts = { winsInTwoOrFewer: wins.filter(w => w.seq.length - G.start.length <= 2).map(w => w.hits.join(' > ')),
    unintendedFamilies: famList.filter(f => f.unintended.length).map(f => ({ methods: f.methods, cost: f.cost, unintended: f.unintended })) };
  return R;
}
module.exports = { compute, outcomes, graph };

/* Three-Star solver. SPOILERS in its output.
   Enumerates every MINIMAL winning plan (no shot can be removed — not even several together —
   and the plan still win), groups them into strategies, and checks the star tiers.
   Usage: node three-star-dev/solver3.js three-star/levels/t1.json */
'use strict';
const Rig = require('../three-star/rig.js');
const { Graph } = require('../three-star/reach.js');

function analyze(lv, opts = {}) {
  const g = new Graph(lv);
  const root = g.node(Rig.init(lv));
  // full reachable configuration graph
  const order = [root]; const seen = new Set([root.key]);
  for (let i = 0; i < order.length; i++) for (const e of g.expand(order[i])) if (!seen.has(e.to)) { seen.add(e.to); order.push(g.nodes.get(e.to)); }
  // distance to win for every configuration (reverse BFS over effectful edges)
  const dist = new Map(); const rev = new Map();
  for (const n of order) for (const e of n.edges) if (e.effect) { if (!rev.has(e.to)) rev.set(e.to, []); rev.get(e.to).push(n.key); }
  let q = order.filter(n => n.won).map(n => n.key); q.forEach(k => dist.set(k, 0));
  for (let i = 0; i < q.length; i++) for (const p of rev.get(q[i]) || []) if (!dist.has(p)) { dist.set(p, dist.get(q[i]) + 1); q.push(p); }
  const D = k => dist.has(k) ? dist.get(k) : Infinity;
  const minShots = D(root.key);
  const maxLen = opts.maxLen || minShots + 4;

  // replay a sequence of first-contact targets; returns final node or null if some target is not reachable then
  const replay = seq => { let n = root; for (const h of seq) { const e = g.expand(n).find(x => x.hit === h); if (!e) return null; n = g.nodes.get(e.to); if (n.won) return n; } return n; };
  const wins = seq => { const n = replay(seq); return !!(n && n.won); };
  const minimal = seq => {
    const L = seq.length;
    for (let mask = 1; mask < (1 << L) - 1; mask++) { // every proper, non-empty subsequence
      const sub = seq.filter((_, i) => mask & (1 << i));
      if (wins(sub)) return false;
    }
    return !wins([]);
  };
  // enumerate effectful, cycle-free winning plans up to maxLen
  const plans = [];
  const dfs = (n, seq, path) => {
    if (n.won) { plans.push(seq.slice()); return; }
    if (seq.length >= maxLen || D(n.key) > maxLen - seq.length) return;
    for (const e of g.expand(n)) {
      if (!e.effect || path.has(e.to)) continue;
      seq.push(e.hit); path.add(e.to); dfs(g.nodes.get(e.to), seq, path); path.delete(e.to); seq.pop();
    }
  };
  dfs(root, [], new Set([root.key]));
  const minimalPlans = plans.filter(minimal);
  const padded = plans.length - minimalPlans.length;
  // strategies: minimal plans grouped by the set of targets used and the way the vault was opened
  const strategies = new Map();
  for (const p of minimalPlans) {
    const end = replay(p);
    const why = describeWin(g, root, p);
    const nm = h => (g.nodes.get(root.key).s.parts[h.split(':')[0]] || {}).name || h; // identical parts count as one strategy
    const names = p.map(h => h.endsWith(':glass') ? 'vault glass' : nm(h));
    const k = names.slice().sort().join('+') + '|' + why;
    const st = strategies.get(k) || { targets: names.slice().sort(), shots: p.length, why, orders: [], minWindow: Infinity };
    st.orders.push(p.join(' > '));
    st.minWindow = Math.min(st.minWindow, ...windowsOf(g, root, p));
    strategies.set(k, st);
  }
  const strat = [...strategies.values()].sort((a, b) => a.shots - b.shots);
  // star tiers
  const t = lv.stars; // {three: n, two: n}
  const tiers = { three: strat.filter(s => s.shots <= t.three), two: strat.filter(s => s.shots > t.three && s.shots <= t.two), one: strat.filter(s => s.shots > t.two) };
  // traps: effectful moves into a jammed rig
  const traps = [];
  for (const n of order) if (D(n.key) < Infinity) for (const e of n.edges) if (e.effect && D(e.to) === Infinity) traps.push({ from: n.key, hit: e.hit, log: e.log });
  // first-shot menu
  const first = root.edges.map(e => ({ hit: e.hit, effect: e.effect, width: e.width, toWin: D(e.to), log: e.log }));
  // random-target players (effectful targets only, unlimited shots, stop at a jam or 15 shots)
  const rng = mulberry(7); const N = opts.random || 4000; const dist2 = {}; let jam = 0;
  for (let i = 0; i < N; i++) {
    let n = root, shots = 0;
    while (!n.won && shots < 15) { const eff = g.expand(n).filter(e => e.effect); if (!eff.length || D(n.key) === Infinity) break; n = g.nodes.get(eff[Math.floor(rng() * eff.length)].to); shots++; }
    if (n.won) { const st = shots <= t.three ? 3 : shots <= t.two ? 2 : 1; dist2[st] = (dist2[st] || 0) + 1; } else jam++;
  }
  return { id: lv.id, title: lv.title, configs: order.length, minShots, stars: t, plans: plans.length, padded, minimalPlans, strategies: strat, tiers, traps, first,
    random: { N, three: (dist2[3] || 0) / N, two: (dist2[2] || 0) / N, one: (dist2[1] || 0) / N, jammed: jam / N }, graph: g, root, dist: D, replay, wins, minimal };
}
function windowsOf(g, root, seq) { const out = []; let n = root; for (const h of seq) { const e = g.expand(n).find(x => x.hit === h); out.push(e.width); n = g.nodes.get(e.to); } return out; }
function describeWin(g, root, seq) {
  let n = root, last = null;
  for (const h of seq) { const e = g.expand(n).find(x => x.hit === h); last = e; n = g.nodes.get(e.to); }
  const l = last.log.filter(x => /crush|glass/.test(x)).slice(-1)[0] || last.log.slice(-1)[0];
  return l.replace(/\.$/, '');
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function report(r) {
  const L = [];
  L.push(`## ${r.id} — ${r.title}`);
  L.push(`reachable mechanism configurations: ${r.configs} · minimum shots: ${r.minShots} · stars: 3★ ≤ ${r.stars.three}, 2★ ≤ ${r.stars.two}, 1★ any win`);
  L.push(`winning plans enumerated (effectful, cycle-free): ${r.plans} · minimal: ${r.minimalPlans.length} · padded/redundant (excluded): ${r.padded}`);
  L.push(`random-target player (4000 runs): 3★ ${(100 * r.random.three).toFixed(1)}% · 2★ ${(100 * r.random.two).toFixed(1)}% · 1★ ${(100 * r.random.one).toFixed(1)}% · jammed ${(100 * r.random.jammed).toFixed(1)}%`);
  L.push('first shot options:');
  for (const m of r.first) L.push(`  - ${m.hit}${m.effect ? '' : ' (no effect)'} · window ${m.width}° · ${m.toWin === Infinity ? 'JAMS THE RIG' : 'then ' + m.toWin + ' more to win'}${m.effect ? ' · ' + m.log.join(' ') : ''}`);
  for (const [name, list] of [['THREE-STAR', r.tiers.three], ['TWO-STAR', r.tiers.two], ['ONE-STAR', r.tiers.one]]) {
    L.push(`${name} strategies (${list.length}):`);
    for (const s of list) L.push(`  * ${s.shots} shots [${s.targets.join(', ')}] → ${s.why} · ${s.orders.length} order(s): ${s.orders.slice(0, 4).join(' | ')}${s.orders.length > 4 ? ' …' : ''} · narrowest window ${s.minWindow}°`);
  }
  const shown = new Set(); const tr = [];
  for (const t of r.traps) { if (shown.has(t.hit)) continue; shown.add(t.hit); tr.push(`  x ${t.hit}: ${t.log.join(' ')}`); }
  L.push(`moves that can jam the rig (${r.traps.length} transitions; examples by target):`); L.push(...tr.slice(0, 8));
  return L.join('\n');
}
module.exports = { analyze, report };
if (require.main === module) for (const f of process.argv.slice(2)) console.log(report(analyze(JSON.parse(require('fs').readFileSync(f, 'utf8')))) + '\n');

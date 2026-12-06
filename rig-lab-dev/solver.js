/* Rig Lab solver: exhaustive search over every distinct first-contact target in every reachable state.
   Usage (Node): node rig-lab-dev/solver.js rig-lab/levels/p1.json [--json] */
(function (root) {
'use strict';
const Rig = root.Rig || require('../rig-lab/rig.js');

function solve(lv, opts = {}) {
  const step = opts.step || Rig.AIM_STEP;
  const s0 = Rig.init(lv);
  const nodes = new Map();           // key -> {s, edges, depth}
  const order = [];
  const q = [s0];
  nodes.set(Rig.key(s0), { s: s0, edges: null, depth: 0 });
  while (q.length) {
    const s = q.shift();
    const k = Rig.key(s), node = nodes.get(k);
    node.edges = [];
    order.push(k);
    if (s.won || s.shots >= s.ammo) continue;
    const groups = new Map();
    for (const w of Rig.windows(s, lv, step)) {
      const g = groups.get(w.hit) || { hit: w.hit, role: w.role, runs: [] };
      g.runs.push([w.from, w.to]); groups.set(w.hit, g);
    }
    for (const g of groups.values()) {
      const widest = g.runs.reduce((b, r) => (r[1] - r[0] > b[1] - b[0] ? r : b));
      g.width = +(widest[1] - widest[0] + step).toFixed(2);
      g.total = +g.runs.reduce((t, r) => t + r[1] - r[0] + step, 0).toFixed(2);
      g.angle = +((widest[0] + widest[1]) / 2).toFixed(2);
      const res = Rig.shoot(s, lv, g.angle, false);
      // consistency: every angle in every run with this first contact must give the identical result
      for (const r of g.runs) for (const a of [r[0], r[1]]) {
        const other = Rig.shoot(s, lv, a, false);
        if (Rig.key(other.state) !== Rig.key(res.state)) throw new Error('Inconsistent outcome for ' + g.hit + ' at ' + a + ' vs ' + g.angle + ' in ' + lv.id);
      }
      const nk = Rig.key(res.state);
      const effect = Rig.configKey(res.state) !== Rig.configKey(s);
      g.to = nk; g.effect = effect; g.log = res.log;
      node.edges.push(g);
      if (!nodes.has(nk)) { nodes.set(nk, { s: res.state, edges: null, depth: node.depth + 1 }); q.push(res.state); }
    }
  }
  // win-reachability (memoised)
  const canWin = new Map();
  const win = k => {
    if (canWin.has(k)) return canWin.get(k);
    const n = nodes.get(k);
    const v = n.s.won || n.edges.some(e => win(e.to));
    canWin.set(k, v); return v;
  };
  for (const k of order.slice().reverse()) win(k);

  // plans: every winning sequence of first-contact targets
  const plans = [];
  const walk = (k, seq) => {
    const n = nodes.get(k);
    if (n.s.won) { plans.push({ seq: seq.slice(), why: seq[seq.length - 1].log.slice(-1)[0] }); return; }
    for (const e of n.edges) if (canWin.get(e.to)) { seq.push(e); walk(e.to, seq); seq.pop(); }
  };
  walk(Rig.key(s0), []);

  const rootNode = nodes.get(Rig.key(s0));
  const configs = new Set([...nodes.values()].map(n => Rig.configKey(n.s)));
  // traps: effectful moves from a still-winnable state into a state that can no longer win
  const traps = [];
  for (const k of order) {
    const n = nodes.get(k);
    if (!canWin.get(k) || n.s.won) continue;
    for (const e of n.edges) if (e.effect && !canWin.get(e.to)) traps.push({ depth: n.depth, before: pathTo(k), hit: e.hit, log: e.log });
  }
  function pathTo(k) { // shortest hit sequence reaching k
    const prev = new Map([[Rig.key(s0), null]]); const qq = [Rig.key(s0)];
    while (qq.length) { const c = qq.shift(); if (c === k) break; for (const e of nodes.get(c).edges) if (!prev.has(e.to)) { prev.set(e.to, [c, e.hit]); qq.push(e.to); } }
    const seq = []; let c = k; while (prev.get(c)) { const [p, h] = prev.get(c); seq.unshift(h); c = p; } return seq;
  }
  const minShots = plans.length ? Math.min(...plans.map(p => p.seq.length)) : null;
  // strategies: winning plans grouped by the SET of effectful targets used (order-free) and win cause
  const strategies = new Map();
  for (const p of plans) {
    if (p.seq.some(e => !e.effect)) continue; // wasted shots are not a strategy of their own
    const set = [...new Set(p.seq.filter(e => e.effect).map(e => e.hit))].sort();
    const id = set.join(' + ') + '  =>  ' + p.why;
    const st = strategies.get(id) || { targets: set, why: p.why, orders: [], minWindow: Infinity };
    st.orders.push(p.seq.map(e => e.hit).join(' > '));
    st.minWindow = Math.min(st.minWindow, ...p.seq.map(e => e.width));
    strategies.set(id, st);
  }
  // random players
  const rng = mulberry(12345);
  const N = opts.random || 2000;
  let randAngle = 0, randTarget = 0;
  for (let i = 0; i < N; i++) {
    let s = s0; while (!s.won && s.shots < s.ammo) s = Rig.shoot(s, lv, Rig.AIM_MIN + rng() * (Rig.AIM_MAX - Rig.AIM_MIN), false).state;
    if (s.won) randAngle++;
    let k = Rig.key(s0);
    for (;;) { const n = nodes.get(k); if (n.s.won || !n.edges.length) break; const eff = n.edges.filter(e => e.effect); const pool = eff.length ? eff : n.edges; k = pool[Math.floor(rng() * pool.length)].to; }
    if (nodes.get(k).s.won) randTarget++;
  }
  return {
    id: lv.id, title: lv.title, ammo: lv.ammo,
    states: nodes.size, configs: configs.size,
    firstMoves: rootNode.edges.map(e => ({ hit: e.hit, effect: e.effect, width: e.width, total: e.total, winnable: canWin.get(e.to), log: e.log })),
    minShots, plans, strategies: [...strategies.values()], traps,
    randomAngleWin: randAngle / N, randomTargetWin: randTarget / N,
    nodes, canWin, root: Rig.key(s0)
  };
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function summary(r) {
  const L = [];
  L.push(`## ${r.id} — ${r.title}`);
  L.push(`ammo ${r.ammo} · reachable states ${r.states} (${r.configs} distinct mechanism configurations) · minimum shots ${r.minShots}`);
  L.push(`random-angle player wins ${(100 * r.randomAngleWin).toFixed(1)}% · random-target player wins ${(100 * r.randomTargetWin).toFixed(1)}%`);
  L.push('first shot options:');
  for (const m of r.firstMoves) L.push(`  - ${m.hit}${m.effect ? '' : ' (no effect)'} · widest window ${m.width}° · ${m.winnable ? 'still winnable' : 'DEAD END'}${m.effect ? ' · ' + m.log.join('; ') : ''}`);
  L.push(`winning strategies (${r.strategies.length}), ${r.plans.length} winning shot sequences:`);
  for (const st of r.strategies) L.push(`  * [${st.targets.join(', ')}] → ${st.why} · orders: ${st.orders.join(' | ')} · narrowest window ${st.minWindow}°`);
  const shown = new Set();
  L.push(`trap moves (${r.traps.length}):`);
  for (const t of r.traps) { const k = t.before.join('>') + '|' + t.hit; if (shown.has(k)) continue; shown.add(k); L.push(`  x after [${t.before.join(' > ') || 'start'}] shooting ${t.hit}: ${t.log.join('; ')}`); }
  return L.join('\n');
}
const Solver = { solve, summary };
root.RigSolver = Solver;
if (typeof module !== 'undefined') module.exports = Solver;
if (typeof require !== 'undefined' && require.main === module) {
  const fs = require('fs');
  for (const f of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
    const lv = JSON.parse(fs.readFileSync(f, 'utf8'));
    console.log(summary(solve(lv)) + '\n');
  }
}
})(typeof globalThis !== 'undefined' ? globalThis : this);

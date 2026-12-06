/* Three-Star: reachability over mechanism configurations.
   Used by the player (to notice a jammed rig) and by the solver. Contains no solutions:
   it explores the engine's own rules from whatever state it is given. */
(function (root) {
'use strict';
const Rig = root.Rig || require('./rig.js');

// Graph of mechanism configurations. Shot count is ignored: a configuration is what matters.
function Graph(lv) {
  this.lv = lv; this.nodes = new Map();
}
Graph.prototype.node = function (s) {
  const k = Rig.configKey(s);
  let n = this.nodes.get(k);
  if (n) return n;
  n = { key: k, s: Object.assign(Rig.clone(s), { shots: 0 }), edges: null, won: !!s.won };
  this.nodes.set(k, n);
  return n;
};
Graph.prototype.expand = function (n, step) {
  if (n.edges) return n.edges;
  n.edges = [];
  if (n.won) return n.edges;
  const groups = new Map();
  for (const w of Rig.windows(n.s, this.lv, step || Rig.AIM_STEP)) {
    const g = groups.get(w.hit) || { hit: w.hit, role: w.role, runs: [] };
    g.runs.push([w.from, w.to]); groups.set(w.hit, g);
  }
  for (const g of groups.values()) {
    const widest = g.runs.reduce((b, r) => (r[1] - r[0] > b[1] - b[0] ? r : b));
    g.width = +(widest[1] - widest[0] + (step || Rig.AIM_STEP)).toFixed(2);
    g.angle = +((widest[0] + widest[1]) / 2).toFixed(2);
    const res = Rig.shoot(n.s, this.lv, g.angle, false);
    const to = this.node(res.state);
    g.to = to.key; g.effect = to.key !== n.key; g.log = res.log;
    n.edges.push(g);
  }
  return n.edges;
};
// Fewest further shots needed to win from state s (Infinity if the rig is jammed), exploring up to `limit` shots.
function shotsToWin(lv, s, limit = 8, graph) {
  const g = graph || new Graph(lv);
  const start = g.node(s);
  if (start.won) return 0;
  let frontier = [start]; const seen = new Set([start.key]);
  for (let d = 1; d <= limit; d++) {
    const next = [];
    for (const n of frontier) for (const e of g.expand(n)) {
      if (!e.effect || seen.has(e.to)) continue;
      const m = g.nodes.get(e.to);
      if (m.won) return d;
      seen.add(e.to); next.push(m);
    }
    if (!next.length) return Infinity;
    frontier = next;
  }
  return Infinity;
}
// Same search, sliced into small chunks so the page stays responsive. Calls done(n) with the answer.
function shotsToWinAsync(lv, s, limit, done, step) {
  const g = new Graph(lv); const start = g.node(s);
  if (start.won) return done(0);
  let frontier = [start], next = [], i = 0, d = 1; const seen = new Set([start.key]); let cancelled = false;
  function work() {
    if (cancelled) return;
    const t0 = Date.now();
    while (Date.now() - t0 < 12) {
      if (i >= frontier.length) {
        if (!next.length) return done(Infinity);
        if (++d > limit) return done(Infinity);
        frontier = next; next = []; i = 0;
      }
      const n = frontier[i++];
      for (const e of g.expand(n, step)) {
        if (!e.effect || seen.has(e.to)) continue;
        const m = g.nodes.get(e.to);
        if (m.won) return done(d);
        seen.add(e.to); next.push(m);
      }
    }
    setTimeout(work, 0);
  }
  setTimeout(work, 0);
  return () => { cancelled = true; };
}
const Reach = { Graph, shotsToWin, shotsToWinAsync };
root.RigReach = Reach;
if (typeof module !== 'undefined') module.exports = Reach;
})(typeof globalThis !== 'undefined' ? globalThis : this);

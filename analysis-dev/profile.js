// Strategic profile of a Core Cracker level (developer only; reads the levels, never modifies them).
//   node analysis-dev/profile.js <m24|m26|m27b> [depth] [variant]      → JSON in analysis-dev/out/<name>.json
//
// One method for every level, so the numbers compare:
//  - Actions are TARGETS, not angles: the player's own aim preview is swept 1–89° in 0.5° steps; consecutive angles
//    whose first contact is the same part form a window (≥ 1° wide to count as hittable), tried at its centre, plus
//    quarter points on parts that catch cannonballs (each level's existing "fine" list). This is each level's existing
//    explorer action model.
//  - States merge by each level's existing physical signature (broken parts, where the movable things are, mechanism
//    angles, cannonballs per zone), so two shot orders that build the same structure are ONE state.
//  - The search is EXHAUSTIVE over those target actions to a fixed depth (no beam), so dead ends and mistakes are
//    measured, not just the good lines. Wins are re-verified by a full deterministic replay from the start.
//  - A win's FAMILY is the set of mechanisms its final state used (each level's existing classifier), never its order.
'use strict';
const fs = require('fs'), path = require('path');
const [lvl = 'm24', DEPTH = '4', variant = ''] = process.argv.slice(2);
const D = +DEPTH, STEP = 0.5;
const A = require('./adapters.js')(lvl, variant);
const t0 = Date.now(); let sims = 0;

const nodes = new Map();       // sig -> node
const START = process.env.START ? JSON.parse(process.env.START) : [];   // optional: search from the state after these shots
const root = START.length ? A.replay(START) : A.fresh(); const rs = A.signature(root);
nodes.set(rs, { sig: rs, depth: 0, s: A.snap(root), seq: START.slice(), hits: [], won: false, lost: '', kids: [] });
let frontier = [nodes.get(rs)];
for (let d = 1; d <= D; d++) {
  const next = [];
  for (const n of frontier) {
    if (n.won || n.lost) continue;
    const g0 = A.restore(n.s), ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null, ws = A.windows(g0, STEP).filter(w => !ONLY || ONLY.has(w.hit) || /^shot/.test(w.hit));
    n.targets = [...new Set(ws.map(w => w.hit))];
    for (const w of ws) {
      const g = A.restore(n.s); g.shootAndSettle(w.a, A.P, 25); sims++;
      const sig = A.signature(g);
      n.kids.push({ a: w.a, hit: w.hit, width: +(w.a1 - w.a0 + STEP).toFixed(2), sig });
      if (nodes.has(sig)) continue;
      const k = { sig, depth: d, s: d < D ? A.snap(g) : null, seq: n.seq.concat([w.a]), hits: n.hits.concat([w.hit]), won: !!g.won, lost: g.won ? '' : A.lost(g), kids: [] };
      nodes.set(sig, k); if (!k.won && !k.lost) next.push(k);
    }
    n.s = n.s && n.depth < D ? n.s : null;
  }
  frontier = next;
  console.error(JSON.stringify({ depth: d, states: nodes.size, live: next.length, sims, sec: Math.round((Date.now() - t0) / 1000) }));
}
// verify wins by full replay and classify the family
let verified = 0;
for (const n of nodes.values()) if (n.won) {
  const g = A.replay(n.seq); n.won = !!g.won; if (n.won) { verified++; n.family = A.family(g); } else n.lost = '';
}
// dynamic programming over the explored graph: fewest further shots to win (within the horizon) and families reachable
const order = [...nodes.values()].sort((a, b) => b.depth - a.depth);
for (let pass = 0; pass < 3; pass++) for (const n of order) {
  if (n.won) { n.rem = 0; n.fams = new Set([n.family]); continue; }
  if (n.lost || !n.kids.length) { n.rem = Infinity; n.fams = new Set(); continue; }
  let best = Infinity; const f = new Set();
  for (const k of n.kids) { const c = nodes.get(k.sig); if (!c || c === n || c.rem === undefined) continue; best = Math.min(best, 1 + c.rem); for (const x of c.fams) f.add(x); }
  n.rem = best; n.fams = f;
}
const save = { level: lvl, variant, depth: D, sims, sec: Math.round((Date.now() - t0) / 1000), verifiedWins: verified,
  nodes: [...nodes.values()].map(n => ({ sig: n.sig, depth: n.depth, seq: n.seq, hits: n.hits, won: n.won, lost: n.lost, family: n.family || null,
    rem: n.rem === Infinity ? null : n.rem, fams: [...n.fams], targets: n.targets || [], kids: n.kids })) };
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
const file = process.env.OUT || path.join(__dirname, 'out', lvl + (variant ? '-' + variant : '') + '-d' + D + '.json');
fs.writeFileSync(file, JSON.stringify(save));
console.error('saved ' + file + ' (' + save.nodes.length + ' states, ' + verified + ' verified wins)');

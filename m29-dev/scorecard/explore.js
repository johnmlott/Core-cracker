// Exhaustive target-level search, in parallel worker processes (developer only).
// From every state, every hittable target (each aim window's centre, plus quarter points on parts that catch
// cannonballs) is fired; states that leave the same physical structure merge. No beam, no heuristic: dead ends and
// mistakes are measured as carefully as the good lines. Results are reproducible: workers only simulate, the parent
// merges in a fixed order.
'use strict';
const { fork } = require('child_process'), os = require('os');

if (process.env.SC_WORKER) {                       // ---- worker: simulate the children of the states it is sent
  const A = require('./adapters.js')(process.env.SC_LEVEL);
  const ONLY = process.env.SC_ONLY ? new Set(process.env.SC_ONLY.split(',')) : null, STEP = +process.env.SC_STEP;
  process.on('message', job => {
    const out = job.nodes.map(n => {
      const g0 = A.restore(n.s), ws = A.windows(g0, STEP).filter(w => !ONLY || ONLY.has(w.hit) || /^shot\d/.test(w.hit));
      const kids = ws.map(w => { const g = A.restore(n.s); g.shootAndSettle(w.a, A.P, 25);
        return { a: w.a, hit: w.hit, width: +(w.a1 - w.a0 + STEP).toFixed(2), fine: !!w.fine, sig: A.signature(g), won: !!g.won, lost: g.won ? '' : A.lost(g), s: job.keepSnaps ? A.snap(g) : null }; });
      return { id: n.id, targets: [...new Set(ws.map(w => w.hit))], kids };
    });
    process.send(out);
  });
  return;
}

async function explore(level, { depth = 4, step = 0.5, start = [], only = null, workers = Math.max(1, Math.min(4, os.cpus().length)), log = () => {} } = {}) {
  const A = require('./adapters.js')(level), t0 = Date.now();
  const env = Object.assign({}, process.env, { SC_WORKER: '1', SC_LEVEL: level, SC_STEP: String(step), SC_ONLY: only ? only.join(',') : '' });
  const pool = Array.from({ length: workers }, () => fork(__filename, [], { env }));
  const run = (w, job) => new Promise(res => { w.once('message', res); w.send(job); });
  const root = start.length ? A.replay(start) : A.fresh();
  const nodes = new Map(); let sims = 0, nextId = 0;
  const rootNode = { id: nextId++, sig: A.signature(root), depth: 0, s: A.snap(root), seq: start.slice(), hits: [], won: !!root.won, lost: root.won ? '' : A.lost(root), kids: [], targets: [] };
  nodes.set(rootNode.sig, rootNode);
  let frontier = rootNode.won || rootNode.lost ? [] : [rootNode];
  for (let d = 1; d <= depth && frontier.length; d++) {
    const keep = d < depth, chunks = Array.from({ length: workers }, () => []);
    frontier.forEach((n, i) => chunks[i % workers].push({ id: n.id, s: n.s }));
    const results = (await Promise.all(chunks.map((c, i) => c.length ? run(pool[i], { nodes: c, keepSnaps: keep }) : []))).flat();
    const byId = new Map(results.map(r => [r.id, r]));
    const next = [];
    for (const n of frontier) {                    // merge in frontier order: deterministic
      const r = byId.get(n.id); n.targets = r.targets;
      for (const k of r.kids) {
        sims++; n.kids.push({ a: k.a, hit: k.hit, width: k.width, fine: k.fine, sig: k.sig });
        if (nodes.has(k.sig)) continue;
        const c = { id: nextId++, sig: k.sig, depth: d, s: k.s, seq: n.seq.concat([k.a]), hits: n.hits.concat([k.hit]), won: k.won, lost: k.lost, kids: [], targets: [] };
        nodes.set(k.sig, c); if (!c.won && !c.lost) next.push(c);
      }
      n.s = null;
    }
    frontier = next;
    log({ depth: d, states: nodes.size, live: next.length, sims, sec: Math.round((Date.now() - t0) / 1000) });
  }
  pool.forEach(w => w.kill());
  // every win is re-verified by a full replay from the start (restored worlds lose Box2D's warm start)
  const g0 = A.fresh();
  for (const n of nodes.values()) if (n.won) { const g = A.replay(n.seq); n.won = !!g.won; if (n.won) { n.methods = A.an.methods(g, n.hits); n.fp = A.an.fingerprint(g, g0, n.hits); } else n.lost = ''; }
  for (const n of nodes.values()) n.s = null;
  return { level, depth, step, start, only, sims, sec: Math.round((Date.now() - t0) / 1000), nodes: [...nodes.values()] };
}
module.exports = { explore };

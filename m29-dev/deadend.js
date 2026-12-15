// developer: is an apparent dead end really unrecoverable? Unrestricted search (every hittable target) from the state
// after the given shots. node m29-dev/deadend.js <level.json> '[angles]' [depth]
'use strict';
const { explore } = require('./scorecard/explore.js');
(async () => {
  const [lvl, s, d] = process.argv.slice(2); const start = JSON.parse(s);
  const G = await explore(lvl, { depth: +(d || 4), start, workers: 2 });
  const w = G.nodes.filter(n => n.won).sort((a, b) => a.seq.length - b.seq.length);
  console.log(JSON.stringify({ after: start, searched: +(d || 4) + ' more shots, every hittable target', states: G.nodes.length, sims: G.sims, sec: G.sec,
    bestFinish: w.length ? { totalShots: w[0].seq.length, route: w[0].hits.join(' > '), angles: w[0].seq } : null, lostStates: G.nodes.filter(n => n.lost).length }));
})();

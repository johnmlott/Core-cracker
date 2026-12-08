// quick probes: node m24-dev/probe.js '[[a,b,c],...]'  -> outcome of each sequence and its tolerance to aim error
const S = require('./solver.js'), CC = require('../m24/engine.js'), L = CC.levels.M24;
for (const seq of JSON.parse(process.argv[2])) {
  const g = S.replay(seq), f = S.facts(g);
  const tol = d => { let ok = 0, n = 0; const rec = (i, cur) => { if (i === seq.length) { n++; if (S.replay(cur).won) ok++; return; } for (const e of [-d, 0, d]) rec(i + 1, cur.concat([seq[i] + e])); }; rec(0, []); return ok + '/' + n; };
  console.log(JSON.stringify(seq), g.won ? 'WIN in ' + g.shots : 'no', S.approach(g), '| ±0.5°:', tol(0.5), '±1°:', tol(1));
}

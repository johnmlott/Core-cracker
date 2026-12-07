// At a fixed power: after each fence-dropping first shot, which second-shot angles win? And brute-force: board-only sequences.
const H = require('../hybrid/sim.js');
const P = +process.argv[2], step = 0.5;
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const hookOk = g => !g.welds.find(w => w.name === 'hook').broken;
for (const a1 of JSON.parse(process.argv[3])) {
  const g0 = new H.Game(); g0.shootAndSettle(a1, P, 12);
  if (g0.won || hookOk(g0)) { console.log('first', a1, 'did not drop fence'); continue; }
  const w = []; for (let a = 2; a <= 88; a += step) { const g = new H.Game(); g.shootAndSettle(a1, P, 12); g.shootAndSettle(a, P, 12); if (g.won) w.push(a); }
  console.log('P' + P, 'after fence drop at', a1, '→ 2nd-shot wins', w.length, rng(w));
}
// brute: greedy-random players who only shoot low (2–30°) and never knock the hook
let rs = 7; const rnd = () => (rs = rs * 16807 % 2147483647) / 2147483647; const tally = {};
for (let t = 0; t < 40; t++) { const g = new H.Game(); let k = 0; while (!g.won && k < 8) { const a = 2 + rnd() * 28; g.shootAndSettle(a, P, 12); k++; } const key = (g.won ? k : 'X') + (hookOk(g) ? '' : ' (hook knocked)'); tally[key] = (tally[key] || 0) + 1; }
console.log('P' + P, 'random low-angle player:', JSON.stringify(tally));

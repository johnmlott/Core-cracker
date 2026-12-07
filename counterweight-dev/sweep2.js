// After a given first shot (or sequence), sweep the next shot over every angle: which angles win?
const H = require('../counterweight/sim.js');
const P = H.FIXED_POWER, step = +(process.argv[3] || 0.5);
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
for (const pre of JSON.parse(process.argv[2])) {
  const w = [];
  for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) { const a = Math.round((2 + i * step) * 100) / 100; const g = new H.Game(); for (const x of pre) g.shootAndSettle(x, P, 12); if (g.won) { w.push('pre-won'); break; } g.shootAndSettle(a, P, 12); if (g.won) w.push(a); }
  console.log(JSON.stringify(pre).padEnd(16), 'next-shot wins:', w.length, rng(w.filter(x => typeof x === 'number')), w.includes('pre-won') ? '(prefix already won)' : '');
}

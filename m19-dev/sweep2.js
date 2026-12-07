// Next-shot sweep after given prefixes: node m19-dev/sweep2.js A "[[30],[45]]" 0.5
const CC = require('./tags.js');
const L = CC.levels[process.argv[2]], P = CC.FIXED_POWER, step = +(process.argv[4] || 0.5);
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
for (const pre of JSON.parse(process.argv[3])) {
  const w = []; let pw = false;
  for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) { const a = Math.round((2 + i * step) * 100) / 100; const g = new CC.Game(L); for (const x of pre) g.shootAndSettle(x, P, 25); if (g.won) { pw = true; break; } g.shootAndSettle(a, P, 25); if (g.won) w.push(a); }
  console.log(JSON.stringify(pre).padEnd(18), pw ? 'prefix already wins' : 'next-shot wins: ' + (w.length * step).toFixed(1) + '°  ' + rng(w));
}

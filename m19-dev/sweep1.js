// First-shot sweep for a Milestone 19 level: node m19-dev/sweep1.js A 0.5
const CC = require('./tags.js');
const L = CC.levels[process.argv[2]], step = +(process.argv[3] || 0.5), P = CC.FIXED_POWER, res = {};
const tagOf = (L.tag || (() => ''));
for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) {
  const a = Math.round((2 + i * step) * 100) / 100;
  const g = new CC.Game(L); const pv = g.preview(a, P, 500); g.shootAndSettle(a, P, 25);
  const tag = (g.won ? 'WIN ' : '') + (pv.hit || 'none') + ' ' + tagOf(g);
  (res[tag] = res[tag] || []).push(a);
}
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
for (const k of Object.keys(res).sort()) console.log(k.padEnd(34), String(res[k].length).padStart(3), rng(res[k]));

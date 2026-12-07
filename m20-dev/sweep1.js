// First-shot sweep: node m20-dev/sweep1.js 0.5
const { CC, L } = require('./tags.js');
const step = +(process.argv[2] || 0.5), P = CC.FIXED_POWER, res = {};
for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) {
  const a = Math.round((2 + i * step) * 100) / 100;
  const g = new CC.Game(L); const pv = g.preview(a, P, 500); g.shootAndSettle(a, P, 20);
  const tag = (g.won ? 'WIN ' : '') + (pv.hit || 'none') + ' | ' + L.tag(g);
  (res[tag] = res[tag] || []).push(a);
}
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
for (const k of Object.keys(res).sort()) console.log(k.padEnd(48), String(res[k].length).padStart(3), rng(res[k]));

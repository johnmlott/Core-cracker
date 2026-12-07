// C robustness: chain by hand + shot outcomes for a param override. node m19-dev/probeC2.js '{...}'
const CC = require('./tags.js');
const L = CC.levels.C;
const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) deep(a[k], b[k]); else a[k] = b[k]; } };
if (process.argv[2]) deep(L.P, JSON.parse(process.argv[2]));
let g = new CC.Game(L); g.byName.chock.setActive(false); for (let k = 0; k < 900 && !g.won; k++) g.step();
const res = {}; for (let a = 48; a <= 74; a += 0.5) { const h = new CC.Game(L); const pv = h.preview(a, 20, 500); h.shootAndSettle(a, 20, 25); const k = (h.won ? 'W ' : '- ') + pv.hit; (res[k] = res[k] || []).push(a); }
console.log(process.argv[2] || '{}', 'hand:', g.won, Object.entries(res).map(([k, v]) => k + ':' + v.length).join(' '));

// node m21-dev/sweep.js LEVEL "[[prefix...],...]" [step=0.5]  -> for each prefix, classify every next shot
const CC = require('./tags.js');
const L = CC.levels[process.argv[2]], pres = JSON.parse(process.argv[3] || '[[]]'), step = +(process.argv[4] || 0.5), P = CC.FIXED_POWER;
const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const state = g => g.parts.filter(b => b.getUserData().hp && !b.isActive()).map(b => b.getUserData().name + 'X').concat(L.tag ? [L.tag(g)] : []).join(' ');
for (const pre of pres) {
  const res = {};
  for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) {
    const a = Math.round((2 + i * step) * 100) / 100, g = new CC.Game(L);
    for (const x of pre) g.shootAndSettle(x, P, 25);
    if (g.won) { console.log('prefix already wins'); break; }
    const pv = g.preview(a, P, 500); g.shootAndSettle(a, P, 25);
    const k = (g.won ? 'WIN ' : '') + (pv.hit || 'none') + ' | ' + state(g);
    (res[k] = res[k] || []).push(a);
  }
  console.log('== after ' + JSON.stringify(pre));
  for (const k of Object.keys(res).sort()) console.log('  ' + k.padEnd(46), String(res[k].length).padStart(3), rng(res[k]));
}

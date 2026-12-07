// For each fixed launch power, sweep angle finely and report: 1-shot wins (chain / other), hook (tie peg) drops.
const H = require('../hybrid/sim.js');
const powers = JSON.parse(process.argv[2] || '[12,14,16,18,20,22,24]'), step = +(process.argv[3] || 0.5);
for (const P of powers) {
  const chain = [], other = [], hook = [];
  for (let a = 2; a <= 88; a += step) {
    const g = new H.Game(); g.shootAndSettle(a, P, 12);
    const pin = g.welds.find(w => w.name === 'pin').broken, hk = g.welds.find(w => w.name === 'hook').broken;
    if (g.won) (pin ? chain : other).push(a);
    else if (hk && g.byName.board3.getPosition().y > 26.5) hook.push(a);
  }
  const rng = xs => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
  console.log('P' + P, '| chain', chain.length, rng(chain), '| other', other.length, rng(other), '| fenceDrop', hook.length, rng(hook));
}

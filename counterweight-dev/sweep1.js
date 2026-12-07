// First-shot sweep over every angle at the fixed power: what does the shot touch first, and what happens?
const H = require('../counterweight/sim.js');
const step = +(process.argv[2] || 0.5), P = H.FIXED_POWER, res = {};
const caught = g => !g.byName.catch.isActive();
for (let i = 0; 2 + i * step <= 88 + 1e-9; i++) { const a = Math.round((2 + i * step) * 100) / 100;
  const g = new H.Game(); const pv = g.preview(a, P, 500); g.shootAndSettle(a, P, 12);
  const rise = (H.VAULT.gateTop + (H.VAULT.plinthTop - H.VAULT.gateTop) / 6) - g.byName.gate1.getPosition().y;
  const tag = (g.won ? 'WIN ' : '') + (caught(g) ? 'catch ' : '') + (pv.hit || 'none') + (rise > 0.2 ? ' gate+' + rise.toFixed(1) : '');
  (res[tag] = res[tag] || []).push(a);
}
for (const k of Object.keys(res).sort()) console.log(k.padEnd(28), res[k].length, res[k].join(' '));

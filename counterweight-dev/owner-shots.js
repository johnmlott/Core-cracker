// Replays the shots seen in the owner's 18B screen recording (angles read off the on-screen readout, ±0.5°)
// under the 18B damage rules and the 18C rules, and reports what each shot did and what the player could see.
const NEW = require('../counterweight/sim.js');
const OLD = require('./sim-18b.js')   // the 18B rules, kept for comparison;
const angles = [64, 60, 62, 58, 59, 57, 56, 61, 55, 65, 66, 71, 72, 73, 75];
function run(H, a, rules) {
  const g = new H.Game(); const pv = g.preview(a, 20, 500); g.shootAndSettle(a, 20, 10);
  const c = g.byName.catch.getUserData();
  const hits = g.events.filter(e => e.type === 'hit' && !e.repeat).map(e => e.target + (e.glancing ? '(glancing ' : '(') + e.blow.toFixed(0) + ')');
  return { preview: pv.hit, catchDamage: +((c.damage || 0)).toFixed(1), hp: c.hp, broke: !g.byName.catch.isActive(), won: g.won, hits };
}
console.log('angle | preview first contact | 18B: catch damage/HP → result | 18C: what the shot struck (blow N·s) → catch damage/HP → result');
for (const base of angles) for (const a of [base - 0.4, base, base + 0.4]) {
  const o = run(OLD, a), n = run(NEW, a);
  console.log(a.toFixed(1).padStart(5), '|', String(o.preview).padEnd(8), '|', (o.catchDamage + '/' + o.hp + (o.broke ? ' BROKE' : ' intact')).padEnd(16), '|', (n.hits.join(', ') || '-').padEnd(42), '→', n.catchDamage + '/' + n.hp + (n.broke ? ' BROKE' : ' intact'));
}

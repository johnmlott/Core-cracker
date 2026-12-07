// Diagnosis: for every angle whose preview touches the catch or nearby parts, compare the impulse the shot really
// delivered (from its own change of momentum at first contact) with the damage the game counted.
const H = require('../counterweight/sim.js');
const P = H.FIXED_POWER, rows = [];
for (let i = 0; i <= 220; i++) {
  const a = Math.round((55 + i * 0.1) * 10) / 10;
  const g = new H.Game(); H.DROP && 0;
  const pv = g.preview(a, P, 500);
  if (!['catch', 'post', 'weight', 'trapdoor', 'lip'].includes(pv.hit)) continue;
  const ct = g.byName.catch.getUserData();
  let first = null, vIn = null, vOut = null, step0 = 0;
  g.world.on('begin-contact', c => { if (first) return; const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody();
    if (A.getUserData().kind === 'shot' || B.getUserData().kind === 'shot') { const s = A.getUserData().kind === 'shot' ? A : B; first = (s === A ? B : A).getUserData().name; } });
  g.fire(a, P); const s = g.byName.shot1;
  let prev = s.getLinearVelocity().clone();
  for (let k = 0; k < 400; k++) { const before = s.getLinearVelocity().clone(); g.step(); if (first && vIn === null) { vIn = before; vOut = s.getLinearVelocity().clone(); step0 = k; } if (vIn && k > step0 + 2) break; }
  for (let k = 0; k < 400; k++) g.step();
  const m = s.getMass(), dv = vOut ? Math.hypot(vOut.x - vIn.x, vOut.y - vIn.y) : 0;
  const nrm = vIn ? Math.hypot(vIn.x, vIn.y) : 0;
  rows.push({ a, preview: pv.hit, first, realImpulse: +(m * dv).toFixed(1), counted: +((ct.damage || 0)).toFixed(1), broke: !g.byName.catch.isActive(), speed: +nrm.toFixed(1) });
}
for (const r of rows) console.log(JSON.stringify(r));

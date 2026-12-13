/* Core Cracker, Milestone 25: shared building kit for the difficulty-ladder levels.
   The parts are the ones proven in Milestone 24 (The Stone Orchard): the sunken basin, stone slopes, the crane that
   sinks a gate through an iron rod, the timber ledge with its stone and chock, the drawbridge. Everything is real
   Planck.js physics; levels only place and size these parts. Coordinates in metres, y down. */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const { W, H, FLOOR, pl, V } = CC;
const D2R = Math.PI / 180;
const st = o => Object.assign({ mat: 'stone', kind: 'stone', static: true }, o || {});
const line = (x0, y0, x1, y1) => x => y0 + (y1 - y0) * (x - x0) / (x1 - x0);

const K = {
  D2R, st, line,
  // the table with the collection basin sunk into it (left, by the cannon), and the board's side walls
  base(g, Bs) {
    const F = FLOOR;
    g.box('table', (Bs.x1 + W + 1) / 2, F + 1, W + 1 - Bs.x1, 2, st({ kind: 'table' }));
    g.box('tableL', (Bs.x0 - 1) / 2, F + 1, Bs.x0 + 1, 2, st({ kind: 'table' }));
    g.box('pitFloor', (Bs.x0 + Bs.x1) / 2, Bs.pit + 0.5, Bs.x1 - Bs.x0, 1, st({ kind: 'table' }));
    g.box('wallL', -0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('wallR', W + 0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('basinL', Bs.x0 - Bs.wall / 2, (Bs.lip + F) / 2, Bs.wall, F - Bs.lip, st());
  },
  // a solid stone slope from (x0,y0) to (x1,y1), down to the table
  slope(g, name, x0, y0, x1, y1, o) { return g.poly(name, 0, 0, [[x0, FLOOR], [x0, y0], [x1, y1], [x1, FLOOR]], st(o)); },
  // the crane on a terrace: post, beam with a bucket on its long (left) arm, counterweight on the short arm, and a gate
  // that the beam's iron rod pushes down into a slot. Returns the gate's x.
  crane(g, Cr, Gt, terrace, topY, gateBaseY) {
    const a = Cr.tilt * D2R, gx = Cr.x - Cr.rodAt * Math.cos(a);
    const post = g.box('cranePost', Cr.x, (topY + Cr.postFoot) / 2, 0.7, Cr.postFoot - topY, st({ kind: 'post', group: -3 }));
    const crane = g.addShapes('crane', { x: Cr.x, y: Cr.py, angle: a, density: Cr.density, kind: 'lever', group: -3, angularDamping: Cr.damping,
      art: { scoops: [[-(Cr.bucket[0] + Cr.bucket[1]) / 2, Cr.bucket[1] - Cr.bucket[0], Cr.bucketH]] } }, [
      [Cr.left + Cr.right, Cr.t, (Cr.right - Cr.left) / 2, 0], [0.15, Cr.bucketH, -Cr.bucket[0], -Cr.t / 2 - Cr.bucketH / 2], [0.15, Cr.bucketH, -Cr.bucket[1], -Cr.t / 2 - Cr.bucketH / 2]]);
    g.hinge(post, crane, [Cr.x, Cr.py], { enableLimit: true, lowerAngle: -2 * a, upperAngle: 0 });
    crane.setSleepingAllowed(false);
    const cwp = crane.getWorldPoint(V(Cr.right - 0.5, Cr.t / 2 + 0.35));
    const cw = g.box('counterweight', cwp.x, cwp.y, 0.9, 0.7, { mat: 'iron', kind: 'ballast', angle: a, group: -3, density: Cr.counter / 0.63 });
    g.weld(cw, crane, [cwp.x, cwp.y], 1e9, 'counterweight');
    const gh = Gt.up + Gt.below, gy = gateBaseY - Gt.up + gh / 2;
    const gate = g.box('gate', gx, gy, Gt.t, gh, { kind: 'gate', density: Gt.density, art: { hp: Gt.hp } });
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -0.02, upperTranslation: Gt.sink }, terrace, gate, V(gx, gy), V(0, 1)));
    gate.setSleepingAllowed(false);
    const rodTop = crane.getWorldPoint(V(-Cr.rodAt, 0)), gateTop = V(gx, gateBaseY - Gt.up);
    g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, crane, gate, rodTop, gateTop));
    g.rods = (g.rods || []).concat([{ a: crane, la: crane.getLocalPoint(rodTop), b: gate, lb: gate.getLocalPoint(gateTop) }]);
    return gx;
  },
  // a timber ledge from x0 to x1 (sloping down toward x0 by `drop`), carrying a stone kept from the open end by a chock
  ledge(g, Lg, Bg, Ck, names = ['ledge', 'big', 'chock']) {
    const ly = line(Lg.x0, Lg.top + Lg.drop, Lg.x1, Lg.top);
    const lga = Math.atan2(-Lg.drop, Lg.x1 - Lg.x0), llen = Math.hypot(Lg.x1 - Lg.x0, Lg.drop);
    g.box(names[0], (Lg.x0 + Lg.x1) / 2 - Math.sin(lga) * Lg.t / 2, Lg.top + Lg.drop / 2 + Math.cos(lga) * Lg.t / 2, llen, Lg.t, { static: true, kind: 'rail', mat: 'wood', angle: lga, group: Lg.group || 0, art: { hp: Lg.hp } });
    const big = g.ball(names[1], Bg.x, ly(Bg.x) - Bg.r - 0.01, Bg.r, { mat: 'rock', kind: 'boulder', density: Bg.density });
    big.getFixtureList().setFriction(Bg.friction || 0.7);
    if (Ck) { const kx = Bg.x - Bg.r - Ck.w / 2 - 0.02; g.box(names[2], kx, ly(kx) - Ck.h / 2 + 0.05, Ck.w, Ck.h, { static: true, kind: 'chock', art: { hp: Ck.hp } }); }
    return big;
  },
  // victory: the gem's centre is between the basin walls, below the rim line (or resting on whatever already lies in
  // the basin), moving slowly, and it has stayed there for a sixth of a second (a gem bouncing across does not count)
  won(Bs) { return g => { const gm = g.byName.gem, p = gm.getPosition();
    const inside = gm.isActive() && p.x > Bs.x0 && p.x < Bs.x1 && p.y > FLOOR - 1.4 && gm.getLinearVelocity().length() < 1;
    g.inBasinSteps = inside ? (g.inBasinSteps || 0) + 1 : 0; return g.inBasinSteps >= 10; }; },
};
CC.kit = K;
if (typeof module !== 'undefined') module.exports = K;
})(typeof globalThis !== 'undefined' ? globalThis : this);

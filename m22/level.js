/* Core Cracker, Milestone 22: one hard puzzle built around discovery, a first win, and mastery.
   Each level builds itself into a Game from engine.js. Everything is real Planck.js physics.
   Coordinates in metres, y down, table top at FLOOR. */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const { W, H, FLOOR, pl, V } = CC;
const D2R = Math.PI / 180;
const st = o => Object.assign({ mat: 'stone', kind: 'stone', static: true }, o || {});
function common(g) {
  g.box('table', W / 2, FLOOR + 1, W + 2, 2, st({ kind: 'table' }));
  g.box('wallL', -0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
  g.box('wallR', W + 0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
}
// a rope between two points on two bodies (tension only); Planck's RopeJoint wants explicit local anchors for this
function rope(g, a, b, pa, pb, slack = 0) {
  const j = g.world.createJoint(pl.RopeJoint({ maxLength: Math.hypot(pb.x - pa.x, pb.y - pa.y) + slack, localAnchorA: a.getLocalPoint(pa), localAnchorB: b.getLocalPoint(pb) }, a, b));
  g.ropes.push(j); return j;
}
// a heavy door that slides up and down beside a fixed body, hung from a lever by an iron rod
function rodDoor(g, guide, lever, tip, x, h, density, hp, lift) {
  const dy = FLOOR - h / 2;
  const door = g.box('door', x, dy, 0.6, h, { kind: 'door', density, linearDamping: 4, art: { hp } });
  g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -lift, upperTranslation: 0.02 }, guide, door, V(x, dy), V(0, 1)));
  door.setSleepingAllowed(false);
  const top = V(x, FLOOR - h);
  g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, lever, door, tip, top));
  g.rods = (g.rods || []).concat([{ a: lever, la: lever.getLocalPoint(tip), b: door, lb: door.getLocalPoint(top) }]);
  return door;
}

/* ======================= The Counterweight =======================
   A walled courtyard beside a stone keep. In the courtyard a long timber seesaw turns on a stiff stone post. The gem
   sits in an iron cup at the end of the long arm, near the outer wall; an iron ballast block is bolted under the long
   arm near the post. The short arm has an iron cradle near its middle and two stone-filled crates on its tip, and a
   chain from a cleat under the keep's balcony holds that tip up. A boulder waits on the balcony behind a wooden chock.
   The gem is free once it lands on the table outside the castle: beyond the outer wall, or beyond the keep. */
const L = {
  id: 'M22', title: 'The Counterweight', goal: 'Get the gem out of the courtyard.', quietV: 0.004,
  stars: { three: 2, two: 4 },
  P: { wall: { x0: 10.4, x1: 11.6, top: 15.9 },
       keep: { x0: 29.8, x1: 31.6, edge: 23.3, top: 6.5, ridgeX: 25.9, ridge: 6.1, topR: 7.1, slab: 1.0 },
       lever: { px: 19.0, py: 13.8, left: 6.6, right: 6.2, t: 0.4, rest: 16, low: 36, high: 40, density: 0.6, cupW: 2.0, cupH: 1.4, cupIn: 0.5, damping: 0.3, brake: 100,
                cradle: { x0: 2.2, w: 1.9, h: 0.8 } },
       ballast: { r: 2.2, w: 1.2, h: 1.0, density: 7.5 }, cleat: { w: 0.7, h: 1.8, hp: 15, dx: 0.5 },
       crate: { s: 0.9, density: 6.2, hp: 14, n: 2, friction: 0.1 },
       boulder: { r: 0.9, density: 16, x: 24.7 }, chock: { w: 0.5, h: 1.6, hp: 20 } },
  build(g) {
    common(g);
    const P = this.P, Wl = P.wall, K = P.keep, Lv = P.lever, F = FLOOR;
    g.box('wall', (Wl.x0 + Wl.x1) / 2, (Wl.top + F) / 2, Wl.x1 - Wl.x0, F - Wl.top, st());
    // the keep and its long balcony: the roof rises gently from the balcony's edge to a ridge, then falls away outside
    const ky = x => x < K.ridgeX ? K.top + (K.ridge - K.top) * (x - K.edge) / (K.ridgeX - K.edge) : K.ridge + (K.topR - K.ridge) * (x - K.ridgeX) / (K.x1 - K.ridgeX);
    g.poly('balcony', 0, 0, [[K.edge, K.top], [K.ridgeX, K.ridge], [K.ridgeX, K.ridge + K.slab + 0.3], [K.edge, K.top + K.slab]], st());
    g.poly('keep', 0, 0, [[K.ridgeX, K.ridge], [K.x1, K.topR], [K.x1, F], [K.x0, F], [K.x0, ky(K.x0) + K.slab + 0.6], [K.ridgeX, K.ridge + K.slab + 0.3]], st());
    // the seesaw on its post
    const post = g.box('post', Lv.px, (Lv.py + F) / 2, 0.7, F - Lv.py, st({ kind: 'post', group: -3 }));
    const a = -Lv.rest * D2R, Lt = Lv.left + Lv.right, cx = (Lv.right - Lv.left) / 2, cupC = -Lv.left + 0.1 + Lv.cupW / 2;
    const Cd = Lv.cradle, cdC = Cd.x0 + Cd.w / 2, wall = (x, h) => [0.14, h, x, -Lv.t / 2 - h / 2];
    const lever = g.addShapes('lever', { x: Lv.px, y: Lv.py, angle: a, density: Lv.density, kind: 'lever', group: -3, angularDamping: Lv.damping,
      art: { scoops: [[cupC, Lv.cupW, Lv.cupH], [cdC, Cd.w, Cd.h]] } }, [
      [Lt, Lv.t, cx, 0], [0.2, Lv.cupH, -Lv.left + 0.1, -Lv.t / 2 - Lv.cupH / 2], [0.2, Lv.cupIn, cupC + Lv.cupW / 2, -Lv.t / 2 - Lv.cupIn / 2],
      wall(Cd.x0, Cd.h), wall(Cd.x0 + Cd.w, Cd.h)]);
    // it swings between long-arm-down (low limit) and short-arm-down (high limit); the chain holds it in between
    g.hinge(post, lever, [Lv.px, Lv.py], { enableLimit: true, lowerAngle: -(Lv.low - Lv.rest) * D2R, upperAngle: (Lv.high + Lv.rest) * D2R,
      enableMotor: !!Lv.brake, motorSpeed: 0, maxMotorTorque: Lv.brake || 0 });   // a stiff pivot: a little friction in the bearing
    lever.setSleepingAllowed(false);
    // a chain from a cleat hanging under the balcony's edge holds the short arm's tip up
    const Cl = P.cleat, cc = V(K.edge + Cl.dx, K.top + K.slab + Cl.h / 2 - 0.05);
    const cleat = g.box('cleat', cc.x, cc.y, Cl.w, Cl.h, { kind: 'cleat', density: 1, art: { hp: Cl.hp } });
    g.weld(cleat, g.byName.balcony, [cc.x, cc.y - Cl.h / 2], 1e9, 'cleat');
    rope(g, cleat, lever, V(cc.x, cc.y + Cl.h / 2 - 0.15), lever.getWorldPoint(V(Lv.right - 0.3, -Lv.t / 2)));
    // an iron ballast block bolted under the long arm, near the post
    const Bl = P.ballast, bp = lever.getWorldPoint(V(-Bl.r, Lv.t / 2 + Bl.h / 2));
    const ballast = g.box('ballast', bp.x, bp.y, Bl.w, Bl.h, { mat: 'iron', kind: 'ballast', angle: a, group: -3, density: Bl.density });
    g.weld(ballast, lever, [bp.x, bp.y], 1e9, 'ballast');
    const Cr = P.crate;
    for (let i = 0; i < Cr.n; i++) {
      const c = lever.getWorldPoint(V(Lv.right - 0.02 - Cr.s / 2 - i * (Cr.s + 0.03), -Lv.t / 2 - Cr.s / 2 - 0.01));
      const cr = g.box('crate' + (i + 1), c.x, c.y, Cr.s, Cr.s, { kind: 'crate', angle: a, density: Cr.density, art: { hp: Cr.hp } });
      cr.getFixtureList().setFriction(Cr.friction);   // iron-shod skids
    }
    const gp = lever.getWorldPoint(V(-Lv.left + 0.2 + 0.62, -Lv.t / 2 - 0.61));
    g.ball('gem', gp.x, gp.y, 0.6, { mat: 'gem', kind: 'gem' });
    // the boulder on the balcony, held by the chock at its edge
    const Bo = P.boulder, th = Math.atan((K.top - K.ridge) / (K.ridgeX - K.edge));
    g.ball('boulder', Bo.x, ky(Bo.x) - Bo.r / Math.cos(th) - 0.02, Bo.r, { mat: 'rock', kind: 'boulder', density: Bo.density });
    const Ck = P.chock, ckx = Bo.x - Bo.r - Ck.w / 2 - 0.02;
    g.box('chock', ckx, ky(ckx) - Ck.h / 2 + 0.1, Ck.w, Ck.h, { kind: 'chock', density: 0.8, art: { hp: Ck.hp } });
    g.weld(g.byName.chock, g.byName.balcony, [ckx, ky(ckx)], 1e9, 'chock');
  },
  won: g => { const p = g.byName.gem.getPosition(), P = L.P; return p.y > FLOOR - 1.2 && (p.x < P.wall.x0 - 0.2 || p.x > P.keep.x1 + 0.2); },
  // Called once everything has settled after a shot. Returns a short reason when the gem can no longer get out, else ''.
  // Only two states qualify, both checked by m22-dev/tests.js: no shot from them can ever win.
  lost: g => {
    if (g.won) return '';
    const P = L.P, gm = g.byName.gem.getPosition(), b = g.byName.boulder, bp = b.getPosition();
    const inYard = x => x > P.wall.x1 && x < P.keep.x0;
    if (gm.y > FLOOR - 1.3 && inYard(gm.x)) return 'The gem fell off the seesaw into the courtyard.';
    const onBalcony = b.isActive() && bp.y < P.keep.top + 0.5 && bp.x > P.keep.edge - 0.3;
    const inCradle = bp.x > P.lever.px + 1 && bp.y < FLOOR - 2;
    if (!onBalcony && !inCradle) return 'The boulder has fallen and the gem is still inside.';
    return '';
  }
};
CC.levels = CC.levels || {}; CC.levels.M22 = L;
if (typeof module !== 'undefined') module.exports = CC.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Core Cracker, Milestone 23 graybox: The Last Support (a feasibility prototype).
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

/* ======================= The Last Support (graybox) =======================
   Right: a high stone shelf; a stone block rests on it, held by Prop A. Below the shelf's left edge, Support B, an
   angled timber deflector, runs down toward the crane and ends at Pin C, a peg.
   Middle: a counterweighted crane on a stone tower. Its short arm ends in a bucket under the end of Support B; its
   long arm reaches over the gem pavilion, and a chain runs from its tip to the bottom of the pavilion gate.
   Left: the pavilion (stone roof, wooden gate that slides up through it) sits on a ledge that slopes toward a stone basin.
   The gem is won when it rests inside the basin. */
const L = {
  id: 'M23', title: 'The Last Support', goal: 'Get the gem into the basin.', quietV: 0.004,
  stars: { three: 2, two: 4 },
  P: { basin: { x0: 6.4, x1: 11.95, top: 17.2, wall: 0.5 },
       ledge: { x0: 12.0, x1: 17.4, yL: 15.2, yR: 14.6 },
       roof: { x0: 11.7, x1: 15.6, y: 13.0, t: 0.45 },
       gate: { t: 0.3, hp: 100, density: 2.5, lift: 2.6 },
       tower: { x: 18.4, w: 0.9 },
       crane: { py: 11.0, left: 7.6, right: 3.9, t: 0.35, density: 0.6, counter: 2.2, damping: 1.5, bucketW: 2.1, bucketH: 0.9, lip: 0.4, tilt: 10 },
       shelf: { x0: 25.4, x1: 32.0, yL: 7.4, yR: 6.9 },
       stone: { r: 0.85, density: 9.0, x: 29.0, friction: 0.6 },
       propA: { w: 0.5, h: 1.6, hp: 20 },
       supportB: { x1: 21.9, y1: 8.5, t: 0.35, hp: 60 },
       pinC: { w: 0.45, h: 2.6, below: 0.5, hp: 15 } },
  build(g) {
    common(g);
    const P = this.P, F = FLOOR, Bs = P.basin, Ld = P.ledge, Rf = P.roof, Gt = P.gate, Cr = P.crane, Sh = P.shelf, Sb = P.supportB;
    // the basin
    g.box('basinL', Bs.x0 + Bs.wall / 2, (Bs.top + F) / 2, Bs.wall, F - Bs.top, st());
    g.box('basinR', Bs.x1 - Bs.wall / 2, (Bs.top + F) / 2, Bs.wall, F - Bs.top, st());
    // the ledge (sloping toward the basin) and the pavilion's stone roof on a back pillar
    g.poly('ledge', 0, 0, [[Ld.x0, F], [Ld.x0, Ld.yL], [Ld.x1, Ld.yR], [Ld.x1, F]], st());
    g.box('pillar', Rf.x1 - 0.3, (Rf.y + Ld.yR) / 2, 0.6, Ld.yR - Rf.y, st());
    g.box('roof', (Rf.x0 + Rf.x1) / 2, Rf.y, Rf.x1 - Rf.x0, Rf.t, st());
    // the gate: a wooden door that slides up through the roof (a top hinge alone would let the gem push it open)
    const hx = Ld.x0 + Gt.t / 2 + 0.05, hy = Rf.y - 0.6, gh = Ld.yL - 0.02 - hy;
    const gate = g.box('gate', hx, hy + gh / 2, Gt.t, gh, { kind: 'gate', density: Gt.density, group: -5, art: { hp: Gt.hp } });
    g.byName.roof.getFixtureList().setFilterData({ groupIndex: -5, categoryBits: 1, maskBits: 0xffff });
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -Gt.lift, upperTranslation: 0.02 }, g.byName.roof, gate, V(hx, hy + gh / 2), V(0, 1)));
    gate.setSleepingAllowed(false);
    // the gem, resting against the gate
    g.ball('gem', hx + Gt.t / 2 + 0.62, Ld.yL + (Ld.yR - Ld.yL) * 0.15 - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    // the crane: tower, beam, counterweight on the long arm, bucket on the short arm
    const tw = P.tower, post = g.box('tower', tw.x, (Cr.py + F) / 2, tw.w, F - Cr.py, st({ kind: 'post', group: -3 }));
    const a = Cr.tilt * D2R, L0 = Cr.left + Cr.right, bkC = Cr.right - Cr.bucketW / 2;
    const crane = g.addShapes('crane', { x: tw.x, y: Cr.py, angle: -a, density: Cr.density, kind: 'lever', group: -3, angularDamping: Cr.damping,
      art: { scoops: [[bkC, Cr.bucketW, Cr.bucketH]] } }, [
      [L0, Cr.t, (Cr.right - Cr.left) / 2, 0], [0.15, Cr.bucketH, Cr.right - Cr.bucketW, -Cr.t / 2 - Cr.bucketH / 2], [0.15, Cr.lip, Cr.right - 0.075, -Cr.t / 2 - Cr.lip / 2]]);
    g.hinge(post, crane, [tw.x, Cr.py], { enableLimit: true, lowerAngle: 0, upperAngle: 2 * a });
    crane.setSleepingAllowed(false);
    const cwp = crane.getWorldPoint(V(-Cr.left + 0.6, Cr.t / 2 + 0.35));
    const cw = g.box('counterweight', cwp.x, cwp.y, 0.9, 0.7, { mat: 'iron', kind: 'ballast', angle: -a, group: -3, density: Cr.counter / 0.63 });
    g.weld(cw, crane, [cwp.x, cwp.y], 1e9, 'counterweight');
    rope(g, crane, gate, crane.getWorldPoint(V(-Cr.left + 0.15, 0)), V(hx, Ld.yL - 0.15), 0.15);
    // the shelf, the stone and Prop A
    const sy = x => Sh.yL + (Sh.yR - Sh.yL) * (x - Sh.x0) / (Sh.x1 - Sh.x0), th = Math.atan((Sh.yL - Sh.yR) / (Sh.x1 - Sh.x0));
    g.poly('shelf', 0, 0, [[Sh.x0, sy(Sh.x0) + 1.0], [Sh.x0, sy(Sh.x0)], [Sh.x1, Sh.yR], [Sh.x1, F], [Sh.x1 - 1.2, F], [Sh.x1 - 1.2, sy(Sh.x0) + 1.0]], st());
    const S = P.stone, stone = g.ball('stone', S.x, sy(S.x) - S.r / Math.cos(th) - 0.02, S.r, { mat: 'rock', kind: 'boulder', density: S.density });
    stone.getFixtureList().setFriction(S.friction);
    const A = P.propA, ax = S.x - S.r - A.w / 2 - 0.02;
    g.box('propA', ax, sy(ax) - A.h / 2 + 0.1, A.w, A.h, { kind: 'chock', density: 0.8, art: { hp: A.hp } });
    g.weld(g.byName.propA, g.byName.shelf, [ax, sy(ax)], 1e9, 'propA');
    // Support B: a static timber deflector from under the shelf's edge down toward the crane, ending at Pin C
    const b0 = V(Sh.x0 + 0.1, sy(Sh.x0) + 0.25), b1 = V(Sb.x1, Sb.y1), bl = Math.hypot(b1.x - b0.x, b1.y - b0.y), ba = Math.atan2(b1.y - b0.y, b1.x - b0.x);
    g.box('supportB', (b0.x + b1.x) / 2 + Math.sin(ba) * Sb.t / 2, (b0.y + b1.y) / 2 - Math.cos(ba) * Sb.t / 2 + Sb.t, bl, Sb.t, { static: true, kind: 'strut', angle: ba, art: { hp: Sb.hp } });
    const C = P.pinC, pc = V(b1.x + 0.25, b1.y + 0.2 + C.below - (C.h + C.below) / 2);
    g.box("pinC", pc.x, pc.y, C.w, C.h + C.below, { static: true, kind: 'pin', art: { hp: C.hp } });
    
  },
  won: g => { const p = g.byName.gem.getPosition(), B = L.P.basin; return p.x > B.x0 + B.wall && p.x < B.x1 - B.wall && p.y > B.top - 0.2; },
  // after everything has settled: a short reason when the gem can no longer reach the basin, else ''
  lost: g => {
    if (g.won) return '';
    const p = g.byName.gem.getPosition(), B = L.P.basin;
    if (p.y > FLOOR - 1.3 && (p.x < B.x0 || p.x > B.x1)) return 'The gem missed the basin.';
    return '';
  }
};
CC.levels = CC.levels || {}; CC.levels.M23 = L;
if (typeof module !== 'undefined') module.exports = CC.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);

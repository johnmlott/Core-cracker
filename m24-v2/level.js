/* Core Cracker, Milestone 24: The Stone Orchard (open-ended physics challenge).
   Everything is real Planck.js physics: no scripted events, no immunity, no shot-order code.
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
function rope(g, a, b, pa, pb, slack = 0) {
  const j = g.world.createJoint(pl.RopeJoint({ maxLength: Math.hypot(pb.x - pa.x, pb.y - pa.y) + slack, localAnchorA: a.getLocalPoint(pa), localAnchorB: b.getLocalPoint(pb) }, a, b));
  g.ropes.push(j); return j;
}

/* ======================= The Stone Orchard =======================
   Right: the gem waits on a stone terrace behind a gate that can sink into a slot. A crane stands behind the gem: a
   counterweight on its short arm holds the long arm up; an iron rod hangs from the long arm to the gate, and a bucket
   hangs near the long arm's end. Above the bucket a timber ledge carries the great stone, kept from rolling off the
   ledge's open end by a chock.
   Middle: the orchard slope runs down to a ravine. A drawbridge stands on the far lip, leaning back toward the orchard;
   a timber basket is fixed to its ravine side, and enough weight in the basket tips the bridge across the ravine.
   Left: two orchard stones rest on the causeway against a timber curb, in the way of the collection basin, which is
   sunk into the table. The gem is won when it comes to rest inside the basin. */
const L = {
  id: 'M24', title: 'The Stone Orchard', goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 10,
  stars: { three: 3, two: 5 },
  P: { basin: { x0: 5.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       causeway: { y0: 18.3 },
       ravine: { x0: 17.0, x1: 21.0, bottom: 18.9, yL: 16.8, yR: 16.0 },
       hill: { x1: 26.8 },
       terrace: { x0: 27.25, x1: 34.5, yL: 14.0, yR: 13.85 },
       slot: { depth: 3.4 },
       gate: { t: 0.3, up: 1.3, below: 1.5, sink: 1.8, density: 1.5, hp: 70 },
       crane: { x: 31.0, py: 10.3, left: 6.8, right: 2.8, t: 0.35, density: 0.6, counter: 9.0, damping: 1.5, bucket: [3.9, 6.0], bucketH: 1.2, tilt: 12, rodAt: 4.0 },
       ledge: { x0: 23.5, top: 6.0, drop: 0.1, t: 0.8, hp: 30 },
       big: { r: 1.0, density: 7.0, x: 26.1, friction: 0.7 },
       chock: { w: 0.45, h: 0.9, hp: 15 },
       mid: { r: 0.8, density: 3.0, friction: 0.7, x1: 13.8 },
       curb: { w: 0.45, h: 2.2, hp: 40 },
       bridge: { len: 4.45, t: 0.35, lean: 16, density: 5.0, hp: 70, basket: { at: 1.6, w: 1.8, h: 0.8 } },
       },
  build(g) {
    const P = this.P, F = FLOOR, Bs = P.basin, Rv = P.ravine, Hl = P.hill, Tr = P.terrace, Gt = P.gate, Cr = P.crane, Lg = P.ledge;
    const line = (x0, y0, x1, y1) => x => y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    // terrain: basin, causeway, ravine (a stone V), orchard slope, terrace with the gate slot
    // the table, with the basin sunk into it, and the side walls of the board
    g.box('table', (Bs.x1 + W + 1) / 2, F + 1, W + 1 - Bs.x1, 2, st({ kind: 'table' }));
    g.box('tableL', (Bs.x0 - 1) / 2, F + 1, Bs.x0 + 1, 2, st({ kind: 'table' }));
    g.box('pitFloor', (Bs.x0 + Bs.x1) / 2, Bs.pit + 0.5, Bs.x1 - Bs.x0, 1, st({ kind: 'table' }));
    g.box('wallL', -0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('wallR', W + 0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('basinL', Bs.x0 - Bs.wall / 2, (Bs.lip + F) / 2, Bs.wall, F - Bs.lip, st());
    const Cw = P.causeway;
    g.poly('causeway', 0, 0, [[Bs.x1, F], [Bs.x1, Cw.y0], [Rv.x0, Rv.yL], [Rv.x0, F]], st({ group: -7 }));
    g.box('sill', Rv.x0 - 0.7, Rv.yL + 0.1, 0.6, 0.4, st());   // the stone sill the lowered bridge rests on
    const rm = (Rv.x0 + Rv.x1) / 2;
    g.box('ravineL', rm, (Rv.bottom + F) / 2, Rv.x1 - Rv.x0, F - Rv.bottom, st({ group: -7 }));   // the trench floor
    g.poly('hill', 0, 0, [[Rv.x1, F], [Rv.x1, Rv.yR], [Hl.x1, Tr.yL + 0.05], [Hl.x1, F]], st({ group: -7 }));
    g.poly('terrace', 0, 0, [[Tr.x0, F], [Tr.x0, Tr.yL], [Tr.x1, Tr.yR], [Tr.x1, F]], st({ group: -3 }));
    g.box('slotFloor', (Hl.x1 + Tr.x0) / 2, Tr.yL + P.slot.depth + 0.5, Tr.x0 - Hl.x1, 1, st());
    // the crane: post on the terrace, bucket on the long (left) arm, counterweight on the short arm
    const a = Cr.tilt * D2R, gx = Cr.x - Cr.rodAt * Math.cos(a);
    const post = g.box('cranePost', Cr.x, (Lg.top + Tr.yR) / 2, 0.7, Tr.yR - Lg.top, st({ kind: 'post', group: -3 }));
    const crane = g.addShapes('crane', { x: Cr.x, y: Cr.py, angle: a, density: Cr.density, kind: 'lever', group: -3, angularDamping: Cr.damping,
      art: { scoops: [[-(Cr.bucket[0] + Cr.bucket[1]) / 2, Cr.bucket[1] - Cr.bucket[0], Cr.bucketH]] } }, [
      [Cr.left + Cr.right, Cr.t, (Cr.right - Cr.left) / 2, 0], [0.15, Cr.bucketH, -Cr.bucket[0], -Cr.t / 2 - Cr.bucketH / 2], [0.15, Cr.bucketH, -Cr.bucket[1], -Cr.t / 2 - Cr.bucketH / 2]]);
    g.hinge(post, crane, [Cr.x, Cr.py], { enableLimit: true, lowerAngle: -2 * a, upperAngle: 0 });
    crane.setSleepingAllowed(false);
    const cwp = crane.getWorldPoint(V(Cr.right - 0.5, Cr.t / 2 + 0.35));
    const cw = g.box('counterweight', cwp.x, cwp.y, 0.9, 0.7, { mat: 'iron', kind: 'ballast', angle: a, group: -3, density: Cr.counter / 0.63 });
    g.weld(cw, crane, [cwp.x, cwp.y], 1e9, 'counterweight');
    // the gate: sinks into its slot when the rod pushes it down
    const gh = Gt.up + Gt.below, gy = Tr.yL - Gt.up + gh / 2;
    const gate = g.box('gate', gx, gy, Gt.t, gh, { kind: 'gate', density: Gt.density, art: { hp: Gt.hp } });
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -0.02, upperTranslation: Gt.sink }, g.byName.terrace, gate, V(gx, gy), V(0, 1)));
    gate.setSleepingAllowed(false);
    const rodTop = crane.getWorldPoint(V(-Cr.rodAt, 0)), gateTop = V(gx, Tr.yL - Gt.up);
    g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, crane, gate, rodTop, gateTop));
    g.rods = [{ a: crane, la: crane.getLocalPoint(rodTop), b: gate, lb: gate.getLocalPoint(gateTop) }];
    const ty = line(Tr.x0, Tr.yL, Tr.x1, Tr.yR);
    g.ball('gem', gx + Gt.t / 2 + 0.63, ty(gx + 0.8) - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    // the timber ledge on the crane post, the great stone, and the chock at the ledge's open end
    const lx1 = Cr.x - 0.35, ly = line(Lg.x0, Lg.top + Lg.drop, lx1, Lg.top);
    const lga = Math.atan2(-Lg.drop, lx1 - Lg.x0), llen = Math.hypot(lx1 - Lg.x0, Lg.drop);
    g.box('ledge', (Lg.x0 + lx1) / 2 - Math.sin(lga) * Lg.t / 2, Lg.top + Lg.drop / 2 + Math.cos(lga) * Lg.t / 2, llen, Lg.t, { static: true, kind: "rail", mat: "wood", angle: lga, group: -3, art: { hp: Lg.hp } });
    const Bg = P.big, big = g.ball('big', Bg.x, ly(Bg.x) - Bg.r - 0.01, Bg.r, { mat: 'rock', kind: 'boulder', density: Bg.density });
    big.getFixtureList().setFriction(Bg.friction);
    const K = P.chock, kx = Bg.x - Bg.r - K.w / 2 - 0.02;
    g.box('chock', kx, ly(kx) - K.h / 2 + 0.05, K.w, K.h, { static: true, kind: 'chock', art: { hp: K.hp } });
    // two orchard stones on the causeway, held back from the basin by a timber curb
    const M = P.mid, Cb = P.curb, cy = line(Bs.x1, Cw.y0, Rv.x0, Rv.yL), cth = Math.atan((Cw.y0 - Rv.yL) / (Rv.x0 - Bs.x1));
    for (const [n, x] of [['stone1', M.x1], ['stone2', M.x1 + 2 * M.r + 0.02]]) {
      const s = g.ball(n, x, cy(x) - M.r / Math.cos(cth) - 0.01, M.r, { mat: 'rock', kind: 'boulder', density: M.density }); s.getFixtureList().setFriction(M.friction);
    }
    const cbx = M.x1 - M.r - Cb.w / 2 - 0.05;
    g.box('curb', cbx, cy(cbx) - Cb.h / 2 + 0.15, Cb.w, Cb.h, { static: true, kind: 'chock', mat: 'wood', art: { hp: Cb.hp } });
    // the drawbridge: hinged on the far lip, standing up and leaning back toward the orchard; a timber basket is
    // fixed to its upper ravine side. Enough weight in the basket tips it over to fall across the ravine.
    const Br = P.bridge, la = Br.lean * D2R, hx = Rv.x1 - 0.1, hyb = Rv.yR + Br.t / 2, Bk = Br.basket;
    const bc = V(hx + Math.sin(la) * Br.len / 2, hyb - Math.cos(la) * Br.len / 2), by = -Br.len / 2 + Bk.at;
    g.addShapes('bridge', { x: bc.x, y: bc.y, angle: la, density: Br.density, kind: 'drawbridge', group: -7, art: { hp: Br.hp, w: Br.t, h: Br.len } }, [
      [Br.t, Br.len, 0, 0], [Bk.w, 0.16, -Br.t / 2 - Bk.w / 2, by], [0.16, Bk.h, -Br.t / 2 - Bk.w + 0.08, by - Bk.h / 2 + 0.08]]);
    g.hinge(g.byName.hill, g.byName.bridge, [hx, hyb], { enableLimit: true, lowerAngle: -95 * D2R - la, upperAngle: 0 });
  },
  // won: the gem's centre is between the basin walls, below the rim line (or resting on whatever already lies in the
  // basin), and it has stayed there, slow, for a third of a second (so a gem bouncing across the basin does not count)
  won: g => { const gm = g.byName.gem, p = gm.getPosition(), B = L.P.basin;
    const inside = gm.isActive() && p.x > B.x0 && p.x < B.x1 && p.y > FLOOR - 1.4 && gm.getLinearVelocity().length() < 1;
    g.inBasinSteps = inside ? (g.inBasinSteps || 0) + 1 : 0; return g.inBasinSteps >= 20; },
  // after everything has settled: a short reason when the gem can no longer reach the basin, else ''
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), R = L.P.ravine;
    if (!gm.isActive()) return 'The gem left the orchard.';
    if (p.x > R.x0 && p.x < R.x1 && p.y > Math.max(R.yL, R.yR) + 0.5) return 'The gem fell into the ravine.';
    if (p.y > FLOOR - 1.3 && p.x < L.P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  }
};
CC.levels = CC.levels || {}; CC.levels.M24 = L;
if (typeof module !== 'undefined') module.exports = CC.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);

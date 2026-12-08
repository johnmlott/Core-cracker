/* Core Cracker, Milestone 21: three puzzles of increasing difficulty (Medium, Hard, Expert).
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

/* ======================= A. Medium: The Drop Bridge =======================
   A stone keep with the gem locked in a vault at its foot, behind a heavy door. An iron rod hangs the door from the
   short arm of a lever; the lever's long arm ends in a cup under a wooden bridge. On top of the keep a boulder waits
   behind a wooden chock, at the head of a stone ramp that runs down to the bridge and on past it. */
const A = {
  id: 'A', title: 'The Drop Bridge', goal: 'Get the gem out of the vault.', quietV: 0.004,
  stars: { three: 2, two: 3 },
  P: { keep: { x0: 10.5, x1: 21.5, top: 10.0, tilt: 0.8, vaultX: 17.4, vaultTop: 15.2 },
       ramp: { x1: 27.0, y1: 12.8, t: 0.6 }, bridge: { x1: 31.2, t: 0.35, hp: 35 }, runout: { x1: 35.0, y1: 14.2, face: 1.4 },
       boulder: { r: 0.9, density: 4.5, x: 17.0 }, stake: { w: 0.5, h: 2.4, hp: 20 },
       lever: { px: 24.4, py: 15.0, short: 2.6, long: 6.75, t: 0.32, density: 1.0, cupW: 1.9, cupWall: 0.75, closing: 18, swing: 40, damping: 25 },
       door: { h: 3.2, hp: 200, lift: 2.0 } },
  build(g) {
    common(g);
    const P = this.P, K = P.keep, F = FLOOR;
    // the keep: a solid block, and a roof over the vault; the vault floor tips the gem toward its door
    g.poly('keep', 0, 0, [[K.x0, F], [K.x0, K.top], [K.vaultX, K.top + K.tilt * (K.vaultX - K.x0) / (K.x1 - K.x0)], [K.vaultX, F]], st());
    const ty = x => K.top + K.tilt * (x - K.x0) / (K.x1 - K.x0);
    g.poly('keepTop', 0, 0, [[K.vaultX, K.vaultTop], [K.vaultX, ty(K.vaultX)], [K.x1, ty(K.x1)], [K.x1, K.vaultTop]], st());
    g.poly('vaultFloor', 0, 0, [[K.vaultX, F], [K.vaultX, F - 0.5], [K.x1, F]], st());
    // the ramp, the bridge and the runout beyond it
    const R = P.ramp, B = P.bridge, O = P.runout;
    g.poly('ramp', 0, 0, [[K.x1, ty(K.x1)], [R.x1, R.y1], [R.x1, R.y1 + R.t], [K.x1, ty(K.x1) + R.t + 0.6]], st());
    const by = R.y1 + 0.02;
    g.box('bridge', (R.x1 + B.x1) / 2, by + B.t / 2, B.x1 - R.x1, B.t, { static: true, kind: 'bridge', art: { hp: B.hp } });
    g.poly('runout', 0, 0, [[B.x1, by], [O.x1, O.y1], [O.x1, O.y1 + 0.6], [B.x1, by + O.face]], st({ group: -3 }));
    // the boulder on the sloping keep top, tied back by a rope to a wooden stake at the front edge
    const Sk = P.stake, sx = K.x0 + 0.5, sh = Sk.h;
    g.box('stake', sx, ty(sx) - sh / 2, Sk.w, sh, { kind: 'stake', density: 0.8, art: { hp: Sk.hp } });
    g.weld(g.byName.stake, g.byName.keep, [sx, ty(sx)], 1e9, 'stake');
    const Bo = P.boulder, bx = Bo.x;
    const boulder = g.ball('boulder', bx, ty(bx) - Bo.r - 0.04, Bo.r, { mat: 'rock', kind: 'boulder', density: Bo.density });
    const ra = V(sx + Sk.w / 2, ty(sx) - sh + 0.35), rb = boulder.getPosition();
    rope(g, g.byName.stake, boulder, ra, V(rb.x - Bo.r, rb.y), 0.02);
    // the lever on its post: short arm over the door, long arm ending in a cup under the bridge
    const Lv = P.lever, post = g.box('post', Lv.px, (Lv.py + F) / 2, 0.6, F - Lv.py, st({ kind: 'post', group: -3 }));
    const doorX = K.x1 + 0.3;
    const L0 = Lv.short + Lv.long, cxl = (Lv.long - Lv.short) / 2, cupC = Lv.long - 0.1 - Lv.cupW / 2;
    const lever = g.addShapes('lever', { x: Lv.px, y: Lv.py, density: Lv.density, kind: 'lever', group: -3, angularDamping: Lv.damping,
      art: { scoops: [[cupC, Lv.cupW, Lv.cupWall]], short: Lv.short } }, [
      [L0, Lv.t, cxl, 0], [0.18, Lv.cupWall, cupC - Lv.cupW / 2, -Lv.t / 2 - Lv.cupWall / 2], [0.18, Lv.cupWall, Lv.long, -Lv.t / 2 - Lv.cupWall / 2]]);
    g.hinge(post, lever, [Lv.px, Lv.py], { enableLimit: true, lowerAngle: -0.03, upperAngle: Lv.swing * D2R });
    lever.setSleepingAllowed(false);
    const tip = V(Lv.px - Lv.short, Lv.py);
    // the door weighs what it takes to hold the lever down with the chosen torque
    const lc = lever.getLocalCenter().x * lever.getMass(), M = (Lv.closing + lc) / Lv.short;
    const D = P.door, door = rodDoor(g, g.byName.keepTop, lever, tip, doorX, D.h, M / (0.6 * D.h), D.hp, D.lift);
    g.ball('gem', K.x1 - 0.7, F - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    this.P.doorX = doorX;
  },
  won: g => { const p = g.byName.gem.getPosition(); return p.x > A.P.doorX + 0.6 && p.y > FLOOR - 1.2; }
};
CC.levels = CC.levels || {}; CC.levels.A = A;
/* ======================= B. Hard: The Palisade =======================
   A stone tower holds the gem on its top, behind a small wooden gate at the front edge. At the tower's foot is a
   stone basin with a wooden hatch in its front wall. A tall timber palisade, hinged at its foot in front of the basin,
   leans slightly toward the cannon and is tied back by a rope to an iron-banded cleat on the tower top. In front of
   the palisade's foot is a stone trench. */
const B = {
  id: 'B', title: 'The Palisade', goal: 'Get the gem down onto the table.',
  stars: { three: 2, two: 3 },
  P: { tower: { x0: 24.0, x1: 29.5, top: 10.6, tilt: 0.45 },
       basin: { x0: 20.9, wall: 0.6, floorL: 19.25, floorR: 18.6, top: 16.1 },
       hatch: { y0: 16.8, hp: 35 },
       wall: { h: 9.2, t: 0.55, lean: 3, density: 0.7, hp: 120 },
       gate: { w: 0.35, h: 1.4, hp: 25 }, cleat: { x: 27.4, w: 0.6, h: 2.4, hp: 15 },
       trench: { x0: 4.2, x1: 18.3, top: 18.6, wall: 0.6 } },
  build(g) {
    common(g);
    const P = this.P, T = P.tower, Bs = P.basin, F = FLOOR;
    const ty = x => T.top + T.tilt * (T.x1 - x) / (T.x1 - T.x0);   // the tower top slopes down toward the front edge
    g.poly('tower', 0, 0, [[T.x0, F], [T.x0, ty(T.x0)], [T.x1, ty(T.x1)], [T.x1, F]], st());
    // the basin: a front wall (with the hatch in it) and a floor that drains toward the hatch
    const bx1 = Bs.x0 + Bs.wall;
    g.box('basinWall', Bs.x0 + Bs.wall / 2, (Bs.top + P.hatch.y0) / 2, Bs.wall, P.hatch.y0 - Bs.top, st());
    g.poly('basinFloor', 0, 0, [[Bs.x0, F], [Bs.x0, Bs.floorL], [T.x0, Bs.floorR], [T.x0, F]], st());
    g.box('hatch', Bs.x0 + Bs.wall / 2, (P.hatch.y0 + Bs.floorL) / 2, Bs.wall * 0.8, Bs.floorL - P.hatch.y0, { static: true, kind: 'hatch', art: { hp: P.hatch.hp } });
    // the trench in front of the palisade's foot
    const Tr = P.trench;
    g.box('trenchL', Tr.x0 + Tr.wall / 2, (Tr.top + F) / 2, Tr.wall, F - Tr.top, st());
    g.box('trenchR', Tr.x1 - Tr.wall / 2, (Tr.top + F) / 2, Tr.wall, F - Tr.top, st());
    // the gem behind its gate at the front edge of the tower top
    const G = P.gate, gx = T.x0 + G.w / 2 + 0.05;
    g.box('gate', gx, ty(gx) - G.h / 2, G.w, G.h, { kind: 'gate', density: 0.8, art: { hp: G.hp } });
    g.weld(g.byName.gate, g.byName.tower, [gx, ty(gx)], 1e9, 'gate');
    const gemx = gx + G.w / 2 + 0.62;
    g.ball('gem', gemx, ty(gemx) - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    // the cleat on the tower top and the palisade, hinged at its foot, tied back to the cleat
    const Cl = P.cleat;
    g.box('cleat', Cl.x, ty(Cl.x) - Cl.h / 2, Cl.w, Cl.h, { kind: 'cleat', density: 1, art: { hp: Cl.hp } });
    g.weld(g.byName.cleat, g.byName.tower, [Cl.x, ty(Cl.x)], 1e9, 'cleat');
    const Wl = P.wall, a = -Wl.lean * D2R, foot = [Tr.x1 - Tr.wall / 2, Tr.top];
    const wc = [foot[0] + Math.sin(a) * Wl.h / 2, foot[1] - Math.cos(a) * Wl.h / 2];
    const wall = g.box('palisade', wc[0], wc[1], Wl.t, Wl.h, { kind: 'palisade', density: Wl.density, angle: a, group: -7, art: { hp: Wl.hp } });
    // the palisade's foot is hinged on top of the trench's back wall
    g.byName.trenchR.getFixtureList().setFilterData({ groupIndex: -7, categoryBits: 1, maskBits: 0xffff });
    g.hinge(g.byName.trenchR, wall, foot, { name: 'palisadeFoot', enableLimit: true, lowerAngle: -85 * D2R - a, upperAngle: 70 * D2R - a });
    const wt = wall.getWorldPoint(V(Wl.t / 2, -Wl.h / 2 + 0.3)), ca = V(Cl.x, ty(Cl.x) - Cl.h + 0.15);
    rope(g, wall, g.byName.cleat, wt, ca);
  },
  won: g => { const p = g.byName.gem.getPosition(), P = B.P; return p.y > FLOOR - 1.2 && (p.x < P.trench.x0 - 0.2 || (p.x > P.trench.x1 + 0.1 && p.x < P.basin.x0 - 0.2) || p.x > P.tower.x1 + 0.2); }
};
CC.levels.B = B;

/* ======================= C. Expert: The Gauntlet =======================
   A long stone slope runs down toward the cannon to the lip of a wide pit. A boulder waits near the top of the slope,
   held by a wooden chock. The gem is locked in a vault in the slope's foot, behind a door hung from the short arm of a
   lever; the lever's long arm ends in a cup at the far side of the pit, under the face of a stone pillar.
   A tall timber palisade stands at the lip, hinged at its foot, leaning back up the slope, and tied by a rope to a cleat
   on top of the pillar. A shallow groove runs up the slope behind the palisade. */
const C = {
  id: 'C', title: 'The Gauntlet', goal: 'Get the gem out of the vault.', quietV: 0.004,
  stars: { three: 2, two: 3 },
  P: { slope: { lip: 21.4, lipY: 11.6, x1: 31.5, grade: 0.236, vaultX: 23.8, vaultTop: 16.0 },
       pillar: { x0: 13.4, x1: 14.8, top: 10.5, under: 13.6, foot: 14.0 },
       boulder: { r: 0.9, density: 4.5, x: 30.0 }, chock: { w: 0.5, h: 2.6, hp: 20 },
       wall: { h: 6.7, t: 0.3, lean: 4, density: 0.7, hp: 70 }, cleat: { w: 0.8, h: 1.6, hp: 15 },
       lever: { py: 15.0, short: 2.6, long: 3.9, t: 0.32, density: 1.0, cupW: 2.6, cupWall: 0.75, lip: 0.12, closing: 24, swing: 40, damping: 25 },
       door: { h: 3.2, hp: 200, lift: 2.0 } },
  build(g) {
    common(g);
    const P = this.P, S = P.slope, Pi = P.pillar, Wl = P.wall, F = FLOOR;
    const sy = x => S.lipY - S.grade * (x - S.lip);                        // the slope rises away from the cannon
    const th = Math.atan(S.grade), gx = S.lip + Wl.t / 2 + Wl.h * Math.cos(th) + Wl.t / 2 * Math.sin(th) + 0.03, gd = Wl.t + 0.04;
    // the slope: the vault roof at its foot, then the long body with the groove cut into it
    g.poly('rampTop', 0, 0, [[S.lip, S.vaultTop], [S.lip, sy(S.lip)], [S.vaultX, sy(S.vaultX)], [S.vaultX, S.vaultTop]], st());
    g.poly('groove', 0, 0, [[S.vaultX, F], [S.vaultX, sy(S.vaultX) + gd], [gx, sy(gx) + gd], [gx, F]], st());
    g.poly('slope', 0, 0, [[gx, F], [gx, sy(gx)], [S.x1, sy(S.x1)], [S.x1, F]], st());
    g.poly('vaultFloor', 0, 0, [[S.lip, F], [S.vaultX, F - 0.5], [S.vaultX, F]], st());
    // the pillar, undercut on its pit side so the cup can swing down beneath its face
    g.box('pillar', (Pi.x0 + Pi.x1) / 2, (Pi.top + Pi.under) / 2, Pi.x1 - Pi.x0, Pi.under - Pi.top, st());
    g.box('pillarFoot', (Pi.x0 + Pi.foot) / 2, (Pi.under + F) / 2, Pi.foot - Pi.x0, F - Pi.under, st());
    // the boulder against its chock
    const Bo = P.boulder, Ck = P.chock;
    const boulder = g.ball('boulder', Bo.x, sy(Bo.x) - Bo.r / Math.cos(th) - 0.02, Bo.r, { mat: 'rock', kind: 'boulder', density: Bo.density });
    const ckx = Bo.x - Bo.r - Ck.w / 2 - 0.02;
    g.box('chock', ckx, sy(ckx) - Ck.h / 2 + 0.1, Ck.w, Ck.h, { kind: 'chock', density: 0.8, art: { hp: Ck.hp } });
    g.weld(g.byName.chock, g.byName.slope, [ckx, sy(ckx)], 1e9, 'chock');
    // the palisade at the lip, leaning back up the slope, tied to the cleat on the pillar
    const Cl = P.cleat, cx = (Pi.x0 + Pi.x1) / 2;
    g.box('cleat', cx, Pi.top - Cl.h / 2, Cl.w, Cl.h, { kind: 'cleat', density: 1, art: { hp: Cl.hp } });
    g.weld(g.byName.cleat, g.byName.pillar, [cx, Pi.top], 1e9, 'cleat');
    const a = Wl.lean * D2R, foot = [S.lip + Wl.t / 2, S.lipY + Wl.t / 2];
    const wall = g.box('palisade', foot[0] + Math.sin(a) * Wl.h / 2, foot[1] - Math.cos(a) * Wl.h / 2, Wl.t, Wl.h, { kind: 'palisade', density: Wl.density, angle: a, group: -7, art: { hp: Wl.hp } });
    g.byName.rampTop.getFixtureList().setFilterData({ groupIndex: -7, categoryBits: 1, maskBits: 0xffff });
    g.hinge(g.byName.rampTop, wall, foot, { name: 'palisadeFoot', enableLimit: true, lowerAngle: -95 * D2R - a, upperAngle: Math.PI / 2 - th - a });   // lying back, it rests on the limit, flush with the slope
    rope(g, wall, g.byName.cleat, wall.getWorldPoint(V(-Wl.t / 2, -Wl.h / 2 + 0.3)), V(cx + Cl.w / 2, Pi.top - Cl.h + 0.3));
    // the lever: short arm over the door, long arm reaching back across the pit to the cup under the pillar
    const Lv = P.lever, doorX = S.lip - 0.3, px = doorX - Lv.short;
    const post = g.box('post', px, (Lv.py + F) / 2, 0.6, F - Lv.py, st({ kind: 'post', group: -3 }));
    const L0 = Lv.short + Lv.long, cxl = -(Lv.long - Lv.short) / 2, cupC = -(Lv.long - 0.1 - Lv.cupW / 2);
    const lever = g.addShapes('lever', { x: px, y: Lv.py, density: Lv.density, kind: 'lever', group: -3, angularDamping: Lv.damping,
      art: { scoops: [[cupC, Lv.cupW, Lv.cupWall, Lv.lip]], short: -Lv.short } }, [
      [L0, Lv.t, cxl, 0], [0.18, Lv.lip, cupC + Lv.cupW / 2, -Lv.t / 2 - Lv.lip / 2], [0.18, Lv.cupWall, -Lv.long, -Lv.t / 2 - Lv.cupWall / 2]]);
    g.hinge(post, lever, [px, Lv.py], { enableLimit: true, lowerAngle: -Lv.swing * D2R, upperAngle: 0.03 });
    lever.setSleepingAllowed(false);
    const lc = lever.getLocalCenter().x * lever.getMass(), M = (Lv.closing - lc) / Lv.short;
    rodDoor(g, g.byName.rampTop, lever, V(doorX, Lv.py), doorX, P.door.h, M / (0.6 * P.door.h), P.door.hp, P.door.lift);
    g.ball('gem', S.lip + 0.7, F - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    this.P.doorX = doorX;
  },
  won: g => { const p = g.byName.gem.getPosition(); return p.x < C.P.doorX - 0.6 && p.y > FLOOR - 1.2; }
};
CC.levels.C = C;

if (typeof module !== 'undefined') module.exports = CC.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);

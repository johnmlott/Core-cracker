/* Core Cracker, Milestone 19: the three puzzles. Each level builds itself into a Game from engine.js.
   Everything is real Planck.js physics: no scripted events. Coordinates in metres, y down, table top at FLOOR. */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const { W, H, FLOOR, VIEW_TOP, pl, V } = CC;
const S = { static: true };
const st = (o) => Object.assign({ mat: 'stone', kind: 'stone' }, S, o || {});

function common(g) {
  g.box('table', W / 2, FLOOR + 1, W + 2, 2, Object.assign({ mat: 'stone', kind: 'table' }, S));
  g.box('wallL', -0.5, H / 2, 1, H * 3, Object.assign({ mat: 'stone', kind: 'hidden' }, S));
}
const gemOnTable = g => { const b = g.byName.gem, p = b.getPosition(); return !b.isActive() || p.y > FLOOR - 1.2; };

/* ======================= A. The Bell Tower: strategic destruction =======================
   A gem sits in a deep cup on top of a braced wooden tower. The tower is hinged to a stone footing at its right
   foot; its left foot stands on a tall wooden prop. A shallow stone trough with a wooden tailgate lies to the left. */
const A = {
  id: 'A', title: 'The Bell Tower', goal: 'Get the gem down onto the table.',
  stars: { three: 1, two: 2 },
  P: { x0: 21.6, x1: 24.4, foot: 13.0, top: 4.5, shim: 0.5, shimHP: 14, density: 1.1, ballast: 1.3, ballastDensity: 1.2,
       trough: { x0: 10.5, x1: 17.0, floorL: 18.7, floorR: 18.3, gateH: 1.1, gateHP: 45, lipTop: 17.4 } },
  build(g) {
    common(g);
    const P = this.P, cx = (P.x0 + P.x1) / 2, hgt = P.foot - P.top, w = P.x1 - P.x0, cy = (P.foot + P.top) / 2;
    g.box('footing', P.x1 + 1.5, (P.foot + FLOOR) / 2, 4.2, FLOOR - P.foot, st());   // a stone plinth under the right foot
    // the tower: one rigid braced frame (legs, rails, two diagonals) with a deep cup on top
    const L = 0.45, dx = w / 2, diag = Math.hypot(w, hgt / 2), ang = Math.atan2(hgt / 2, w);
    const cupW = 2.4, cupH = 1.7, cw = 0.25;
    const tower = g.addShapes('tower', { x: cx, y: cy, density: P.density, kind: 'tower', art: { legs: dx, cupW, cupH } }, [
      [L, hgt, -dx, 0], [L, hgt, dx, 0],                                    // legs
      [w + L, 0.4, 0, -hgt / 2 + 0.2], [w, 0.3, 0, 0], [w, 0.3, 0, hgt / 2 - 0.6],   // rails
      [diag, 0.25, 0, -hgt / 4, ang], [diag, 0.25, 0, hgt / 4, -ang],      // braces
      [cupW, cw, 0, -hgt / 2 - cw / 2], [cw, cupH, -cupW / 2 + cw / 2, -hgt / 2 - cupH / 2], [cw, cupH, cupW / 2 - cw / 2, -hgt / 2 - cupH / 2]]);
    g.hinge(g.byName.footing, tower, [P.x1, P.foot], {});
    const shim = g.box('shim', P.x0, (P.foot + FLOOR) / 2, 0.6, FLOOR - P.foot, { kind: 'leg', density: 1, art: { hp: P.shimHP } });   // the prop
    g.ball('gem', cx, P.top - cw - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    // a stone ballast block bolted inside the frame beside the left leg
    const bs = P.ballast, by = P.top + hgt * 0.45;
    const ballast = g.box('ballast', P.x0 + L / 2 + bs / 2 + 0.02, by, bs, bs, { mat: 'rock', kind: 'rock', density: P.ballastDensity });
    g.weld(ballast, tower, [P.x0 + L / 2, by], 1e9, 'ballast');
    // the stone trough on the left, closed by a wooden tailgate
    const T = P.trough;
    g.poly('troughFloor', 0, 0, [[T.x0, FLOOR], [T.x1, FLOOR], [T.x1, T.floorR], [T.x0, T.floorL]], st());
    const gh = T.gateH;
    const gate = g.box('tailgate', T.x0 + 0.2, T.floorL - gh / 2, 0.4, gh, { kind: 'board', density: 1.2, art: { hp: T.gateHP } });
    g.weld(gate, g.byName.troughFloor, [T.x0 + 0.2, T.floorL], 1e9, 'tailgate');
    // a stone lip at the trough's back edge
    g.box('lip', T.x1 + 0.3, (T.lipTop + FLOOR) / 2, 0.6, FLOOR - T.lipTop, st());
  },
  won: gemOnTable,
};

CC.levels.A = A;

/* ======================= B. The Long Lever: mechanical advantage =======================
   The gem is locked in a stone vault behind a heavy oak door. An iron rod hangs the door from the short arm of a
   long lever pivoting on the vault roof; the long arm reaches out to the right and carries two scoops. */
const B = {
  id: 'B', title: 'The Long Lever', goal: 'Get the gem out of the vault.', quietV: 0.004,
  stars: { three: 1, two: 2 },
  P: { px: 24.5, py: 14.6, short: 3.0, long: 10.0, rest: 15, swing: 40, plankH: 0.32, plankDensity: 2.0,
       closing: 15,                     // net torque (kg·m) the door holds the lever shut with, at horizontal
       damping: 4, doorDamping: 2,
       nearAt: 4.0, nearW: 1.3, nearWall: 0.75, farW: 2.6, farWall: 1.2, rampH: 2.1,
       doorW: 0.7, doorH: 3.6, doorHP: 110, lift: 2.3,
       vault: { x1: 26.0, roofY: 15.7, roofT: 0.55, floorR: 19.1 } },
  build(g) {
    common(g);
    const P = this.P, V0 = P.vault, D2R = Math.PI / 180, a0 = -P.rest * D2R;
    const tip = V(P.px - P.short * Math.cos(a0), P.py - P.short * Math.sin(a0));
    const doorX = P.doorX = tip.x, xl = doorX + P.doorW / 2;
    // the vault: roof, back wall and a floor that tips the gem toward the door
    g.box('roof', (xl + V0.x1) / 2, V0.roofY + V0.roofT / 2, V0.x1 - xl, V0.roofT, st());
    g.box('backWall', V0.x1 - 0.4, (V0.roofY + FLOOR) / 2, 0.8, FLOOR - V0.roofY, st());
    g.poly('vaultFloor', 0, 0, [[xl, FLOOR], [V0.x1 - 0.8, FLOOR], [V0.x1 - 0.8, V0.floorR]], st());
    const post = g.box('post', P.px, (P.py + V0.roofY) / 2, 0.7, V0.roofY - P.py + 0.3, st({ kind: 'post', group: -3 }));
    // the lever: one plank, long arm to the right with a small scoop part-way out and a big scoop at its tip
    const L = P.short + P.long, cx = (P.long - P.short) / 2, t = P.plankH;
    const nx = P.nearAt, fx = P.long - P.farW / 2 - 0.1, h = (wh) => -t / 2 - wh / 2;
    const parts = [[L, t, cx, 0],
      [0.18, P.nearWall, nx - P.nearW / 2, h(P.nearWall)], [0.18, P.nearWall, nx + P.nearW / 2, h(P.nearWall)],
      [0.18, P.rampH + 0.25, fx - P.farW / 2, h(P.rampH + 0.25)], [0.18, P.farWall, P.long, h(P.farWall)]];
    // a sloping board between the scoops: anything landing on it slides back into the small scoop
    const r0 = nx + P.nearW / 2, r1 = fx - P.farW / 2, rh0 = P.nearWall, rl = Math.hypot(r1 - r0, P.rampH - rh0), ra = -Math.atan2(P.rampH - rh0, r1 - r0);
    parts.push([rl, 0.16, (r0 + r1) / 2, -t / 2 - (P.rampH + rh0) / 2, ra]);
    const lever = g.addShapes('lever', { x: P.px, y: P.py, angle: a0, density: P.plankDensity, kind: 'lever', group: -3, angularDamping: P.damping,
      art: { scoops: [[nx, P.nearW, P.nearWall], [fx, P.farW, P.farWall]], ramp: [r0, r1, P.rampH], short: P.short, long: P.long } }, parts);
    g.hinge(post, lever, [P.px, P.py], { enableLimit: true, lowerAngle: -0.03, upperAngle: P.swing * D2R });
    lever.setSleepingAllowed(false);   // a damped mechanism creeps slowly; never let it doze off mid-swing
    // the door weighs whatever it takes to hold the lever shut with the chosen torque
    const levTorque = lever.getMass() * lever.getLocalCenter().x;
    const M = (P.closing + levTorque) / P.short;
    const dy = FLOOR - P.doorH / 2;
    const door = g.box('door', doorX, dy, P.doorW, P.doorH, { kind: 'door', density: M / (P.doorW * P.doorH), linearDamping: P.doorDamping, art: { hp: P.doorHP } });
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -P.lift, upperTranslation: 0.02 }, g.byName.roof, door, V(doorX, dy), V(0, 1)));
    door.setSleepingAllowed(false);
    const top = V(doorX, FLOOR - P.doorH);
    g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, lever, door, tip, top));
    g.rods = (g.rods || []).concat([{ a: lever, la: lever.getLocalPoint(tip), b: door, lb: door.getLocalPoint(top) }]);
    g.ball('gem', xl + 0.65, FLOOR - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
  },
  won: g => { const b = g.byName.gem, p = b.getPosition(); return p.x < B.P.doorX - 1 && p.y > FLOOR - 1.2; },
};
CC.levels.B = B;
/* ======================= C. The Rockfall: chain reaction =======================
   The gem sits on a wooden trapdoor in a small stone gatehouse; the trapdoor's free end rests on a wooden prop.
   A long stone shelf runs from the prop to the foot of a ramp, where a boulder waits at the top, held back by a
   wooden chock. The gatehouse's lower wall has a wooden shutter. */
const C = {
  id: 'C', title: 'The Rockfall', goal: 'Drop the gem out of the gatehouse.',
  stars: { three: 1, two: 2 },
  P: { room: { x0: 10.4, wall: 0.8, roofY: 10.8, roofT: 0.6, floorY: 13.6, canopy: 16.0 },
       shutter: { y0: 15.0, y1: 17.2, hp: 40 },
       shelf: { x0: 15.7, x1: 23.7, y: 16.5 },
       prop: { x: 14.2, w: 0.4, hp: 30, plinthW: 0.7, drop: 1.0, density: 2.8 },
       ramp: { x1: 31.0, y1: 10.2, ledgeX1: 36.8, tilt: 0.45 },
       boulder: { r: 0.95, density: 4.5 },
       chock: { w: 0.7, h: 0.9, hp: 20 } },
  build(g) {
    common(g);
    const P = this.P, R = P.room, F = R.x0 + R.wall, S = P.shelf;
    // the gatehouse: left wall in three pieces around the shutter, and a roof
    g.box('wallHigh', R.x0 + R.wall / 2, (R.roofY + P.shutter.y0) / 2, R.wall, P.shutter.y0 - R.roofY, st());
    g.box('wallLow', R.x0 + R.wall / 2, (P.shutter.y1 + FLOOR) / 2, R.wall, FLOOR - P.shutter.y1, st());
    g.box('shutter', R.x0 + R.wall / 2, (P.shutter.y0 + P.shutter.y1) / 2, R.wall * 0.7, P.shutter.y1 - P.shutter.y0,
      { static: true, kind: 'shutter', art: { hp: P.shutter.hp } });
    g.box('roof', (R.x0 + R.canopy) / 2, R.roofY + R.roofT / 2, R.canopy - R.x0, R.roofT, st());
    // the trapdoor, hinged at the left wall, its free end on the prop; a little lip keeps the gem from rolling off
    const tdL = P.prop.x + 0.15 - F, td = g.box('trapdoor', F + tdL / 2, R.floorY + 0.15, tdL, 0.3, { kind: 'trapdoor', density: 0.8 });
    g.hinge(g.byName.wallHigh, td, [F + 0.1, R.floorY + 0.15], { enableLimit: true, lowerAngle: -0.02, upperAngle: 1.75 });
    g.ball('gem', F + tdL * 0.45, R.floorY - 0.61, 0.6, { mat: 'gem', kind: 'gem' });
    // the stone shelf, the plinth and the prop
    g.box('shelf', (S.x0 + S.x1) / 2, (S.y + FLOOR) / 2, S.x1 - S.x0, FLOOR - S.y, st());
    if (S.curb) g.poly('curb', 0, 0, [[S.curbX - 0.5, S.y], [S.curbX + 0.5, S.y], [S.curbX + 0.2, S.y - S.curb], [S.curbX - 0.2, S.y - S.curb]], st());
    const py0 = S.y + P.prop.drop, ph = py0 - R.floorY - 0.3;   // the prop stands a little below the shelf
    g.box('plinth', P.prop.x, (py0 + FLOOR) / 2, P.prop.plinthW, FLOOR - py0, st());
    g.box('prop', P.prop.x, py0 - ph / 2, P.prop.w, ph, { kind: 'leg', density: P.prop.density || 0.7, art: { hp: P.prop.hp } });
    // the ramp, the top ledge, the boulder and its chock
    const Rp = P.ramp;
    g.poly('ramp', 0, 0, [[S.x1, S.y], [Rp.x1, Rp.y1], [Rp.ledgeX1, Rp.y1 - Rp.tilt], [Rp.ledgeX1, FLOOR], [S.x1, FLOOR]], st());
    g.box('backstop', Rp.ledgeX1 + 0.5, Rp.y1 - 1.8, 1.0, 2.6, st());
    const ly = x => Rp.y1 - Rp.tilt * (x - Rp.x1) / (Rp.ledgeX1 - Rp.x1);
    const B0 = P.boulder, ch = P.chock, cx = Rp.x1 + 0.2 + ch.w / 2;
    g.box('chock', cx, ly(cx) - ch.h / 2, ch.w, ch.h, { kind: 'chock', density: 0.8, art: { hp: ch.hp } });
    const bxp = cx + ch.w / 2 + B0.r + 0.05;
    g.ball('boulder', bxp, ly(bxp) - B0.r - 0.05, B0.r, { mat: 'rock', kind: 'boulder', density: B0.density });
  },
  won: g => { const b = g.byName.gem; return !b.isActive() || b.getPosition().y > C.P.room.floorY + 1.4; },
};
CC.levels.C = C;

if (typeof module !== 'undefined') module.exports = CC.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Core Cracker, Milestone 25 (Moderate): The Broken Crossing.
   Right: the gem waits on a terrace behind a timber door. Below it the hill runs down to the old drawbridge, which stands
   on the far lip of a ravine, leaning back over it; a long rope from its top to a timber post at the back of the
   terrace holds it up. Its planks are rotten.
   Middle: the ravine. Anything heavy that falls in stays there and fills it.
   Left: the old span, a long timber plank on a stiff hinge, stands upright on the near lip; pushed over, it falls
   across the ravine (or, pushed the other way, onto the causeway). The causeway runs down to the collection basin, sunk into the table.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { FLOOR, pl, V } = CC, { D2R, st, line } = K;
const L = {
  id: 'M25-crossing', title: 'The Broken Crossing', goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 10,
  stars: { three: 4, two: 6 },
  P: { basin: { x0: 5.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       causeway: { y0: 18.3 },
       ravine: { x0: 17.0, x1: 21.0, bottom: 18.6, yL: 16.8, yR: 16.0 },
       hill: { x1: 26.4, y1: 14.0 },
       terrace: { x1: 34.5, yR: 13.2 },
       gate: { x: 26.7, w: 0.4, h: 4.2, hp: 70 },
       span: { len: 4.9, t: 0.18, lean: 0, density: 2.0, hp: 140, brake: 25 },
       bridge: { len: 4.45, t: 0.35, lean: 7, density: 3.0, hp: 40 },
       post: { x: 33.3, w: 0.5, top: 9.0, hp: 140 } },
  build(g) {
    const P = this.P, Bs = P.basin, Cw = P.causeway, Rv = P.ravine;
    K.base(g, Bs);
    K.slope(g, 'causeway', Bs.x1, Cw.y0, Rv.x0, Rv.yL, { group: -7 });
    g.box('ravineFloor', (Rv.x0 + Rv.x1) / 2, (Rv.bottom + FLOOR) / 2, Rv.x1 - Rv.x0, FLOOR - Rv.bottom, st({ group: -7 }));
    K.slope(g, 'hill', Rv.x1, Rv.yR, P.hill.x1, P.hill.y1, { group: -7 });
    // the old span: a long timber plank hinged on the near lip, standing up and leaning back toward the basin.
    // Pushed past upright it falls across the ravine; it can only fall that way.
    const Sp = P.span, sa = Sp.lean * D2R, sx = Rv.x0 + 0.05, sy = Rv.yL + Sp.t / 2;
    const span = g.box('span', sx - Math.sin(sa) * Sp.len / 2, sy - Math.cos(sa) * Sp.len / 2, Sp.t, Sp.len, { kind: 'bridge', density: Sp.density, angle: -sa, art: { hp: Sp.hp } });
    g.hinge(g.byName.causeway, span, [sx, sy], { enableLimit: true, lowerAngle: -100 * D2R, upperAngle: 100 * D2R, enableMotor: true, motorSpeed: 0, maxMotorTorque: Sp.brake });   // a stiff old hinge
    // the drawbridge, hinged on the far lip and leaning back over the ravine, held by a rope to the post
    const Br = P.bridge, la = Br.lean * D2R, hx = Rv.x1 - 0.1, hy = Rv.yR + Br.t / 2;
    const bridge = g.box('bridge', hx - Math.sin(la) * Br.len / 2, hy - Math.cos(la) * Br.len / 2, Br.t, Br.len, { kind: 'bridge', density: Br.density, angle: -la, group: -7, art: { hp: Br.hp } });
    g.hinge(g.byName.hill, bridge, [hx, hy], { enableLimit: true, lowerAngle: -95 * D2R + la, upperAngle: 10 * D2R });
    const hl = line(Rv.x1, Rv.yR, P.hill.x1, P.hill.y1), Tr = P.terrace, tl = line(P.hill.x1, P.hill.y1, Tr.x1, Tr.yR);
    g.poly('terrace', 0, 0, [[P.hill.x1, FLOOR], [P.hill.x1, P.hill.y1], [Tr.x1, Tr.yR], [Tr.x1, FLOOR]], st());
    // the gem's door: a tall timber door on the terrace edge
    const Gt = P.gate; g.box('gate', Gt.x, tl(Gt.x) - Gt.h / 2 + 0.1, Gt.w, Gt.h, { static: true, kind: 'gate', mat: 'wood', art: { hp: Gt.hp } });
    g.ball('gem', Gt.x + Gt.w / 2 + 0.62, tl(Gt.x + 0.8) - 0.63, 0.6, { mat: 'gem', kind: 'gem' });
    // the rope post at the back of the terrace
    const Po = P.post, foot = tl(Po.x) + 0.3;
    const post = g.box('post', Po.x, (Po.top + foot) / 2, Po.w, foot - Po.top, { static: true, kind: 'post', mat: 'wood', art: { hp: Po.hp } });
    const top = bridge.getWorldPoint(V(0, -Br.len / 2 + 0.1)), pt = V(Po.x - Po.w / 2, Po.top + 0.3);
    const j = g.world.createJoint(pl.RopeJoint({ maxLength: Math.hypot(pt.x - top.x, pt.y - top.y) - 0.05, localAnchorA: bridge.getLocalPoint(top), localAnchorB: post.getLocalPoint(pt) }, bridge, post));
    g.ropes.push(j);
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), R = L.P.ravine;
    if (!gm.isActive()) return 'The gem left the crossing.';
    if (p.x > R.x0 && p.x < R.x1 && p.y > R.yL + 0.5) return 'The gem fell into the ravine.';
    if (p.y > FLOOR - 1.3 && p.x < L.P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  },
  dev: {
    zone(x, y, g) { const B = L.P.basin, R = L.P.ravine;
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > R.x0 && x < R.x1 && y > R.yR + 0.2) return 'ravine';
      if (x > B.x1 && x <= R.x0) return 'causeway';
      if (x >= R.x1) return 'hill';
      return 'other'; },
    movers: [], parts: ['bridge', 'post', 'span', 'gate'], angles: ['bridge', 'span'], useful: [], fine: [],
    facts(g, f) { const b = g.byName.bridge, s = g.byName.span; if (b.isActive() && b.getAngle() / D2R < -60) f.bridgeDown = 1; if (s.isActive() && s.getAngle() / D2R > 60) f.spanDown = 1; },
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

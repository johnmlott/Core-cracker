/* Core Cracker, Milestone 25 (Super Hard): The King's Balance.
   Two counterweight systems share the same stones.
   Right: the gem waits on a terrace behind a gate that can sink into a slot. The King's crane stands behind it: its
   counterweight holds the long arm up; an iron rod hangs from the long arm to the gate; a bucket hangs near the arm's
   end. Over the bucket a timber ledge carries two stones, each kept from rolling toward the ledge's open end by its
   own chock.
   Middle: the hill runs down to a ravine. The drawbridge stands on the far lip, leaning back toward the hill, with a
   timber basket on its ravine side: enough weight in the basket tips it across the ravine.
   Left: two more stones rest on the causeway against a timber curb, in the way of the collection basin.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { FLOOR, V } = CC, { D2R, st, line } = K;
const L = {
  id: 'M25-kings', title: "The King's Balance", goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 12,
  stars: { three: 6, two: 8 },
  P: { basin: { x0: 5.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       causeway: { y0: 18.3 },
       ravine: { x0: 17.0, x1: 21.0, bottom: 19.0, yL: 17.3, yR: 16.0 },
       hill: { x1: 26.8, drop: 0.25 },
       terrace: { x0: 27.25, x1: 34.5, yL: 14.0, yR: 13.0 },
       slot: { depth: 3.4 },
       gate: { t: 0.3, up: 1.3, below: 1.5, sink: 1.33, density: 1.5, hp: 140 },
       crane: { x: 31.0, py: 10.3, left: 7.1, right: 2.8, t: 0.35, density: 0.6, counter: 50, damping: 6, bucket: [3.6, 6.9], bucketH: 1.2, tilt: 12, rodAt: 3.3 },
       ledge: { x0: 22.6, x1: 30.65, top: 6.0, drop: 0.1, t: 0.8, hp: 30, group: -3 },
       stoneA: { r: 0.85, density: 6.0, x: 26.5 },
       stoneB: { r: 0.85, density: 6.0 },
       chock: { w: 0.45, h: 0.9, hp: 15 },
       mid: { r: 0.8, density: 3.0, friction: 0.7, x1: 13.8 },
       curb: { w: 0.45, h: 2.2, hp: 40 },
       bridge: { len: 4.45, t: 0.35, lean: 24, density: 5.0, hp: 70, basket: { at: 1.6, w: 1.8, h: 0.8 } } },
  build(g) {
    const P = this.P, Bs = P.basin, Rv = P.ravine, Tr = P.terrace;
    K.base(g, Bs);
    K.slope(g, 'causeway', Bs.x1, P.causeway.y0, Rv.x0, Rv.yL, { group: -7 });
    g.box('sill', Rv.x0 - 0.7, Rv.yL + 0.1, 0.6, 0.4, st());
    g.box('ravineFloor', (Rv.x0 + Rv.x1) / 2, (Rv.bottom + FLOOR) / 2, Rv.x1 - Rv.x0, FLOOR - Rv.bottom, st({ group: -7 }));
    K.slope(g, 'hill', Rv.x1, Rv.yR, P.hill.x1, Tr.yL + P.hill.drop, { group: -7 });
    g.poly('terrace', 0, 0, [[Tr.x0, FLOOR], [Tr.x0, Tr.yL], [Tr.x1, Tr.yR], [Tr.x1, FLOOR]], st({ group: -3 }));
    g.box('slotFloor', (P.hill.x1 + Tr.x0) / 2, Tr.yL + P.slot.depth + 0.5, Tr.x0 - P.hill.x1, 1, st());
    const gx = K.crane(g, Object.assign({ postFoot: Tr.yR }, P.crane), P.gate, g.byName.terrace, P.ledge.top, Tr.yL);
    const ty = line(Tr.x0, Tr.yL, Tr.x1, Tr.yR);
    g.ball('gem', gx + P.gate.t / 2 + 0.63, ty(gx + 0.8) - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    // the ledge with two stones: A over the bucket, B beside it, the chock at the open end
    const A = P.stoneA, Ck = P.chock, xa = A.x - A.r - Ck.w / 2 - 0.02, B = Object.assign({ x: xa - Ck.w / 2 - P.stoneB.r - 0.02 }, P.stoneB);
    K.ledge(g, P.ledge, A, null, ['ledge', 'stoneA']);
    const ly = line(P.ledge.x0, P.ledge.top + P.ledge.drop, P.ledge.x1, P.ledge.top);
    const sb = g.ball('stoneB', B.x, ly(B.x) - B.r - 0.01, B.r, { mat: 'rock', kind: 'boulder', density: B.density }); sb.getFixtureList().setFriction(0.7);
    const k1 = B.x - B.r - Ck.w / 2 - 0.02;
    g.box('chock', k1, ly(k1) - Ck.h / 2 + 0.05, Ck.w, Ck.h, { static: true, kind: 'chock', art: { hp: Ck.hp } });
    g.box('chockA', xa, ly(xa) - Ck.h / 2 + 0.05, Ck.w, Ck.h, { static: true, kind: 'chock', art: { hp: Ck.hp } });
    // the causeway stones and their curb
    const M = P.mid, Cb = P.curb, cy = line(Bs.x1, P.causeway.y0, Rv.x0, Rv.yL), cth = Math.atan((P.causeway.y0 - Rv.yL) / (Rv.x0 - Bs.x1));
    for (const [n, x] of [['stone1', M.x1], ['stone2', M.x1 + 2 * M.r + 0.02]]) {
      const s = g.ball(n, x, cy(x) - M.r / Math.cos(cth) - 0.01, M.r, { mat: 'rock', kind: 'boulder', density: M.density }); s.getFixtureList().setFriction(M.friction);
    }
    const cbx = M.x1 - M.r - Cb.w / 2 - 0.05;
    g.box('curb', cbx, cy(cbx) - Cb.h / 2 + 0.15, Cb.w, Cb.h, { static: true, kind: 'chock', mat: 'wood', art: { hp: Cb.hp } });
    // the drawbridge with its basket (as in The Stone Orchard)
    const Br = P.bridge, la = Br.lean * D2R, hx = Rv.x1 - 0.1, hyb = Rv.yR + Br.t / 2, Bk = Br.basket;
    const bc = V(hx + Math.sin(la) * Br.len / 2, hyb - Math.cos(la) * Br.len / 2), by = -Br.len / 2 + Bk.at;
    g.addShapes('bridge', { x: bc.x, y: bc.y, angle: la, density: Br.density, kind: 'drawbridge', group: -7, art: { hp: Br.hp, w: Br.t, h: Br.len } }, [
      [Br.t, Br.len, 0, 0], [Bk.w, 0.16, -Br.t / 2 - Bk.w / 2, by], [0.16, Bk.h, -Br.t / 2 - Bk.w + 0.08, by - Bk.h / 2 + 0.08]]);
    g.hinge(g.byName.hill, g.byName.bridge, [hx, hyb], { enableLimit: true, lowerAngle: -95 * D2R - la, upperAngle: 0 });
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), R = L.P.ravine;
    if (!gm.isActive()) return 'The gem left the kingdom.';
    if (p.x > R.x0 && p.x < R.x1 && p.y > Math.max(R.yL, R.yR) + 0.5) return 'The gem fell into the ravine.';
    if (p.y > FLOOR - 1.3 && p.x < L.P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  },
  dev: {
    zone(x, y, g) {
      const Cr = L.P.crane, lp = g.byName.crane.getLocalPoint(V(x, y)), B = L.P.basin, R = L.P.ravine;
      if (lp.x < -Cr.bucket[0] && lp.x > -Cr.bucket[1] && lp.y < 0 && lp.y > -Cr.bucketH - 1.5) return 'bucket';
      const br = g.byName.bridge, bp = br.getLocalPoint(V(x, y)), Bk = L.P.bridge.basket, by = -L.P.bridge.len / 2 + Bk.at;
      if (br.isActive() && bp.x < -0.1 && bp.x > -0.2 - Bk.w && bp.y < by && bp.y > by - Bk.h - 0.6) return 'basket';
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > R.x0 && x < R.x1 && y > 16.2) return 'ravine';
      if (x > B.x1 && x <= R.x0 && y > 14) return 'causeway';
      if (x >= R.x1 && x < L.P.terrace.x0 && y > 12) return 'hill';
      if (y < 6) return 'ledge';
      return 'other';
    },
    movers: ['stoneA', 'stoneB', 'stone1', 'stone2'], parts: ['gate', 'ledge', 'chock', 'chockA', 'curb', 'bridge'], angles: ['crane', 'bridge'], useful: ['bucket', 'basket'], fine: ['crane', 'bridge'],
    facts(g, f) { const b = g.byName.bridge; if (b.isActive() && b.getAngle() / D2R < -45) f.bridgeDown = 1;
      if (g.byName.crane.getAngle() < 0) f.craneTipped = 1; if (g.byName.gate.isActive() && g.byName.gate.getPosition().y > 15.0) f.gateOpen = 1; },
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

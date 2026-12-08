/* Core Cracker, Milestone 25 (Normal): The Mill Gate.
   Right: the gem waits on a stone terrace behind a wooden gate that can sink into a slot. A crane stands behind the
   gem: its counterweight holds the long arm up, an iron rod hangs from the long arm to the gate, and a bucket hangs
   near the long arm's end. Above the bucket a timber ledge carries the millstone, kept from rolling off the ledge's
   open end by a chock.
   Left: the slope runs down to the collection basin, sunk into the table. Halfway down stands the sluice board, a heavy
   timber board hinged at its foot, leaning back up the slope. It blocks the gem; it can only fall downhill.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { FLOOR, V } = CC, { D2R, st, line } = K;
const L = {
  id: 'M25-mill', title: 'The Mill Gate', goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 8,
  stars: { three: 3, two: 5 },
  P: { basin: { x0: 5.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       slope: { y0: 18.3, xm: 21.0, ym: 16.0 },
       hill: { x1: 26.8, drop: 0.25 },
       terrace: { x0: 27.25, x1: 34.5, yL: 14.0, yR: 13.0 },
       slot: { depth: 3.4 },
       gate: { t: 0.3, up: 1.3, below: 1.5, sink: 1.33, density: 1.5, hp: 70 },
       crane: { x: 31.0, py: 10.3, left: 6.8, right: 2.8, t: 0.35, density: 0.6, counter: 12, damping: 6, bucket: [3.9, 6.0], bucketH: 1.2, tilt: 12, rodAt: 4.0 },
       ledge: { x0: 23.5, x1: 30.65, top: 6.0, drop: 0.1, t: 0.8, hp: 30, group: -3 },
       big: { r: 1.0, density: 7.0, x: 26.1 },
       chock: { w: 0.45, h: 0.9, hp: 15 },
       board: { x: 16.0, w: 0.4, h: 2.8, lean: 24, density: 9, hp: 105 } },
  build(g) {
    const P = this.P, Bs = P.basin, Sl = P.slope, Tr = P.terrace;
    K.base(g, Bs);
    K.slope(g, 'causeway', Bs.x1, Sl.y0, Sl.xm, Sl.ym);
    K.slope(g, 'hill', Sl.xm, Sl.ym, P.hill.x1, Tr.yL + P.hill.drop);
    g.poly('terrace', 0, 0, [[Tr.x0, FLOOR], [Tr.x0, Tr.yL], [Tr.x1, Tr.yR], [Tr.x1, FLOOR]], st({ group: -3 }));
    g.box('slotFloor', (P.hill.x1 + Tr.x0) / 2, Tr.yL + P.slot.depth + 0.5, Tr.x0 - P.hill.x1, 1, st());
    const gx = K.crane(g, Object.assign({ postFoot: Tr.yR }, P.crane), P.gate, g.byName.terrace, P.ledge.top, Tr.yL);
    const ty = line(Tr.x0, Tr.yL, Tr.x1, Tr.yR);
    g.ball('gem', gx + P.gate.t / 2 + 0.63, ty(gx + 0.8) - 0.62, 0.6, { mat: 'gem', kind: 'gem' });
    K.ledge(g, P.ledge, P.big, P.chock);
    // the sluice board: hinged at its foot on the slope, leaning back uphill; it can fall only downhill (left)
    const Bd = P.board, cy = line(Bs.x1, Sl.y0, Sl.xm, Sl.ym), fy = cy(Bd.x) - 0.05, la = Bd.lean * D2R;
    const board = g.box('board', Bd.x + Math.sin(la) * Bd.h / 2, fy - Math.cos(la) * Bd.h / 2, Bd.w, Bd.h, { kind: 'bridge', density: Bd.density, angle: la, art: { hp: Bd.hp } });
    g.hinge(g.byName.causeway, board, [Bd.x, fy], { enableLimit: true, lowerAngle: -100 * D2R - la, upperAngle: 0 });
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition();
    if (!gm.isActive()) return 'The gem left the mill.';
    if (p.y > FLOOR - 1.3 && p.x < L.P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  },
  // developer-only: named places, used by the strategy explorer and tests (never by the player page)
  dev: {
    zone(x, y, g) {
      const Cr = L.P.crane, lp = g.byName.crane.getLocalPoint(V(x, y)), B = L.P.basin;
      if (lp.x < -Cr.bucket[0] && lp.x > -Cr.bucket[1] && lp.y < 0 && lp.y > -Cr.bucketH - 1.5) return 'bucket';
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > B.x1 && x < L.P.board.x) return 'below board';
      if (x >= L.P.board.x && x < L.P.terrace.x0) return 'slope';
      if (x >= L.P.terrace.x0 && y > 10.6) return 'terrace';
      return 'other';
    },
    movers: ['big'], parts: ['gate', 'board', 'ledge', 'chock'], angles: ['board', 'crane'], useful: ['bucket'], fine: ['crane'],
    facts(g, f) { if (g.byName.board.isActive() && g.byName.board.getAngle() / D2R < -45) f.boardDown = 1;
      if (g.byName.crane.getAngle() < 0) f.craneTipped = 1; if (g.byName.gate.isActive() && g.byName.gate.getPosition().y > 15.0) f.gateOpen = 1; },
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

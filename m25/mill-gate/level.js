/* Core Cracker, Milestone 25 (Normal): The Mill Gate (variety correction, v2).
   One movable weight and one decision: where should it go?
   Middle: an iron weight sits on a short timber shelf. The shelf is hinged at its right end to a stone crest and held
   level at its left end by a timber prop.
     - Knock the prop out and the shelf swings down: the weight drops straight into the mill bucket hanging beneath
       it. The bucket's chain runs up over two wheels to the sluice gate, so when the bucket sinks the gate rises.
     - Strike the weight itself and it is driven off the shelf the other way, over the crest and down the long right
       slope, to land on the far end of the tipping floor the gem is sitting on.
   Right: the gem sits under a stone hood on the near end of that tipping floor, behind the sluice gate. Through the
   gate, the mill floor leads left. Off the tipping floor's far end, the gem drops to the lower race. Both ways run down
   to the collection basin, sunk into the table.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { FLOOR, pl, V } = CC, { D2R, st } = K;
const L = {
  id: 'M25-mill', title: 'The Mill Gate', goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 8,
  stars: { three: 2, two: 4 },
  P: { basin: { x0: 11.0, x1: 15.8, pit: 20.4, lip: 18.2, wall: 0.4 },
       race: { y0: 18.3, x1: 35.6, y1: 15.6 },                           // the lower race, from the basin rim up to the far wall
       floor: { x0: 25.2, y0: 13.4, x1: 29.05, y1: 12.12, t: 0.5 },      // the mill floor, out through the gate
       pocket: { y: 12.0, hood: 30.9 },
       tray: { x0: 29.07, x1: 33.5, pivot: 30.6, t: 0.3, density: 1.0, tilt: 1.5, drop: 40, counter: 15.0, damping: 12 },
       wallHi: { x: 34.0, y0: 6.8, y1: 11.0 }, wallLo: { x: 35.85, y0: 10.5 },
       gate: { w: 0.4, h: 1.9, density: 8, rise: 1.9 },
       shelf: { x0: 18.3, x1: 21.1, y: 8.0, t: 0.3, density: 1.0, wx: 20.1, tilt: 1.5 },
       crest: { x1: 22.1 },
       slope: { x1: 31.4, y1: 9.3, t: 0.6 },
       weight: { r: 0.7, density: 6 },
       prop: { x: 18.5, w: 0.45, foot: 10.2, hp: 30 },
       bucket: { x: 20.0, y: 11.6, w: 1.6, h: 1.1, density: 0.5 },
       wheels: { y: 1.6 } },
  build(g) {
    const P = this.P, Bs = P.basin, R = P.race, Fl = P.floor, Pk = P.pocket, Sh = P.shelf;
    K.base(g, Bs);
    K.slope(g, 'race', Bs.x1, R.y0, R.x1, R.y1);
    g.poly('millFloor', 0, 0, [[Fl.x0, Fl.y0 + Fl.t], [Fl.x0, Fl.y0], [Fl.x1, Fl.y1], [Fl.x1, Fl.y1 + Fl.t]], st());
    // the pocket: the gem sits under a stone hood on the near end of the tipping floor, a timber tray balanced on a
    // pivot. An iron counter-block under the near end keeps it resting level; enough weight on the open far end tips
    // it, and whatever is on it runs off the far end and drops to the lower race. A wall above the far end catches
    // whatever comes down the slope.
    const Tr = P.tray, tlen = Tr.x1 - Tr.x0, tcx = (Tr.x0 + Tr.x1) / 2, ta = -Tr.tilt * D2R;
    const tray = g.addShapes('tray', { x: tcx, y: Pk.y + Tr.t / 2, angle: ta, density: Tr.density, kind: 'drawbridge', angularDamping: Tr.damping }, [[tlen, Tr.t, 0, 0]]);
    g.box('counter', Tr.x0 + 0.45, Pk.y + Tr.t + 0.4, 0.62, 0.42, { mat: 'iron', kind: 'ballast', density: Tr.counter / 0.26 });
    g.weld(g.byName.counter, tray, [Tr.x0 + 0.45, Pk.y + Tr.t + 0.4], 1e9, 'counter');
    g.hinge(g.byName.millFloor, tray, [Tr.pivot, Pk.y + Tr.t / 2], { enableLimit: true, lowerAngle: 0, upperAngle: Tr.drop * D2R });
    g.box('hood', (Tr.x0 + Pk.hood) / 2 + 0.1, Pk.y - 1.62 - 0.25, Pk.hood - Tr.x0 + 0.2, 0.5, st());
    const Wh = P.wallHi, Wl = P.wallLo;
    g.box('wallHi', Wh.x + 0.25, (Wh.y0 + Wh.y1) / 2, 0.5, Wh.y1 - Wh.y0, st());
    g.box('wallLo', Wl.x + 0.25, (Wl.y0 + R.y1 + 0.3) / 2, 0.5, R.y1 + 0.3 - Wl.y0, st());
    // the sluice gate: slides up in its frame; a chain runs from its top over two wheels to the mill bucket
    const Gt = P.gate, gx = Fl.x1 - Gt.w / 2 - 0.02, gy = Pk.y - Gt.h / 2;
    const gate = g.box('gate', gx, gy, Gt.w, Gt.h, { kind: 'gate', density: Gt.density, group: -4 });   // it rises into a slot in the slope
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -Gt.rise, upperTranslation: 0 }, g.byName.millFloor, gate, V(gx, gy), V(0, 1)));
    const Bk = P.bucket;
    const bucket = g.addShapes('bucket', { x: Bk.x, y: Bk.y, density: Bk.density, kind: 'pail' },
      [[Bk.w, 0.18, 0, Bk.h / 2 - 0.09], [0.15, Bk.h, -Bk.w / 2 + 0.075, 0], [0.15, Bk.h, Bk.w / 2 - 0.075, 0]]);
    bucket.setFixedRotation(true);   // it rides in a guide
    const top = V(Bk.x, Bk.y - Bk.h / 2), gtop = V(gx, gy - Gt.h / 2);
    g.pulleys.push(g.world.createJoint(pl.PulleyJoint({ collideConnected: false }, bucket, gate, V(Bk.x, P.wheels.y), V(gx, P.wheels.y), top, gtop, 1)));
    // the crest and the long slope down to the pocket
    const Cr = P.crest, Sl = P.slope;
    g.box('crest', (Sh.x1 + Cr.x1) / 2, Sh.y + Sl.t / 2, Cr.x1 - Sh.x1, Sl.t, st());
    g.poly('slope', 0, 0, [[Cr.x1, Sh.y + Sl.t], [Cr.x1, Sh.y], [Sl.x1, Sl.y1], [Sl.x1, Sl.y1 + Sl.t]], st({ group: -4 }));
    // the shelf: timber, hinged to the crest at its right end, propped level at its left end; the weight sits on it
    const scx = (Sh.x0 + Sh.x1) / 2, wx = Sh.wx - scx, lip = [0.1, 0.16];   // the shelf leans gently left: a cleat keeps the weight on it
    const sa = -Sh.tilt * D2R, slen = Sh.x1 - Sh.x0, shelf = g.addShapes('shelf', { x: Sh.x1 - slen / 2 * Math.cos(sa), y: Sh.y + Sh.t / 2 - slen / 2 * Math.sin(sa), angle: sa, density: Sh.density, kind: 'drawbridge' },
      [[slen, Sh.t, 0, 0], [lip[0], lip[1], wx - 0.73, -Sh.t / 2 - lip[1] / 2]]);
    g.hinge(g.byName.crest, shelf, [Sh.x1, Sh.y + Sh.t / 2], { enableLimit: true, lowerAngle: -75 * D2R, upperAngle: 0 });
    const Pp = P.prop;
    g.box('propFoot', Pp.x, Pp.foot + 0.3, 0.6, 0.6, st());
    const ptop = shelf.getWorldPoint(V(Pp.x - shelf.getPosition().x, Sh.t / 2)).y + 0.005;
    g.box('prop', Pp.x, (ptop + Pp.foot) / 2, Pp.w, Pp.foot - ptop, { static: true, kind: 'post', mat: 'wood', art: { hp: Pp.hp } });
    const W = P.weight;
    g.ball('weight', Sh.wx, Sh.y - W.r + 0.02, W.r, { mat: 'iron', kind: 'weight', density: W.density });
    // the gem, against the gate
    g.ball('gem', gx + Gt.w / 2 + 0.62, Pk.y - 0.64, 0.6, { mat: 'gem', kind: 'gem' });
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
    zone(x, y, g) { const P = L.P, B = P.basin, bk = g.byName.bucket.getPosition();
      if (Math.abs(x - bk.x) < P.bucket.w / 2 && y < bk.y + P.bucket.h / 2 && y > bk.y - P.bucket.h / 2 - 0.4) return 'bucket';
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > P.tray.x0 && x < P.tray.x1 + 0.4 && y < P.pocket.y + 0.6 && y > P.pocket.y - 2.6) return 'tray';
      if (x > B.x1 && x < P.race.x1 && y > 13.0) return 'race';
      if (y < P.shelf.y + 0.2 && x > P.shelf.x0 && x < P.crest.x1) return 'shelf';
      if (y < 11 && x >= P.crest.x1 && x < P.slope.x1) return 'slope';
      return 'other'; },
    movers: ['weight'], parts: ['prop'], angles: ['tray', 'shelf'], useful: ['bucket', 'tray'], fine: [],
    facts(g, f) { if (g.byName.tray.getAngle() / D2R > 20) f.trayTipped = 1;
      if (g.byName.gate.getPosition().y < L.P.pocket.y - L.P.gate.h / 2 - 1.2) f.gateUp = 1; },
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

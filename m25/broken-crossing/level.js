/* Core Cracker, Milestone 25 (Moderate): The Broken Crossing (variety correction, v2).
   A wide ravine splits the board. In the middle of it stands an old stone pier.
   Right: the gem rests on a raised timber platform, hinged at its far end to the cliff and propped up at its near end
   by a single timber prop. Take the prop away and the platform's near end drops to the cliff edge: it becomes a ramp,
   and the gem rolls down it toward the ravine.
   Two tall timber leaves stand upright on stiff old hinges: one on the near lip of the ravine, one on top of the pier.
   Pushed over, each falls toward the cliff and lies across one half of the ravine.
   Left: the causeway runs down to the collection basin, sunk into the table.
   There are no weights, gates or counterweights here: the puzzle is changing the shape of the crossing itself.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { FLOOR, V } = CC, { D2R, st } = K;
const L = {
  id: 'M25-crossing', title: 'The Broken Crossing', goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 10,
  stars: { three: 3, two: 5 },
  P: { basin: { x0: 5.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       near: { x: 14.4, y: 15.0 },                  // the near lip of the ravine (top of the causeway)
       pier: { x0: 19.4, x1: 21.2, top: 13.6, fall: 0.3 },   // the pier's worn top slopes toward the near lip
       cliff: { x: 26.0, y: 12.0 },                  // the far lip; the cliff top runs flat to the right edge
       leafA: { len: 5.15, t: 0.32, density: 1.6, brake: 30, rest: 76 },
       leafB: { len: 6.0, t: 0.32, density: 1.4, brake: 30, rest: 100 },
       deck: { x0: 26.6, x1: 31.6, y: 9.3, t: 0.3, density: 1.2, tilt: 2.5 },
       prop: { x: 27.1, w: 0.45, hp: 30 } },
  build(g) {
    const P = this.P, Bs = P.basin, N = P.near, Pr = P.pier, C = P.cliff;
    K.base(g, Bs);
    K.slope(g, 'causeway', Bs.x1, 18.3, N.x, N.y);
    g.poly('pier', 0, 0, [[Pr.x0, FLOOR], [Pr.x0, Pr.top + Pr.fall], [Pr.x1, Pr.top], [Pr.x1, FLOOR]], st());
    g.box('cliff', (C.x + 40.5) / 2, (C.y + FLOOR) / 2, 40.5 - C.x, FLOOR - C.y, st());
    // the two leaves: tall planks standing upright on stiff hinges; they can fall only toward the cliff
    const leaf = (name, Lf, hx, hy, base) => {
      const b = g.box(name, hx, hy - Lf.len / 2, Lf.t, Lf.len, { kind: 'leg', density: Lf.density });
      g.hinge(base, b, [hx, hy], { enableLimit: true, lowerAngle: 0, upperAngle: Lf.rest * D2R, enableMotor: true, motorSpeed: 0, maxMotorTorque: Lf.brake });
      return b;
    };
    g.box('corbel', Pr.x0 - 0.2, Pr.top + Pr.fall + 0.45, 0.4, 0.5, st());   // a stone corbel on the pier's face: leaf A lands on it
    leaf('leafA', P.leafA, N.x - P.leafA.t / 2, N.y, g.byName.causeway);
    leaf('leafB', P.leafB, Pr.x1 - P.leafB.t / 2, Pr.top, g.byName.pier);
    // the gem's platform: hinged at its far end to the cliff, propped at its near end, tipped slightly toward the hinge
    const Dk = P.deck, ta = Dk.tilt * D2R, len = Dk.x1 - Dk.x0, cx = (Dk.x0 + Dk.x1) / 2;
    const deck = g.addShapes('deck', { x: cx, y: Dk.y, angle: ta, density: Dk.density, kind: 'drawbridge', group: -5 },
      [[len, Dk.t, 0, 0], [0.25, 0.5, len / 2 - 0.125, -Dk.t / 2 - 0.25]]);           // a timber stop at the hinge end
    const hp = deck.getWorldPoint(V(len / 2, Dk.t / 2));
    g.box('hingeBlock', hp.x + 0.35, hp.y - 0.2, 0.7, 0.9, st({ group: -5 }));
    g.box('hingeWall', hp.x + 0.35, (hp.y + C.y) / 2 + 0.25, 0.7, C.y - hp.y - 0.5, st({ group: -5 }));
    g.hinge(g.byName.hingeBlock, deck, [hp.x, hp.y], { enableLimit: true, lowerAngle: -40 * D2R, upperAngle: 0 });
    const Pp = P.prop, under = deck.getWorldPoint(V(Pp.x - cx, Dk.t / 2));
    g.box('prop', Pp.x, (under.y + C.y) / 2, Pp.w, C.y - under.y, { static: true, kind: 'post', mat: 'wood', art: { hp: Pp.hp } });
    const gp = deck.getWorldPoint(V(len / 2 - 0.25 - 0.62, -Dk.t / 2 - 0.61));
    g.ball('gem', gp.x, gp.y, 0.6, { mat: 'gem', kind: 'gem' });
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), P = L.P;
    if (!gm.isActive()) return 'The gem left the crossing.';
    if (p.x > P.near.x && p.x < P.cliff.x && p.y > P.pier.top + 1.2 && !(p.x > P.pier.x0 && p.x < P.pier.x1 && p.y < P.pier.top)) return 'The gem fell into the ravine.';
    if (p.y > FLOOR - 1.3 && p.x < P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  },
  dev: {
    zone(x, y, g) { const B = L.P.basin, P = L.P;
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > P.near.x && x < P.cliff.x && y > P.pier.top + 0.5) return 'ravine';
      if (x > B.x1 && x <= P.near.x) return 'causeway';
      if (x >= P.pier.x0 && x <= P.pier.x1) return 'pier';
      if (x >= P.cliff.x) return 'cliff';
      return 'other'; },
    movers: [], parts: ['prop'], angles: ['leafA', 'leafB', 'deck'], useful: [], fine: [],
    facts(g, f) { const a = n => g.byName[n].getAngle() / D2R;
      if (a('leafA') > 60) f.leafA = 1; if (a('leafB') > 60) f.leafB = 1; if (a('deck') < -15) f.deckDown = 1; },
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

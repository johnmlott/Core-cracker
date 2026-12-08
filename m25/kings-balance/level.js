/* Core Cracker, Milestone 25 (Super Hard): The King's Balance (variety correction, v2).
   Two balance beams, and one heavy weight that both of them are holding.
   Left: the gem waits on a stone ledge behind a gate. The gate hangs from the left arm of the Gate Balance by an iron
   rod; a pan sits on its right arm. Weight in the pan lifts the gate.
   Middle: a ravine. The drawbridge is hinged on the far lip and stands raised, leaning back over the ravine; its chain
   runs up to the right arm of the Bridge Balance, which also carries a pan. Weight in that pan lets the chain out and
   the bridge comes down across the ravine. An iron counterweight on the Bridge Balance's left arm holds it up.
   Between the two balances hangs the King's weight, on two chains: one to the end of the Gate Balance's right arm
   (where it helps lift the gate) and one to the end of the Bridge Balance's left arm (where it helps hold the bridge
   up). Each chain hangs from a timber hook. Break a hook and the whole weight swings onto the other balance.
   Cannonballs that land in a pan stay there and count as weight.
   Right: past the ravine the slope runs down to the collection basin, sunk into the table.
   Everything is real Planck.js physics; the gem is won when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('../shared/engine.js');
const K = CC.kit || require('../shared/kit.js');
const { W, H, FLOOR, pl, V } = CC, { D2R, st } = K;
const L = {
  id: 'M25-kings', title: "The King's Balance", goal: 'Get the gem into the basin.', quietV: 0.004,
  maxShots: 12,
  stars: { three: 4, two: 6 },
  P: { basin: { x0: 33.2, x1: 38.0, pit: 20.4, lip: 18.2, wall: 0.4 },
       ledge: { x0: 9.0, x1: 13.05, y: 13.4, rise: 0.3 },
       causeway: { x1: 20.0, y1: 14.6 },
       far: { x0: 24.4, y0: 14.75 },
       gate: { x: 12.8, w: 0.4, h: 1.8, density: 6.0, rise: 1.6 },
       A: { px: 15.6, py: 7.0, left: 2.8, right: 5.6, t: 0.3, density: 0.6, pan: [1.9, 4.5], wall: 1.2, lip: 0.4, damping: 2, counter: 14.0, counterAt: 1.6, swing: 31 },
       B: { px: 25.0, py: 8.6, left: 2.4, right: 3.8, t: 0.3, density: 0.6, pan: [1.2, 3.0], wall: 1.2, lip: 0.4, counter: 8.0, counterAt: 1.2, damping: 2, swing: 40 },
       deck: { len: 4.33, t: 0.35, density: 1.25, raised: 62, ropeAt: 1.6 },
       king: { r: 0.5, density: 3.7, drop: 0.5 },
       hook: { w: 0.6, h: 0.95, hp: 30 } },
  build(g) {
    const P = this.P, Bs = P.basin, Lg = P.ledge, Cw = P.causeway, Fr = P.far;
    // the table with the basin sunk into it at the right; its far wall stands at the right edge of the pit
    g.box('tableL', Bs.x0 / 2 - 0.5, FLOOR + 1, Bs.x0 + 1, 2, st({ kind: 'table' }));
    g.box('table', (Bs.x1 + W + 1) / 2, FLOOR + 1, W + 1 - Bs.x1, 2, st({ kind: 'table' }));
    g.box('pitFloor', (Bs.x0 + Bs.x1) / 2, Bs.pit + 0.5, Bs.x1 - Bs.x0, 1, st({ kind: 'table' }));
    g.box('wallL', -0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('wallR', W + 0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('basinR', Bs.x1 + Bs.wall / 2, (Bs.lip + FLOOR) / 2, Bs.wall, FLOOR - Bs.lip, st());
    // the gem's ledge, the causeway to the ravine, and the far slope down to the basin
    g.poly('ledge', 0, 0, [[Lg.x0, FLOOR], [Lg.x0, Lg.y - Lg.rise], [Lg.x1, Lg.y], [Lg.x1, FLOOR]], st());   // falls gently toward the gate
    g.poly('causeway', 0, 0, [[Lg.x1, FLOOR], [Lg.x1, Lg.y], [Cw.x1, Cw.y1], [Cw.x1, FLOOR]], st());
    g.poly('farSlope', 0, 0, [[Fr.x0, FLOOR], [Fr.x0, Fr.y0], [Bs.x0, Bs.lip + 0.05], [Bs.x0, FLOOR]], st());
    // the gate, standing on the end of the ledge, sliding up in a frame
    const Gt = P.gate, gy = Lg.y - Gt.h / 2;
    const gate = g.box('gate', Gt.x, gy, Gt.w, Gt.h, { kind: 'gate', density: Gt.density });
    g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -Gt.rise, upperTranslation: 0 }, g.byName.ledge, gate, V(Gt.x, gy), V(0, 1)));
    gate.setSleepingAllowed(false);
    // a balance: a timber beam on a pivot hung from a stone bracket, with a pan on its right arm and an iron
    // counterweight on its left arm
    const balance = (name, Bl) => {
      const cx = (Bl.right - Bl.left) / 2, len = Bl.left + Bl.right, wt = 0.15, pc = (Bl.pan[0] + Bl.pan[1]) / 2, pw = Bl.pan[1] - Bl.pan[0];
      // the pan is a scoop: a low lip on the near side and a tall back board, so a ball can come in from the side
      const parts = [[len, Bl.t, cx, 0], [wt, Bl.lip, Bl.pan[0] + wt / 2, -Bl.t / 2 - Bl.lip / 2], [wt, Bl.wall, Bl.pan[1] - wt / 2, -Bl.t / 2 - Bl.wall / 2]];
      const b = g.addShapes(name, { x: Bl.px, y: Bl.py, density: Bl.density, kind: 'lever', angularDamping: Bl.damping, group: -6, art: { scoops: [[pc, pw, Bl.wall]] } }, parts);
      g.box(name + 'Bracket', Bl.px, Bl.py - 0.5, 0.7, 0.6, st({ group: -6 }));
      g.hinge(g.byName[name + 'Bracket'], b, [Bl.px, Bl.py], { enableLimit: true, lowerAngle: -3 * D2R, upperAngle: Bl.swing * D2R });
      const cp = V(Bl.px - Bl.counterAt, Bl.py + Bl.t / 2 + 0.3), c = g.box(name + 'Counter', cp.x, cp.y, 0.7, 0.6, { mat: 'iron', kind: 'ballast', density: Bl.counter / 0.42, group: -6 });
      g.weld(c, b, [cp.x, cp.y], 1e9, name + 'Counter');
      b.setSleepingAllowed(false);
      return b;
    };
    const A = P.A, B = P.B, balA = balance('gateBalance', A), balB = balance('bridgeBalance', B);
    // the iron rod from the Gate Balance's left arm down to the gate
    const rodTop = V(A.px - A.left + 0.1, A.py), gateTop = V(Gt.x, Lg.y - Gt.h);
    g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, balA, gate, rodTop, gateTop));
    g.rods = [{ a: balA, la: balA.getLocalPoint(rodTop), b: gate, lb: gate.getLocalPoint(gateTop) }];
    // the drawbridge, hinged on the ravine's far lip and standing raised, leaning back over the ravine; its chain runs up
    // to the end of the Bridge Balance's right arm
    const Dk = P.deck, da = Dk.raised * D2R, hx = Fr.x0, hy = Fr.y0 + Dk.t / 2;
    const deck = g.box('deck', hx - Math.cos(da) * Dk.len / 2, hy - Math.sin(da) * Dk.len / 2, Dk.len, Dk.t, { kind: 'bridge', density: Dk.density, angle: da });
    g.hinge(g.byName.farSlope, deck, [hx, hy], { enableLimit: true, lowerAngle: -Dk.raised * D2R - 1 * D2R, upperAngle: 20 * D2R });
    g.box('corbel', Cw.x1 + 0.2, hy + Dk.t / 2 + 0.2, 0.4, 0.4, st());   // a stone seat for the bridge's end on the near lip
    const dp = deck.getWorldPoint(V(Dk.len / 2 - Dk.ropeAt, -Dk.t / 2)), bp = V(B.px + B.right - 0.1, B.py);
    g.ropes.push(g.world.createJoint(pl.RopeJoint({ maxLength: Math.hypot(dp.x - bp.x, dp.y - bp.y), localAnchorA: deck.getLocalPoint(dp), localAnchorB: balB.getLocalPoint(bp) }, deck, balB)));
    // the King's weight, hanging between the two balances from a timber hook on each
    const Kg = P.king, Hk = P.hook, ha = V(A.px + A.right - 0.3, A.py - A.t / 2 - Hk.h / 2), hb = V(B.px - B.left + 0.3, B.py - B.t / 2 - Hk.h / 2);
    const hookA = g.box('hookA', ha.x, ha.y, Hk.w, Hk.h, { kind: 'cleat', density: 0.6, group: -6, art: { hp: Hk.hp } });
    const hookB = g.box('hookB', hb.x, hb.y, Hk.w, Hk.h, { kind: 'cleat', density: 0.6, group: -6, art: { hp: Hk.hp } });
    g.weld(hookA, balA, [ha.x, ha.y], 1e9, 'hookA'); g.weld(hookB, balB, [hb.x, hb.y], 1e9, 'hookB');
    const ky = Math.max(A.py, B.py) + Kg.drop + Kg.r, king = g.ball('king', (ha.x + hb.x) / 2, ky, Kg.r, { mat: 'iron', kind: 'weight', density: Kg.density, angularDamping: 2, linearDamping: 0.3 });
    for (const [hk, hp] of [[hookA, ha], [hookB, hb]]) {
      const top = V(hp.x, hp.y - Hk.h / 2 + 0.1), kt = V(king.getPosition().x, ky - Kg.r * 0.7);   // a ring at the hook's top
      g.ropes.push(g.world.createJoint(pl.RopeJoint({ maxLength: Math.hypot(kt.x - top.x, kt.y - top.y), localAnchorA: hk.getLocalPoint(top), localAnchorB: king.getLocalPoint(kt) }, hk, king)));
    }
    // the gem, against the gate
    g.ball('gem', Gt.x - Gt.w / 2 - 0.62, Lg.y - 0.64, 0.6, { mat: 'gem', kind: 'gem' }).setSleepingAllowed(false);   // it must notice the gate lifting
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), P = L.P;
    if (!gm.isActive()) return 'The gem left the board.';
    if (p.x > P.causeway.x1 - 0.2 && p.x < P.far.x0 + 0.2 && p.y > P.causeway.y1 + 1.0) return 'The gem fell into the ravine.';
    return '';
  },
  dev: {
    zone(x, y, g) { const P = L.P, B = P.basin;
      const inPan = (name, Bl) => { const lp = g.byName[name].getLocalPoint(V(x, y)); return lp.x > Bl.pan[0] && lp.x < Bl.pan[1] && lp.y < 0 && lp.y > -Bl.wall - 0.8; };
      if (inPan('gateBalance', P.A)) return 'gate pan';
      if (inPan('bridgeBalance', P.B)) return 'bridge pan';
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > P.causeway.x1 && x < P.far.x0 && y > P.causeway.y1 + 0.5) return 'ravine';
      return 'other'; },
    movers: ['king'], parts: ['hookA', 'hookB'], angles: ['gateBalance', 'bridgeBalance', 'deck'], useful: ['gate pan', 'bridge pan'], fine: [],
    facts(g, f) { const a = n => g.byName[n].getAngle() / D2R;
      if (a('deck') < 8) f.bridgeDown = 1; if (g.byName.gate.getPosition().y < L.P.ledge.y - L.P.gate.h / 2 - 1.3) f.gateOpen = 1; },
  }
};
L.won = g => { const gm = g.byName.gem, p = gm.getPosition(), Bs = L.P.basin;
  const inside = gm.isActive() && p.x > Bs.x0 && p.x < Bs.x1 && p.y > FLOOR - 1.4 && gm.getLinearVelocity().length() < 1;
  g.inBasinSteps = inside ? (g.inBasinSteps || 0) + 1 : 0; return g.inBasinSteps >= 10; };
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

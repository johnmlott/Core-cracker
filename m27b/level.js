/* Core Cracker, Milestone 27B: The Timber Viaduct, final experiment (revision of the M27 prototype).
   M27B changes: each pier now stands on ONE wide timber crib in plain view (losing it drops the whole pier, which settles
   against a low stone rim), the far pier sits higher so its crib is hidden behind the near pier until the near pier sinks,
   the near span leans back 7°, and the far span and far bank are shorter so a tipped span never lifts above the bank.
   The gem waits behind a timber gate on the high far bank. Between it and the basin lies a trench with two stone-and-timber
   piers; each pier is a stone pedestal, two timber cribs, a stone block, two timber legs and a long stone span. The spans
   start leaning gently back toward the far bank, so nothing rolls until the player knocks out supports: a lost left
   support tips its span down toward the basin, a lost right support tips it the wrong way, and losing both drops it flat.
   Stone keys (the block's key in the pedestal slot, the span's lugs beside the block) let the pieces drop and tilt but
   not slide away, so collapses are gentle and repeatable. Everything is ordinary Planck physics. */
(function (root) {
'use strict';
const CC = root.CC || require('./shared/engine.js');
const K = CC.kit || require('./shared/kit.js');
const { FLOOR, V } = CC, { D2R, st } = K;
const L = {
  id: 'M27B-viaduct', title: 'The Timber Viaduct', goal: 'Get the gem into the basin.', quietV: 0.01,
  maxShots: 12,
  stars: { three: 4, two: 6 },
  P: { basin: { x0: 4.6, x1: 9.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       near: { x: 15.0, y: 17.4 },                      // the near (left) bank's edge
       far: { x: 28.9, y: 7.2, fall: 0.6 },             // the far (right) bank's edge; it falls gently toward the trench
       // each pier stands on a stone pedestal rising from the trench floor: two timber cribs, a stone block, two timber
       // legs, a long stone span on top
       piers: [{ cx: 18.6, base: 16.4, span: [14.0, 23.2], lean: 7 },
               { cx: 26.0, base: 13.2, span: [23.7, 28.85] }],
       pedestal: { w: 4.4, curb: 0.5, rim: 0.4, rimGap: 0.15 },
       lug: { w: 0.25, h: 1.3, gap: 0.12 }, key: { w: 0.4, gap: 0.1, depth: 0.35 },
       crib: { w: 0.9, h: 2.0, hp: 30, hpBack: 80, density: 0.7, single: 2.0 },
       block: { w: 3.6, h: 1.4, density: 2.4 },
       leg: { w: 0.9, h: 1.4, hp: 30, hpBack: 80, density: 0.7 },
       span: { t: 0.6, density: 2.4, lean: 3 },          // spans start leaning gently back toward the far bank
       gate: { x: 30.1, w: 0.4, h: 1.6, hp: 30 } },
  // developer hook: node-only parameter overrides for layout scans (M27B_P='{"piers":[...]}'); the page never sees it
  build(g) {
    if (typeof process !== 'undefined' && process.env && process.env.M27B_P) Object.assign(this.P, JSON.parse(process.env.M27B_P));
    const P = this.P, Bs = P.basin, N = P.near, F = P.far;
    K.base(g, Bs);
    g.poly('cliff', 0, 0, [[-0.5, FLOOR], [-0.5, CC.CANNON.y + 0.5], [3.3, CC.CANNON.y + 0.5], [3.9, CC.CANNON.y + 1.4], [3.9, FLOOR]], st());   // the cannon's cliff
    // the near bank: a low stone slope down to the basin (low, so the cannon can see into the trench)
    g.poly('nearBank', 0, 0, [[Bs.x1, FLOOR], [Bs.x1, Bs.lip + 0.1], [N.x, N.y], [N.x, FLOOR]], st());
    g.poly('farBank', 0, 0, [[F.x, FLOOR], [F.x, F.y], [40.5, F.y - F.fall], [40.5, FLOOR]], st());
    const Cb = P.crib, Bk = P.block, Lg = P.leg, Sp = P.span, Pd = P.pedestal;
    P.piers.forEach((pr, i) => {
      const n = i + 1, x0 = pr.cx - Bk.w / 2, x1 = pr.cx + Bk.w / 2, ctop = pr.base - Cb.h, btop = ctop - Bk.h, ltop = btop - Lg.h;
      // the pedestal is two stone halves with a narrow slot between them; the block's stone key hangs into the slot, so the
      // block can drop and tilt on its cribs but never slides off the pedestal
      const Ky = P.key, half = (Pd.w - Ky.w - 2 * Ky.gap) / 2;
      if (Cb.single) { g.box('pedestal' + n + 'L', pr.cx, (pr.base + FLOOR) / 2, Pd.w, FLOOR - pr.base, st());   // solid pedestal with low stone rims
        for (const sx of [-1, 1]) g.box('rim' + n + (sx < 0 ? 'L' : 'R'), pr.cx + sx * (Bk.w / 2 + Pd.rimGap + 0.15), pr.base - Pd.rim / 2, 0.3, Pd.rim, st()); }
      else for (const sx of [-1, 1]) g.box('pedestal' + n + (sx < 0 ? 'L' : 'R'), pr.cx + sx * (Pd.w - half) / 2, (pr.base + FLOOR) / 2, half, FLOOR - pr.base, st());
      if (Cb.single) {   // one wide timber crib under the middle of the block: losing it drops the whole pier flat
        g.box('crib' + n + 'L', pr.cx, pr.base - Cb.h / 2, Cb.single, Cb.h, { kind: 'crate', density: Cb.density, art: { hp: Cb.hp } });
      } else {
      g.box('crib' + n + 'L', x0 + Cb.w / 2, pr.base - Cb.h / 2, Cb.w, Cb.h, { kind: 'crate', density: Cb.density, art: { hp: Cb.hp } });
      g.box('crib' + n + 'R', x1 - Cb.w / 2, pr.base - Cb.h / 2, Cb.w, Cb.h, { kind: 'crate', density: Cb.density, art: { hp: Cb.hpBack } }); }
      g.addShapes('block' + n, { x: pr.cx, y: ctop - Bk.h / 2, mat: 'rock', kind: 'stone', density: Bk.density },
        Cb.single ? [[Bk.w, Bk.h, 0, 0]] : [[Bk.w, Bk.h, 0, 0], [Ky.w, Cb.h + Ky.depth, 0, Bk.h / 2 + (Cb.h + Ky.depth) / 2]]);
      const sa = (pr.lean !== undefined ? pr.lean : Sp.lean) * D2R, dh = Math.tan(sa) * (Bk.w - Lg.w);   // the left leg stands a little taller
      g.box('leg' + n + 'L', x0 + Lg.w / 2, btop - (Lg.h + dh) / 2, Lg.w, Lg.h + dh, { kind: 'leg', density: Lg.density, art: { hp: Lg.hp } });
      g.box('leg' + n + 'R', x1 - Lg.w / 2, btop - Lg.h / 2, Lg.w, Lg.h, { kind: 'leg', density: Lg.density, art: { hp: Lg.hpBack } });
      // the span carries two stone lugs underneath that straddle its block, so it can drop and tilt but not slide away
      const sc = (pr.span[0] + pr.span[1]) / 2, Lu = P.lug, lx = Bk.w / 2 + Lu.gap + Lu.w / 2;
      const ry = btop - Lg.h, ly = ry - dh, my = ly + (ry - ly) * ((sc - (x0 + Lg.w / 2)) / (Bk.w - Lg.w));   // leg-top line under the span centre
      g.addShapes('span' + n, { x: sc, y: my - Sp.t / 2 / Math.cos(sa), angle: sa, mat: 'rock', kind: 'stone', density: Sp.density },
        [[pr.span[1] - pr.span[0], Sp.t, 0, 0], [Lu.w, Lu.h, pr.cx - lx - sc, Sp.t / 2 + Lg.h + Lu.h / 2], [Lu.w, Lu.h, pr.cx + lx - sc, Sp.t / 2 + Lg.h + Lu.h / 2]]);
    });
    const Gt = P.gate;
    g.box('gate', Gt.x, F.y - Gt.h / 2, Gt.w, Gt.h, { static: true, kind: 'post', mat: 'wood', art: { hp: Gt.hp } });
    g.ball('gem', Gt.x + Gt.w / 2 + 0.62, F.y - 0.6 - 0.08, 0.6, { mat: 'gem', kind: 'gem', linearDamping: 0.04, angularDamping: 0.1 });   // a little rolling resistance
  },
  // spent cannonballs crumble once they have come to rest (half a second nearly still), so they never wedge between the
  // spans and snag the gem; this is the only non-structural rule in the level and it never touches the gem or the piers
  preStep(g) {
    for (const b of g.balls) { if (!b.isActive()) continue; const u = b.getUserData();
      u.rest = b.getLinearVelocity().length() < 0.3 ? (u.rest || 0) + 1 : 0;
      if (u.rest > 30 && !g.toBreak.includes(u.name)) g.toBreak.push(u.name); }
  },
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), P = L.P;
    if (!gm.isActive()) return 'The gem left the board.';
    if (p.y > 16.5 && p.x > P.near.x && p.x < P.far.x) return 'The gem fell into the trench.';
    if (p.y > FLOOR - 1.3 && p.x < P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    return '';
  },
  dev: {
    zone(x, y, g) { const P = L.P, B = P.basin;
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > P.near.x && x < P.far.x && y > 16.5) return 'trench';
      if (x > P.far.x) return 'far bank';
      if (x < P.near.x) return 'near bank';
      return 'viaduct'; },
    movers: ['span1', 'span2', 'block1', 'block2'], get parts() { return L.P.crib.single ? ['crib1L', 'crib2L', 'leg1L', 'leg1R', 'leg2L', 'leg2R', 'gate'] : ['crib1L', 'crib1R', 'crib2L', 'crib2R', 'leg1L', 'leg1R', 'leg2L', 'leg2R', 'gate']; },
    angles: ['span1', 'span2', 'block1', 'block2'], useful: [], fine: [],
    facts(g, f) {},
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Core Cracker, Milestone 20: the structural-collapse puzzle. Builds itself into a Game from engine.js.
   Everything is real Planck.js physics: a pinned timber frame on a stone cliff, a knee brace, a lever under one foot
   of the frame and a heavy weight hanging from the jib. Coordinates in metres, y down, table top at FLOOR. */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const { W, H, FLOOR, pl, V } = CC;
const D2R = Math.PI / 180;
const st = o => Object.assign({ mat: 'stone', kind: 'stone', static: true }, o || {});

const L = {
  id: 'M20', title: 'The Hoist', goal: 'Get the gem down onto the table.',
  stars: { three: 1, two: 2 },
  P: {
    mesa: { x0: 13.4, x1: 30.5, top: 14.5 },
    footL: 14.2, width: 2.9, lean: 6, topY: 6.4, legW: 0.5, density: 1.4, legHP: 105,
    shoe: { w: 1.3, h: 0.8, hp: 30 },
    brace: { hp: 65, w: 0.38, down: 3.0, out: 1.9 },
    saw: { short: 2.5, long: 6.0, t: 0.4, fh: 0.8, density: 1.2, cupW: 1.75 },
    deck: { x0: 11.3, over: -1.0, t: 0.45, density: 1.0 },
    cradle: { x: 12.3, w: 2.0, wall: 0.6, block: 1.0, blockDensity: 2.5 },
    hook: { hp: 15, chain: 0.9, w: 0.42, h: 1.8, arm: 1.3 },
    weight: { r: 0.75, density: 6 }
  },
  build(g) {
    const P = this.P, M = P.mesa, F = FLOOR;
    g.box('table', W / 2, F + 1, W + 2, 2, st({ kind: 'table' }));
    g.box('wallL', -0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    g.box('wallR', W + 0.5, H / 2, 1, H * 3, st({ kind: 'hidden' }));
    // the stone cliff (mesa); the frame stands at its left edge, facing the cannon
    g.box('mesa', (M.x0 + M.x1) / 2, (M.top + F) / 2, M.x1 - M.x0, F - M.top, st());
    const lean = -P.lean * D2R, yTop = P.topY + P.deck.t / 2;
    const fL = [P.footL, M.top - P.shoe.h + 0.1], fRx = P.footL + P.width;
    // the front leg's foot is pinned into a wooden shoe sitting on the cliff top near the edge
    const Sb = P.shoe;
    const shoe = g.box('shoe', P.footL, M.top - Sb.h / 2, Sb.w, Sb.h, { kind: 'shoe', density: 2, group: -6, art: { hp: Sb.hp } });
    g.weld(shoe, g.byName.mesa, [P.footL, M.top], 1e9, 'shoe');
    // the lever: a stone fulcrum and a plank; short arm to the left under the frame's back foot, long arm behind
    const S0 = P.saw, sy = M.top - S0.fh, fx = fRx + S0.short - 0.25;
    g.poly('fulcrum', 0, 0, [[fx - 0.6, M.top], [fx + 0.6, M.top], [fx, sy]], st({ group: -5 }));
    const tilt = -Math.asin((M.top - sy - S0.t / 2 - 0.02) / S0.short);   // resting on its short end
    const scx = (S0.long - S0.short) / 2, cw = S0.cupW, cupC = S0.long - 0.11 - cw / 2;
    const saw = g.addShapes('seesaw', { x: fx, y: sy, angle: tilt, density: S0.density, kind: 'seesaw', group: -5, art: { short: S0.short, long: S0.long, cup: [cupC, cw] } },
      [[S0.long + S0.short, S0.t, scx, 0], [0.18, 0.28, -S0.short + 0.25 + P.legW / 2 + 0.1, -S0.t / 2 - 0.14],
       [0.22, 0.8, S0.long - 0.11, -S0.t / 2 - 0.4], [0.22, 0.9, S0.long - 0.22 - cw - 0.11, -S0.t / 2 - 0.45]]);
    g.hinge(g.byName.fulcrum, saw, [fx, sy], { enableLimit: true, lowerAngle: -0.03, upperAngle: 0.75 });
    const fRp = saw.getWorldPoint(V(-S0.short + 0.25, -S0.t / 2)), fR = [fRp.x, fRp.y];
    // the frame: two legs leaning a little to the left; the back foot simply stands on the lever's short arm
    const at = (f, y) => [f[0] + Math.tan(lean) * (f[1] - y), y];
    const tL = at(fL, yTop), tR = at(fR, yTop);
    const leg = (name, f, t) => { const len = Math.hypot(t[0] - f[0], t[1] - f[1]);
      return g.box(name, (f[0] + t[0]) / 2, (f[1] + t[1]) / 2, P.legW, len, { kind: 'leg', density: P.density, angle: lean, group: -6, art: { hp: P.legHP } }); };
    const legL = leg('legL', fL, tL), legR = leg('legR', fR, tR);
    g.hinge(shoe, legL, fL, { name: 'footL' });
    // a cross rail half way up (pinned at both ends: it doesn't stiffen the frame)
    const midY = (M.top + yTop) / 2, rL = at(fL, midY), rR = at(fR, midY);
    const rail = g.box('rail', (rL[0] + rR[0]) / 2, midY, rR[0] - rL[0] + 0.3, 0.3, { kind: 'rail', density: P.density, group: -6 });
    g.hinge(legL, rail, rL, { name: 'railL' }); g.hinge(legR, rail, rR, { name: 'railR' });
    // the deck: a long timber across the legs with the gem's cradle on its front end and a jib reaching back over the lever
    const cupWp = saw.getWorldPoint(V(cupC, 0)), hx = cupWp.x;
    const D = P.deck, C = P.cradle, x1 = hx + D.over, dcx = (D.x0 + x1) / 2, dy = P.topY;
    const deck = g.addShapes('deck', { x: dcx, y: dy, density: D.density, kind: 'deck', group: -6, art: { cradle: [C.x - dcx, C.w, C.wall] } }, [
      [x1 - D.x0, D.t, 0, 0],
      [0.22, C.wall, C.x - dcx - C.w / 2, -D.t / 2 - C.wall / 2], [0.22, C.wall, C.x - dcx + C.w / 2, -D.t / 2 - C.wall / 2]]);
    g.hinge(legL, deck, tL, { name: 'topL', breakForce: 6000 });
    g.hinge(legR, deck, tR, { name: 'topR', breakForce: 6000 });
    // the knee brace: a diagonal from the front leg out to the underside of the deck; it locks the frame's corner
    const K = P.brace, k0 = at(fL, yTop + K.down), k1 = [tL[0] - K.out, yTop];
    const klen = Math.hypot(k1[0] - k0[0], k1[1] - k0[1]);
    const brace = g.box('brace', (k0[0] + k1[0]) / 2, (k0[1] + k1[1]) / 2, klen, K.w, { kind: 'brace', density: P.density, group: -6,
      angle: Math.atan2(k1[1] - k0[1], k1[0] - k0[0]), art: { hp: K.hp } });
    g.hinge(legL, brace, k0, { name: 'braceL' }); g.hinge(deck, brace, k1, { name: 'braceT' });
    // a stone counter-block under the cradle end of the deck, and the gem in the cradle
    const cb = C.block, cbp = [C.x + 0.2, dy + D.t / 2 + cb / 2];
    const block = g.box('block', cbp[0], cbp[1], cb * 1.3, cb, { mat: 'rock', kind: 'rock', density: C.blockDensity, group: -6 });
    g.weld(block, deck, [cbp[0], dy + D.t / 2], 1e9, 'block');
    g.ball('gem', C.x + 0.2, dy - D.t / 2 - 0.61, 0.6, { mat: 'gem', kind: 'gem' });
    // the weight: an iron ball on a chain from a little wooden gallows on the end of the jib, over the lever's cup
    const Hk = P.hook, px = hx - Hk.arm, py = dy - D.t / 2 - Hk.h / 2;
    const post = g.box('hook', px, py, Hk.w, Hk.h, { kind: 'post', density: 1, group: -6, art: { hp: Hk.hp } });
    g.weld(post, deck, [px, dy - D.t / 2], 1e9, 'post');
    const ay = dy - D.t / 2 - Hk.h + 0.15, arm = g.box('arm', (px + hx + 0.2) / 2, ay, hx + 0.2 - px + Hk.w / 2, 0.3, { kind: 'arm', density: 1, group: -6, art: { hp: Hk.hp } });
    g.weld(arm, post, [px, ay], 1e9, 'arm');
    const Wt = P.weight, wy = ay + 0.15 + Hk.chain + Wt.r;
    const wt = g.ball('weight', hx, wy, Wt.r, { mat: 'iron', kind: 'weight', density: Wt.density, linearDamping: 1.2, angularDamping: 0.8 });
    g.ropes.push(g.world.createJoint(pl.RopeJoint({ maxLength: Hk.chain + 0.02 }, arm, wt, V(hx, ay + 0.15), V(hx, wy - Wt.r))));
  },
  won: g => { const b = g.byName.gem; return !b.isActive() || b.getPosition().y > FLOOR - 1.2; }
};
CC.levels = CC.levels || {}; CC.levels.M20 = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

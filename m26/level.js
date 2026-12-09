/* Core Cracker, Milestone 26: The Sluice Lock.
   A canal lock in miniature. Right: the Upper Pool, full of water, with a floating timber platform carrying the gem.
   Middle: the Lock, a deeper chamber with its own floating platform, empty at the start. Left, past the Lock's outer
   wall: the collection basin, sunk into the table.
   Platforms ride up and down in guides on the water. Water only ever moves downhill:
     - the Lock Gate, in the wall between the two chambers, lets the gem through when the Upper Pool's platform lines
       up with its sill; water above the sill pours through it too;
     - two spouts (each closed by a timber bung) run from the Upper Pool into the Lock. Each drains the pool down to its
       own height and no further;
     - the Equaliser, a pipe between the two chamber floors, lets water find one level in both;
     - on the Lock's outer wall: the Exit Gate (the gem's way out to the basin) and two drains, which empty the Lock
       down to their own heights. Drained water is gone.
   A platform lines up with a doorway only at one water level, so the puzzle is deciding where the water should be,
   and when. Everything is real Planck.js physics plus the deterministic water model in shared/hydro.js; the gem is
   won only when it comes to rest inside the basin. */
(function (root) {
'use strict';
const CC = root.CC || require('./shared/engine.js');
const K = CC.kit || require('./shared/kit.js');
const Hy = CC.Hydro || require('./shared/hydro.js');
const { FLOOR, pl, V } = CC, { st } = K;
const L = {
  id: 'M26-sluice', title: 'The Sluice Lock', goal: 'Get the gem into the basin. The platforms float, and water only runs downhill.', quietV: 0.01,
  maxShots: 12,
  stars: { three: 4, two: 6 },
  P: { basin: { x0: 4.6, x1: 10.4, pit: 20.4, lip: 18.2, wall: 0.4 },
       lock: { x0: 10.9, x1: 15.9, floor: 18.5 },
       pool: { x0: 16.4, x1: 21.4, floor: 11.0, rim: 0.6, water: 3.4 },
       wall: 0.5,                                                         // wall thickness
       raft: { w: 3.6, h: 1.8, density: 0.3, tilt: 0.12 },
       gate: { sill: 6.0, h: 1.7, hp: 18 },                               // the Lock Gate, in the dividing wall
       spoutHi: { y: 6.55, valve: 1.7, hp: 15 }, spoutLo: { y: 9.7, valve: 3.1, hp: 15 },   // siphon spouts: mouth height, valve height
       exit: { sill: 11.0, h: 1.6, hp: 30 },                               // the Exit Gate stands on the lock's outer wall
       drainLo: { y: 15.2, hp: 25 },
       equaliser: { y: 16.6, hp: 25 },                                    // its valve sits on the lock's outer wall
       flow: 4.0 },
  build(g) {
    const P = this.P, Bs = P.basin, Lk = P.lock, Pl = P.pool, t = P.wall;
    K.base(g, Bs);
    // the lock: outer wall (with the exit doorway and the valve bungs), floor, and the wall it shares with the pool
    const Ex = P.exit;
    g.box('lockWallB', Lk.x0 - t / 2, (Ex.sill + FLOOR) / 2, t, FLOOR - Ex.sill, st());
    g.box('exitGate', Lk.x0 - t / 2, Ex.sill - Ex.h / 2, t, Ex.h, { static: true, kind: 'gate', mat: 'wood', art: { hp: Ex.hp } });
    g.box('lockFloor', (Lk.x0 + Lk.x1) / 2, (Lk.floor + FLOOR) / 2, Lk.x1 - Lk.x0, FLOOR - Lk.floor, st());
    const Gt = P.gate, gTop = Gt.sill - Gt.h, dx = Lk.x1 + t / 2;
    g.box('divideA', dx, (Pl.rim + gTop) / 2, t, gTop - Pl.rim, st());
    g.box('divideB', dx, (Gt.sill + FLOOR) / 2, t, FLOOR - Gt.sill, st());
    g.box('lockGate', dx, Gt.sill - Gt.h / 2, t, Gt.h, { static: true, kind: 'gate', mat: 'wood', art: { hp: Gt.hp } });
    // the pool: floor slab on a stone pier, far wall
    g.box('poolPier', (Pl.x0 + Pl.x1 + t) / 2, (Pl.floor + FLOOR) / 2, Pl.x1 - Pl.x0 + t, FLOOR - Pl.floor, st());
    g.box('poolWall', Pl.x1 + t / 2, (Pl.rim + Pl.floor) / 2, t, Pl.floor - Pl.rim, st());
    // timber bungs: valves on the lock's outer wall, spout mouths on the dividing wall's lock side
    const bung = (name, x, y, hp) => g.box(name, x, y, 0.5, 0.7, { static: true, kind: 'chock', mat: 'wood', art: { hp } });
    bung('drainLo', Lk.x0 - t - 0.25, P.drainLo.y, P.drainLo.hp);
    bung('equaliser', Lk.x0 - t - 0.25, P.equaliser.y, P.equaliser.hp);
    // the two spouts are siphons: a pipe from the pool floor, over the dividing wall and down its lock side to a mouth.
    // A siphon drains the pool down to the height of its mouth. Each has a timber bung in the pipe, high on the wall.
    bung('spoutHi', Lk.x1 - 0.3, P.spoutHi.valve, P.spoutHi.hp);
    bung('spoutLo', Lk.x1 - 0.75, P.spoutLo.valve, P.spoutLo.hp);
    // the two floating platforms: hollow timber rafts that ride in vertical guides; their decks lean gently toward
    // the gem's way out (left)
    const R = P.raft;
    const raft = (name, x0, x1, floorY, waterY) => {
      const cx = (x0 + x1) / 2, cy = Math.min(floorY, waterY + R.h * 0.25) - R.h / 2;
      const b = g.addShapes(name, { x: cx, y: cy, density: R.density, kind: 'raft' }, [[R.w, R.h, 0, 0]]);
      const top = b.getFixtureList(); top.setFriction(0.5);
      b.createFixture({ shape: pl.Polygon([V(-R.w / 2, -R.h / 2), V(R.w / 2, -R.h / 2), V(R.w / 2, -R.h / 2 - R.tilt)]), density: R.density, friction: 0.5 });
      g.world.createJoint(pl.PrismaticJoint({ enableLimit: true, lowerTranslation: -30, upperTranslation: floorY - R.h / 2 - cy }, g.byName.lockFloor, b, V(cx, cy), V(0, 1)));
      return b;
    };
    raft('poolRaft', Pl.x0, Pl.x1, Pl.floor, Pl.water);
    raft('lockRaft', Lk.x0, Lk.x1, Lk.floor, Lk.floor);
    const pr = g.byName.poolRaft.getPosition();
    g.ball('gem', Pl.x0 + 0.62, pr.y - R.h / 2 - 0.55, 0.6, { mat: 'gem', kind: 'gem' }).setSleepingAllowed(false);
    // the water
    Hy.create(g, {
      tanks: [{ name: 'pool', x0: Pl.x0, x1: Pl.x1, floor: Pl.floor, rim: Pl.rim, water: Pl.water, spill: null },
              { name: 'lock', x0: Lk.x0, x1: Lk.x1, floor: Lk.floor, rim: Ex.sill - Ex.h, water: Lk.floor, spill: null }],
      outlets: [{ name: 'lock gate', from: 'pool', to: 'lock', y: Gt.sill, plug: 'lockGate', k: P.flow * 1.5 },
                { name: 'upper spout', from: 'pool', to: 'lock', y: P.spoutHi.y, plug: 'spoutHi', k: P.flow },
                { name: 'lower spout', from: 'pool', to: 'lock', y: P.spoutLo.y, plug: 'spoutLo', k: P.flow },
                { name: 'equaliser', from: 'pool', to: 'lock', y: Pl.floor, plug: 'equaliser', k: P.flow },
                { name: 'equaliser back', from: 'lock', to: 'pool', y: Pl.floor, plug: 'equaliser', k: P.flow },
                { name: 'exit gate', from: 'lock', to: null, y: Ex.sill, plug: 'exitGate', k: P.flow * 1.5 },
                { name: 'lower drain', from: 'lock', to: null, y: P.drainLo.y, plug: 'drainLo', k: P.flow }],
      drag: 3 });
  },
  preStep: g => Hy.step(g),
  // ---- drawing (browser only): the pipes, then the simulated water itself ----
  drawBack(ctx, g) {
    const P = L.P, Lk = P.lock, Pl = P.pool, t = P.wall;
    const pipe = (pts, w) => { ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = '#3d4247'; ctx.lineWidth = w + .12; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.strokeStyle = '#6d757c'; ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = w * .25; ctx.stroke(); };
    // siphon spouts: from the pool floor, up over the dividing wall, down the lock side past the bung to the mouth
    const sx = [Lk.x1 - 0.3, Lk.x1 - 0.75];
    [[P.spoutHi, Pl.x0 + 0.9], [P.spoutLo, Pl.x0 + 1.5]].forEach(([S, ix], i) => {
      pipe([[ix, Pl.floor - 0.3], [ix, Pl.rim - 0.9 - i * 0.35], [sx[i], Pl.rim - 0.9 - i * 0.35], [sx[i], S.y]], .22);
      ctx.fillStyle = '#2a2e31'; ctx.beginPath(); ctx.ellipse(sx[i], S.y + .05, .2, .1, 0, 0, Math.PI * 2); ctx.fill();   // the mouth
    });
    // the equaliser: from its valve on the lock's outer wall, under the lock floor, up into the pool floor
    const ey = P.equaliser.y;
    pipe([[Lk.x0 - t - 0.2, ey], [Lk.x0 - t - 0.2, Lk.floor + 0.6], [Pl.x0 + 2.5, Lk.floor + 0.6], [Pl.x0 + 2.5, Pl.floor + 0.1]], .26);
    // the low drain: from its bung down into a grate in the table
    pipe([[Lk.x0 - t - 0.2, P.drainLo.y], [Lk.x0 - t - 0.2, CC.FLOOR - 0.05]], .2);
    // depth marks on the inner walls, every metre
    ctx.strokeStyle = 'rgba(200,225,255,.22)'; ctx.lineWidth = .05;
    for (const T of [[Pl.x0, Pl.x1, Pl.floor, Pl.rim], [Lk.x0, Lk.x1, Lk.floor, P.exit.sill - P.exit.h]])
      for (let y = T[2] - 1; y > T[3]; y -= 1) { ctx.beginPath(); ctx.moveTo(T[0], y); ctx.lineTo(T[0] + .3, y); ctx.moveTo(T[1], y); ctx.lineTo(T[1] - .3, y); ctx.stroke(); }
  },
  drawWater(ctx, g, H, time) {
    const P = L.P, Hd = g.hydro, Lk = P.lock;
    for (const T of Hd.list) {
      if (T.surf >= T.floor - 0.01) continue;
      const gr = ctx.createLinearGradient(0, T.surf, 0, T.floor);
      gr.addColorStop(0, 'rgba(70,150,215,.55)'); gr.addColorStop(1, 'rgba(25,70,130,.72)');
      ctx.fillStyle = gr; ctx.fillRect(T.x0, T.surf, T.width, T.floor - T.surf);
      ctx.strokeStyle = 'rgba(190,230,255,.85)'; ctx.lineWidth = .08; ctx.beginPath();
      for (let x = T.x0; x <= T.x1 + 1e-6; x += 0.25) { const y = T.surf + 0.04 * Math.sin(x * 2.3 + time * 2.2); x === T.x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // falling water wherever an outlet is running; its width follows the simulated flow
    const pool = Hd.tanks.pool, lock = Hd.tanks.lock, lip = Lk.x0 - P.wall;
    const streams = { 'lock gate': [Lk.x1 - 0.05, P.gate.sill - 0.1, lock], 'upper spout': [Lk.x1 - 0.3, P.spoutHi.y, lock], 'lower spout': [Lk.x1 - 0.75, P.spoutLo.y, lock],
      'exit gate': [lip - 0.1, P.exit.sill - 0.05, null], 'lower drain': [lip - 0.2, P.drainLo.y, null], 'lock rim': [lip - 0.1, P.exit.sill - P.exit.h, null], 'pool rim': [P.pool.x1 + P.wall, P.pool.rim, null] };
    for (const name in streams) {
      const q = Hd.flow[name] || 0; if (q < 0.03) continue;
      const [x, y, T] = streams[name], bottom = T ? T.surf : CC.FLOOR, w = Math.min(0.5, 0.08 + 0.09 * Math.sqrt(q));
      const dir = (name === 'exit gate' || name === 'lower drain' || name === 'lock rim') ? -1 : name === 'pool rim' ? 1 : -1;
      ctx.strokeStyle = 'rgba(120,190,240,.75)'; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dir * 0.45, y + 0.2, x + dir * 0.55, Math.min(bottom, y + 0.9)); ctx.lineTo(x + dir * 0.55, bottom); ctx.stroke();
      ctx.fillStyle = 'rgba(220,240,255,.5)'; for (let i = 0; i < 3; i++) { const p = (time * 1.7 + i / 3) % 1; ctx.beginPath(); ctx.arc(x + dir * 0.55, y + 0.9 + p * (bottom - y - 0.9), w * 0.3, 0, Math.PI * 2); ctx.fill(); }
    }
    // the basin marker: a bobbing teal arrow so the target reads at a glance on a phone
    const B = P.basin, cx = (B.x0 + B.x1) / 2 - 0.8, by = CC.FLOOR - 2.2 + 0.25 * Math.sin(time * 3);
    ctx.fillStyle = 'rgba(85,240,207,.85)'; ctx.beginPath(); ctx.moveTo(cx - .6, by - .5); ctx.lineTo(cx + .6, by - .5); ctx.lineTo(cx, by + .35); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - .18, by - 1.3, .36, .85);
  },
  busy: g => Hy.busy(g),
  lost: g => {
    if (g.won) return '';
    const gm = g.byName.gem, p = gm.getPosition(), P = L.P, H = g.hydro;
    if (!gm.isActive()) return 'The gem left the board.';
    if (p.y > FLOOR - 1.3 && p.x < P.basin.x0 - 0.3) return 'The gem bounced out of the basin.';
    const inPool = p.x > P.pool.x0 && p.x < P.pool.x1, inLock = p.x > P.lock.x0 && p.x < P.lock.x1;
    const deck = n => g.byName[n].getPosition().y - P.raft.h / 2;   // the raft's hull top (the deck is that or a touch higher)
    const pool = H.tanks.pool, lock = H.tanks.lock;
    // stuck for good: water only ever runs downhill, so a pool platform below its doorway can never come back up, and
    // the lock can only be raised while the pool still stands higher than it
    if (inPool && deck('poolRaft') > P.gate.sill + 0.45) return 'The pool platform sank below the Lock Gate and can never rise again.';
    const noWater = pool.V < 0.05 || pool.surf > lock.surf - 0.05;   // nothing left in the pool that stands higher than the lock
    if (inLock && deck('lockRaft') > P.exit.sill + 0.45 && !Hy.busy(g)) {
      if (!g.byName.drainLo.isActive()) return 'The low drain is open: the Lock can never rise to the Exit Gate again.';
      if (noWater) return 'The Lock is below the Exit Gate and no water is left above it to raise it.';
    }
    return '';
  },
  dev: {
    zone(x, y, g) { const P = L.P, B = P.basin;
      if (x > B.x0 && x < B.x1 && y > FLOOR - 1.6) return 'basin';
      if (x > P.pool.x0 && x < P.pool.x1 && y < P.pool.floor + 0.5) return 'pool';
      if (x > P.lock.x0 && x < P.lock.x1 && y < P.lock.floor + 0.5) return 'lock';
      return 'other'; },
    movers: [], parts: ['lockGate', 'spoutHi', 'spoutLo', 'equaliser', 'exitGate', 'drainLo'], angles: [], useful: [], fine: [],
    facts(g, f) { const H = g.hydro; f.pool = Math.round(H.tanks.pool.surf * 2) / 2; f.lock = Math.round(H.tanks.lock.surf * 2) / 2; },
    sig: g => 'water ' + g.hydro.tanks.pool.surf.toFixed(1) + '/' + g.hydro.tanks.lock.surf.toFixed(1) + ' ' + g.byName.gem.getPosition().x.toFixed(0) + ',' + g.byName.gem.getPosition().y.toFixed(0),
    saveExtra: g => Hy.save(g), loadExtra: (g, s) => Hy.load(g, s),
  }
};
L.won = K.won(L.P.basin);
CC.levels = CC.levels || {}; CC.levels[L.id] = L;
if (typeof module !== 'undefined') module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);

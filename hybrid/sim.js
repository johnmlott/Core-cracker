/* Core Cracker Hybrid: physics core shared by the browser and the Node tests.
   Planck.js (Box2D) does all collision, momentum, friction, joints and gravity.
   Fixed 1/60 s steps, fixed solver iterations, fixed creation order => reproducible runs. */
(function (root) {
'use strict';
const pl = root.planck || require('./planck.min.js');
const V = pl.Vec2;

const DT = 1 / 60, VEL_IT = 10, POS_IT = 8;
const GRAV = 10;                       // m/s², y points DOWN
const W = 18, H = 30, FLOOR = 28;      // board in metres
const SHOT_R = 0.3, SHOT_DENSITY = 9;
const MIN_POWER = 8, MAX_POWER = 24;   // m/s
const FIXED_POWER = 20;                // m/s: the player-facing cannon always fires at this speed (Milestone 18A)
const CANNON = { x: 1.4, y: 26.9, muzzle: 1.1 };
const MAT = {                           // density (kg/m² in 2-D), friction, restitution
  wood: [0.7, 0.6, 0.15], iron: [7.5, 0.4, 0.05], gem: [1.5, 0.5, 0.1], shot: [SHOT_DENSITY, 0.4, 0.1], stone: [0, 0.8, 0.05], felt: [0, 0.9, 0]
};

function Game(level) {
  this.level = level || LEVEL;
  this.world = new pl.World({ gravity: V(0, GRAV) });
  this.world.setContinuousPhysics(true);
  this.t = 0; this.steps = 0; this.shots = 0; this.won = false; this.wonAt = null; this.cracked = false; this.gemHits = [];
  this.parts = [];        // every body with art info, in creation order
  this.byName = {};
  this.welds = [];        // breakable connections
  this.ropes = [];
  this.events = [];       // {step, type, ...} for sound/feedback
  this.balls = [];
  this.level.build(this);
  // let the freshly built rig settle until every body is asleep, so play always starts from the same resting state
  this.settleSteps = 0;
  while (this.settleSteps < 900 && this.parts.some(b => b.isActive() && !b.isStatic() && b.isAwake())) { this.step(); this.settleSteps++; }
  this.t = 0; this.steps = 0; this.events.length = 0; this.won = false; this.cracked = false; this.gemHits = []; this.gemHome = null;
  // contact listener: impacts for feedback, gem on the table for the win
  // the gem cracks when something hard strikes it fast enough (a cannonball, or the gem flung into the canopy or the table)
  this.world.on('begin-contact', c => {
    if (this.cracked) return;
    const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
    const ga = a.getUserData().name === 'gem', gb = b.getUserData().name === 'gem';
    if (!ga && !gb) return;
    const gem = ga ? a : b, other = ga ? b : a, kind = other.getUserData().kind;
    if (kind !== 'shot' && kind !== 'canopy' && kind !== 'table') return;
    const v = pl.Vec2.sub(other.getLinearVelocity(), gem.getLinearVelocity()).length();
    this.gemHits.push({ step: this.steps, by: other.getUserData().name, v });
    if (v > GEM.crackSpeed) { this.cracked = true; this.events.push({ step: this.steps, type: 'crack', by: other.getUserData().name, v }); }
  });
  this.world.on('post-solve', (c, imp) => {
    const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
    const n = imp.normalImpulses[0] + (imp.normalImpulses[1] || 0);
    if (n > 6) this.events.push({ step: this.steps, type: 'impact', n, a: a.getUserData().name, b: b.getUserData().name, p: c.getWorldManifold(null).points[0] });
  });
}
Game.prototype.add = function (name, opts, shapes) {
  const body = this.world.createBody({
    type: opts.static ? 'static' : 'dynamic', position: V(opts.x, opts.y), angle: opts.angle || 0,
    bullet: !!opts.bullet, angularDamping: opts.angularDamping || 0.05, linearDamping: opts.linearDamping || 0,
    allowSleep: true
  });
  const m = MAT[opts.mat || 'wood'];
  for (const s of shapes) body.createFixture({ shape: s, density: opts.static ? 0 : (opts.density || m[0]), friction: m[1], restitution: m[2], filterGroupIndex: opts.group || 0 });
  const art = Object.assign({ name, mat: opts.mat || 'wood', kind: opts.kind || 'block' }, opts.art || {});
  body.setUserData(art);
  this.parts.push(body); this.byName[name] = body;
  return body;
};
Game.prototype.box = function (name, x, y, w, h, opts = {}) { return this.add(name, Object.assign({ x, y }, opts, { art: Object.assign({ shape: 'box', w, h }, opts.art || {}) }), [pl.Box(w / 2, h / 2)]); };
Game.prototype.ball = function (name, x, y, r, opts = {}) { return this.add(name, Object.assign({ x, y }, opts, { art: Object.assign({ shape: 'circle', r }, opts.art || {}) }), [pl.Circle(r)]); };
Game.prototype.poly = function (name, x, y, pts, opts = {}) { return this.add(name, Object.assign({ x, y }, opts, { art: Object.assign({ shape: 'poly', pts }, opts.art || {}) }), [pl.Polygon(pts.map(p => V(p[0], p[1])))]); };
Game.prototype.weld = function (a, b, at, breakForce, name) {
  const j = this.world.createJoint(pl.WeldJoint({ frequencyHz: 0, dampingRatio: 0 }, a, b, V(at[0], at[1])));
  this.welds.push({ j, breakForce, name: name || (a.getUserData().name + '+' + b.getUserData().name), broken: false });
  return j;
};
Game.prototype.hinge = function (a, b, at, opts = {}) {
  return this.world.createJoint(pl.RevoluteJoint(Object.assign({}, opts), a, b, V(at[0], at[1])));
};

Game.prototype.fire = function (angleDeg, power) {
  const a = angleDeg * Math.PI / 180, p = Math.max(MIN_POWER, Math.min(MAX_POWER, power));
  const dir = V(Math.cos(a), -Math.sin(a));
  const start = V(CANNON.x + dir.x * CANNON.muzzle, CANNON.y + dir.y * CANNON.muzzle);
  const b = this.ball('shot' + (++this.shots), start.x, start.y, SHOT_R, { mat: 'shot', bullet: true, kind: 'shot' });
  b.setLinearVelocity(V(dir.x * p, dir.y * p));
  this.balls.push(b);
  this.events.push({ step: this.steps, type: 'fire', angle: angleDeg, power: p });
  return b;
};
Game.prototype.step = function () {
  this.world.step(DT, VEL_IT, POS_IT);
  this.t += DT; this.steps++;
  for (const w of this.welds) {
    if (w.broken) continue;
    const f = w.j.getReactionForce(1 / DT).length();
    if (f > w.breakForce) { w.j.getBodyA().setAwake(true); w.j.getBodyB().setAwake(true); this.world.destroyJoint(w.j); w.broken = true; this.events.push({ step: this.steps, type: 'snap', name: w.name, f }); }
  }
  // anything that leaves the board is removed (cannonballs flying off, debris)
  for (const b of this.parts) {
    if (!b.isActive() || b.isStatic()) continue;
    const p = b.getPosition();
    if (p.x < -3 || p.x > W + 3 || p.y > H + 3 || p.y < -30) { b.setActive(false); this.events.push({ step: this.steps, type: 'gone', name: b.getUserData().name }); }
  }
  if (!this.won && this.level.won(this)) { this.won = true; this.wonAt = this.steps; this.events.push({ step: this.steps, type: 'win' }); }
};
// Everything has (nearly) stopped moving?
Game.prototype.quiet = function () {
  for (const b of this.parts) {
    if (!b.isActive() || b.isStatic() || !b.isAwake()) continue;
    if (b.getLinearVelocity().length() > 0.05 || Math.abs(b.getAngularVelocity()) > 0.05) return false;
  }
  return true;
};
// Fire and run until the rig settles (or a time limit). Used by tests and the solver probes.
Game.prototype.shootAndSettle = function (angle, power, maxSeconds = 10) {
  this.fire(angle, power);
  const end = this.steps + Math.round(maxSeconds / DT);
  let still = 0;
  while (this.steps < end) { this.step(); if (this.steps % 6 === 0) { still = this.quiet() ? still + 1 : 0; if (still >= 3) break; } }
  return this.won;
};
// Snapshot of every body (for replay comparison).
Game.prototype.snapshot = function () {
  return this.parts.map(b => { const p = b.getPosition(); return [b.getUserData().name, +p.x.toFixed(6), +p.y.toFixed(6), +b.getAngle().toFixed(6), b.isActive() ? 1 : 0]; });
};

/* Aim preview: the exact same integrator Box2D uses for a free body (v += g·dt, x += v·dt),
   stopped at the first step where the ball would overlap anything solid. */
Game.prototype.preview = function (angleDeg, power, maxSteps = 240) {
  const a = angleDeg * Math.PI / 180, p = Math.max(MIN_POWER, Math.min(MAX_POWER, power));
  const dir = { x: Math.cos(a), y: -Math.sin(a) };
  let x = CANNON.x + dir.x * CANNON.muzzle, y = CANNON.y + dir.y * CANNON.muzzle, vx = dir.x * p, vy = dir.y * p;
  const pts = [{ x, y }];
  const probe = pl.Circle(SHOT_R + 0.01);       // + Box2D's polygon skin, where contacts begin
  const xf = pl.Transform(V(0, 0), 0);
  const touch = (cx, cy) => {
    let hit = null; xf.set(V(cx, cy), 0);
    this.world.queryAABB(pl.AABB(V(cx - SHOT_R - 0.02, cy - SHOT_R - 0.02), V(cx + SHOT_R + 0.02, cy + SHOT_R + 0.02)), fx => {
      if (fx.isSensor() || !fx.getBody().isActive()) return true;
      if (pl.testOverlap(probe, 0, fx.getShape(), 0, xf, fx.getBody().getTransform())) { hit = fx.getBody(); return false; }
      return true;
    });
    return hit;
  };
  for (let i = 0; i < maxSteps; i++) {
    const px = x, py = y;
    vy += GRAV * DT; x += vx * DT; y += vy * DT;
    pts.push({ x, y });
    if (x < -1 || x > W + 1 || y > H) return { pts, hit: null };
    for (const f of [0.25, 0.5, 0.75, 1]) {        // sweep between steps, as the bullet's continuous collision does
      const cx = px + (x - px) * f, cy = py + (y - py) * f, hit = touch(cx, cy);
      if (hit) return { pts, hit: hit.getUserData().name, at: { x: cx, y: cy } };
    }
  }
  return { pts, hit: null };
};

/* ---------------- the level ---------------- */
const GEM = { crackSpeed: 10, dislodge: 2.5 };
const CANOPY = { x0: 9.0, x1: 12.9, y: 23.3 };
const HUT = { spread: 0.8, footBreak: 1e9, standBreak: 1e9, standDensity: 1.2 };
const FENCE = { lean: 0.3, x: 8.2, bw: 0.9, bh: 1.4, n: 3, density: 1.2, boardBreak: 180, hookBreak: 150 };
const SEE = { pivot: [13.6, 25.4], len: 6.2, tilt: -0.3, side: -1, cw: 12, gemAt: 2.0 };
const BALL = { x0: 10.62, y0: 15.2, slope: 0.22, len: 2.9, pin: 2.5, pinBreak: 100 };
const LEVEL = {
  id: 'cradle', title: 'The Gem Cradle',
  stars: { three: 1, two: 2 },
  build(g) {
    const S = { static: true };
    // tabletop, side bumpers
    g.box('table', W / 2, FLOOR + 1, W + 2, 2, Object.assign({ mat: 'stone', kind: 'table' }, S));
    g.box('wallL', -0.5, H / 2, 1, H * 2, Object.assign({ mat: 'stone', kind: 'hidden' }, S));

    // --- the gem see-saw (right): the gem sits on the low end of a hinged plank; a counterweight keeps it down ---
    const sp = SEE.pivot, half = SEE.len / 2;
    // wooden A-frame: two splayed legs welded to a head block that carries the hinge
    const legH = FLOOR - sp[1], spread = HUT.spread, legLen = Math.hypot(legH, spread), legA = Math.atan2(spread, legH);
    const sHead = g.box('standHead', sp[0], sp[1] + 0.25, 0.7, 0.5, { kind: 'wood', density: 2, group: -2 });
    const legL = g.box('standLegL', sp[0] - spread / 2, sp[1] + legH / 2, 0.34, legLen, { kind: 'wood', angle: legA, density: HUT.standDensity, group: -2 });
    const legR = g.box('standLegR', sp[0] + spread / 2, sp[1] + legH / 2, 0.34, legLen, { kind: 'wood', angle: -legA, density: HUT.standDensity, group: -2 });
    g.weld(sHead, legL, [sp[0] - 0.2, sp[1] + 0.4], HUT.standBreak, 'stand joint'); g.weld(sHead, legR, [sp[0] + 0.2, sp[1] + 0.4], HUT.standBreak, 'stand joint');
    g.weld(legL, legR, [sp[0], FLOOR - 1.2], HUT.standBreak, 'stand brace');
    g.weld(legL, g.byName.table, [sp[0] - spread, FLOOR - 0.1], HUT.footBreak, 'stand foot'); g.weld(legR, g.byName.table, [sp[0] + spread, FLOOR - 0.1], HUT.footBreak, 'stand foot');
    const plank = g.box('seesaw', sp[0], sp[1] - 0.2, SEE.len, 0.32, { kind: 'plank', angle: SEE.tilt, group: -2 });
    g.hinge(sHead, plank, sp, { enableLimit: true, lowerAngle: SEE.tilt < 0 ? 0 : -SEE.tilt - 0.35, upperAngle: SEE.tilt < 0 ? -SEE.tilt + 0.35 : 0 });
    const ca = Math.cos(SEE.tilt), sa = Math.sin(SEE.tilt);
    const onPlank = (d, up) => [sp[0] + ca * d + sa * (0.36 + up), sp[1] - 0.2 + sa * d - ca * (0.36 + up)];
    const cw = g.box('counterweight', ...onPlank(SEE.side * (half - 0.45), 0.15 - 0.36 + 0.16), 0.7, 0.3, { mat: 'iron', kind: 'iron', angle: SEE.tilt, density: SEE.cw });  // low iron stop at the end of the plank
    g.weld(plank, cw, onPlank(SEE.side * (half - 0.45), 0), 1e9, 'counterweight');
    const gp = onPlank(SEE.side * SEE.gemAt, 0.18);
    g.poly('gem', gp[0], gp[1], [[0, -0.48], [0.5, -0.12], [0.3, 0.32], [-0.3, 0.32], [-0.5, -0.12]], { mat: 'gem', kind: 'gem' });
    // canopy: a plank awning over the gem, bolted to the right wall
    g.box('canopy', (CANOPY.x0 + CANOPY.x1) / 2, CANOPY.y, CANOPY.x1 - CANOPY.x0, 0.3, Object.assign({ mat: 'wood', kind: 'canopy' }, S));
    // --- the fence: wooden boards stacked on a sill hinged at its left foot, leaning slightly left,
    //     held up by a diagonal brace; knock the brace out and the whole fence falls flat ---
    const F = FENCE, bw = F.bw, bh = F.bh, th = -F.lean, ct = Math.cos(th), st = Math.sin(th);
    const hp = [F.x - bw / 2, FLOOR];                                   // hinge at the sill's left foot
    const at = (lx, ly) => [hp[0] + ct * lx - st * ly, hp[1] + st * lx + ct * ly]; // fence-local -> world
    const sillC = at(bw / 2, -0.2);
    const sill = g.box('sill', sillC[0], sillC[1], bw, 0.4, { kind: 'wood', density: 2, angle: th });
    g.hinge(g.byName.table, sill, hp, { enableLimit: true, lowerAngle: -1.45, upperAngle: 0.04 });
    let below = sill;
    for (let i = 0; i < F.n; i++) {
      const c = at(bw / 2, -0.4 - bh * (i + 0.5));
      const bd = g.box('board' + (i + 1), c[0], c[1], bw, bh, { kind: 'board', density: F.density, angle: th });
      g.weld(below, bd, at(bw / 2, -0.4 - bh * i), i === 0 ? 1e9 : F.boardBreak, 'board joint');
      below = bd;
    }
    // tie: a rope from the top of the fence to a wooden hook pegged under the canopy's end; knock the hook out and the fence falls
    const tieTop = at(bw, -0.4 - bh * F.n + 0.15), hk = [CANOPY.x0 + 0.3, CANOPY.y - 0.45];
    const hook = g.box('hook', hk[0], hk[1], 0.3, 0.6, { kind: 'hook', density: 1 });
    g.weld(hook, g.byName.canopy, [hk[0], CANOPY.y - 0.15], F.hookBreak, 'hook');
    const topBoard = g.byName['board' + F.n];
    const rj = g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0, collideConnected: true }, topBoard, hook, V(tieTop[0], tieTop[1]), V(hk[0], hk[1] - 0.2)));
    g.ropes.push(rj);

    // --- iron ball on a sloping shelf, held by a wooden pin pushed through a slot in the shelf ---
    const sx0 = BALL.x0, sy0 = BALL.y0, slope = BALL.slope, len = BALL.len, c = Math.cos(slope), sn = Math.sin(slope);
    const along = d => [sx0 + c * d, sy0 + sn * d];              // point on the shelf's top surface
    const mid = along(len / 2);
    const shelf = g.box('shelf', mid[0] - sn * 0.15, mid[1] + c * 0.15, len, 0.3, Object.assign({ mat: 'stone', kind: 'shelf', angle: slope, group: -1 }, S));
    const BR = 0.75, pinAt = BALL.pin, ballAt = slope < 0 ? pinAt + BR + 0.13 : pinAt - BR - 0.13;  // ball sits uphill of the pin
    const bp = along(ballAt);
    g.ball('ironBall', bp[0] + sn * BR, bp[1] - c * BR, BR, { mat: 'iron', kind: 'iron' });
    const pp = along(pinAt);
    const pinLen = 1.6;  // sticks 0.55 above the shelf and ~0.75 below it
    const pin = g.box('pin', pp[0] - sn * 0.25, pp[1] + c * 0.25, 0.26, pinLen, { kind: 'pin', angle: slope, group: -1 });
    g.weld(shelf, pin, [pp[0], pp[1]], BALL.pinBreak, 'pin');
  },
  won(g) {   // the gem is cracked by a hard knock, or thrown clear of its cradle
    const gem = g.byName.gem; if (g.cracked || !gem.isActive()) return true;
    const p = gem.getPosition(), h = g.gemHome || (g.gemHome = { x: p.x, y: p.y });
    return Math.hypot(p.x - h.x, p.y - h.y) > GEM.dislodge || p.y > FLOOR - 1.2;
  }   // the gem has fallen from its perch
};

const Hybrid = { SEE, HUT, BALL, FENCE, GEM, CANOPY, Game, LEVEL, DT, GRAV, W, H, FLOOR, CANNON, SHOT_R, MIN_POWER, MAX_POWER, FIXED_POWER, pl };
root.Hybrid = Hybrid;
if (typeof module !== 'undefined') module.exports = Hybrid;
})(typeof globalThis !== 'undefined' ? globalThis : this);

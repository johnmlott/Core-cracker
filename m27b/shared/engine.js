/* Core Cracker, Milestone 26: physics engine (Milestone 25 engine plus two level hooks: preStep, for the water model's
   forces and flows, and busy, so 'quiet' also waits for flowing water). Earlier header: Milestone 25 physics engine (copy of the Milestone 20 engine) (browser and Node). Copied from Milestone 19 (unchanged 18C impacts);
   M20 additions: breakable pin joints (any joint can carry a break force) and the break point in 'snap' events.
   Same engine as The Counterweight Gate after Milestone 18C: Planck.js, fixed 1/60 s steps, fixed launch power,
   impact-based damage. Levels live in levels.js and are passed to Game(level).
   Planck.js (Box2D) does all collision, momentum, friction, joints and gravity.
   Fixed 1/60 s steps, fixed solver iterations, fixed creation order => reproducible runs. */
(function (root) {
'use strict';
const pl = root.planck || require('./planck.min.js');
const V = pl.Vec2;

const DT = 1 / 60, VEL_IT = 10, POS_IT = 8;
const GRAV = 10;                       // m/s², y points DOWN
const W = 40, H = 21, FLOOR = 19.5;    // landscape board in metres (y down); the view starts at y = VIEW_TOP
const VIEW_TOP = -1.5;
const SHOT_R = 0.3, SHOT_DENSITY = 9;
const MIN_POWER = 8, MAX_POWER = 24;   // m/s
const FIXED_POWER = 20;                // m/s: the player-facing cannon always fires at this speed (Milestone 18A)
const CANNON = { x: 1.8, y: (typeof process !== 'undefined' && process.env && process.env.M27B_CY) ? +process.env.M27B_CY : 13.5, muzzle: 1.1, minAngle: -35 };   // M27: the cannon stands on a cliff and can aim down into the trench
const MAT = {                           // density (kg/m² in 2-D), friction, restitution
  wood: [0.7, 0.6, 0.15], iron: [7.5, 0.4, 0.05], gem: [1.5, 0.5, 0.1], shot: [SHOT_DENSITY, 0.4, 0.1], stone: [0, 0.8, 0.05], felt: [0, 0.9, 0], rock: [2.5, 0.8, 0.05]
};

function Game(level, opts) {
  this.level = level;
  this.world = new pl.World({ gravity: V(0, GRAV) });
  this.world.setContinuousPhysics(true);
  this.t = 0; this.steps = 0; this.shots = 0; this.won = false; this.wonAt = null;
  this.parts = [];        // every body with art info, in creation order
  this.byName = {};
  this.welds = [];        // breakable connections
  this.ropes = [];
  this.pulleys = [];
  this.toBreak = [];
  this.events = [];       // {step, type, ...} for sound/feedback
  this.balls = [];
  this.level.build(this);
  // let the freshly built rig settle until every body is asleep, so play always starts from the same resting state
  this.settleSteps = 0;
  while (!(opts && opts.noSettle) && this.settleSteps < 900 && this.parts.some(b => b.isActive() && !b.isStatic() && b.isAwake())) { this.step(); this.settleSteps++; }
  this.t = 0; this.steps = 0; this.events.length = 0; this.won = false;
  // ---- impacts (Milestone 18C) ----
  // Every time a cannonball starts touching something we measure the impact itself: the speed at which the ball
  // closes in along the contact normal, times its mass (the impulse of a dead stop). That is what makes a square
  // hit strong and a glancing one weak. Damage is counted once per impact, never for a ball that merely rests,
  // rolls or slides against a part afterwards (18B counted those and missed part of the real blow).
  this.world.on('begin-contact', c => {
    const fa = c.getFixtureA(), fb = c.getFixtureB(), A = fa.getBody(), B = fb.getBody();
    const ua = A.getUserData(), ub = B.getUserData();
    const shotIsA = ua.kind === 'shot', shotIsB = ub.kind === 'shot';
    if (shotIsA === shotIsB) return;                       // only cannonball contacts here
    const S = shotIsA ? A : B, T = shotIsA ? B : A, ut = T.getUserData();
    const wm = c.getWorldManifold(null); if (!wm || !wm.points.length) return;
    const p = wm.points[0], nrm = wm.normal;               // normal points from fixture A to fixture B
    const vAt = (body) => { const v = body.getLinearVelocity(), w = body.getAngularVelocity(), r = pl.Vec2.sub(p, body.getWorldCenter()); return V(v.x - w * r.y, v.y + w * r.x); };
    const rel = pl.Vec2.sub(vAt(S), vAt(T));               // ball velocity relative to the target at the contact point
    const toward = shotIsA ? nrm : V(-nrm.x, -nrm.y);      // from the ball into the target
    const vn = Math.max(0, rel.x * toward.x + rel.y * toward.y), speed = rel.length();
    if (speed < 1) return;                                  // a ball settling or rolling: not an impact
    const blow = S.getMass() * vn;                          // N·s
    const ev = { step: this.steps, type: 'hit', target: ut.name, mat: ut.mat, kind: ut.kind, p: { x: p.x, y: p.y }, vn, speed, blow,
                 glancing: vn < 0.5 * speed, dir: { x: toward.x, y: toward.y } };
    const us = S.getUserData(); us.struck = us.struck || {};
    const repeat = us.struck[ut.name]; us.struck[ut.name] = true;   // a ball's rebound against the same part is felt, not counted again
    ev.repeat = !!repeat;
    if (ut.hp && !ut.broken && !repeat) {
      ut.damage = (ut.damage || 0) + blow; ut.hits = (ut.hits || 0) + 1;
      ev.damage = blow; ev.frac = Math.min(1, ut.damage / ut.hp);
      if (ut.damage >= ut.hp) { ut.broken = true; this.toBreak.push(ut.name); ev.breaks = true; }
    }
    this.events.push(ev);
  });
  this.world.on('post-solve', (c, imp) => {
    const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
    const n = imp.normalImpulses[0] + (imp.normalImpulses[1] || 0);
    if (n > 6 && a.getUserData().kind !== 'shot' && b.getUserData().kind !== 'shot')   // non-cannonball knocks, for sound/dust
      this.events.push({ step: this.steps, type: 'impact', n, a: a.getUserData().name, b: b.getUserData().name, p: c.getWorldManifold(null).points[0] });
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
Game.prototype.addShapes = function (name, opts, parts) {   // compound body: parts = [{box:[w,h,cx,cy]}] in body space
  const shapes = parts.map(p => pl.Box(p[0] / 2, p[1] / 2, V(p[2], p[3]), p[4] || 0));
  return this.add(name, Object.assign({}, opts, { art: Object.assign({ shape: 'compound', parts }, opts.art || {}) }), shapes);
};
Game.prototype.hinge = function (a, b, at, opts = {}) {
  const j = this.world.createJoint(pl.RevoluteJoint(Object.assign({}, opts), a, b, V(at[0], at[1])));
  if (opts.breakForce) this.welds.push({ j, breakForce: opts.breakForce, name: opts.name || (a.getUserData().name + '~' + b.getUserData().name), broken: false });
  return j;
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
  if (this.level.preStep) this.level.preStep(this);   // M26: buoyancy, drag and water transfer
  this.world.step(DT, VEL_IT, POS_IT);
  this.t += DT; this.steps++;
  for (const w of this.welds) {
    if (w.broken) continue;
    if (!w.j.getBodyA().isActive() || !w.j.getBodyB().isActive()) continue;
    const f = w.j.getReactionForce(1 / DT).length();
    w.peak = Math.max(w.peak || 0, f);
    if (f > w.breakForce) { const at = w.j.getAnchorA(); w.j.getBodyA().setAwake(true); w.j.getBodyB().setAwake(true); this.world.destroyJoint(w.j); w.broken = true; this.events.push({ step: this.steps, type: 'snap', name: w.name, f, p: { x: at.x, y: at.y } }); }
  }
  for (const name of this.toBreak) { const b = this.byName[name]; const p = b.getPosition(); b.setActive(false); this.events.push({ step: this.steps, type: 'shatter', name, p: { x: p.x, y: p.y } }); }
  this.toBreak.length = 0;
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
  const q = this.level.quietV || 0.05;   // a slow, damped mechanism needs a finer threshold
  if (this.level.busy && this.level.busy(this)) return false;   // M26: water still moving
  for (const b of this.parts) {
    if (!b.isActive() || b.isStatic() || !b.isAwake()) continue;
    if (b.getLinearVelocity().length() > q || Math.abs(b.getAngularVelocity()) > q) return false;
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


const CC = { Game, DT, GRAV, W, H, FLOOR, VIEW_TOP, CANNON, SHOT_R, MIN_POWER, MAX_POWER, FIXED_POWER, pl, V, levels: {} };
root.CC = CC;
if (typeof module !== 'undefined') module.exports = CC;
})(typeof globalThis !== 'undefined' ? globalThis : this);

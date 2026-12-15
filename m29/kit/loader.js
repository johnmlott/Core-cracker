/* Core Cracker parts kit: turns a level file (JSON data) into a playable level (browser and Node).
   A level file lists PARTS (instances of the reusable prefabs in prefabs.json, in build order), the WIN and LOSE rules,
   STARS, and an ANALYSIS section the scorecard reads. Nothing in a level file is code: values are numbers or
   "=expressions" (kit/expr.js), and parts refer to each other by id ("@crane", "@causeway.top").
   The loader keeps the exact order of every body and joint, which is what makes a rebuilt level replay bit for bit
   like the hand-written original (Box2D's results depend on creation order). */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const E = root.CCExpr || require('./expr.js');
const { W, H, FLOOR, pl, V } = CC;
const D2R = Math.PI / 180;
const CONSTS = { W, H, FLOOR, PI: Math.PI, D2R };
const FORMAT = 'core-cracker-level', VERSION = 1;

function fail(msg) { throw new Error('level file: ' + msg); }

// A part instance: its parameters resolve lazily (so a part may read a later part's parameters), its bodies, surfaces
// and anchors exist once it has been built.
function Part(level, spec, prefab, g) {
  this.level = level; this.spec = spec; this.prefab = prefab; this.g = g; this.id = spec.id;
  this.cache = {}; this.bodies = {}; this.props = {}; this.built = false;
}
Part.prototype.param = function (name) {
  if (name in this.cache) return this.cache[name];
  let raw;
  if (this.spec.params && name in this.spec.params) raw = this.spec.params[name];
  else if (this.prefab.let && name in this.prefab.let) raw = this.prefab.let[name];
  else if (this.prefab.params && name in this.prefab.params) raw = this.prefab.params[name];
  else return undefined;
  if (raw === null) fail(`part "${this.id}" needs parameter "${name}"`);
  this.cache[name] = undefined;                                   // guards against a parameter defined by itself
  const v = this.value(raw); this.cache[name] = v; return v;
};
// resolve a raw value in this part's scope: numbers, booleans, arrays, objects, "=expr", "@ref"
Part.prototype.value = function (raw) {
  if (Array.isArray(raw)) return raw.map(x => this.value(x));
  if (raw && typeof raw === 'object') { const o = {}; for (const k in raw) o[k] = this.value(raw[k]); return o; }
  if (typeof raw === 'string' && raw[0] === '=') return E.evaluate(raw.slice(1), n => this.lookup(n), CONSTS);
  if (typeof raw === 'string' && raw[0] === '@') return this.level.ref(raw.slice(1));
  return raw;
};
// a name inside an expression: "@other.path" or a local path (body key, derived value, parameter)
Part.prototype.lookup = function (path) {
  if (path[0] === '@') return this.level.ref(path.slice(1));
  return this.get(path.split('.'));
};
Part.prototype.get = function (segs) {
  const [h, ...rest] = segs; let v;
  if (h in this.bodies) v = rest.length ? this.props[h] : this.bodies[h];
  else if ((v = this.param(h)) !== undefined) {}
  else if (this.prefab.surfaces && h in this.prefab.surfaces) v = this.surface(h);
  else if (this.prefab.anchors && h in this.prefab.anchors) v = this.value(this.prefab.anchors[h]);
  else fail(`part "${this.id}" has no "${h}"`);
  return dig(v, rest, this.id + '.' + segs.join('.'));
};
Part.prototype.surface = function (name) { const s = this.value(this.prefab.surfaces[name]); return { x0: s[0], y0: s[1], x1: s[2], y1: s[3] }; };
Part.prototype.main = function () { return this.bodies[this.prefab.main || 'body'] || this.bodies[Object.keys(this.bodies)[0]]; };
function dig(v, rest, where) {
  for (const s of rest) {
    if (v instanceof Part) { v = v.get([s]); continue; }
    if (v === undefined || v === null || !(s in Object(v))) fail('cannot read ' + where);
    v = v[s];
  }
  return v;
}

function Level(spec, prefabs) {
  if (spec.format !== FORMAT) fail('format must be "' + FORMAT + '"');
  if (spec.version !== VERSION) fail('unsupported version ' + spec.version + ' (this kit reads version ' + VERSION + ')');
  this.spec = spec; this.prefabs = prefabs.prefabs; this.parts = {}; this.order = [];
  const ids = new Set();
  for (const p of spec.parts) {
    if (!p.id || ids.has(p.id)) fail('every part needs a unique id (' + p.id + ')'); ids.add(p.id);
    if (!this.prefabs[p.type]) fail(`part "${p.id}": unknown type "${p.type}"`);
  }
}
Level.prototype.instantiate = function (g) {
  this.parts = {}; this.order = [];
  for (const p of this.spec.parts) { const part = new Part(this, p, this.prefabs[p.type], g); this.parts[p.id] = part; this.order.push(part); }
};
Level.prototype.ref = function (path) {
  const [id, ...rest] = path.split('.'), part = this.parts[id];
  if (!part) fail('no part "' + id + '"');
  return rest.length ? part.get(rest) : part;
};
const BODY_KEYS = ['static', 'mat', 'kind', 'density', 'group', 'angle', 'angularDamping', 'linearDamping', 'bullet'];
Level.prototype.buildPart = function (g, part) {
  const pf = part.prefab, names = part.spec.names || {};
  const bodyOf = r => { if (typeof r === 'string' && r[0] !== '=' && r[0] !== '@') return part.bodies[r]; const v = part.value(r); return v instanceof Part ? v.main() : v; };
  for (const it of pf.build) {
    if (it.prim) {
      const val = k => { let raw = it[k]; if (it.select && it.select[k]) raw = raw[part.param(it.select[k])]; return part.value(raw); };
      const name = names[it.key] || it.name.replace('{id}', part.id);
      const opts = {}; for (const k of BODY_KEYS) if (it[k] !== undefined) opts[k] = val(k);
      const art = it.art ? part.value(it.art) : {}; if (it.hp !== undefined) art.hp = val('hp');
      if (Object.keys(art).length) opts.art = art;
      const pr = {}; for (const k of ['x', 'y', 'w', 'h', 'r', 'angle']) if (it[k] !== undefined) pr[k] = k === 'angle' ? opts.angle : val(k);
      const fr = it.friction !== undefined ? val('friction') : undefined;
      let b;
      if (it.prim === 'box') b = g.box(name, pr.x, pr.y, pr.w, pr.h, opts);
      else if (it.prim === 'ball') b = g.ball(name, pr.x, pr.y, pr.r, opts);
      else if (it.prim === 'poly') b = g.poly(name, pr.x, pr.y, val('points'), opts);
      else if (it.prim === 'compound') b = g.addShapes(name, Object.assign({ x: pr.x, y: pr.y }, opts), val('shapes'));
      else fail('unknown primitive ' + it.prim);
      if (fr !== undefined) b.getFixtureList().setFriction(fr);
      part.bodies[it.key] = b; part.props[it.key] = pr;
      b.getUserData().part = part.id; b.getUserData().partType = part.spec.type;
    } else if (it.joint) {
      const A = bodyOf(it.a), B = bodyOf(it.b), v = k => part.value(it[k]);
      if (it.joint === 'hinge') g.hinge(A, B, v('at'), { enableLimit: v('enableLimit'), lowerAngle: v('lowerAngle'), upperAngle: v('upperAngle') });
      else if (it.joint === 'weld') g.weld(A, B, v('at'), v('breakForce'), it.name);
      else if (it.joint === 'prismatic') { const at = v('at'), ax = v('axis');
        g.world.createJoint(pl.PrismaticJoint({ enableLimit: v('enableLimit'), lowerTranslation: v('lowerTranslation'), upperTranslation: v('upperTranslation') }, A, B, V(at[0], at[1]), V(ax[0], ax[1]))); }
      else if (it.joint === 'rod') { const la = v('localA'), wb = v('worldB'), wa = A.getWorldPoint(V(la[0], la[1])), pb = V(wb[0], wb[1]);
        g.world.createJoint(pl.DistanceJoint({ frequencyHz: 0, dampingRatio: 0 }, A, B, wa, pb));
        g.rods = (g.rods || []).concat([{ a: A, la: A.getLocalPoint(wa), b: B, lb: B.getLocalPoint(pb) }]); }
      else fail('unknown joint ' + it.joint);
    } else if (it.do === 'neverSleep') bodyOf(it.body).setSleepingAllowed(false);
    else fail('unknown build step in ' + part.spec.type);
  }
  part.built = true;
};

// make a playable level object (the same shape the hand-written levels have)
function load(spec, prefabs) {
  const lv = new Level(spec, prefabs);
  const L = {
    id: spec.id, title: spec.title, goal: spec.goal, maxShots: spec.maxShots, stars: spec.stars, quietV: spec.quietV,
    spec, kit: lv, P: {},
    build(g) { lv.instantiate(g); for (const part of lv.order) lv.buildPart(g, part); g.kit = lv; },
    won: null, lost: null
  };
  if (spec.cannon) L.cannon = spec.cannon;
  // rules are resolved once against a scratch build of the parts' parameters (no physics needed for numbers)
  lv.instantiate(null);
  const num = r => (typeof r === 'string' && (r[0] === '=' || r[0] === '@')) ? lv.order[0].value(r) : r;
  const Wn = spec.win;
  if (Wn.type !== 'restInBasin') fail('unknown win type ' + Wn.type);
  const basin = lv.ref(Wn.basin.slice(1)), bx0 = basin.param('x0'), bx1 = basin.param('x1'), below = num(Wn.below), vmax = num(Wn.maxSpeed), need = Wn.steps;
  // every part's resolved parameters, by part id (read-only data for tools and the player page)
  for (const part of lv.order) { const o = {}; for (const k of Object.keys(part.prefab.params || {}).concat(Object.keys(part.spec.params || {})))
    { const v = part.param(k); if (!(v instanceof Part)) o[k] = v; } L.P[part.id] = o; }
  L.P.basin = { x0: bx0, x1: bx1, pit: basin.param('pit'), lip: basin.param('lip'), wall: basin.param('wall') };
  L.won = g => { const gm = g.byName[Wn.gem], p = gm.getPosition();
    const inside = gm.isActive() && p.x > bx0 && p.x < bx1 && p.y > below && gm.getLinearVelocity().length() < vmax;
    g.inBasinSteps = inside ? (g.inBasinSteps || 0) + 1 : 0; return g.inBasinSteps >= need; };
  const rules = (spec.lose || []).map(r => ({ say: r.say, body: r.body, inactive: !!r.inactive,
    xGt: r.xGt === undefined ? -Infinity : num(r.xGt), xLt: r.xLt === undefined ? Infinity : num(r.xLt), yGt: r.yGt === undefined ? -Infinity : num(r.yGt) }));
  L.lost = g => {
    if (g.won) return '';
    for (const r of rules) { const b = g.byName[r.body];
      if (r.inactive) { if (!b.isActive()) return r.say; continue; }
      const p = b.getPosition(); if (p.x > r.xGt && p.x < r.xLt && p.y > r.yGt) return r.say; }
    return '';
  };
  return L;
}
const Kit = { load, FORMAT, VERSION };
CC.kit = Kit;
if (typeof module !== 'undefined') module.exports = Kit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

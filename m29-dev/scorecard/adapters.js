// Scorecard adapters (developer only). One interface for every level the scorecard can read:
//   kit levels  — any level file built with the M28 parts kit (m29/levels/*.json); everything comes from the file
//   legacy:m26, legacy:m27b — the hand-written M26 and M27B, through their own explorers, with an analysis section
//                kept beside the scorecard (m29-dev/scorecard/legacy/*.json) in the same vocabulary as level files
// Interface: { name, L, stars, P, fresh(), snap(g), restore(s), windows(g, step), signature(g), replay(seq),
//              lost(g), facts(g, hits), analysis }
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');

// ---------- the shared analysis vocabulary: zones, state signature, method conditions ----------
function makeAnalysis(A, g0, evalv) {
  const zones = (A.zones || []).map(z => ({ name: z.name, body: z.body, needsActive: !!z.needsActive,
    x: (z.x || [null, null]).map(v => v === null ? null : evalv(v)), y: (z.y || [null, null]).map(v => v === null ? null : evalv(v)) }));
  const inR = (v, r) => (r[0] === null || v > r[0]) && (r[1] === null || v < r[1]);
  function zone(x, y, g) {
    for (const z of zones) {
      let px = x, py = y;
      if (z.body) { const b = g.byName[z.body]; if (z.needsActive && !b.isActive()) continue; const lp = b.getLocalPoint({ x, y }); px = lp.x; py = lp.y; }
      if (inR(px, z.x) && inR(py, z.y)) return z.name;
    }
    return 'other';
  }
  const zoneOf = (g, n) => { const b = g.byName[n]; return b.isActive() ? zone(b.getPosition().x, b.getPosition().y, g) : 'gone'; };
  const balls = g => { const r = {}; for (const b of g.balls) if (b.isActive()) { const z = zone(b.getPosition().x, b.getPosition().y, g); if (z !== 'other') r[z] = (r[z] || 0) + 1; } return r; };
  const deg = (g, n) => g.byName[n].getAngle() * 180 / Math.PI;
  function cond(c, g, hits) {
    if (c.broken) return !g.byName[c.broken].isActive();
    if (c.notBroken) return g.byName[c.notBroken].isActive();
    if (c.angleBelow) return g.byName[c.angleBelow[0]].isActive() && deg(g, c.angleBelow[0]) < c.angleBelow[1];
    if (c.angleAbove) return g.byName[c.angleAbove[0]].isActive() && deg(g, c.angleAbove[0]) > c.angleAbove[1];
    if (c.zone) return zoneOf(g, c.zone[0]) === c.zone[1];
    if (c.notZone) return zoneOf(g, c.notZone[0]) !== c.notZone[1];
    if (c.ballsIn) return (balls(g)[c.ballsIn[0]] || 0) >= c.ballsIn[1];
    if (c.hit) return hits.includes(c.hit);
    if (c.notHit) return !hits.includes(c.notHit);
    if (c.custom) return !!c.custom(g, hits);
    throw new Error('unknown condition ' + JSON.stringify(c));
  }
  // the method each sub-goal was achieved by (first matching method in the designer's order)
  function methods(g, hits) {
    const r = {};
    for (const sg of A.subgoals || []) { const m = sg.methods.find(m => (m.when || []).every(c => cond(c, g, hits))); r[sg.id] = m ? m.name : 'unclassified'; }
    return r;
  }
  function signature(g) {
    const S = A.state || {}, parts = [];
    for (const n of S.breakables || []) { const u = g.byName[n].getUserData(); parts.push(n + ':' + (u.broken ? 'X' : Math.min(2, Math.floor(3 * (u.damage || 0) / u.hp)))); }
    const q = n => { const b = g.byName[n]; if (!b.isActive()) return 'X'; const p = b.getPosition(); return Math.round(p.x) + ',' + Math.round(p.y); };
    return [parts.join(' '), ...(S.positions || []).map(n => n + ' ' + q(n)), ...(S.angles || []).map(([n, k]) => n + ' ' + Math.round(deg(g, n) / k)), 'balls ' + JSON.stringify(balls(g))].join(' | ');
  }
  // what a win physically did, with NO reference to the designer's sub-goals or methods: which breakable parts are
  // gone, where every loose body that moved ended up, which jointed mechanisms changed position, where cannonballs
  // came to rest (outside the basin), and whether a shot struck the gem. Two wins with the same fingerprint did the
  // same thing to the world, whatever the order or the exact angles.
  function fingerprint(g, g0, hits) {
    const f = [];
    for (const b of g.parts) { const u = b.getUserData(); if (u.kind === 'shot' || u.name === (A.gem || 'gem')) continue;
      const b0 = g0.byName[u.name]; if (!b0) continue;
      if (u.hp && !b.isActive() && b0.isActive()) { f.push('broke ' + u.name); continue; }
      if (b.isStatic() || !b.isActive()) continue;
      const p = b.getPosition(), p0 = b0.getPosition(), moved = Math.hypot(p.x - p0.x, p.y - p0.y), turned = Math.abs(b.getAngle() - b0.getAngle()) * 180 / Math.PI;
      const jointed = !!b.getJointList();
      if (jointed && (turned > 10 || moved > 0.5)) f.push(u.name + ' moved (' + (turned > 10 ? Math.round((b.getAngle() - b0.getAngle()) * 180 / Math.PI) + '°' : Math.round(moved * 10) / 10 + ' m') + ')');
      else if (!jointed && moved > 1) f.push(u.name + ' → ' + zone(p.x, p.y, g));
    }
    const bz = balls(g); for (const z of Object.keys(bz).sort()) if (z !== 'basin') f.push('cannonballs in ' + z);
    if (hits.includes(A.gem || 'gem')) f.push('a shot pushed the gem');
    return f.map(x => x.replace(/\((-?\d+)°\)/, (m, d) => '(' + (Math.round(d / 15) * 15) + '°)')).sort();
  }
  return { zone, zoneOf, balls, methods, signature, fingerprint, spec: A };
}

// ---------- kit levels ----------
function kitAdapter(file) {
  const CC = require(path.join(ROOT, 'm29/kit/engine.js')), Kit = require(path.join(ROOT, 'm29/kit/loader.js'));
  const spec = JSON.parse(fs.readFileSync(file, 'utf8')), prefabs = require(path.join(ROOT, 'm29/kit/prefabs.json'));
  const L = Kit.load(spec, prefabs), P = CC.FIXED_POWER, V = CC.V;
  const A = spec.analysis || {}; const SKIP = new Set(A.ignoreTargets || []), FINE = new Set(A.fineTargets || []);
  const g0 = new CC.Game(L, { noSettle: true });
  const an = makeAnalysis(A, g0, v => L.kit.order[0].value(v));
  function snap(g) {
    return { shots: g.shots, won: g.won, inBasin: g.inBasinSteps || 0,
      bodies: g.parts.map(b => { const u = b.getUserData(), p = b.getPosition(), v = b.getLinearVelocity();
        return [u.name, b.isActive(), p.x, p.y, b.getAngle(), v.x, v.y, b.getAngularVelocity(), u.damage || 0, u.hits || 0, !!u.broken]; }),
      welds: g.welds.map(w => w.broken) };
  }
  function restore(s) {
    const g = new CC.Game(L, { noSettle: true });
    for (const [n, act, x, y, a, vx, vy, w, dmg, hits, broken] of s.bodies) {
      let b = g.byName[n];
      if (!b) { b = g.ball(n, x, y, CC.SHOT_R, { mat: 'shot', bullet: true, kind: 'shot' }); g.balls.push(b); }
      b.setTransform(V(x, y), a); b.setLinearVelocity(V(vx, vy)); b.setAngularVelocity(w);
      const u = b.getUserData(); u.damage = dmg; u.hits = hits; u.broken = broken;
      if (!act) b.setActive(false);
    }
    g.welds.forEach((w, i) => { if (s.welds[i] && !w.broken) { g.world.destroyJoint(w.j); w.broken = true; } });
    g.shots = s.shots; g.won = s.won; g.inBasinSteps = s.inBasin; return g;
  }
  function windows(g, step) {
    const hits = []; for (let a = 1; a <= 89 + 1e-9; a = +(a + step).toFixed(3)) hits.push([a, g.preview(a, P, 600).hit]);
    const w = []; for (const [a, h] of hits) { const l = w[w.length - 1]; if (l && l.hit === h && Math.abs(a - l.a1 - step) < 1e-6) l.a1 = a; else w.push({ hit: h, a0: a, a1: a }); }
    const out = [], q = v => +(v / 0.5).toFixed(0) * 0.5;   // M29: aim points on a 0.5° grid, which the page (0.1° steps) can fire exactly
    for (const x of w) { if (!x.hit || SKIP.has(x.hit) || x.a1 - x.a0 < step) continue;
      const base = { hit: x.hit, a0: x.a0, a1: x.a1 };
      out.push(Object.assign({ a: q((x.a0 + x.a1) / 2) }, base));
      if (FINE.has(x.hit) && x.a1 - x.a0 >= 1) for (const f of [0.2, 0.4, 0.6, 0.8]) out.push(Object.assign({ a: q(x.a0 + f * (x.a1 - x.a0)), fine: true }, base)); }
    return out;
  }
  const replay = seq => { const g = new CC.Game(L); for (const a of seq) { g.shootAndSettle(a, P, 25); if (g.won) break; } return g; };
  return { name: spec.id + ' (kit: ' + path.basename(file) + ')', kind: 'kit', L, CC, P, stars: spec.stars, maxShots: spec.maxShots,
    fresh: () => new CC.Game(L), snap, restore, windows, signature: an.signature, replay, lost: g => L.lost(g), an,
    connections: kitConnections(L, CC) };
}
// what is physically tied to what (for readability diagnostics): joints between named bodies, by type
function kitConnections(L, CC) {
  const g = new CC.Game(L, { noSettle: true }), out = [];
  for (let j = g.world.getJointList(); j; j = j.getNext()) out.push({ type: j.getType(), a: j.getBodyA().getUserData().name, b: j.getBodyB().getUserData().name });
  return out;
}

// ---------- legacy hand-written levels (M26, M27B) ----------
function legacyAdapter(id) {
  const S = require(path.join(ROOT, id + '-dev/solver.js')), L = S.load(), M = S.make(L), CC = S.CC;
  const A = JSON.parse(fs.readFileSync(path.join(__dirname, 'legacy', id + '.json'), 'utf8'));
  const g0 = new CC.Game(L, { noSettle: true });
  const evalv = v => typeof v === 'number' ? v : Function('P', 'FLOOR', '"use strict"; return (' + v.slice(1) + ');')(L.P, CC.FLOOR);   // legacy specs read the level's own P block
  const an = makeAnalysis(A, g0, evalv);
  const connections = []; for (let j = g0.world.getJointList(); j; j = j.getNext()) connections.push({ type: j.getType(), a: j.getBodyA().getUserData().name, b: j.getBodyB().getUserData().name });
  return { name: L.title + ' (' + id.toUpperCase() + ', hand-written)', kind: 'legacy', L, CC, P: CC.FIXED_POWER, stars: L.stars, maxShots: L.maxShots,
    fresh: () => new CC.Game(L), snap: M.snap, restore: M.restore, windows: M.windows, signature: M.signature, replay: M.replay, lost: g => L.lost(g), an, connections };
}

module.exports = function (arg) {
  if (arg.startsWith('legacy:')) return legacyAdapter(arg.slice(7));
  return kitAdapter(path.resolve(arg));
};

// M28 Phase A: is the data-built Stone Orchard the same level as the hand-written one? (developer only)
//   node m28-dev/equivalence.js
// Compares the ORIGINAL (m24/engine.js + m24/level.js, untouched) with the KIT build (m28/kit + m28/levels/m24-stone-orchard.json)
// on: the built world (every body, fixture, joint, flag), the settled start, the aim preview at 357 angles, and full
// step-by-step runs of representative winning, losing and wasteful shot sequences (every body's position, angle and
// velocity after EVERY physics step, every hit / damage / break / snap event, victory step, lose reason).
// Exact equality is required everywhere: no tolerance.
'use strict';
const C0 = require('../m24/engine.js'); require('../m24/level.js');
const L0 = C0.levels.M24;
delete globalThis.CC; delete require.cache[require.resolve('../m24/engine.js')];
const C1 = require('../m28/kit/engine.js'), Kit = require('../m28/kit/loader.js');
const L1 = Kit.load(require('../m28/levels/m24-stone-orchard.json'), require('../m28/kit/prefabs.json'));
const P = C0.FIXED_POWER;
let pass = 0, fail = 0; const out = [];
const ok = (n, c, i) => { c ? pass++ : fail++; out.push((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  — ' + i : '')); };
const head = t => out.push('\n== ' + t);

// ---------- 1. the built world, before and after the opening settle ----------
const fx = f => { const s = f.getShape(), t = s.getType(), d = { t, density: f.getDensity(), friction: f.getFriction(), restitution: f.getRestitution(), group: f.getFilterGroupIndex(), sensor: f.isSensor() };
  if (t === 'circle') { d.r = s.getRadius(); d.c = [s.m_p.x, s.m_p.y]; } else d.v = s.m_vertices.map(v => [v.x, v.y]); return d; };
const art = u => { const o = Object.assign({}, u); delete o.part; delete o.partType; return o; };
const bodyDesc = b => ({ name: b.getUserData().name, type: b.getType(), p: [b.getPosition().x, b.getPosition().y], a: b.getAngle(), v: [b.getLinearVelocity().x, b.getLinearVelocity().y], w: b.getAngularVelocity(),
  mass: b.getMass(), I: b.getInertia(), ld: b.m_linearDamping, ad: b.m_angularDamping, bullet: b.isBullet(), sleepOK: b.isSleepingAllowed(), awake: b.isAwake(), active: b.isActive(),
  fixtures: (() => { const r = []; for (let f = b.getFixtureList(); f; f = f.getNext()) r.push(fx(f)); return r; })(), art: art(b.getUserData()) });
const jointDesc = j => { const d = { type: j.getType(), a: j.getBodyA().getUserData().name, b: j.getBodyB().getUserData().name, anchorA: [j.getAnchorA().x, j.getAnchorA().y], anchorB: [j.getAnchorB().x, j.getAnchorB().y], cc: j.getCollideConnected() };
  for (const k of ['m_lowerAngle', 'm_upperAngle', 'm_enableLimit', 'm_lowerTranslation', 'm_upperTranslation', 'm_length', 'm_frequencyHz', 'm_dampingRatio', 'm_referenceAngle']) if (j[k] !== undefined) d[k] = j[k];
  if (j.m_localXAxisA) d.axis = [j.m_localXAxisA.x, j.m_localXAxisA.y]; return d; };
const worldDesc = g => { const j = []; for (let x = g.world.getJointList(); x; x = x.getNext()) j.push(jointDesc(x));
  return { bodies: g.parts.map(bodyDesc), joints: j, welds: g.welds.map(w => [w.name, w.breakForce]), rods: (g.rods || []).map(r => [r.a.getUserData().name, r.la.x, r.la.y, r.b.getUserData().name, r.lb.x, r.lb.y]) }; };
const firstDiff = (a, b, path = '') => { if (typeof a !== typeof b) return path + ' type';
  if (a && typeof a === 'object') { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) { const d = firstDiff(a[k], b[k], path + '.' + k); if (d) return d; } return null; }
  return Object.is(a, b) ? null : path + ': ' + a + ' vs ' + b; };
head('the built world (bodies, fixtures, materials, joints, limits, flags)');
{ const a = worldDesc(new C0.Game(L0, { noSettle: true })), b = worldDesc(new C1.Game(L1, { noSettle: true }));
  const d = firstDiff(a, b); ok('Identical as built: ' + a.bodies.length + ' bodies, ' + a.joints.length + ' joints, every value bit for bit', !d, d || 'no difference'); }
{ const g0 = new C0.Game(L0), g1 = new C1.Game(L1), d = firstDiff(worldDesc(g0), worldDesc(g1));
  ok('Identical after the opening settle (' + g0.settleSteps + ' steps)', !d && g0.settleSteps === g1.settleSteps, d || 'no difference'); }

// ---------- 2. aim preview ----------
head('aim preview');
{ const g0 = new C0.Game(L0), g1 = new C1.Game(L1); let bad = null, n = 0;
  for (let a = 1; a <= 89.001; a = +(a + 0.25).toFixed(2)) { const p0 = g0.preview(a, P, 600), p1 = g1.preview(a, P, 600); n++;
    if (p0.hit !== p1.hit || p0.pts.length !== p1.pts.length || p0.pts.some((q, i) => q.x !== p1.pts[i].x || q.y !== p1.pts[i].y)) { bad = a; break; } }
  ok('The preview hits the same part along the same path at all ' + n + ' angles (1°–89°, 0.25° apart)', bad === null, bad === null ? '' : 'first difference at ' + bad + '°'); }

// ---------- 3. full runs, compared after every physics step ----------
const stepState = g => g.parts.map(b => { const p = b.getPosition(), v = b.getLinearVelocity(); return [b.getUserData().name, b.isActive(), p.x, p.y, b.getAngle(), v.x, v.y, b.getAngularVelocity()]; });
const evKey = e => JSON.stringify(e);
function lockstep(seq) {
  const g0 = new C0.Game(L0), g1 = new C1.Game(L1); let steps = 0, diff = null;
  const cmp = () => { steps++; if (diff) return; const a = stepState(g0), b = stepState(g1);
    if (a.length !== b.length) { diff = 'body count at step ' + steps; return; }
    for (let i = 0; i < a.length; i++) for (let k = 0; k < a[i].length; k++) if (!Object.is(a[i][k], b[i][k])) { diff = `step ${steps}: ${a[i][0]} field ${k} ${a[i][k]} vs ${b[i][k]}`; return; } };
  for (const ang of seq) {
    g0.fire(ang, P); g1.fire(ang, P);
    const end = g0.steps + Math.round(25 / C0.DT); let s0 = 0, s1 = 0;
    while (g0.steps < end) { g0.step(); g1.step(); cmp();
      if (g0.steps % 6 === 0) { s0 = g0.quiet() ? s0 + 1 : 0; s1 = g1.quiet() ? s1 + 1 : 0; if (s0 !== s1) diff = diff || 'settle detection differs at step ' + steps; if (s0 >= 3) break; } }
    if (g0.won || g1.won) break;
  }
  const e0 = g0.events.map(evKey), e1 = g1.events.map(evKey);
  const evDiff = e0.length !== e1.length ? 'event count ' + e0.length + ' vs ' + e1.length : (e0.findIndex((e, i) => e !== e1[i]) + 1 || 0);
  const dmg = g => g.parts.map(b => { const u = b.getUserData(); return [u.name, u.damage || 0, u.hits || 0, !!u.broken]; });
  return { steps, diff, evDiff, events: e0.length, hits: g0.events.filter(e => e.type === 'hit').length, breaks: g0.events.filter(e => e.breaks).length,
    won: [g0.won, g1.won], wonAt: [g0.wonAt, g1.wonAt], lost: [L0.lost(g0), L1.lost(g1)], dmg: firstDiff(dmg(g0), dmg(g1)), welds: firstDiff(g0.welds.map(w => w.broken), g1.welds.map(w => w.broken)) };
}
// representative sequences: the shortest win of each of the five strategy families, wins with wasted shots, losses of
// every kind the level reports, mistakes the analysis found, and a run that simply uses up its shots
const CASES = [
  ['win: stone to crane, cannonballs to bridge (3)', [16.5, 49, 28]],
  ['win: gate broken, stone to bridge (4)', [16.5, 52.75, 31.75, 31.75]],
  ['win: cannonballs to crane, stone to bridge (4)', [16.5, 59.75, 59.5, 53]],
  ['win: gate broken, cannonballs to bridge (4)', [16.5, 74.25, 31.75, 31.75]],
  ['win: stone to crane, bridge broken (4)', [31.75, 49, 77.25, 16.5]],
  ['win after a wasted first shot into the crane (5)', [43.5, 16.5, 43.5, 49, 36.5]],
  ['loss: gem falls into the ravine', [24.75, 49]],
  ['loss: gem bounces out of the basin', [74.25, 16.5, 13, 49]],
  ['mistake: stone released to the bridge before the stones are cleared (no win)', [52.75, 16.5, 31.75, 31.75, 49]],
  ['mistake: shots into the causeway', [16.5, 13, 13, 13]],
  ['out of shots: ten shots that never finish', [13, 26.5, 40, 60, 70, 80, 85, 13, 26.5, 40]]
];
head('step-by-step runs (positions, angles, velocities after every step; events; damage; result)');
for (const [name, seq] of CASES) {
  const r = lockstep(seq);
  const same = !r.diff && r.evDiff === 0 && !r.dmg && !r.welds && r.won[0] === r.won[1] && r.wonAt[0] === r.wonAt[1] && r.lost[0] === r.lost[1];
  ok(name + ' ' + JSON.stringify(seq), same, same ? `${r.steps} steps, ${r.events} events (${r.hits} hits, ${r.breaks} breaks), ${r.won[0] ? 'won at step ' + r.wonAt[0] : (r.lost[0] || 'not won')}`
    : JSON.stringify({ diff: r.diff, ev: r.evDiff, dmg: r.dmg, welds: r.welds, won: r.won, wonAt: r.wonAt, lost: r.lost }));
}
head('deterministic replay of the kit build');
{ const run = () => { const g = new C1.Game(L1); for (const a of CASES[1][1]) g.shootAndSettle(a, P, 25); return JSON.stringify(stepState(g)) + g.wonAt; };
  ok('Two runs of the kit build give bit-identical results', run() === run()); }
console.log(out.join('\n') + `\n\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

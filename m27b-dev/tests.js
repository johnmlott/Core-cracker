// Milestone 27B tests (developer only): node m27b-dev/tests.js [--quick]
// Physics requirements are PASS/FAIL. The strategic-depth measurements that decide the stop condition are INFO lines.
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L), CC = require('../m27b/shared/engine.js');
const QUICK = process.argv.includes('--quick'), PARTS = new Set(L.dev.parts);
let pass = 0, fail = 0; const t0 = Date.now();
const ok = (n, c, i) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  — ' + i : '')); };
const info = (n, v) => console.log('INFO ' + n + (v !== undefined ? '  — ' + v : ''));
const play = seq => { const g = M.replay(seq); for (let i = 0; i < 900 && !g.won && !L.lost(g); i++) g.step(); return g; };
const vis = g => { const b = {}; for (const w of M.windows(g, 0.25)) if (PARTS.has(w.hit) && (!b[w.hit] || w.a1 - w.a0 > b[w.hit].a1 - b[w.hit].a0)) b[w.hit] = w; return b; };
const route = names => { const seq = []; for (const n of names) { const w = vis(play(seq))[n]; if (!w) return null; seq.push(w.a); } return seq; };   // aim from the real cannon
const deg = b => b.getAngle() * 180 / Math.PI;

console.log('— stability and objective');
{ const g = new CC.Game(L), s0 = g.snapshot(); for (let i = 0; i < 1800; i++) g.step(); let d = 0;
  g.snapshot().forEach((b, i) => { d = Math.max(d, Math.abs(b[1] - s0[i][1]), Math.abs(b[2] - s0[i][2]), Math.abs(b[3] - s0[i][3])); });
  ok('Nothing moves in 30 s before the first shot', d < 1e-3, d.toExponential(2));
  const r = play(route(['gate'])); ok('Opening the gate first does not win (the gem waits on the far span)', !r.won && !L.lost(r)); }

console.log('— reachability from the actual cannon');
{ const v = vis(new CC.Game(L)); ok('Upper and lower supports are both hittable at the start (leg1L, leg2L, crib1L)', v.leg1L && v.leg2L && v.crib1L, Object.keys(v).join(', '));
  ok('The far pier\'s crib is hidden at the start', !v.crib2L);
  const a = vis(play(route(['crib1L']))); ok('Sinking the near pier reveals the far pier\'s crib', !!a.crib2L, a.crib2L && (a.crib2L.a1 - a.crib2L.a0 + 0.25) + '° window'); }

const FAM = { high: ['leg1L', 'leg2L', 'gate'], sunken: ['crib1L', 'crib2L', 'gate'], mixed: ['crib1L', 'leg2L', 'gate'] };
console.log('— strategies (aimed at the centre of each window, from the cannon)');
const ends = {};
for (const [k, names] of Object.entries(FAM)) { const seq = route(names), g = seq && play(seq);
  ok(`${k}: ${names.join(' > ')} wins`, g && g.won, seq && JSON.stringify(seq));
  if (seq) { const h = M.replay(seq.slice(0, -1)); ends[k] = ['span1', 'span2'].map(n => n + ' y ' + h.byName[n].getPosition().y.toFixed(1) + ' ' + deg(h.byName[n]).toFixed(0) + '°').join(', '); } }
info('Structure each strategy builds before the gate opens', Object.entries(ends).map(([k, v]) => k + ': ' + v).join(' | '));

console.log('— the gem crosses physically');
{ const g = M.replay(route(['leg1L', 'leg2L'])); g.byName.gate.setActive(false); const seen = new Set(); let t = 0;
  for (; t < 1800 && !g.won; t++) { g.step(); for (let c = g.world.getContactList(); c; c = c.getNext()) if (c.isTouching()) { const a = c.getFixtureA().getBody().getUserData().name, b = c.getFixtureB().getBody().getUserData().name; if (a === 'gem') seen.add(b); if (b === 'gem') seen.add(a); } }
  ok('High route: the gem rolls on span2 and span1 and ends in the basin', g.won && seen.has('span2') && seen.has('span1'), [...seen].join(',') + ' won=' + g.won + ' ' + (t / 60).toFixed(1) + ' s'); }

console.log('— shortcuts');
{ const st = QUICK ? 1 : 0.25, w = []; for (let a = -35; a <= 89; a = +(a + st).toFixed(2)) if (play([a]).won) w.push(a); ok('No one-shot win', !w.length, w.join(',') || 'none'); }
{ const one = []; for (const n of ['crib1L', 'leg1L', 'leg2L']) if (play(route([n, 'gate'])).won) one.push(n); ok('No single support plus the gate wins', !one.length, one.join(',') || 'none'); }
if (!QUICK) { const w = []; for (let a = -20; a <= 88; a += 2) { const g = play([a]); if (g.won || L.lost(g)) continue; for (let b = -20; b <= 88; b += 2) if (play([a, b]).won) w.push([a, b]); }
  ok('No two-shot win (2° grid)', !w.length, w.length ? JSON.stringify(w.slice(0, 6)) : 'none'); }

console.log('— aiming tolerance');
{ const v = vis(new CC.Game(L)); for (const n of ['crib1L', 'leg1L', 'leg2L', 'gate']) info(n + ' window at the start', (v[n].a1 - v[n].a0 + 0.25) + '°'); }
if (!QUICK) for (const [k, names] of Object.entries(FAM)) { const [g, n] = M.tolerance(route(names), 0.5); info(`${k}: every shot ±0.5° still wins`, g + '/' + n); }

console.log('— determinism');
{ const s = route(FAM.high), a = M.replay(s).snapshot(), b = M.replay(s).snapshot(); let d = 0; a.forEach((x, i) => x.forEach((v, j) => { if (typeof v === 'number') d = Math.max(d, Math.abs(v - b[i][j])); }));
  ok('Bit-identical replay', d === 0); }

console.log('— strategic depth (stop-condition measurements)');
{ let states = 0, losing = 0, dead = 0; const wins = new Set(), minimal = new Set();
  const rec = (names, d) => { const seq = route(names); if (!seq) return; const g = play(seq); states++;
    if (g.won) { wins.add(names.join('>')); const k = names.filter(n => n !== 'gate').sort().join('+'); if (names.length === 3) minimal.add(k); return; }
    if (L.lost(g)) { losing++; return; } if (names.includes('gate')) { dead++; return; } if (d >= 4) return;
    for (const n of Object.keys(vis(g))) rec(names.concat([n]), d + 1); };
  rec([], 0);
  info('Decision tree to 5 shots: states / winning sequences / states that lose the gem / releases that stall', `${states} / ${wins.size} / ${losing} / ${dead}`);
  info('Minimal (3-shot) solutions', [...minimal].join(', '));
  info('Can any sequence of visible targets lose the gem or make the level unwinnable?', losing ? 'yes' : 'no: every pair of one near-pier support and one far-pier support wins'); }

console.log(`\n${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

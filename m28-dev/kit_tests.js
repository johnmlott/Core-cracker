// M28 parts-kit tests (developer only): node m28-dev/kit_tests.js
// What the kit promises beyond reproducing M24: relationships follow edits, variants are pure data, mistakes in a
// level file give clear messages, stars and the cannon are per-level settings, and everything is deterministic.
'use strict';
const CC = require('../m28/kit/engine.js'), Kit = require('../m28/kit/loader.js');
const PREFABS = require('../m28/kit/prefabs.json'), BASE = require('../m28/levels/m24-stone-orchard.json');
const clone = o => JSON.parse(JSON.stringify(o));
const part = (spec, id) => spec.parts.find(p => p.id === id);
let pass = 0, fail = 0; const out = [];
const ok = (n, c, i) => { c ? pass++ : fail++; out.push((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  — ' + i : '')); };
const pos = (g, n) => g.byName[n].getPosition();
const errOf = spec => { try { new CC.Game(Kit.load(spec, PREFABS), { noSettle: true }); return ''; } catch (e) { return e.message; } };

// 1. relationships: move the crane 1 m right and everything that hangs off it follows, with no other edit
{ const s = clone(BASE); part(s, 'crane').params.x = 32.0;
  const a = new CC.Game(Kit.load(BASE, PREFABS), { noSettle: true }), b = new CC.Game(Kit.load(s, PREFABS), { noSettle: true });
  const d = n => +(pos(b, n).x - pos(a, n).x).toFixed(9);
  ok('Moving the crane 1 m moves its post, counterweight, gate, gem and rod with it', [d('cranePost'), d('crane'), d('gate'), d('gem')].every(v => v === 1) && Math.abs(b.rods[0].a.getWorldPoint(b.rods[0].la).x - a.rods[0].a.getWorldPoint(a.rods[0].la).x - 1) < 1e-9,
    JSON.stringify({ post: d('cranePost'), beam: d('crane'), gate: d('gate'), gem: d('gem') }));
  ok('…and the ledge, which ends at the crane post, grows to meet it (the stone on it stays put)', Math.abs(b.byName.ledge.getUserData().w - a.byName.ledge.getUserData().w - 1) < 1e-3 && d('big') === 0); }
{ const s = clone(BASE); part(s, 'stone1').params.x = 13.0;
  const a = new CC.Game(Kit.load(BASE, PREFABS), { noSettle: true }), b = new CC.Game(Kit.load(s, PREFABS), { noSettle: true });
  ok('Moving the first orchard stone moves the second stone and the curb that holds them', Math.abs(pos(b, 'stone2').x - pos(a, 'stone2').x + 0.8) < 1e-9 && Math.abs(pos(b, 'curb').x - pos(a, 'curb').x + 0.8) < 1e-9 && pos(b, 'stone1').y > pos(a, 'stone1').y,
    'both moved −0.8 m; the stones sit lower because the causeway slopes down'); }
{ const s = clone(BASE); part(s, 'terrace').params.y0 = 13.5;
  const a = new CC.Game(Kit.load(BASE, PREFABS), { noSettle: true }), b = new CC.Game(Kit.load(s, PREFABS), { noSettle: true });
  ok('Raising the terrace lifts the gate, the gem on it, the slot floor and the top of the hill', pos(b, 'gate').y < pos(a, 'gate').y && pos(b, 'gem').y < pos(a, 'gem').y && pos(b, 'slotFloor').y < pos(a, 'slotFloor').y); }

// 2. variants are data: the same ablations the M24 analysis made in code, now one value in a file
{ const s = clone(BASE); part(s, 'chock').params.hp = 1e9; const g = new CC.Game(Kit.load(s, PREFABS));
  g.shootAndSettle(52.75, CC.FIXED_POWER, 25);
  ok('An unbreakable chock is one number in the level file (the chock survives a direct hit)', g.byName.chock.isActive()); }

// 3. star thresholds and the cannon are per-level data
{ const s = clone(BASE); s.stars = { three: 3, two: 6 }; const L = Kit.load(s, PREFABS);
  ok('Star thresholds come from the level file, not from a rule like "minimum + 1"', L.stars.three === 3 && L.stars.two === 6); }
{ const s = clone(BASE); s.cannon = { x: 3.0, y: 12.0, muzzle: 1.1 }; const L = Kit.load(s, PREFABS), g = new CC.Game(L), b = g.fire(30, CC.FIXED_POWER);
  const pv = g.preview(30, CC.FIXED_POWER, 10).pts[0];
  ok('A level may bring its own cannon: shots and the aim preview both start there', Math.abs(b.getPosition().x - (3 + Math.cos(Math.PI / 6) * 1.1)) < 1e-9 && Math.abs(pv.y - (12 - 0.55)) < 1e-9);
  const m = new CC.Game(Kit.load(BASE, PREFABS)).fire(30, CC.FIXED_POWER).getPosition();
  ok('Without one, the Milestone 24 cannon is used', Math.abs(m.x - (1.8 + Math.cos(Math.PI / 6) * 1.1)) < 1e-9); }

// 4. clear messages for broken level files
const cases = [
  ['an unknown part type', s => { part(s, 'gate').type = 'trapdoor'; }, /unknown type "trapdoor"/],
  ['a missing required parameter', s => { delete part(s, 'big').params.r; }, /needs parameter "r"/],
  ['a reference to a part that does not exist', s => { part(s, 'gem').params.x = '=@portcullis.x + 1'; }, /no part "portcullis"/],
  ['a duplicate part id', s => { s.parts.push(clone(part(s, 'gem'))); }, /unique id/],
  ['a newer format version', s => { s.version = 2; }, /unsupported version 2/],
  ['a typo in an expression', s => { part(s, 'gem').params.x = '=@gate.x + * 2'; }, /unexpected/],
];
for (const [what, edit, re] of cases) { const s = clone(BASE); edit(s); const e = errOf(s); ok('A level file with ' + what + ' is rejected with a clear message', re.test(e), e); }

// 5. data in, data out: the file is plain JSON and the build is deterministic
{ const txt = JSON.stringify(BASE), s = JSON.parse(txt), snap = g => JSON.stringify(g.snapshot());
  const a = new CC.Game(Kit.load(s, PREFABS)), b = new CC.Game(Kit.load(JSON.parse(txt), PREFABS));
  for (const g of [a, b]) for (const ang of [16.5, 49, 28]) g.shootAndSettle(ang, CC.FIXED_POWER, 25);
  ok('Two builds from the same file play out identically', snap(a) === snap(b) && a.won && b.won); }
{ const ids = BASE.parts.map(p => p.id), names = new CC.Game(Kit.load(BASE, PREFABS), { noSettle: true }).parts.map(b => b.getUserData().part);
  ok('Every body records the stable part id it was built from (what a Workshop selects and edits)', names.every(n => ids.includes(n))); }
{ const types = Object.keys(PREFABS.prefabs), used = new Set(BASE.parts.map(p => p.type));
  ok('The Stone Orchard uses ' + used.size + ' of the ' + types.length + ' prefabs; every prefab is documented with a purpose and roles', types.every(t => PREFABS.prefabs[t].doc && PREFABS.prefabs[t].roles && PREFABS.prefabs[t].roles.length), types.join(', ')); }
console.log(out.join('\n') + `\n\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

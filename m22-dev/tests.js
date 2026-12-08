// Milestone 22 automated physics tests for The Counterweight: node m22-dev/tests.js [--quick]
// Runs the exact engine and level code the player page loads. Fixed steps and fixed solver settings make runs reproducible.
const CC = require('../m22/engine.js'); require('../m22/level.js');
const L = CC.levels.M22, P = CC.FIXED_POWER, QUICK = process.argv.includes('--quick');
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, info) => { (cond ? pass++ : fail++); out.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const head = t => out.push('\n== ' + t);
const play = (seq, cap = 25) => { const g = new CC.Game(L); for (const a of seq) { g.shootAndSettle(a, P, cap); if (g.won) break; } return g; };
const stars = n => n <= L.stars.three ? 3 : n <= L.stars.two ? 2 : 1;
const rng = (xs, step) => { const r = []; for (const x of xs) { const l = r[r.length - 1]; if (l && x - l[1] <= step + 1e-9) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(' '); };
const deg = r => +(r * 57.2958).toFixed(1);
const gone = (g, n) => !g.byName[n].isActive();
const pos = (g, n) => { const p = g.byName[n].getPosition(); return [+p.x.toFixed(2), +p.y.toFixed(2)]; };
const lev = g => g.byName.lever.getAngle();
const REST = -L.P.lever.rest * Math.PI / 180, LOW = -L.P.lever.low * Math.PI / 180;
const inCup = g => { const p = g.byName.gem.getPosition(); return p.x < L.P.lever.px - 3 && p.y > 13 && p.y < FLOOR(); };
function FLOOR() { return CC.FLOOR; }
const sweep = (pre, a0, a1, step, test) => { const hits = []; for (let a = a0; a <= a1 + 1e-9; a = Math.round((a + step) * 10) / 10) { const g = new CC.Game(L); for (const x of pre) g.shootAndSettle(x, P, 25); g.shootAndSettle(a, P, 25); if (test(g)) hits.push(a); } return hits; };
const w = (xs, s) => +(xs.length * s).toFixed(1);
const t0 = Date.now();
const MASTER = [43, 50], FIRST = [36, 35, 50], FIRST2 = [70, 72, 50];

head('stability, preview, replay, cost');
{ const g = new CC.Game(L); const p0 = g.parts.map(b => [b.getPosition().x, b.getPosition().y, b.getAngle()]);
  for (let i = 0; i < 60 * 30; i++) g.step();
  let moved = 0, who = ''; g.parts.forEach((b, i) => { const p = b.getPosition(); const d = Math.max(Math.hypot(p.x - p0[i][0], p.y - p0[i][1]), Math.abs(b.getAngle() - p0[i][2])); if (d > moved) { moved = d; who = b.getUserData().name; } });
  ok('Stands still for 30 s untouched', moved < 0.03 && !g.won, 'largest drift ' + moved.toExponential(1) + ' ' + who);
  ok('At rest the crates hold the short arm up against the chain (seesaw resting, gem end low)', Math.abs(lev(g) - REST) < 0.02, { lever: deg(lev(g)) }); }
{ let worst = 0, n = 0;
  for (const a of [10, 22, 30, 36, 43, 50, 56, 63, 70, 76, 81]) { const g = new CC.Game(L); const pv = g.preview(a, P, 500); const s = g.fire(a, P);
    for (let i = 1; i < pv.pts.length - 1; i++) { g.step(); if (g.events.some(e => e.type === 'hit')) break; const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
  ok('Aim preview matches the real flight to the first contact', worst < 1e-9 && n > 300, { steps: n, worst }); }
{ const snap = g => g.parts.map(b => b.getPosition().x.toFixed(12) + ',' + b.getPosition().y.toFixed(12) + ',' + b.getAngle().toFixed(12)).join(';');
  for (const seq of [MASTER, FIRST, [50]]) { const a = play(seq), b = play(seq); ok('Replays identically ' + JSON.stringify(seq), snap(a) === snap(b) && a.steps === b.steps); } }
{ const g = new CC.Game(L); g.shootAndSettle(43, P, 25); g.fire(50, P); const s = process.hrtime.bigint(); for (let i = 0; i < 900; i++) g.step(); const ms = Number(process.hrtime.bigint() - s) / 1e6 / 900;
  ok('Physics step is cheap through the whole chain', ms < 2, ms.toFixed(3) + ' ms per 1/60 s step (Node)'); }

head('attempt 1: plausible first strategies and what they teach');
{ const g = play([50]);
  ok('Most obvious first shot (the chock): the boulder lands in the cradle, but the short arm is already held up by the crates, so nothing is thrown; the boulder rolls down the seesaw toward the gem', !g.won && pos(g, 'boulder')[0] < L.P.lever.px && lev(g) < LOW + 0.1 && inCup(g), { boulder: pos(g, 'boulder'), lever: deg(lev(g)) });
  const w1 = sweep([50], 2, 88, QUICK ? 1 : 0.5, x => x.won);
  ok('…and that is a dead end: no next shot wins (reset needed)', w1.length === 0, w1.length ? rng(w1, 0.5) : 'no winning follow-up'); }
{ const g = play([36]); ok('One crate is not enough: with one crate left the seesaw does not tip', gone(g, 'crate1') && !gone(g, 'crate2') && Math.abs(lev(g) - REST) < 0.05, { lever: deg(lev(g)) }); }
{ const g = play([36, 50]); ok('One crate + boulder does not win (the remaining crate still holds the short arm up)', !g.won); }
{ const g = play([43]); ok('Cutting the chain: the crates\' own weight swings the short arm down, the crates slide off its tip, and the seesaw settles back gem-end-down with the gem still in its cup', gone(g, 'cleat') && Math.abs(lev(g) - LOW) < 0.06 && inCup(g) && ['crate1', 'crate2'].every(n => g.byName[n].getPosition().y > 17.5), { lever: deg(lev(g)), gem: pos(g, 'gem'), crates: [pos(g, 'crate1'), pos(g, 'crate2')] }); }

head('attempt 2: the accessible win (break both crates, then drop the boulder)');
{ const g = play([36, 35]); ok('With both crates gone the gem end sinks and the empty cradle rises under the balcony', Math.abs(lev(g) - LOW) < 0.06, { lever: deg(lev(g)) }); }
{ const tr = []; const g = new CC.Game(L); g.shootAndSettle(36, P, 25); g.shootAndSettle(35, P, 25); g.fire(50, P);
  for (let i = 0; i < 60 * 15; i++) { g.step(); const b = g.byName.boulder.getPosition(), m = g.byName.gem.getPosition();
    const n = k => { if (!tr.includes(k)) tr.push(k); };
    if (gone(g, 'chock')) n('chock broken'); if (b.y > 10 && b.x > L.P.lever.px) n('boulder falls into the cradle'); if (lev(g) > REST - 0.05) n('seesaw slams to its stop'); if (m.y < 10) n('gem thrown high'); if (g.won) n('gem outside'); }
  ok('Chain reaction in physical order', tr.join() === 'chock broken,boulder falls into the cradle,seesaw slams to its stop,gem thrown high,gem outside', tr);
  ok('The slam throws the gem over the outer wall (lands left of the wall)', g.won && g.byName.gem.getPosition().x < L.P.wall.x0, { gem: pos(g, 'gem') }); }

head('attempts 3–4: the mastery route (let the counterweight dump itself)');
{ const g = play(MASTER); ok('3★ chain, then chock: the dumped seesaw is light and the boulder slam carries the gem over the keep', g.won && g.shots === 2 && g.byName.gem.getPosition().x > L.P.keep.x1, { gem: pos(g, 'gem'), shots: g.shots }); }
ok('The two routes are physically different: the first win throws the gem left over the wall, the mastery route throws it right over the keep', play(FIRST).byName.gem.getPosition().x < L.P.wall.x0 && play(MASTER).byName.gem.getPosition().x > L.P.keep.x1);

head('stars (three ≤ ' + L.stars.three + ', two ≤ ' + L.stars.two + ', one: any win)');
for (const [name, seq, want] of [['3★ chain + chock', MASTER, 3], ['2★ crate + crate + chock (low shots)', FIRST, 2], ['2★ crate + crate + chock (high lobs)', FIRST2, 2],
  ['2★ with one stray shot on the way', [60, 70, 72, 50], 2], ['1★ crate route with two stray shots', [60, 70, 85, 72, 50], 1], ['1★ hammering away: misses, crates, misses, boulder', [25, 70, 58, 35, 76, 64, 49], 1]]) {
  const g = play(seq); ok(name + ' ' + JSON.stringify(seq), g.won && stars(g.shots) === want, { won: g.won, shots: g.shots, stars: stars(g.shots) }); }

head('plausible-player simulation of the crate route');
{ // a player who aims at the crates (anywhere they can be hit), then at the chock, with 0-2 stray shots mixed in
  const cr = [34.5, 35, 36, 36.5, 70, 70.5, 71, 71.5, 72, 72.5], ck = [48, 49, 50, 51, 52, 53, 67, 67.5], miss = [15, 25, 30, 56, 60, 64, 76, 85];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = xs => xs[Math.floor(rnd() * xs.length)];
  let won = 0, n = QUICK ? 40 : 150, tally = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < n; i++) {
    const g = new CC.Game(L); const misses = Math.floor(rnd() * 3); let k = 0, guard = 0;
    while (!g.won && guard++ < 12) {
      const crates = ['crate1', 'crate2'].filter(c => g.byName[c].isActive() && g.byName[c].getPosition().y < 17.5).length;
      const a = k < misses && rnd() < 0.5 ? (k++, pick(miss)) : crates ? pick(cr) : pick(ck);
      g.shootAndSettle(a, P, 25); if (L.lost(g)) break; }
    if (g.won) { won++; tally[stars(g.shots)]++; } }
  ok('A player who shoots at the crates until they are gone, then at the chock, wins ≥ 90% of games', won / n >= 0.9, won + '/' + n + ' won; stars ' + JSON.stringify(tally)); }

head('failure detection');
{ const g = play([50]); ok('Boulder released first: declared stuck (and nothing could still win)', !!L.lost(g), L.lost(g)); }
{ const g = play([70, 50]); ok('One crate + boulder: declared stuck', !!L.lost(g), L.lost(g)); }
{ const g = new CC.Game(L); g.byName.gem.setPosition(CC.V(18, FLOOR() - 0.6)); g.byName.gem.setAwake(true); for (let i = 0; i < 120; i++) g.step();
  ok('Gem on the courtyard floor: declared stuck', !!L.lost(g), L.lost(g)); }
for (const seq of [[], [43], [70], [70, 72], [36, 35], [60], [30], [81]]) { const g = play(seq); ok('Not declared stuck while a win is still possible ' + JSON.stringify(seq), !L.lost(g)); }
{ // every state the census reaches that is declared stuck really is: no follow-up shot (0.5° steps) wins
  let checked = 0, bad = [];
  for (const pre of [[], [70], [36]]) for (let a = 2; a <= 88; a += QUICK ? 2 : 1) { const g = new CC.Game(L); for (const p of pre) g.shootAndSettle(p, P, 25); g.shootAndSettle(a, P, 25);
    if (!L.lost(g) || g.won) continue; checked++;
    for (let b = 2; b <= 88; b += 1) { const h = new CC.Game(L); for (const p of pre) h.shootAndSettle(p, P, 25); h.shootAndSettle(a, P, 25); h.shootAndSettle(b, P, 25); if (h.won) { bad.push([...pre, a, b]); break; } } }
  ok('Never declares failure too early: no stuck state found by the census can still be won', bad.length === 0, checked + ' stuck states checked' + (bad.length ? ', counterexamples ' + JSON.stringify(bad) : '')); }

head('aiming windows (0.5° steps)');
{ const chain = sweep([], 36, 50, 0.5, g => gone(g, 'cleat') && Math.abs(lev(g) - LOW) < 0.06 && inCup(g));
  const chainAny = sweep([], 36, 75, 0.5, g => gone(g, 'cleat'));
  const chockM = sweep([43], 40, 75, 0.5, g => g.won), chockA = sweep([36, 35], 40, 75, 0.5, g => g.won);
  const off = g => ['crate1', 'crate2'].filter(c => g.byName[c].isActive() && g.byName[c].getPosition().y < 17.5).length, c1 = sweep([], 30, 80, 0.5, g => off(g) === 1 && g.byName.cleat.isActive()), c2 = sweep([36], 30, 80, 0.5, g => off(g) === 0 && g.byName.cleat.isActive());
  ok('Chain: clean dump window ≥ 3°', w(chain, .5) >= 3, { cleanDump: rng(chain, .5), anyCut: rng(chainAny, .5) });
  ok('Boulder release after the dump wins over ≥ 4°', w(chockM, .5) >= 4, rng(chockM, .5));
  ok('Boulder release after breaking both crates wins over ≥ 4°', w(chockA, .5) >= 4, rng(chockA, .5));
  ok('Crates: first ≥ 3°, second ≥ 2°', w(c1, .5) >= 3 && w(c2, .5) >= 2, { first: rng(c1, .5), second: rng(c2, .5) }); }

head('shortcut search');
{ const S = QUICK ? 0.5 : 0.1, ws = []; for (let i = 0; 2 + i * S <= 88 + 1e-9; i++) { const a = Math.round((2 + i * S) * 10) / 10, g = new CC.Game(L); g.shootAndSettle(a, P, 25); if (g.won) ws.push(a); }
  ok('No one-shot win wider than a pinhole (< 0.5° total)', w(ws, S) < 0.5, ws.length ? 'one-shot wins at ' + rng(ws, S) : 'none (' + S + '° census)'); }
{ // obvious targets in a straightforward order
  const orders = { 'chock, crate, crate': [50, 36, 35], 'crate, chock': [36, 50], 'chock, chain': [50, 43], 'crate, crate, chock': FIRST, 'chain, chock': MASTER, 'chock, chock': [50, 52] };
  const res = Object.fromEntries(Object.entries(orders).map(([k, s]) => { const g = play(s); return [k, g.won ? g.shots + ' shots' : 'no win']; }));
  ok('Shooting the obvious things in the obvious order (boulder first) never wins; only the chain-first idea gives 3★', res['chock, crate, crate'] === 'no win' && res['crate, chock'] === 'no win' && res['chock, chain'] === 'no win', res); }
{ let seed = 22; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const N = QUICK ? 80 : 300; const t = { 2: 0, 3: 0 }; const wins2 = [];
  for (let i = 0; i < N; i++) { const s = [0, 1].map(() => Math.round((2 + rnd() * 86) * 10) / 10); const g = play(s); if (g.won) { t[2]++; wins2.push(s); } }
  for (let i = 0; i < N; i++) { const s = [0, 1, 2].map(() => Math.round((2 + rnd() * 86) * 10) / 10); if (play(s).won) t[3]++; }
  ok('Random shooting rarely wins (< 5% of random 2-shot plans)', t[2] / N < 0.05, N + ' random 2-shot plans win ' + t[2] + '× ' + JSON.stringify(wins2) + ', ' + N + ' random 3-shot plans win ' + t[3] + '×'); }
{ const g = play([79, 79, 79, 79, 79]); ok('Brute force: lobbing balls at the gem\'s cup does not throw it out', !g.won); }

console.log(out.join('\n'));
console.log(`\n${pass} passed, ${fail} failed  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);

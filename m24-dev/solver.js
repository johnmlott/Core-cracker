// Milestone 24 strategy explorer for The Stone Orchard (developer only).
// node m24-dev/solver.js [maxDepth=7] [beam=90] [step=0.5]
//
// How it works
//  - A state is a snapshot of every body (pose, velocity, damage, broken parts, cannonballs). Children are made by
//    restoring the parent snapshot into a freshly built world and firing one shot, so shared prefixes are simulated
//    once. Restored worlds lose Box2D's contact warm-start, so every reported solution is re-verified by a full replay
//    from the start (the real, deterministic game).
//  - Actions: the aim preview (the same one the player sees) is swept from 1° to 89°; consecutive angles whose first
//    contact is the same part form a target window; each window is tried at its centre. This keeps "aim at the latch"
//    as one action no matter how many angles reach it, and makes the search about targets and orders, not pixels.
//  - States are merged by a coarse physical signature (which parts are broken, where the stones, gem, bridge and crane
//    are, how many cannonballs sit in each zone). Each depth keeps the best `beam` states by a progress score plus a
//    diversity quota per signature family, so different approaches survive.
//  - A win is classified by the physical facts at the end (which mechanisms were used), which separates genuinely
//    different approaches from aiming variations of the same one.
const CC = require('../m24/engine.js'); require('../m24/level.js');
const L = CC.levels.M24, P = CC.FIXED_POWER, V = CC.V;
const SKIP = new Set(['table', 'tableL', 'wallL', 'wallR']), FINE = new Set(['crane', 'bridge', 'counterweight']);

function snap(g) {
  return { shots: g.shots, won: g.won,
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
  g.shots = s.shots; g.won = s.won; return g;
}
// the physical facts that define a state (and, at a win, the approach)
const R = L.P.ravine, B = L.P.basin;
function zone(x, y, g) {
  const c = g.byName.crane, lp = c.getLocalPoint(V(x, y)), Cr = L.P.crane;
  if (lp.x < -Cr.bucket[0] && lp.x > -Cr.bucket[1] && lp.y < 0 && lp.y > -Cr.bucketH - 1.5) return "bucket";
  const br = g.byName.bridge, bp = br.getLocalPoint(V(x, y)), Bk = L.P.bridge.basket, by = -L.P.bridge.len / 2 + Bk.at;
  if (br.isActive() && bp.x < -0.1 && bp.x > -0.2 - Bk.w && bp.y < by && bp.y > by - Bk.h - 0.6) return 'basket';
  if (x > R.x0 && x < R.x1 && y > 15.2) return 'ravine';
  if (x > B.x0 && x < B.x1) return 'basin';
  if (x > B.x1 && x < R.x0 && y < 17) return 'causeway';
  if (x > R.x1 && x < L.P.hill.x1) return "hill";
  if (x > L.P.hill.x1) return 'terrace';
  return 'other';
}
function facts(g) {
  const f = {}, act = n => g.byName[n].isActive();
  for (const n of ['bridge', 'curb', 'chock', 'ledge', 'gate']) if (!act(n)) f[n + 'Broken'] = 1;
  const br = g.byName.bridge.getAngle() * 57.3; if (act('bridge') && br < -45) f.bridgeDown = 1;
  if (g.byName.crane.getAngle() * 57.3 < 0) f.craneTipped = 1;
  if (act('gate') && g.byName.gate.getPosition().y > 15.0) f.gateOpen = 1;
  for (const n of ['big', 'stone1', 'stone2']) { const b = g.byName[n]; f[n] = b.isActive() ? zone(b.getPosition().x, b.getPosition().y, g) : 'gone'; }
  const balls = {}; for (const b of g.balls) if (b.isActive()) { const z = zone(b.getPosition().x, b.getPosition().y, g); if (z !== 'other') balls[z] = (balls[z] || 0) + 1; }
  f.balls = balls;
  const gm = g.byName.gem; f.gem = gm.isActive() ? zone(gm.getPosition().x, gm.getPosition().y, g) : 'gone';
  return f;
}
function signature(g) {
  const f = facts(g), parts = [];
  for (const n of ['bridge', 'curb', 'chock', 'ledge', 'gate']) { const u = g.byName[n].getUserData(); parts.push(n + ':' + (u.broken ? 'X' : Math.min(2, Math.floor(3 * (u.damage || 0) / u.hp)))); }
  const q = n => { const b = g.byName[n]; if (!b.isActive()) return 'X'; const p = b.getPosition(); return Math.round(p.x) + ',' + Math.round(p.y); };
  return [parts.join(' '), 'gem ' + q('gem'), 'big ' + q('big'), 's1 ' + q('stone1'), 's2 ' + q('stone2'), 'br ' + Math.round(g.byName.bridge.getAngle() * 57.3 / 15),
    'cr ' + Math.round(g.byName.crane.getAngle() * 57.3 / 6), 'balls ' + JSON.stringify(f.balls)].join(' | ');
}
function score(g) {   // progress heuristic used only to rank states inside the beam
  const f = facts(g); let s = 0;
  if (g.won) return 1e6;
  if (L.lost(g)) return -1e6;
  s += (28 - g.byName.gem.getPosition().x) * 3;
  if (f.gateOpen || f.gateBroken) s += 20;
  if (f.bridgeDown) s += 15;
  if (f.curbBroken) s += 8;
  for (const n of ['big', 'stone1', 'stone2']) if (f[n] === 'ravine') s += 8; else if (f[n] === 'bucket') s += 10; else if (f[n] === 'basin') s += 6;
  for (const n of ['curb', 'gate']) { const u = g.byName[n].getUserData(); if (!u.broken) s += 6 * Math.min(1, (u.damage || 0) / u.hp); }
  s += 5 * ((f.balls.bucket || 0) + (f.balls.basket || 0));
  return s;
}
function windows(g, step) {
  const hits = []; for (let a = 1; a <= 89 + 1e-9; a = +(a + step).toFixed(3)) hits.push([a, g.preview(a, P, 600).hit]);
  const w = []; for (const [a, h] of hits) { const l = w[w.length - 1]; if (l && l.hit === h && Math.abs(a - l.a1 - step) < 1e-6) l.a1 = a; else w.push({ hit: h, a0: a, a1: a }); }
  const out = [];
  for (const x of w) { if (!x.hit || SKIP.has(x.hit) || x.a1 - x.a0 < step) continue;
    const q = v => +(v / 0.25).toFixed(0) * 0.25, base = { hit: x.hit, a0: x.a0, a1: x.a1 };
    out.push(Object.assign({ a: q((x.a0 + x.a1) / 2) }, base));
    // moving parts that catch cannonballs (the crane bucket, the bridge basket): also try the window's quarter points
    if (FINE.has(x.hit) && x.a1 - x.a0 >= 1) for (const f of [0.2, 0.4, 0.6, 0.8]) out.push(Object.assign({ a: q(x.a0 + f * (x.a1 - x.a0)) }, base)); }
  return out;
}
function shoot(s, a) { const g = restore(s); g.shootAndSettle(a, P, 25); return g; }
function replay(seq) { const g = new CC.Game(L); for (const a of seq) { g.shootAndSettle(a, P, 25); if (g.won) break; } return g; }

function explore({ maxDepth = 7, beam = 90, step = 0.5, log = console.log } = {}) {
  const root = new CC.Game(L), t0 = Date.now();
  let frontier = [{ s: snap(root), seq: [], hits: [], sig: signature(root) }];
  const seen = new Set([frontier[0].sig]), wins = [], stats = [];
  let sims = 0;
  for (let d = 1; d <= maxDepth && frontier.length; d++) {
    const kids = [];
    for (const node of frontier) {
      const g0 = restore(node.s);
      for (const w of windows(g0, step)) {
        const g = shoot(node.s, w.a); sims++;
        const sig = signature(g);
        if (seen.has(sig)) continue; seen.add(sig);
        const k = { s: snap(g), seq: node.seq.concat([w.a]), hits: node.hits.concat([w.hit]), wins: [w.a0, w.a1], sig, won: g.won, lost: L.lost(g), score: score(g), facts: facts(g) };
        if (g.won) wins.push(k); else if (!k.lost) kids.push(k);
      }
    }
    // beam: best by score, but keep at least one state per "what is broken + where the stones are" family
    kids.sort((a, b) => b.score - a.score);
    const fam = new Map(); for (const k of kids) { const f = k.sig.split(' | ').slice(0, 5).map(x => x.replace(/:\d/g, '')).join('|'); if (!fam.has(f)) fam.set(f, k); }
    const keep = new Set([...fam.values()].slice(0, Math.floor(beam / 2))); for (const k of kids) { if (keep.size >= beam) break; keep.add(k); }
    frontier = [...keep];
    const wd = wins.filter(w => w.seq.length === d).length;
    stats.push({ depth: d, children: kids.length, kept: frontier.length, winsHere: wd, sims, sec: ((Date.now() - t0) / 1000).toFixed(0) });
    log(JSON.stringify(stats[stats.length - 1]));
  }
  return { wins, stats, sims };
}
// classify a win by the mechanisms it used (from the replayed final state)
function approach(g) {
  const f = facts(g), used = [];
  if (f.gateBroken) used.push('gate broken'); else if (f.craneTipped) used.push(f.big === 'bucket' ? 'great stone tips the crane' : 'cannonballs tip the crane');
  if (f.bridgeBroken) used.push('bridge broken'); else if (f.bridgeDown) used.push('drawbridge lowered by ' + (f.chockBroken && f.big !== 'bucket' ? 'the great stone' : 'cannonballs in its basket'));

  if (f.curbBroken) used.push('curb broken'); else used.push('stones moved without the curb');
  return used.join(' + ');
}
function reliability(seq, jit = [-1, -0.5, 0.5, 1], n = 24, seed = 1) {
  let ok = 0, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const s = seq.map(a => a + jit[Math.floor(rnd() * jit.length)]); if (replay(s).won) ok++; }
  return ok / n;
}
module.exports = { snap, restore, facts, signature, windows, explore, replay, approach, reliability, zone };

if (require.main === module) {
  const [maxDepth = 6, beam = 80, step = 0.5] = process.argv.slice(2).map(Number);
  const r = explore({ maxDepth, beam, step });
  const out = [];
  for (const w of r.wins) { const g = replay(w.seq); w.verified = g.won && g.shots === w.seq.length; w.approach = approach(g); }
  const ok = r.wins.filter(w => w.verified);
  out.push(`\nwins found ${r.wins.length}; confirmed by a full replay from the start: ${ok.length}; shots simulated: ${r.sims}`);
  const byLen = {}; for (const w of ok) byLen[w.seq.length] = (byLen[w.seq.length] || 0) + 1;
  out.push('confirmed wins by shot count ' + JSON.stringify(byLen));
  const groups = {}; for (const w of ok) (groups[w.approach] = groups[w.approach] || []).push(w);
  out.push('\napproaches (grouped by the mechanisms actually used; fewest shots first):');
  const keys = Object.keys(groups).sort((a, b) => Math.min(...groups[a].map(w => w.seq.length)) - Math.min(...groups[b].map(w => w.seq.length)));
  for (const k of keys) {
    const ws = groups[k].sort((a, b) => a.seq.length - b.seq.length), n = ws[0].seq.length, best = ws.filter(w => w.seq.length === n);
    const scored = best.slice(0, 6).map(w => ({ w, rel: reliability(w.seq) })).sort((a, b) => b.rel - a.rel)[0];
    out.push(`- ${k}\n    fewest shots ${n} (${best.length} confirmed sequences at that count, ${ws.length} overall)\n    most reliable: [${scored.w.seq.join(', ')}] = ${scored.w.hits.join(' > ')}; wins with random ±0.5–1° aim error ${(100 * scored.rel).toFixed(0)}%`);
  }
  console.log(out.join('\n'));
}

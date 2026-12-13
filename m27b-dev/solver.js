// Milestone 27 strategy explorer (developer only): the Milestone 25/26 explorer, pointed at the Timber Viaduct.
// node m25-dev/solver.js <level> [maxDepth=6] [beam=80] [step=0.5]     level: mill-gate | broken-crossing | kings-balance
//  - Actions are targets: the player's own aim preview is swept 1–89°; consecutive angles with the same first contact
//    form a window, tried at its centre (and at quarter points for moving parts listed in level.dev.fine).
//  - Children are made by restoring a snapshot of the parent into a fresh world (shared prefixes are simulated once).
//    Restores lose contact warm-starts, so every reported win is re-verified by a full deterministic replay.
//  - States merge by physical facts (broken parts, where the gem and the movable stones are, mechanism angles,
//    cannonballs per named zone). The beam keeps the best states by a progress score plus one per "family".
//  - Wins are grouped by the mechanisms actually used, which separates strategies from aiming variations.
const path = require('path');
const CC = require('../m27b/shared/engine.js'); require('../m27b/shared/kit.js');
const V = CC.V, P = CC.FIXED_POWER;
function load() { return require(path.join(__dirname, '../m27b/level.js')); }
const SKIP = new Set(['table', 'tableL', 'wallL', 'wallR', 'pitFloor']);

function make(L) {
  const D = L.dev;
  const snap = g => ({ shots: g.shots, won: g.won, inBasin: g.inBasinSteps || 0,
    bodies: g.parts.map(b => { const u = b.getUserData(), p = b.getPosition(), v = b.getLinearVelocity();
      return [u.name, b.isActive(), p.x, p.y, b.getAngle(), v.x, v.y, b.getAngularVelocity(), u.damage || 0, u.hits || 0, !!u.broken]; }),
    welds: g.welds.map(w => w.broken), extra: D.saveExtra ? D.saveExtra(g) : null });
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
    g.shots = s.shots; g.won = s.won; g.inBasinSteps = s.inBasin; if (D.loadExtra) D.loadExtra(g, s.extra); return g;
  }
  const zone = (b, g) => b.isActive() ? D.zone(b.getPosition().x, b.getPosition().y, g) : 'gone';
  if (!D.home) { const g0 = new CC.Game(L); D.home = {}; for (const n of D.movers) D.home[n] = zone(g0.byName[n], g0); }
  function facts(g) {
    const f = {};
    for (const n of D.parts) if (!g.byName[n].isActive()) f[n + ' broken'] = 1;
    for (const n of D.movers) f[n] = zone(g.byName[n], g);
    const balls = {}; for (const b of g.balls) if (b.isActive()) { const z = zone(b, g); if (z !== 'other') balls[z] = (balls[z] || 0) + 1; }
    f.balls = balls; f.gem = zone(g.byName.gem, g);
    if (D.facts) D.facts(g, f);
    return f;
  }
  function signature(g) {
    const q = n => { const b = g.byName[n]; if (!b.isActive()) return 'X'; const p = b.getPosition(); return Math.round(p.x) + ',' + Math.round(p.y); };
    const parts = D.parts.map(n => { const u = g.byName[n].getUserData(); return n + ':' + (!g.byName[n].isActive() ? 'X' : u.hp ? Math.min(2, Math.floor(3 * (u.damage || 0) / u.hp)) : '-'); });
    const ang = (D.angles || []).map(n => n + Math.round(g.byName[n].getAngle() / CC.kit.D2R / 10));
    return [parts.join(' '), 'gem ' + q('gem'), D.movers.map(n => n + ' ' + q(n)).join(' '), ang.join(' '), JSON.stringify(facts(g).balls), D.sig ? D.sig(g) : ''].join(' | ');
  }
  function score(g) {
    if (g.won) return 1e6; if (L.lost(g)) return -1e6;
    const f = facts(g), gm = g.byName.gem.getPosition(), B = L.P.basin;
    let s = -Math.hypot(gm.x - (B.x0 + B.x1) / 2, gm.y - B.pit) * 3;
    for (const k in f) if (f[k] === 1) s += 8;
    for (const n of D.parts) { const u = g.byName[n].getUserData(); if (u.hp && g.byName[n].isActive()) s += 6 * Math.min(1, (u.damage || 0) / u.hp); }
    for (const z of D.useful || []) s += 5 * (f.balls[z] || 0) + 10 * D.movers.filter(n => f[n] === z).length;
    return s;
  }
  function windows(g, step) {
    const hits = []; for (let a = CC.CANNON.minAngle !== undefined ? CC.CANNON.minAngle : 1; a <= 89 + 1e-9; a = +(a + step).toFixed(3)) hits.push([a, g.preview(a, P, 600).hit]);
    const w = []; for (const [a, h] of hits) { const l = w[w.length - 1]; if (l && l.hit === h && Math.abs(a - l.a1 - step) < 1e-6) l.a1 = a; else w.push({ hit: h, a0: a, a1: a }); }
    const out = [], FINE = new Set(D.fine || []), qz = v => Math.round(v / 0.25) * 0.25;
    for (const x of w) { if (!x.hit || SKIP.has(x.hit) || x.a1 - x.a0 < step) continue;
      const base = { hit: x.hit, a0: x.a0, a1: x.a1 }; out.push(Object.assign({ a: qz((x.a0 + x.a1) / 2) }, base));
      if (FINE.has(x.hit) && x.a1 - x.a0 >= 1) for (const fr of [0.2, 0.4, 0.6, 0.8]) out.push(Object.assign({ a: qz(x.a0 + fr * (x.a1 - x.a0)) }, base)); }
    return out;
  }
  const replay = seq => { const g = new CC.Game(L); for (const a of seq) { g.shootAndSettle(a, P, 25); if (g.won) break; } return g; };
  function approach(g) {
    const f = facts(g), used = [];
    for (const k of Object.keys(f).sort()) { if (k === 'balls' || k === 'gem') continue; if (f[k] === 1) used.push(k); else if (D.movers.includes(k) && f[k] !== D.home[k]) used.push(k + '→' + f[k]); }
    for (const z of D.useful || []) if (f.balls[z]) used.push(f.balls[z] + ' ball(s) in ' + z);
    return used.join(' + ');
  }
  function reliability(seq, n = 24, seed = 1) {
    let ok = 0, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, jit = [-1, -0.5, 0.5, 1];
    for (let i = 0; i < n; i++) if (replay(seq.map(a => a + jit[Math.floor(rnd() * 4)])).won) ok++;
    return ok / n;
  }
  function tolerance(seq, d) { let good = 0, n = 0; const rec = (i, cur) => { if (i === seq.length) { n++; if (replay(cur).won) good++; return; } for (const e of [-d, 0, d]) rec(i + 1, cur.concat([seq[i] + e])); }; rec(0, []); return [good, n]; }
  function explore({ maxDepth = 6, beam = 80, step = 0.5, log = () => {} } = {}) {
    const root = new CC.Game(L), t0 = Date.now();
    let frontier = [{ s: snap(root), seq: [], hits: [] }];
    const seen = new Set([signature(root)]), wins = [], fails = {}; let sims = 0;
    for (let d = 1; d <= maxDepth && frontier.length; d++) {
      const kids = [];
      for (const node of frontier) {
        for (const w of windows(restore(node.s), step)) {
          const g = restore(node.s); g.shootAndSettle(w.a, P, 25); sims++;
          const sig = signature(g); if (seen.has(sig)) continue; seen.add(sig);
          const k = { s: snap(g), seq: node.seq.concat([w.a]), hits: node.hits.concat([w.hit]), sig, score: score(g) };
          const lost = L.lost(g);
          if (g.won) wins.push(k); else if (lost) { fails[lost] = fails[lost] || k.seq; } else kids.push(k);
        }
      }
      kids.sort((a, b) => b.score - a.score);
      const fam = new Map(); for (const k of kids) { const f = k.sig.split(' | ').slice(0, 3).join('|').replace(/:\d/g, ''); if (!fam.has(f)) fam.set(f, k); }
      const keep = new Set([...fam.values()].slice(0, Math.floor(beam / 2))); for (const k of kids) { if (keep.size >= beam) break; keep.add(k); }
      frontier = [...keep];
      log(JSON.stringify({ depth: d, children: kids.length, kept: frontier.length, winsSoFar: wins.length, sims, sec: Math.round((Date.now() - t0) / 1000) }));
    }
    return { wins, sims, fails };
  }
  return { snap, restore, facts, signature, windows, replay, approach, reliability, tolerance, explore, zone };
}
module.exports = { make, load, CC };

if (require.main === module) {
  const name = process.argv[2], [maxDepth = 6, beam = 80, step = 0.5] = process.argv.slice(3).map(Number);
  const L = load(name), S = make(L), out = [];
  const r = S.explore({ maxDepth, beam, step, log: s => console.log(s) });
  for (const w of r.wins) { const g = S.replay(w.seq); w.verified = g.won && g.shots === w.seq.length; w.approach = S.approach(g); }
  const ok = r.wins.filter(w => w.verified), byLen = {}; for (const w of ok) byLen[w.seq.length] = (byLen[w.seq.length] || 0) + 1;
  out.push(`\n${L.title}: wins found ${r.wins.length}; confirmed by full replay ${ok.length}; shots simulated ${r.sims}`);
  out.push('confirmed wins by shot count ' + JSON.stringify(byLen));
  out.push('irreversible failures met (first example): ' + JSON.stringify(r.fails));
  const groups = {}; for (const w of ok) (groups[w.approach] = groups[w.approach] || []).push(w);
  const keys = Object.keys(groups).sort((a, b) => Math.min(...groups[a].map(w => w.seq.length)) - Math.min(...groups[b].map(w => w.seq.length)));
  out.push('approaches (mechanisms actually used), fewest shots first:');
  for (const k of keys) {
    const ws = groups[k].sort((a, b) => a.seq.length - b.seq.length), n = ws[0].seq.length, best = ws.filter(w => w.seq.length === n);
    const sc = best.slice(0, 5).map(w => ({ w, rel: S.reliability(w.seq) })).sort((a, b) => b.rel - a.rel)[0];
    out.push(`- ${k}\n    fewest ${n} shots (${best.length} sequences at that count, ${ws.length} overall); most reliable [${sc.w.seq.join(', ')}] = ${sc.w.hits.join(' > ')}; random ±0.5–1° aim error: ${(100 * sc.rel).toFixed(0)}% win`);
  }
  console.log(out.join('\n'));
}

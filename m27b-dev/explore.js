// Core Cracker M27 strategy explorer (developer only).
// Breadth-first search over *target* sequences: from every reachable state it fires one shot at the centre of the widest
// aim window of each support (and the gate) that the cannon can currently see, lets the world settle, and continues.
// Prints every winning route grouped by the set of supports it removed, the shortest route of each family, dead ends,
// and early releases.   node m27-dev/explore.js [maxShots=5]
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L), CC = require('../m27b/shared/engine.js');
const MAX = +(process.argv[2] || 5), PARTS = new Set(L.dev.parts);
const aims = g => { const best = {}; for (const w of M.windows(g, 0.25)) if (PARTS.has(w.hit) && (!best[w.hit] || w.a1 - w.a0 > best[w.hit].a1 - best[w.hit].a0)) best[w.hit] = w; return best; };
const sig = g => L.dev.parts.map(n => g.byName[n].isActive() ? '1' : '0').join('') + '|' + ['span1', 'span2', 'block1', 'block2', 'gem'].map(n => { const b = g.byName[n], p = b.getPosition(); return Math.round(p.x * 2) + ',' + Math.round(p.y * 2) + ',' + Math.round(b.getAngle() * 18 / Math.PI); }).join(';');
const wins = [], lost = {}, seen = new Set(); let frontier = [{ seq: [], names: [] }], states = 0;
for (let d = 1; d <= MAX && frontier.length; d++) {
  const next = [];
  for (const node of frontier) {
    const g0 = M.replay(node.seq); const A = aims(g0);
    for (const [name, w] of Object.entries(A)) {
      const seq = node.seq.concat([w.a]), names = node.names.concat([name]), g = M.replay(seq); states++;
      if (g.won) { wins.push({ seq, names }); continue; }
      const why = L.lost(g); if (why) { const k = names.join('>'); lost[why] = (lost[why] || []).concat([k]); continue; }
      if (name === 'gate') continue;                       // the gem was released and has stopped short: a dead end
      const s = sig(g); if (seen.has(s)) continue; seen.add(s); next.push({ seq, names });
    }
  }
  frontier = next; console.log(`depth ${d}: ${frontier.length} live states, ${wins.length} wins so far`);
}
const fam = {}; for (const w of wins) { const k = w.names.filter(n => n !== 'gate').sort().join('+'); (fam[k] = fam[k] || []).push(w); }
console.log(`\n${states} shots simulated; ${wins.length} winning routes in ${Object.keys(fam).length} families (≤ ${MAX} shots)`);
for (const [k, ws] of Object.entries(fam).sort((a, b) => a[1][0].seq.length - b[1][0].seq.length)) {
  const w = ws.sort((a, b) => a.seq.length - b.seq.length)[0];
  console.log(` ${w.seq.length} shots  ${k.padEnd(36)} e.g. ${w.names.join(' > ')}  [${w.seq.join(', ')}]  (${ws.length} orders)`);
}
console.log('\nfailures:'); for (const [k, v] of Object.entries(lost)) console.log(` ${k}  ${v.length}  e.g. ${v.slice(0, 4).join(' | ')}`);

// layout scan metrics (developer only): visible supports at the start, supports revealed by a collapse, win families.
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L);
const PARTS = new Set(L.dev.parts), MAX = +(process.argv[2] || 4);
const vis = g => { const b = {}; for (const w of M.windows(g, 0.25)) if (PARTS.has(w.hit) && (!b[w.hit] || w.a1 - w.a0 > b[w.hit].a1 - b[w.hit].a0)) b[w.hit] = w; return b; };
const fam = {}, reveal = new Set(), v0 = vis(M.replay([]));
const rec = (seq, names) => { const g = M.replay(seq); for (let i = 0; i < 900 && !g.won && !L.lost(g); i++) g.step();
  if (g.won) { const k = names.filter(n => n !== 'gate').sort().join('+'); fam[k] = fam[k] || names.join('>'); return; }
  if (L.lost(g) || names.length >= MAX) return; if (names.includes('gate') && names.length >= MAX - 1) return;
  const v = vis(g); for (const k of Object.keys(v)) if (!v0[k]) reveal.add(names.join('>') + '→' + k);
  for (const [k, w] of Object.entries(v)) rec(seq.concat([w.a]), names.concat([k])); };
rec([], []);
console.log('start:', Object.entries(v0).map(([k, w]) => k + '(' + (w.a1 - w.a0 + 0.25) + ')').join(' '));
console.log('reveals:', [...reveal].slice(0, 12).join('  '));
console.log('families:', Object.entries(fam).map(([k, v]) => k + ' [' + v + ']').join('  |  '));

// developer: the full decision tree over visible targets (each shot at the centre of the target's widest window).
// Prints each state's visible targets and what opening the gate does from there. node m27b-dev/tree.js [depth=4]
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L), PARTS = new Set(L.dev.parts), D = +(process.argv[2] || 4);
const vis = g => { const b = {}; for (const w of M.windows(g, 0.25)) if (PARTS.has(w.hit) && (!b[w.hit] || w.a1 - w.a0 > b[w.hit].a1 - b[w.hit].a0)) b[w.hit] = w; return b; };
const fin = seq => { const g = M.replay(seq); for (let i = 0; i < 900 && !g.won && !L.lost(g); i++) g.step(); return g; };
const out = g => g.won ? 'WIN' : (L.lost(g) ? 'LOST' : 'stops ' + g.byName.gem.getPosition().x.toFixed(1) + ',' + g.byName.gem.getPosition().y.toFixed(1));
const rec = (seq, names, d) => { const g = fin(seq), v = vis(g);
  const gate = v.gate && !names.includes('gate') ? out(fin(seq.concat([v.gate.a]))) : '-';
  console.log('  '.repeat(d) + (names.join(' > ') || 'start') + '   [' + Object.entries(v).filter(([k]) => k !== 'gate').map(([k, w]) => k + ' ' + (w.a1 - w.a0 + 0.25) + '°').join(', ') + ']   gate→ ' + gate);
  if (d < D) for (const [k, w] of Object.entries(v)) if (k !== 'gate') rec(seq.concat([w.a]), names.concat([k]), d + 1); };
rec([], [], 0);

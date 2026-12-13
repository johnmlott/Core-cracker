// developer: describe the state after a list of target names (each shot at the centre of that target's widest window)
'use strict';
const S = require('./solver.js'), L = S.load(), M = S.make(L), PARTS = new Set(L.dev.parts);
const vis = g => { const b = {}; for (const w of M.windows(g, 0.25)) if (PARTS.has(w.hit) && (!b[w.hit] || w.a1 - w.a0 > b[w.hit].a1 - b[w.hit].a0)) b[w.hit] = w; return b; };
for (const line of (process.argv[2] || '').split(';')) { const seq = []; let g = M.replay([]);
  for (const n of line.split(',').filter(Boolean)) { const w = vis(g)[n]; if (!w) { console.log('  (' + n + ' not visible)'); break; } seq.push(w.a); g = M.replay(seq); }
  for (let i = 0; i < 900 && !g.won && !L.lost(g); i++) g.step();
  const d = n => { const b = g.byName[n], p = b.getPosition(); return n + ' ' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + '@' + (b.getAngle() * 57.3).toFixed(0); };
  console.log((line || '-').padEnd(26), g.won ? 'WON' : (L.lost(g) || ''), ['span1', 'span2', 'block1', 'block2', 'gem'].map(d).join(' | '));
  console.log('   all windows:', M.windows(g, 0.25).filter(w => !/cliff|farBank|nearBank|floor|basin/.test(w.hit)).map(w => w.hit + ' ' + w.a0 + '..' + w.a1).join(', ')); }

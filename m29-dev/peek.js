// developer: play target names on a kit level and describe the result. node m29-dev/peek.js <level.json> "a,b,c;d,e" [--windows]
'use strict';
const A = require('./scorecard/adapters.js')(process.argv[2]);
const lines = (process.argv[3] || '').split(';');
const vis = g => { const b = {}; for (const w of A.windows(g, 0.5)) if (!b[w.hit] || (w.a1 - w.a0 > b[w.hit].a1 - b[w.hit].a0 && !w.fine)) b[w.hit] = w; return b; };
for (const line of lines) {
  const g = A.fresh(); const names = line.split(',').filter(Boolean); const seq = [];
  for (const n of names) { let a = +n; if (isNaN(a)) { const w = vis(g)[n]; if (!w) { console.log('  (' + n + ' not hittable)'); break; } a = w.a; } seq.push(a); g.shootAndSettle(a, A.P, 25); if (g.won) break; }
  for (let i = 0; i < 900 && !g.won && !A.lost(g); i++) g.step();
  const d = n => { const b = g.byName[n]; if (!b) return ''; if (!b.isActive()) return n + ' X'; const p = b.getPosition(); return n + ' ' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + '@' + (b.getAngle() * 57.3).toFixed(0) + ' [' + A.an.zoneOf(g, n) + ']'; };
  console.log((line || 'start').padEnd(30), g.won ? 'WON' : (A.lost(g) || ''), JSON.stringify(seq), '|', (A.an.spec.state.positions.concat(['crane', 'bridge', 'gate'])).map(d).filter(Boolean).join(' | '), '| balls', JSON.stringify(A.an.balls(g)));
  if (process.argv.includes('--windows')) console.log('   windows:', A.windows(g, 0.5).filter(w => !w.fine).map(w => w.hit + ' ' + w.a0 + '-' + w.a1).join(', '));
}

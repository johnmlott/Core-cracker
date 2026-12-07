// M20 probe: node m20-dev/probe.js [kill=name,..] [shots=a,b] [secs]
const CC = require('../m20/engine.js'); const L = require('../m20/level.js');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const g = new CC.Game(L);
const pos = n => { const b = g.byName[n]; if (!b) return '-'; const p = b.getPosition(); return b.isActive() ? p.x.toFixed(2) + ',' + p.y.toFixed(2) + '@' + (b.getAngle() * 57.3).toFixed(0) : 'gone'; };
const com = () => { let m = 0, x = 0; for (const n of ['legL','legR','rail','brace','deck','block','gem']) { const b = g.byName[n]; if (!b.isActive()) continue; m += b.getMass(); x += b.getMass() * b.getWorldCenter().x; } const w = g.byName.weight; return 'm ' + m.toFixed(1) + ' comX ' + (x / m).toFixed(2) + ' wt ' + w.getMass().toFixed(1); };
const rep = tag => console.log(tag, 't', g.t.toFixed(1), 'won', g.won, 'gem', pos('gem'), 'deck', pos('deck'), 'legL', pos('legL'), 'saw', pos('seesaw'), 'wt', pos('weight'), 'snaps', g.events.filter(e => e.type === 'snap').map(e => e.name + ':' + e.f.toFixed(0)).join(' '));
rep('settled(' + g.settleSteps + ')'); console.log(com());
console.log('peaks', g.welds.map(w => w.name + ':' + (w.peak || 0).toFixed(0)).join(' '));
for (const w of g.welds) w.peak = 0;
if (args.kill) { for (const k of args.kill.split(',')) g.byName[k].setActive(false); for (const b of g.parts) b.setAwake(true); }
if (args.shots) for (const a of args.shots.split(',')) { g.shootAndSettle(+a, CC.FIXED_POWER, 20); rep('after ' + a); }
else { for (let i = 0; i < 60 * (+args.secs || 8); i++) { g.step(); if (i % 60 === 0) rep('.'); } rep('end'); }
console.log('peaks', g.welds.map(w => w.name + ':' + (w.peak || 0).toFixed(0)).join(' '));

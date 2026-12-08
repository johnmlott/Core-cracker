// node m21-dev/probe.js LEVEL [kill=a,b] [shots=a,b] [secs=8] [show=a,b]
const CC = require('../m21/engine.js'); require('../m21/levels.js');
const args = Object.fromEntries(process.argv.slice(3).map(a => a.split('=')));
const L = CC.levels[process.argv[2]]; const g = new CC.Game(L);
const show = (args.show || '').split(',').filter(Boolean);
const pos = n => { const b = g.byName[n]; if (!b) return n + '?'; const p = b.getPosition(); return n + ' ' + (b.isActive() ? p.x.toFixed(1) + ',' + p.y.toFixed(1) + '@' + (b.getAngle() * 57.3).toFixed(0) : 'gone'); };
const rep = t => console.log(t, 't' + g.t.toFixed(1), g.won ? 'WON' : '', ['gem', ...show].map(pos).join(' | '), g.events.filter(e => e.type === 'snap').map(e => e.name).join(' '));
rep('settled ' + g.settleSteps);
if (args.kill) { for (const k of args.kill.split(',')) g.byName[k].setActive(false); for (const b of g.parts) b.setAwake(true); }
if (args.shots) for (const a of args.shots.split(',')) { g.shootAndSettle(+a, CC.FIXED_POWER, 20); rep('after ' + a); }
else for (let i = 0; i < 60 * (+args.secs || 8); i++) { g.step(); if (i % 60 === 59) rep('.'); }

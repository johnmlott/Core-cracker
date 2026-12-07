// Developer-only outcome labels for the sweeps (kept out of the player files).
const CC = require('../m19/engine.js'); require('../m19/levels.js');
CC.levels.A.tag = g => { const t = g.byName.tower.getAngle(); return (t < -0.5 ? 'fellLeft ' : t > 0.5 ? 'fellRight ' : '') + (g.byName.shim.isActive() ? '' : 'propGone ') + (g.byName.tailgate.isActive() ? '' : 'gateGone ') + (!g.won && g.byName.gem.getPosition().x < 18.5 && g.byName.gem.getPosition().y > 15 ? 'inTrough' : ''); };
CC.levels.B.tag = g => { const d = g.byName.door, l = g.byName.lever; const n = g.balls.filter(b => b.isActive()).map(b => l.getLocalPoint(b.getPosition())).filter(q => q.y < 0 && q.y > -1.4 && q.x > 0);
  return (d.isActive() ? '' : 'doorGone ') + 'lev' + Math.round(l.getAngle() * 57.3) + ' ' + n.map(q => q.x > 7.6 ? 'F' : 'N').join(''); };
CC.levels.C.tag = g => { const n = g.byName, bx = n.boulder.getPosition().x;
  return 'b' + (bx > 28.5 ? 'top' : bx > 23.7 ? 'ramp' : 'down') + (n.chock.isActive() ? '' : ' chockGone') + (n.shutter.isActive() ? '' : ' shutterGone') + (n.prop.isActive() ? '' : ' propGone') + ' td' + Math.round(n.trapdoor.getAngle() * 57.3); };
module.exports = CC;

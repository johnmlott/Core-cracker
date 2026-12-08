// Developer-only outcome labels for sweeps (kept out of the player files).
const CC = require('../m21/engine.js'); require('../m21/levels.js');
const Lv = CC.levels;
Lv.A.tag = g => { const b = g.byName.boulder.getPosition(); return 'boulder@' + (b.x < 22 ? 'top' : b.x < 27 ? 'ramp' : b.x < 31.5 && b.y > 14 ? 'cup' : 'gone') + ' lev' + Math.round(g.byName.lever.getAngle() * 57.3); };
Lv.B.tag = g => { const a = g.byName.palisade.getAngle() * 57.3, gm = g.byName.gem.getPosition(); return 'wall' + (a > 15 ? 'Ramp' : a < -45 ? 'Down' : 'Up') + ' gem@' + (gm.y < 12 ? 'top' : gm.x > 20.8 && gm.x < 24.2 && gm.y > 16.5 ? 'basin' : gm.x.toFixed(0) + ',' + gm.y.toFixed(0)); };

module.exports = CC;
Lv.C.tag = g => { const b = g.byName.boulder.getPosition(), a = g.byName.palisade.getAngle() * 57.3; return 'boulder@' + (b.x > 26 ? 'top' : b.x > 21.4 ? 'slope' : b.x > 14.8 && b.y > 13.0 ? 'PIT' : b.x > 14.8 ? 'BRIDGE' : 'gone') + ' wall' + (a < -30 ? 'Bridge' : a > 30 ? 'Back' : 'Up') + Math.round(a) + ' lev' + Math.round(g.byName.lever.getAngle() * 57.3); };

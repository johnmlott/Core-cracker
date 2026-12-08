// Developer-only outcome labels for sweeps (kept out of the player files).
const CC = require('../m22/engine.js'); require('../m22/level.js');
const L = CC.levels.M22;
L.tag = g => { const b = g.byName.boulder.getPosition(), lv = g.byName.lever.getAngle() * 57.3, gm = g.byName.gem.getPosition();
  const cr = ['crate1', 'crate2'].filter(n => g.byName[n].isActive() && g.byName[n].getPosition().y < 17.5 && g.byName[n].getPosition().x > 19).length;
  return 'lev' + Math.round(lv) + ' crates' + cr + ' boulder@' + (b.y < 8 ? 'top' : b.x > 19 && b.y < 14 ? 'cradle' : b.x < 19 ? 'gemside' : b.x.toFixed(0) + ',' + b.y.toFixed(0)) + ' gem@' + (gm.x < 15 && gm.y > 13 && gm.y < 18.5 ? 'cup' : gm.x.toFixed(0) + ',' + gm.y.toFixed(0)); };
module.exports = CC;

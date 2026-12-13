// Level adapters for profile.js: each wraps that level's EXISTING explorer (snapshot/restore, target windows,
// physical signature, win classifier). Variants are in-memory ablations of M24 (the level files are never written).
'use strict';
module.exports = function (lvl, variant) {
  if (lvl === 'm24') {
    const CC = require('../m24/engine.js'); require('../m24/level.js');
    const L = CC.levels.M24;
    require('./variants.js')(L, variant);                 // mutate the in-memory copy before the solver binds it
    const S = require('../m24-dev/solver.js');
    return { L, P: CC.FIXED_POWER, fresh: () => new CC.Game(L), snap: S.snap, restore: S.restore, windows: S.windows,
      signature: S.signature, replay: S.replay, lost: g => L.lost(g), family: g => S.approach(g), facts: S.facts };
  }
  const S = require('../' + lvl + '-dev/solver.js'), L = S.load(), M = S.make(L);
  if (variant) require('./variants.js')(L, variant);
  const fam = lvl === 'm27b'
    ? g => ['crib1L', 'crib2L', 'leg1L', 'leg1R', 'leg2L', 'leg2R'].filter(n => !g.byName[n].isActive()).join(' + ') || 'no supports'
    : g => M.approach(g);
  return { L, P: S.CC.FIXED_POWER, fresh: () => new S.CC.Game(L), snap: M.snap, restore: M.restore, windows: M.windows,
    signature: M.signature, replay: M.replay, lost: g => L.lost(g), family: fam, facts: M.facts };
};

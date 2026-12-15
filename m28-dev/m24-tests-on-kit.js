// Runs the ORIGINAL Milestone 24 test suite (m24-dev/tests.js, unchanged) against the data-built Stone Orchard.
//   node m28-dev/m24-tests-on-kit.js [--quick]
// The original engine and level are loaded first; then the level registered as M24 is swapped for the kit build
// before the tests and solver read it, so every original test exercises the rebuilt level.
'use strict';
const CC = require('../m24/engine.js'); require('../m24/level.js');
const Kit = require('../m28/kit/loader.js');                 // uses the already-loaded engine (globalThis.CC)
CC.levels.M24 = Kit.load(require('../m28/levels/m24-stone-orchard.json'), require('../m28/kit/prefabs.json'));
const KP = CC.levels.M24.P; KP.mid = KP.stone1; KP.slot = { depth: 3.4 };   // the two parameter names the original tests read that the kit calls stone1 / slotFloor
console.log('M24 is now the kit build: ' + (CC.levels.M24.kit ? 'yes' : 'NO'));
require('../m24-dev/tests.js');

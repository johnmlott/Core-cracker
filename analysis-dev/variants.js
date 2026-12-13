// In-memory ablations of M24 (developer only). Each removes ONE interaction so its contribution can be measured.
'use strict';
const BIG = 1e9;
module.exports = function (L, v) {
  if (!v) return;
  const P = L.P;
  const V = {
    noChock: () => { P.chock.hp = BIG; },                 // the great stone can no longer go to the bridge
    noLedge: () => { P.ledge.hp = BIG; },                 // the great stone can no longer go to the crane
    gateSolid: () => { P.gate.hp = BIG; },                // the gate cannot be broken: only the crane opens it
    bridgeSolid: () => { P.bridge.hp = BIG; },            // the bridge cannot be broken
    curbSolid: () => { P.curb.hp = BIG; },                // the orchard stones' curb cannot be broken
  }[v];
  if (!V) throw new Error('unknown variant ' + v);
  V();
};

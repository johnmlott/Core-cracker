// Sub-goal × method tables (developer only): node analysis-dev/interaction.js out/<profile>.json
// Each win is split into the method it used for each sub-goal; the table shows the fewest shots for every combination.
// Combinations that never win are EXCLUSIVE (choosing one method rules the other out); unequal costs are trade-offs.
'use strict';
const J = require(require('path').resolve(process.argv[2]));
const lv = J.level;
const parse = {
  m24: n => { const [crane, bridge, stones] = n.family.split(' + ');
    return { 'open the gate': crane.replace('great stone tips the crane', 'great stone → crane').replace('cannonballs tip the crane', 'cannonballs → crane'),
             'cross the ravine': bridge.replace('drawbridge lowered by the great stone', 'great stone → bridge').replace('drawbridge lowered by cannonballs in its basket', 'cannonballs → bridge'),
             'clear the stones': stones }; },
  m26: n => { const h = n.hits, br = new Set(n.family.split(' + '));
    const align = br.has('spoutHi broken') ? 'upper spout' : h.some(x => x === 'poolWall' || x === 'poolRaft') ? 'ballast ball' : h.includes('gem') ? 'shove the gem' : 'other';
    const fill = br.has('spoutLo broken') && br.has('equaliser broken') ? 'both' : br.has('spoutLo broken') ? 'lower spout' : br.has('equaliser broken') ? 'equaliser' : 'none';
    return { 'line up the pool raft': align, 'raise the Lock': fill }; },
  m27b: n => { const br = new Set(n.family.split(' + '));
    const p1 = br.has('leg1L') && br.has('crib1L') ? 'tip + sink' : br.has('leg1L') ? 'tip (leg)' : br.has('crib1L') ? 'sink (crib)' : 'none';
    const p2 = br.has('leg2L') && br.has('crib2L') ? 'tip + sink' : br.has('leg2L') ? 'tip (leg)' : br.has('crib2L') ? 'sink (crib)' : n.hits.includes('gem') ? 'shove the gem' : 'none';
    return { 'near pier': p1, 'far pier': p2 }; },
}[lv];
const wins = J.nodes.filter(n => n.won);
const cell = {}, axes = {};
for (const n of wins) { const m = parse(n), keys = Object.keys(m); keys.forEach(k => (axes[k] = axes[k] || new Set()).add(m[k]));
  const key = keys.map(k => m[k]).join(' | '); cell[key] = Math.min(cell[key] || 99, n.seq.length - (J.nodes[0].seq || []).length); }
console.log(lv, '— sub-goals and methods:'); for (const [k, v] of Object.entries(axes)) console.log('  ' + k + ': ' + [...v].join(', '));
console.log('fewest shots per combination (within the horizon of ' + J.depth + '):');
for (const [k, v] of Object.entries(cell).sort((a, b) => a[1] - b[1])) console.log('  ' + v + '  ' + k);
const ks = Object.keys(axes); if (ks.length >= 2) { const [a, b] = ks; let miss = [];
  for (const x of axes[a]) for (const y of axes[b]) { const any = Object.keys(cell).some(c => c.startsWith(x + ' | ' + y) || (ks.length === 2 && c === x + ' | ' + y)); if (!any) miss.push(x + ' + ' + y); }
  console.log('combinations of the first two sub-goals that never win: ' + (miss.join('; ') || 'none')); }

// chain check for C: remove the chock and report; node m19-dev/probeC.js '{"boulder":{"density":4}}'
const CC = require('./tags.js');
const L = CC.levels.C;
const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) deep(a[k], b[k]); else a[k] = b[k]; } };
if (process.argv[2]) deep(L.P, JSON.parse(process.argv[2]));
const g = new CC.Game(L); g.byName.chock.setActive(false); let k = 0;
for (; k < 900; k++) { g.step(); if (g.won) break; }
console.log('chain', L.tag(g), g.won ? 'WON at ' + (k / 60).toFixed(1) + 's' : 'no');

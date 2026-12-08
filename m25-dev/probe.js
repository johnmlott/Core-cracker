// node m25-dev/probe.js <level> '[[a,b,...],...]' [tolerance=0.5] : outcome, approach and aim tolerance of each sequence
const { make, load } = require('./solver.js');
const L = load(process.argv[2]), S = make(L), d = +(process.argv[4] || 0.5);
for (const seq of JSON.parse(process.argv[3])) {
  const g = S.replay(seq); const t = seq.length <= 5 ? S.tolerance(seq, d) : ['-', '-'];
  console.log(JSON.stringify(seq), g.won ? 'WIN in ' + g.shots : 'no (' + (L.lost(g) || 'not won') + ')', '|', S.approach(g), '| ±' + d + '° on every shot: ' + t[0] + '/' + t[1]);
}

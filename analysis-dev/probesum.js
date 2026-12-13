// summary of a mistake probe: fewest total shots to a win after the wrong first shot, and how (developer only)
const J = require(require('path').resolve(process.argv[2]));
const w = J.nodes.filter(n => n.won).sort((a, b) => a.seq.length - b.seq.length);
console.log(process.argv[2], w.length ? 'fewest total shots ' + w[0].seq.length + ' via ' + w[0].hits.join(' > ') + ' (' + w[0].family + '); wins ' + w.length : 'no win within 4 more shots (5 total)',
  '| lost states', J.nodes.filter(n => n.lost).length);

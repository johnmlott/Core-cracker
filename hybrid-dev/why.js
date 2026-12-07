// For given shot sequences, report broken joints, final shot count and win
const H = require('../hybrid/sim.js');
module.exports = function why(seq) { const g = new H.Game(); for (let i = 0; i < 60; i++) g.step(); for (const s of seq) g.shootAndSettle(s[0], s[1], 12); return { won: g.won, broken: g.welds.filter(w => w.broken).map(w => w.name).join(','), gem: g.byName.gem.getPosition().x.toFixed(1) + ',' + g.byName.gem.getPosition().y.toFixed(1) }; };
if (require.main === module) for (const s of JSON.parse(process.argv[2])) console.log(JSON.stringify(s), JSON.stringify(module.exports(s)));

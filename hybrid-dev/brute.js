// Brute-force player model: never aims at the brace; shoots the fence boards / gem line until the gem cracks.
const H = require('../hybrid/sim.js');
function boardAims(g) { const out = []; for (let a = 15; a <= 45; a += 2) for (let p = 10; p <= 24; p += 2) { const h = g.preview(a, p).hit; if (h && (h.startsWith('board') || h === 'gem' || h === 'counterweight')) out.push([a, p, h]); } return out; }
function snapOf(g) { return g.byName.gem.getPosition().x; }
let rng = 1; const rnd = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647; };
const tally = {};
for (let trial = 0; trial < +(process.argv[2] || 40); trial++) {
  const g = new H.Game();
  let k = 0, braceShot = false;
  while (!g.won && k < 8) {
    const aims = boardAims(g); const gemAims = aims.filter(x => x[2] === 'gem' || x[2] === 'counterweight');
    const pick = gemAims.length ? gemAims[Math.floor(rnd() * gemAims.length)] : aims[Math.floor(rnd() * aims.length)];
    if (!pick) break;
    g.shootAndSettle(pick[0], pick[1], 12); k++;
  }
  const braceGone = g.welds.find(w => w.name === 'hook').broken;
  const key = (g.won ? k : 'X') + (braceGone ? ' (hook knocked out)' : ''); tally[key] = (tally[key] || 0) + 1;
}
console.log(JSON.stringify(tally));

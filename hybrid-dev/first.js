// First-shot sweep: for every aim (angle x power) record the first part hit and whether the shot wins on its own.
const H = require('../hybrid/sim.js');
function first(step = 1, pstep = 1, prefix = []) {
  const base = new H.Game(); for (let i = 0; i < 60; i++) base.step();
  for (const s of prefix) base.shootAndSettle(s[0], s[1]);
  const rows = {};
  for (let a = 5; a <= 88; a += step) for (let p = H.MIN_POWER; p <= H.MAX_POWER; p += pstep) {
    const hit = base.preview(a, p).hit || 'miss';
    if (['wallR', 'table', 'miss', 'wallL'].includes(hit)) { (rows[hit] = rows[hit] || { n: 0, w: 0 }).n++; continue; }
    const g = new H.Game(); for (let i = 0; i < 60; i++) g.step(); for (const s of prefix) g.shootAndSettle(s[0], s[1]);
    g.shootAndSettle(a, p, 12);
    const r = rows[hit] = rows[hit] || { n: 0, w: 0, wins: [] }; r.n++; if (g.won) { r.w++; r.wins.push([a, p]); }
  }
  return rows;
}
module.exports = { first };
if (require.main === module) {
  const pre = process.argv[2] ? JSON.parse(process.argv[2]) : [];
  const r = first(+(process.argv[3] || 1), +(process.argv[4] || 1), pre);
  let tot = 0, totw = 0; for (const v of Object.values(r)) { tot += v.n; totw += v.w; }
  for (const [k, v] of Object.entries(r).sort((a, b) => b[1].n - a[1].n)) console.log(k.padEnd(14), String(v.n).padStart(5), 'wins', v.w, v.wins ? JSON.stringify(v.wins.slice(0, 5)) : '');
  console.log('total', tot, 'winning first shots', totw, (100 * totw / tot).toFixed(2) + '%');
}

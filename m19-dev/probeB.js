// drop cannonballs straight into lever scoops: node m19-dev/probeB.js "far" "near,near"
const CC = require('./tags.js');
const L = CC.levels.B, pl = CC.pl;
for (const spec of process.argv.slice(2)) {
  const g = new CC.Game(L), lev = g.byName.lever, P = L.P;
  let i = 0;
  for (const s of spec.split(',')) {
    const lx = (s === "far" ? P.long - P.farW / 2 - 0.1 : s === "near" ? P.nearAt : +s);
    const w = lev.getWorldPoint(pl.Vec2(lx, -P.plankH / 2 - 0.35 - 0.6));
    const b = g.ball('shot' + (++g.shots), w.x, w.y, CC.SHOT_R, { mat: 'shot', kind: 'shot', bullet: true }); g.balls.push(b);
    for (let k = 0; k < 90; k++) g.step();
  }
  let maxLift = 0; const d0 = FLOORY = 19.5 - P.doorH / 2;
  for (let k = 0; k < 600; k++) { g.step(); maxLift = Math.max(maxLift, d0 - g.byName.door.getPosition().y); }
  console.log(spec.padEnd(16), 'won', g.won, 'lev', (lev.getAngle() * 57.3).toFixed(1), 'lift', maxLift.toFixed(2), 'gem', g.byName.gem.getPosition().x.toFixed(2), L.tag(g));
}

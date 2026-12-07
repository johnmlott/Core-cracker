// Developer-only outcome labels for sweeps (kept out of the player files).
const CC = require('../m20/engine.js'); const L = require('../m20/level.js');
L.tag = g => { const n = g.byName, gm = n.gem.getPosition(), dk = n.deck.getPosition();
  const parts = [];
  for (const k of ['hook', 'arm', 'brace', 'legL', 'shoe']) if (!n[k].isActive()) parts.push(k + 'X');
  for (const w of g.welds) if (w.broken) parts.push(w.name + '!');
  parts.push(dk.y > 11 ? 'fell' : Math.abs(n.deck.getAngle()) > 0.3 ? 'tilt' + Math.round(n.deck.getAngle() * 57.3) : 'up');
  if (!g.won) parts.push(gm.y > 10 && gm.x > 17 ? 'gemOnMesa' : gm.y < 8 ? 'gemUp' : 'gem?' + gm.x.toFixed(0) + ',' + gm.y.toFixed(0));
  return parts.join(' '); };
module.exports = { CC, L };

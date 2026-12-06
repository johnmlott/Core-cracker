/* Tabletop Workshop look for Three-Star puzzles that set "style": "workshop".
   Pure drawing: every shape is drawn where the engine says the part is. No rules live here. */
(function () {
'use strict';
const R = window.Rig;
let ctx, H;   // H = shared helpers from play.js {rr, text, line}

const P = {
  wallTop: '#2c2522', wallBot: '#1f1b1a', plank: 'rgba(255,255,255,0.025)',
  tableTop: '#9a6a3e', tableEdge: '#c48d57', tableDark: '#6e4a2a',
  wood: '#c98f55', woodHi: '#e8b47c', woodDk: '#7a4f2b',
  iron: '#3d424a', ironHi: '#6a727d', ironDk: '#24282e',
  brass: '#d8a94a', brassHi: '#ffe2a0', brassDk: '#8a6522',
  railOn: '#d7dee6', railOff: '#6d6560', sleeper: '#5a4633',
  safe: '#3f5b55', safeHi: '#6f9189', safeDk: '#243632', gem: '#55f0cf', latch: '#d9534a'
};

function begin(c, helpers) { ctx = c; H = helpers; }

function background(VT, VH) {
  const g = ctx.createLinearGradient(0, VT, 0, VT + VH);
  g.addColorStop(0, P.wallTop); g.addColorStop(1, P.wallBot);
  ctx.fillStyle = g; ctx.fillRect(-10, VT - 10, R.W + 20, VH + 20);
  ctx.fillStyle = P.plank;
  for (let x = 0; x < R.W; x += 45) ctx.fillRect(x, VT, 1.5, VH);
}

function steel(p) {
  if (p.y >= 505 && p.w > 100) { // the tabletop
    ctx.fillStyle = P.tableTop; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = P.tableEdge; ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.fillStyle = P.tableDark; for (let x = p.x + 30; x < p.x + p.w; x += 70) ctx.fillRect(x, p.y + 8, 40, 1.5);
    return;
  }
  ctx.fillStyle = P.iron; H.rr(p.x, p.y, p.w, p.h, 2); ctx.fill();
  ctx.fillStyle = P.ironHi; ctx.fillRect(p.x, p.y, Math.min(2, p.w), p.h);
}

function seesaw(s, b, ov) {
  const a = R.beamAngle(b, ov), half = R.beamHalf(b), st = b.stand || 0;
  // A-frame stand
  ctx.fillStyle = P.woodDk;
  ctx.beginPath(); ctx.moveTo(b.x - 5, b.y); ctx.lineTo(b.x + 5, b.y); ctx.lineTo(b.x + 22, b.y + 6 + st); ctx.lineTo(b.x - 22, b.y + 6 + st); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.moveTo(b.x - 2, b.y + 8); ctx.lineTo(b.x + 2, b.y + 8); ctx.lineTo(b.x + 6, b.y + 6 + st); ctx.lineTo(b.x - 6, b.y + 6 + st); ctx.closePath(); ctx.fill();
  // plank
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
  ctx.fillStyle = P.wood; H.rr(-half, -R.PLANK / 2 - 1, 2 * half, R.PLANK + 2, 3); ctx.fill();
  ctx.fillStyle = P.woodHi; ctx.fillRect(-half + 2, -R.PLANK / 2 - 1, 2 * half - 4, 2);
  ctx.fillStyle = 'rgba(80,45,20,.55)';
  for (let i = -b.n; i <= b.n; i++) if (i) ctx.fillRect(i * b.u - 0.75, -R.PLANK / 2 + 1, 1.5, R.PLANK - 2); // subtle distance marks
  ctx.restore();
  // pivot bolt
  ctx.fillStyle = P.brassDk; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, 7); ctx.fill();
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 7); ctx.fill();
}

function chain(a, b) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.floor(L / 5));
  ctx.strokeStyle = '#a8a29a'; ctx.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.beginPath(); if (i % 2) ctx.ellipse(x, y, 1.6, 2.8, 0, 0, 7); else ctx.ellipse(x, y, 0.8, 2.8, 0, 0, 7); ctx.stroke();
  }
}

function object(s, o, ov, rope) {
  const c = R.posOf(s, o, ov); if (!c) return;
  const l = o.loc, held = l && ['hang', 'hook'].includes(l.kind) && !(ov.pos && ov.pos[o.id]);
  if (held) {
    const an = R.anchorOf(s, o, ov), top = { x: c.x, y: c.y - R.objH(o) / 2 };
    const cut = rope && rope[o.id];
    if (cut === undefined) chain(an, top);
    else chain(an, { x: an.x, y: an.y + (top.y - an.y) * .5 * (1 - cut) });
    ctx.fillStyle = P.ironHi; ctx.beginPath(); ctx.arc(an.x, an.y, 2.4, 0, 7); ctx.fill();
  }
  if (o.type === 'ball') {
    const r = R.ballRadius(o.mass);
    const g = ctx.createRadialGradient(c.x - r * .4, c.y - r * .4, 1, c.x, c.y, r);
    g.addColorStop(0, P.brassHi); g.addColorStop(.6, P.brass); g.addColorStop(1, P.brassDk);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.fill();
    H.text(o.mass + 't', c.x, c.y + .5, 9, '#3b2a0c', 'center', 800);
    return;
  }
  const h = R.weightSize(o.mass), w = h * (o.bolted ? 1.25 : 1.05);
  if (o.bolted) {
    const a = R.beamAngle(s.parts[l.beam], ov);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(a);
    ctx.fillStyle = P.iron; H.rr(-w / 2, -h / 2, w, h, 3); ctx.fill();
    ctx.fillStyle = P.ironHi; ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 2);
    ctx.fillStyle = P.brass; for (const bx of [-w / 2 + 5, w / 2 - 5]) { ctx.beginPath(); ctx.arc(bx, h / 2 - 3, 2.4, 0, 7); ctx.fill(); }
    H.text(o.mass + 't', 0, 0, 11, '#eef1f4', 'center', 800);
    ctx.restore();
    return;
  }
  // cast-iron weight: ring on top, tapered body
  ctx.strokeStyle = P.ironDk; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, c.y - h / 2 + 1, 3.5, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = P.iron;
  ctx.beginPath(); ctx.moveTo(c.x - w * .38, c.y - h / 2 + 2); ctx.lineTo(c.x + w * .38, c.y - h / 2 + 2); ctx.lineTo(c.x + w / 2, c.y + h / 2); ctx.lineTo(c.x - w / 2, c.y + h / 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.ironHi; ctx.fillRect(c.x - w * .34, c.y - h / 2 + 3, w * .68, 1.8);
  H.text(o.mass + 't', c.x, c.y + 2, h > 24 ? 11 : 9, '#eef1f4', 'center', 800);
}

// The pull: a spring housing under the seesaw's end and a rod down to the trapdoor latch.
function pull(s, p, hatch, f) {
  const pressed = p.pressed;
  const cx = p.x + p.w / 2, top = p.y + (pressed ? 5 : 0);
  ctx.fillStyle = P.ironDk; H.rr(p.x + 3, p.y + 6, p.w - 6, 12, 2); ctx.fill();
  ctx.fillStyle = P.ironHi; H.rr(p.x, top - 3, p.w, 6, 2); ctx.fill();                       // cap the seesaw presses
  ctx.strokeStyle = '#a7aeb6'; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let y = top + 3; y < p.y + 17; y += 3) { ctx.moveTo(cx - 5, y); ctx.lineTo(cx + 5, y + 1.5); }
  ctx.stroke();
  if (hatch) {  // rod to the trapdoor's hinge arm
    const hx = hatch.x + 4, hy = hatch.y + hatch.h / 2;
    ctx.strokeStyle = '#8d949c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, p.y + 18); ctx.lineTo(cx, hy - 14 + (pressed ? 6 : 0)); ctx.lineTo(hx, hy - 4 + (pressed ? 6 : 0)); ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function trapdoor(p, f) {
  const open = f === undefined ? (p.open ? 1 : 0) : f;
  ctx.save(); ctx.translate(p.x, p.y + p.h / 2); ctx.rotate(open * Math.PI * 0.45);
  ctx.fillStyle = P.wood; ctx.fillRect(0, -p.h / 2 - 1, p.w, p.h + 2);
  ctx.fillStyle = P.woodDk; for (let x = p.w / 4; x < p.w; x += p.w / 4) ctx.fillRect(x, -p.h / 2 - 1, 1.5, p.h + 2);
  ctx.fillStyle = P.woodHi; ctx.fillRect(0, -p.h / 2 - 1, p.w, 1.5);
  ctx.restore();
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(p.x + 2, p.y + p.h / 2, 3.5, 0, 7); ctx.fill(); // hinge
}

function safe(p, gemLift, reduced, gemFn) {
  ctx.fillStyle = P.safeDk; H.rr(p.x, p.y, p.w, p.h, 5); ctx.fill();
  ctx.fillStyle = P.safe; H.rr(p.x + 3, p.y + 3, p.w - 6, p.h - 6, 4); ctx.fill();
  ctx.fillStyle = P.safeHi; ctx.fillRect(p.x + 4, p.y + 3, p.w - 8, 2);
  // crush plaque
  if (p.crush) { ctx.fillStyle = '#e4d5b0'; H.rr(p.x + p.w / 2 - 15, p.y - 1, 30, 12, 3); ctx.fill(); H.text('≥' + p.crush + 't', p.x + p.w / 2, p.y + 5.5, 9, '#3b2f1a', 'center', 800); }
  if (!p.cracked) {
    ctx.fillStyle = '#1b2a27'; H.rr(p.x + p.w / 2 - 13, p.y + 18, 26, 22, 3); ctx.fill();   // window
    gemFn(p.x + p.w / 2, p.y + 31, 8);
    ctx.fillStyle = '#c7cdd2'; ctx.beginPath(); ctx.arc(p.x + p.w - 11, p.y + p.h - 11, 4, 0, 7); ctx.fill(); // dial
  } else {
    ctx.strokeStyle = '#0e1513'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + p.w * .2, p.y + 4); ctx.lineTo(p.x + p.w * .45, p.y + p.h * .5); ctx.lineTo(p.x + p.w * .3, p.y + p.h - 3); ctx.moveTo(p.x + p.w * .45, p.y + p.h * .5); ctx.lineTo(p.x + p.w * .85, p.y + p.h * .35); ctx.stroke();
    const lift = reduced ? 1 : 1 - Math.pow(1 - gemLift, 3);
    gemFn(p.x + p.w / 2, p.y + 31 - 70 * lift, 8 + 9 * lift);
  }
}

function rails(s, t) {
  const seg = (a, b, on) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), nx = -dy / L * 3, ny = dx / L * 3;
    ctx.strokeStyle = P.sleeper; ctx.lineWidth = 2;
    for (let d = 6; d < L; d += 9) { const x = a.x + dx * d / L, y = a.y + dy * d / L; ctx.beginPath(); ctx.moveTo(x - nx * 1.5, y - ny * 1.5); ctx.lineTo(x + nx * 1.5, y + ny * 1.5); ctx.stroke(); }
    ctx.strokeStyle = on ? P.railOn : P.railOff; ctx.lineWidth = 2;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(a.x + nx * k, a.y + ny * k); ctx.lineTo(b.x + nx * k, b.y + ny * k); ctx.stroke(); }
  };
  for (const [a, nx] of Object.entries(t.next)) {
    const pa = { x: t.nodes[a][0], y: t.nodes[a][1] };
    const outs = typeof nx === 'string' ? (nx === 'drop' ? [] : [nx]) : nx.options;
    for (const b of outs) {
      const on = typeof nx === 'string' || nx.options[s.parts[nx.switch].state] === b;
      seg(pa, { x: t.nodes[b][0], y: t.nodes[b][1] }, on);
    }
  }
  for (const [a, nx] of Object.entries(t.next)) if (nx === 'drop') { // a lip where the ball leaves the rail
    const p = { x: t.nodes[a][0], y: t.nodes[a][1] };
    ctx.strokeStyle = P.railOn; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p.x - 1, p.y - 3); ctx.lineTo(p.x + 3, p.y + 5); ctx.stroke();
  }
}

function switchBlade(s, p, f) {
  const st = f === undefined || f < .5 ? p.state : 1 - p.state;
  const t = s.parts[p.track], o = t.next[p.node].options[st];
  const ang = Math.atan2(t.nodes[o][1] - t.nodes[p.node][1], t.nodes[o][0] - t.nodes[p.node][0]);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
  ctx.fillStyle = '#e7c35a'; ctx.strokeStyle = '#6b4f12'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(16, -2.5); ctx.lineTo(22, 0); ctx.lineTo(16, 2.5); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = P.brassDk; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 7); ctx.fill();
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, 7); ctx.fill();
}

function gate(p) {
  ctx.fillStyle = P.woodDk; H.rr(p.x - 40, p.y - 3, 52, 7, 2); ctx.fill();          // chute floor
  ctx.fillStyle = P.wood; ctx.fillRect(p.x - 40, p.y - 3, 52, 2);
  ctx.fillStyle = p.queue.length ? P.latch : '#6f6964'; H.rr(p.x + 2, p.y - 22, 8, 24, 2); ctx.fill();   // latch you shoot
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(p.x + 3, p.y - 21, 2, 22);
}

function cannon(c, angle) {
  const a = angle * Math.PI / 180;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(-a);
  const g = ctx.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, P.brassHi); g.addColorStop(.5, P.brass); g.addColorStop(1, P.brassDk);
  ctx.fillStyle = g; H.rr(-6, -7, 30, 14, 6); ctx.fill(); ctx.fillStyle = P.brassDk; ctx.fillRect(20, -7, 4, 14);
  ctx.restore();
  ctx.fillStyle = P.woodDk; H.rr(c.x - 16, c.y + 2, 32, 9, 3); ctx.fill();
  ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(c.x - 7, c.y + 9, 6, 0, 7); ctx.arc(c.x + 9, c.y + 9, 6, 0, 7); ctx.fill();
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(c.x - 7, c.y + 9, 2, 0, 7); ctx.arc(c.x + 9, c.y + 9, 2, 0, 7); ctx.fill();
}

// When aiming at the gate: the route the ball will take with the switch as it is now, and where it lands.
function route(s, gateP) {
  const [tid, start] = gateP.node.split(':'), t = s.parts[tid];
  let n = start; const pts = [];
  for (let i = 0; i < 30; i++) {
    pts.push({ x: t.nodes[n][0], y: t.nodes[n][1] - 9 });
    const nx = t.next[n]; if (nx === undefined || nx === 'drop') break;
    n = typeof nx === 'string' ? nx : nx.options[s.parts[nx.switch].state];
  }
  const end = pts[pts.length - 1];
  const ball = s.parts[gateP.queue[0]]; const r = ball ? R.ballRadius(ball.mass) : 8;
  const land = R.landing(s, end.x, end.y + r, ball ? ball.id : null);
  pts.push({ x: end.x, y: land ? land.y - r : R.H });
  dotted(pts);
  if (land) ring(end.x, land.y - r, r);
}
function drop(s, o) {
  const c = R.posOf(s, o), h = R.objH(o), land = R.landing(s, c.x, c.y + h / 2, o.id);
  const y = land ? land.y : R.H;
  dotted([{ x: c.x, y: c.y + h / 2 + 2 }, { x: c.x, y: y - 2 }]);
  if (land) { ctx.strokeStyle = 'rgba(255,230,160,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c.x - 7, y - 2); ctx.lineTo(c.x + 7, y - 2); ctx.stroke(); }
}
function dotted(pts) {
  ctx.strokeStyle = 'rgba(255,230,160,.75)'; ctx.lineWidth = 2; ctx.setLineDash([2, 5]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y); ctx.stroke();
  ctx.setLineDash([]); ctx.lineCap = 'butt';
}
function ring(x, y, r) { ctx.strokeStyle = 'rgba(255,230,160,.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); }

window.Workshop = { begin, background, steel, seesaw, object, pull, trapdoor, safe, rails, switchBlade, gate, cannon, route, drop };
})();

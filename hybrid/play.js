/* The Gem Cradle: player page for the hybrid physics prototype.
   All physics lives in sim.js (Planck.js / Box2D). This file only aims, steps the world at a fixed 60 Hz,
   draws every body where the engine says it is, and keeps score. It knows no solutions. */
(function () {
'use strict';
const H = window.Hybrid, pl = H.pl;
const $ = id => document.getElementById(id);
const canvas = $('board'); let ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const VB = H.H, VW = H.W; let VT = 10, VH = VB - VT;          // visible board in metres (VT adapts to the screen)
const KEY = 'hybrid.best', LEVEL_ID = H.LEVEL.id;

let g, angle = 30, k = 20, dpr = 1;
const power = H.FIXED_POWER;                                 // fixed launch speed; the player only chooses direction
let lastDragEnd = 0;
let evIdx = 0, acc = 0, last = 0, still = 0, sinceFire = 0, busy = false, winShown = false, wonT = 0;
let particles = [], shake = 0, flash = [], drag = null, prevTrail = [];
let previewCache = null, previewKey = '', bg = null;

const P = {
  wallTop: '#2f2724', wallBot: '#1e1a19', peg: 'rgba(255,255,255,0.035)',
  tableTop: '#9a6a3e', tableEdge: '#c98f55', tableDark: '#6e4a2a',
  wood: '#c98f55', woodHi: '#ebb880', woodDk: '#7a4f2b', woodMid: '#a8733f',
  iron: '#3d434b', ironHi: '#8a939e', ironDk: '#23272c',
  brass: '#d8a94a', brassHi: '#ffe2a0', brassDk: '#8a6522', gem: '#55f0cf', gemHi: '#dcfff6', gemDk: '#1e9e86',
  chain: '#a8a29a', aim: 'rgba(255,232,170,.9)'
};

/* ---------- sizing ---------- */
function fit() {
  const top = $('top').offsetHeight, ctl = $('controls').offsetHeight;
  const avail = Math.max(260, window.innerHeight - top - ctl - 26);
  const cw = Math.min(document.documentElement.clientWidth - 12, 548);
  VT = Math.max(3, Math.min(12, VB - avail * VW / cw)); VH = VB - VT;   // tall phones see more sky
  const w = Math.floor(Math.min(cw, avail * VW / VH));
  canvas.style.width = w + 'px'; canvas.style.height = Math.round(w * VH / VW) + 'px';
  dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * VH / VW * dpr);
  k = w / VW;
  bg = null;   // rebuild the cached backdrop at the new size
  draw();
}

/* ---------- game state ---------- */
function reset() {
  g = new H.Game(); evIdx = 0; acc = 0; still = 0; sinceFire = 99; busy = false; winShown = false; wonT = 0;
  particles = []; flash = []; prevTrail = []; previewKey = '';
  $('win').hidden = true;
  refresh();
  status('Touch where you want to shoot, then press FIRE.');
}
function refresh() {
  $('shots').textContent = 'Shots: ' + g.shots;
  $('aimInfo').textContent = 'Cannon aimed at ' + angle.toFixed(1) + ' degrees';
  const f = $('fire'); f.disabled = busy || g.won; f.classList.toggle('wait', busy && !g.won); f.textContent = g.won ? 'FIRE' : busy ? 'Wait…' : 'FIRE';
  showBest();
}
function status(t) { $('status').textContent = t; }
function setAim(a) {
  angle = Math.round(Math.max(2, Math.min(88, a)) * 10) / 10;
  refresh();
}

/* ---------- aiming: point where you want the shot to go ----------
   Touch or drag anywhere on the table. The barrel turns to point from the cannon toward your finger, so a finger
   held far out (for example in the open air above the scene) gives fine control and never covers the puzzle.
   Lifting the finger keeps the aim. Only the FIRE button fires. */
function toBoard(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / k, y: VT + (e.clientY - r.top) / k }; }
function aimAt(q) {
  const dx = q.x - H.CANNON.x, dy = H.CANNON.y - q.y;      // dy > 0 when the finger is above the cannon
  if (Math.hypot(dx, dy) < 0.6) return;                    // right on the cannon: direction is meaningless, keep the aim
  setAim(dx <= 0.05 ? (dy > 0 ? 88 : 2) : Math.atan2(dy, dx) * 180 / Math.PI);
}
canvas.addEventListener('pointerdown', e => {
  audio(); e.preventDefault();
  if (g.won || (drag && drag.id !== e.pointerId)) return;  // ignore a second finger
  drag = { id: e.pointerId, cur: toBoard(e) };
  canvas.setPointerCapture(e.pointerId); aimAt(drag.cur);
});
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  e.preventDefault(); drag.cur = toBoard(e); aimAt(drag.cur);
});
function endDrag(e) { if (drag && e.pointerId === drag.id) { drag = null; lastDragEnd = performance.now(); draw(); } }
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
// no page scrolling, pinch-zoom or double-tap zoom from gestures on the game
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.target === canvas || e.touches.length > 1) e.preventDefault(); }, { passive: false });
const fireBtn = $('fire');
fireBtn.addEventListener('click', e => {
  audio(); fire();                                           // fires only on a completed tap of the button itself
});
$('reset').addEventListener('click', () => { audio(); reset(); });
$('again').addEventListener('click', () => { reset(); });
$('close').addEventListener('click', () => { $('win').hidden = true; status('Tap ↺ to play again.'); });
$('helpBtn').addEventListener('click', () => { $('help').hidden = false; });
$('helpClose').addEventListener('click', () => { $('help').hidden = true; });
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const m = { ArrowUp: .5, ArrowRight: .5, ArrowDown: -.5, ArrowLeft: -.5 }[e.key];
  if (m) { e.preventDefault(); setAim(angle + m); }
  if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === document.body) { e.preventDefault(); fire(); }
});

function fire() {
  if (busy || g.won) return;
  g.fire(angle, power); busy = true; still = 0; sinceFire = 0; prevTrail = [];
  shake = reduced ? 0 : 0.12; sound('boom');
  const a = angle * Math.PI / 180, m = { x: H.CANNON.x + Math.cos(a) * H.CANNON.muzzle, y: H.CANNON.y - Math.sin(a) * H.CANNON.muzzle };
  burst(m.x, m.y, '#fff1c8', 10, 3); burst(m.x, m.y, '#8a8580', 8, 2);
  status(''); refresh();
}

/* ---------- fixed-step loop ---------- */
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  acc += dt; let n = 0;
  while (acc >= H.DT && n < 5) {
    g.step(); acc -= H.DT; n++; sinceFire += H.DT;
    if (busy) {
      if (g.steps % 3 === 0) { still = g.quiet() ? still + 3 : 0; }
      if (still >= 24 || sinceFire > 9) { busy = false; refresh(); }
    }
  }
  if (n === 5) acc = 0;
  handleEvents();
  stepParticles(dt);
  if (shake) shake = Math.max(0, shake - dt * 0.6);
  for (const f of flash) f.t -= dt; flash = flash.filter(f => f.t > 0);
  if (g.won && !winShown) { wonT += dt; if (wonT > 1.3) showWin(); }
  draw();
  requestAnimationFrame(tick);
}

function handleEvents() {
  for (; evIdx < g.events.length; evIdx++) {
    const e = g.events[evIdx];
    if (e.type === 'impact' && e.p) {
      const names = e.a + ' ' + e.b, iron = /iron|counter|shot/.test(names), m = Math.min(1, e.n / 60);
      if (e.n > 10) { burst(e.p.x, e.p.y, iron ? '#ffd27a' : '#d9a066', Math.round(3 + 10 * m), 1.5 + 3 * m); flash.push({ x: e.p.x, y: e.p.y, t: .12, r: .3 + .6 * m }); }
      sound(iron ? 'clank' : 'hit', m);
      if (e.n > 40 && !reduced) shake = Math.max(shake, .08 * m);
    } else if (e.type === 'snap') {
      const w = g.welds.find(x => x.name === e.name); const at = w && w.at;
      if (at) burst(at.x, at.y, '#e8b47c', 14, 3);
      sound('crack', 1);
    } else if (e.type === 'crack') {
      const p = g.byName.gem.getPosition(); burst(p.x, p.y, P.gem, 26, 4); burst(p.x, p.y, '#ffffff', 8, 3); sound('chime');
    } else if (e.type === 'win') {
      const p = g.byName.gem.getPosition(); burst(p.x, p.y, P.gem, 18, 3); if (!reduced) shake = Math.max(shake, .1);
      if (!g.cracked) sound('chime');
      status('The gem is free!'); refresh();
    }
  }
}

/* ---------- stars ---------- */
function starsFor(shots) { const s = H.LEVEL.stars; return shots <= s.three ? 3 : shots <= s.two ? 2 : 1; }
function bestAll() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
function saveBest(stars, shots) {
  const all = bestAll(), b = all[LEVEL_ID];
  const better = !b || stars > b.stars || (stars === b.stars && shots < b.shots);
  if (better) { all[LEVEL_ID] = { stars, shots }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
  return { better, first: !b, prev: b };
}
function starHTML(n, cls = '') { let h = ''; for (let i = 0; i < 3; i++) h += '<span class="st ' + (i < n ? 'on' : '') + ' ' + cls + '" style="--i:' + i + '">★</span>'; return h; }
function showBest() { const b = bestAll()[LEVEL_ID]; $('best').innerHTML = b ? 'Best ' + starHTML(b.stars, 'sm') : ''; }
function showWin() {
  winShown = true; busy = false;
  const stars = starsFor(g.shots), rec = saveBest(stars, g.shots);
  $('winStars').innerHTML = starHTML(stars, 'big');
  $('winShots').textContent = 'Freed in ' + g.shots + ' shot' + (g.shots === 1 ? '' : 's') + '.';
  const notes = [];
  if (rec.first) notes.push(stars === 3 ? 'A perfect first solve!' : 'Could it be done in fewer shots?');
  else if (rec.better) notes.push('New best!');
  else notes.push('Your best is ' + rec.prev.stars + '★ in ' + rec.prev.shots + '.');
  notes.push('★★★ 1 shot · ★★ 2 shots · ★ any more');
  $('winNote').innerHTML = notes.map(n => '<span>' + n + '</span>').join('');
  $('again').textContent = stars < 3 ? 'Retry for ★★★' : 'Play again';
  $('win').hidden = false;
  if (!reduced) for (let i = 0; i < stars; i++) setTimeout(() => sound('click'), 250 + i * 220);
  refresh();
}

/* ---------- particles (cosmetic only, never touch the physics) ---------- */
function burst(x, y, color, n, sp) {
  if (reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .5, life: .4 + Math.random() * .5, color, r: .05 + Math.random() * .09 }); }
}
function stepParticles(dt) {
  for (const p of particles) { p.vy += 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.y > H.FLOOR - .05 && p.vy > 0) { p.vy *= -.3; p.vx *= .6; p.y = H.FLOOR - .05; } }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
  particles = particles.filter(p => p.life > 0);
}

/* ---------- sound (synthesised) ---------- */
let ac = null;
function audio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } }
let lastSound = 0;
function sound(kind, m = 1) {
  if (!ac || $('mute').checked) return;
  const t = ac.currentTime; if ((kind === 'hit' || kind === 'clank') && t - lastSound < .05) return; lastSound = t;
  const spec = { hit: [260, 90, .12, 'triangle', .05 + .1 * m], clank: [900, 500, .1, 'triangle', .04 + .08 * m], boom: [120, 40, .35, 'sawtooth', .16], crack: [700, 90, .35, 'sawtooth', .08], click: [1400, 1000, .05, 'square', .03], chime: [880, 1760, .6, 'sine', .12] }[kind];
  if (!spec) return;
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = spec[3]; o.frequency.setValueAtTime(spec[0], t); o.frequency.exponentialRampToValueAtTime(Math.max(30, spec[1]), t + spec[2]);
  gn.gain.setValueAtTime(spec[4], t); gn.gain.exponentialRampToValueAtTime(.0001, t + spec[2]);
  o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + spec[2] + .02);
}

/* ---------- drawing (units: metres) ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function chain(a, b) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.floor(L / .28));
  ctx.strokeStyle = P.chain; ctx.lineWidth = .06;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.beginPath(); ctx.ellipse(x, y, i % 2 ? .08 : .04, .15, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function local(b, fn) { const p = b.getPosition(); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle()); fn(b.getUserData()); ctx.restore(); }
function plank(w, h, base, hi, dk, grain) {
  ctx.fillStyle = base; rr(-w / 2, -h / 2, w, h, Math.min(.08, h / 3)); ctx.fill();
  ctx.fillStyle = hi; ctx.fillRect(-w / 2 + .04, -h / 2, w - .08, Math.min(.07, h / 4));
  ctx.strokeStyle = dk; ctx.lineWidth = .035; rr(-w / 2, -h / 2, w, h, Math.min(.08, h / 3)); ctx.stroke();
  if (grain) { ctx.strokeStyle = 'rgba(90,50,20,.35)'; ctx.lineWidth = .025; for (const f of grain) { ctx.beginPath(); ctx.moveTo(-w / 2 + .1, f * h); ctx.bezierCurveTo(-w / 6, f * h + .04, w / 6, f * h - .04, w / 2 - .1, f * h); ctx.stroke(); } }
}
function nail(x, y) { ctx.fillStyle = '#4a4440'; circle(x, y, .055); ctx.fill(); ctx.fillStyle = '#b9b2a8'; circle(x - .015, y - .015, .022); ctx.fill(); }

function drawBackground() {
  const gr = ctx.createLinearGradient(0, VT, 0, VB);
  gr.addColorStop(0, P.wallTop); gr.addColorStop(1, P.wallBot);
  ctx.fillStyle = gr; ctx.fillRect(-1, VT - 1, VW + 2, VH + 2);
  ctx.fillStyle = P.peg;                    // pegboard wall
  for (let x = .75; x < VW; x += 1.5) for (let y = VT + .75; y < H.FLOOR; y += 1.5) { circle(x, y, .07); ctx.fill(); }
  // tabletop
  ctx.fillStyle = P.tableTop; ctx.fillRect(-1, H.FLOOR, VW + 2, VB - H.FLOOR + 1);
  ctx.fillStyle = P.tableEdge; ctx.fillRect(-1, H.FLOOR, VW + 2, .12);
  ctx.fillStyle = P.tableDark; for (let x = .8; x < VW; x += 3.1) ctx.fillRect(x, H.FLOOR + .45, 1.8, .05);
}

function drawBody(b) {
  const u = b.getUserData();
  if (!b.isActive() || u.kind === 'hidden' || u.kind === 'table') return;
  if (u.kind === 'shot') return local(b, () => { const gr = ctx.createRadialGradient(-.1, -.1, .02, 0, 0, u.r); gr.addColorStop(0, '#9aa3ad'); gr.addColorStop(.6, '#4a5058'); gr.addColorStop(1, '#22262b'); ctx.fillStyle = gr; circle(0, 0, u.r); ctx.fill(); });
  if (u.name === 'ironBall') return local(b, () => {
    const gr = ctx.createRadialGradient(-.25, -.3, .05, 0, 0, u.r); gr.addColorStop(0, '#a3acb6'); gr.addColorStop(.55, '#4b525b'); gr.addColorStop(1, '#1f2327');
    ctx.fillStyle = gr; circle(0, 0, u.r); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = .05; ctx.beginPath(); ctx.arc(0, 0, u.r * .7, -2.4, -1.2); ctx.stroke();
  });
  if (u.name === 'gem') return local(b, () => {
    ctx.fillStyle = P.gem; ctx.beginPath(); u.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.gemDk; ctx.beginPath(); ctx.moveTo(-.3, .32); ctx.lineTo(0, -.12); ctx.lineTo(.3, .32); ctx.closePath(); ctx.globalAlpha = .45; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = P.gemHi; ctx.lineWidth = .04; ctx.beginPath(); ctx.moveTo(-.5, -.12); ctx.lineTo(.5, -.12); ctx.moveTo(-.25, -.12); ctx.lineTo(0, -.48); ctx.lineTo(.25, -.12); ctx.stroke();
    if (!reduced) { const tw = (Math.sin(performance.now() / 380) + 1) / 2; ctx.fillStyle = 'rgba(255,255,255,' + (.35 + .5 * tw) + ')'; circle(-.18, -.22, .05 + .03 * tw); ctx.fill(); }
  });
  if (u.name === 'counterweight') return local(b, () => {
    ctx.fillStyle = P.iron; rr(-u.w / 2, -u.h / 2, u.w, u.h, .05); ctx.fill();
    ctx.fillStyle = P.ironHi; ctx.fillRect(-u.w / 2 + .04, -u.h / 2, u.w - .08, .05);
    ctx.fillStyle = P.ironDk; circle(-u.w / 2 + .12, 0, .04); ctx.fill(); circle(u.w / 2 - .12, 0, .04); ctx.fill();
  });
  if (u.kind === 'shelf') return local(b, () => {
    ctx.fillStyle = P.iron; rr(-u.w / 2, -u.h / 2, u.w, u.h, .05); ctx.fill();
    ctx.fillStyle = P.ironHi; ctx.fillRect(-u.w / 2, -u.h / 2, u.w, .06);
  });
  if (u.kind === 'pin') return local(b, () => { plank(u.w, u.h, '#e2b07a', '#f6d2a4', '#7a4f2b'); ctx.fillStyle = '#8a5a33'; ctx.fillRect(-u.w / 2 - .06, -u.h / 2, u.w + .12, .14); });
  if (u.kind === 'canopy') return local(b, () => { plank(u.w, u.h, P.woodMid, P.woodHi, P.woodDk); for (let x = -u.w / 2 + .5; x < u.w / 2; x += 1.2) nail(x, 0); });
  if (u.kind === 'plank') return local(b, () => { plank(u.w, u.h, P.wood, P.woodHi, P.woodDk, [0]); });
  if (u.kind === 'board') return local(b, () => { plank(u.w, u.h, P.wood, P.woodHi, P.woodDk); ctx.strokeStyle = 'rgba(90,50,20,.3)'; ctx.lineWidth = .025; for (const f of [-.18, .12]) { ctx.beginPath(); ctx.moveTo(f * u.w, -u.h / 2 + .1); ctx.lineTo(f * u.w + .04, u.h / 2 - .1); ctx.stroke(); } });
  if (u.kind === 'hook') return local(b, () => { plank(u.w, u.h, '#e2b07a', '#f6d2a4', '#7a4f2b'); ctx.fillStyle = '#7a4f2b'; circle(0, -u.h / 2 + .12, .07); ctx.fill(); });
  if (u.kind === 'wood') return local(b, () => { plank(u.w, u.h, u.name === 'sill' ? P.woodMid : '#8f5f35', P.woodMid, '#4a2f18'); });
  // fallback
  local(b, () => { ctx.fillStyle = '#888'; if (u.shape === 'box') ctx.fillRect(-u.w / 2, -u.h / 2, u.w, u.h); else if (u.shape === 'circle') { circle(0, 0, u.r); ctx.fill(); } });
}

function drawJoints() {
  // nails/brackets where pieces are fixed together; they vanish when the joint snaps
  for (const w of g.welds) {
    if (w.broken) continue;
    const a = w.j.getAnchorA(); w.at = { x: a.x, y: a.y };
    if (w.name === 'counterweight' || w.name === 'pin' || w.name === 'hook') continue;
    nail(a.x, a.y);
  }
  // ropes: the tie from the fence to its peg
  for (const r of g.ropes) {
    if (!r.isActive || !r.getBodyA().isActive()) continue;
    const a = r.getAnchorA(), b2 = r.getAnchorB();
    ctx.strokeStyle = '#d9c08f'; ctx.lineWidth = .09; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,60,30,.6)'; ctx.lineWidth = .03; ctx.setLineDash([.08, .1]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); ctx.setLineDash([]);
  }
  // hinges: brass bolts
  for (let j = g.world.getJointList(); j; j = j.getNext()) {
    if (j.getType() !== 'revolute-joint') continue;
    const a = j.getAnchorA(); ctx.fillStyle = P.brassDk; circle(a.x, a.y, .2); ctx.fill(); ctx.fillStyle = P.brass; circle(a.x, a.y, .13); ctx.fill(); ctx.fillStyle = P.brassHi; circle(a.x - .04, a.y - .04, .04); ctx.fill();
  }
}

function drawHangers() {   // static fittings are bolted to the pegboard wall with iron brackets (decor only)
  for (const n of ['canopy', 'shelf']) {
    const b = g.byName[n]; if (!b) continue;
    const u = b.getUserData(), c = Math.cos(b.getAngle()), s = Math.sin(b.getAngle());
    for (const f of [-.36, .36]) {
      const x = b.getPosition().x + c * f * u.w, y = b.getPosition().y + s * f * u.w - u.h / 2;
      ctx.fillStyle = '#1b1d20'; ctx.beginPath(); ctx.moveTo(x - .08, y); ctx.lineTo(x - .08, y - .55); ctx.lineTo(x + .08, y - .55); ctx.lineTo(x + .08, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5d646d'; circle(x, y - .45, .06); ctx.fill();
    }
  }
}
function drawCannon() {
  const c = H.CANNON, a = angle * Math.PI / 180;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(-a);
  const gr = ctx.createLinearGradient(0, -.32, 0, .32); gr.addColorStop(0, P.brassHi); gr.addColorStop(.5, P.brass); gr.addColorStop(1, P.brassDk);
  ctx.fillStyle = gr; rr(-.35, -.3, c.muzzle + .35, .6, .25); ctx.fill(); ctx.fillStyle = P.brassDk; ctx.fillRect(c.muzzle - .18, -.33, .18, .66);
  ctx.fillStyle = '#2a1d10'; circle(c.muzzle, 0, .17); ctx.fill();
  ctx.restore();
  ctx.fillStyle = P.woodDk; rr(c.x - .75, c.y + .1, 1.5, .42, .12); ctx.fill();
  for (const dx of [-.4, .45]) { ctx.fillStyle = '#4a3220'; circle(c.x + dx, c.y + .55, .3); ctx.fill(); ctx.fillStyle = P.brass; circle(c.x + dx, c.y + .55, .08); ctx.fill(); }
}

function aimPreview() {
  const key = angle.toFixed(2) + ':' + power.toFixed(2) + ':' + g.steps;
  if (key !== previewKey) { previewCache = g.preview(angle, power, 300); previewKey = key; }
  return previewCache;
}
function drawPreview() {
  const pv = aimPreview(); if (!pv) return;
  ctx.fillStyle = P.aim;
  let offTop = null;
  for (let i = 4; i < pv.pts.length; i += 4) {
    const q = pv.pts[i];
    if (q.y < VT) { if (!offTop) offTop = q; continue; }
    circle(q.x, q.y, .085); ctx.fill();
  }
  if (offTop) { ctx.fillStyle = 'rgba(255,232,170,.7)'; ctx.beginPath(); ctx.moveTo(offTop.x, VT + .15); ctx.lineTo(offTop.x - .22, VT + .5); ctx.lineTo(offTop.x + .22, VT + .5); ctx.closePath(); ctx.fill(); }
  if (pv.at) { ctx.strokeStyle = P.aim; ctx.lineWidth = .06; ctx.setLineDash([.12, .1]); circle(pv.at.x, pv.at.y, H.SHOT_R + .06); ctx.stroke(); ctx.setLineDash([]); }
}
function drawDrag() {   // while aiming: a faint guide from the barrel toward the finger, and the angle near the cannon
  const c = H.CANNON, r = angle * Math.PI / 180;
  if (drag && drag.cur) {
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .05; ctx.setLineDash([.2, .25]);
    ctx.beginPath(); ctx.moveTo(c.x + Math.cos(r) * c.muzzle, c.y - Math.sin(r) * c.muzzle); ctx.lineTo(drag.cur.x, drag.cur.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; circle(drag.cur.x, drag.cur.y, .45); ctx.fill();
  }
  if (!busy && !g.won) { ctx.fillStyle = 'rgba(255,232,170,.85)'; ctx.font = '600 0.62px system-ui, sans-serif'; ctx.fillText(Math.round(angle) + '°', c.x - .55, c.y - 1.35); }
}
function draw() {
  if (!g) return;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, -VT * dpr * k);
  ctx.save();
  if (shake) ctx.translate((Math.random() - .5) * shake * 2, (Math.random() - .5) * shake * 2);
  if (!bg) {   // the wall, tabletop and hanging chains never move: draw them once into an offscreen canvas
    bg = document.createElement('canvas'); bg.width = canvas.width; bg.height = canvas.height;
    const real = ctx; ctx = bg.getContext('2d'); ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, -VT * dpr * k);
    drawBackground(); drawHangers(); ctx = real;
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, shake ? (Math.random() - .5) * shake * 2 * k * dpr : 0, 0); ctx.restore();
  const order = b => { const n = b.getUserData().kind; return n === 'shot' ? 3 : n === 'gem' ? 2 : n === 'iron' ? 1 : 0; };
  const bodies = g.parts.slice().sort((a, b) => order(a) - order(b));
  for (const b of bodies) if (order(b) < 2) drawBody(b);
  drawJoints();
  for (const b of bodies) if (order(b) >= 2) drawBody(b);
  // trail of the shot in flight
  const live = g.parts.filter(b => b.getUserData().kind === 'shot' && b.isActive() && b.getLinearVelocity().length() > 4);
  for (const b of live) { const p = b.getPosition(), v = b.getLinearVelocity(); ctx.strokeStyle = 'rgba(255,240,200,.35)'; ctx.lineWidth = .14; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - v.x * .05, p.y - v.y * .05); ctx.stroke(); }
  drawCannon();
  if (!busy && !g.won) drawPreview();
  drawDrag();
  for (const f of flash) { ctx.fillStyle = 'rgba(255,245,210,' + (f.t / .12 * .6) + ')'; circle(f.x, f.y, f.r); ctx.fill(); }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); ctx.fillStyle = p.color; circle(p.x, p.y, p.r); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// test hooks (used by the automated browser tests; not part of play)
window.HybridPlay = { game: () => g, aim: setAim, fire, reset, state: () => ({ angle, power, busy, shots: g.shots, won: g.won, winShown, dragging: !!drag }), preview: () => aimPreview() };

window.addEventListener('resize', fit);
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
reset(); fit();
requestAnimationFrame(t => { last = t; requestAnimationFrame(tick); });
})();

/* Core Cracker, Milestone 25: shared player page for the difficulty-ladder levels (the M24 page, level chosen by the page).
   All physics lives in engine.js and levels.js (Planck.js / Box2D). This file only aims (the approved Milestone 18A
   point-to-aim controls, fixed power, separate FIRE button), steps the world at a fixed 60 Hz, draws every body
   where the engine says it is, adds cosmetic feedback (Milestone 18C), and keeps score. It knows no solutions. */
(function () {
'use strict';
const H = window.CC, pl = H.pl;
const $ = id => document.getElementById(id);
const canvas = $('board'); let ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const LEVEL_ID = document.body.dataset.level;
const LV = H.levels[LEVEL_ID];
const VT = H.VIEW_TOP, VB = H.FLOOR + 1.1, VW = H.W, VH = VB - VT;   // visible board in metres (landscape)
const KEY = 'm27b.best';

let g, angle = 30, k = 20, dpr = 1;
const power = H.FIXED_POWER;                                 // fixed launch speed; the player only chooses direction
let lastDragEnd = 0;
let evIdx = 0, acc = 0, last = 0, still = 0, sinceFire = 0, busy = false, winShown = false, wonT = 0, failShown = false;
let rings = [], chips = [], jolt = {}, hitFlash = {}, dents = {}, particles = [], shake = 0, flash = [], drag = null, prevTrail = [];
let previewCache = null, previewKey = '', bg = null, muted = false, lastCreak = 0, gemTrail = [];

const P = {
  wallTop: '#2f2724', wallBot: '#1e1a19', peg: 'rgba(255,255,255,0.035)',
  tableTop: '#9a6a3e', tableEdge: '#c98f55', tableDark: '#6e4a2a',
  wood: '#c98f55', woodHi: '#ebb880', woodDk: '#7a4f2b', woodMid: '#a8733f',
  iron: '#3d434b', ironHi: '#8a939e', ironDk: '#23272c',
  brass: '#d8a94a', brassHi: '#ffe2a0', brassDk: '#8a6522', gem: '#55f0cf', gemHi: '#dcfff6', gemDk: '#1e9e86',
  chain: '#a8a29a', aim: 'rgba(255,232,170,.9)'
};

document.title = LV.title + ' · Core Cracker';
$('title').textContent = LV.title;
$('goal').textContent = LV.goal;
$('helpGoal').textContent = LV.goal;
$('helpStars').textContent = 'You have ' + LV.maxShots + ' shots. Fewer shots earn more stars.';

/* ---------- sizing: the table fills the stage, keeping its shape ---------- */
function fit() {
  const st = $('stage'), r = st.getBoundingClientRect();
  const portrait = window.innerHeight > window.innerWidth;
  const w = Math.floor(Math.max(200, portrait ? r.width : Math.min(r.width, r.height * VW / VH)));
  canvas.style.width = w + 'px'; canvas.style.height = Math.round(w * VH / VW) + 'px';
  dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * VH / VW * dpr);
  k = w / VW;
  bg = null;   // rebuild the cached backdrop at the new size
  draw();
}

/* ---------- game state ---------- */
function reset() {
  g = new H.Game(LV); evIdx = 0; acc = 0; still = 0; sinceFire = 99; busy = false; winShown = false; wonT = 0; failShown = false; $('fail').hidden = true;
  particles = []; flash = []; prevTrail = []; previewKey = ''; rings = []; chips = []; jolt = {}; hitFlash = {}; dents = {};
  $('win').hidden = true;
  bg = null;
  refresh();
  status('Touch where you want to shoot, then press FIRE.');
  lastCreak = 0; gemTrail = [];
}
function refresh() {
  const left = LV.maxShots - g.shots; $('shots').textContent = 'Shots left: ' + left; $('shots').classList.toggle('low', left <= 2);
  $('aimInfo').textContent = 'Cannon aimed at ' + angle.toFixed(1) + ' degrees';
  const f = $('fire'); f.disabled = busy || g.won || g.shots >= LV.maxShots; f.classList.toggle('wait', busy && !g.won); f.textContent = g.won ? 'FIRE' : busy ? 'Wait…' : 'FIRE';
  showBest();
}
function status(t) { $('status').textContent = t; }
function setAim(a) {
  angle = Math.round(Math.max(H.CANNON.minAngle !== undefined ? H.CANNON.minAngle : 2, Math.min(88, a)) * 10) / 10;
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
  setAim(dx <= 0.05 ? (dy > 0 ? 88 : -35) : Math.atan2(dy, dx) * 180 / Math.PI);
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
$('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? '✕' : '♪'; $('mute').setAttribute('aria-pressed', String(muted)); $('mute').setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); });
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const m = { ArrowUp: .5, ArrowRight: .5, ArrowDown: -.5, ArrowLeft: -.5 }[e.key];
  if (m) { e.preventDefault(); setAim(angle + m); }
  if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === document.body) { e.preventDefault(); fire(); }
});

function fire() {
  if (busy || g.won || g.shots >= LV.maxShots) return;
  g.fire(angle, power); busy = true; still = 0; sinceFire = 0; prevTrail = [];
  shake = reduced ? 0 : 0.12; sound('boom');
  const a = angle * Math.PI / 180, m = { x: H.CANNON.x + Math.cos(a) * H.CANNON.muzzle, y: H.CANNON.y - Math.sin(a) * H.CANNON.muzzle };
  burst(m.x, m.y, '#fff1c8', 10, 3); burst(m.x, m.y, '#8a8580', 8, 2);
  status(''); refresh();
}

/* ---------- fixed-step loop ---------- */
// ready for the next shot when nothing that matters is moving (a spent cannonball rolling slowly on the table doesn't count)
function settled() {
  for (const b of g.parts) {
    if (!b.isActive() || b.isStatic() || !b.isAwake()) continue;
    const u = b.getUserData(), p = b.getPosition(), v = b.getLinearVelocity().length();
    if (u.kind === 'shot' && p.y > H.FLOOR - 0.6 && v < 3) continue;
    if (v > 0.05 || Math.abs(b.getAngularVelocity()) > 0.05) return false;
  }
  return true;
}
const CREAKY = { lever: 1 };
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  acc += dt; let n = 0;
  while (acc >= H.DT && n < 5) {
    g.step(); acc -= H.DT; n++; sinceFire += H.DT;
    if (busy) {
      if (g.steps % 3 === 0) { still = settled() ? still + 3 : 0; }
      if (still >= 24 || sinceFire > 15) { busy = false; refresh(); checkLost(); }
    }
  }
  if (n === 5) acc = 0;
  handleEvents();
  stepParticles(dt);
  if (now - lastCreak > 280) for (const b of g.parts) {   // timber groans while a big part swings
    if (!b.isActive() || b.isStatic() || !CREAKY[b.getUserData().kind]) continue;
    if (Math.abs(b.getAngularVelocity()) > .45) { sound('creak'); lastCreak = now; break; }
  }
  const gm = g.byName.gem, gv = gm.getLinearVelocity().length();
  if (gv > 1.5) { gemTrail.push({ x: gm.getPosition().x, y: gm.getPosition().y, t: .35 }); }
  for (const q of gemTrail) q.t -= dt; gemTrail = gemTrail.filter(q => q.t > 0);
  for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < 1.2);
  for (const k in jolt) { jolt[k].t -= dt; if (jolt[k].t <= 0) delete jolt[k]; }
  for (const k in hitFlash) { hitFlash[k] -= dt; if (hitFlash[k] <= 0) delete hitFlash[k]; }
  if (shake) shake = Math.max(0, shake - dt * 0.6);
  for (const f of flash) f.t -= dt; flash = flash.filter(f => f.t > 0);
  if (g.won && !winShown) { wonT += dt; if (wonT > 1.3) showWin(); }
  draw();
  requestAnimationFrame(tick);
}

function handleEvents() {
  for (; evIdx < g.events.length; evIdx++) {
    const e = g.events[evIdx];
    if (e.type === 'hit') { onHit(e); continue; }
    if (e.type === 'impact' && e.p) {
      // a structural piece lands or two pieces collide: dust off the stone, chips off the timber, a knock you can hear
      const names = e.a + ' ' + e.b, iron = /ballast|shot/.test(names) && !/boulder/.test(names), stone = /boulder|keep|balcony|wall|table|post/.test(names), m = Math.min(1, e.n / 60);
      if (e.n > 10) {
        burst(e.p.x, e.p.y, iron ? '#cfc6b8' : stone ? '#a39d93' : '#d9a066', Math.round(3 + 10 * m), 1.5 + 3 * m); flash.push({ x: e.p.x, y: e.p.y, t: .12, r: .3 + .6 * m });
        if (stone && e.n > 25) dust(e.p.x, e.p.y, m);
        if (!iron && !stone && e.n > 40) chipsAt(e.p.x, e.p.y, { x: 0, y: 1 }, Math.round(2 + 3 * m));
      }
      sound(iron ? 'clank' : stone ? 'tock' : 'thunk', m);
      if (e.n > 40 && !reduced) shake = Math.max(shake, .1 * m);
    } else if (e.type === 'snap') {   // a joint gives way
      if (e.p) { burst(e.p.x, e.p.y, '#e8b47c', 14, 3.5); chipsAt(e.p.x, e.p.y, { x: 0, y: 1 }, 5); flash.push({ x: e.p.x, y: e.p.y, t: .14, r: .6 }); }
      sound('crack', 1); if (!reduced) shake = Math.max(shake, .1);
    } else if (e.type === 'shatter') {   // a wooden part gives way
      for (let i = 0; i < 3; i++) burst(e.p.x, e.p.y - .5 + i * .5, '#d9a066', 12, 4);
      burst(e.p.x, e.p.y, '#7a4f2b', 10, 3); sound('crack', 1); if (!reduced) shake = Math.max(shake, .12);
      splinters(e.p.x, e.p.y);
      if (g.byName[e.name] && g.byName[e.name].isStatic()) bg = null;   // a fixed part is gone from the backdrop too
    } else if (e.type === 'win') {
      const p = g.byName.gem.getPosition(); burst(p.x, p.y, P.gem, 30, 5); burst(p.x, p.y, '#ffffff', 12, 4); if (!reduced) shake = Math.max(shake, .14);
      sound('thud'); setTimeout(() => sound('chime'), 120);
      rings.push({ x: p.x, y: p.y, t: 0 });
      status('The gem is free!'); refresh();
    }
  }
}

/* ---------- impact feedback (Milestone 18C) ----------
   Every cannonball contact the engine reports gets a response scaled to the real blow (mass × closing speed):
   material sound, chips/dust, a short knock-back of the part, a flash, and a lasting dent where it landed.
   Parts that can break also show cracks that grow with the damage they have actually taken. */
const WOODY = { lever: 1, chock: 1, cleat: 1, crate: 1 };
function onHit(e) {
  const b = g.byName[e.target]; if (!b) return;
  const u = b.getUserData(), strong = Math.min(1, e.blow / 25), p = e.p;
  const wood = WOODY[u.kind], iron = u.mat === 'iron', stone = !wood && !iron && (u.mat === 'stone' || u.mat === 'rock');
  if (e.repeat && e.blow < 3) { sound(wood ? 'tap' : iron ? 'tink' : 'tock', .3); return; }   // a rebound tap: quiet acknowledgement only
  sound(wood ? (e.glancing ? 'scrape' : 'thunk') : iron ? 'clank' : stone ? 'tock' : 'hit', .25 + .75 * strong);
  if (wood) { burst(p.x, p.y, '#d9a066', 3 + Math.round(9 * strong), 1.5 + 3 * strong); if (!e.glancing) chipsAt(p.x, p.y, e.dir, Math.round(1 + 4 * strong)); }
  else if (iron) burst(p.x, p.y, '#ffd27a', 4 + Math.round(8 * strong), 2 + 3 * strong);
  else burst(p.x, p.y, '#9a958e', 3 + Math.round(6 * strong), 1.2 + 2 * strong);
  flash.push({ x: p.x, y: p.y, t: .12, r: .25 + .55 * strong });
  if (!b.isStatic() || u.hp) {
    const kick = (e.glancing ? .05 : .12) * (.4 + strong);
    jolt[u.name] = { x: e.dir.x * kick, y: e.dir.y * kick, t: .18 };
    if (u.hp) hitFlash[u.name] = .14;
  }
  if (wood || u.hp) {
    const lp = b.getLocalPoint(pl.Vec2(p.x, p.y));
    (dents[u.name] = dents[u.name] || []).push({ x: lp.x, y: lp.y, r: .08 + .2 * strong, a: Math.random() * 6, glance: e.glancing });
  }
  if (e.damage && !e.breaks) {
    if (!reduced) shake = Math.max(shake, .03 + .05 * strong);
    sound('creak2', .6 + .4 * e.frac);   // the part groans: it's weakened
  }
  if (e.breaks && !reduced) shake = Math.max(shake, .14);
}
function chipsAt(x, y, dir, n) {
  for (let i = 0; i < n; i++) chips.push({ x, y, vx: -dir.x * (2 + Math.random() * 3) + (Math.random() - .5) * 2, vy: -Math.abs(dir.y) * 2 - 1 - Math.random() * 3, a: Math.random() * 6, va: (Math.random() - .5) * 14, w: .12 + Math.random() * .2, life: 2 });
}

/* ---------- stars ---------- */
function starsLegend() { const s = LV.stars; return '★★★ ' + s.three + ' shot' + (s.three === 1 ? '' : 's') + ' or fewer · ★★ ' + (s.two > s.three + 1 ? (s.three + 1) + '–' + s.two : s.two) + ' · ★ ' + (s.two + 1) + '–' + LV.maxShots; }
function starsFor(shots) { const s = LV.stars; return shots <= s.three ? 3 : shots <= s.two ? 2 : 1; }
function bestAll() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
function saveBest(stars, shots) {
  const all = bestAll(), b = all[LEVEL_ID];
  const better = !b || stars > b.stars || (stars === b.stars && shots < b.shots);
  if (better) { all[LEVEL_ID] = { stars, shots }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
  return { better, first: !b, prev: b };
}
function starHTML(n, cls = '') { let h = ''; for (let i = 0; i < 3; i++) h += '<span class="st ' + (i < n ? 'on' : '') + ' ' + cls + '" style="--i:' + i + '">★</span>'; return h; }
function showBest() { const b = bestAll()[LEVEL_ID]; $('best').innerHTML = b ? 'Best ' + starHTML(b.stars, 'sm') : ''; }
function checkLost() {   // a clear, unrecoverable state: say so and offer an immediate retry
  if (failShown || g.won || !LV.lost) return;
  let why = LV.lost(g), more = 'The gem can no longer reach the basin.';
  if (!why && g.shots >= LV.maxShots) { why = 'Out of shots.'; more = 'The gem is still not in the basin.'; }
  if (!why) return;
  failShown = true; $('failWhy').textContent = why; $('failMore').textContent = more; $('fail').hidden = false; sound('thud', .4); refresh();
}
$('failRetry').addEventListener('click', () => { $('fail').hidden = true; reset(); });
$('failClose').addEventListener('click', () => { $('fail').hidden = true; status('Tap ↺ to try again.'); });
function showWin() {
  winShown = true; busy = false;
  const stars = starsFor(g.shots), rec = saveBest(stars, g.shots);
  $('winStars').innerHTML = starHTML(stars, 'big');
  $('winShots').textContent = 'Freed in ' + g.shots + ' shot' + (g.shots === 1 ? '' : 's') + '.';
  const notes = [];
  if (rec.first) notes.push(stars === 3 ? 'A perfect first solve!' : 'Could it be done in fewer shots?');
  else if (rec.better) notes.push('New best!');
  else notes.push('Your best is ' + rec.prev.stars + '★ in ' + rec.prev.shots + '.');
  notes.push(starsLegend());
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
function splinters(x, y) {
  const n = reduced ? 4 : 10;
  for (let i = 0; i < n; i++) chips.push({ x, y: y + (Math.random() - .5) * 1.2, vx: -2 - Math.random() * 4, vy: -2 - Math.random() * 3, a: Math.random() * 6, va: (Math.random() - .5) * 14, w: .25 + Math.random() * .35, life: 2.5 });
}
function dust(x, y, m) {   // a slow grey puff where something heavy lands on stone (cosmetic)
  const n = reduced ? 3 : Math.round(6 + 10 * m);
  for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(); particles.push({ x: x + (Math.random() - .5) * .8, y, vx: Math.cos(a) * (1 + 2 * m), vy: Math.sin(a) * (1 + 1.5 * m), life: .7 + Math.random() * .6, color: 'rgba(170,162,150,.55)', r: .15 + Math.random() * .25, drag: true }); }
}
function stepParticles(dt) {
  for (const c of chips) { c.vy += 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.life -= dt; if (c.y > H.FLOOR - .06) { c.y = H.FLOOR - .06; c.vy *= -.25; c.vx *= .5; c.va *= .5; } }
  chips = chips.filter(c => c.life > 0);
  for (const p of particles) { p.vy += (p.drag ? 1 : 14) * dt; if (p.drag) { p.vx *= .97; p.r += dt * .3; } p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.y > H.FLOOR - .05 && p.vy > 0) { p.vy *= -.3; p.vx *= .6; p.y = H.FLOOR - .05; } }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
  particles = particles.filter(p => p.life > 0);
}

/* ---------- sound (synthesised) ---------- */
let ac = null;
function audio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } }
let lastSound = 0;
let noiseBuf = null;
function noise(dur, freq, q, vol) {   // a filtered noise burst: the body of a wooden or stone knock
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
  src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(.0001, t + dur);
  src.connect(f).connect(gn).connect(ac.destination); src.start(t); src.stop(t + dur + .02);
}
const lastBy = {}, soundLog = [];
function sound(kind, m = 1) {
  soundLog.push(kind); if (soundLog.length > 200) soundLog.shift();
  if (ac && !muted && ['thunk', 'scrape', 'tock', 'tap', 'tink', 'creak2'].includes(kind)) {
    const t = ac.currentTime; if (t - (lastBy[kind] || 0) < .04) return; lastBy[kind] = t;
    if (kind === 'thunk') { noise(.18, 380, 3, .25 * m); tone(150, 70, .16, 'sine', .22 * m); }
    else if (kind === 'scrape') { noise(.22, 1600, 1.5, .09 * m); }
    else if (kind === 'tock') { noise(.12, 700, 2, .18 * m); tone(220, 120, .08, 'sine', .08 * m); }
    else if (kind === 'tap') { noise(.06, 900, 3, .06); }
    else if (kind === 'tink') { tone(1500, 1200, .08, 'triangle', .04); }
    else if (kind === 'creak2') { tone(140, 95, .3, 'sawtooth', .035 * m); }
    return;
  }
  sound0(kind, m);
}
function tone(f0, f1, dur, type, vol) {
  const t = ac.currentTime, o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
}
function sound0(kind, m = 1) {
  if (!ac || muted) return;
  const t = ac.currentTime; if ((kind === 'hit' || kind === 'clank') && t - lastSound < .05) return; lastSound = t;
  const spec = { hit: [260, 90, .12, 'triangle', .05 + .1 * m], clank: [900, 500, .1, 'triangle', .04 + .08 * m], boom: [120, 40, .35, 'sawtooth', .16], crack: [700, 90, .35, 'sawtooth', .08], creak: [95, 70, .22, 'triangle', .05], thud: [90, 40, .3, 'sine', .2], click: [1400, 1000, .05, 'square', .03], chime: [880, 1760, .6, 'sine', .12] }[kind];
  if (!spec) return;
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = spec[3]; o.frequency.setValueAtTime(spec[0], t); o.frequency.exponentialRampToValueAtTime(Math.max(30, spec[1]), t + spec[2]);
  gn.gain.setValueAtTime(spec[4], t); gn.gain.exponentialRampToValueAtTime(.0001, t + spec[2]);
  o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + spec[2] + .02);
}

/* ---------- drawing (units: metres) ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function local(b, fn) {
  const p = b.getPosition(), u = b.getUserData(), j = jolt[u.name];
  ctx.save(); ctx.translate(p.x, p.y);
  if (j) { const f = j.t / .18; ctx.translate(j.x * f * Math.sin(f * Math.PI * 3), j.y * f * Math.sin(f * Math.PI * 3)); }
  ctx.rotate(b.getAngle()); fn(u);
  const d = dents[u.name];
  if (d) for (const q of d) {   // dents and splintered marks where cannonballs landed
    ctx.fillStyle = q.glance ? 'rgba(40,22,10,.45)' : 'rgba(30,15,5,.8)'; circle(q.x, q.y, q.r * (q.glance ? .6 : 1)); ctx.fill();
    if (!q.glance) { ctx.strokeStyle = 'rgba(30,15,5,.8)'; ctx.lineWidth = .035; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = q.a + i * 1.6; ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.cos(a) * q.r * 2.2, q.y + Math.sin(a) * q.r * 2.2); } ctx.stroke(); }
  }
  if (hitFlash[u.name] && u.w) { ctx.fillStyle = 'rgba(255,240,210,' + (hitFlash[u.name] / .14 * .55) + ')'; ctx.fillRect(-u.w / 2, -u.h / 2, u.w, u.h); }
  ctx.restore();
}
function plank(w, h, base, hi, dk, grain) {
  ctx.fillStyle = base; rr(-w / 2, -h / 2, w, h, Math.min(.08, Math.min(w, h) / 3)); ctx.fill();
  if (w >= h) ctx.fillStyle = hi, ctx.fillRect(-w / 2 + .04, -h / 2, w - .08, Math.min(.07, h / 4));
  else ctx.fillStyle = hi, ctx.fillRect(-w / 2, -h / 2 + .04, Math.min(.07, w / 4), h - .08);
  ctx.strokeStyle = dk; ctx.lineWidth = .035; rr(-w / 2, -h / 2, w, h, Math.min(.08, Math.min(w, h) / 3)); ctx.stroke();
  if (grain) { ctx.strokeStyle = 'rgba(90,50,20,.35)'; ctx.lineWidth = .025; for (const f of grain) { ctx.beginPath(); if (w >= h) { ctx.moveTo(-w / 2 + .1, f * h); ctx.bezierCurveTo(-w / 6, f * h + .04, w / 6, f * h - .04, w / 2 - .1, f * h); } else { ctx.moveTo(f * w, -h / 2 + .1); ctx.bezierCurveTo(f * w + .04, -h / 6, f * w - .04, h / 6, f * w, h / 2 - .1); } ctx.stroke(); } }
}
function nail(x, y) { ctx.fillStyle = '#4a4440'; circle(x, y, .055); ctx.fill(); ctx.fillStyle = '#b9b2a8'; circle(x - .015, y - .015, .022); ctx.fill(); }
function strap(x, y, w, h) { ctx.fillStyle = P.iron; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x, y, w, Math.min(h, .03)); }
function cracks(u, w, h) {   // splits that grow with the damage a breakable part has actually taken
  const dmg = Math.min(1, (u.damage || 0) / (u.hp || 1)); if (dmg <= 0) return;
  ctx.strokeStyle = 'rgba(30,15,5,.9)'; ctx.lineWidth = .045; ctx.beginPath();
  const n = Math.ceil(dmg * 5), tall = h >= w;
  for (let i = 0; i < n; i++) {
    if (tall) { const y0 = -h / 2 + (i + .5) * h / 5; ctx.moveTo(-w / 2, y0); ctx.lineTo(-w / 2 + w * .45, y0 + .12); ctx.lineTo(-w / 2 + w * .25, y0 + .3); }
    else { const x0 = -w / 2 + (i + .5) * w / 5; ctx.moveTo(x0, -h / 2); ctx.lineTo(x0 + .12, -h / 2 + h * .45); ctx.lineTo(x0 + .3, -h / 2 + h * .25); }
  }
  ctx.stroke();
  if (dmg > .6) { ctx.fillStyle = 'rgba(20,10,5,.35)'; ctx.fillRect(-w / 2, -h / 2, w, h); }
}

function stoneFill(x, y, w, h, base) {   // dressed stone blocks with mortar lines
  ctx.fillStyle = base || '#7d7a76'; ctx.fillRect(x, y, w, h);
  const g2 = ctx.createLinearGradient(0, y, 0, y + h); g2.addColorStop(0, 'rgba(255,255,255,.08)'); g2.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = g2; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(40,36,34,.55)'; ctx.lineWidth = .05;
  const bh = 0.9, bw = 1.8;
  for (let r = 0, yy = y; yy < y + h; r++, yy += bh) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    for (let xx = x + (r % 2 ? bw / 2 : 0); xx < x + w; xx += bw) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, Math.min(y + h, yy + bh)); ctx.stroke(); }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,18,16,.7)'; ctx.lineWidth = .06; ctx.strokeRect(x, y, w, h);
}
function drawDecor() {   // a far-off ridge behind the cliff, so the stonework reads as a cliff and not a box
  ctx.fillStyle = 'rgba(255,255,255,.025)'; ctx.beginPath(); ctx.moveTo(-1, 13);
  for (let x = -1; x <= VW + 1; x += 2) ctx.lineTo(x, 11.5 + Math.sin(x * .37) * 1.1 + Math.sin(x * .13 + 1) * 1.6);
  ctx.lineTo(VW + 1, H.FLOOR); ctx.lineTo(-1, H.FLOOR); ctx.closePath(); ctx.fill();
}
function drawBackground() {
  const gr = ctx.createLinearGradient(0, VT, 0, VB);
  gr.addColorStop(0, P.wallTop); gr.addColorStop(1, P.wallBot);
  ctx.fillStyle = gr; ctx.fillRect(-1, VT - 1, VW + 2, VH + 2);
  ctx.fillStyle = P.peg;
  for (let x = .75; x < VW; x += 1.5) for (let y = VT + .75; y < H.FLOOR; y += 1.5) { circle(x, y, .07); ctx.fill(); }
  drawDecor();
  if (LV.drawBack) LV.drawBack(ctx, g, H);   // M26: pipes and gauges behind the stonework
  for (const b of g.parts) { if (b.isStatic() && !b.getUserData().hp) drawStatic(b); }
  // tabletop
  ctx.fillStyle = P.tableTop; ctx.fillRect(-1, H.FLOOR, VW + 2, VB - H.FLOOR + 1);
  ctx.fillStyle = P.tableEdge; ctx.fillRect(-1, H.FLOOR, VW + 2, .12);
  ctx.fillStyle = P.tableDark; for (let x = .8; x < VW; x += 3.1) ctx.fillRect(x, H.FLOOR + .45, 1.8, .05);
  drawRecess();
}
function recess(x, y, w, h) {   // the dark inside of a vault, so the gem reads as locked in
  ctx.fillStyle = '#120d0b'; ctx.fillRect(x, y, w, h);
  const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(60,40,30,.25)');
  ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
}
function drawRecess() {   // the collection basin sunk into the table: a stone-lined, brass-rimmed bowl with a gem mark
  const B = LV.P.basin, F = H.FLOOR, x = B.x0, w = B.x1 - B.x0, h = B.pit - F, cx = x + w / 2;
  recess(x, F, w, h);
  const glow = ctx.createLinearGradient(0, B.pit, 0, F); glow.addColorStop(0, 'rgba(85,240,207,.38)'); glow.addColorStop(1, 'rgba(85,240,207,.05)');
  ctx.fillStyle = glow; ctx.fillRect(x, F, w, h);
  ctx.fillStyle = '#827e78'; ctx.fillRect(x, F, .22, h); ctx.fillRect(x + w - .22, F, .22, h); ctx.fillRect(x, B.pit - .18, w, .18);   // stone lining
  ctx.strokeStyle = 'rgba(85,240,207,.75)'; ctx.lineWidth = .07; const gy = F + h * .5, gs = .32;   // the gem mark on the back wall
  ctx.beginPath(); ctx.moveTo(cx, gy - gs); ctx.lineTo(cx + gs, gy); ctx.lineTo(cx, gy + gs); ctx.lineTo(cx - gs, gy); ctx.closePath(); ctx.stroke();
  const rim = ctx.createLinearGradient(0, F - .2, 0, F + .12); rim.addColorStop(0, P.brassHi); rim.addColorStop(1, P.brassDk);   // brass rim at both lips
  ctx.fillStyle = rim; ctx.fillRect(x - .55, F - .14, .7, .26); ctx.fillRect(x + w - .15, F - .14, .7, .26);
}
function drawStatic(b) {
  const u = b.getUserData(), p = b.getPosition();
  if (u.kind === 'hidden' || u.kind === 'table') return;
  if (u.shape === 'box') { stoneFill(p.x - u.w / 2, p.y - u.h / 2, u.w, u.h, u.kind === 'post' ? '#6c6863' : '#827e78'); return; }
  if (u.shape === 'poly') {
    const xs = u.pts.map(q => q[0] + p.x), ys = u.pts.map(q => q[1] + p.y);
    ctx.save(); ctx.beginPath(); u.pts.forEach((q, i) => i ? ctx.lineTo(p.x + q[0], p.y + q[1]) : ctx.moveTo(p.x + q[0], p.y + q[1])); ctx.closePath(); ctx.clip();
    stoneFill(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), '#77736e'); ctx.restore();
    ctx.strokeStyle = 'rgba(20,18,16,.7)'; ctx.lineWidth = .06; ctx.beginPath(); u.pts.forEach((q, i) => i ? ctx.lineTo(p.x + q[0], p.y + q[1]) : ctx.moveTo(p.x + q[0], p.y + q[1])); ctx.closePath(); ctx.stroke();
  }
}
function planks(parts) { for (const q of parts) { ctx.save(); ctx.translate(q[2], q[3]); ctx.rotate(q[4] || 0); plank(q[0], q[1], P.wood, P.woodHi, P.woodDk, q[0] > 2 || q[1] > 2 ? [0] : null); ctx.restore(); } }
function door(u, w, h) {   // vertical oak boards held by iron straps
  const n = Math.max(1, Math.round(w / .35)), bw = w / n;
  for (let i = 0; i < n; i++) { ctx.save(); ctx.translate(-w / 2 + bw * (i + .5), 0); plank(bw, h, i % 2 ? P.woodMid : P.wood, P.woodHi, P.woodDk, [0]); ctx.restore(); }
  for (const y of [-h / 2 + h * .15, 0, h / 2 - h * .15]) { strap(-w / 2 - .03, y - .07, w + .06, .14); nail(-w / 2 + .12, y); nail(w / 2 - .12, y); }
  cracks(u, w, h);
}

function drawBody(b) {
  const u = b.getUserData();
  if (!b.isActive()) return;
  if (b.isStatic() && !u.hp) return;
  if (u.kind === 'shot') return local(b, () => { const gr = ctx.createRadialGradient(-.1, -.1, .02, 0, 0, u.r); gr.addColorStop(0, '#9aa3ad'); gr.addColorStop(.6, '#4a5058'); gr.addColorStop(1, '#22262b'); ctx.fillStyle = gr; circle(0, 0, u.r); ctx.fill(); });
  if (u.kind === 'gem') return local(b, () => {
    const r = u.r, gr = ctx.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r);
    if (!reduced) { const gl = ctx.createRadialGradient(0, 0, r * .6, 0, 0, r * 2.4); gl.addColorStop(0, 'rgba(85,240,207,.28)'); gl.addColorStop(1, 'rgba(85,240,207,0)'); ctx.fillStyle = gl; circle(0, 0, r * 2.4); ctx.fill(); }
    gr.addColorStop(0, '#e6fffa'); gr.addColorStop(.45, P.gem); gr.addColorStop(1, '#138f78');
    ctx.fillStyle = gr; circle(0, 0, r); ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,250,.75)'; ctx.lineWidth = .045;
    const n = 8; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const x = Math.cos(a) * r * .55, y = Math.sin(a) * r * .55; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .55, Math.sin(a) * r * .55); ctx.lineTo(Math.cos(a + .39) * r * .98, Math.sin(a + .39) * r * .98); ctx.stroke(); }
    ctx.strokeStyle = '#0d6b5a'; ctx.lineWidth = .05; circle(0, 0, r); ctx.stroke();
    if (!reduced) { const tw = (Math.sin(performance.now() / 380) + 1) / 2; ctx.fillStyle = 'rgba(255,255,255,' + (.4 + .5 * tw) + ')'; circle(-r * .35, -r * .38, .06 + .04 * tw); ctx.fill(); }
  });
  if (u.kind === 'boulder') return local(b, () => {   // a rough grey boulder
    const r = u.r, gr = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
    gr.addColorStop(0, '#c4beb4'); gr.addColorStop(.6, '#857f76'); gr.addColorStop(1, '#4d4943');
    ctx.fillStyle = gr; ctx.beginPath();
    for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, rr2 = r * (.94 + .06 * Math.sin(i * 2.7)); i ? ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    ctx.fill(); ctx.strokeStyle = 'rgba(30,28,25,.6)'; ctx.lineWidth = .05; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,36,32,.45)'; ctx.lineWidth = .04; ctx.beginPath(); ctx.moveTo(-r * .4, -r * .1); ctx.lineTo(0, r * .2); ctx.lineTo(r * .35, r * .1); ctx.moveTo(-r * .1, -r * .55); ctx.lineTo(r * .2, -r * .3); ctx.stroke();
  });
  if (u.kind === 'door') return local(b, () => door(u, u.w, u.h));
  if (u.kind === 'palisade') return local(b, () => {   // pointed timber stakes bound with iron
    plank(u.w, u.h, P.wood, P.woodHi, P.woodDk, [0]);
    ctx.fillStyle = P.woodDk; ctx.beginPath(); ctx.moveTo(-u.w / 2, -u.h / 2 + .02); ctx.lineTo(0, -u.h / 2 - .32); ctx.lineTo(u.w / 2, -u.h / 2 + .02); ctx.closePath(); ctx.fill();
    for (let y = -u.h / 2 + .6; y < u.h / 2 - .3; y += 1.6) strap(-u.w / 2 - .03, y - .07, u.w + .06, .14);
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'drawbridge') return local(b, () => {   // planked bridge with its timber basket
    planks(u.parts.slice(1)); ctx.save(); const q = u.parts[0]; plank(q[0], q[1], P.wood, P.woodHi, P.woodDk, [0]);
    for (const y of [-q[1] / 2 + .5, 0, q[1] / 2 - .5]) strap(-q[0] / 2 - .03, y - .07, q[0] + .06, .14);
    cracks(u, q[0], q[1]); ctx.restore();
  });
  if (u.kind === 'lever') return local(b, () => {
    const beam = u.parts[0], t = beam[1];
    for (const [cc, cw, wall] of u.scoops) { ctx.fillStyle = '#2a1d12'; ctx.fillRect(cc - cw / 2, -t / 2 - wall * .55, cw, wall * .55); }
    planks(u.parts);
    for (const [cc, cw] of u.scoops) strap(cc - cw / 2 - .05, -t / 2 - .03, cw + .1, .12);
    strap(-.25, -t / 2 - .02, .5, t + .04);
  });
  if (u.kind === 'raft') return local(b, () => {   // M26: a floating timber raft (a sealed box), deck on top
    const [w, h] = u.parts[0];
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#8a6038'; for (let y = -h / 2; y < h / 2 - .05; y += .36) ctx.fillRect(-w / 2 + .05, y + .03, w - .1, .3);
    ctx.fillStyle = '#b07d4a'; ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2 - LV.P.raft.tilt); ctx.lineTo(w / 2, -h / 2 + .14); ctx.lineTo(-w / 2, -h / 2 + .14); ctx.closePath(); ctx.fill();
    for (const x of [-w / 2 + .3, w / 2 - .45]) strap(x, -h / 2, .15, h);
  });
  if (u.kind === 'pail') return local(b, () => {   // the mill bucket: timber staves bound with iron
    const [floor, wl, wr] = u.parts, top = wl[3] - wl[1] / 2;
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(wl[2], top, wr[2] - wl[2], floor[3] - top);
    planks(u.parts);
    for (const y of [top + .12, floor[3] - .2]) strap(wl[2] - wl[0] / 2 - .03, y, wr[2] - wl[2] + wl[0] + .06, .1);
  });
  if (u.kind === 'crate') return local(b, () => {   // a timber crate packed with stone
    plank(u.w, u.h, '#a8733f', P.woodHi, P.woodDk);
    ctx.fillStyle = 'rgba(70,64,58,.9)'; ctx.fillRect(-u.w / 2 + .12, -u.h / 2 + .12, u.w - .24, u.h - .24);
    ctx.fillStyle = 'rgba(150,144,136,.9)'; for (const [x, y, r] of [[-.15, -.12, .12], [.14, -.05, .1], [-.05, .15, .11], [.18, .18, .08]]) { circle(x * u.w / .9, y * u.h / .9, r); ctx.fill(); }
    ctx.strokeStyle = P.woodDk; ctx.lineWidth = .06; ctx.beginPath(); ctx.moveTo(-u.w / 2 + .08, -u.h / 2 + .08); ctx.lineTo(u.w / 2 - .08, u.h / 2 - .08); ctx.stroke();
    strap(-u.w / 2 - .02, -u.h / 2 + .06, u.w + .04, .1); strap(-u.w / 2 - .02, u.h / 2 - .16, u.w + .04, .1);
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'ballast') return local(b, () => {   // a cast-iron ballast block
    const gr = ctx.createLinearGradient(0, -u.h / 2, 0, u.h / 2); gr.addColorStop(0, '#6b737c'); gr.addColorStop(1, '#2b3035');
    ctx.fillStyle = gr; rr(-u.w / 2, -u.h / 2, u.w, u.h, .08); ctx.fill();
    for (const x of [-u.w / 2 + .15, u.w / 2 - .15]) { ctx.fillStyle = '#1b1e21'; circle(x, -u.h / 2 + .15, .06); ctx.fill(); }
  });
  if (u.kind === 'stake' || u.kind === 'chock' || u.kind === 'cleat' || u.kind === 'gate') return local(b, () => {
    plank(u.w, u.h, u.kind === 'cleat' ? '#b07a45' : P.wood, P.woodHi, P.woodDk, [0]);
    if (u.kind === 'stake') { ctx.fillStyle = P.woodDk; ctx.beginPath(); ctx.moveTo(-u.w / 2, -u.h / 2 + .02); ctx.lineTo(0, -u.h / 2 - .25); ctx.lineTo(u.w / 2, -u.h / 2 + .02); ctx.closePath(); ctx.fill(); }
    strap(-u.w / 2 - .03, -u.h / 2 + .12, u.w + .06, .12); strap(-u.w / 2 - .03, u.h / 2 - .24, u.w + .06, .12);
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'bridge' || u.kind === 'hatch') return local(b, () => {   // planked timber, fixed in place until broken
    const along = u.w >= u.h, n = Math.max(2, Math.round((along ? u.w : u.h) / .5)), seg = (along ? u.w : u.h) / n;
    for (let i = 0; i < n; i++) { ctx.save(); along ? ctx.translate(-u.w / 2 + seg * (i + .5), 0) : ctx.translate(0, -u.h / 2 + seg * (i + .5)); plank(along ? seg : u.w, along ? u.h : seg, i % 2 ? P.woodMid : P.wood, P.woodHi, P.woodDk); ctx.restore(); }
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'weight') return local(b, () => {   // a cast-iron ball with a lifting ring
    const r = u.r, gr = ctx.createRadialGradient(-r * .3, -r * .35, r * .08, 0, 0, r);
    gr.addColorStop(0, '#a3acb6'); gr.addColorStop(.55, '#4b525b'); gr.addColorStop(1, '#1f2327');
    ctx.fillStyle = gr; circle(0, 0, r); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = .05; ctx.beginPath(); ctx.arc(0, 0, r * .72, -2.4, -1.1); ctx.stroke();
    ctx.strokeStyle = '#1b1e21'; ctx.lineWidth = .08; ctx.beginPath(); ctx.arc(0, -r - .05, .16, 0, Math.PI * 2); ctx.stroke();
  });
  if (u.kind === 'rock') return local(b, () => {   // a dressed stone counter-block bolted under the deck
    stoneFill(-u.w / 2, -u.h / 2, u.w, u.h, '#8a857e');
    strap(-u.w / 2 - .04, -u.h / 2 + .08, u.w + .08, .14); nail(-u.w / 2 + .12, -u.h / 2 + .15); nail(u.w / 2 - .12, -u.h / 2 + .15);
  });
  if (u.kind === 'deck') return local(b, () => {
    const [beam, wl, wr] = u.parts, [cx, cw, wall] = u.cradle, t = beam[1];
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(cx - cw / 2, -t / 2 - wall, cw, wall);   // inside the cradle
    planks([beam]);
    for (const q of [wl, wr]) { ctx.save(); ctx.translate(q[2], q[3]); plank(q[0], q[1], P.woodMid, P.woodHi, P.woodDk); ctx.restore(); }
    strap(cx - cw / 2 - .1, -t / 2 - .03, cw + .2, .12);
    for (let x = beam[2] - beam[0] / 2 + .6; x < beam[2] + beam[0] / 2 - .3; x += 1.6) nail(x, 0);
  });
  if (u.kind === 'seesaw') return local(b, () => {
    const beam = u.parts[0], t = beam[1], [cc, cw] = u.cup;
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(cc - cw / 2, -t / 2 - .8, cw, .8);   // inside the cup
    planks(u.parts);
    strap(-.25, -t / 2 - .02, .5, t + .04);
  });
  if (u.kind === 'shoe') return local(b, () => {   // an iron-banded timber shoe holding the front leg's foot
    plank(u.w, u.h, '#a86f3a', P.woodHi, P.woodDk);
    strap(-u.w / 2 - .03, -u.h / 2 + .05, u.w + .06, .11); strap(-u.w / 2 - .03, u.h / 2 - .16, u.w + .06, .11);
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'leg' || u.kind === 'brace' || u.kind === 'rail' || u.kind === 'post' || u.kind === 'arm') return local(b, () => {
    plank(u.w, u.h, u.kind === 'brace' ? '#b8803f' : u.kind === 'post' || u.kind === 'arm' ? '#b07a45' : P.wood, P.woodHi, P.woodDk, [0]);
    if (u.kind === 'leg') for (const y of [-u.h / 2 + .5, u.h / 2 - .5]) strap(-u.w / 2 - .03, y - .07, u.w + .06, .14);
    cracks(u, u.w, u.h);
  });
  if (u.kind === 'stone') return local(b, () => {   // M27: dressed stone blocks and spans (compound bodies: draw every part)
    const parts = u.shape === 'compound' ? u.parts : [[u.w, u.h, 0, 0]];
    for (const q of parts) { stoneFill(q[2] - q[0] / 2, q[3] - q[1] / 2, q[0], q[1], '#8f8a82');
      ctx.strokeStyle = 'rgba(20,18,16,.75)'; ctx.lineWidth = .05; ctx.strokeRect(q[2] - q[0] / 2, q[3] - q[1] / 2, q[0], q[1]); }
  });
  local(b, () => { ctx.fillStyle = '#888'; if (u.shape === 'box') ctx.fillRect(-u.w / 2, -u.h / 2, u.w, u.h); else if (u.shape === 'circle') { circle(0, 0, u.r); ctx.fill(); } });
}

function chain(a, b) {
  const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.floor(L / .24));
  ctx.strokeStyle = P.chain; ctx.lineWidth = .06;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; ctx.beginPath(); ctx.ellipse(x, y, i % 2 ? .07 : .035, .13, Math.atan2(b.x - a.x, b.y - a.y) * -1, 0, Math.PI * 2); ctx.stroke(); }
}
function drawJoints() {
  for (const r of g.ropes) { if (!r.getBodyA().isActive() || !r.getBodyB().isActive()) continue; chain(r.getAnchorA(), r.getAnchorB()); }
  for (const r of g.rods || []) {   // iron rods
    if (!r.a.isActive() || !r.b.isActive()) continue;
    const a = r.a.getWorldPoint(r.la), c = r.b.getWorldPoint(r.lb);
    ctx.strokeStyle = P.ironDk; ctx.lineWidth = .2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    ctx.strokeStyle = P.ironHi; ctx.lineWidth = .06; ctx.stroke(); ctx.lineCap = 'butt';
    for (const q of [a, c]) { ctx.fillStyle = P.iron; circle(q.x, q.y, .16); ctx.fill(); ctx.fillStyle = P.ironHi; circle(q.x, q.y, .06); ctx.fill(); }
  }
  for (const p of g.pulleys || []) {   // a chain over two iron wheels (Milestone 25 Mill Gate)
    if (!p.getBodyA().isActive() || !p.getBodyB().isActive()) continue;
    const ga = p.getGroundAnchorA(), gb = p.getGroundAnchorB(), wr = .32;
    chain({ x: ga.x, y: ga.y - wr }, { x: gb.x, y: gb.y - wr }); chain(ga, p.getAnchorA()); chain(gb, p.getAnchorB());
    for (const w of [ga, gb]) {
      ctx.fillStyle = P.ironDk; circle(w.x, w.y, wr + .06); ctx.fill(); ctx.strokeStyle = P.ironHi; ctx.lineWidth = .05; circle(w.x, w.y, wr - .08); ctx.stroke();
      ctx.fillStyle = P.iron; circle(w.x, w.y, .1); ctx.fill();
    }
  }
}
function drawHinges() {   // hinge pins: brass bolts, drawn over the timber
  for (let j = g.world.getJointList(); j; j = j.getNext()) {
    if (j.getType() !== 'revolute-joint') continue;
    if (!j.getBodyB().isActive()) continue;
    const a = j.getAnchorA(); ctx.fillStyle = P.brassDk; circle(a.x, a.y, .22); ctx.fill(); ctx.fillStyle = P.brass; circle(a.x, a.y, .14); ctx.fill(); ctx.fillStyle = P.brassHi; circle(a.x - .04, a.y - .04, .045); ctx.fill();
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
  if (key !== previewKey) { previewCache = g.preview(angle, power, 420); previewKey = key; }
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
  if (!bg) {   // wall, stonework and tabletop never move: draw them once into an offscreen canvas
    bg = document.createElement('canvas'); bg.width = canvas.width; bg.height = canvas.height;
    const real = ctx; ctx = bg.getContext('2d'); ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, -VT * dpr * k);
    drawBackground(); ctx = real;
  }
  ctx.save();
  const sx = shake ? (Math.random() - .5) * shake * 2 : 0, sy = shake ? (Math.random() - .5) * shake * 2 : 0;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, sx * k * dpr, sy * k * dpr); ctx.restore();
  ctx.translate(sx, sy);
  const order = b => { const n = b.getUserData().kind; return n === 'shot' ? 4 : n === 'gem' ? 3 : n === 'boulder' ? 2 : n === 'lever' ? -2 : n === 'ballast' ? -3 : 0; };
  const bodies = g.parts.slice().sort((a, b) => order(a) - order(b));
  for (const b of bodies) drawBody(b);
  if (LV.drawWater) LV.drawWater(ctx, g, H, performance.now() / 1000);   // M26: the simulated water, over what it covers
  drawJoints(); drawHinges();
  for (const q of gemTrail) { ctx.fillStyle = 'rgba(85,240,207,' + (q.t / .35 * .35) + ')'; circle(q.x, q.y, .5 * q.t / .35 + .1); ctx.fill(); }
  const live = g.parts.filter(b => b.getUserData().kind === 'shot' && b.isActive() && b.getLinearVelocity().length() > 4);
  for (const b of live) { const p = b.getPosition(), v = b.getLinearVelocity(); ctx.strokeStyle = 'rgba(255,240,200,.35)'; ctx.lineWidth = .14; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - v.x * .05, p.y - v.y * .05); ctx.stroke(); }
  drawCannon();
  if (!busy && !g.won) drawPreview();
  drawDrag();
  for (const f of flash) { ctx.fillStyle = 'rgba(255,245,210,' + (f.t / .12 * .6) + ')'; circle(f.x, f.y, f.r); ctx.fill(); }
  for (const c of chips) { ctx.save(); ctx.globalAlpha = Math.min(1, c.life); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = '#c98f55'; ctx.fillRect(-c.w / 2, -.06, c.w, .12); ctx.restore(); }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); ctx.fillStyle = p.color; circle(p.x, p.y, p.r); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (const r of rings) { ctx.strokeStyle = 'rgba(85,240,207,' + (1 - r.t / 1.2) + ')'; ctx.lineWidth = .12; circle(r.x, r.y, .6 + r.t * 4); ctx.stroke(); }
  ctx.restore();
}

// test hooks (used by the automated browser tests; not part of play)
window.HybridPlay = { game: () => g, level: LEVEL_ID, aim: setAim, fire, reset, state: () => ({ angle, power, busy, shots: g.shots, won: g.won, winShown, failShown, dragging: !!drag }), preview: () => aimPreview(),
  fx: () => ({ particles: particles.length, chips: chips.length, flashes: flash.length, jolts: Object.keys(jolt).length, dents: Object.fromEntries(Object.entries(dents).map(([k, v]) => [k, v.length])), sounds: soundLog.slice(), audio: ac ? ac.state : 'none' }) };

window.addEventListener('resize', fit); window.addEventListener('orientationchange', () => setTimeout(fit, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
reset(); fit();
requestAnimationFrame(t => { last = t; requestAnimationFrame(tick); });
})();

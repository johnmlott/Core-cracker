/* Rig Lab player: renders and animates the deterministic engine. Never decides an outcome itself. */
(function () {
'use strict';
const R = window.Rig;
const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const LEVELS = ['t1', 't3']; // the puzzle list; t2 is the original Trapdoor, kept for comparison
const levelId = [...LEVELS, 't2'].includes(params.get('level')) ? params.get('level') : 't1';
let lv, state, angle = 30, preview = null, playing = null, particles = [], shake = 0, lastT = 0, gemLift = 0;
let history = [];
let VT = 0; // top of the visible part of the board (levels may crop empty sky)
const VH = () => R.H - VT;
window.RigView = { top: () => VT };

/* ---------- colours ---------- */
const C = {
  bg: '#17202c', grid: '#1f2a38', steel: '#5b6b7c', steelHi: '#8798aa', wood: '#a8733f', woodHi: '#e0a866', woodDk: '#6d4627',
  iron: '#3a4350', ironHi: '#7d8896', brass: '#d6a548', brassHi: '#ffe1a0', rope: '#cdb88f', red: '#e0574a', teal: '#58b9c9',
  tealHi: '#bdf1f8', rail: '#9aa7b5', gem: '#55f0cf', text: '#eef3f8', dim: '#93a3b5', aim: '#ffe6a6', hit: '#ffd35c'
};

/* ---------- sizing ---------- */
function fit() {
  const avail = Math.max(260, window.innerHeight - $('top').offsetHeight - $('fireRow').offsetHeight - 58);
  const w = Math.min(document.documentElement.clientWidth - 16, 520, avail * R.W / VH());
  canvas.style.width = w + 'px'; canvas.style.height = (w * VH() / R.W) + 'px';
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(R.W * dpr); canvas.height = Math.round(VH() * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, -VT * dpr);
  draw();
}

/* ---------- loading ---------- */
async function load() {
  const res = await fetch('levels/' + levelId + '.json', { cache: 'no-cache' });
  lv = await res.json();
  VT = lv.viewTop || 0;
  const n = LEVELS.indexOf(levelId) + 1;
  $('eyebrow').textContent = 'THREE-STAR CHALLENGE · PUZZLE ' + n + ' OF ' + LEVELS.length;
  $('title').textContent = lv.title;
  document.title = lv.title + ' · Three-Star Challenge';
  showBest();
  $('goal').textContent = lv.goal;
  $('rules').innerHTML = lv.rules.map(r => '<li>' + r + '</li>').join('');
  $('next').href = n < LEVELS.length ? 'play.html?level=' + LEVELS[n] : 'index.html';
  $('next').textContent = n < LEVELS.length ? 'Next puzzle ›' : 'Puzzle list';
  reset();
  fit();
  let seen = {}; try { seen = JSON.parse(localStorage.getItem('threestar.rules') || '{}'); } catch (e) {}
  if (lv.introRules && !seen[levelId] && !params.has('norules')) {
    $('introTitle').textContent = lv.introTitle || 'How this rig works';
    $('introRules').innerHTML = lv.rules.map(r => '<li>' + r + '</li>').join('');
    $('intro').hidden = false;
  }
}
$('introOk').addEventListener('click', () => { $('intro').hidden = true; try { const seen = JSON.parse(localStorage.getItem('threestar.rules') || '{}'); seen[levelId] = 1; localStorage.setItem('threestar.rules', JSON.stringify(seen)); } catch (e) {} });
function reset() {
  if (jamCheck) { jamCheck(); jamCheck = null; }
  $('reset').classList.remove('pulse');
  state = R.init(lv); history = []; playing = null; particles = []; gemLift = 0;
  angle = lv.startAim || 30; $('win').hidden = true; winsKey = '';
  // start aimed at something inert (steel, armour) so the default aim never suggests a move
  const ws0 = aimWindows().filter(w => w.hit !== 'miss'); const inert = ws0.filter(w => w.role === 'stop' || w.role === 'armour');
  const pool = inert.length ? inert : ws0; const w0 = pool.slice().sort((a, b) => Math.abs(a.mid - angle) - Math.abs(b.mid - angle))[0]; if (w0) angle = w0.mid;
  status('Tap what you want to hit, then Fire. Use as few shots as you can.');
  refresh();
}
function status(t) { $('status').textContent = t; }
function refresh() {
  $('shots').textContent = 'Shots: ' + state.shots;
  const left = Infinity;
  const busy = !!playing, done = state.won || left === 0;
  $('fire').disabled = busy || done;
  $('left').disabled = $('right').disabled = busy || done;
  preview = busy || done ? null : R.trace(state, lv, angle);
  const tgt = preview && preview.hit ? describe(preview.hit) : preview ? 'nothing' : '';
  $('aimInfo').textContent = preview ? 'Aiming at: ' + tgt : (state.won ? 'Vault cracked' : '…');
  draw();
}
function describe(hit) {
  if (hit.endsWith(':glass')) return 'the vault glass';
  const p = state.parts[hit];
  if (p && p.name) return p.name;
  if (p && p.type === 'vault') return 'vault armour';
  if (p && (p.type === 'steel' || p.type === 'deco')) return 'steel';
  return p ? p.type : hit;
}

/* ---------- aiming ---------- */
function toBoard(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * R.W / r.width, y: VT + (e.clientY - r.top) * VH() / r.height }; }
// Aiming snaps to the middle of each first-contact window, so the player chooses WHAT to hit, never threads a needle.
let wins = null, winsKey = '';
function aimWindows() {
  const k = R.key(state);
  if (k !== winsKey) {
    winsKey = k;
    wins = R.windows(state, lv).map(w => { const mid = +(Math.round((w.from + w.to) / 2 / R.AIM_STEP) * R.AIM_STEP).toFixed(2); return Object.assign(w, { mid, at: R.trace(state, lv, mid).at }); });
  }
  return wins;
}
function aimAt(pt) {
  let best = null;
  for (const w of aimWindows()) {
    if (w.hit === 'miss') continue;
    const e = Math.hypot(w.at.x - pt.x, w.at.y - pt.y);
    if (!best || e < best.e) best = { e, w };
  }
  if (best) { angle = best.w.mid; refresh(); }
}
function stepTarget(dir) {
  const ws = aimWindows().filter(w => w.hit !== 'miss');
  const cur = ws.findIndex(w => angle >= w.from - 1e-9 && angle <= w.to + 1e-9);
  let i = cur < 0 ? ws.findIndex(w => w.mid > angle) : cur + dir;
  if (cur < 0 && dir < 0) i = Math.max(0, i - 1);
  i = Math.max(0, Math.min(ws.length - 1, i));
  if (ws[i]) { angle = ws[i].mid; refresh(); }
}
canvas.addEventListener('pointerdown', e => { if (playing || state.won) return; canvas.setPointerCapture(e.pointerId); aimAt(toBoard(e)); e.preventDefault(); });
canvas.addEventListener('pointermove', e => { if (canvas.hasPointerCapture(e.pointerId)) aimAt(toBoard(e)); });
$('left').addEventListener('click', () => stepTarget(1));
$('right').addEventListener('click', () => stepTarget(-1));
$('reset').addEventListener('click', () => { if (!playing) reset(); });
$('fire').addEventListener('click', fire);
$('again').addEventListener('click', () => reset());
$('rulesBtn').addEventListener('click', () => { const d = $('rulesBox'); d.hidden = !d.hidden; fit(); });
window.addEventListener('resize', fit);
window.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { stepTarget(1); e.preventDefault(); } if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { stepTarget(-1); e.preventDefault(); } if (e.key === ' ' || e.key === 'Enter') { fire(); e.preventDefault(); } });

function fire() {
  if (playing || state.won) return;
  audio();
  const before = state;
  const res = R.shoot(state, lv, angle);
  history.push(angle);
  playing = { frames: res.frames, i: 0, t: 0, base: before, log: res.log, final: res.state };
  refresh();
  requestAnimationFrame(tick);
}

/* ---------- animation ---------- */
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const backOut = t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function duration(a) {
  const f = reduced ? 0.4 : 1;
  switch (a.t) {
    case 'shot': return Math.max(.25, a.path.length * R.DT * 0.8);
    case 'cut': return .18 * f;
    case 'fall': { const h = Math.max(4, a.to.y - a.from.y); return Math.max(.18, Math.sqrt(2 * h / 1400)) * (reduced ? .6 : 1); }
    case 'tilt': return .75 * f;
    case 'slide': return .4 * f;
    case 'roll': { let L = 0; for (let i = 1; i < a.path.length; i++) L += Math.hypot(a.path[i].x - a.path[i - 1].x, a.path[i].y - a.path[i - 1].y); return Math.max(.3, L / 300) * (reduced ? .6 : 1); }
    case 'shutter': return .45 * f;
    case 'toggle': case 'press': case 'release': return .25 * f;
    case 'thud': return .25;
    case 'crack': return 1.6;
    default: return .2;
  }
}
function overrides(a, t) {
  const ov = { beam: {}, pos: {}, shutter: {}, toggle: {}, hide: {}, rope: {} };
  switch (a.t) {
    case 'shot': { const n = Math.min(a.path.length - 1, Math.floor(t * (a.path.length - 1))); ov.shot = a.path[n]; ov.trail = a.path.slice(Math.max(0, n - 10), n + 1); break; }
    case 'fall': { const e = t * t; ov.pos[a.id] = { x: a.from.x + (a.to.x - a.from.x) * e, y: a.from.y + (a.to.y - a.from.y) * e }; break; }
    case 'tilt': ov.beam[a.id] = a.from + (a.to - a.from) * (reduced ? ease(t) : backOut(t)); break;
    case 'slide': { const e = t * t; ov.pos[a.id] = { x: a.from.x + (a.to.x - a.from.x) * e, y: a.from.y + (a.to.y - a.from.y) * e }; break; }
    case 'roll': ov.pos[a.id] = along(a.path, ease(t)); break;
    case 'shutter': ov.shutter[a.id] = a.open ? ease(t) : 1 - ease(t); break;
    case 'toggle': ov.toggle[a.id] = t; break;
    case 'cut': ov.rope[a.id] = t; break;
  }
  return ov;
}
function along(path, t) {
  let L = 0; const seg = [];
  for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); seg.push(d); L += d; }
  if (!L) return path[0];
  let d = t * L;
  for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const f = seg[i] ? d / seg[i] : 0; return { x: path[i].x + (path[i + 1].x - path[i].x) * f, y: path[i].y + (path[i + 1].y - path[i].y) * f }; } d -= seg[i]; }
  return path[path.length - 1];
}
function startEffect(a, s) {
  // cosmetic only: sparks, dust, shake and sound when an animation step finishes
  if (a.t === 'shot') {
    const p = a.path[a.path.length - 1];
    if (a.hit) { burst(p.x, p.y, a.role === 'stop' || a.role === 'armour' ? '#c9d4df' : C.hit, 14, 120); sound(a.role === 'stop' || a.role === 'armour' ? 'clank' : 'hit'); }
  }
  if (a.t === 'fall' && !a.lost) { const o = s.parts[a.id]; const m = o ? o.mass : 1; burst(a.to.x, a.to.y + 8, '#b9a98a', 6 + m * 3, 70); shake = Math.min(7, 1.5 * m); sound('thump', m); }
  if (a.t === 'tilt') sound('creak');
  if (a.t === 'shutter') sound('slide');
  if (a.t === 'toggle' || a.t === 'press' || a.t === 'release') sound('click');
  if (a.t === 'crack') { const v = s.parts[a.id]; for (let i = 0; i < 3; i++) burst(v.x + v.w / 2, v.y + v.h / 2, i ? '#9fdcff' : C.gem, 26, 220); shake = 9; sound('crack'); gemLift = 0.001; }
}
function tick(now) {
  const dt = lastT ? Math.min(.05, (now - lastT) / 1000) : 0; lastT = now;
  stepParticles(dt);
  if (gemLift > 0 && gemLift < 1) gemLift = Math.min(1, gemLift + dt * 0.9);
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  if (playing) {
    const fr = playing.frames[playing.i];
    if (!fr) finish();
    else {
      const d = duration(fr.anim);
      playing.t += dt / d;
      if (playing.t >= 1) {
        startEffect(fr.anim, fr.state);
        playing.base = fr.state; playing.i++; playing.t = 0;
        if (playing.i >= playing.frames.length) finish();
      }
    }
  }
  draw();
  if (playing || particles.length || shake > 0 || (gemLift > 0 && gemLift < 1)) requestAnimationFrame(tick); else lastT = 0;
}
/* ---------- stars ---------- */
function starsFor(shots) { return shots <= lv.stars.three ? 3 : shots <= lv.stars.two ? 2 : 1; }
function bestAll() { try { return JSON.parse(localStorage.getItem('threestar.best') || '{}'); } catch (e) { return {}; } }
function saveBest(stars, shots) {
  const all = bestAll(), b = all[levelId];
  const better = !b || stars > b.stars || (stars === b.stars && shots < b.shots);
  if (better) { all[levelId] = { stars, shots }; try { localStorage.setItem('threestar.best', JSON.stringify(all)); } catch (e) {} }
  return { better, first: !b, prev: b };
}
function starHTML(n, cls = '') { let h = ''; for (let i = 0; i < 3; i++) h += '<span class="st ' + (i < n ? 'on' : '') + ' ' + cls + '" style="--i:' + i + '">★</span>'; return h; }
function showBest() {
  const b = bestAll()[levelId];
  $('best').innerHTML = b ? 'Best ' + starHTML(b.stars, 'sm') : '';
}
let jamCheck = null;
function finish() {
  state = playing.final; const log = playing.log; playing = null;
  let msg = log.join(' ');
  if (state.won) {
    const stars = starsFor(state.shots), rec = saveBest(stars, state.shots);
    msg += ' The gem is free!';
    setTimeout(() => {
      $('winStars').innerHTML = starHTML(stars, 'big');
      $('winShots').textContent = 'Cracked in ' + state.shots + ' shot' + (state.shots === 1 ? '' : 's') + '.';
      const notes = [];
      if (rec.first) notes.push(stars === 3 ? 'A perfect first solve!' : 'Solved! Could it be done in fewer shots?');
      else if (rec.better) notes.push('New best!');
      else notes.push('Your best is still ' + rec.prev.stars + '★ in ' + rec.prev.shots + '.');
      // thresholds are shown only after the first completion
      notes.push('★★★ ' + lv.stars.three + ' shot' + (lv.stars.three === 1 ? '' : 's') + ' or fewer · ★★ ' + lv.stars.two + ' or fewer');
      $('winNote').innerHTML = notes.map(n => '<span>' + n + '</span>').join('');
      $('again').textContent = stars < 3 ? 'Retry for ★★★' : 'Play again';
      $('again').className = stars < 3 ? 'primary' : '';
      $('next').className = stars < 3 ? 'secondary' : 'primary';
      $('list').hidden = $('next').getAttribute('href') === 'index.html';
      $('win').hidden = false;
      if (!reduced) for (let i = 0; i < stars; i++) setTimeout(() => sound('click'), 250 + i * 220);
      showBest();
    }, 900);
  } else {
    msg += ' Shots so far: ' + state.shots + '.';
    // Is the rig still solvable? (searches the rules from here; it knows no solution)
    if (jamCheck) jamCheck();
    const snap = state;
    jamCheck = window.RigReach.shotsToWinAsync(lv, state, 7, n => { jamCheck = null; if (state === snap && n === Infinity) { status(msg + ' The rig is jammed: nothing left can crack the vault. Tap Retry.'); $('reset').classList.add('pulse'); } }, 0.5);
  }
  status(msg);
  refresh();
}

/* ---------- particles (cosmetic physics) ---------- */
function burst(x, y, color, n, sp) {
  if (reduced) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random()); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .4, life: .5 + Math.random() * .5, color, r: 1.2 + Math.random() * 2.2 }); }
}
function stepParticles(dt) {
  for (const p of particles) { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.y > R.H - 12 && p.vy > 0) { p.vy *= -.35; p.vx *= .6; p.y = R.H - 12; } }
  particles = particles.filter(p => p.life > 0);
}

/* ---------- sound (synthesised, tiny) ---------- */
let ac = null;
function audio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } }
function sound(kind, m = 1) {
  if (!ac || $('mute').checked) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  const spec = { hit: [520, 180, .12, 'square', .05], clank: [900, 600, .08, 'triangle', .05], thump: [140 - m * 10, 50, .25, 'sine', .25], creak: [90, 70, .5, 'sawtooth', .03], slide: [300, 200, .3, 'triangle', .03], click: [1400, 1000, .05, 'square', .03], crack: [700, 90, .8, 'sawtooth', .09] }[kind];
  if (!spec) return;
  o.type = spec[3]; o.frequency.setValueAtTime(spec[0], t); o.frequency.exponentialRampToValueAtTime(Math.max(30, spec[1]), t + spec[2]);
  g.gain.setValueAtTime(spec[4], t); g.gain.exponentialRampToValueAtTime(.0001, t + spec[2]);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + spec[2] + .02);
}

/* ---------- drawing ---------- */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function text(t, x, y, size, color, align = 'center', weight = 700) { ctx.font = weight + ' ' + size + 'px system-ui,-apple-system,sans-serif'; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function line(a, b, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); }

function draw() {
  if (!lv) return;
  const s = playing ? playing.base : state;
  const fr = playing && playing.frames[playing.i];
  const ov = fr ? overrides(fr.anim, Math.min(1, playing.t)) : { beam: {}, pos: {}, shutter: {}, toggle: {}, hide: {}, rope: {} };
  ctx.save();
  ctx.clearRect(0, VT, R.W, VH());
  if (shake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  if (lv.style === 'workshop') { window.Workshop.begin(ctx, { rr, text, line }); window.Workshop.background(VT, VH()); }
  else {
    ctx.fillStyle = C.bg; ctx.fillRect(-10, VT - 10, R.W + 20, VH() + 20);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (let x = 20; x < R.W; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, R.H); ctx.stroke(); }
    for (let y = 20; y < R.H; y += 20) { if (y < VT) continue; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(R.W, y); ctx.stroke(); }
  }

  const P = R.parts(s);
  if (lv.style === 'workshop') drawWorkshop(s, P, ov);
  else {
    for (const p of P) if (p.type === 'track') drawTrack(s, p);
    for (const p of P) if (p.type === 'funnel') drawFunnel(p);
    for (const p of P) if (p.type === 'deco') { ctx.fillStyle = '#2a3646'; rr(p.x, p.y, p.w, p.h, 2); ctx.fill(); }
    for (const p of P) if (p.type === 'steel' || p.type === 'tray') drawSteel(p);
    for (const p of P) if (p.type === 'pit') drawPit(p);
    for (const p of P) if (p.type === 'plunger') drawPlunger(s, p);
    for (const p of P) if (p.type === 'shutter') drawShutter(s, p, ov.shutter[p.id]);
    for (const p of P) if (p.type === 'vault') drawVault(p);
    for (const p of P) if (p.type === 'lever') drawLever(p, ov.toggle[p.id]);
    for (const p of P) if (p.type === 'switch') drawSwitch(s, p, ov.toggle[p.id]);
    for (const p of P) if (p.type === 'gate') drawGate(p);
    if (!playing && !s.won) drawPlumbs(s);
    for (const p of P) if (p.type === 'beam') drawBeam(s, p, ov);
    for (const p of P) if (p.type === 'weight' || p.type === 'ball') drawObject(s, p, ov);
  }
  if (lv.style === 'workshop') window.Workshop.cannon(R.cannonOf(lv), angle); else drawCannon();
  if (preview && !playing) drawPreview();
  if (ov.shot) { if (ov.trail) for (let i = 1; i < ov.trail.length; i++) line(ov.trail[i - 1], ov.trail[i], 'rgba(255,240,200,' + (i / ov.trail.length * .5) + ')', 3); ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(ov.shot.x, ov.shot.y, R.BALL_R, 0, 7); ctx.fill(); }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawWorkshop(s, P, ov) {
  const W = window.Workshop;
  for (const p of P) if (p.type === 'track') W.rails(s, p);
  for (const p of P) if (p.type === 'steel' || p.type === 'tray') W.steel(p);
  const hatchOf = id => P.find(q => q.type === 'shutter' && (q.drivers || []).includes(id));
  for (const p of P) if (p.type === 'plunger') W.pull(s, p, hatchOf(p.id));
  for (const p of P) if (p.type === 'vault') W.safe(p, gemLift, reduced, gem);
  for (const p of P) if (p.type === 'shutter') W.trapdoor(p, ov.shutter[p.id]);
  for (const p of P) if (p.type === 'switch') W.switchBlade(s, p, ov.toggle[p.id]);
  for (const p of P) if (p.type === 'gate') W.gate(p);
  if (!playing && !s.won && preview && preview.hit) {   // show consequences only for the part being aimed at
    const t = s.parts[preview.hit];
    if (t && t.type === 'gate' && t.queue.length) W.route(s, t);
    if (t && (t.type === 'weight' || t.type === 'ball') && t.loc && ['hang', 'hook'].includes(t.loc.kind)) W.drop(s, t);
  }
  for (const p of P) if (p.type === 'beam') W.seesaw(s, p, ov);
  for (const p of P) if (p.type === 'weight' || p.type === 'ball') W.object(s, p, ov, ov.rope);
}
function drawSteel(p) {
  ctx.fillStyle = C.steel; rr(p.x, p.y, p.w, p.h, 2); ctx.fill();
  ctx.fillStyle = C.steelHi; ctx.fillRect(p.x, p.y, p.w, Math.min(3, p.h));
  if (p.type === 'tray') { line({ x: p.x, y: p.y - 6 }, { x: p.x, y: p.y }, C.steelHi, 3); line({ x: p.x + p.w, y: p.y - 6 }, { x: p.x + p.w, y: p.y }, C.steelHi, 3); }
  if (p.label) text(p.label, p.x + p.w / 2, p.y + p.h / 2 + 1, 9, '#d9e2ea');
}
function drawPit(p) {
  ctx.fillStyle = '#0b1017'; ctx.fillRect(p.x, p.y, p.w, R.H - p.y);
  ctx.strokeStyle = '#3a2a1d'; ctx.lineWidth = 2;
  for (let x = p.x + 4; x < p.x + p.w; x += 9) { ctx.beginPath(); ctx.moveTo(x, R.H); ctx.lineTo(x + 4, R.H - 9); ctx.stroke(); }
  text('PIT', p.x + p.w / 2, p.y + 14, 9, '#6c7a8a');
}
function drawFunnel(p) {
  ctx.strokeStyle = C.rail; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(p.x - 4, p.y - 12); ctx.lineTo(p.x + 4, p.y + 2); ctx.lineTo(p.x + p.w - 4, p.y + 2); ctx.lineTo(p.x + p.w + 4, p.y - 12); ctx.stroke();
}
function drawTrack(s, t) {
  for (const [a, nx] of Object.entries(t.next)) {
    const pa = { x: t.nodes[a][0], y: t.nodes[a][1] };
    const outs = typeof nx === 'string' ? (nx === 'drop' ? [] : [nx]) : nx.options;
    for (const b of outs) {
      const pb = { x: t.nodes[b][0], y: t.nodes[b][1] };
      const active = typeof nx === 'string' || nx.options[s.parts[nx.switch].state] === b;
      line(pa, pb, active ? C.rail : '#4c5866', active ? 4 : 3, active ? null : [5, 5]);
    }
  }
  for (const [a, nx] of Object.entries(t.next)) if (nx === 'drop') { const p = { x: t.nodes[a][0], y: t.nodes[a][1] }; line(p, { x: p.x, y: p.y + 7 }, C.rail, 3); }
}
function drawPlunger(s, p) {
  const down = p.pressed ? 5 : 0;
  ctx.fillStyle = '#33404e'; ctx.fillRect(p.x, p.y + 4, p.w, 10);
  ctx.fillStyle = p.color || '#7dd98c'; ctx.fillRect(p.x + 3, p.y - 4 + down, p.w - 6, 6);
  if (p.pressed) text('PRESSED', p.x + p.w / 2, p.y + 21, 7, '#cfe8d3', 'center', 700);
  ctx.fillStyle = '#9aa7b5'; ctx.fillRect(p.x + p.w / 2 - 2, p.y + 2 + down, 4, 4);
  if (p.label) text(p.label, p.x + p.w / 2, p.y + 22, 8, C.dim, 'center', 600);
}
function tags(s, p, x, y, vertical) {
  (p.drivers || []).forEach((d, i) => { const c = s.parts[d].color || '#ccc'; ctx.fillStyle = c; ctx.strokeStyle = '#0d1218'; ctx.lineWidth = 1; const tx = vertical ? x + i * 9 : x, ty = vertical ? y : y + i * 9; rr(tx, ty, 7, 7, 2); ctx.fill(); ctx.stroke(); });
}
function drawShutter(s, p, f) {
  const open = f === undefined ? (p.open ? 1 : 0) : f;
  const vertical = p.h >= p.w;
  ctx.fillStyle = '#26323f'; // housing
  if (vertical) ctx.fillRect(p.x - 2, p.y - 8, p.w + 4, 8); else ctx.fillRect(p.x - 6, p.y - 2, 6, p.h + 4);
  const n = (p.drivers || []).length;
  if (vertical) tags(s, p, p.x + p.w / 2 - (n * 9 - 2) / 2, p.y - 17, true); else tags(s, p, p.x - 16, p.y - 2, false);
  ctx.fillStyle = C.teal; ctx.strokeStyle = C.tealHi; ctx.lineWidth = 1.5;
  if (open > 0) { ctx.strokeStyle = 'rgba(88,185,201,.45)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.strokeRect(p.x + .5, p.y + .5, p.w - 1, p.h - 1); ctx.setLineDash([]); }
  if (vertical) { const h = p.h * (1 - open); if (h > .5) { ctx.fillRect(p.x, p.y, p.w, h); for (let y = p.y + 6; y < p.y + h; y += 8) line({ x: p.x + 2, y }, { x: p.x + p.w - 2, y }, C.tealHi, 1); } }
  else { ctx.save(); ctx.translate(p.x, p.y + p.h / 2); ctx.rotate(open * Math.PI / 2.2); ctx.fillRect(0, -p.h / 2, p.w, p.h); ctx.strokeRect(0, -p.h / 2, p.w, p.h); ctx.restore(); }
}
function drawVault(p) {
  ctx.fillStyle = '#28323d'; rr(p.x, p.y, p.w, p.h, 3); ctx.fill();
  ctx.strokeStyle = '#7d8d9e'; ctx.lineWidth = 2; rr(p.x + 2, p.y + 2, p.w - 4, p.h - 4, 3); ctx.stroke();
  // domed crush plate
  ctx.fillStyle = '#8d99a6'; ctx.beginPath(); ctx.moveTo(p.x, p.y + 5); ctx.quadraticCurveTo(p.x + p.w / 2, p.y - 5, p.x + p.w, p.y + 5); ctx.closePath(); ctx.fill();
  if (!p.cracked) {
    if (p.crush) text('CRUSH ' + p.crush + ' t', p.x + p.w / 2, p.y + 12, 8, '#cfd8e1');
    gem(p.x + p.w / 2, p.y + p.h / 2 + 6, 9);
    if (p.glass) { ctx.fillStyle = 'rgba(150,220,255,.55)'; ctx.fillRect(p.x - 3, p.glass.y, 6, p.glass.h); ctx.strokeStyle = '#d6f4ff'; ctx.lineWidth = 1; ctx.strokeRect(p.x - 3, p.glass.y, 6, p.glass.h); }
  } else {
    ctx.strokeStyle = '#11161c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + p.w * .2, p.y + 4); ctx.lineTo(p.x + p.w * .45, p.y + p.h * .5); ctx.lineTo(p.x + p.w * .3, p.y + p.h - 3); ctx.moveTo(p.x + p.w * .45, p.y + p.h * .5); ctx.lineTo(p.x + p.w * .85, p.y + p.h * .35); ctx.stroke();
    const lift = reduced ? 1 : 1 - Math.pow(1 - gemLift, 3);
    gem(p.x + p.w / 2, p.y + p.h / 2 + 6 - 70 * lift, 9 + 9 * lift);
  }
}
function gem(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = C.gem; ctx.beginPath(); ctx.moveTo(-1, -.3); ctx.lineTo(-.55, -.85); ctx.lineTo(.55, -.85); ctx.lineTo(1, -.3); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#dbfff5'; ctx.lineWidth = .1; ctx.beginPath(); ctx.moveTo(-.8, -.3); ctx.lineTo(.8, -.3); ctx.stroke(); ctx.restore();
}
function drawLever(p, f) {
  const st = f === undefined ? p.state : p.state === 0 ? f : 1 - f; // base state is the pre-toggle state
  const a = (st * 2 - 1) * 0.6;
  ctx.fillStyle = '#33404e'; ctx.beginPath(); ctx.arc(p.x, p.y + 6, 7, Math.PI, 0); ctx.fill(); ctx.fillRect(p.x - 9, p.y + 6, 18, 5);
  const tip = { x: p.x + Math.sin(a) * 15, y: p.y + 6 - Math.cos(a) * 15 };
  line({ x: p.x, y: p.y + 6 }, tip, '#d0d8e0', 3);
  ctx.fillStyle = p.color || C.red; ctx.beginPath(); ctx.arc(tip.x, tip.y, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#0d1218'; ctx.lineWidth = 1; ctx.stroke();
  if (p.label) text(p.label, p.x, p.y + 20, 8, C.dim, 'center', 700);
}
function drawSwitch(s, p, f) {
  const st = f === undefined || f < .5 ? p.state : 1 - p.state;
  const t = s.parts[p.track], nx = t.next[p.node], o = nx.options[st];
  const from = { x: t.nodes[p.node][0], y: t.nodes[p.node][1] }, to = { x: t.nodes[o][0], y: t.nodes[o][1] };
  ctx.fillStyle = p.trip ? '#4b3b6b' : '#2f3e52'; ctx.strokeStyle = p.trip ? '#c9a6ff' : '#cfe0f2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, 7); ctx.fill(); ctx.stroke();
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
  ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-3, -5); ctx.lineTo(-1, 0); ctx.lineTo(-3, 5); ctx.closePath(); ctx.fill(); ctx.restore();
  if (p.trip) text('↻', p.x + 13, p.y - 10, 10, '#c9a6ff');
  if (p.label) text(p.label, p.x, p.y + 18, 8, C.dim, 'center', 700);
}
function drawGate(p) {
  ctx.fillStyle = p.queue.length ? '#c8913c' : '#56616e'; ctx.fillRect(p.x + 2, p.y - 22, 8, 24);
  ctx.fillStyle = '#26323f'; ctx.fillRect(p.x - 2, p.y + 2, 16, 4);
  if (p.label) text(p.label, p.x + 6, p.y - 30, 8, C.dim, 'center', 700);
}
function drawBeam(s, b, ov) {
  const a = R.beamAngle(b, ov), half = R.beamHalf(b);
  // wall bracket behind the pivot (not solid)
  ctx.fillStyle = '#2a3646'; rr(b.x - 11, b.y - 11, 22, 22, 5); ctx.fill();
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
  ctx.fillStyle = C.wood; rr(-half, -R.PLANK / 2, 2 * half, R.PLANK, 2); ctx.fill();
  ctx.fillStyle = C.woodHi; ctx.fillRect(-half, -R.PLANK / 2, 2 * half, 2);
  for (let i = -b.n; i <= b.n; i++) {
    if (!i) continue;
    ctx.fillStyle = C.woodDk; ctx.fillRect(i * b.u - 1, -R.PLANK / 2, 2, R.PLANK);
  }
  if (b.pegs) { ctx.fillStyle = C.woodDk; if (b.pegs[0]) ctx.fillRect(-half, -R.PLANK / 2 - 9, 4, 9); if (b.pegs[1]) ctx.fillRect(half - 4, -R.PLANK / 2 - 9, 4, 9); }
  ctx.restore();
  ctx.fillStyle = '#20303f'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#b8cbdc'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, 7); ctx.fill();
}
function drawObject(s, o, ov) {
  const c = R.posOf(s, o, ov); if (!c) return;
  const l = o.loc;
  const anchor = l && ['hang', 'hook', 'mast'].includes(l.kind) && !ov.pos[o.id] ? R.anchorOf(s, o, ov) : null;
  if (anchor) {
    if (l.kind === 'mast') { line(anchor, { x: c.x, y: c.y + R.objH(o) / 2 }, '#8a96a3', 3); }
    else { const cut = ov.rope[o.id]; if (cut === undefined) line(anchor, { x: c.x, y: c.y - R.objH(o) / 2 }, C.rope, 1.6); else { const mid = { x: anchor.x, y: anchor.y + (c.y - R.objH(o) / 2 - anchor.y) * .5 }; line(anchor, { x: mid.x, y: mid.y - 4 * cut }, C.rope, 1.6); } ctx.fillStyle = '#9aa7b5'; ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 2.5, 0, 7); ctx.fill(); }
  }
  if (o.type === 'ball') {
    const r = R.ballRadius(o.mass);
    const g = ctx.createRadialGradient(c.x - r * .35, c.y - r * .35, 1, c.x, c.y, r);
    g.addColorStop(0, C.brassHi); g.addColorStop(1, C.brass);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.fill();
    text(o.mass + 't', c.x, c.y + .5, r > 10 ? 9 : 8, '#3b2a0c', 'center', 800);
  } else {
    const h = R.weightSize(o.mass), w = h;
    ctx.fillStyle = o.ram ? '#59331f' : C.iron; rr(c.x - w / 2, c.y - h / 2, w, h, 3); ctx.fill();
    ctx.fillStyle = o.ram ? '#a35f39' : C.ironHi; ctx.fillRect(c.x - w / 2 + 2, c.y - h / 2 + 2, w - 4, 2);
    text(o.mass + ' t', c.x, c.y + 1, h > 26 ? 11 : 9, '#f3f6f9', 'center', 800);
  }
}
function drawPlumbs(s) {
  // where every held object would land if cut now (current state only)
  for (const o of R.parts(s)) {
    if ((o.type !== 'weight' && o.type !== 'ball') || !o.loc || !['hang', 'hook', 'mast'].includes(o.loc.kind)) continue;
    const c = R.posOf(s, o), h = R.objH(o);
    const land = R.landing(s, c.x, c.y + h / 2, o.id);
    const y = land ? land.y : R.H;
    line({ x: c.x, y: c.y + h / 2 + 2 }, { x: c.x, y: y - 1 }, 'rgba(255,230,160,.28)', 1, [2, 4]);
    if (land) { ctx.strokeStyle = 'rgba(255,230,160,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(c.x - 4, y - 3); ctx.lineTo(c.x + 4, y - 3); ctx.stroke(); }
  }
}
function drawCannon() {
  const c = R.cannonOf(lv), a = angle * Math.PI / 180;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(-a);
  ctx.fillStyle = '#7a8a9b'; rr(-4, -6, 26, 12, 4); ctx.fill(); ctx.fillStyle = '#b8c7d6'; ctx.fillRect(18, -6, 4, 12);
  ctx.restore();
  ctx.fillStyle = '#4a5866'; ctx.beginPath(); ctx.arc(c.x, c.y + 4, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(c.x - 14, c.y + 4, 28, 6);
}
function drawPreview() {
  const pts = preview.points;
  for (let i = 4; i < pts.length - 1; i += 5) { ctx.fillStyle = 'rgba(255,230,166,' + (0.85 - i / pts.length * .4) + ')'; ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 1.8, 0, 7); ctx.fill(); }
  const end = pts[pts.length - 1];
  if (preview.hit) {
    const sh = R.shapes(state).find(x => x.id === preview.hit);
    if (sh) { ctx.save(); ctx.translate(sh.cx, sh.cy); ctx.rotate(sh.a); ctx.strokeStyle = preview.role === 'stop' || preview.role === 'armour' ? 'rgba(200,210,220,.7)' : C.hit; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(-sh.hw - 3, -sh.hh - 3, 2 * sh.hw + 6, 2 * sh.hh + 6); ctx.restore(); ctx.setLineDash([]); }
    ctx.strokeStyle = C.aim; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(end.x, end.y, 6, 0, 7); ctx.stroke();
    const label = describe(preview.hit);
    ctx.font = '700 10px system-ui,-apple-system,sans-serif';
    const tw = ctx.measureText(label).width + 10;
    let lx = Math.min(R.W - tw - 3, Math.max(3, end.x - tw / 2)), ly = end.y - 26 < VT + 4 ? end.y + 12 : end.y - 26;
    ctx.fillStyle = 'rgba(12,17,24,.85)'; rr(lx, ly, tw, 15, 4); ctx.fill();
    text(label, lx + tw / 2, ly + 8, 10, preview.role === 'stop' || preview.role === 'armour' ? '#c9d4df' : C.hit, 'center', 700);
  }
}

load().catch(e => { status('Could not load the puzzle: ' + e.message); });
})();

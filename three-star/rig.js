/* Core Cracker Rig Lab: deterministic mechanism engine.
   Shared by the browser player, the solver and the tests. No randomness, no wall-clock time.
   Gameplay outcomes are decided by a few published rules; the browser only animates them. */
(function (root) {
'use strict';

const W = 360, H = 540;              // board, logical px
const GRAVITY = 520, SPEED = 700;    // cannonball flight
const BALL_R = 5;                    // cannonball radius
const DT = 1 / 240;
const AIM_MIN = 0, AIM_MAX = 88, AIM_STEP = 0.25;
const PLANK = 8;                     // beam thickness

const clone = o => JSON.parse(JSON.stringify(o));
const rad = d => d * Math.PI / 180;

/* ---------- sizes ---------- */
function weightSize(m) { return Math.min(40, 14 + 5 * m); }
function ballRadius(m) { return Math.min(16, 7 + 1.6 * m); }
function objH(o) { return o.type === 'ball' ? 2 * ballRadius(o.mass) : weightSize(o.mass); }

/* ---------- level loading ---------- */
const DYNAMIC = ['pose', 'loc', 'state', 'open', 'queue', 'cracked', 'pressed'];
function init(level) {
  const s = { id: level.id, ammo: level.ammo, shots: 0, won: false, parts: {}, order: [] };
  level.parts.forEach((p, i) => {
    const q = clone(p);
    if (!q.id) q.id = q.type + i;
    if (q.type === 'beam') q.pose = q.pose || 0;
    if (q.type === 'lever' || q.type === 'switch') q.state = q.state || 0;
    if (q.type === 'gate') q.queue = q.queue || [];
    if (q.type === 'vault') q.cracked = false;
    if (q.type === 'shutter') q.open0 = !!q.open;
    s.parts[q.id] = q; s.order.push(q.id);
  });
  for (const id of s.order) {
    const g = s.parts[id];
    if (g.type === 'gate') for (const b of g.queue) s.parts[b].loc = { kind: 'queue', gate: g.id };
  }
  for (const id of s.order) {
    const p = s.parts[id];
    if (p.type === 'beam') p.pose = poseFor(s, p);
    if (p.type === 'plunger') p.pressed = isPressed(s, p);
  }
  for (const id of s.order) {
    const p = s.parts[id];
    if (p.type === 'shutter') p.open = shutterOpen(s, p);
  }
  return s;
}
const nm = (s, id) => { const p = s.parts[id]; return p && p.name ? p.name : id; };
const Nm = (s, id) => { const n = nm(s, id); return n.charAt(0).toUpperCase() + n.slice(1); };
const parts = (s, type) => s.order.map(id => s.parts[id]).filter(p => !type || p.type === type);

/* Key of everything that can change. Two states with the same key behave identically. */
function key(s) {
  const k = [s.shots, s.won ? 1 : 0];
  for (const id of s.order) {
    const p = s.parts[id];
    for (const f of DYNAMIC) if (p[f] !== undefined) k.push(id + '.' + f + '=' + JSON.stringify(p[f]));
  }
  return k.join('|');
}
// Same as key but without the shot counter: identifies the mechanism configuration only.
function configKey(s) { return key(s).replace(/^\d+\|/, ''); }

/* ---------- beam geometry ---------- */
function beamAngle(b, ov) { return ov && ov.beam && ov.beam[b.id] !== undefined ? ov.beam[b.id] : rad(b.pose * b.tilt); }
function beamPoint(b, along, up, ov) {
  const a = beamAngle(b, ov), c = Math.cos(a), sn = Math.sin(a);
  return { x: b.x + along * c + up * sn, y: b.y + along * sn - up * c };
}
function beamHalf(b) { return (b.n + 0.5) * b.u; }
function moments(s, b) {
  let left = 0, right = 0;
  for (const o of parts(s)) {
    if (!o.loc || o.loc.beam !== b.id || !['hang', 'cup', 'mast'].includes(o.loc.kind)) continue;
    const m = o.mass * o.loc.at;
    if (m < 0) left -= m; else right += m;
  }
  return { left, right };
}
function poseFor(s, b) {
  if (b.locked) return b.pose;
  const { left, right } = moments(s, b);
  return right > left ? 1 : left > right ? -1 : 0;
}

/* ---------- object positions (centre) ---------- */
function posOf(s, o, ov) {
  if (ov && ov.pos && ov.pos[o.id]) return ov.pos[o.id];
  const l = o.loc, h = objH(o);
  if (!l) return null;
  switch (l.kind) {
    case 'hang': { const b = s.parts[l.beam]; const a = beamPoint(b, l.at * b.u + (l.dx || 0), -PLANK / 2, ov); return { x: a.x, y: a.y + l.len + h / 2 }; }
    case 'hook': return { x: l.x, y: l.y + l.len + h / 2 };
    case 'cup': { const b = s.parts[l.beam]; return beamPoint(b, l.at * b.u, PLANK / 2 + h / 2, ov); }
    case 'mast': { const b = s.parts[l.beam]; return beamPoint(b, l.at * b.u, PLANK / 2 + l.h + h / 2, ov); }
    case 'rest': return { x: l.x, y: l.y - h / 2 };
    case 'queue': { const g = s.parts[l.gate]; const i = g.queue.indexOf(o.id); const r = ballRadius(o.mass); return { x: g.x - i * (2 * r + 2), y: g.y - r }; }
    default: return null; // gone
  }
}
function anchorOf(s, o, ov) {
  const l = o.loc;
  if (l.kind === 'hang') { const b = s.parts[l.beam]; return beamPoint(b, l.at * b.u + (l.dx || 0), -PLANK / 2, ov); }
  if (l.kind === 'hook') return { x: l.x, y: l.y };
  if (l.kind === 'mast') { const b = s.parts[l.beam]; return beamPoint(b, l.at * b.u, PLANK / 2, ov); }
  return null;
}

/* ---------- drivers ---------- */
function isPressed(s, p) {
  if (p.beam) { const b = s.parts[p.beam]; if (b.pose === p.side) return true; }
  for (const o of parts(s)) if (o.loc && o.loc.kind === 'rest' && o.loc.on === p.id) return true;
  return false;
}
function driverOn(s, id) { const d = s.parts[id]; return d.type === 'lever' ? d.state === 1 : !!d.pressed; }
// Every lever or plunger wired to a shutter toggles it: open = initial XOR (number of active drivers is odd).
function shutterOpen(s, sh) { let o = !!sh.open0; for (const d of sh.drivers || []) if (driverOn(s, d)) o = !o; return o; }

/* ---------- solid shapes for shots ---------- */
// rect: centre cx,cy, half sizes hw,hh, angle a (rad). effect: what a cannonball hit does.
function shapes(s, ov) {
  const out = [];
  const push = (id, cx, cy, hw, hh, a, role) => out.push({ id, cx, cy, hw, hh, a: a || 0, role });
  for (const id of s.order) {
    const p = s.parts[id];
    switch (p.type) {
      case 'steel': case 'tray': push(id, p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 'stop'); break;
      case 'plunger': push(id, p.x + p.w / 2, p.y + 5, p.w / 2, 5, 0, 'stop'); break;
      case 'beam': {
        push(id, p.x, p.y, beamHalf(p), PLANK / 2, beamAngle(p, ov), 'stop');
        const st = p.stand || 0;
        if (st > 0) push(id, p.x, p.y + 6 + st / 2, 5, st / 2, 0, 'stop');
        break;
      }
      case 'shutter': if (!p.open) push(id, p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 'stop'); break;
      case 'lever': push(id, p.x, p.y, 9, 9, 0, 'lever'); break;
      case 'switch': push(id, p.x, p.y, 9, 9, 0, 'switch'); break;
      case 'gate': push(id, p.x + 6, p.y - 10, 5, 12, 0, p.queue.length ? 'gate' : 'stop'); break;
      case 'vault': {
        push(id, p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, p.cracked ? 'stop' : 'armour');
        if (p.glass && !p.cracked) push(id + ':glass', p.x - 1.5, p.glass.y + p.glass.h / 2, 3, p.glass.h / 2, 0, 'glass');
        break;
      }
      case 'weight': case 'ball': {
        const c = posOf(s, p, ov); if (!c) break;
        const held = p.loc.kind === 'hang' || p.loc.kind === 'hook' || p.loc.kind === 'mast';
        const r = objH(p) / 2;
        push(id, c.x, c.y, r, r, 0, held ? 'cut' : 'stop');
        break;
      }
    }
  }
  return out;
}

/* Swept-circle vs oriented rect: returns fraction along segment p->q or Infinity. */
function sweep(p, q, sh) {
  const c = Math.cos(sh.a), sn = Math.sin(sh.a);
  const x = p.x - sh.cx, y = p.y - sh.cy, dx = q.x - p.x, dy = q.y - p.y;
  let first = 0, last = 1;
  for (const [v, d, lo, hi] of [[x * c + y * sn, dx * c + dy * sn, -sh.hw - BALL_R, sh.hw + BALL_R], [-x * sn + y * c, -dx * sn + dy * c, -sh.hh - BALL_R, sh.hh + BALL_R]]) {
    if (Math.abs(d) < 1e-12) { if (v < lo || v > hi) return Infinity; continue; }
    const a = (lo - v) / d, b = (hi - v) / d;
    first = Math.max(first, Math.min(a, b)); last = Math.min(last, Math.max(a, b));
    if (first > last) return Infinity;
  }
  return first;
}

function cannonOf(lv) { return lv.cannon || { x: 26, y: H - 44 }; }
/* Trace a shot to its FIRST contact. */
function trace(s, lv, angle, ov) {
  const c0 = cannonOf(lv), a = rad(angle);
  const vx = SPEED * Math.cos(a), vy = -SPEED * Math.sin(a);
  const o = { x: c0.x + 22 * Math.cos(a), y: c0.y - 22 * Math.sin(a) };
  const sh = shapes(s, ov);
  let p = o; const points = [o];
  for (let i = 1; i <= 240 * 4; i++) {
    const t = i * DT;
    const q = { x: o.x + vx * t, y: o.y + vy * t + GRAVITY * t * t / 2 };
    let best = Infinity, hit = null;
    for (const x of sh) { const f = sweep(p, q, x); if (f < best) { best = f; hit = x; } }
    if (hit) { const pt = { x: p.x + (q.x - p.x) * best, y: p.y + (q.y - p.y) * best }; points.push(pt); return { points, hit: hit.id, role: hit.role, at: pt }; }
    points.push(q);
    if (q.x > W + 20 || q.x < -20 || q.y > H + 20) break;
    p = q;
  }
  return { points, hit: null, role: 'miss', at: points[points.length - 1] };
}

/* ---------- surfaces for falling objects ---------- */
// Returns the first surface below point x, starting at y0 (object bottom).
function landing(s, x, y0, self) {
  let best = null;
  const consider = (y, info) => { if (y >= y0 - 0.5 && (!best || y < best.y)) best = Object.assign({ y }, info); };
  for (const id of s.order) {
    const p = s.parts[id];
    if (p.id === self) continue;
    switch (p.type) {
      case 'steel': case 'tray': if (x >= p.x && x <= p.x + p.w) consider(p.y, { on: id, kind: 'rest' }); break;
      case 'plunger': if (x >= p.x && x <= p.x + p.w) consider(p.y, { on: id, kind: 'rest' }); break;
      case 'shutter': if (!p.open && p.w > p.h && x >= p.x && x <= p.x + p.w) consider(p.y, { on: id, kind: 'rest' }); break;
      case 'vault': if (!p.cracked && x >= p.x && x <= p.x + p.w) consider(p.y, { on: id, kind: 'vault' }); break;
      case 'funnel': if (x >= p.x && x <= p.x + p.w) consider(p.y, { on: id, kind: 'funnel' }); break;
      case 'beam': {
        const a = rad(p.pose * p.tilt), along = (x - p.x) / Math.cos(a), half = beamHalf(p);
        if (Math.abs(along) <= half) {
          const y = p.y + along * Math.sin(a) - PLANK / 2 / Math.cos(a);
          const at = Math.max(-p.n, Math.min(p.n, Math.round(along / p.u)));
          consider(y, { on: id, kind: 'cup', at });
        }
        break;
      }
    }
  }
  return best;
}

/* ---------- mutation helpers that record animation frames ---------- */
function frame(ctx, anim) { if (ctx.frames) ctx.frames.push({ anim, state: clone(ctx.s) }); }

function fall(ctx, o, from) {
  const s = ctx.s, h = objH(o);
  const land = landing(s, from.x, from.y + h / 2, o.id);
  if (!land) { o.loc = { kind: 'gone', where: 'pit' }; frame(ctx, { t: 'fall', id: o.id, from, to: { x: from.x, y: H + 60 }, lost: true }); ctx.log.push(Nm(s, o.id) + ' fell into the pit.'); return; }
  const tgt = s.parts[land.on];
  if (land.kind === 'vault') {
    if (tgt.crush && o.mass >= tgt.crush) {
      o.loc = { kind: 'gone', where: 'vault' };
      frame(ctx, { t: 'fall', id: o.id, from, to: { x: from.x, y: land.y - h / 2 } });
      crack(ctx, tgt, Nm(s, o.id) + ' crushed the vault.');
      return;
    }
    if (o.type === 'ball') {
      // too light: a ball rolls off the domed vault roof on the side nearer to where it landed
      const r = ballRadius(o.mass), top = { x: from.x, y: land.y - r };
      const right = from.x >= tgt.x + tgt.w / 2;
      const edge = { x: right ? tgt.x + tgt.w + r + 1 : tgt.x - r - 1, y: land.y - r };
      o.loc = { kind: 'gone', where: 'air' };
      frame(ctx, { t: 'fall', id: o.id, from, to: top });
      ctx.log.push(Nm(s, o.id) + ' was too light to crack the vault and rolled off its roof.');
      frame(ctx, { t: 'slide', id: o.id, from: top, to: edge });
      fall(ctx, o, edge);
      return;
    }
    o.loc = { kind: 'rest', x: from.x, y: land.y, on: land.on };
    frame(ctx, { t: 'fall', id: o.id, from, to: posOf(s, o), bounce: true });
    ctx.log.push(Nm(s, o.id) + ' landed on the vault but was too light to crack it.');
    return;
  }
  if (land.kind === 'funnel') {
    frame(ctx, { t: 'fall', id: o.id, from, to: { x: from.x, y: land.y - h / 2 } });
    if (o.type === 'ball') { roll(ctx, o, tgt.node); return; }
    o.loc = { kind: 'rest', x: from.x, y: land.y, on: land.on };
    return;
  }
  if (land.kind === 'cup') {
    o.loc = { kind: 'cup', beam: land.on, at: land.at };
    frame(ctx, { t: 'fall', id: o.id, from, to: posOf(s, o) });
    ctx.log.push(Nm(s, o.id) + ' landed on ' + nm(s, land.on) + '.');
    return;
  }
  o.loc = { kind: 'rest', x: from.x, y: land.y, on: land.on };
  ctx.log.push(Nm(s, o.id) + (tgt.name ? ' landed on ' + tgt.name + '.' : ' hit the floor.'));
  frame(ctx, { t: 'fall', id: o.id, from, to: posOf(s, o) });
}

function nodePos(s, track, n) { const t = s.parts[track]; return { x: t.nodes[n][0], y: t.nodes[n][1] }; }
function roll(ctx, ball, nodeRef) {
  // nodeRef = "track:node"
  const s = ctx.s;
  let [track, node] = nodeRef.split(':');
  const t = s.parts[track];
  const path = [];
  const toggles = [];
  for (let guard = 0; guard < 60; guard++) {
    path.push(nodePos(s, track, node));
    const nx = t.next[node];
    if (nx === undefined || nx === 'drop') break;
    if (typeof nx === 'string') { node = nx; continue; }
    const sw = s.parts[nx.switch];
    node = nx.options[sw.state];
    if (sw.trip) { sw.state = 1 - sw.state; toggles.push(sw.id); ctx.log.push(Nm(s, sw.id) + ' flipped as the ball passed.'); }
  }
  const end = path[path.length - 1];
  const r = ballRadius(ball.mass);
  ball.loc = { kind: 'gone', where: 'rolling' };
  frame(ctx, { t: 'roll', id: ball.id, path: path.map(p => ({ x: p.x, y: p.y - r })), toggles });
  fall(ctx, ball, { x: end.x, y: end.y - r });
}

function crack(ctx, v, why) {
  v.cracked = true; ctx.s.won = true;
  ctx.log.push(why);
  frame(ctx, { t: 'crack', id: v.id, why });
}

/* Bring every mechanism to rest. Rules applied in a fixed order until nothing changes. */
function settle(ctx) {
  const s = ctx.s;
  for (let iter = 0; iter < 200; iter++) {
    if (s.won) return;
    let changed = false;
    for (const b of parts(s, 'beam')) {
      const p = poseFor(s, b);
      if (p !== b.pose) {
        const from = b.pose; b.pose = p; changed = true;
        const m = moments(s, b);
        ctx.log.push(Nm(s, b.id) + (p === 0 ? ' levelled' : p > 0 ? ' tipped to the right' : ' tipped to the left') + ' (' + m.left + ' : ' + m.right + ').');
        frame(ctx, { t: 'tilt', id: b.id, from: rad(from * b.tilt), to: rad(p * b.tilt) });
        break;
      }
    }
    if (changed) continue;
    for (const p of parts(s, 'plunger')) {
      const now = isPressed(s, p);
      if (now !== p.pressed) { p.pressed = now; changed = true; frame(ctx, { t: 'press', id: p.id, pressed: now }); break; }
    }
    if (changed) continue;
    for (const sh of parts(s, 'shutter')) {
      const now = shutterOpen(s, sh);
      if (now !== sh.open) { sh.open = now; changed = true; ctx.log.push(Nm(s, sh.id) + (now ? ' opened.' : ' closed.')); frame(ctx, { t: 'shutter', id: sh.id, open: now }); break; }
    }
    if (changed) continue;
    // loose balls roll to the low end of a tipped beam; with no end peg they roll off
    for (const o of parts(s, 'ball')) {
      if (!o.loc || o.loc.kind !== 'cup') continue;
      const b = s.parts[o.loc.beam];
      if (b.pose === 0) continue;
      const end = b.pose * b.n;
      const pegged = b.pose < 0 ? b.pegs && b.pegs[0] : b.pegs && b.pegs[1];
      if (o.loc.at !== end) {
        const from = posOf(s, o); o.loc.at = end; changed = true;
        frame(ctx, { t: 'slide', id: o.id, from, to: posOf(s, o) });
        break;
      }
      if (!pegged) {
        const r = ballRadius(o.mass);
        const tip = beamPoint(b, (end + b.pose * 0.9) * b.u, PLANK / 2 + r);
        const from = posOf(s, o);
        o.loc = { kind: 'gone', where: 'air' };
        frame(ctx, { t: 'slide', id: o.id, from, to: tip });
        ctx.log.push(Nm(s, o.id) + ' rolled off ' + nm(s, b.id) + '.');
        fall(ctx, o, { x: tip.x + b.pose * (r + 2), y: tip.y });
        changed = true; break;
      }
    }
    if (changed) continue;
    // anything resting on a support that has gone falls
    for (const o of parts(s)) {
      if (!o.loc || o.loc.kind !== 'rest') continue;
      const sup = s.parts[o.loc.on];
      const ok = sup && !(sup.type === 'shutter' && sup.open) && !(sup.type === 'vault' && sup.cracked);
      if (!ok) { const from = posOf(s, o); fall(ctx, o, from); changed = true; break; }
    }
    if (!changed) return;
  }
  throw new Error('settle did not converge');
}

/* ---------- one shot ---------- */
function shoot(state, lv, angle, record = true) {
  const s = clone(state);
  const ctx = { s, frames: record ? [] : null, log: [] };
  if (s.won || s.shots >= s.ammo) return { state: s, frames: [], log: ['no shots left'], hit: null };
  s.shots++;
  const tr = trace(s, lv, angle);
  const hitId = tr.hit ? tr.hit.split(':')[0] : null;
  frame(ctx, { t: 'shot', path: tr.points, hit: tr.hit, role: tr.role });
  applyHit(ctx, tr.hit, tr.role);
  return { state: s, frames: ctx.frames || [], log: ctx.log, hit: tr.hit, role: tr.role, hitId };
}
function applyHit(ctx, hit, role) {
  const s = ctx.s;
  if (!hit) { ctx.log.push('The shot flew clear. Nothing moved.'); return; }
  const id = hit.split(':')[0], p = s.parts[id];
  switch (role) {
    case 'cut': {
      const from = posOf(s, p), anchor = anchorOf(s, p);
      p.loc = { kind: 'gone', where: 'air' };
      ctx.log.push('The shot cut ' + nm(s, id) + ' loose.');
      frame(ctx, { t: 'cut', id, anchor });
      fall(ctx, p, from);
      break;
    }
    case 'lever': case 'switch':
      p.state = 1 - p.state; ctx.log.push(Nm(s, id) + ' flipped.'); frame(ctx, { t: 'toggle', id }); break;
    case 'gate': {
      const b = s.parts[p.queue.shift()];
      ctx.log.push('The gate released ' + nm(s, b.id) + '.'); b.loc = { kind: 'gone', where: 'rolling' };
      frame(ctx, { t: 'release', id, ball: b.id });
      roll(ctx, b, p.node);
      break;
    }
    case 'glass': crack(ctx, p, 'The shot smashed the vault glass.'); break;
    default: ctx.log.push('The shot stopped against ' + nm(s, id) + '. Nothing moved.'); frame(ctx, { t: 'thud', id });
  }
  settle(ctx);
}

/* All aim windows in a state: [{hit, role, from, to}] contiguous ranges of angles with the same first contact. */
function windows(s, lv, step = AIM_STEP) {
  const out = [];
  for (let a = AIM_MIN; a <= AIM_MAX + 1e-9; a += step) {
    const t = trace(s, lv, +a.toFixed(4));
    const id = t.hit || 'miss';
    const last = out[out.length - 1];
    if (last && last.hit === id) last.to = +a.toFixed(4); else out.push({ hit: id, role: t.role, from: +a.toFixed(4), to: +a.toFixed(4) });
  }
  return out;
}

// Number of changes settling would make (0 for a valid resting state).
function unsettled(state) { const ctx = { s: clone(state), frames: [], log: [] }; settle(ctx); return ctx.frames.length; }
function invariants(s) {
  const bad = [];
  for (const p of parts(s)) {
    if (p.type === 'beam' && p.pose !== poseFor(s, p)) bad.push(p.id + ' pose');
    if (p.type === 'plunger' && p.pressed !== isPressed(s, p)) bad.push(p.id + ' pressed');
    if (p.type === 'shutter' && p.open !== shutterOpen(s, p)) bad.push(p.id + ' open');
    if ((p.type === 'weight' || p.type === 'ball') && (!p.loc || !['hang', 'hook', 'cup', 'mast', 'rest', 'queue', 'gone'].includes(p.loc.kind))) bad.push(p.id + ' loc');
    if (p.loc && p.loc.kind === 'gone' && !['pit', 'vault'].includes(p.loc.where)) bad.push(p.id + ' left in transit');
    if (p.loc && p.loc.kind === 'cup' && Math.abs(p.loc.at) > s.parts[p.loc.beam].n) bad.push(p.id + ' off beam');
  }
  return bad;
}
const Rig = { unsettled, invariants, W, H, GRAVITY, SPEED, BALL_R, DT, AIM_MIN, AIM_MAX, AIM_STEP, PLANK,
  init, key, configKey, shoot, trace, windows, shapes, posOf, anchorOf, beamPoint, beamAngle, beamHalf, moments, poseFor,
  weightSize, ballRadius, objH, parts, nm, clone, cannonOf, landing };
root.Rig = Rig;
if (typeof module !== 'undefined') module.exports = Rig;
})(typeof globalThis !== 'undefined' ? globalThis : this);

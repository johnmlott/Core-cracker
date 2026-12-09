/* Core Cracker, Milestone 26: a simple deterministic water model on top of Planck.js (browser and Node).
   Not a fluid simulation. Each tank holds a volume of water (m² in this 2-D world). Its surface is flat and follows
   from the volume, the tank's width, and the volume displaced by whatever floats or sinks in it. Each fixed step:
     1. every tank's surface is found from its water volume plus the submerged area of the bodies in it;
     2. every open outlet moves water: rate = k·√(head), where the head is how far the source surface stands above the
        outlet (or above the destination's surface, if that is higher). An outlet never lowers its source below its
        own height. A tank whose surface reaches its rim spills over it.
     3. every body in a tank gets a buoyant force equal to the weight of the water it displaces (ρ = 1), applied at the
        centre of its submerged area, plus a drag that grows with how much of it is under water.
   Water is only moved, never created or destroyed: total = sum of the tanks + what has drained away. The tests check
   this every step. The same numbers drive what the player sees: the drawn water is exactly the simulated surface. */
(function (root) {
'use strict';
const CC = root.CC || require('./engine.js');
const { pl, V } = CC;
const RHO = 1.0, G = 10, DT = 1 / 60;

// area of the part of a convex polygon (world points) below the line y = s (y points down), and its centroid
function clipBelow(pts, s) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ina = a.y >= s, inb = b.y >= s;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (s - a.y) / (b.y - a.y); out.push({ x: a.x + t * (b.x - a.x), y: s }); }
  }
  if (out.length < 3) return { A: 0, cx: 0, cy: 0 };
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length], c = a.x * b.y - b.x * a.y; A += c; cx += (a.x + b.x) * c; cy += (a.y + b.y) * c; }
  A /= 2; if (Math.abs(A) < 1e-9) return { A: 0, cx: 0, cy: 0 };
  return { A: Math.abs(A), cx: cx / (6 * A), cy: cy / (6 * A) };
}
// area of a circle (centre c, radius r) below y = s, and the centroid of that segment
function circleBelow(c, r, s) {
  const d = Math.max(0, Math.min(2 * r, c.y + r - s));   // depth of the circle below the surface
  if (d <= 0) return { A: 0, cx: c.x, cy: c.y };
  if (d >= 2 * r) return { A: Math.PI * r * r, cx: c.x, cy: c.y };
  const h = r - d, A = r * r * Math.acos(h / r) - h * Math.sqrt(Math.max(0, r * r - h * h));
  const yc = (2 * Math.pow(r * r - h * h, 1.5)) / (3 * A);   // centroid distance from the centre, toward the bottom
  return { A, cx: c.x, cy: c.y + yc };
}
function submerged(b, s) {   // every fixture of a body, against a surface at y = s
  let A = 0, mx = 0, my = 0;
  for (let f = b.getFixtureList(); f; f = f.getNext()) {
    const sh = f.getShape(); let r;
    if (sh.getType() === 'circle') r = circleBelow(b.getWorldPoint(sh.getCenter()), sh.getRadius(), s);
    else r = clipBelow(sh.m_vertices.map(v => b.getWorldPoint(v)), s);
    A += r.A; mx += r.A * r.cx; my += r.A * r.cy;
  }
  return A > 0 ? { A, cx: mx / A, cy: my / A } : { A: 0, cx: 0, cy: 0 };
}

const Hydro = {
  clipBelow, circleBelow, submerged,
  // spec: { tanks: [{ name, x0, x1, floor, rim, water (initial surface y) , spill: tank name | null }],
  //         outlets: [{ name, from, to: tank name | null, y, plug: body name | null, k }], drag, total }
  create(g, spec) {
    const H = { tanks: {}, list: [], outlets: [], drained: 0, drag: spec.drag || 3, flow: {}, total: 0 };
    for (const t of spec.tanks) {
      const T = Object.assign({ V: 0, surf: t.floor, spill: null }, t);
      T.width = t.x1 - t.x0;
      T.V = Math.max(0, (t.floor - t.water) * T.width);   // initial volume from the initial surface (before anything floats)
      H.tanks[t.name] = T; H.list.push(T); H.total += T.V;
    }
    for (const o of spec.outlets) H.outlets.push(Object.assign({ k: 4 }, o));
    for (const T of H.list) H.outlets.push({ name: T.name + ' rim', from: T.name, to: T.spill, y: T.rim, plug: null, k: 12, rim: true });
    g.hydro = H;
    Hydro.levels(g);
    return H;
  },
  // which tank a body is in (its centre between the inner walls, below the rim)
  tankOf(g, b) { const p = b.getPosition(); for (const T of g.hydro.list) if (p.x > T.x0 && p.x < T.x1 && p.y < T.floor + 0.5 && p.y > T.rim - 2.5) return T; return null; },
  // surfaces from volumes + displacement (a few fixed-point passes; converges because the tank is wider than anything in it)
  levels(g) {
    const H = g.hydro;
    for (const T of H.list) {
      T.bodies = g.parts.filter(b => b.isActive() && !b.isStatic() && Hydro.tankOf(g, b) === T);
      let s = T.floor - T.V / T.width;
      for (let it = 0; it < 4; it++) { let disp = 0; for (const b of T.bodies) disp += submerged(b, s).A; s = T.floor - (T.V + disp) / T.width; }
      if (T.V <= 1e-6) s = T.floor;
      T.surf = s;
    }
  },
  step(g) {
    const H = g.hydro;
    Hydro.levels(g);
    // flows
    for (const o of H.outlets) {
      const S = H.tanks[o.from], D = o.to ? H.tanks[o.to] : null;
      let q = 0;
      const open = o.rim || !o.plug || !g.byName[o.plug].isActive();
      if (open && S.V > 0) {
        const limit = D ? Math.min(o.y, D.surf) : o.y;   // the water can't fall below the outlet, nor below the far surface
        const head = limit - S.surf;
        if (head > 0.004) {   // a few millimetres of dead band, so two connected tanks come to rest instead of trickling
          q = Math.min(o.k * Math.sqrt(head) * DT, head * S.width * 0.5, S.V);
          if (D && D.surf - q / D.width < D.rim - 1e-3) q = Math.min(q, Math.max(0, (D.surf - D.rim) * D.width));   // don't overfill past the far rim in one step
          S.V -= q; if (D) D.V += q; else H.drained += q;
        }
      }
      H.flow[o.name] = q / DT;
    }
    Hydro.levels(g);
    // buoyancy and drag on everything in the water
    for (const T of H.list) for (const b of T.bodies) {
      const r = submerged(b, T.surf); if (r.A <= 0) continue;
      const at = V(r.cx, r.cy);
      b.applyForce(V(0, -RHO * G * r.A), at, true);
      const v = b.getLinearVelocityFromWorldPoint(at), c = H.drag * r.A;
      b.applyForce(V(-c * v.x, -c * v.y), at, true);
      b.applyTorque(-0.5 * c * b.getAngularVelocity(), true);
    }
  },
  busy(g) { for (const k in g.hydro.flow) if (g.hydro.flow[k] > 0.05) return true; return false; },
  volume(g) { let v = g.hydro.drained; for (const T of g.hydro.list) v += T.V; return v; },
  save(g) { const H = g.hydro; return { V: H.list.map(T => T.V), drained: H.drained }; },
  load(g, s) { const H = g.hydro; H.list.forEach((T, i) => { T.V = s.V[i]; }); H.drained = s.drained; Hydro.levels(g); },
};
CC.Hydro = Hydro;
if (typeof module !== 'undefined') module.exports = Hydro;
})(typeof globalThis !== 'undefined' ? globalThis : this);

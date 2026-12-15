/* Core Cracker parts kit: the expression language used inside level files (browser and Node).
   A value in a level file is either a plain number or a string that starts with "=", e.g.
     "=@crane.x - @crane.rodAt * cos(@crane.tilt * D2R)"
   Expressions are how parts state their RELATIONSHIPS ("the gate hangs under the crane's rod", "the stone rests on the
   ledge"): move the crane and the gate follows. They are evaluated with ordinary double arithmetic, left to right with
   the usual precedence, exactly as the same formula written in JavaScript would be, so a level rebuilt from data
   reproduces a hand-written level bit for bit.
   Names:  bare `name`          → a parameter of the part being built
           `@part.name`         → a parameter (or, once built, an anchor) of another part, e.g. @crane.x
           `@part.surface`      → a surface (a straight top edge) other parts can rest on, for surf()
   Functions: cos sin tan atan atan2 hypot sqrt abs min max, surf(S, x) = height of surface S at x,
              slope(S) = angle of surface S, wx/wy(@part.body, lx, ly) = world point of a built body.
   Constants: W H FLOOR PI D2R. Nothing else is reachable: no property access on objects, no calls into JavaScript. */
(function (root) {
'use strict';
function tokenize(s) {
  const t = [], re = /\s*(?:(\d+\.?\d*(?:e[-+]?\d+)?|\.\d+(?:e[-+]?\d+)?)|(@?[A-Za-z_][\w]*(?:\.\w+)*)|(.))/gy;
  let m; re.lastIndex = 0;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (m[1] !== undefined) t.push({ k: 'n', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) t.push({ k: 'id', v: m[2] });
    else if (m[3].trim()) { if (!'+-*/(),'.includes(m[3])) throw new Error('unexpected "' + m[3] + '" in ' + s); t.push({ k: 'op', v: m[3] }); }
  }
  return t;
}
const FN = { cos: Math.cos, sin: Math.sin, tan: Math.tan, atan: Math.atan, atan2: Math.atan2, hypot: Math.hypot, sqrt: Math.sqrt,
  abs: Math.abs, min: Math.min, max: Math.max };
// surfaces are { x0, y0, x1, y1 }: the height at x is y0 + (y1 - y0) * (x - x0) / (x1 - x0) (the M24 `line` helper)
const surf = (S, x) => S.y0 + (S.y1 - S.y0) * (x - S.x0) / (S.x1 - S.x0);
function evaluate(src, lookup, consts) {
  const t = tokenize(src); let i = 0;
  const peek = () => t[i], take = () => t[i++];
  const expect = v => { const x = take(); if (!x || x.v !== v) throw new Error('expected "' + v + '" in ' + src); };
  function primary() {
    const x = take(); if (!x) throw new Error('unexpected end of ' + src);
    if (x.k === 'n') return x.v;
    if (x.k === 'op' && x.v === '(') { const v = sum(); expect(')'); return v; }
    if (x.k === 'op' && x.v === '-') return -unary();
    if (x.k === 'op' && x.v === '+') return +unary();
    if (x.k === 'id') {
      if (peek() && peek().v === '(') {             // a function call
        take(); const args = []; if (peek() && peek().v !== ')') { args.push(sum()); while (peek() && peek().v === ',') { take(); args.push(sum()); } } expect(')');
        if (x.v === 'surf') return surf(args[0], args[1]);
        if (x.v === 'slope') return Math.atan2(args[0].y1 - args[0].y0, args[0].x1 - args[0].x0);
        if (x.v === 'wx' || x.v === 'wy') { const p = args[0].getWorldPoint({ x: args[1], y: args[2] }); return x.v === 'wx' ? p.x : p.y; }
        if (!FN[x.v]) throw new Error('unknown function ' + x.v + ' in ' + src);
        return FN[x.v].apply(null, args);
      }
      if (x.v in consts) return consts[x.v];
      return lookup(x.v);
    }
    throw new Error('unexpected "' + x.v + '" in ' + src);
  }
  function unary() { return primary(); }
  function product() { let v = unary(); while (peek() && (peek().v === '*' || peek().v === '/')) { const o = take().v, r = unary(); v = o === '*' ? v * r : v / r; } return v; }
  function sum() { let v = product(); while (peek() && (peek().v === '+' || peek().v === '-')) { const o = take().v, r = product(); v = o === '+' ? v + r : v - r; } return v; }
  const v = sum(); if (i < t.length) throw new Error('unexpected "' + t[i].v + '" in ' + src); return v;
}
const isExpr = v => typeof v === 'string' && v[0] === '=';
const api = { evaluate, isExpr, surf };
root.CCExpr = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

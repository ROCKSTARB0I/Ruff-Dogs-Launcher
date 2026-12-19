'use strict';
// THE BOX — physics core. Verlet particles, distance constraints, joint limits + muscles, capsule collisions.
// World units are centimetres. y points down. The box interior is 0..W by 0..H; the floor is y = H.
window.BOX = window.BOX || {};
(() => {
const B = window.BOX;
const W = B.W = 1800, H = B.H = 820;
B.GRAV = 1300; B.LIMK = .8;
B.SUB = 4; B.DT = 1 / 60;
const h = B.h = B.DT / B.SUB, TAU = Math.PI * 2;
const world = B.world = { bodies: [], segs: [], time: 0, nid: 1, dirty: true };

const wrap = B.wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const clamp = B.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
B.lerp = (a, b, t) => a + (b - a) * t;
B.rand = (a, b) => a + Math.random() * (b - a);
B.pick = a => a[Math.random() * a.length | 0];
B.chance = p => Math.random() < p;

B.newBody = type => ({ id: world.nid++, type, parts: [], cons: [], segs: [], joints: [], musc: 0 });
B.addBody = b => { world.bodies.push(b); B.regroup(b); B.radii(b); world.dirty = true; return b; };
B.removeBody = b => {
  b.removed = true;
  const i = world.bodies.indexOf(b); if (i >= 0) world.bodies.splice(i, 1);
  world.dirty = true;
};

B.part = (b, x, y, m) => {
  const p = { x, y, px: x, py: y, vx: 0, vy: 0, m, im: 1 / m, r: 1, body: b, pin: null, gnd: 0, seg: null, fr: .5, bounce: 0, used: true };
  b.parts.push(p); return p;
};
B.con = (b, p, q, k = 1) => { const c = { a: p, b: q, len: Math.hypot(q.x - p.x, q.y - p.y), k, on: true }; b.cons.push(c); return c; };
B.seg = (b, p, q, ra, rb, kind, o) => {
  const s = Object.assign({ a: p, b: q, ra, rb, kind, body: b, group: 0, gone: false, mu: .5, hit: 0 }, o);
  b.segs.push(s); return s;
};
// wall radius of each particle = the widest live segment end on it
B.radii = b => {
  for (const p of b.parts) { p.r = 1; p.used = false; }
  for (const s of b.segs) if (!s.gone) {
    s.a.r = Math.max(s.a.r, s.ra); s.b.r = Math.max(s.b.r, s.rb); s.a.used = s.b.used = true;
  }
};
// connected pieces of a body (after a limb comes off, the pieces collide with each other)
B.regroup = b => {
  const par = new Map();
  const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  for (const p of b.parts) par.set(p, p);
  const uni = (x, y) => { x = find(x); y = find(y); if (x !== y) par.set(x, y); };
  for (const c of b.cons) if (c.on) uni(c.a, c.b);
  for (const s of b.segs) if (!s.gone) uni(s.a, s.b);
  const ids = new Map();
  for (const s of b.segs) { const r = find(s.a); if (!ids.has(r)) ids.set(r, ids.size); s.group = ids.get(r); }
  if (b.joints.length) { B.jointSides(b); B.pinSides(b); }
};
B.pin = (p, on) => {
  if (on && !p.pin) { p.pin = { x: p.x, y: p.y }; p.im0 = p.im; p.im = 0; }
  else if (!on && p.pin) { p.pin = null; p.im = p.im0; p.px = p.x; p.py = p.y; }
  if (p.body.joints.length) B.pinSides(p.body);
};

// ---------- constraints ----------
function solveCon(c) {
  const a = c.a, b = c.b, w = a.im + b.im; if (!w) return;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
  const k = (d - c.len) / (d * w) * c.k;
  a.x += dx * k * a.im; a.y += dy * k * a.im; b.x -= dx * k * b.im; b.y -= dy * k * b.im;
}
const relAng = j => wrap(Math.atan2(j.c.y - j.b.y, j.c.x - j.b.x) - Math.atan2(j.b.y - j.a.y, j.b.x - j.a.x) - j.off);
B.relAng = relAng;
function rotP(p, o, ang) {
  const cs = Math.cos(ang), sn = Math.sin(ang), dx = p.x - o.x, dy = p.y - o.y;
  p.x = o.x + dx * cs - dy * sn; p.y = o.y + dx * sn + dy * cs;
}
function rotJ(j, d) {
  const s = j.a.im + j.c.im; if (!s) return;
  rotP(j.c, j.b, d * j.c.im / s); rotP(j.a, j.b, -d * j.a.im / s);
}
// muscles move the limb without throwing it: the previous position turns with it, so little speed is added
function rotPrev(p, o, ang) {
  const cs = Math.cos(ang), sn = Math.sin(ang), dx = p.px - o.x, dy = p.py - o.y;
  p.px = o.x + dx * cs - dy * sn; p.py = o.y + dx * sn + dy * cs;
}
// turn everything on each side of a joint as one piece, split by weight.
// K is how much the previous position turns too: 0 = the correction becomes speed (limits), .8 = little speed (muscles)
const held = q => q.pin || q.anchor;
function rotSide(j, d, K, anch) {
  if (!j.A) return rotJ(j, d);
  let ma = j.mA, mc = j.mC;
  let pA = j.pinA, pC = j.pinC;
  if (anch) {   // feet planted on the ground hold their side still; a muscle never swings the whole body about a planted leg
    pA = pA || j.A.some(held); pC = pC || j.C.some(held);
    if (pC && !j.pinC) return;
  }
  if (pA) ma = 1e9; if (pC) mc = 1e9;
  if (ma >= 1e9 && mc >= 1e9) return;
  const dc = d * ma / (ma + mc), da = -d * mc / (ma + mc), o = j.b, ox = o.x, oy = o.y;
  const cc = Math.cos(dc), sc = Math.sin(dc), ca = Math.cos(da), sa = Math.sin(da);
  const pc = Math.cos(dc * K), ps = Math.sin(dc * K), pa = Math.cos(da * K), pb = Math.sin(da * K);
  // track how far the centre of mass moved, so it can be put back: a body can't push itself along
  let mx = 0, my = 0, mpx = 0, mpy = 0;
  for (const p of j.C) { let dx = p.x - ox, dy = p.y - oy; const nx = ox + dx * cc - dy * sc, ny = oy + dx * sc + dy * cc; mx += (nx - p.x) * p.m; my += (ny - p.y) * p.m; p.x = nx; p.y = ny;
    if (K) { dx = p.px - ox; dy = p.py - oy; const qx = ox + dx * pc - dy * ps, qy = oy + dx * ps + dy * pc; mpx += (qx - p.px) * p.m; mpy += (qy - p.py) * p.m; p.px = qx; p.py = qy; } }
  for (const p of j.A) { let dx = p.x - ox, dy = p.y - oy; const nx = ox + dx * ca - dy * sa, ny = oy + dx * sa + dy * ca; mx += (nx - p.x) * p.m; my += (ny - p.y) * p.m; p.x = nx; p.y = ny;
    if (K) { dx = p.px - ox; dy = p.py - oy; const qx = ox + dx * pa - dy * pb, qy = oy + dx * pb + dy * pa; mpx += (qx - p.px) * p.m; mpy += (qy - p.py) * p.m; p.px = qx; p.py = qy; } }
  if (pA || pC) return;
  const M = j.mAll; mx /= M; my /= M; mpx /= M; mpy /= M;
  for (const p of j.all) { p.x -= mx; p.y -= my; p.px -= mpx; p.py -= mpy; }
}
// which particles sit on each side of every joint (recomputed when a body comes apart)
B.jointSides = b => {
  const adj = new Map();
  for (const s of b.segs) if (!s.gone && s.a !== s.b) {
    if (!adj.has(s.a)) adj.set(s.a, []); if (!adj.has(s.b)) adj.set(s.b, []);
    adj.get(s.a).push(s.b); adj.get(s.b).push(s.a);
  }
  const reach = (start, block) => { const seen = new Set([start]), st = [start]; while (st.length) { const p = st.pop(); for (const q of adj.get(p) || []) if (q !== block && !seen.has(q)) { seen.add(q); st.push(q); } } return [...seen]; };
  for (const j of b.joints) {
    if (!j.on) { j.A = j.C = null; continue; }
    j.A = reach(j.a, j.b); j.C = reach(j.c, j.b);
    if (j.A.includes(j.c)) { j.A = j.C = null; continue; }   // a loop: leave it to the limits
    j.mA = j.A.reduce((m, p) => m + p.m, 0); j.mC = j.C.reduce((m, p) => m + p.m, 0);
    j.all = j.A.concat(j.C, [j.b]); j.mAll = j.mA + j.mC + j.b.m;
  }
};
B.pinSides = b => { for (const j of b.joints) if (j.A) { j.pinA = j.A.some(p => p.pin); j.pinC = j.C.some(p => p.pin); } };
function solveJoint(j) {
  const f = j.f, r = relAng(j) * f;
  if (r < j.min || r > j.max) {
    const d1 = wrap(j.min - r), d2 = wrap(j.max - r);
    rotSide(j, (Math.abs(d1) < Math.abs(d2) ? d1 : d2) * f * j.lim, B.LIMK);
  }
}
// muscles steer how fast a joint turns (not where it is), so they can never fling a limb
B.MKP = 14; B.MWMAX = 9; B.MG = 2.5;
function muscle(j, musc) {
  const f = j.f, a = j.a, b = j.b, c = j.c;
  const r = relAng(j) * f;
  const rp = wrap(Math.atan2(c.py - b.py, c.px - b.px) - Math.atan2(b.py - a.py, b.px - a.px) - j.off) * f;
  const w = wrap(r - rp) / h, cap = B.MWMAX * (.35 + .65 * Math.min(1, musc));
  const wt = clamp(wrap(j.t - r) * B.MKP, -cap, cap);
  const g = Math.min(.85, musc * j.k * B.MG);
  rotSide(j, (wt - w) * h * g * f, 0, true);
}

// ---------- segment / segment closest points (Ericson) ----------
let CS = 0, CT = 0;
function closest(p1x, p1y, q1x, q1y, p2x, p2y, q2x, q2y) {
  const d1x = q1x - p1x, d1y = q1y - p1y, d2x = q2x - p2x, d2y = q2y - p2y, rx = p1x - p2x, ry = p1y - p2y;
  const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
  let s, t;
  if (a <= 1e-6 && e <= 1e-6) { CS = CT = 0; return; }
  if (a <= 1e-6) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1y * ry;
    if (e <= 1e-6) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const bb = d1x * d2x + d1y * d2y, den = a * e - bb * bb;
      s = den > 1e-9 ? clamp((bb * f - c * e) / den, 0, 1) : 0;
      t = (bb * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((bb - c) / a, 0, 1); }
    }
  }
  CS = s; CT = t;
}

function segMass(s) { return s.a === s.b ? s.a.m : s.a.m + s.b.m; }
B.segMass = segMass;

function pair(A, C) {
  const a1 = A.a, b1 = A.b, a2 = C.a, b2 = C.b;
  closest(a1.x, a1.y, b1.x, b1.y, a2.x, a2.y, b2.x, b2.y);
  const s = CS, t = CT;
  const c1x = a1.x + (b1.x - a1.x) * s, c1y = a1.y + (b1.y - a1.y) * s;
  const c2x = a2.x + (b2.x - a2.x) * t, c2y = a2.y + (b2.y - a2.y) * t;
  const r1 = A.ra + (A.rb - A.ra) * s, r2 = C.ra + (C.rb - C.ra) * t, R = r1 + r2;
  const dx = c2x - c1x, dy = c2y - c1y, d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return;
  const d = Math.sqrt(d2);
  let nx, ny; if (d < 1e-6) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
  const pen = R - d;
  const one1 = a1 === b1, one2 = a2 === b2;
  const wa1 = one1 ? a1.im : (1 - s) * a1.im, wb1 = one1 ? 0 : s * b1.im;
  const wa2 = one2 ? a2.im : (1 - t) * a2.im, wb2 = one2 ? 0 : t * b2.im;
  const W1 = one1 ? a1.im : (1 - s) * (1 - s) * a1.im + s * s * b1.im;
  const W2 = one2 ? a2.im : (1 - t) * (1 - t) * a2.im + t * t * b2.im;
  const Wt = W1 + W2; if (Wt <= 0) return;
  const v1x = one1 ? a1.x - a1.px : (a1.x - a1.px) * (1 - s) + (b1.x - b1.px) * s;
  const v1y = one1 ? a1.y - a1.py : (a1.y - a1.py) * (1 - s) + (b1.y - b1.py) * s;
  const v2x = one2 ? a2.x - a2.px : (a2.x - a2.px) * (1 - t) + (b2.x - b2.px) * t;
  const v2y = one2 ? a2.y - a2.py : (a2.y - a2.py) * (1 - t) + (b2.y - b2.py) * t;
  const rvx = v2x - v1x, rvy = v2y - v1y, vn = rvx * nx + rvy * ny;
  const L = pen / Wt;
  a1.x -= nx * L * wa1; a1.y -= ny * L * wa1;
  if (!one1) { b1.x -= nx * L * wb1; b1.y -= ny * L * wb1; }
  a2.x += nx * L * wa2; a2.y += ny * L * wa2;
  if (!one2) { b2.x += nx * L * wb2; b2.y += ny * L * wb2; }
  // friction: cancel part of the sliding between the two contact points
  const tx = rvx - vn * nx, ty = rvy - vn * ny, F = A.mu * C.mu / Wt;
  a1.x += tx * F * wa1; a1.y += ty * F * wa1;
  if (!one1) { b1.x += tx * F * wb1; b1.y += ty * F * wb1; }
  a2.x -= tx * F * wa2; a2.y -= ty * F * wa2;
  if (!one2) { b2.x -= tx * F * wb2; b2.y -= ty * F * wb2; }
  // standing on something
  if (ny > .55) { if (!one1) { if (s < .7) a1.gnd = 8; if (s > .3) b1.gnd = 8; } else a1.gnd = 8; }
  else if (ny < -.55) { if (!one2) { if (t < .7) a2.gnd = 8; if (t > .3) b2.gnd = 8; } else a2.gnd = 8; }
  const iv1x = one1 ? a1.vx : a1.vx * (1 - s) + b1.vx * s, iv1y = one1 ? a1.vy : a1.vy * (1 - s) + b1.vy * s;
  const iv2x = one2 ? a2.vx : a2.vx * (1 - t) + b2.vx * t, iv2y = one2 ? a2.vy : a2.vy * (1 - t) + b2.vy * t;
  const ivn = (iv2x - iv1x) * nx + (iv2y - iv1y) * ny;
  const sp = Math.min(-vn, -ivn) / h, ts = Math.sqrt(tx * tx + ty * ty) / h;
  if ((sp > 200 || ts > 300) && B.onContact) B.onContact(A, C, sp, ts, c1x + nx * r1, c1y + ny * r1, nx, ny, s, t, rvx / h, rvy / h);
}

function collide() {
  const S = world.segs;
  for (let i = 0; i < S.length; i++) {
    const s = S[i], r = s.ra > s.rb ? s.ra : s.rb;
    s.x0 = (s.a.x < s.b.x ? s.a.x : s.b.x) - r; s.x1 = (s.a.x > s.b.x ? s.a.x : s.b.x) + r;
    s.y0 = (s.a.y < s.b.y ? s.a.y : s.b.y) - r; s.y1 = (s.a.y > s.b.y ? s.a.y : s.b.y) + r;
  }
  S.sort((u, v) => u.x0 - v.x0);
  for (let i = 0; i < S.length; i++) {
    const A = S[i];
    for (let j = i + 1; j < S.length; j++) {
      const C = S[j]; if (C.x0 > A.x1) break;
      if (C.y0 > A.y1 || C.y1 < A.y0) continue;
      if (A.body === C.body && A.group === C.group) continue;
      if (A.ghost || C.ghost) continue;
      if ((A.sinks && C.kind === 'flesh') || (C.sinks && A.kind === 'flesh')) continue;   // a running chainsaw goes in
      pair(A, C);
    }
  }
}

function integrate() {
  const g = B.GRAV * h * h;
  for (const b of world.bodies) for (const p of b.parts) {
    if (p.gnd) p.gnd--;
    if (p.pin || !p.used) continue;
    let vx = (p.x - p.px) * .9993, vy = (p.y - p.py) * .9993;
    const sp = vx * vx + vy * vy; if (sp > 1600) { const f = 40 / Math.sqrt(sp); vx *= f; vy *= f; }
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g;
    p.vx = vx; p.vy = vy + g;
  }
}

function walls() {
  for (const b of world.bodies) for (const p of b.parts) {
    if (p.pin || !p.used) continue;
    const r = p.r;
    if (p.y > H - r) {
      const v = Math.min(p.y - p.py, p.vy) / h; p.y = H - r; p.vy = 0;
      if (v > 250 && B.onWall) B.onWall(p, v, 0, -1);
      const vx = p.x - p.px; p.px = p.x - vx * (1 - p.fr);
      p.py = p.bounce && v > 120 ? p.y + v * h * p.bounce : p.y;
      p.gnd = 8;
    } else if (p.y < r) {
      const v = -Math.max(p.y - p.py, p.vy) / h; p.y = r; p.py = p.y; p.vy = 0;
      if (v > 250 && B.onWall) B.onWall(p, v, 0, 1);
    }
    if (p.x < r) {
      const v = -Math.max(p.x - p.px, p.vx) / h; p.x = r; p.vx = 0; p.px = p.bounce ? p.x - v * h * p.bounce : p.x;
      if (v > 250 && B.onWall) B.onWall(p, v, 1, 0);
    } else if (p.x > W - r) {
      const v = Math.min(p.x - p.px, p.vx) / h; p.x = W - r; p.vx = 0; p.px = p.bounce ? p.x + v * h * p.bounce : p.x;
      if (v > 250 && B.onWall) B.onWall(p, v, -1, 0);
    }
  }
}

function rebuild() {
  world.segs = [];
  for (const b of world.bodies) for (const s of b.segs) if (!s.gone) world.segs.push(s);
  world.dirty = false;
}
B.rebuild = rebuild;

B.step = () => {
  if (world.dirty) rebuild();
  for (const s of world.segs) s.hit = 0;
  for (let k = 0; k < B.SUB; k++) {
    integrate();
    if (B.preSolve) B.preSolve();
    for (let it = 0; it < 3; it++) for (const b of world.bodies) {
      for (const c of b.cons) if (c.on) solveCon(c);
      if (it === 0 && b.musc > 0) { const m = b.musc; for (const j of b.joints) if (j.on && j.s > 0) muscle(j, m * j.s); }
      if (it < 2) for (const j of b.joints) if (j.on) solveJoint(j);
    }
    collide();
    walls();
    for (const b of world.bodies) for (const c of b.cons) if (c.on) solveCon(c);
    for (const b of world.bodies) for (const p of b.parts) if (p.pin) { p.x = p.px = p.pin.x; p.y = p.py = p.pin.y; }
  }
  world.time += B.DT;
};

// ---------- queries ----------
B.raycast = (x, y, dx, dy, len, skip) => {
  const ex = x + dx * len, ey = y + dy * len, out = [];
  if (world.dirty) rebuild();
  for (const s of world.segs) {
    if (s.body === skip) continue;
    closest(x, y, ex, ey, s.a.x, s.a.y, s.b.x, s.b.y);
    const t = CS, u = CT;
    const cx = x + (ex - x) * t, cy = y + (ey - y) * t;
    const sx = s.a.x + (s.b.x - s.a.x) * u, sy = s.a.y + (s.b.y - s.a.y) * u;
    const r = s.ra + (s.rb - s.ra) * u, d = Math.hypot(cx - sx, cy - sy);
    if (d < r) {
      const half = Math.sqrt(r * r - d * d);
      out.push({ seg: s, dist: Math.max(0, t * len - half), chord: half * 2, u, off: d / r });
    }
  }
  out.sort((p, q) => p.dist - q.dist);
  return out;
};
B.rayWall = (x, y, dx, dy) => {
  let t = 1e9;
  if (dx > 1e-9) t = Math.min(t, (W - x) / dx); else if (dx < -1e-9) t = Math.min(t, -x / dx);
  if (dy > 1e-9) t = Math.min(t, (H - y) / dy); else if (dy < -1e-9) t = Math.min(t, -y / dy);
  return Math.max(0, t);
};
// the segment under a point (smallest distance outside its surface)
B.segAt = (x, y, pad = 6, filter) => {
  if (world.dirty) rebuild();
  let best = null, bd = pad;
  for (const s of world.segs) {
    if (filter && !filter(s)) continue;
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, L2 = dx * dx + dy * dy;
    const u = L2 > 1e-6 ? clamp(((x - s.a.x) * dx + (y - s.a.y) * dy) / L2, 0, 1) : 0;
    const r = s.ra + (s.rb - s.ra) * u;
    const d = Math.hypot(x - s.a.x - dx * u, y - s.a.y - dy * u) - r;
    // prefer things drawn on top: items over people, near limbs over far ones
    const bias = (s.body.type === 'prop' ? -3 : 0) + (s.side === -1 ? 1.5 : 0);
    if (d + bias < bd) { bd = d + bias; best = { seg: s, u, d }; }
  }
  return best;
};
})();

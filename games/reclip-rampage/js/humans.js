// Procedurally sculpted, skinned humans. One continuous skinned surface per body:
// torso shell, limb tubes that bend at the joints, sculpted head with eyes and
// hair, mitts and shoes. Outfits are painted into vertex colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const col = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------- skeleton
const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));

function jointLayout(p) {
  const s = p.build, f = p.female ? 1 : 0;
  const sh = 0.185 * s * (f ? 0.9 : 1);
  const hipW = 0.092 * (f ? 1.08 : 1) * Math.sqrt(s);
  return {
    hips: V(0, 0.96, 0), spine: V(0, 1.08, 0), chest: V(0, 1.28, 0), neck: V(0, 1.5, 0), head: V(0, 1.6, 0),
    shoulderL: V(sh, 1.445, -0.01), elbowL: V(sh + 0.03, 1.175, -0.03), wristL: V(sh + 0.05, 0.93, -0.005),
    shoulderR: V(-sh, 1.445, -0.01), elbowR: V(-sh - 0.03, 1.175, -0.03), wristR: V(-sh - 0.05, 0.93, -0.005),
    hipL: V(hipW, 0.94, 0), kneeL: V(hipW + 0.006, 0.52, 0.012), ankleL: V(hipW + 0.008, 0.095, -0.01),
    hipR: V(-hipW, 0.94, 0), kneeR: V(-hipW - 0.006, 0.52, 0.012), ankleR: V(-hipW - 0.008, 0.095, -0.01),
  };
}

function buildSkeleton(J) {
  const b = {};
  for (const n of BONES) { b[n] = new THREE.Bone(); b[n].name = n; }
  const place = (child, parent, pos, parentPos) => { b[parent].add(b[child]); b[child].position.copy(pos).sub(parentPos); };
  const O = V(0, 0, 0);
  place('hips', 'root', J.hips, O);
  place('spine', 'hips', J.spine, J.hips);
  place('chest', 'spine', J.chest, J.spine);
  place('neck', 'chest', J.neck, J.chest);
  place('head', 'neck', J.head, J.neck);
  for (const s of ['L', 'R']) {
    place('upperArm' + s, 'chest', J['shoulder' + s], J.chest);
    place('foreArm' + s, 'upperArm' + s, J['elbow' + s], J['shoulder' + s]);
    place('hand' + s, 'foreArm' + s, J['wrist' + s], J['elbow' + s]);
    place('thigh' + s, 'hips', J['hip' + s], J.hips);
    place('shin' + s, 'thigh' + s, J['knee' + s], J['hip' + s]);
    place('foot' + s, 'shin' + s, J['ankle' + s], J['knee' + s]);
    b['upperArm' + s].rotation.order = 'YXZ';
    b['foreArm' + s].rotation.order = 'YXZ';
  }
  return b;
}

// ---------------------------------------------------------------- geometry parts
class Part {
  constructor() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; }
  vert(p, c, weights) {
    this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b);
    const w = weights.slice(0, 4); while (w.length < 4) w.push([0, 0]);
    let tot = w.reduce((a, q) => a + q[1], 0) || 1;
    for (const q of w) { this.si.push(q[0]); this.sw.push(q[1] / tot); }
    return this.pos.length / 3 - 1;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

// A tube swept along a polyline. shape(s,u) -> {rx,rz,ox,oz}, paint(s,ang,local) -> Color,
// weigh(s) -> [[bone,w]...]. s is arclength 0..L.
function sweep(points, sides, step, shape, paint, weigh, { capA = true, capB = true, side = V(1, 0, 0) } = {}) {
  const P = new Part();
  const segL = []; let L = 0;
  for (let i = 1; i < points.length; i++) { const d = points[i].distanceTo(points[i - 1]); segL.push(d); L += d; }
  const rings = Math.max(3, Math.ceil(L / step));
  const at = (s) => {
    let acc = 0;
    for (let i = 0; i < segL.length; i++) {
      if (s <= acc + segL[i] || i === segL.length - 1) {
        const t = (s - acc) / segL[i];
        return { p: points[i].clone().lerp(points[i + 1], Math.min(1, Math.max(0, t))), i };
      }
      acc += segL[i];
    }
  };
  const tangent = (s) => {
    const e = 0.03;
    const a = at(Math.max(0, s - e)).p, b = at(Math.min(L, s + e)).p;
    return b.sub(a).normalize();
  };
  const ringStart = [];
  for (let r = 0; r <= rings; r++) {
    const s = (r / rings) * L;
    const c = at(s).p, t = tangent(s);
    const ax = side.clone().sub(t.clone().multiplyScalar(side.dot(t))).normalize();
    const az = new THREE.Vector3().crossVectors(ax, t).normalize();
    const sh = shape(s / L, s);
    const w = weigh(s, L);
    ringStart.push(P.pos.length / 3);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ex = sh.pow ? Math.sign(ca) * Math.pow(Math.abs(ca), sh.pow) : ca;
      const ez = sh.pow ? Math.sign(sa) * Math.pow(Math.abs(sa), sh.pow) : sa;
      let rz = sh.rz; if (sh.front && sa > 0) rz += sh.front(ca, sa);
      const p = c.clone().addScaledVector(ax, ex * sh.rx + (sh.ox || 0)).addScaledVector(az, ez * rz + (sh.oz || 0));
      P.vert(p, paint(s / L, a, p), w);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k < sides; k++) {
      const a = ringStart[r] + k, b = ringStart[r] + (k + 1) % sides;
      const c = ringStart[r + 1] + k, d = ringStart[r + 1] + (k + 1) % sides;
      P.idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (r, flip) => {
    const ctr = new THREE.Vector3(); for (let k = 0; k < sides; k++) { const i = ringStart[r] + k; ctr.x += P.pos[i * 3]; ctr.y += P.pos[i * 3 + 1]; ctr.z += P.pos[i * 3 + 2]; }
    ctr.multiplyScalar(1 / sides);
    const i0 = ringStart[r];
    const cc = new THREE.Color(P.col[i0 * 3], P.col[i0 * 3 + 1], P.col[i0 * 3 + 2]);
    const wts = []; for (let q = 0; q < 4; q++) wts.push([P.si[i0 * 4 + q], P.sw[i0 * 4 + q]]);
    const m = P.vert(ctr, cc, wts);
    for (let k = 0; k < sides; k++) {
      const a = ringStart[r] + k, b = ringStart[r] + (k + 1) % sides;
      if (flip) P.idx.push(m, b, a); else P.idx.push(m, a, b);
    }
  };
  if (capA) cap(0, false);
  if (capB) cap(rings, true);
  return P.geometry();
}

// A sculpted blob: sphere warped by fn(dir) -> radius vector, painted by paint(dir).
function blob(center, wSeg, hSeg, warp, paint, weights, dense = 0, denseV = 0) {
  const P = new Part();
  const rows = [];
  for (let j = 0; j <= hSeg; j++) {
    const v = j / hSeg, th = v * Math.PI + denseV * Math.sin(2 * Math.PI * v) / 2;
    const row = [];
    for (let i = 0; i <= wSeg; i++) {
      const u = i / wSeg, ph = u * Math.PI * 2 - dense * Math.sin(2 * Math.PI * u);
      const n = V(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
      const p = warp(n).add(center);
      row.push(P.vert(p, paint(n, p), typeof weights === 'function' ? weights(n, p) : weights));
    }
    rows.push(row);
  }
  for (let j = 0; j < hSeg; j++) for (let i = 0; i < wSeg; i++) {
    const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1];
    P.idx.push(a, c, b, b, c, d);
  }
  return P.geometry();
}

const gauss = (x, y, sx, sy) => Math.exp(-((x * x) / (sx * sx) + (y * y) / (sy * sy)));

// ---------------------------------------------------------------- outfits
export const SKIN = { pale: 0xe8c3a6, light: 0xd9a682, tan: 0xb9805a, brown: 0x8a5537, dark: 0x5a3622 };

function defaults(p) {
  return Object.assign({
    seed: 1, build: 1, height: 1, female: false,
    skin: SKIN.light, hair: 0x2a1c12, hairStyle: 'short', beard: 0,
    top: 'tshirt', topColor: 0x3d4a5c, top2: 0xffffff, pants: 'jeans', pantsColor: 0x2b3a55, shoes: 0x1a1a1a,
    mask: null, glasses: false, hat: null, hatColor: 0x222222, eyes: 0x3b2716, badge: false,
  }, p);
}

function paintTorso(p) {
  const skin = col(p.skin), top = col(p.topColor), t2 = col(p.top2), belt = col(0x151210);
  const darker = top.clone().multiplyScalar(0.72);
  return (_t, a, pt) => {
    const y = pt.y, x = pt.x, front = Math.cos(a - Math.PI / 2); // sin(a) > 0 is front (z+)
    const fz = Math.sin(a);
    if (p.top === 'shirtless') {
      // abs + pecs shading
      const c = skin.clone();
      if (fz > 0.3 && y < 1.25 && y > 1.0) { const row = Math.abs(Math.sin((y - 1.0) * 38)); c.multiplyScalar(0.92 + 0.08 * row); }
      if (y < 0.985) return y > 0.945 ? belt : col(p.pantsColor);
      return c;
    }
    if (y < 0.985 && !(p.top === 'dress' || p.top === 'coat')) return y > 0.945 ? belt : col(p.pantsColor);
    let c = top.clone();
    if (p.top === 'tank') {
      if (y > 1.4 && Math.abs(x) > 0.08) c = skin.clone();
      if (y > 1.38 && fz > 0.4 && Math.abs(x) < 0.07 && y > 1.43) c = skin.clone();
    } else if (p.top === 'suit') {
      if (fz > 0.55 && Math.abs(x) < 0.06 + (y - 1.1) * 0.25 && y > 1.12) c = t2.clone();
      if (fz > 0.6 && Math.abs(x) < 0.018 && y > 1.1 && y < 1.47) c = col(p.tie || 0x8a1020);
    } else if (p.top === 'shirt') { // office shirt: button placket, open collar, loosened tie
      if (fz > 0.62 && Math.abs(x - 0.004) < 0.006 && y > 1.0) c = top.clone().multiplyScalar(0.86);
      if (fz > 0.62 && Math.abs(x) < 0.004 && Math.abs(((y * 40) % 1) - 0.5) < 0.08 && y > 1.0 && y < 1.4) c = col(0xf4f4f4).multiplyScalar(0.7);
      if (p.tie && fz > 0.6 && Math.abs(x - 0.012 - (1.42 - y) * 0.03) < 0.019 + (1.4 - y) * 0.02 && y > 1.06 && y < 1.4) c = col(p.tie);
      if (y > 1.43 && fz > 0.45 && Math.abs(x) < 0.03 + (y - 1.43) * 0.6) c = skin.clone();
      if (y > 1.38 && y < 1.47 && fz > 0.3 && Math.abs(x) > 0.035 && Math.abs(x) < 0.08) c = top.clone().multiplyScalar(1.05); // collar points
      if (y > 0.985 && y < 1.03) c.multiplyScalar(0.85); // tucked in
    } else if (p.top === 'jacket') {
      if (fz > 0.6 && Math.abs(x) < 0.07) c = t2.clone();
      else if (y > 1.43 && fz > 0.2) c = darker;
    } else if (p.top === 'hoodie') {
      if (fz > 0.5 && y > 1.03 && y < 1.15 && Math.abs(x) < 0.1) c = darker;
      if (y > 1.47) c = darker;
    } else if (p.top === 'vest') {
      if (fz > 0.55 && Math.abs(x) < 0.05 + (y - 1.0) * 0.12) c = t2.clone();
    } else if (p.top === 'apron') {
      if (fz > 0.35 && y < 1.4) c = col(0x5b3a22);
    } else if (p.top === 'police') {
      if (fz > 0.6 && x > 0.06 && x < 0.1 && y > 1.32 && y < 1.37) c = col(0xd7b44a);
      if (y < 1.0) c = belt;
    } else if (p.top === 'dress') {
      if (y > 1.43 && Math.abs(x) > 0.06) c = skin.clone();
    } else if (p.top === 'rags') {
      const n = Math.sin(x * 61 + y * 37) * Math.sin(y * 23 - x * 17);
      c.multiplyScalar(0.8 + 0.25 * n);
    }
    if (p.top !== 'suit' && p.top !== 'dress' && p.top !== 'tank' && p.top !== 'shirt' && y > 1.47 && fz > 0.5 && Math.abs(x) < 0.05) c = skin.clone();
    return c;
  };
}

function paintArm(p) {
  const skin = col(p.skin), top = col(p.topColor);
  return (t) => {
    const sleeve = { tshirt: 0.3, police: 0.33, tank: 0, shirtless: 0, dress: 0.05, rags: 0.85, shirt: 0.62 }[p.top];
    const s = sleeve === undefined ? 0.93 : sleeve;
    if (t < s) return (p.top === 'rags') ? top.clone().multiplyScalar(0.85) : top;
    if (s > 0.9 && t < 0.97) return top.clone().multiplyScalar(0.8); // cuff
    return skin;
  };
}

function paintLeg(p) {
  const skin = col(p.skin), pants = col(p.pantsColor), shoe = col(p.shoes);
  return (t, a, pt) => {
    if (p.pants === 'shorts' && t > 0.38) return skin;
    if (p.pants === 'skirt' && t > 0.2) return skin;
    if (pt.y < 0.13) return shoe;
    if (p.pants === 'jeans') { const c = pants.clone(); if (Math.abs(Math.sin(a)) > 0.97) c.multiplyScalar(1.15); return c; }
    return pants;
  };
}

function headPaint(p) {
  const skin = col(p.skin), lip = col(p.skin).lerp(col(0x9a3b3b), 0.45), brow = col(p.hair).lerp(col(0x000000), 0.3);
  const stub = col(p.skin).lerp(col(0x2a2520), 0.35 * p.beard);
  const mask = p.mask ? col(p.mask) : null;
  return (n) => {
    const { x, y, z } = n;
    if (mask) {
      const eyeHole = z > 0.55 && Math.abs(y - 0.06) < 0.11 && Math.abs(x) < 0.55;
      if (!eyeHole) { const c = mask.clone(); const k = Math.sin(y * 40) * 0.04; return c.multiplyScalar(0.95 + k); }
    }
    if (p.glasses && z > 0.6 && Math.abs(y - 0.06) < 0.085 && Math.abs(x) < 0.62) return col(0x050507);
    if (z > 0.55 && y > 0.17 && y < 0.25 && Math.abs(x) > 0.1 && Math.abs(x) < 0.5) return brow;
    if (z > 0.8 && Math.abs(y + 0.42) < 0.05 && Math.abs(x) < 0.2) return lip;
    if (p.beard > 0 && y < -0.18 && z > -0.2) return stub;
    const c = skin.clone();
    // cheek warmth
    if (z > 0.5 && Math.abs(x) > 0.3 && y < 0 && y > -0.35) c.lerp(col(0xd06a5a), 0.08);
    return c;
  };
}

function headWarp(p, R) {
  const f = p.female ? 1 : 0;
  return (n) => {
    let { x, y, z } = n;
    let r = 1;
    // skull + jaw
    if (y < -0.15) { const k = sstep(-0.15, -1, y); x *= 1 - 0.28 * k * (f ? 1.15 : 1); z = z * (1 - 0.1 * k) + 0.06 * k * Math.max(0, z); }
    if (z < 0) r *= 1.04;
    // nose
    if (z > 0) r += 0.17 * gauss(x, y + 0.12, 0.11, 0.2) * Math.pow(z, 4) * (f ? 0.75 : 1);
    // brow ridge
    if (z > 0) r += 0.05 * gauss(0, y - 0.2, 1, 0.07) * Math.pow(Math.max(0, z), 3) * (f ? 0.5 : 1);
    // eye sockets
    r -= 0.05 * (gauss(x - 0.33, y - 0.05, 0.14, 0.1) + gauss(x + 0.33, y - 0.05, 0.14, 0.1)) * Math.max(0, z);
    // cheekbones
    r += 0.03 * (gauss(x - 0.55, y + 0.1, 0.18, 0.16) + gauss(x + 0.55, y + 0.1, 0.18, 0.16)) * Math.max(0, z);
    // lips
    if (z > 0) r += 0.035 * gauss(x, y + 0.42, 0.18, 0.05) * Math.pow(z, 5);
    // ears
    r += 0.12 * (gauss(x - 1, y, 0.13, 0.22) + gauss(x + 1, y, 0.13, 0.22)) * (1 - Math.abs(z));
    return V(x * 0.84 * r, y * 1.13 * r, z * 1.0 * r).multiplyScalar(R);
  };
}

function hairMask(style, n) {
  const { x, y, z } = n;
  switch (style) {
    case 'bald': return 0;
    case 'buzz': return (y > 0.15 + 0.35 * Math.max(0, z) && Math.abs(x) < 0.97) ? 1 : (z < -0.2 && y > -0.25 ? 1 : 0);
    case 'short': return (y > 0.3 + 0.25 * Math.max(0, z) || (z < 0.1 && y > -0.3 && Math.abs(x) < 0.97)) ? 1 : 0;
    case 'long': return (y > 0.32 + 0.2 * Math.max(0, z) || (z < 0.35 && Math.abs(x) > 0.15) || z < 0) ? 1 : 0;
    case 'bun': return (y > 0.3 + 0.25 * Math.max(0, z) || (z < 0.1 && y > -0.2)) ? 1 : 0;
    case 'beanie': return y > 0.22 ? 1 : 0;
    case 'helmet': return !(z > 0.45 && y < 0.45 && y > -0.6 && Math.abs(x) < 0.75) ? 1 : 0;
    case 'cap': return y > 0.25 ? 1 : 0;
    default: return 0;
  }
}

// ---------------------------------------------------------------- body builder

// ---------------------------------------------------------------- close-up head (dialog portraits)
const JAW = BONES.length; // extra bone index, hi-res only
const EYE_N = { x: 0.484, y: 0.074 };
function almond(n) {
  const dx = Math.abs(n.x) - EYE_N.x, dy = n.y - EYE_N.y + 0.12 * dx;
  const w = 0.19, h = 0.092 * (1 - 0.4 * Math.min(1, Math.abs(dx) / w) ** 2);
  return Math.sqrt((dx / w) ** 2 + (dy / h) ** 2);
}
const MOUTH_Y = -0.425;
function jawWeights(n) {
  const front = sstep(-0.2, 0.3, n.z);
  const ax = Math.abs(n.x);
  const mouth = sstep(0.27, 0.19, ax) * sstep(0.55, 0.75, n.z);
  const hard = n.y < MOUTH_Y ? 1 : 0;
  const soft = sstep(-0.36, -0.66, n.y) * (0.35 + 0.65 * front);
  const w = mouth * hard + (1 - mouth) * soft;
  return [[BI.head, 1 - w + 1e-4], [JAW, w]];
}
function headWarpHi(p, R) {
  const f = p.female ? 1 : 0, base = headWarp(p, R);
  return (n) => {
    let { x, y, z } = n; const zf = Math.max(0, z), ax = Math.abs(x);
    let r = 1;
    if (y < -0.15) { const k = sstep(-0.15, -1, y); x *= 1 - 0.17 * k * (f ? 1.3 : 1); z = z * (1 - 0.1 * k) + 0.06 * k * zf; }
    if (z < 0) r *= 1.04;
    r += 0.035 * gauss(ax - 0.72, y + 0.55, 0.2, 0.16) * (1 - f * 0.6); // jaw angle
    // nose: bridge, tip bulb, wings, underside
    r += 0.065 * gauss(x, 0, 0.075, 1) * sstep(0.2, 0.0, y) * sstep(-0.3, -0.12, y) * zf ** 6 * (f ? 0.7 : 1);
    r += 0.15 * gauss(x, y + 0.2, 0.1, 0.085) * zf ** 5 * (f ? 0.75 : 1);
    r += 0.07 * (gauss(x - 0.12, y + 0.235, 0.06, 0.05) + gauss(x + 0.12, y + 0.235, 0.06, 0.05)) * zf ** 4;
    r -= 0.035 * gauss(x, y + 0.3, 0.13, 0.03) * zf ** 6;
    // brow ridge + glabella
    r += 0.055 * gauss(0, y - 0.22, 1, 0.07) * gauss(ax - 0.35, 0, 0.45, 1) * zf ** 3 * (f ? 0.45 : 1);
    // broad socket
    r -= 0.045 * gauss(ax - EYE_N.x, y - EYE_N.y, 0.24, 0.16) * zf;
    // the eye opening is carved away; the eyeball and lid shells fill it
    const e = almond(n);
    r -= 0.18 * sstep(1.05, 0.8, e) * zf;
    // upper lid fold and lower lid
    r += 0.022 * gauss(ax - EYE_N.x + 0.01, y - EYE_N.y - 0.105, 0.17, 0.035) * zf;
    r += 0.012 * gauss(ax - EYE_N.x, y - EYE_N.y + 0.11, 0.15, 0.03) * zf;
    // cheekbones + cheeks
    r += 0.035 * gauss(ax - 0.58, y + 0.1, 0.2, 0.15) * zf;
    r += 0.02 * gauss(ax - 0.42, y + 0.4, 0.2, 0.2) * zf * (f ? 1.3 : 1);
    // nasolabial fold
    r -= 0.012 * gauss(ax - 0.25 - (y + 0.3) * -0.35, 0, 0.03, 1) * sstep(-0.15, -0.3, y) * sstep(-0.62, -0.45, y) * zf ** 3;
    // philtrum, lips, mouth line, chin
    r -= 0.008 * gauss(x, y + 0.34, 0.03, 0.04) * zf ** 6;
    r += 0.05 * gauss(x, y + 0.39, 0.2 * (1 - 0.6 * ((y + 0.39) / 0.05) ** 2), 0.035) * zf ** 6 * (f ? 1.25 : 1);
    r += 0.05 * gauss(x, y + 0.465, 0.18, 0.04) * zf ** 6 * (f ? 1.25 : 1);
    r -= 0.022 * gauss(x, y - MOUTH_Y, 0.22, 0.012) * zf ** 6;
    r -= 0.012 * gauss(x, y + 0.55, 0.14, 0.035) * zf ** 6;
    r += 0.045 * gauss(x, y + 0.75, 0.2, 0.1) * zf ** 4 * (f ? 0.6 : 1);
    // ears
    r += 0.12 * (gauss(x - 1, y, 0.13, 0.22) + gauss(x + 1, y, 0.13, 0.22)) * (1 - Math.abs(z));
    return V(x * 0.84 * r, y * 1.13 * r, z * 1.0 * r).multiplyScalar(R);
  };
}
function hnoise(x, y, z) { return Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 0.5 + Math.sin(x * 269.5 + y * 183.3 - z * 246.1) * 0.5; }
function headPaintHi(p) {
  const skin = col(p.skin), lipC = col(p.skin).lerp(col(p.female ? 0xa8424a : 0x9a4f4a), p.female ? 0.6 : 0.42);
  const brow = col(p.hair).lerp(col(0x000000), 0.35), redden = col(0xc85a50), stub = col(0x2a2420);
  const mask = p.mask ? col(p.mask) : null;
  return (n) => {
    const { x, y, z } = n; const zf = Math.max(0, z), ax = Math.abs(x);
    if (mask && !(almond(n) < 1.6)) { const c = mask.clone(); return c.multiplyScalar(0.93 + Math.sin(y * 90) * 0.03 + Math.sin(x * 140) * 0.02); }
    const c = skin.clone();
    // pores / mottling
    c.multiplyScalar(0.96 + 0.05 * hnoise(x * 3, y * 3, z * 3) + 0.025 * hnoise(x * 11, y * 11, z));
    // warmth: nose, cheeks, ears, chin
    c.lerp(redden, 0.16 * gauss(x, y + 0.2, 0.14, 0.12) * zf + 0.12 * gauss(ax - 0.5, y + 0.2, 0.22, 0.18) * zf + 0.18 * gauss(ax - 1, y, 0.2, 0.3) + 0.06 * gauss(x, y + 0.72, 0.2, 0.12) * zf);
    // socket shadow and under-eye
    c.multiplyScalar(1 - 0.12 * gauss(ax - EYE_N.x, y - EYE_N.y, 0.22, 0.14) * zf);
    c.lerp(col(0x6a4a5a), 0.08 * gauss(ax - EYE_N.x, y - EYE_N.y + 0.12, 0.15, 0.04) * zf);
    // inner eye region (only visible at the corners)
    const e = almond(n);
    if (e < 1.05) c.lerp(col(0x7a2e2e), sstep(1.05, 0.85, e));
    // lash line on the rim
    c.lerp(col(0x150d0a), 0.85 * gauss(e - 1.02, 0, 0.09, 1) * (y > EYE_N.y - 0.12 * (ax - EYE_N.x) ? 1 : 0.35) * zf);
    // brows: arched band with hair strokes
    const by = EYE_N.y + 0.165 + 0.04 * Math.cos((ax - 0.47) * 4.5) - 0.02;
    const bm = gauss(0, y - by, 1, 0.035 * (1.2 - (ax - 0.2))) * sstep(0.17, 0.24, ax) * sstep(0.78, 0.68, ax) * zf;
    c.lerp(brow, Math.min(1, bm * (p.female ? 0.75 : 0.95) * (0.8 + 0.2 * hnoise(ax * 9, y * 9, 1))));
    // lips
    const lm = gauss(x, y + 0.39, 0.21, 0.04) + gauss(x, y + 0.465, 0.19, 0.045);
    c.lerp(lipC, Math.min(1, lm * 1.1) * zf);
    // mouth line (also lines the gap when the jaw opens)
    c.lerp(col(0x2a0d0d), 0.9 * gauss(x, y - MOUTH_Y, 0.21, 0.011) * zf);
    // nostrils
    c.lerp(col(0x2a1410), 0.7 * (gauss(x - 0.075, y + 0.29, 0.035, 0.02) + gauss(x + 0.075, y + 0.29, 0.035, 0.02)) * zf);
    // stubble / beard
    if (p.beard > 0) {
      const bz = sstep(-0.2, -0.32, y) * (1 - 0.8 * lm) * sstep(1.05, 0.8, ax) * (z > -0.3 ? 1 : 0);
      c.lerp(stub, bz * p.beard * (0.35 + 0.25 * hnoise(x * 40, y * 40, z * 40)));
    }
    return c;
  };
}
export function eyeTexture(irisHex) {
  const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), img = x.createImageData(W, H), d = img.data;
  const iris = col(irisHex), rim = iris.clone().multiplyScalar(0.35);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = j / H * 180; // degrees from the front pole
    const ang = i / W * Math.PI * 2;
    let c;
    if (a < 13) c = col(0x030303);
    else if (a < 34) {
      const t = (a - 13) / 21;
      const fib = 0.75 + 0.35 * Math.sin(ang * 90 + Math.sin(ang * 13) * 3) * Math.sin(ang * 37);
      c = iris.clone().multiplyScalar(fib * (1.25 - 0.4 * t));
      c.lerp(col(0xd8b070), 0.18 * Math.max(0, 1 - t * 3)); // collarette
      c.lerp(rim, sstep(0.75, 1, t));
    } else {
      const t = (a - 34) / 146;
      c = col(0xf1ebe2).lerp(col(0xe8c8bc), sstep(0.15, 0.6, t));
      const vein = Math.max(0, Math.sin(ang * 23 + a * 0.2)) ** 40 * sstep(0.1, 0.5, t);
      c.lerp(col(0xb04040), vein * 0.4);
    }
    const k = (j * W + i) * 4; d[k] = c.r * 255; d[k + 1] = c.g * 255; d[k + 2] = c.b * 255; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function lidGeometry(R, upper, skinHex) {
  const g = upper ? new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, 0, 1.08) : new THREE.SphereGeometry(R, 40, 10, 0, Math.PI * 2, Math.PI - 0.92, 0.92);
  const pos = g.attributes.position, cs = [], skin = col(skinHex);
  for (let i = 0; i < pos.count; i++) {
    const th = Math.acos(Math.max(-1, Math.min(1, pos.getY(i) / R)));
    const edge = upper ? sstep(0.8, 1.08, th) : sstep(Math.PI - 0.7, Math.PI - 0.92, th);
    const c = skin.clone().multiplyScalar(0.95).lerp(col(upper ? 0x120a08 : 0x5a3a34), edge * (upper ? 0.9 : 0.5));
    cs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  return g;
}


// Close-up headwear: real thickness, knit/panel detail, a curved brim, hair peeking out underneath.
function hatHi(p, headC, HW) {
  const out = [], hc = col(p.hatColor), hairC = col(p.hair), st = p.hairStyle;
  const W = [[BI.head, 1]];
  // hair under the hat edge (sides and back)
  if (st !== 'helmet') out.push(blob(headC, 120, 90, (n) => {
    const m = sstep(0.32, 0.22, n.y) * sstep(-0.32, -0.2, n.y) * sstep(-0.05, -0.3, n.z);
    return HW(n).multiplyScalar(0.9 + 0.13 * m);
  }, (n) => hairC.clone().multiplyScalar(0.8 + 0.12 * Math.sin(Math.atan2(n.x, n.z) * 40 + n.y * 6)), W, 0.4, 0.3));
  if (st === 'beanie') {
    const edge = 0.2;
    out.push(blob(headC, 160, 110, (n) => {
      if (n.y < edge) return HW(n).multiplyScalar(0.9);
      const a = Math.atan2(n.x, n.z);
      const cuff = n.y < edge + 0.24;
      const rib = Math.pow(Math.abs(Math.sin(a * (cuff ? 40 : 30))), 0.6);
      let k = 1.1 + (cuff ? 0.022 : 0.004) + rib * (cuff ? 0.006 : 0.004) + (cuff ? 0 : 0.0012 * Math.cos(n.y * 260));
      if (cuff && n.y > edge + 0.2) k += 0.006 * Math.sin((n.y - edge - 0.2) / 0.04 * Math.PI); // fold lip
      const v = HW(n).multiplyScalar(k);
      v.y += 0.014 * Math.max(0, n.y - 0.6) * 2; // slouch at the crown
      return v;
    }, (n) => {
      const a = Math.atan2(n.x, n.z), cuff = n.y < edge + 0.24;
      const rib = Math.pow(Math.abs(Math.sin(a * (cuff ? 40 : 30))), 0.6);
      return hc.clone().multiplyScalar(0.78 + 0.2 * rib + 0.04 * hnoise(n.x * 30, n.y * 30, n.z * 30) - (cuff && n.y > edge + 0.215 ? 0.1 : 0));
    }, W, 0.3, 0.2));
  } else if (st === 'cap') {
    const edge = 0.26;
    out.push(blob(headC, 160, 110, (n) => {
      if (n.y < edge) return HW(n).multiplyScalar(0.9);
      const v = HW(n).multiplyScalar(1.085);
      v.y += 0.008 * Math.max(0, n.z) * Math.max(0, n.y - 0.3); // structured front panel
      return v;
    }, (n) => {
      const a = Math.atan2(n.x, n.z);
      const seam = Math.pow(Math.abs(Math.cos(a * 3)), 60) * sstep(0.3, 0.5, n.y);
      const c = hc.clone().multiplyScalar(0.9 + 0.05 * hnoise(n.x * 50, n.y * 50, n.z * 50) - 0.25 * seam);
      if (n.y < edge + 0.04) c.multiplyScalar(0.8); // sweatband edge
      return c;
    }, W, 0.3, 0.2));
    // top button
    const btn = new THREE.SphereGeometry(0.008, 12, 8); btn.scale(1, 0.5, 1);
    const top = HW(V(0, 1, 0)).multiplyScalar(1.085).add(headC);
    btn.translate(top.x, top.y + 0.001, top.z); paintRigid(btn, hc.clone().multiplyScalar(0.85), BI.head); out.push(btn);
    // curved brim with thickness
    const n0 = V(0, edge, Math.sqrt(1 - edge * edge));
    const base = HW(n0).multiplyScalar(1.07).add(headC);
    const R0 = base.z - headC.z, A = 0.92, NU = 36, NV = 8, th = 0.006;
    const pos = [], cols = [], si = [], sw = [], idx = [];
    const under = col(0x2a2e26);
    const pt = (u, v, side) => {
      const a = (u * 2 - 1) * A;
      const reach = 0.072 * Math.sqrt(Math.max(0, 1 - (a / A) ** 2)) + 0.004;
      const r = R0 + reach * v;
      const x = Math.sin(a) * r * 0.86, z = Math.cos(a) * r;
      const y = base.y - 0.004 - 0.014 * v * v - 0.012 * (a / A) ** 2 * v + side * th;
      return [x, y, z + headC.z];
    };
    const verts = [];
    for (const side of [1, 0]) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const [x, y, z] = pt(i / NU, j / NV, side); pos.push(x, y, z);
      const c = side ? hc.clone().multiplyScalar(0.92) : under; cols.push(c.r, c.g, c.b); si.push(BI.head, 0, 0, 0); sw.push(1, 0, 0, 0);
    }
    const id = (side, i, j) => (side ? 0 : (NV + 1) * (NU + 1)) + j * (NU + 1) + i;
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = id(1, i, j), b = id(1, i + 1, j), c = id(1, i, j + 1), d = id(1, i + 1, j + 1);
      idx.push(a, b, c, b, d, c);
      const a2 = id(0, i, j), b2 = id(0, i + 1, j), c2 = id(0, i, j + 1), d2 = id(0, i + 1, j + 1);
      idx.push(a2, c2, b2, b2, c2, d2);
    }
    for (let i = 0; i < NU; i++) { // outer rim
      const a = id(1, i, NV), b = id(1, i + 1, NV), c = id(0, i, NV), d = id(0, i + 1, NV);
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(idx); g.computeVertexNormals(); out.push(g);
  } else if (st === 'helmet') {
    out.push(blob(headC, 160, 110, (n) => {
      const open = n.z > 0.45 && n.y < 0.42 && n.y > -0.62 && Math.abs(n.x) < 0.74;
      const v = HW(n).multiplyScalar(open ? 0.9 : 1.26);
      return v;
    }, (n) => {
      const c = hc.clone().multiplyScalar(0.95 + 0.04 * hnoise(n.x * 6, n.y * 6, n.z * 6));
      if (Math.abs(n.x) < 0.1 && n.y > 0.3) c.copy(col(p.top2));
      const rimD = Math.min(Math.abs(n.y - 0.42), Math.abs(n.y + 0.62), Math.abs(Math.abs(n.x) - 0.74));
      if (n.z > 0.35 && rimD < 0.05) c.multiplyScalar(0.35); // rubber edge trim
      return c;
    }, W, 0.4, 0.3));
  }
  return out;
}

export function buildBody(params) {
  const p = defaults(params);
  const J = jointLayout(p);
  const bones = buildSkeleton(J);
  const parts = [];
  const s = p.build, f = p.female ? 1 : 0;

  // ---- torso shell
  const prof = [
    [0.86, 0.150, 0.105], [0.95, 0.172 + 0.02 * f, 0.112], [1.05, 0.152 - 0.025 * f, 0.1], [1.15, 0.15 - 0.02 * f, 0.098],
    [1.27, 0.168 - 0.01 * f, 0.112], [1.38, 0.186 - 0.02 * f, 0.118], [1.45, 0.198 - 0.025 * f, 0.104], [1.5, 0.15 - 0.02 * f, 0.085], [1.55, 0.06, 0.056],
  ];
  const profAt = (y) => {
    for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) {
      const t = (y - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0]); const k = t * t * (3 - 2 * t);
      return [lerp(prof[i - 1][1], prof[i][1], k), lerp(prof[i - 1][2], prof[i][2], k)];
    }
    return [prof[prof.length - 1][1], prof[prof.length - 1][2]];
  };
  const torsoWeigh = (sv) => {
    const y = 0.86 + sv;
    const w = [];
    const band = (b, lo, hi, fz = 0.05) => { const k = sstep(lo - fz, lo + fz, y) * (1 - sstep(hi - fz, hi + fz, y)); if (k > 0.001) w.push([BI[b], k]); };
    band('hips', -9, 1.06); band('spine', 1.06, 1.24); band('chest', 1.24, 1.5); band('neck', 1.5, 9, 0.03);
    return w;
  };
  parts.push(sweep([V(0, 0.86, 0), V(0, 1.555, 0)], 28, 0.018, (t) => {
    const y = 0.86 + t * 0.695; const [w, d] = profAt(y);
    const bust = f ? (ca, sa) => 0.045 * gauss(Math.abs(ca) - 0.42, y - 1.3, 0.3, 0.06) * sa : (p.top === 'shirtless' ? (ca, sa) => 0.012 * gauss(Math.abs(ca) - 0.45, y - 1.35, 0.35, 0.05) * sa : null);
    const belly = (p.belly || 0) * gauss(0, y - 1.08, 1, 0.12);
    return { rx: w * s, rz: (d + belly) * Math.sqrt(s), pow: 0.82, front: bust, oz: belly * 0.4 };
  }, paintTorso(p), (sv) => torsoWeigh(sv), { capA: true, capB: false, side: V(1, 0, 0) }));

  // skirt / coat tail
  if (p.top === 'dress' || p.pants === 'skirt' || p.top === 'coat') {
    const len = p.top === 'coat' ? 0.5 : 0.36;
    const cc = col(p.top === 'dress' ? p.topColor : p.top === 'coat' ? p.topColor : p.pantsColor);
    parts.push(sweep([V(0, 0.99, 0), V(0, 0.99 - len, 0)], 26, 0.04, (t) => ({ rx: (0.17 + t * 0.09) * s, rz: (0.12 + t * 0.07) * s, pow: 0.9 }),
      () => cc, (sv) => [[BI.hips, 1]], { capA: false, capB: false }));
  }

  // ---- neck
  parts.push(sweep([V(0, 1.47, 0.0), V(0, 1.66, 0.01)], 14, 0.03, () => ({ rx: 0.058 * Math.sqrt(s) * (f ? 0.85 : 1), rz: 0.056 * (f ? 0.85 : 1) }),
    () => (p.mask ? col(p.mask) : col(p.top === 'hoodie' && 0 ? p.topColor : p.skin)), (sv) => sv < 0.08 ? [[BI.neck, 0.5], [BI.chest, 0.5]] : [[BI.neck, 1 - sstep(0.12, 0.19, sv)], [BI.head, sstep(0.12, 0.19, sv)]], { capA: false, capB: false }));

  // ---- head
  const HR = 0.104 * (f ? 0.95 : 1);
  const headC = V(0, 1.715, 0.012);
  const hw = headWarp(p, HR);
  const hi = !!p.hiRes;
  let eyes = null, jaw = null;
  if (hi) {
    jaw = new THREE.Bone(); jaw.name = 'jaw'; bones.head.add(jaw);
    jaw.position.set(0, 1.692 - J.head.y, 0.0);
    bones.jaw = jaw;
    parts.push(blob(headC, 220, 160, headWarpHi(p, HR), headPaintHi(p), (n) => jawWeights(n), 0.72, 0.5));
    eyes = [1, -1].map((sx) => V(sx * 0.034, 1.722, 0.085));
  } else parts.push(blob(headC, 34, 26, hw, headPaint(p), [[BI.head, 1]]));
  // eyes
  if (!hi) for (const sx of [1, -1]) {
    const ec = V(sx * 0.034, 1.722, 0.012 + 0.073);
    const iris = col(p.eyes);
    parts.push(blob(ec, 12, 10, (n) => n.clone().multiplyScalar(0.0145), (n) => n.z > 0.93 ? col(0x050505) : n.z > 0.78 ? iris : col(0xeae6de), [[BI.head, 1]]));
  }
  // hair shell
  const HATS = ['beanie', 'cap', 'helmet'];
  if (hi && !p.mask && HATS.includes(p.hairStyle)) parts.push(...hatHi(p, headC, headWarpHi(p, HR)));
  else if (p.hairStyle !== 'bald' && !p.mask) {
    const hc = col(['beanie', 'cap', 'helmet'].includes(p.hairStyle) ? p.hatColor : p.hair);
    const scale = { beanie: 1.12, helmet: 1.28, cap: 1.09, buzz: 1.025 }[p.hairStyle] || 1.075;
    const long = p.hairStyle === 'long';
    const hairM = hi ? (n) => { let a = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) a += hairMask(p.hairStyle, V(n.x + i * 0.02, n.y + j * 0.02, n.z)); return a / 25; } : (n) => hairMask(p.hairStyle, n);
    const HW = hi ? headWarpHi(p, HR) : hw;
    parts.push(blob(headC, hi ? 150 : 30, hi ? 110 : 22, (n) => {
      const m = hairM(n);
      if (hi) {
        const sc = 0.9 + (scale - 0.9) * m;
        const st = Math.atan2(n.x, n.z) * 26 + n.y * 4 + 2.5 * hnoise(n.x * 2, n.y * 2, n.z * 2);
        const v = HW(n).multiplyScalar(sc + (m > 0.5 ? 0.0035 * Math.sin(st) : 0));
        if (long && m > 0.3 && n.y < 0.2 && n.z < 0.4) { v.y -= (0.2 - n.y) * 0.13 * m; v.z -= 0.012 * m; }
        if (p.hairStyle === 'short' && n.y > 0.5) v.y += 0.012 * n.y * m;
        if (p.hairStyle === 'bun' && n.y > 0.4 && n.z < -0.3) v.addScaledVector(n, 0.04 * gauss(n.y - 0.6, n.z + 0.7, 0.3, 0.3));
        return v;
      }
      const v = hw(n).multiplyScalar(m ? scale : 0.9);
      if (long && m && n.y < 0.2 && n.z < 0.4) { v.y -= (0.2 - n.y) * 0.13; v.z -= 0.012; }
      if (p.hairStyle === 'short' && m && n.y > 0.5) v.y += 0.012 * n.y;
      if (p.hairStyle === 'bun' && n.y > 0.4 && n.z < -0.3) v.addScaledVector(n, 0.04 * gauss(n.y - 0.6, n.z + 0.7, 0.3, 0.3));
      return v;
    }, (n) => {
      const c = hc.clone();
      if (hi && !['beanie', 'cap', 'helmet'].includes(p.hairStyle)) {
        const st = Math.atan2(n.x, n.z) * 26 + n.y * 4 + 2.5 * hnoise(n.x * 2, n.y * 2, n.z * 2);
        c.multiplyScalar(0.82 + 0.12 * Math.sin(st) + 0.06 * hnoise(n.x * 40, n.y * 8, n.z * 40));
        c.lerp(col(0xffffff), 0.06 * gauss(0, n.y - 0.75, 1, 0.12)); // sheen band
      } else if (!['beanie', 'cap', 'helmet'].includes(p.hairStyle)) c.multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(n.x * 30 + n.z * 11)));
      if (p.hairStyle === 'helmet' && Math.abs(n.x) < 0.12) c.copy(col(p.top2));
      return c;
    }, [[BI.head, 1]], hi ? 0.5 : 0, hi ? 0.3 : 0));
    if (p.hairStyle === 'cap') {
      const brim = new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
      brim.scale(1, 1, 1.3); brim.translate(0, 1.79, 0.07);
      paintRigid(brim, col(p.hatColor), BI.head); parts.push(brim);
    }
  }

  // ---- arms
  for (const sd of ['L', 'R']) {
    const sh = J['shoulder' + sd], el = J['elbow' + sd], wr = J['wrist' + sd];
    const inner = V(sh.x * 0.72, sh.y + 0.03, sh.z);
    const pts = [inner, sh, el, wr];
    const L1 = inner.distanceTo(sh), L2 = sh.distanceTo(el), L3 = el.distanceTo(wr);
    const ms = s * (p.top === 'shirtless' || p.top === 'tank' ? 1.08 : 1) * (f ? 0.82 : 1);
    parts.push(sweep(pts, 14, 0.02, (t, sv) => {
      let r;
      if (sv < L1) r = lerp(0.05, 0.06, sv / L1);
      else if (sv < L1 + L2) { const u = (sv - L1) / L2; r = lerp(0.058, 0.04, u) + 0.008 * gauss(u - 0.45, 0, 0.25, 1); }
      else { const u = (sv - L1 - L2) / L3; r = lerp(0.04, 0.027, u) + 0.006 * gauss(u - 0.25, 0, 0.25, 1); }
      const sleeveBulk = (p.top === 'suit' || p.top === 'jacket' || p.top === 'hoodie' || p.top === 'coat') ? 0.008 : 0;
      return { rx: r * ms + sleeveBulk, rz: r * ms * 0.94 + sleeveBulk };
    }, paintArm(p), (sv) => {
      if (sv < L1) return [[BI.chest, 1 - sstep(0, L1, sv) * 0.6], [BI['upperArm' + sd], sstep(0, L1, sv) * 0.6 + 0.0001]];
      const e = L1 + L2, k = sstep(e - 0.035, e + 0.035, sv);
      const w = sstep(L1, L1 + 0.05, sv);
      return [[BI['upperArm' + sd], (1 - k) * w + 0.0001], [BI.chest, (1 - w) * 0.4], [BI['foreArm' + sd], k]];
    }, { capA: false, capB: true, side: V(0, 0, 1) }));
    // hand (mitt + thumb)
    const hs = sd === 'L' ? 1 : -1;
    const hc = V(wr.x + hs * 0.004, wr.y - 0.058, wr.z + 0.008);
    const handCol = col(p.gloves || p.skin);
    parts.push(blob(hc, 14, 10, (n) => V(n.x * 0.024 * (1 - 0.3 * Math.max(0, -n.y)), n.y * 0.06, n.z * 0.042 * (n.y > 0 ? 1 : 0.92)), () => handCol,
      (n) => n.y > 0.7 ? [[BI['foreArm' + sd], 0.3], [BI['hand' + sd], 0.7]] : [[BI['hand' + sd], 1]]));
    parts.push(blob(V(hc.x - hs * 0.004, hc.y + 0.012, hc.z + 0.038), 8, 6, (n) => V(n.x * 0.013, n.y * 0.028, n.z * 0.013), () => handCol, [[BI['hand' + sd], 1]]));
  }

  // ---- legs
  for (const sd of ['L', 'R']) {
    const hp = J['hip' + sd], kn = J['knee' + sd], an = J['ankle' + sd];
    const top = V(hp.x * 0.75, hp.y + 0.08, hp.z);
    const pts = [top, hp, kn, an];
    const L1 = top.distanceTo(hp), L2 = hp.distanceTo(kn), L3 = kn.distanceTo(an);
    const ls = Math.sqrt(s) * (f ? 0.92 : 1);
    const baggy = p.pants === 'cargo' ? 0.012 : p.pants === 'suit' ? 0.006 : 0;
    parts.push(sweep(pts, 16, 0.022, (t, sv) => {
      let r;
      if (sv < L1) r = 0.088;
      else if (sv < L1 + L2) { const u = (sv - L1) / L2; r = lerp(0.088 + 0.008 * f, 0.054, u) + 0.006 * gauss(u - 0.2, 0, 0.3, 1); }
      else { const u = (sv - L1 - L2) / L3; r = lerp(0.054, 0.038, u) + 0.012 * gauss(u - 0.22, 0, 0.22, 1) * (p.pants === 'jeans' ? 0.4 : 1); if (p.pants !== 'shorts' && p.pants !== 'skirt') r = Math.max(r, 0.046 + baggy); }
      return { rx: r * ls + baggy, rz: r * ls * 0.96 + baggy };
    }, paintLeg(p), (sv) => {
      if (sv < L1) return [[BI.hips, 1 - sstep(0, L1, sv) * 0.5], [BI['thigh' + sd], 0.5 * sstep(0, L1, sv) + 0.0001]];
      const k = sstep(L1 + L2 - 0.04, L1 + L2 + 0.04, sv);
      const w = sstep(L1, L1 + 0.06, sv);
      const a = sstep(L1 + L2 + L3 - 0.03, L1 + L2 + L3, sv);
      return [[BI['thigh' + sd], (1 - k) * w + 0.0001], [BI.hips, (1 - w) * 0.5], [BI['shin' + sd], k * (1 - a * 0.5)], [BI['foot' + sd], a * 0.5]];
    }, { capA: false, capB: true, side: V(1, 0, 0) }));
    // shoe
    const sc = V(an.x, 0.052, an.z + 0.045);
    const shoeCol = col(p.shoes), sole = col(p.shoes).lerp(col(0xdddddd), p.sneakers ? 0.8 : 0.1);
    parts.push(blob(sc, 16, 10, (n) => {
      const v = V(n.x * 0.05, n.y * 0.05, n.z * (n.z > 0 ? 0.13 : 0.075));
      if (v.y < -0.04) v.y = -0.04 - (v.y + 0.04) * 0.15;
      if (n.z > 0.5) v.y *= 0.8;
      return v;
    }, (n) => (n.y < -0.5 ? sole : shoeCol), [[BI['foot' + sd], 1]]));
  }

  const geom = mergeGeometries(parts, false);
  const mat = hi
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, sheen: 0.4, sheenColor: new THREE.Color(0xff8a70), sheenRoughness: 0.55, clearcoat: 0.06, clearcoatRoughness: 0.5 })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.0 });
  const mesh = new THREE.SkinnedMesh(geom, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.add(bones.root);
  mesh.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(BONES.map((n) => bones[n]).concat(hi ? [bones.jaw] : []));
  mesh.bind(skel);
  geom.computeBoundingSphere();
  geom.boundingSphere.radius = 1.4;
  geom.boundingSphere.center.set(0, 0.9, 0);
  return { mesh, bones, J, params: p, eyes };
}

function paintRigid(g, c, bone) {
  const n = g.attributes.position.count;
  const cols = [], si = [], sw = [];
  for (let i = 0; i < n; i++) { cols.push(c.r, c.g, c.b); si.push(bone, 0, 0, 0); sw.push(1, 0, 0, 0); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  if (g.index) { const ng = g.toNonIndexed(); g.copy(ng); }
  g.deleteAttribute && g.attributes.uv && g.deleteAttribute('uv');
  if (!g.index) { const idx = []; for (let i = 0; i < g.attributes.position.count; i++) idx.push(i); g.setIndex(idx); }
}

// ---------------------------------------------------------------- weapons
const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.38, metalness: 0.85 });
const gunPoly = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.7, metalness: 0.1 });
const gunWood = new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.55, metalness: 0.0 });
const olive = new THREE.MeshStandardMaterial({ color: 0x3f4a2a, roughness: 0.6, metalness: 0.3 });
const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.25, metalness: 1.0 });

function box(w, h, d, m, x = 0, y = 0, z = 0) { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.position.set(x, y, z); g.castShadow = true; return g; }
function cyl(r, l, m, x = 0, y = 0, z = 0, seg = 12) { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); g.rotation.x = Math.PI / 2; g.position.set(x, y, z); g.castShadow = true; return g; }

// Each model points down +Z with the grip at the origin. muzzle = local point of the barrel end.
export function makeWeapon(kind) {
  const g = new THREE.Group();
  let muzzle = V(0, 0.04, 0.2);
  switch (kind) {
    case 'pistol':
      g.add(box(0.03, 0.035, 0.19, gunMetal, 0, 0.045, 0.06), box(0.028, 0.1, 0.045, gunPoly, 0, -0.01, -0.01), box(0.02, 0.025, 0.05, gunPoly, 0, 0.012, 0.04));
      muzzle = V(0, 0.048, 0.16); break;
    case 'smg':
      g.add(box(0.045, 0.06, 0.3, gunMetal, 0, 0.04, 0.08), box(0.03, 0.11, 0.04, gunPoly, 0, -0.02, 0.0), box(0.028, 0.14, 0.035, gunPoly, 0, -0.03, 0.12), cyl(0.012, 0.08, gunMetal, 0, 0.05, 0.27));
      muzzle = V(0, 0.05, 0.31); break;
    case 'shotgun':
      g.add(cyl(0.018, 0.62, gunMetal, 0, 0.05, 0.28), cyl(0.016, 0.42, gunMetal, 0, 0.022, 0.22), box(0.05, 0.04, 0.18, gunWood, 0, 0.02, 0.16), box(0.045, 0.09, 0.26, gunWood, 0, -0.01, -0.12), box(0.04, 0.06, 0.12, gunMetal, 0, 0.04, 0.0));
      muzzle = V(0, 0.05, 0.6); break;
    case 'rifle':
      g.add(box(0.05, 0.07, 0.46, gunPoly, 0, 0.04, 0.12), cyl(0.013, 0.24, gunMetal, 0, 0.05, 0.45), box(0.03, 0.15, 0.05, gunPoly, 0, -0.04, 0.13), box(0.04, 0.1, 0.24, gunPoly, 0, 0.01, -0.2), box(0.03, 0.03, 0.12, gunMetal, 0, 0.09, 0.1));
      muzzle = V(0, 0.05, 0.57); break;
    case 'sniper':
      g.add(box(0.05, 0.07, 0.6, olive, 0, 0.03, 0.12), cyl(0.012, 0.5, gunMetal, 0, 0.05, 0.62), cyl(0.024, 0.28, gunMetal, 0, 0.11, 0.12), box(0.045, 0.1, 0.26, olive, 0, 0.0, -0.25));
      muzzle = V(0, 0.05, 0.87); break;
    case 'launcher':
      g.add(cyl(0.045, 0.5, olive, 0, 0.05, 0.18, 14), box(0.04, 0.12, 0.05, gunPoly, 0, -0.03, 0.0), box(0.05, 0.08, 0.2, olive, 0, 0.02, -0.15));
      muzzle = V(0, 0.05, 0.44); break;
    case 'bazooka':
      g.add(cyl(0.065, 1.1, olive, 0, 0.12, 0.2, 16), box(0.04, 0.12, 0.05, gunPoly, 0, 0.02, 0.0), box(0.06, 0.08, 0.1, gunMetal, 0, 0.2, 0.1));
      muzzle = V(0, 0.12, 0.76); break;
    case 'minigun':
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(cyl(0.012, 0.6, gunMetal, Math.cos(a) * 0.035, 0.06 + Math.sin(a) * 0.035, 0.38, 8)); }
      g.add(box(0.12, 0.14, 0.26, gunMetal, 0, 0.04, 0.0)); muzzle = V(0, 0.06, 0.68); break;
    case 'knife':
      g.add(box(0.022, 0.03, 0.1, gunPoly, 0, 0, 0.0), box(0.006, 0.03, 0.16, steel, 0, 0.005, 0.12)); muzzle = V(0, 0, 0.2); break;
    case 'sledgehammer':
      g.add(cyl(0.018, 1.0, gunWood, 0, 0, 0.35), box(0.12, 0.12, 0.26, gunMetal, 0, 0, 0.85)); g.children[1].rotation.y = Math.PI / 2; muzzle = V(0, 0, 0.85); break;break;
    case 'morningstar': {
      g.add(cyl(0.02, 0.6, gunWood, 0, 0, 0.2));
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), gunMetal); ball.position.set(0, 0, 0.62); ball.castShadow = true; g.add(ball);
      const spikeG = new THREE.ConeGeometry(0.02, 0.09, 6);
      const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
      for (let i = 0; i < ico.count; i += 3) {
        const d = V(ico.getX(i), ico.getY(i), ico.getZ(i)).normalize();
        const sp = new THREE.Mesh(spikeG, steel); sp.position.copy(d.clone().multiplyScalar(0.13)).add(ball.position);
        sp.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.add(sp);
      }
      muzzle = V(0, 0, 0.62); break;
    }
    default: break;
  }
  g.userData.muzzle = muzzle;
  return g;
}

// ---------------------------------------------------------------- animated human
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _m = new THREE.Matrix4();
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class Human {
  constructor(params) {
    const b = buildBody(params);
    this.params = b.params; this.mesh = b.mesh; this.bones = b.bones; this.J = b.J;
    this.object = new THREE.Group();
    this.object.add(this.mesh);
    const hs = this.params.height * (this.params.build > 1.1 ? 1 + (this.params.build - 1) * 0.35 : 1);
    this.mesh.scale.setScalar(hs);
    this.scale = hs;
    this.legsYaw = 0; this.aimYaw = 0; this.phase = Math.random() * 6; this.time = Math.random() * 10;
    this.speed = 0; this.dead = false; this.deadT = 0; this.flinch = new THREE.Vector2(); this.punchT = -1; this.punchSide = 1;
    this.weapon = null; this.weaponKind = 'none';
    this.restDirs = {};
    for (const n of ['upperArmL', 'foreArmL', 'upperArmR', 'foreArmR']) {
      const child = this.bones[n].children[0];
      this.restDirs[n] = child.position.clone().normalize();
    }
    this.upperLen = this.bones.foreArmR.position.length();
    this.lowerLen = this.bones.handR.position.length();
    this.talk = 0;
    if (b.eyes) this._buildEyes(b.eyes);
  }

  _buildEyes(eyes) {
    const p = this.params, head = this.bones.head, R = 0.0122;
    const tex = eyeTexture(p.eyes);
    const eyeMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 });
    const lidMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xff8a70) });
    const geo = new THREE.SphereGeometry(R, 40, 28); geo.rotateX(Math.PI / 2);
    this.eyes = eyes.map((ep) => {
      const g = new THREE.Group(); g.position.copy(ep).sub(this.J.head); head.add(g);
      const ball = new THREE.Mesh(geo, eyeMat); g.add(ball);
      const up = new THREE.Mesh(lidGeometry(R * 1.09, true, p.skin), lidMat); up.rotation.x = 0.3; g.add(up);
      const lo = new THREE.Mesh(lidGeometry(R * 1.07, false, p.skin), lidMat); lo.rotation.x = -0.38; g.add(lo);
      up.castShadow = true;
      return { g, ball, up, lo };
    });
    if (p.glasses) {
      const fm = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.25, metalness: 0.6, clearcoat: 1 });
      const lm = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.72, clearcoat: 1, envMapIntensity: 2 });
      const gl = new THREE.Group(); head.add(gl); gl.position.set(0, 1.724 - this.J.head.y, 0.104);
      for (const sx of [1, -1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0018, 8, 40), fm); rim.scale.set(1.3, 0.85, 1); rim.position.x = sx * 0.034; gl.add(rim);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0185, 40), lm); lens.scale.set(1.3, 0.85, 1); lens.position.set(sx * 0.034, 0, -0.001); gl.add(lens);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.1, 6), fm); arm.rotation.x = Math.PI / 2; arm.position.set(sx * 0.064, 0.004, -0.05); gl.add(arm);
      }
      const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0015, 6, 16, Math.PI), fm); bridge.position.y = 0.002; gl.add(bridge);
      gl.traverse((o) => (o.castShadow = true));
    }
    this.blinkT = 2; this.blink = 0; this.saccade = new THREE.Vector3(); this.saccadeT = 0;
    this.eyeTarget = null;
  }

  _face(dt) {
    if (!this.eyes) return;
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 0.16; this.blinkT = 2 + Math.random() * 4; }
    const bl = this.blink > 0 ? Math.sin((1 - this.blink / 0.16) * Math.PI) : 0;
    this.blink = Math.max(0, this.blink - dt);
    this.saccadeT -= dt;
    if (this.saccadeT < 0) { this.saccadeT = 0.4 + Math.random() * 1.8; this.saccade.set((Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.04, 0); }
    this.mesh.updateMatrixWorld(true);
    for (const e of this.eyes) {
      if (this.eyeTarget) e.ball.lookAt(_v.copy(this.eyeTarget).add(this.saccade));
      e.up.rotation.x = 0.3 + bl * 1.15;
      e.lo.rotation.x = -0.38 - bl * 0.12;
    }
    const jaw = this.bones.jaw;
    if (jaw) {
      const open = this.talk > 0 ? Math.max(0, Math.sin(this.time * 11) * 0.6 + Math.sin(this.time * 6.3) * 0.5) * 0.11 : 0;
      jaw.rotation.x += (open - jaw.rotation.x) * Math.min(1, dt * 18);
    }
  }

  setWeapon(kind) {
    if (this.weapon) { this.weapon.parent && this.weapon.parent.remove(this.weapon); this.weapon = null; }
    this.weaponKind = kind || 'none';
    if (!kind || kind === 'none' || kind === 'fists') return;
    this.weapon = makeWeapon(kind);
    this.bones.chest.add(this.weapon);
  }

  get position() { return this.object.position; }

  // Two-bone IK in world space: shoulder->target, elbow pushed toward pole.
  reach(side, target, pole) {
    const ua = this.bones['upperArm' + side], fa = this.bones['foreArm' + side], hand = this.bones['hand' + side];
    const sh = ua.getWorldPosition(_v);
    const L1 = this.upperLen * this.scale, L2 = this.lowerLen * this.scale;
    const toT = _v2.copy(target).sub(sh);
    let d = toT.length();
    d = Math.min(d, (L1 + L2) * 0.999);
    const dir = toT.normalize();
    const a = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const pl = _v3.copy(pole).sub(sh); pl.addScaledVector(dir, -pl.dot(dir)).normalize();
    const upperDir = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(pl, Math.sin(a)).normalize();
    const elbow = sh.clone().addScaledVector(upperDir, L1);
    const lowerDir = target.clone().sub(elbow).normalize();
    this._aimBone(ua, this.restDirs['upperArm' + side], upperDir);
    ua.updateMatrixWorld(true);
    this._aimBone(fa, this.restDirs['foreArm' + side], lowerDir);
    fa.updateMatrixWorld(true);
    // hand follows chest orientation
    hand.quaternion.copy(fa.getWorldQuaternion(_q).invert().multiply(this.bones.chest.getWorldQuaternion(_q2)));
  }
  _aimBone(bone, restLocal, worldDir) {
    // bind pose is axis-aligned with the mesh, so rest direction is in mesh space
    const meshQ = this.mesh.getWorldQuaternion(_q2);
    const restWorld = restLocal.clone().applyQuaternion(meshQ);
    const wq = new THREE.Quaternion().setFromUnitVectors(restWorld, worldDir).multiply(meshQ);
    const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pq.invert().multiply(wq));
  }

  hit(dirX, dirZ, power = 1) { this.flinch.x += dirX * 0.35 * power; this.flinch.y += dirZ * 0.35 * power; }

  kill(dirX = 0, dirZ = 1) {
    if (this.dead) return;
    this.dead = true; this.deadT = 0;
    this.fallYaw = Math.atan2(dirX, dirZ);
    this.fallFrom = this.legsYaw;
    this.limp = Array.from({ length: 12 }, () => Math.random() * 2 - 1);
  }

  // ctrl: { vx, vz, aimYaw, aiming, run, crouch }
  update(dt, ctrl = {}) {
    const B = this.bones; this.time += dt;
    if (this.dead) return this._updateDead(dt);
    const vx = ctrl.vx || 0, vz = ctrl.vz || 0;
    const spd = Math.hypot(vx, vz);
    this.speed += (spd - this.speed) * Math.min(1, dt * 10);
    const aimYaw = ctrl.aimYaw ?? this.aimYaw;
    this.aimYaw = aimYaw;
    let back = 1;
    if (spd > 0.25) {
      let my = Math.atan2(vx, vz);
      if (ctrl.aiming && Math.abs(wrap(my - aimYaw)) > 1.9) { my = wrap(my + Math.PI); back = -1; }
      this.legsYaw += wrap(my - this.legsYaw) * Math.min(1, dt * 9);
    } else if (ctrl.aiming || ctrl.face !== undefined) {
      const fy = ctrl.face !== undefined ? ctrl.face : aimYaw;
      const d = wrap(fy - this.legsYaw);
      if (Math.abs(d) > 0.9 || ctrl.face !== undefined) this.legsYaw += d * Math.min(1, dt * 6);
    }
    this.legsYaw = wrap(this.legsYaw);
    this.object.rotation.y = this.legsYaw;

    const sp = this.speed;
    const run = sstep(2.6, 5, sp);
    const amp = Math.min(1, sp / 1.9);
    const stride = lerp(1.25, 2.3, run) * this.scale;
    this.phase += back * (sp * dt / stride) * Math.PI * 2;
    const ph = this.phase;

    // reset
    for (const n of BONES) if (n !== 'root') B[n].rotation.set(0, 0, 0);
    B.upperArmL.rotation.order = B.upperArmR.rotation.order = 'YXZ';

    // flinch decay
    this.flinch.multiplyScalar(Math.max(0, 1 - dt * 7));

    // hips
    const bob = amp * (0.022 + 0.03 * run) * Math.cos(ph * 2);
    B.hips.position.y = this.J.hips.y - 0.012 * amp - 0.05 * run + bob - (ctrl.crouch ? 0.25 : 0);
    B.hips.rotation.y = Math.sin(ph) * 0.13 * amp;
    B.hips.rotation.z = Math.cos(ph) * 0.045 * amp;
    B.spine.rotation.x = 0.04 + 0.16 * run + this.flinch.y * 0.3;
    B.spine.rotation.z = -this.flinch.x * 0.3;
    B.chest.rotation.x = Math.sin(this.time * 1.6) * 0.015;
    // upper body twist toward aim
    const twist = Math.max(-1.25, Math.min(1.25, wrap(aimYaw - this.legsYaw)));
    const counter = -B.hips.rotation.y;
    B.spine.rotation.y = twist * 0.45 + counter * 0.6;
    B.chest.rotation.y = twist * 0.4;
    B.neck.rotation.y = twist * 0.15;
    B.head.rotation.x = (ctrl.lookDown || 0) + Math.sin(this.time * 0.7) * 0.02;
    if (this.talk > 0) { B.head.rotation.x += Math.sin(this.time * 3.1) * 0.025; B.head.rotation.y = Math.sin(this.time * 1.3) * 0.07; }
    if (B.jaw) { const jr = B.jaw.rotation.x; B.jaw.rotation.set(jr, 0, 0); }

    // legs
    for (const [sd, off] of [['L', 0], ['R', Math.PI]]) {
      const lp = ph + off;
      const sw = Math.sin(lp);
      B['thigh' + sd].rotation.x = -sw * (0.5 + 0.35 * run) * amp - (ctrl.crouch ? 1.1 : 0);
      const knee = 0.06 + Math.pow(Math.max(0, Math.cos(lp)), 1.4) * (0.85 + 0.6 * run) * amp + (ctrl.crouch ? 1.9 : 0);
      B['shin' + sd].rotation.x = knee;
      B['foot' + sd].rotation.x = -(B['thigh' + sd].rotation.x + knee) * 0.55 + 0.12 * amp * Math.max(0, sw);
      B['thigh' + sd].rotation.z = (sd === 'L' ? 1 : -1) * 0.03;
    }

    // arms: FK swing baseline
    for (const [sd, off] of [['L', Math.PI], ['R', 0]]) {
      const lp = ph + off;
      const sgn = sd === 'L' ? 1 : -1;
      B['upperArm' + sd].rotation.x = -Math.sin(lp) * (0.4 + 0.5 * run) * amp + (ctrl.crouch ? -0.3 : 0);
      B['upperArm' + sd].rotation.z = sgn * (0.06 + 0.04 * run);
      B['foreArm' + sd].rotation.x = -(0.18 + 0.9 * run * amp + 0.15 * amp);
    }

    this.mesh.updateMatrixWorld(true);
    this._posture(dt, ctrl);
    if (this.poseFn) { this.poseFn(B, this.time, this.J); this.mesh.updateMatrixWorld(true); } // seated / dancing / cheering
    this._face(dt);
  }

  _posture(dt, ctrl) {
    const B = this.bones;
    const chest = B.chest;
    const local = (x, y, z) => chest.localToWorld(_v.set(x, y, z).divideScalar(1)).clone();
    const k = this.weaponKind;
    if (this.weapon) {
      this.weapon.visible = true;
      // grip positions in chest space (chest origin at y=1.28)
      const aimed = ctrl.aiming !== false;
      let gp;
      if (k === 'pistol') gp = aimed ? [-0.08, 0.14, 0.5] : [-0.17, -0.24, 0.12];
      else if (k === 'knife') gp = [-0.2, -0.22, 0.12];
      else if (k === 'sledgehammer' || k === 'morningstar') gp = [-0.2, -0.05, 0.25];
      else if (k === 'bazooka') gp = [-0.1, 0.22, 0.05];
      else gp = aimed ? [-0.1, 0.1, 0.3] : [-0.12, -0.05, 0.25];
      this.weapon.position.set(gp[0], gp[1], gp[2]);
      this.weapon.rotation.set(0, 0, 0);
      if (!aimed && k === 'pistol') this.weapon.rotation.x = 1.1;
      if (!aimed && k !== 'pistol' && k !== 'knife' && k !== 'sledgehammer' && k !== 'morningstar') this.weapon.rotation.set(0.5, 0.35, 0);
      if (k === 'knife') this.weapon.rotation.x = 1.2;
      if (k === 'sledgehammer' || k === 'morningstar') this._swingPose();
      if (this.recoil) { this.weapon.position.z -= this.recoil * 0.06; this.weapon.rotation.x -= this.recoil * 0.25; this.recoil = Math.max(0, this.recoil - dt * 9); }
      this.weapon.updateMatrixWorld(true);
      const grip = this.weapon.localToWorld(_v2.set(0, 0, 0)).clone();
      const pole = local(-0.6, -0.5, -0.2);
      this.reach('R', grip, pole);
      if (k !== 'pistol' || aimed) {
        const fore = (k === 'pistol') ? this.weapon.localToWorld(_v2.set(0.02, -0.01, 0.0)).clone() : this.weapon.localToWorld(_v2.set(0.0, -0.02, k === 'knife' ? 0.0 : Math.min(0.32, (this.weapon.userData.muzzle.z) * 0.55))).clone();
        if (k !== 'knife' && k !== 'bazooka') this.reach('L', fore, local(0.6, -0.5, -0.2));
        else if (k === 'bazooka') this.reach('L', this.weapon.localToWorld(_v2.set(0, 0.06, 0.32)).clone(), local(0.6, -0.5, 0));
      }
    }
    // punches
    if (this.punchT >= 0) {
      const t = this.punchT;
      const ext = t < 0.35 ? sstep(0, 0.35, t) : 1 - sstep(0.35, 1, t);
      const sd = this.punchSide > 0 ? 'R' : 'L';
      const xs = sd === 'R' ? -1 : 1;
      const target = local(xs * (0.14 - 0.1 * ext), 0.12, 0.18 + 0.45 * ext);
      this.reach(sd, target, local(xs * 0.6, -0.6, -0.3));
      const other = sd === 'R' ? 'L' : 'R';
      this.reach(other, local(-xs * 0.12, 0.14, 0.2), local(-xs * 0.6, -0.6, -0.3));
      B.chest.rotation.y += -xs * 0.35 * ext;
      this.punchT += dt * 3.2;
      if (this.punchT > 1) this.punchT = -1;
    } else if (this.guard && !this.weapon) {
      this.reach('R', local(-0.12, 0.12, 0.2), local(-0.6, -0.6, -0.3));
      this.reach('L', local(0.12, 0.14, 0.22), local(0.6, -0.6, -0.3));
    }
  }

  _swingPose() {
    const t = this.swingT ?? -1;
    if (t < 0) { this.weapon.rotation.set(-0.9, 0.2, 0); return; }
    // wind up overhead, then slam
    const k = t < 0.5 ? sstep(0, 0.5, t) : 1 - sstep(0.55, 0.75, t);
    this.weapon.rotation.set(lerp(-0.4, -2.4, k), 0, 0);
    this.weapon.position.y += 0.15 * k;
  }

  // ---------------------------------------------------------------- death
  // style: 'back' | 'crumple' | 'blown' | 'writhe'
  setDeath(style) { this.deathStyle = style; this._keys = null; }
  sever(part) {
    const B = this.bones;
    const bone = { head: B.head, armL: B.foreArmL, armR: B.foreArmR, legL: B.shinL, legR: B.shinR }[part];
    if (!bone || bone.scale.x < 0.01) return null;
    bone.scale.setScalar(0.001);
    this.severed = this.severed || {}; this.severed[part] = true;
    const stump = { head: B.neck, armL: B.upperArmL, armR: B.upperArmR, legL: B.thighL, legR: B.thighR }[part];
    // a raw red cap over the stump
    const cap = new THREE.Mesh(new THREE.SphereGeometry(part === 'head' ? 0.05 : 0.04, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a0508, roughness: 0.3 }));
    cap.position.copy(bone.position).multiplyScalar(part === 'head' ? 0.35 : 1); stump.add(cap);
    return { bone: stump, cap };
  }
  _deathKeys() {
    const L = this.limp, m = (a, b) => a + (b - a) * (0.5 + 0.5 * Math.random());
    const P = (o) => Object.assign({ rx: 0, rz: 0, lift: 0, hy: 0, spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], uaL: [0, 0, 0.08], uaR: [0, 0, -0.08], faL: [-0.15, 0, 0], faR: [-0.15, 0, 0], thL: [0, 0, 0], thR: [0, 0, 0], shL: [0.05, 0, 0], shR: [0.05, 0, 0] }, o);
    const st = this.deathStyle || 'back';
    if (st === 'crumple') return [
      [0, P({})],
      [0.1, P({ head: [-0.55, L[1] * 0.3, 0], spine: [-0.15, 0, 0], uaL: [0.1, 0, 0.3], uaR: [0.1, 0, -0.3] })],
      [0.42, P({ hy: -0.42, thL: [-1.25, 0, 0.1], thR: [-1.35, 0, -0.1], shL: [2.1, 0, 0], shR: [2.0, 0, 0], spine: [0.55, 0, 0.1 * L[2]], head: [0.6, 0.3 * L[1], 0], uaL: [0.25, 0, 0.15], uaR: [0.2, 0, -0.15], faL: [-0.1, 0, 0], faR: [-0.1, 0, 0] })],
      [0.78, P({ rx: 1.57, lift: 0.12, thL: [-0.15, 0, 0.12], thR: [-0.35 * Math.abs(L[3]), 0, -0.1], shL: [0.4, 0, 0], shR: [0.9 * Math.abs(L[4]), 0, 0], head: [0, 1.25 * Math.sign(L[1] || 1), 0], uaL: [m(-0.3, 0.3), 0, 0.35], uaR: [m(-2.6, -0.2), 0, -0.5], faL: [-0.3, 0, 0], faR: [-m(0.2, 1.2), 0, 0] })],
    ];
    if (st === 'blown') return [
      [0, P({})],
      [0.22, P({ rx: -1.05, lift: 0.45, spine: [-0.45, 0, 0], head: [-0.6, 0, 0], uaL: [-2.5, 0, 0.9], uaR: [-2.4, 0, -0.9], faL: [-0.4, 0, 0], faR: [-0.5, 0, 0], thL: [-0.9, 0, 0.2], thR: [-0.5, 0, -0.2], shL: [0.9, 0, 0], shR: [0.4, 0, 0] })],
      [0.42, P({ rx: -1.57, lift: 0.12, spine: [-0.1, 0, 0], head: [-0.2, 1.1 * L[1], 0], uaL: [-2.2 + 0.4 * L[2], 0, 1.2], uaR: [-1.9 + 0.4 * L[3], 0, -1.3], faL: [-0.2, 0, 0], faR: [-0.6, 0, 0], thL: [-0.3, 0, 0.35], thR: [-0.1, 0, -0.3], shL: [0.5, 0, 0], shR: [0.15, 0, 0] })],
    ];
    if (st === 'writhe') { const sd = L[5] > 0 ? 1 : -1; return [
      [0, P({})],
      [0.15, P({ spine: [0.5, 0, 0], head: [0.4, 0, 0], uaL: [-0.7, 0, 0.2], uaR: [-0.8, 0, -0.2], faL: [-2.0, 0, 0], faR: [-1.9, 0, 0] })],
      [0.55, P({ hy: -0.46, thL: [0.05, 0, 0.1], thR: [-0.1, 0, -0.1], shL: [1.6, 0, 0], shR: [1.55, 0, 0], spine: [0.65, 0, 0], head: [0.5, 0, 0], uaL: [-0.6, 0, 0.15], uaR: [-0.7, 0, -0.15], faL: [-2.1, 0, 0], faR: [-2.0, 0, 0] })],
      [1.05, P({ rz: 1.5 * sd, lift: 0.14, thL: [-1.0, 0, 0], thR: [-0.8, 0, 0], shL: [1.5, 0, 0], shR: [1.2, 0, 0], spine: [0.6, 0, 0], head: [0.5, 0, 0], uaL: [-0.7, 0, 0.1], uaR: [-0.9, 0, -0.1], faL: [-2.0, 0, 0], faR: [-1.8, 0, 0] })],
    ]; }
    return [ // back
      [0, P({})],
      [0.16, P({ rx: -0.12, spine: [-0.3, 0, 0], head: [-0.45, 0, 0], uaL: [-0.7, 0, 0.5], uaR: [-0.6, 0, -0.5], thL: [-0.3, 0, 0], shL: [0.3, 0, 0] })],
      [0.5, P({ rx: -0.85, hy: -0.12, thL: [-0.7, 0, 0.1], thR: [-0.5, 0, -0.1], shL: [1.0, 0, 0], shR: [0.8, 0, 0], spine: [0.25, 0, 0], head: [0.3, 0, 0], uaL: [-1.2, 0, 0.7], uaR: [-1.0, 0, -0.7] })],
      [0.82, P({ rx: -1.57, lift: 0.12, thL: [-0.35 * Math.abs(L[8]), 0, 0.2], thR: [-0.1, 0, -0.15], shL: [0.6 * Math.abs(L[10]), 0, 0], shR: [0.2, 0, 0], head: [-0.15, 1.0 * L[1], 0], uaL: [-1.5 - 0.5 * L[2], 0, 1.1], uaR: [-1.2 - 0.5 * L[4], 0, -1.0], faL: [-0.3 - 0.5 * Math.abs(L[6]), 0, 0], faR: [-0.2, 0, 0] })],
    ];
  }

  _updateDead(dt) {
    const B = this.bones;
    this.deadT += dt;
    if (!this._keys) this._keys = this._deathKeys();
    const K = this._keys, t = this.deadT;
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [t0, A] = K[i], [t1, Bp] = K[i + 1];
    const u = sstep(0, 1, (t - t0) / (t1 - t0));
    const mix = (a, b) => a + (b - a) * u, mv = (a, b) => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
    const pose = {}; for (const k in A) pose[k] = Array.isArray(A[k]) ? mv(A[k], Bp[k]) : mix(A[k], Bp[k]);
    // landing bounce
    const land = K[K.length - 1][0], since = t - land;
    let bounce = 0; if (since > 0) bounce = Math.sin(since * 22) * Math.exp(-since * 9) * 0.06;
    // writhe: slow agonised rolling, then still; everyone twitches a little after landing
    let w = 0; if (this.deathStyle === 'writhe' && since > 0) w = Math.max(0, 1 - since / (this.writheFor || 4.5));
    const tw = since > 0 ? Math.exp(-since * 0.9) * (Math.sin(t * 31) * Math.sin(t * 7.3) > 0.82 ? 1 : 0) : 0;
    this.object.rotation.y = this.fallYaw + Math.PI;
    this.mesh.rotation.set(pose.rx + bounce * Math.sign(pose.rx || 1), 0, pose.rz + Math.sin(t * 1.7) * 0.1 * w);
    this.mesh.position.y = pose.lift * this.scale;
    B.hips.position.y = this.J.hips.y + pose.hy; B.hips.rotation.set(0, 0, 0); B.neck.rotation.set(0, 0, 0);
    B.footL.rotation.set(0.3, 0, 0); B.footR.rotation.set(0.3, 0, 0);
    const set = (b, v, add = [0, 0, 0]) => B[b].rotation.set(v[0] + add[0], v[1] + add[1], v[2] + add[2]);
    set('spine', pose.spine, [Math.sin(t * 2.6) * 0.3 * w, 0, 0]);
    set('chest', pose.chest);
    set('head', pose.head, [Math.sin(t * 3.3) * 0.25 * w + tw * 0.12, 0, 0]);
    set('upperArmL', pose.uaL, [Math.sin(t * 2.1) * 0.3 * w, 0, 0]); set('upperArmR', pose.uaR, [Math.sin(t * 2.4 + 1) * 0.3 * w + tw * 0.2, 0, 0]);
    set('foreArmL', pose.faL); set('foreArmR', pose.faR);
    set('thighL', pose.thL, [Math.sin(t * 1.9) * 0.45 * w, 0, 0]); set('thighR', pose.thR, [Math.sin(t * 2.2 + 2) * 0.45 * w + tw * 0.15, 0, 0]);
    set('shinL', pose.shL, [Math.sin(t * 2.5) * 0.3 * w, 0, 0]); set('shinR', pose.shR, [tw * 0.3, 0, 0]);
    this.writhing = w;
    if (this.weapon) this.weapon.visible = false;
  }
}

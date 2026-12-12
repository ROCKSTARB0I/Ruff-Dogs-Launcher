// Street race cars, modelled in code: a lofted, curved body with wheel arches, a glasshouse with
// pillars, a painted livery with panel gaps and door numbers, multi-spoke wheels with brakes,
// projector headlights, LED tails, wing, splitter, diffuser, exhausts, a cabin with a driver,
// and a headlight pool on the floor. The car points down +X, like the city cars.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// smooth curve through [x, y] keys (cosine-eased between neighbours)
const keys = (K) => (x) => {
  if (x <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (x <= K[i][0]) { const [x0, y0] = K[i - 1], [x1, y1] = K[i]; const t = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * (1 - Math.cos(t * Math.PI)) / 2; }
  return K[K.length - 1][1];
};

// ---------------------------------------------------------------- body styles
const STYLES = {
  // low wedge coupe with a fastback and a big wing
  coupe: {
    x0: -2.22, x1: 2.28, W: 1.94, wheelX: [1.42, -1.42], wheelR: 0.345, track: 0.8,
    bottom: keys([[-2.22, 0.34], [-1.9, 0.22], [1.9, 0.2], [2.28, 0.26]]),
    top: keys([[-2.22, 0.8], [-2.05, 0.94], [-1.5, 0.96], [-1.05, 0.93], [0.7, 0.86], [1.55, 0.79], [2.05, 0.68], [2.28, 0.56]]),
    cabin: { xa: 0.78, xr1: -0.08, xr2: -0.58, xb: -1.45, roof: 1.26, wBase: 0.8, wRoof: 0.6 },
    wing: true, doorX: [0.62, -0.52],
  },
  // a four-door tuner saloon with a ducktail
  saloon: {
    x0: -2.32, x1: 2.32, W: 1.86, wheelX: [1.45, -1.42], wheelR: 0.34, track: 0.78,
    bottom: keys([[-2.32, 0.34], [-2.0, 0.23], [1.95, 0.21], [2.32, 0.27]]),
    top: keys([[-2.32, 0.9], [-2.15, 1.0], [-1.3, 1.0], [-1.05, 0.98], [0.85, 0.9], [1.7, 0.84], [2.15, 0.72], [2.32, 0.6]]),
    cabin: { xa: 0.92, xr1: 0.28, xr2: -0.72, xb: -1.28, roof: 1.44, wBase: 0.78, wRoof: 0.64 },
    ducktail: true, doorX: [0.82, -0.08, -0.98],
  },
};

// ---------------------------------------------------------------- livery (paint, stripes, numbers, panel gaps)
function livery(st, o) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d');
  const W = 2048, H = 1024, L = st.x1 - st.x0;
  const U = (px) => (px - st.x0) / L * W;          // car x -> canvas x
  const V = (v) => (1 - v) * H;                     // texture v -> canvas y
  x.fillStyle = '#' + new THREE.Color(o.color).getHexString(); x.fillRect(0, 0, W, H);
  // stripes over the top (v around 0.5)
  if (o.stripe) {
    x.fillStyle = o.stripe; for (const s of [-1, 1]) x.fillRect(0, V(0.5 + s * 0.02 + (s > 0 ? 0.045 : 0)), W, 0.045 * H);
  }
  // a side flash along the sills on both sides
  if (o.flash) {
    x.fillStyle = o.flash;
    for (const [a, b] of [[0.2, 0.235], [0.765, 0.8]]) { x.beginPath(); x.moveTo(U(-1.9), V(a)); x.lineTo(U(1.6), V(a)); x.lineTo(U(1.9), V(b)); x.lineTo(U(-1.6), V(b)); x.closePath(); x.fill(); }
  }
  // door numbers in roundels, both sides; the far side is drawn rotated so it reads right
  const doorMid = (st.doorX[0] + st.doorX[1]) / 2;
  for (const [v, flip] of [[0.25, false], [0.75, true]]) {
    x.save(); x.translate(U(doorMid), V(v)); if (flip) x.rotate(Math.PI); x.scale(1, 0.62);
    x.fillStyle = '#f2f0ea'; x.beginPath(); x.arc(0, 0, 70, 0, TAU); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke();
    x.fillStyle = '#111'; x.font = '900 104px "Avenir Next Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(o.number), 0, 6);
    // a fictional sponsor down the rear quarter
    x.restore(); x.save(); x.translate(U(doorMid), V(flip ? 0.835 : 0.165)); if (flip) x.rotate(Math.PI); x.scale(1, 0.62);
    x.fillStyle = o.sponsorInk || 'rgba(255,255,255,.85)'; x.font = 'italic 900 40px "Avenir Next Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.fillText(o.sponsor || 'SOUTHSIDE', 0, 0);
    x.restore();
  }
  // panel gaps: doors and handles on the sides, bonnet and boot shut lines on top
  x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 3;
  for (const [a, b] of [[0.1, 0.4], [0.6, 0.9]]) {
    for (const dx of st.doorX) { x.beginPath(); x.moveTo(U(dx), V(a)); x.lineTo(U(dx), V(b)); x.stroke(); }
    // door handles
    for (let i = 0; i < st.doorX.length - 1; i++) { const hx = st.doorX[i + 1] + 0.12; x.fillStyle = 'rgba(10,10,10,.8)'; x.fillRect(U(hx), V((a + b) / 2 + (a < 0.5 ? 0.09 : -0.07)) - 5, 0.16 / L * W, 10); }
  }
  for (const sx of [st.cabin.xa + 0.06, st.x1 - 0.32]) { x.beginPath(); x.moveTo(U(sx), V(0.4)); x.lineTo(U(sx), V(0.6)); x.stroke(); }
  for (const vv of [0.42, 0.58]) { x.beginPath(); x.moveTo(U(st.cabin.xa + 0.06), V(vv)); x.lineTo(U(st.x1 - 0.32), V(vv)); x.stroke(); }
  x.beginPath(); x.moveTo(U(st.x0 + 0.3), V(0.42)); x.lineTo(U(st.cabin.xb - 0.08), V(0.42)); x.lineTo(U(st.cabin.xb - 0.08), V(0.58)); x.lineTo(U(st.x0 + 0.3), V(0.58)); x.stroke();
  // fuel flap on the rear quarter
  x.beginPath(); x.arc(U(st.wheelX[1] + 0.5), V(0.31), 18, 0, TAU); x.stroke();
  // a bit of road grime low down
  for (const [a, b] of [[0, 0.1], [0.9, 1]]) { const gr = x.createLinearGradient(0, V(a), 0, V(b)); gr.addColorStop(a < 0.5 ? 0 : 1, 'rgba(20,16,12,.55)'); gr.addColorStop(a < 0.5 ? 1 : 0, 'rgba(20,16,12,0)'); x.fillStyle = gr; x.fillRect(0, Math.min(V(a), V(b)), W, Math.abs(V(b) - V(a))); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- lofted body
function bodyGeometry(st) {
  const NX = 220, NJ = 80, xm = (st.x0 + st.x1) / 2, hl = (st.x1 - st.x0) / 2;
  const pos = [], uv = [], idx = [];
  const prof = new Array(401);
  for (let i = 0; i <= NX; i++) {
    const t = -1 + 2 * i / NX, x = xm + hl * Math.sin(t * Math.PI / 2) * 0.99999; // denser stations at the ends
    const un = Math.abs((x - xm) / hl);
    let hw = st.W / 2 * Math.pow(Math.max(0, 1 - Math.pow(un, 5)), 1 / 5);
    hw *= 1 - 0.07 * smooth(0.9, 2.3, x);                                  // the nose narrows
    for (const wx of st.wheelX) hw += 0.035 * Math.exp(-Math.pow((x - wx) / 0.55, 2)) * (hw > 0.3 ? 1 : 0); // fender bulges
    const yb = st.bottom(x), yt = st.top(x), yc = (yb + yt) / 2, hh = (yt - yb) / 2;
    // dense superellipse section, then resampled evenly by arc length so the flat sides get vertices too
    let len = 0; const cum = [0];
    for (let k = 0; k <= 400; k++) {
      const th = -Math.PI / 2 + TAU * k / 400, c = Math.cos(th), s = Math.sin(th);
      let z = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / 4.2), y = yc + hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / 3.4);
      const yn = hh > 0 ? (y - yc) / hh : 0;
      z *= 1 - 0.07 * Math.pow(clamp(yn, 0, 1), 2) - 0.1 * Math.pow(clamp(-yn, 0, 1), 3); // tumblehome, tucked sills
      prof[k] = [z, y]; if (k) { len += Math.hypot(z - prof[k - 1][0], y - prof[k - 1][1]); cum.push(len); }
    }
    let k = 0;
    for (let j = 0; j <= NJ; j++) {
      const want = len * j / NJ; while (k < 399 && cum[k + 1] < want) k++;
      const f = (want - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]);
      let z = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * f, y = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * f;
      pos.push(x, y, z); uv.push((x - st.x0) / (st.x1 - st.x0), j / NJ);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NJ; j++) {
    const a = i * (NJ + 1) + j, b = a + NJ + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

// the glasshouse: a loft from the windscreen to the rear glass. Faces get the paint group on the roof
// and pillars, glass elsewhere, and black trim on the B-pillar.
function cabinGeometry(st) {
  const C = st.cabin, NX = 60, NJ = 40;
  const topAt = keys([[C.xb, 0], [C.xb + (C.xr2 - C.xb) * 0.55, 0.82], [C.xr2, 0.98], [(C.xr1 + C.xr2) / 2, 1], [C.xr1, 0.98], [C.xr1 + (C.xa - C.xr1) * 0.45, 0.8], [C.xa, 0]]);
  const pos = [], idx = [], kind = [];
  for (let i = 0; i <= NX; i++) {
    const x = C.xb + (C.xa - C.xb) * i / NX;
    const base = st.top(x) - 0.04, top = base + (C.roof - base) * topAt(x);
    for (let j = 0; j <= NJ; j++) {
      const ph = Math.PI * j / NJ, c = Math.cos(ph), s = Math.sin(ph);
      const yy = Math.pow(s, 2 / 3.2);
      const y = base + (top - base) * yy;
      const hw = C.wBase + (C.wRoof - C.wBase) * yy;
      pos.push(x, y, hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / 3.2));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const groups = [[], [], []]; // 0 paint, 1 glass, 2 trim
  const bx = st.doorX.length > 2 ? st.doorX[1] + 0.02 : (C.xr1 + C.xr2) / 2 - 0.12;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NJ; j++) {
    const a = i * (NJ + 1) + j, b = a + NJ + 1, x = C.xb + (C.xa - C.xb) * (i + 0.5) / NX, ph = (j + 0.5) / NJ;
    const rail = (ph > 0.3 && ph < 0.36) || (ph > 0.64 && ph < 0.7);
    const roof = ph >= 0.36 && ph <= 0.64 && x < C.xr1 + 0.06 && x > C.xr2 - 0.12;
    const side = ph < 0.3 || ph > 0.7;
    const bpillar = side && Math.abs(x - bx) < 0.06;
    const edge = (side && (ph < 0.06 || ph > 0.94));
    const grp = roof || rail ? 0 : bpillar || edge ? 2 : 1;
    groups[grp].push(a, b, a + 1, b, b + 1, a + 1);
  }
  const all = []; let start = 0;
  for (let m = 0; m < 3; m++) { all.push(...groups[m]); g.addGroup(start, groups[m].length, m); start += groups[m].length; }
  g.setIndex(all); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- wheels
function wheel(st, o, side) {
  const R = st.wheelR, rimR = R * 0.7, Wd = 0.27;
  const steer = new THREE.Group(), spin = new THREE.Group(); steer.add(spin);
  // tyre: a lathed section with rounded shoulders, axis along Z
  const pts = [];
  for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + Math.PI * k / 16; pts.push(new THREE.Vector2(rimR + (R - rimR) * (0.55 + 0.45 * Math.pow(Math.cos(a), 0.5)), Wd / 2 * Math.sin(a))); }
  const tg = new THREE.LatheGeometry(pts, 40); tg.rotateX(Math.PI / 2);
  const tyre = new THREE.Mesh(tg, o.M.tyre); tyre.castShadow = true; spin.add(tyre);
  // tread blocks: a thin ring of grooves
  const tread = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.002, R + 0.002, Wd * 0.7, 40, 1, true), o.M.tread); tread.rotation.x = Math.PI / 2; spin.add(tread);
  // rim barrel, lip, spokes, centre cap, lug nuts
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, Wd * 0.9, 32, 1, true), o.M.rimDark); barrel.rotation.x = Math.PI / 2; spin.add(barrel);
  const face = side * Wd * 0.38;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.01, 0.014, 8, 40), o.M.rimLip); lip.position.z = face; spin.add(lip);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.98, rimR * 0.98, 0.01, 32), o.M.rimDark); dish.rotation.x = Math.PI / 2; dish.position.z = face - side * 0.06; spin.add(dish);
  const n = o.spokes || 6;
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    for (const off of o.split ? [-0.09, 0.09] : [0]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(o.split ? 0.032 : 0.05, rimR * 0.82, 0.03), o.M.rim);
      sp.geometry.translate(0, rimR * 0.48, 0); sp.rotation.z = a + off; sp.position.z = face - side * 0.012; sp.rotation.y = side * 0.12; spin.add(sp);
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20), o.M.rim); hub.rotation.x = Math.PI / 2; hub.position.z = face; spin.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), o.M.capMat); cap.rotation.x = Math.PI / 2; cap.position.z = face + side * 0.026; spin.add(cap);
  for (let i = 0; i < 5; i++) { const a = TAU * i / 5, nut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6), o.M.chrome); nut.rotation.x = Math.PI / 2; nut.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, face + side * 0.012); spin.add(nut); }
  // brake disc spins; the caliper stays put
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.86, rimR * 0.86, 0.03, 32), o.M.disc); disc.rotation.x = Math.PI / 2; disc.position.z = face - side * 0.1; spin.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.07), o.M.caliper); cal.position.set(-0.11, 0.1, face - side * 0.085); cal.rotation.z = 0.6; steer.add(cal);
  return { steer, spin };
}

// ---------------------------------------------------------------- shared materials
let SH = null;
function shared() {
  if (SH) return SH;
  const tread = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#141414'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#050505'; for (let i = 0; i < 512; i += 16) { x.fillRect(i, 0, 5, 64); x.fillRect(i + 8, 10, 3, 44); } x.fillRect(0, 22, 512, 4); x.fillRect(0, 40, 512, 4); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return t; })();
  const hex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#050506'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#2a2c30'; x.lineWidth = 3; for (let r = 0; r < 9; r++) for (let q = 0; q < 9; q++) { const cx = q * 16 + (r % 2) * 8, cy = r * 14; x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); } x.closePath(); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1.5); return t; })();
  const pool = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,240,215,.55)'); g.addColorStop(0.5, 'rgba(255,235,205,.18)'); g.addColorStop(1, 'rgba(255,235,205,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  SH = {
    tyre: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 }),
    tread: new THREE.MeshStandardMaterial({ map: tread, roughness: 0.95, color: 0x8a8a8a }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.12, metalness: 1 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x6a6a6c, roughness: 0.35, metalness: 0.9 }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.35, metalness: 0.4 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6 }),
    grille: new THREE.MeshStandardMaterial({ map: hex, roughness: 0.5, metalness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0e13, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.84, clearcoat: 1, envMapIntensity: 1.8 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0, transparent: true, opacity: 0.25, clearcoat: 1 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 2.4 }),
    drl: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdff0ff).multiplyScalar(2.2), toneMapped: false }),
    reflector: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.15, metalness: 1 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85 }),
    liner: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9, side: THREE.BackSide }),
    reverse: new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.1, metalness: 0.3, emissive: 0x404448, emissiveIntensity: 0.4 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0x8fa0b0, roughness: 0.05, metalness: 1 }),
    skin: new THREE.MeshStandardMaterial({ color: 0x8a5a40, roughness: 0.6 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.9 }),
    cage: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.4, metalness: 0.8 }),
    pool: new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    plate: (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e9e6dc'; x.fillRect(0, 0, 256, 64); x.strokeStyle = '#222'; x.lineWidth = 4; x.strokeRect(3, 3, 250, 58); x.fillStyle = '#1a1a1a'; x.font = 'bold 40px "DIN Condensed", "Avenir Next Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }); },
  };
  return SH;
}

// cut a round opening in the paint around each wheel, in the car's own space (sharp at any distance)
function cutArches(mat, st, r) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarPos = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarPos;').replace('void main() {', `void main() {
      if (abs(vCarPos.z) > 0.42 && (length(vCarPos.xy - vec2(${st.wheelX[0].toFixed(3)}, ${st.wheelR.toFixed(3)})) < ${r.toFixed(3)} || length(vCarPos.xy - vec2(${st.wheelX[1].toFixed(3)}, ${st.wheelR.toFixed(3)})) < ${r.toFixed(3)})) discard;`);
  };
  mat.customProgramCacheKey = () => 'arch' + st.wheelX.join() + r;
}

// ---------------------------------------------------------------- the car
// o: { style, color, number, stripe, flash, sponsor, rim (hex), spokes, split, caliper, plate, shirt }
export function makeRaceCar(o) {
  const st = STYLES[o.style] || STYLES.coupe, S = shared(), g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ map: livery(st, o), metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });
  const archR = st.wheelR + 0.075;
  cutArches(paint, st, archR);
  const bodyGeo = bodyGeometry(st);
  const body = new THREE.Mesh(bodyGeo, paint); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // wheel wells: a dark liner behind each opening and a painted lip around its edge
  const lipMat = new THREE.MeshPhysicalMaterial({ color: o.color, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const bp = bodyGeo.attributes.position;
  for (const wx of st.wheelX) {
    let side = 0; for (let i = 0; i < bp.count; i++) { const vx = bp.getX(i), vy = bp.getY(i); if (Math.abs(vx - wx) < 0.06 && vy > st.wheelR + archR * 0.6 && vy < st.wheelR + archR * 0.95) side = Math.max(side, Math.abs(bp.getZ(i))); }
    for (const s of [-1, 1]) {
      const lg = new THREE.CylinderGeometry(archR - 0.005, archR - 0.005, side - 0.42, 28, 1, true, Math.PI / 2 - 0.5, Math.PI + 1.0); lg.rotateX(Math.PI / 2);
      const liner = new THREE.Mesh(lg, S.liner); liner.position.set(wx, st.wheelR, s * (0.42 + side) / 2); g.add(liner);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.022, 8, 40, Math.PI + 0.3), lipMat); lip.rotation.z = -0.15; lip.position.set(wx, st.wheelR, s * (side - 0.012)); g.add(lip);
    }
  }
  const trim = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.5, metalness: 0.3 });
  const roofPaint = new THREE.MeshPhysicalMaterial({ color: o.roof ?? o.color, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const cab = new THREE.Mesh(cabinGeometry(st), [roofPaint, S.glass, trim]); cab.castShadow = true; g.add(cab);
  const { x0, x1, W } = st, C = st.cabin;
  const B = (w, h, d, m, x, y, z, rz = 0, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(0, ry, rz); g.add(b); return b; };
  // aero: splitter, skirts, diffuser with strakes
  B(0.5, 0.025, W * 0.92, S.carbon, x1 - 0.28, st.bottom(x1 - 0.2) - 0.02, 0);
  for (const s of [-1, 1]) B(st.wheelX[0] - st.wheelX[1] - 1.0, 0.06, 0.06, S.carbon, (st.wheelX[0] + st.wheelX[1]) / 2, 0.2, s * (W / 2 - 0.13));
  B(0.4, 0.05, W * 0.75, S.carbon, x0 + 0.22, 0.24, 0);
  for (let i = -2; i <= 2; i++) B(0.36, 0.1, 0.012, S.carbon, x0 + 0.24, 0.29, i * 0.2, -0.25);
  // front: grille, lower intake, projector headlights with LED brows
  const nose = x1 - 0.03;
  B(0.04, 0.14, W * 0.42, S.grille, nose - 0.04, st.bottom(nose) + 0.2, 0);
  B(0.04, 0.09, W * 0.66, S.grille, nose - 0.02, st.bottom(nose) + 0.06, 0);
  for (const s of [-1, 1]) {
    const hx = x1 - 0.2, hy = st.top(hx) - 0.07, hz = s * (W / 2 - 0.3);
    const housing = B(0.28, 0.09, 0.42, S.plastic, hx, hy, hz, -0.32); housing.rotation.y = s * 0.12;
    const refl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), S.reflector); refl.scale.set(0.5, 1, 1); refl.position.set(hx + 0.1, hy + 0.01, hz - s * 0.08); g.add(refl);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), S.head); bulb.position.set(hx + 0.13, hy + 0.01, hz - s * 0.08); g.add(bulb);
    const bulb2 = bulb.clone(); bulb2.position.z = hz + s * 0.08; g.add(bulb2);
    const brow = B(0.02, 0.016, 0.36, S.drl, hx + 0.12, hy + 0.05, hz, -0.32); brow.rotation.y = s * 0.12;
    const lens = B(0.3, 0.1, 0.44, S.lens, hx + 0.01, hy + 0.012, hz, -0.32); lens.rotation.y = s * 0.12;
  }
  // rear: full-width LED bar and corner clusters (the brake material), plate, exhausts
  const brake = new THREE.MeshStandardMaterial({ color: 0x3a0000, emissive: 0xff1414, emissiveIntensity: 1.0 });
  const ty = st.top(x0 + 0.05) - 0.06;
  B(0.03, 0.03, W * 0.7, brake, x0 + 0.02, ty, 0);
  for (const s of [-1, 1]) { B(0.05, 0.09, 0.3, brake, x0 + 0.04, ty - 0.03, s * (W / 2 - 0.25)); B(0.04, 0.03, 0.08, S.reverse, x0 + 0.03, ty - 0.1, s * (W / 2 - 0.25)); }
  B(0.02, 0.11, 0.42, S.plate(o.plate || 'SS ' + o.number), x0 - 0.0, st.bottom(x0) + 0.2, 0);
  for (const s of o.quad ? [-0.52, -0.38, 0.38, 0.52] : [-0.45, 0.45]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.2, 18, 1, true), S.chrome); ex.rotation.z = Math.PI / 2; ex.position.set(x0 + 0.05, 0.27, s); g.add(ex);
    const soot = new THREE.Mesh(new THREE.CircleGeometry(0.044, 16), new THREE.MeshBasicMaterial({ color: 0x050403 })); soot.rotation.y = -Math.PI / 2; soot.position.set(x0 - 0.02, 0.27, s); g.add(soot);
  }
  // wing or ducktail
  if (st.wing) {
    const prof = new THREE.Shape(); prof.moveTo(0.18, 0); prof.bezierCurveTo(0.1, 0.05, -0.1, 0.06, -0.2, 0.025); prof.lineTo(-0.2, 0.0); prof.bezierCurveTo(-0.05, 0.0, 0.1, -0.012, 0.18, 0);
    const wg = new THREE.ExtrudeGeometry(prof, { depth: W * 0.92, bevelEnabled: false }); wg.translate(0, 0, -W * 0.46);
    const wing = new THREE.Mesh(wg, S.carbon); wing.position.set(x0 + 0.3, 1.2, 0); wing.rotation.z = -0.1; wing.castShadow = true; g.add(wing);
    for (const s of [-1, 1]) { B(0.36, 0.2, 0.012, S.carbon, x0 + 0.3, 1.2, s * W * 0.46); B(0.1, 0.25, 0.025, S.carbon, x0 + 0.38, 1.06, s * 0.55, 0.25); }
  }
  if (st.ducktail) { const d = B(0.32, 0.05, W * 0.84, S.carbon, x0 + 0.24, st.top(x0 + 0.24) + 0.02, 0, -0.2); d.castShadow = true; }
  // mirrors and a bonnet vent
  for (const s of [-1, 1]) {
    const mx = C.xa - 0.14, my = st.top(mx) + 0.13, mz = s * (W / 2 + 0.06);
    B(0.06, 0.025, W / 2 - C.wBase + 0.05, S.carbon, mx + 0.02, my - 0.05, s * (C.wBase + W / 2) / 2, 0.3);
    const hsg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.17, 2, 2, 2), lipMat); hsg.position.set(mx, my, mz); hsg.rotation.set(0, -s * 0.08, -0.08); g.add(hsg);
    const p = hsg.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) { p.setY(i, p.getY(i) * 0.7); p.setZ(i, p.getZ(i) * 0.85); } hsg.geometry.computeVertexNormals();
    B(0.005, 0.065, 0.14, S.mirror, mx - 0.062, my, mz, -0.08, -s * 0.08);
  }
  if (o.vent) for (const s of [-1, 1]) B(0.3, 0.015, 0.18, S.grille, (C.xa + x1) / 2 + 0.05, st.top((C.xa + x1) / 2 + 0.05) + 0.004, s * 0.32, -0.07);
  // cabin: seats, dash, wheel, a cage on the coupes, and the driver
  const dash = B(0.25, 0.12, C.wBase * 1.6, S.seat, C.xa - 0.28, st.top(C.xa) + 0.0, 0);
  const sz = 0.38; // driver sits on the +Z side
  for (const s of [-1, 1]) { B(0.5, 0.1, 0.48, S.seat, -0.32, 0.42, s * sz); const back = B(0.1, 0.62, 0.46, S.seat, -0.62, 0.72, s * sz, -0.18); back.castShadow = false; }
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), S.seat); sw.position.set(C.xa - 0.48, st.top(C.xa) + 0.05, sz); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.4; g.add(sw);
  if (st.wing) {
    const tube = (a, b) => { const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, d.length(), 8), S.cage); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const s of [-1, 1]) { tube(V(-0.85, 0.45, s * 0.6), V(-0.72, C.roof - 0.08, s * 0.5)); tube(V(-0.72, C.roof - 0.08, s * 0.5), V(0.25, C.roof - 0.1, s * 0.5)); tube(V(-0.72, C.roof - 0.08, s * 0.5), V(-1.2, 0.8, s * 0.45)); }
    tube(V(-0.72, C.roof - 0.08, -0.5), V(-0.72, C.roof - 0.08, 0.5)); tube(V(-0.85, 0.45, -0.6), V(-0.72, C.roof - 0.08, 0.5));
  }
  const shirt = new THREE.MeshStandardMaterial({ color: o.shirt ?? 0x1c1f24, roughness: 0.85 });
  const torso = B(0.24, 0.42, 0.36, shirt, -0.5, 0.78, sz, -0.18);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), S.skin); head.scale.set(1.08, 1.15, 0.95); head.position.set(-0.47, 1.1, sz); g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, TAU, 0, Math.PI * 0.55), S.hair); hair.position.set(-0.49, 1.12, sz); hair.rotation.z = 0.35; g.add(hair);
  for (const s of [-1, 1]) { const arm = B(0.42, 0.075, 0.075, shirt, -0.28, 0.88, sz + s * 0.15, -0.35); arm.rotation.y = -s * 0.25; }
  // wheels
  const M = { tyre: S.tyre, tread: S.tread, chrome: S.chrome, disc: S.disc, rim: new THREE.MeshStandardMaterial({ color: o.rim ?? 0x2b2d31, roughness: 0.28, metalness: 0.9 }), rimDark: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.5, metalness: 0.7 }), rimLip: S.chrome, capMat: new THREE.MeshStandardMaterial({ color: o.caliper ?? 0xc81414, roughness: 0.4, metalness: 0.3 }), caliper: new THREE.MeshStandardMaterial({ color: o.caliper ?? 0xc81414, roughness: 0.4, metalness: 0.3 }) };
  const wheels = [];
  for (const wx of st.wheelX) for (const s of [-1, 1]) {
    const w = wheel(st, { M, spokes: o.spokes, split: o.split }, s); w.steer.position.set(wx, st.wheelR, s * st.track); g.add(w.steer);
    wheels.push({ ...w, front: wx > 0 });
  }
  // headlight pool on the floor ahead of the car
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.5), S.pool); pool.rotation.x = -Math.PI / 2; pool.position.set(x1 + 4.6, 0.03, 0); g.add(pool);
  g.userData = { wheels, brakeMat: brake, paint: { color: new THREE.Color(o.color) }, pool, race: true };
  return g;
}

// Street furniture and vehicles, all modelled in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd } from './textures.js';

const M = {
  chrome: new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.15, metalness: 1 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.6 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 2.2 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 1.6 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.45, metalness: 0.8 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 0.5, metalness: 0.7 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8a867d, roughness: 0.85 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.7 }),
  green: new THREE.MeshStandardMaterial({ color: 0x1f4a2e, roughness: 0.6, metalness: 0.4 }),
  red: new THREE.MeshStandardMaterial({ color: 0x9b1414, roughness: 0.4, metalness: 0.3 }),
  bulbSodium: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb45c, emissiveIntensity: 6 }),
};
export { M as PropMaterials };

// ---------------------------------------------------------------- cars
const CAR_COLORS = [0x8c1a1a, 0x1b2f5a, 0x111111, 0xbfc3c7, 0x2c4a2f, 0x6b5a3a, 0xe0ddd5, 0x3a1f4f, 0x7a7d80, 0xc79a1c];
function sideProfile(kind) {
  // car points down +X in the shape; extruded along Z (width)
  const s = new THREE.Shape();
  const P = {
    sedan: [[-2.3, 0.35], [-2.35, 0.8], [-2.1, 0.95], [-1.05, 1.0], [-0.55, 1.45], [0.75, 1.45], [1.35, 1.0], [2.25, 0.88], [2.35, 0.45], [2.2, 0.3]],
    taxi: [[-2.3, 0.35], [-2.35, 0.8], [-2.1, 0.95], [-1.05, 1.0], [-0.55, 1.47], [0.75, 1.47], [1.35, 1.0], [2.25, 0.88], [2.35, 0.45], [2.2, 0.3]],
    sports: [[-2.2, 0.3], [-2.25, 0.72], [-1.9, 0.82], [-0.9, 0.9], [-0.35, 1.22], [0.45, 1.22], [1.35, 0.86], [2.3, 0.66], [2.35, 0.38], [2.2, 0.28]],
    van: [[-2.5, 0.38], [-2.55, 2.1], [-2.3, 2.2], [1.1, 2.2], [1.7, 1.25], [2.45, 1.05], [2.5, 0.45], [2.35, 0.35]],
    police: [[-2.3, 0.35], [-2.35, 0.8], [-2.1, 0.95], [-1.05, 1.0], [-0.55, 1.45], [0.75, 1.45], [1.35, 1.0], [2.25, 0.88], [2.35, 0.45], [2.2, 0.3]],
  }[kind];
  s.moveTo(P[0][0], P[0][1]); for (const [x, y] of P.slice(1)) s.lineTo(x, y); s.closePath();
  // wheel arches
  for (const wx of [-1.45, 1.4]) { const h = new THREE.Path(); h.absarc(wx, 0.33, 0.43, 0, Math.PI, false); }
  return s;
}

export function makeCar(kind = 'sedan', color) {
  const g = new THREE.Group();
  const c = color ?? CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)];
  const paint = new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const W = kind === 'van' ? 2.0 : kind === 'sports' ? 1.9 : 1.82;
  const geo = new THREE.ExtrudeGeometry(sideProfile(kind), { depth: W, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 3, curveSegments: 4 });
  geo.translate(0, 0, -W / 2);
  const body = new THREE.Mesh(geo, paint); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // glasshouse: inset slab
  const top = kind === 'van' ? null : (kind === 'sports' ? 1.2 : 1.43);
  if (top) {
    const gs = new THREE.Shape();
    const xs = kind === 'sports' ? [-0.82, -0.33, 0.43, 1.25] : [-0.98, -0.52, 0.72, 1.28];
    gs.moveTo(xs[0], 0.98); gs.lineTo(xs[1], top - 0.04); gs.lineTo(xs[2], top - 0.04); gs.lineTo(xs[3], 0.98); gs.closePath();
    const gg = new THREE.ExtrudeGeometry(gs, { depth: W + 0.12, bevelEnabled: false }); gg.translate(0, 0, -(W + 0.12) / 2);
    g.add(new THREE.Mesh(gg, M.glass));
  } else {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, W - 0.2), M.glass); ws.position.set(1.62, 1.55, 0); g.add(ws);
  }
  // wheels
  const wg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20); wg.rotateX(Math.PI / 2);
  const hg = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12); hg.rotateX(Math.PI / 2);
  for (const wx of [-1.45, 1.42]) for (const wz of [-W / 2, W / 2]) {
    const w = new THREE.Mesh(wg, M.rubber); w.position.set(wx, 0.36, wz); w.castShadow = true; g.add(w);
    const h = new THREE.Mesh(hg, M.chrome); h.position.set(wx, 0.36, wz + Math.sign(wz) * 0.01); g.add(h);
  }
  // lights
  const fl = new THREE.BoxGeometry(0.06, 0.12, 0.38);
  for (const wz of [-W / 2 + 0.3, W / 2 - 0.3]) {
    const h = new THREE.Mesh(fl, M.head); h.position.set(kind === 'van' ? 2.5 : 2.33, 0.72, wz); g.add(h);
    const t = new THREE.Mesh(fl, M.tail); t.position.set(kind === 'van' ? -2.56 : -2.36, 0.75, wz); g.add(t);
  }
  if (kind === 'taxi') {
    paint.color.set(0xe6b81e);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), new THREE.MeshStandardMaterial({ color: 0xffe07a, emissive: 0xffd040, emissiveIntensity: 1.5 }));
    sign.position.set(0.1, 1.58, 0); g.add(sign);
  }
  if (kind === 'police') {
    paint.color.set(0x0d0f14);
    const bar = new THREE.Group();
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff1020, emissiveIntensity: 3 }));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0x000030, emissive: 0x1040ff, emissiveIntensity: 3 }));
    r.position.z = 0.3; b.position.z = -0.3; bar.add(r, b); bar.position.set(0.1, 1.53, 0); g.add(bar);
    g.userData.lightbar = { r, b };
    // white doors
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, W + 0.17), new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, clearcoat: 1, roughness: 0.3 }));
    door.position.set(0.1, 0.72, 0); g.add(door);
  }
  g.userData.paint = paint;
  return g;
}

// ---------------------------------------------------------------- street furniture
export function streetLampGeometry() {
  const pole = new THREE.CylinderGeometry(0.09, 0.13, 7.2, 10); pole.translate(0, 3.6, 0);
  const base = new THREE.CylinderGeometry(0.22, 0.26, 0.6, 10); base.translate(0, 0.3, 0);
  const arm = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8); arm.rotateZ(Math.PI / 2); arm.translate(1.05, 7.05, 0);
  const head = new THREE.CylinderGeometry(0.18, 0.34, 0.22, 12); head.translate(2.1, 6.95, 0);
  return { body: mergeGeometries([pole, base, arm, head]), bulb: (() => { const b = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12); b.translate(2.1, 6.83, 0); return b; })() };
}

export function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunkG = new THREE.CylinderGeometry(0.12 * scale, 0.22 * scale, 3 * scale, 8); trunkG.translate(0, 1.5 * scale, 0);
  const trunk = new THREE.Mesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 }));
  trunk.castShadow = true; g.add(trunk);
  const leafGeos = [];
  for (let i = 0; i < 9; i++) {
    const r = (0.9 + rnd() * 0.8) * scale;
    const ig = new THREE.IcosahedronGeometry(r, 1);
    const p = ig.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = 1 + (rnd() - 0.5) * 0.35; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.85, p.getZ(k) * s); }
    const a = rnd() * Math.PI * 2, d = rnd() * 1.3 * scale;
    ig.translate(Math.cos(a) * d, (3.2 + rnd() * 1.6) * scale, Math.sin(a) * d);
    leafGeos.push(ig);
  }
  const lg = mergeGeometries(leafGeos.map((q) => q.toNonIndexed()));
  const colors = []; const lp = lg.attributes.position;
  for (let k = 0; k < lp.count; k += 3) { const v = 0.6 + rnd() * 0.5; for (let j = 0; j < 3; j++) colors.push(0.07 * v, 0.17 * v, 0.06 * v); }
  lg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  lg.computeVertexNormals();
  const leaves = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }));
  leaves.castShadow = true; leaves.receiveShadow = true; g.add(leaves);
  return g;
}

export function makeBench() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.11), M.wood); s.position.set(0, 0.46, -0.2 + i * 0.13); s.castShadow = true; g.add(s); }
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.11, 0.05), M.wood); s.position.set(0, 0.62 + i * 0.14, -0.3); s.rotation.x = -0.15; s.castShadow = true; g.add(s); }
  for (const x of [-0.75, 0.75]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.55), M.darkMetal); l.position.set(x, 0.42, -0.05); g.add(l); }
  return g;
}

export function makeDumpster() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.25, 1.2), M.green); body.position.y = 0.72; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 1.25), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })); lid.position.set(0, 1.38, 0.02); lid.rotation.x = -0.12; g.add(lid);
  for (const x of [-0.8, 0.8]) for (const z of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), M.rubber); w.rotation.x = Math.PI / 2; w.position.set(x, 0.08, z); g.add(w); }
  // trash bags
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.25, metalness: 0.2 })); b.scale.set(1, 0.8, 1); b.position.set(-0.6 + i * 0.6 + rnd() * 0.2, 0.25, 0.85 + rnd() * 0.3); b.castShadow = true; g.add(b); }
  return g;
}

export function makeHydrant() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.6, 12), M.red); b.position.y = 0.3; g.add(b);
  const t = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.red); t.position.y = 0.6; g.add(t);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), M.red); n.rotation.z = Math.PI / 2; n.position.y = 0.42; g.add(n);
  g.children.forEach((m) => (m.castShadow = true));
  return g;
}

export function makeTrashCan() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.95, 14, 1, true), M.darkMetal); c.position.y = 0.48; c.castShadow = true;
  c.material = c.material.clone(); c.material.side = THREE.DoubleSide; g.add(c);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14), M.darkMetal); lid.position.y = 0.97; g.add(lid);
  return g;
}

export function makeFountain() {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 10, 48), M.stone); rim.rotation.x = Math.PI / 2; rim.position.y = 0.55; rim.castShadow = true; rim.receiveShadow = true; g.add(rim);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.3, 0.6, 48, 1, true), M.stone); wall.position.y = 0.3; g.add(wall);
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.1, 48), new THREE.MeshPhysicalMaterial({ color: 0x0a1820, roughness: 0.02, metalness: 0.1, transmission: 0, clearcoat: 1, envMapIntensity: 2 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.42; g.add(water);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 2.2, 16), M.stone); col.position.y = 1.1; col.castShadow = true; g.add(col);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.stone); bowl.position.y = 2.6; bowl.scale.y = 0.35; bowl.castShadow = true; g.add(bowl);
  
  g.userData.water = water;
  return g;
}

export function makeBollard() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 10), M.darkMetal); m.position.y = 0.45; m.castShadow = true; return m;
}

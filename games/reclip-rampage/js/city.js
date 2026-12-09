// The city: 5x5 blocks around a central park, built on load from a fixed seed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import * as P from './props.js';

export const BLOCK = 44, ROAD = 14, PITCH = BLOCK + ROAD, N = 5;
export const HALF = (N * PITCH) / 2;
const SIDEWALK = 3.6;
const CURB = 0.15;

const blockCenter = (i, j) => new THREE.Vector2((i - (N - 1) / 2) * PITCH, (j - (N - 1) / 2) * PITCH);

// Block programme. [i][j] with i = x (west->east), j = z (north->south)
const PLAN = {
  '2,2': 'park', '2,1': 'hotel', '1,2': 'gunshop', '3,2': 'club', '0,2': 'police', '2,3': 'bank',
  '1,1': 'tech', '4,1': 'warehouse', '4,2': 'fightclub', '4,3': 'warehouse', '3,3': 'alleys', '1,3': 'alleys',
  '0,0': 'garage', '3,1': 'offices', '2,0': 'offices', '1,0': 'residential', '3,0': 'residential', '4,0': 'warehouse',
  '0,1': 'residential', '0,3': 'residential', '0,4': 'residential', '1,4': 'residential', '2,4': 'basement', '3,4': 'residential', '4,4': 'warehouse',
};
const AREA_NAMES = { park: 'CENTRAL PLAZA', hotel: 'DOWNTOWN', gunshop: 'MARKET STREET', club: 'NEON ROW', police: 'PRECINCT 9', bank: 'FINANCIAL', tech: 'VECTRA CAMPUS',
  warehouse: 'WAREHOUSE DISTRICT', fightclub: 'WAREHOUSE DISTRICT', alleys: 'THE NARROWS', garage: 'SOUTHSIDE GARAGES', offices: 'DOWNTOWN', residential: 'OLD TOWN', basement: 'THE UNDERPASS' };

export function buildCity(scene, onProgress = () => {}) {
  T.reseed(4242);
  const root = new THREE.Group(); scene.add(root);
  const colliders = []; // {minX,maxX,minZ,maxZ}
  const circles = [];   // {x,z,r}
  const lights = [];    // {x,y,z,color,intensity,dist}
  const landmarks = {};
  const alleys = [];
  const doors = [];
  const vents = [];

  // ---------------------------------------------------------------- ground
  const asph = T.asphalt();
  const groundSize = N * PITCH + 120;
  asph.map.repeat.set(groundSize / 9, groundSize / 9); asph.roughnessMap.repeat.copy(asph.map.repeat);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), new THREE.MeshStandardMaterial({ map: asph.map, roughnessMap: asph.roughnessMap, roughness: 1, metalness: 0.05, envMapIntensity: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);

  const conc = T.concrete([112, 110, 104]);
  const walkMat = new THREE.MeshStandardMaterial({ map: conc.map, roughnessMap: conc.roughnessMap, roughness: 1, envMapIntensity: 0.6 });
  const alleyConc = T.concrete([70, 68, 64]);
  const alleyMat = new THREE.MeshStandardMaterial({ map: alleyConc.map, roughnessMap: alleyConc.roughnessMap, roughness: 1 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8d8a83, roughness: 0.75 });
  const grass = T.grassTex();
  const grassMat = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 });

  const walkGeos = [], curbGeos = [], alleyGeos = [];
  const worldUV = (g, s) => { // planar xz UVs in metres
    const p = g.attributes.position, uv = g.attributes.uv;
    g.updateMatrixWorld?.();
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s);
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const c = blockCenter(i, j);
    // sidewalk slab: full block
    const g = new THREE.BoxGeometry(BLOCK, CURB, BLOCK); g.translate(c.x, CURB / 2, c.y);
    worldUV(g, 6); walkGeos.push(g);
    // curb lip
    for (const [w, d, ox, oz] of [[BLOCK + 0.3, 0.3, 0, BLOCK / 2], [BLOCK + 0.3, 0.3, 0, -BLOCK / 2], [0.3, BLOCK, BLOCK / 2, 0], [0.3, BLOCK, -BLOCK / 2, 0]]) {
      const cg = new THREE.BoxGeometry(w, CURB + 0.02, d); cg.translate(c.x + ox, CURB / 2, c.y + oz); curbGeos.push(cg);
    }
  }
  const walk = new THREE.Mesh(mergeGeometries(walkGeos), walkMat); walk.receiveShadow = true; root.add(walk);
  const curbs = new THREE.Mesh(mergeGeometries(curbGeos), curbMat); curbs.receiveShadow = true; root.add(curbs);
  onProgress(0.15);

  // ---------------------------------------------------------------- road markings
  const lineGeos = [], yellowGeos = [];
  for (let k = 0; k <= N; k++) {
    const r = (k - N / 2) * PITCH;
    for (let s = -HALF; s < HALF; s += 6) {
      // skip intersections
      const local = ((s + HALF) % PITCH);
      if (local < ROAD / 2 + 1 || local > PITCH - ROAD / 2 - 1) continue;
      const a = new THREE.PlaneGeometry(0.15, 3); a.rotateX(-Math.PI / 2); a.translate(r - 0.13, 0.012, s + 1.5); yellowGeos.push(a);
      const b = new THREE.PlaneGeometry(0.15, 3); b.rotateX(-Math.PI / 2); b.translate(r + 0.13, 0.012, s + 1.5); yellowGeos.push(b);
      const c = new THREE.PlaneGeometry(3, 0.15); c.rotateX(-Math.PI / 2); c.translate(s + 1.5, 0.012, r - 0.13); yellowGeos.push(c);
      const d = new THREE.PlaneGeometry(3, 0.15); d.rotateX(-Math.PI / 2); d.translate(s + 1.5, 0.012, r + 0.13); yellowGeos.push(d);
    }
    // crosswalks at every intersection on this line
    for (let m = 0; m <= N; m++) {
      const q = (m - N / 2) * PITCH;
      for (const [cx, cz, rot] of [[r, q - ROAD / 2 - 1.6, 0], [r, q + ROAD / 2 + 1.6, 0], [q - ROAD / 2 - 1.6, r, 1], [q + ROAD / 2 + 1.6, r, 1]]) {
        if (Math.abs(cx) > HALF + 1 || Math.abs(cz) > HALF + 1) continue;
        for (let st = -ROAD / 2 + 0.8; st < ROAD / 2 - 0.5; st += 1.1) {
          const g = new THREE.PlaneGeometry(rot ? 2.6 : 0.6, rot ? 0.6 : 2.6); g.rotateX(-Math.PI / 2);
          g.translate(cx + (rot ? 0 : st), 0.013, cz + (rot ? st : 0)); lineGeos.push(g);
        }
      }
    }
  }
  const paintMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  root.add(new THREE.Mesh(mergeGeometries(lineGeos), paintMat(0xcfcac0)));
  root.add(new THREE.Mesh(mergeGeometries(yellowGeos), paintMat(0xc9a224)));
  onProgress(0.25);

  // ---------------------------------------------------------------- buildings
  const styles = ['office', 'brick', 'concrete', 'hotel', 'warehouse', 'tech'];
  const fac = {}; const facGeos = {};
  for (const s of styles) {
    const f = T.facade(s, 8, 8);
    fac[s] = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissiveMap, emissive: 0xffffff, emissiveIntensity: s === 'tech' ? 2.2 : 1.7, roughnessMap: f.roughnessMap, roughness: 1, metalness: s === 'office' || s === 'tech' ? 0.35 : 0.05, envMapIntensity: 1.2 });
    fac[s].userData.f = f; facGeos[s] = [];
  }
  const shopTex = [T.storefront(0), T.storefront(1), T.storefront(2)];
  const shopMats = shopTex.map((t) => new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.6 }));
  const shopGeos = shopTex.map(() => []);
  const roofMat = new THREE.MeshStandardMaterial({ map: T.roofTex(), roughness: 0.9 });
  roofMat.map.repeat.set(1, 1);
  const roofGeos = [], parapetGeos = [], acGeos = [];

  // box sides with UVs in facade-bay units; ground floor band offset
  function sides(w, h, d, x0, y0, z0, bayW, bayH, cols, rows) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x0, y0 + h / 2, z0);
    const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const nx = n.getX(i), nz = n.getZ(i), y = p.getY(i);
      let u = Math.abs(nx) > 0.5 ? p.getZ(i) : p.getX(i);
      uv.setXY(i, u / (bayW * cols), (y - y0) / (bayH * rows));
    }
    // drop top & bottom faces (indices 8..15 groups 2,3 in BoxGeometry order: +x,-x,+y,-y,+z,-z)
    const idx = g.index.array; const keep = [];
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k]; if (Math.abs(n.getY(a)) > 0.5) continue; keep.push(idx[k], idx[k + 1], idx[k + 2]);
    }
    g.setIndex(keep);
    return g;
  }
  // ---------------------------------------------------------------- architectural detail (merged per material)
  const trimGeos = [], ironGeos = [], woodGeos = [], finGeos = [];
  const awnCols = [0x7a1a1e, 0x1d4a3a, 0x24305e, 0x6a4a12];
  const awnGeos = awnCols.map(() => []);
  const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _p4 = new THREE.Vector3(), _s4 = new THREE.Vector3(1, 1, 1);
  function bx(arr, sx, sy, sz, px, py, pz, ry = 0, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    _e4.set(rx, ry, rz, 'YXZ'); _q4.setFromEuler(_e4); _m4.compose(_p4.set(px, py, pz), _q4, _s4); g.applyMatrix4(_m4);
    arr.push(g);
  }
  function cyl(arr, r0, r1, h, px, py, pz, seg = 10) { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(px, py, pz); arr.push(g); }
  // faces of a footprint: rotation and world-axis placement (windows sit on a 3.2m x 3.6m world grid)
  function faces(x, z, w, d) {
    return [
      { ry: 0, len: w, min: x - w / 2, at: (a, o) => [a, z + d / 2 + o] },
      { ry: Math.PI, len: w, min: x - w / 2, at: (a, o) => [a, z - d / 2 - o] },
      { ry: Math.PI / 2, len: d, min: z - d / 2, at: (a, o) => [x + w / 2 + o, a] },
      { ry: -Math.PI / 2, len: d, min: z - d / 2, at: (a, o) => [x - w / 2 - o, a] },
    ];
  }
  function decorate(x, z, w, d, yb, yt, style, o) {
    const F = faces(x, z, w, d), BH = 3.6, BW = 3.2;
    const floors = Math.floor((yt - yb) / BH);
    bx(trimGeos, w + 0.7, 0.45, d + 0.7, x, yt - 0.25, z); // cornice
    if (style !== 'warehouse') bx(trimGeos, w + 0.35, 0.18, d + 0.35, x, yt - 0.85, z);
    if (o.shops) bx(trimGeos, w + 0.6, 0.38, d + 0.6, x, yb - 0.05, z); // shopfront cornice
    if (style === 'concrete' || style === 'hotel') for (let r = 1; r < floors; r++) bx(trimGeos, w + 0.22, 0.14, d + 0.22, x, yb + r * BH, z);
    if (style === 'brick' || style === 'hotel') for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(trimGeos, 0.75, yt - yb, 0.75, x + sx * w / 2, (yb + yt) / 2, z + sz * d / 2);
    for (const f of F) {
      const k0 = Math.ceil((f.min + 1.2 - 1.6) / BW), k1 = Math.floor((f.min + f.len - 1.2 - 1.6) / BW);
      if (style === 'brick' || style === 'hotel' || style === 'concrete') {
        for (let k = k0; k <= k1; k++) {
          const a = k * BW + 1.6;
          for (let r = 0; r < floors; r++) {
            const y = yb + r * BH;
            let [px, pz] = f.at(a, 0.1); bx(trimGeos, 2.35, 0.1, 0.22, px, y + 0.58, pz, f.ry);
            if (style !== 'concrete') { [px, pz] = f.at(a, 0.07); bx(trimGeos, 2.3, 0.16, 0.14, px, y + 2.96, pz, f.ry); }
            if (style !== 'hotel' && r > 0 && T.rnd() < 0.05) { [px, pz] = f.at(a + (T.rnd() - 0.5) * 0.8, 0.28); bx(acGeos, 0.75, 0.5, 0.55, px, y + 0.92, pz, f.ry); }
          }
        }
      }
      if (style === 'office' || style === 'tech') for (let k = k0; k <= k1 + 1; k++) { const [px, pz] = f.at(k * BW, 0.16); bx(finGeos, 0.14, yt - yb, 0.32, px, (yb + yt) / 2, pz, f.ry); }
      if (style === 'warehouse') for (let k = k0; k <= k1 + 1; k += 2) { const [px, pz] = f.at(k * BW, 0.15); bx(trimGeos, 0.45, yt - yb, 0.3, px, (yb + yt) / 2, pz, f.ry); }
      if (o.shops) for (let a = f.min + 2.5; a < f.min + f.len - 2.5; a += 4.4 + T.rnd() * 3) {
        if (T.rnd() < 0.45) continue;
        const ci = Math.floor(T.rnd() * awnGeos.length), aw = 2.8 + T.rnd() * 1.4;
        let [px, pz] = f.at(a, 0.72); bx(awnGeos[ci], aw, 0.06, 1.5, px, yb - 0.85, pz, f.ry, 0.38);
        [px, pz] = f.at(a, 1.42); bx(awnGeos[ci], aw, 0.32, 0.04, px, yb - 1.29, pz, f.ry);
      }
    }
    // fire escapes on brick / concrete walk-ups
    if ((style === 'brick' || style === 'concrete') && floors >= 3 && T.rnd() < 0.75) {
      const order = [0, 1, 2, 3].sort(() => T.rnd() - 0.5), nF = T.rnd() < 0.35 ? 2 : 1;
      for (let q = 0; q < nF; q++) {
        const f = F[order[q]]; if (f.len < 10) continue;
        const c = (Math.ceil((f.min + 3.2) / BW) + Math.floor(T.rnd() * Math.max(1, (f.len - 6.4) / BW))) * BW;
        if (c + 3 > f.min + f.len - 0.4) continue;
        const PW = 5.8, PD = 1.15;
        for (let r = 0; r < floors; r++) {
          const y = yb + r * BH + 0.5;
          let [px, pz] = f.at(c, PD / 2); bx(ironGeos, PW, 0.07, PD, px, y, pz, f.ry);
          for (const s of [-PW / 2, PW / 2]) { [px, pz] = f.at(c + s, PD / 2); bx(ironGeos, 0.04, 0.04, PD, px, y + 1.0, pz, f.ry); }
          [px, pz] = f.at(c, PD); bx(ironGeos, PW, 0.05, 0.05, px, y + 1.0, pz, f.ry); bx(ironGeos, PW, 0.03, 0.03, px, y + 0.5, pz, f.ry);
          for (const s of [-PW / 2, 0, PW / 2]) { [px, pz] = f.at(c + s, PD); bx(ironGeos, 0.05, 1.0, 0.05, px, y + 0.5, pz, f.ry); }
          if (r < floors - 1) { [px, pz] = f.at(c, PD * 0.62); bx(ironGeos, Math.hypot(BH, 3.4), 0.06, 0.55, px, y + BH / 2, pz, f.ry, 0, Math.atan2(BH, 3.4) * (r % 2 ? 1 : -1)); }
        }
        for (const s of [-0.22, 0.22]) { const [lx, lz] = f.at(c + PW / 2 - 0.6 + s, PD * 0.8); bx(ironGeos, 0.04, 2.2, 0.04, lx, yb - 0.6, lz, f.ry); }
        for (let rr = 0; rr < 6; rr++) { const [lx, lz] = f.at(c + PW / 2 - 0.6, PD * 0.8); bx(ironGeos, 0.44, 0.03, 0.03, lx, yb + 0.4 - rr * 0.36, lz, f.ry); }
      }
    }
    if (o.top) {
      if (style === 'brick' && w > 8 && d > 8 && T.rnd() < 0.45) {
        const tx = x + (T.rnd() - 0.5) * (w - 5), tz = z + (T.rnd() - 0.5) * (d - 5);
        for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) cyl(woodGeos, 0.09, 0.09, 2.2, tx + lx, yt + 1.1, tz + lz, 6);
        cyl(woodGeos, 1.35, 1.35, 2.6, tx, yt + 3.5, tz, 16);
        const cone = new THREE.ConeGeometry(1.5, 1.0, 16); cone.translate(tx, yt + 5.3, tz); woodGeos.push(cone);
        for (const hy of [2.6, 3.5, 4.4]) { const t = new THREE.TorusGeometry(1.37, 0.04, 4, 20); t.rotateX(Math.PI / 2); t.translate(tx, yt + hy, tz); ironGeos.push(t); }
      }
      if (style !== 'warehouse' && w > 7 && d > 7 && T.rnd() < 0.7) bx(trimGeos, 3, 2.6, 2.6, x + (T.rnd() - 0.5) * (w - 4), yt + 1.3, z + (T.rnd() - 0.5) * (d - 4));
      if ((style === 'office' || style === 'tech') && T.rnd() < 0.8) { const ah = 5 + T.rnd() * 9; cyl(ironGeos, 0.05, 0.12, ah, x + w * 0.2, yt + ah / 2, z - d * 0.2, 6); }
    }
  }
  function body(x, z, w, d, yb, yt, style, o) {
    const f = fac[style].userData.f;
    facGeos[style].push(sides(w, yt - yb, d, x, yb, z, f.bayW, f.bayH, f.cols, f.rows));
    const roof = new THREE.PlaneGeometry(w, d); roof.rotateX(-Math.PI / 2); roof.translate(x, yt, z);
    const ruv = roof.attributes.uv; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * w / 8, ruv.getY(i) * d / 8);
    roofGeos.push(roof);
    for (const [pw, pd, ox, oz] of [[w + 0.3, 0.3, 0, d / 2], [w + 0.3, 0.3, 0, -d / 2], [0.3, d, w / 2, 0], [0.3, d, -w / 2, 0]]) {
      const g = new THREE.BoxGeometry(pw, 0.9, pd); g.translate(x + ox, yt + 0.45, z + oz); parapetGeos.push(g);
    }
    const nAC = Math.floor(w * d / 120);
    for (let k = 0; k < nAC; k++) {
      const g = new THREE.BoxGeometry(1.2 + T.rnd() * 1.5, 0.8 + T.rnd(), 1.2 + T.rnd() * 1.5);
      g.translate(x + (T.rnd() - 0.5) * (w - 3), yt + 0.5, z + (T.rnd() - 0.5) * (d - 3)); acGeos.push(g);
    }
    decorate(x, z, w, d, yb, yt, style, o);
  }
  function building(x, z, w, d, h, style, opts = {}) {
    const groundH = opts.noShops ? 0 : 4.2;
    if (groundH) {
      const si = Math.floor(T.rnd() * shopGeos.length);
      const g = new THREE.BoxGeometry(w + 0.2, groundH, d + 0.2); g.translate(x, CURB + groundH / 2, z);
      const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { const u = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i); uv.setXY(i, u / 20, (p.getY(i) - CURB) / groundH); }
      shopGeos[si].push(g);
    }
    const yb = CURB + groundH, yt = CURB + h;
    if (style === 'office' && h > 30 && w > 14 && d > 14) { // setback tower
      const y1 = yb + Math.round((h * 0.58 - groundH) / 3.6) * 3.6;
      body(x, z, w, d, yb, y1, style, { shops: !!groundH, top: false });
      body(x, z, w * 0.7, d * 0.7, y1, yt, style, { shops: false, top: true });
    } else body(x, z, w, d, yb, yt, style, { shops: !!groundH, top: true });
    colliders.push({ minX: x - w / 2 - 0.1, maxX: x + w / 2 + 0.1, minZ: z - d / 2 - 0.1, maxZ: z + d / 2 + 0.1, h });
  }

  // neon signs + their lights
  const signs = [];
  function sign(text, color, x, y, z, rotY, w = 6, h = 1.5, opts = {}) {
    const t = T.neonSign(text, color, opts);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6), blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = rotY; m.translateZ(0.3); root.add(m);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.4 }));
    back.position.copy(m.position); back.rotation.y = rotY; back.translateZ(-0.04); root.add(back);
    const off = new THREE.Vector3(0, 0, 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    lights.push({ x: x + off.x, y: y - 0.8, z: z + off.z, color: new THREE.Color(color), intensity: opts.li ?? 9, dist: opts.ld ?? 14, flicker: opts.flicker });
    signs.push({ mesh: m, flicker: opts.flicker, phase: T.rnd() * 10 });
    return m;
  }

  // lot filler: split interior of a block into buildings with alleys
  function fillLot(c, style, hMin, hMax, opts = {}) {
    const inner = BLOCK - SIDEWALK * 2; // 36.8
    const half = inner / 2;
    const splitX = T.rnd() < 0.5;
    const alleyW = 7;
    if (opts.single) { building(c.x, c.y, inner, inner, hMin + T.rnd() * (hMax - hMin), style, opts); return; }
    const a = inner * (0.35 + T.rnd() * 0.3);
    const parts = splitX
      ? [[c.x - half + a / 2, c.y, a - alleyW / 2, inner], [c.x - half + a + (inner - a) / 2, c.y, inner - a - alleyW / 2, inner]]
      : [[c.x, c.y - half + a / 2, inner, a - alleyW / 2], [c.x, c.y - half + a + (inner - a) / 2, inner, inner - a - alleyW / 2]];
    // alley centreline
    if (splitX) alleys.push({ x: c.x - half + a, z: c.y, along: 'z', len: inner });
    else alleys.push({ x: c.x, z: c.y - half + a, along: 'x', len: inner });
    for (const [px, pz, pw, pd] of parts) {
      // sometimes split again
      if (pw > 14 && pd > 14 && T.rnd() < 0.6 && !opts.noSplit) {
        const b2 = (splitX ? pd : pw) * (0.4 + T.rnd() * 0.2);
        if (splitX) {
          building(px, pz - pd / 2 + b2 / 2 - 3, pw, b2 - 6, hMin + T.rnd() * (hMax - hMin), style, opts);
          building(px, pz - pd / 2 + b2 + (pd - b2) / 2 + 3, pw, pd - b2 - 6, hMin + T.rnd() * (hMax - hMin), style, opts);
        } else {
          building(px - pw / 2 + b2 / 2 - 3, pz, b2 - 6, pd, hMin + T.rnd() * (hMax - hMin), style, opts);
          building(px - pw / 2 + b2 + (pw - b2) / 2 + 3, pz, pw - b2 - 6, pd, hMin + T.rnd() * (hMax - hMin), style, opts);
        }
      } else building(px, pz, pw, pd, hMin + T.rnd() * (hMax - hMin), style, opts);
    }
  }

  const inner = BLOCK - SIDEWALK * 2;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const kind = PLAN[i + ',' + j] || 'residential';
    const c = blockCenter(i, j);
    const S = c.y + BLOCK / 2 - SIDEWALK; // south facade line (z+)
    switch (kind) {
      case 'park': {
        const g = new THREE.Mesh(new THREE.BoxGeometry(inner, 0.05, inner), grassMat); g.position.set(c.x, CURB + 0.02, c.y); g.receiveShadow = true;
        grassMat.map.repeat.set(inner / 8, inner / 8); root.add(g);
        // cross paths
        for (const [w, d] of [[inner, 4], [4, inner]]) { const pth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), walkMat); pth.position.set(c.x, CURB + 0.03, c.y); pth.receiveShadow = true; root.add(pth); }
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.065, 40), walkMat); ring.position.set(c.x, CURB + 0.03, c.y); ring.receiveShadow = true; root.add(ring);
        const f = P.makeFountain(); f.position.set(c.x, CURB, c.y); root.add(f); landmarks.fountain = f;
        circles.push({ x: c.x, z: c.y, r: 4.6 });
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2 + 0.2; const r = 13 + T.rnd() * 3;
          const tx = c.x + Math.cos(a) * r, tz = c.y + Math.sin(a) * r;
          if (Math.abs(tx - c.x) < 3 || Math.abs(tz - c.y) < 3) continue;
          const t = P.makeTree(0.9 + T.rnd() * 0.4); t.position.set(tx, CURB, tz); root.add(t); circles.push({ x: tx, z: tz, r: 0.4 });
        }
        for (const [bx, bz, r] of [[5.5, 3.6, 0], [-5.5, -3.6, Math.PI], [3.6, -5.5, Math.PI / 2], [-3.6, 5.5, -Math.PI / 2]]) {
          const b = P.makeBench(); b.position.set(c.x + bx * 1.6, CURB, c.y + bz * 1.6); b.rotation.y = r; root.add(b);
        }
        landmarks.spawn = new THREE.Vector3(c.x, CURB, c.y + 11);
        break;
      }
      case 'hotel': {
        building(c.x, c.y - 4, 30, 26, 64, 'hotel');
        building(c.x, c.y + 12, 18, 8, 7, 'hotel', { noShops: true }); // porte-cochère
        sign('GRAND MERIDIAN', '#ffcf6a', c.x, CURB + 11.5, c.y + 16.06, 0, 14, 2.4, { script: true, li: 16, ld: 20, frame: false });
        sign('HOTEL', '#ff3a4a', c.x + 15.1, CURB + 40, c.y - 4, Math.PI / 2, 22, 5, { li: 20, ld: 30 });
        landmarks.hotel = { door: new THREE.Vector3(c.x, CURB, c.y + 17.5), name: 'GRAND MERIDIAN HOTEL' };
        break;
      }
      case 'club': {
        building(c.x, c.y, inner, inner, 12, 'concrete', { noShops: true });
        sign('CLUB NEON', '#ff3cac', c.x, CURB + 7.5, S + 0.06, 0, 16, 3.6, { li: 22, ld: 22, flicker: true });
        sign('OPEN ALL NIGHT', '#33e6ff', c.x, CURB + 4.6, S + 0.06, 0, 8, 1.1, { li: 10, ld: 12 });
        // queue rope + carpet
        const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), new THREE.MeshStandardMaterial({ color: 0x5a0012, roughness: 0.9 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(c.x, CURB + 0.01, S + 3); root.add(carpet);
        landmarks.club = { door: new THREE.Vector3(c.x, CURB, S + 1.5), name: 'CLUB NEON' };
        break;
      }
      case 'gunshop': {
        fillLot(c, 'brick', 9, 18);
        sign("JOE'S GUNS", '#ff5a1f', c.x, CURB + 5.4, S + 0.08, 0, 9, 1.8, { li: 12, ld: 15 });
        landmarks.gunshop = { door: new THREE.Vector3(c.x, CURB, S + 1.2), name: "JOE'S GUNS" };
        break;
      }
      case 'police': {
        building(c.x, c.y, inner, 24, 16, 'concrete');
        sign('POLICE', '#3a7bff', c.x + inner / 2 + 0.06, CURB + 9, c.y, Math.PI / 2, 10, 2, { li: 14, ld: 16 });
        landmarks.police = { door: new THREE.Vector3(c.x + inner / 2 + 1.5, CURB, c.y) };
        break;
      }
      case 'bank': {
        building(c.x, c.y, inner, inner, 34, 'office');
        sign('FIRST CITY BANK', '#e8f0ff', c.x, CURB + 5.2, c.y - inner / 2 - 0.08, Math.PI, 12, 1.6, { li: 10, frame: false });
        break;
      }
      case 'tech': {
        building(c.x - 6, c.y, 22, inner, 78, 'tech', { noShops: true });
        building(c.x + 13, c.y + 8, 9, 18, 14, 'tech', { noShops: true });
        sign('VECTRA', '#4dd2ff', c.x + 5.06, CURB + 60, c.y, Math.PI / 2, 14, 3, { li: 18, ld: 26 });
        landmarks.tech = { door: new THREE.Vector3(c.x + 13, CURB, S + 1.2), name: 'VECTRA SECURITY' };
        break;
      }
      case 'warehouse': case 'fightclub': {
        fillLot(c, 'warehouse', 8, 13, { noShops: true, noSplit: true });
        if (kind === 'fightclub') {
          sign('NO PAIN NO GAIN', '#ff2b3a', c.x - BLOCK / 2 + SIDEWALK - 0.08, CURB + 5, c.y, -Math.PI / 2, 8, 1.3, { li: 10, flicker: true });
          landmarks.fightclub = { door: new THREE.Vector3(c.x - BLOCK / 2 + SIDEWALK - 1.2, CURB, c.y), name: 'FIGHT CLUB' };
        }
        if (!landmarks.warehouse) landmarks.warehouse = { door: new THREE.Vector3(c.x - BLOCK / 2 + SIDEWALK - 1.2, CURB, c.y + 8), name: 'WAREHOUSE 7' };
        break;
      }
      case 'basement': {
        fillLot(c, 'brick', 8, 20);
        landmarks.basement = { door: new THREE.Vector3(c.x, CURB, c.y - BLOCK / 2 + SIDEWALK - 1.5), name: 'UNDERPASS GRATE' };
        vents.push(new THREE.Vector3(c.x, CURB, c.y - BLOCK / 2 + 1.5));
        break;
      }
      case 'garage': {
        fillLot(c, 'concrete', 6, 9, { noShops: true });
        sign('SOUTHSIDE SPEED', '#ffd23a', c.x + inner / 2 + 0.08, CURB + 4.5, c.y + 8, Math.PI / 2, 9, 1.4, { li: 10 });
        landmarks.garage = { door: new THREE.Vector3(c.x + inner / 2 + 1.4, CURB, c.y + 8), name: 'RACE GARAGE' };
        break;
      }
      case 'offices': fillLot(c, 'office', 28, 60); break;
      case 'alleys': fillLot(c, 'brick', 10, 22); break;
      default: fillLot(c, T.rnd() < 0.6 ? 'brick' : 'concrete', 10, 24); break;
    }
    // random shop signs on non-landmark blocks
    if (['residential', 'alleys', 'offices', 'basement'].includes(kind)) {
      const words = ['LIQUOR', 'PAWN', 'DINER', 'MOTEL', 'BAR', 'NOODLES', 'CHECKS CASHED', 'TATTOO', 'LAUNDRY', '24H', 'PIZZA', 'KARAOKE'];
      const colors = ['#ff3a4a', '#33e6ff', '#ffcf6a', '#7dff9b', '#d28cff', '#ff7a2f'];
      const nS = 1 + Math.floor(T.rnd() * 2);
      for (let k = 0; k < nS; k++) {
        const side = Math.floor(T.rnd() * 4);
        const along = (T.rnd() - 0.5) * (inner - 8);
        const y = CURB + 4.8 + T.rnd() * 1.5;
        const word = words[Math.floor(T.rnd() * words.length)], cc = colors[Math.floor(T.rnd() * colors.length)];
        const e = inner / 2 + 0.25;
        const pos = [[c.x + along, c.y + e, 0], [c.x + along, c.y - e, Math.PI], [c.x + e, c.y + along, Math.PI / 2], [c.x - e, c.y + along, -Math.PI / 2]][side];
        // only place if a building face is there
        const hitB = colliders.some((b) => pos[0] > b.minX - 0.6 && pos[0] < b.maxX + 0.6 && pos[1] > b.minZ - 0.6 && pos[1] < b.maxZ + 0.6);
        if (hitB) sign(word, cc, pos[0], y, pos[1], pos[2], 2.2 + word.length * 0.35, 0.9, { li: 6, ld: 10, flicker: T.rnd() < 0.25, frame: T.rnd() < 0.5 });
      }
    }
  }
  onProgress(0.55);

  for (const s of styles) if (facGeos[s].length) { const m = new THREE.Mesh(mergeGeometries(facGeos[s]), fac[s]); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  shopGeos.forEach((g, i) => { if (g.length) { const m = new THREE.Mesh(mergeGeometries(g), shopMats[i]); m.receiveShadow = true; m.castShadow = true; root.add(m); } });
  const roofs = new THREE.Mesh(mergeGeometries(roofGeos), roofMat); roofs.receiveShadow = true; root.add(roofs);
  const par = new THREE.Mesh(mergeGeometries(parapetGeos), new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.8 })); par.castShadow = true; root.add(par);
  const addMerged = (arr, mat) => { if (!arr.length) return; const m = new THREE.Mesh(mergeGeometries(arr), mat); m.castShadow = true; m.receiveShadow = true; root.add(m); };
  addMerged(trimGeos, new THREE.MeshStandardMaterial({ color: 0x8c877f, roughness: 0.85 }));
  addMerged(ironGeos, new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.55, metalness: 0.7 }));
  addMerged(woodGeos, new THREE.MeshStandardMaterial({ color: 0x5b3f29, roughness: 0.92 }));
  addMerged(finGeos, new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.35, metalness: 0.85 }));
  awnGeos.forEach((a, i) => addMerged(a, new THREE.MeshStandardMaterial({ color: awnCols[i], roughness: 0.8, side: THREE.DoubleSide })));
  const ac = new THREE.Mesh(mergeGeometries(acGeos), new THREE.MeshStandardMaterial({ color: 0x77797c, roughness: 0.5, metalness: 0.6 })); ac.castShadow = true; root.add(ac);

  // alleys: grime floor, dumpsters, a bare bulb
  for (const a of alleys) {
    const w = a.along === 'z' ? 7.2 : a.len, d = a.along === 'z' ? a.len : 7.2;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), alleyMat); g.rotation.x = -Math.PI / 2; g.position.set(a.x, CURB + 0.004, a.z); g.receiveShadow = true;
    alleyMat.map.repeat.set(1, 1); root.add(g);
    const off = (T.rnd() - 0.5) * a.len * 0.5;
    const dpos = a.along === 'z' ? [a.x + 2.5, a.z + off] : [a.x + off, a.z + 2.5];
    for (const tt of [0.3, -0.35]) { const tp = a.along === 'z' ? [a.x - 3, a.z + tt * a.len] : [a.x + tt * a.len, a.z - 3]; const tc = P.makeTrashCan(); tc.position.set(tp[0], CURB, tp[1]); root.add(tc); circles.push({ x: tp[0], z: tp[1], r: 0.4 }); }
    const dm = P.makeDumpster(); dm.position.set(dpos[0], CURB, dpos[1]); dm.rotation.y = a.along === 'z' ? Math.PI / 2 : 0; root.add(dm);
    circles.push({ x: dpos[0], z: dpos[1], r: 1.0 });
    lights.push({ x: a.x, y: CURB + 4, z: a.z - off * 0.6, color: new THREE.Color(0xffc985), intensity: 5, dist: 11, flicker: T.rnd() < 0.5 });
    a.cache = new THREE.Vector3(a.along === 'z' ? a.x - 0.8 : a.x - off * 0.8, CURB, a.along === 'z' ? a.z - off * 0.8 : a.z - 0.8);
  }
  onProgress(0.7);

  // ---------------------------------------------------------------- street lamps (instanced)
  const lampG = P.streetLampGeometry();
  const lampPos = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const c = blockCenter(i, j);
    const e = BLOCK / 2 - 0.7;
    for (let s = -BLOCK / 2 + 6; s <= BLOCK / 2 - 6; s += 16) {
      lampPos.push([c.x + s, c.y + e, -Math.PI / 2], [c.x + s, c.y - e, Math.PI / 2], [c.x + e, c.y + s, 0], [c.x - e, c.y + s, Math.PI]);
    }
  }
  const lampMesh = new THREE.InstancedMesh(lampG.body, P.PropMaterials.pole, lampPos.length);
  const bulbMesh = new THREE.InstancedMesh(lampG.bulb, P.PropMaterials.bulbSodium, lampPos.length);
  const glowTex = T.glowTex();
  const poolGeos = [];
  const dummy = new THREE.Object3D();
  lampPos.forEach(([x, z, r], k) => {
    dummy.position.set(x, CURB, z); dummy.rotation.set(0, r, 0); dummy.updateMatrix();
    lampMesh.setMatrixAt(k, dummy.matrix); bulbMesh.setMatrixAt(k, dummy.matrix);
    const hx = x + Math.cos(r) * 2.1, hz = z - Math.sin(r) * 2.1;
    lights.push({ x: hx, y: CURB + 6.6, z: hz, color: new THREE.Color(0xffa84a), intensity: 22, dist: 18, lamp: true });
    const pg = new THREE.PlaneGeometry(12, 12); pg.rotateX(-Math.PI / 2); pg.translate(hx, 0.03, hz); poolGeos.push(pg);
    circles.push({ x, z, r: 0.25 });
  });
  lampMesh.castShadow = true;
  root.add(lampMesh, bulbMesh);
  const pools = new THREE.Mesh(mergeGeometries(poolGeos), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(0.32, 0.17, 0.06), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  root.add(pools);

  // ---------------------------------------------------------------- parked cars, hydrants, cans
  const cars = [];
  for (let k = 0; k <= N; k++) {
    const r = (k - N / 2) * PITCH;
    for (let s = -HALF + 8; s < HALF - 8; s += 7.5) {
      const local = ((s + HALF) % PITCH);
      if (local < ROAD / 2 + 4 || local > PITCH - ROAD / 2 - 4) continue;
      if (T.rnd() < 0.55) continue;
      const kind = T.rnd() < 0.12 ? 'taxi' : T.rnd() < 0.15 ? 'van' : T.rnd() < 0.15 ? 'sports' : 'sedan';
      const vertical = T.rnd() < 0.5;
      const lane = (T.rnd() < 0.5 ? -1 : 1) * (ROAD / 2 - 1.3);
      const car = P.makeCar(kind);
      if (vertical) { car.position.set(r + lane, 0, s); car.rotation.y = lane > 0 ? -Math.PI / 2 : Math.PI / 2; }
      else { car.position.set(s, 0, r + lane); car.rotation.y = lane > 0 ? 0 : Math.PI; }
      root.add(car); cars.push(car);
      const cw = kind === 'van' ? 2.6 : 2.4, cl = 1.05;
      if (vertical) colliders.push({ minX: car.position.x - cl, maxX: car.position.x + cl, minZ: car.position.z - cw, maxZ: car.position.z + cw, h: 1.4, car });
      else colliders.push({ minX: car.position.x - cw, maxX: car.position.x + cw, minZ: car.position.z - cl, maxZ: car.position.z + cl, h: 1.4, car });
    }
  }
  for (let i = 0; i < 40; i++) {
    const bi = Math.floor(T.rnd() * N), bj = Math.floor(T.rnd() * N); const c = blockCenter(bi, bj);
    const side = Math.floor(T.rnd() * 4), along = (T.rnd() - 0.5) * (BLOCK - 8), e = BLOCK / 2 - 1.0;
    const pos = [[c.x + along, c.y + e], [c.x + along, c.y - e], [c.x + e, c.y + along], [c.x - e, c.y + along]][side];
    const m = T.rnd() < 0.4 ? P.makeHydrant() : P.makeTrashCan(); m.position.set(pos[0], CURB, pos[1]); root.add(m); circles.push({ x: pos[0], z: pos[1], r: 0.35 });
  }
  onProgress(0.85);

  // ---------------------------------------------------------------- sky, rain, steam
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uDay: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uRain: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uDay, uTime, uRain; uniform vec3 uSun; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 night = mix(vec3(0.16,0.10,0.10), mix(vec3(0.03,0.04,0.09), vec3(0.005,0.008,0.025), smoothstep(0.0,0.6,y)), smoothstep(-0.05,0.25,y));
        vec3 day = mix(vec3(0.75,0.82,0.92), mix(vec3(0.38,0.6,0.92), vec3(0.16,0.34,0.75), smoothstep(0.0,0.7,y)), smoothstep(-0.05,0.3,y));
        float sunUp = clamp(uSun.y*4.0+0.3, 0.0, 1.0);
        float dusk = exp(-abs(uSun.y)*7.0);
        vec3 c = mix(night, day, uDay);
        float sd = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0,0.45,0.15)*dusk*pow(sd, 3.0)*1.2*(1.0-smoothstep(0.0,0.5,y));
        c += vec3(0.9,0.35,0.2)*dusk*0.35*(1.0-smoothstep(0.0,0.35,y));
        c += vec3(1.0,0.92,0.75)*pow(sd, 900.0)*6.0*sunUp;
        c += vec3(1.0,0.7,0.4)*pow(sd, 40.0)*0.5*sunUp;
        // stars
        vec3 sp = floor(d*220.0); float st = step(0.9975, h(sp)) * smoothstep(0.05,0.3,y) * (1.0-uDay) * (0.6+0.4*sin(uTime*2.0+h(sp)*40.0));
        c += st*vec3(0.9,0.95,1.0)*1.5;
        // overcast
        float l = dot(c, vec3(0.3,0.5,0.2)); c = mix(c, vec3(l)*vec3(0.75,0.78,0.85), uRain*0.75);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), skyMat);
  root.add(sky);

  const rainN = 5000;
  const rg = new THREE.BufferGeometry();
  const rp = new Float32Array(rainN * 6);
  const rSeed = new Float32Array(rainN * 2);
  for (let i = 0; i < rainN; i++) {
    const x = (Math.random() - 0.5) * 70, y = Math.random() * 30, z = (Math.random() - 0.5) * 70;
    rp.set([x, y, z, x - 0.05, y + 0.65, z], i * 6);
    rSeed[i * 2] = rSeed[i * 2 + 1] = Math.random();
  }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('seed', new THREE.BufferAttribute(rSeed, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uAmount: { value: 0 } },
    vertexShader: `attribute float seed; uniform float uTime; uniform vec3 uCenter; varying float vA;
      void main(){ vec3 p = position; float fall = mod(p.y - uTime*24.0*(0.8+seed*0.4), 30.0);
        float top = position.y - floor(position.y/30.0)*30.0; p.y = fall + (position.y - top);
        p.x = uCenter.x + mod(p.x - uCenter.x + 35.0, 70.0) - 35.0; p.z = uCenter.z + mod(p.z - uCenter.z + 35.0, 70.0) - 35.0;
        vA = 0.18 + seed*0.12; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `uniform float uAmount; varying float vA; void main(){ gl_FragColor = vec4(0.65,0.72,0.85, vA*uAmount); }`,
  });
  const rain = new THREE.LineSegments(rg, rainMat); rain.frustumCulled = false; root.add(rain);

  // steam from vents (+ a few extra manholes)
  for (let k = 0; k < 10; k++) { const r = (Math.floor(T.rnd() * (N + 1)) - N / 2) * PITCH; const s = (T.rnd() - 0.5) * (N * PITCH - 20); vents.push(T.rnd() < 0.5 ? new THREE.Vector3(r + 2, 0, s) : new THREE.Vector3(s, 0, r - 2)); }
  const steamTex = T.glowTex('rgba(255,255,255,0.8)');
  const steamMat = new THREE.SpriteMaterial({ map: steamTex, color: 0x8a8f99, transparent: true, depthWrite: false, opacity: 0.12 });
  const steam = [];
  for (const v of vents) {
    const grate = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.8, roughness: 0.4 }));
    grate.rotation.x = -Math.PI / 2; grate.position.set(v.x, v.y + 0.015, v.z); root.add(grate);
    for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(steamMat.clone()); s.userData = { base: v, t: i / 9 * 4 }; root.add(s); steam.push(s); }
  }
  onProgress(1);

  // ---------------------------------------------------------------- update + queries
  let time = 0;
  function update(dt, focus) {
    time += dt;
    rainMat.uniforms.uTime.value = time; rainMat.uniforms.uCenter.value.copy(focus);
    for (const s of steam) {
      s.userData.t += dt; const t = s.userData.t % 4; const k = t / 4;
      s.position.set(s.userData.base.x + Math.sin(t * 1.3 + s.userData.base.x) * k * 1.4, s.userData.base.y + k * 6, s.userData.base.z + k * 1.2);
      s.scale.setScalar(1 + k * 5); s.material.opacity = 0.16 * Math.sin(k * Math.PI);
    }
    for (const sg of signs) if (sg.flicker) {
      const f = Math.sin(time * 37 + sg.phase) > 0.97 || (Math.sin(time * 1.7 + sg.phase) > 0.995) ? 0.15 : 1;
      sg.mesh.material.opacity = f;
    }
    if (landmarks.fountain) { const w = landmarks.fountain.userData.water; w.material.roughness = 0.02 + 0.03 * Math.sin(time * 3); }
  }

  function areaAt(x, z) {
    const i = Math.round(x / PITCH + (N - 1) / 2), j = Math.round(z / PITCH + (N - 1) / 2);
    const kind = PLAN[Math.max(0, Math.min(N - 1, i)) + ',' + Math.max(0, Math.min(N - 1, j))] || 'residential';
    return AREA_NAMES[kind];
  }

  // the walkable surface height at a point (road 0, sidewalk/lots at the curb, park paving a touch higher)
  function groundAt(x, z) {
    if (x > 1000) return 0; // interiors live far east of the city
    const i = Math.round(x / PITCH + (N - 1) / 2), j = Math.round(z / PITCH + (N - 1) / 2);
    if (i < 0 || j < 0 || i >= N || j >= N) return 0;
    const c = blockCenter(i, j), lx = x - c.x, lz = z - c.y;
    if (Math.abs(lx) > BLOCK / 2 || Math.abs(lz) > BLOCK / 2) return 0;
    if (PLAN[i + ',' + j] === 'park') {
      const inner = BLOCK - SIDEWALK * 2;
      if (Math.abs(lx) < inner / 2 && Math.abs(lz) < inner / 2) {
        if (Math.hypot(lx, lz) < 9 || Math.abs(lx) < 2 || Math.abs(lz) < 2) return CURB + 0.063;
        return CURB + 0.045;
      }
    }
    return CURB;
  }

  const dayRig = { skyMat, rain, rainMat, windowMats: [...Object.values(fac), ...shopMats], lightPools: pools, bulbMat: P.PropMaterials.bulbSodium, signs };
  for (const m of dayRig.windowMats) m.userData.baseEmissive = m.emissiveIntensity;
  dayRig.bulbBase = dayRig.bulbMat.emissiveIntensity ?? 1;
  return { root, colliders, circles, lights, landmarks, alleys, cars, update, areaAt, groundAt, blockCenter, PLAN, dayRig };
}

// Resolve a circle (x,z,r) against colliders; returns corrected position
export function collide(city, x, z, r) {
  for (const b of city.colliders) {
    const cx = Math.max(b.minX, Math.min(x, b.maxX)), cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
      else { // inside: push out along smallest axis
        const l = x - b.minX, rr = b.maxX - x, t = z - b.minZ, bb = b.maxZ - z; const m = Math.min(l, rr, t, bb);
        if (m === l) x = b.minX - r; else if (m === rr) x = b.maxX + r; else if (m === t) z = b.minZ - r; else z = b.maxZ + r;
      }
    }
  }
  for (const c of city.circles) {
    const dx = x - c.x, dz = z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2); x = c.x + (dx / d) * rr; z = c.z + (dz / d) * rr; }
  }
  // keep everyone inside the city, except in the interiors, which are built far east of it (x > 1000)
  if (x < 1000) { const lim = HALF + 40; x = Math.max(-lim, Math.min(lim, x)); z = Math.max(-lim, Math.min(lim, z)); }
  return [x, z];
}

// Segment vs buildings (for bullets & line of sight). Returns t in [0,1] of first hit or 1.
export function raycastWalls(city, x0, z0, x1, z1, minH = 0.9) {
  let best = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const b of city.colliders) {
    if (b.h < minH) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[x0, dx, b.minX, b.maxX], [z0, dz, b.minZ, b.maxZ]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } }
      else { let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break; }
    }
    if (t0 <= t1 && t0 < best && t0 >= 0) best = t0;
  }
  return best;
}

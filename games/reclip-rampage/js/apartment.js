// Alex's apartment: the reward for finding all 15 ammo caches. A loft on the top floor of an Old Town
// walk-up, a wall of glass onto the city at night. Walk up to things and press E:
// bed (sleep, heal, save), wardrobe (outfits), gun wall (free restock, pick a gun), laptop (save, stats),
// fridge (eat, drink), TV (flick channels). Everything is modelled in code.
import * as THREE from 'three';
import { Room, MAT, tex } from './interiors.js';
import { makeWeapon } from './humans.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a);
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- textures
const planks = () => tex(1024, 1024, (x, w, h) => {
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let px = -R() * 300;
    while (px < w) {
      const len = 260 + R() * 300, base = 92 + R() * 26;
      const gr = x.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      gr.addColorStop(0, `rgb(${base + 8},${base * 0.62},${base * 0.38})`); gr.addColorStop(1, `rgb(${base - 6},${base * 0.55},${base * 0.33})`);
      x.fillStyle = gr; x.fillRect(px, r * rh, len, rh);
      x.strokeStyle = 'rgba(40,20,8,.25)'; x.lineWidth = 1;
      for (let k = 0; k < 9; k++) { const y = r * rh + R() * rh; x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + len * 0.3, y + rr(-5, 5), px + len * 0.7, y + rr(-5, 5), px + len, y + rr(-3, 3)); x.stroke(); }
      if (R() < 0.3) { x.fillStyle = 'rgba(50,25,10,.35)'; x.beginPath(); x.ellipse(px + R() * len, r * rh + R() * rh, 6 + R() * 6, 3, 0, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(20,10,4,.7)'; x.fillRect(px + len - 2, r * rh, 3, rh);
      px += len;
    }
    x.fillStyle = 'rgba(15,8,3,.8)'; x.fillRect(0, (r + 1) * rh - 2, w, 3);
  }
}, [6, 5]);
const brick = () => tex(512, 512, (x, w, h) => {
  x.fillStyle = '#5a5048'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) { const ox = (r % 2) * 28; const v = 90 + R() * 40; x.fillStyle = `rgb(${v + 30},${v * 0.55},${v * 0.42})`; x.fillRect(c * 57 + ox - 20 + 2, r * 32 + 2, 53, 28); }
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.15})`; x.fillRect(R() * w, R() * h, 2, 2); }
  for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(255,240,220,${R() * 0.08})`; x.fillRect(R() * w, R() * h, 3, 2); }
}, [4, 1]);
const plaster = () => tex(256, 256, (x, w, h) => { x.fillStyle = '#c9bfae'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 230},${R() * 0.04})`; x.fillRect(R() * w, R() * h, 2, 2); } }, [5, 1]);
// the city at night beyond the glass: towers with lit windows, a haze line, a couple of neon signs
export const skyline = () => tex(2048, 512, (x, w, h) => {
  const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05070f'); sky.addColorStop(0.65, '#16182c'); sky.addColorStop(1, '#3a2632'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${R() * 0.5})`; x.fillRect(R() * w, R() * h * 0.35, 1.5, 1.5); }
  for (let layer = 0; layer < 3; layer++) {
    let px = -20;
    while (px < w) {
      const bw = 40 + R() * 110 - layer * 10, bh = (0.25 + R() * 0.55) * h * (1 - layer * 0.18), top = h - bh;
      const shade = 10 + layer * 9; x.fillStyle = `rgb(${shade},${shade + 2},${shade + 8})`; x.fillRect(px, top, bw, bh);
      if (R() < 0.25) { x.fillRect(px + bw * 0.45, top - 30, 3, 30); x.fillStyle = '#ff3a3a'; x.fillRect(px + bw * 0.45 - 1, top - 32, 5, 4); }
      const lit = 0.16 + layer * 0.12;
      for (let wy = top + 8; wy < h - 6; wy += 9) for (let wx = px + 5; wx < px + bw - 6; wx += 8) if (R() < lit) { const warm = R() < 0.75; x.fillStyle = warm ? `rgba(255,${200 + R() * 40},${120 + R() * 60},${0.5 + R() * 0.5})` : `rgba(150,200,255,${0.4 + R() * 0.4})`; x.fillRect(wx, wy, 4, 5); }
      px += bw + R() * 8;
    }
  }
  const haze = x.createLinearGradient(0, h * 0.7, 0, h); haze.addColorStop(0, 'rgba(255,120,80,0)'); haze.addColorStop(1, 'rgba(255,140,90,.25)'); x.fillStyle = haze; x.fillRect(0, h * 0.7, w, h * 0.3);
  x.font = 'bold 34px sans-serif'; x.fillStyle = '#ff3cac'; x.fillText('NEON', 380, h - 150); x.fillStyle = '#4dd2ff'; x.fillText('VECTRA', 1500, h - 260);
}, [1, 1]);

// ================================================================ the room
export class Apartment extends Room {
  constructor(g) {
    super(g, 1200, 1700, 22, 16, 'YOUR APARTMENT'); this.music = 'city';
    Object.assign(this, { fog: 0x0a0a10, fogD: 0.004, hemi: 0x8a7458, hemiI: 1.8, moon: 0.25, exposure: 1.5, bloom: 0.7, env: 0.9 });
    this.channel = 0;
  }
  // a lived-in home is warmer and brighter than the gang hideouts: every lamp gets a stronger bulb
  light(x, y, z, color, intensity, dist, flicker) { super.light(x, y, z, color, intensity * 2.8, dist * 1.4, flicker); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshPhysicalMaterial({ map: planks(), roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25 }));
    const wallM = new THREE.MeshStandardMaterial({ map: plaster(), roughness: 0.9 });
    // three plaster walls; the north side is all glass (below), so no wall there
    { const { w, d } = this, t = 0.5, h = 3.0, door = 2.4, sw = (w - door) / 2;
      this.box(t, h, d, wallM, -w / 2 - t / 2, h / 2, 0, { collide: true });
      this.box(t, h, d, wallM, w / 2 + t / 2, h / 2, 0, { collide: true });
      this.box(sw + t, h, t, wallM, -w / 2 - t / 2 + (sw + t) / 2, h / 2, d / 2 + t / 2, { collide: true });
      this.box(sw + t, h, t, wallM, w / 2 + t / 2 - (sw + t) / 2, h / 2, d / 2 + t / 2, { collide: true });
      this.doorCol = this.collider(0, d / 2 + t / 2, door, t);
      this.collider(0, -d / 2 + 0.1, w + 1, 0.4);
      const back = this.add(new THREE.Mesh(new THREE.PlaneGeometry(door, h), MAT.black), false); back.position.set(this.cx, h / 2, this.cz + d / 2 + t); back.rotation.y = Math.PI; }
    // exposed brick on the west wall, skirting all round
    const bw = this.add(new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshStandardMaterial({ map: brick(), roughness: 0.85 })), false);
    bw.position.set(this.X(-10.99), 1.5, this.cz); bw.rotation.y = Math.PI / 2;
    const skirt = new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 0.5 });
    for (const [x, z, w, d] of [[-10.97, 0, 0.04, 16], [10.97, 0, 0.04, 16], [-6.1, 7.97, 9.8, 0.04], [6.1, 7.97, 9.8, 0.04]]) this.box(w, 0.12, d, skirt, x, 0.06, z, { cast: false });

    // ---- the glass wall: steel mullions, the city beyond
    const steel = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4, metalness: 0.8 });
    const sky = this.add(new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ map: skyline(), toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15), fog: false })), false);
    sky.position.set(this.cx, 3.2, this.Z(-14));
    this.box(21.6, 0.5, 0.3, steel, 0, 0.25, -7.85); // sill
    for (let i = 0; i <= 8; i++) this.box(0.09, 2.5, 0.14, steel, -10.4 + i * 2.6, 1.75, -7.9, { cast: false });
    this.box(21.6, 0.08, 0.14, steel, 0, 1.6, -7.9, { cast: false });
    const glass = this.add(new THREE.Mesh(new THREE.PlaneGeometry(21, 2.5), new THREE.MeshPhysicalMaterial({ color: 0xbfd4e6, roughness: 0.03, transmission: 0.95, transparent: true, opacity: 0.18, metalness: 0 })), false);
    glass.position.set(this.cx, 1.75, this.Z(-7.88));
    this.light(0, 2.2, -6.5, 0x6a8cff, 3, 10); // cool city spill

    // ---- bedroom corner (north-west): low platform bed, side tables, a rug
    const linen = new THREE.MeshPhysicalMaterial({ color: 0xd6d0c4, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) });
    const duvet = new THREE.MeshPhysicalMaterial({ color: 0x2b3a4a, roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color(0x8aa8c8) });
    this.box(2.3, 0.32, 2.5, M.wood, -8.6, 0.16, -4.6, { collide: true, h: 0.6 });
    this.box(2.15, 0.22, 2.3, linen, -8.6, 0.42, -4.6);
    const dv = this.box(2.2, 0.14, 1.6, duvet, -8.55, 0.56, -4.15); dv.rotation.z = 0.01;
    for (const dz of [-0.55, 0.55]) { const pl = this.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 6, 12), linen)); pl.rotation.x = Math.PI / 2; pl.rotation.z = Math.PI / 2; pl.scale.set(1, 1, 0.55); pl.position.set(this.X(-9.45), 0.62, this.Z(-4.6 + dz)); void dz; }
    this.box(0.12, 1.1, 2.6, M.wood, -9.85, 0.55, -4.6); // headboard
    for (const dz of [-6.3, -2.9]) {
      this.box(0.55, 0.5, 0.45, M.wood, -9.9, 0.25, dz, { collide: true });
      this.cyl(0.07, 0.1, 0.32, M.gold, -9.9, 0.66, dz, 12);
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.24, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2e2c0, emissive: 0xffc880, emissiveIntensity: 0.9, side: THREE.DoubleSide })), false).position.set(this.X(-9.9), 0.92, this.Z(dz));
    }
    this.light(-9.6, 1.2, -4.6, 0xffb870, 3.5, 6);
    const rug = (x, z, w, d, c1, c2) => { const t = tex(256, 256, (cx, W, H) => { cx.fillStyle = c1; cx.fillRect(0, 0, W, H); cx.strokeStyle = c2; cx.lineWidth = 10; cx.strokeRect(14, 14, W - 28, H - 28); cx.lineWidth = 3; cx.strokeRect(32, 32, W - 64, H - 64); for (let i = 0; i < 3000; i++) { cx.fillStyle = `rgba(0,0,0,${R() * 0.12})`; cx.fillRect(R() * W, R() * H, 2, 2); } }); const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })), false); m.rotation.x = -Math.PI / 2; m.position.set(this.X(x), 0.006, this.Z(z)); };
    rug(-7.6, -4.6, 3.6, 3.4, '#3a2a24', '#a8865a');
    // bedroom partition: a slatted screen
    for (let i = 0; i < 14; i++) this.box(0.05, 2.4, 0.12, M.wood, -5.6, 1.2, -7.6 + i * 0.32);
    this.collider(-5.6, -5.5, 0.2, 4.4, 2.4);

    // ---- wardrobe (west wall): open rail of hanging clothes, shoes below
    this.box(0.6, 2.4, 3.4, M.wood, -10.65, 1.2, 0.8, { collide: true });
    this.box(0.06, 0.06, 3.0, M.chrome, -10.4, 2.05, 0.8);
    const cloth = [0x34383e, 0x121317, 0x6a1420, 0x2b2e26, 0x15120f, 0xa9b8c8, 0x1d3f8a, 0xe8e2d8];
    for (let i = 0; i < 11; i++) { const c = this.box(0.08, rr(0.85, 1.15), 0.5, new THREE.MeshStandardMaterial({ color: cloth[i % cloth.length], roughness: 0.9 }), -10.38, 1.45, -0.55 + i * 0.27); c.rotation.y = rr(-0.25, 0.25); }
    for (let i = 0; i < 4; i++) this.box(0.28, 0.1, 0.12, new THREE.MeshStandardMaterial({ color: [0x111111, 0x3a2a1c, 0xeeeeee, 0x111111][i], roughness: 0.5 }), -10.2, 0.05, -0.3 + i * 0.6);
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.03 })), false).position.set(this.X(-10.94), 1.15, this.Z(3.2)); // tall mirror

    // ---- living area: sofa facing the TV on the south wall
    const sofa = new THREE.MeshPhysicalMaterial({ color: 0x4a4038, roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color(0xc8b8a0) });
    this.box(3.6, 0.42, 1.0, sofa, -6.5, 0.3, 2.6, { collide: true, h: 0.85 });
    this.box(3.6, 0.6, 0.25, sofa, -6.5, 0.72, 2.15);
    for (const sx of [-8.2, -4.8]) this.box(0.25, 0.32, 1.0, sofa, sx, 0.6, 2.6);
    for (const sx of [-7.4, -5.6]) { const c = this.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.85), sofa)); c.position.set(this.X(sx), 0.6, this.Z(2.68)); }
    const tbl = new THREE.MeshPhysicalMaterial({ color: 0x1a1410, roughness: 0.2, clearcoat: 1 });
    this.box(1.6, 0.06, 0.8, tbl, -6.5, 0.42, 4.6, { collide: true, h: 0.45 });
    for (const [dx, dz] of [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]]) this.box(0.05, 0.4, 0.05, M.iron, -6.5 + dx, 0.2, 4.6 + dz);
    this.cyl(0.04, 0.035, 0.13, new THREE.MeshStandardMaterial({ color: 0x1a4a2a, roughness: 0.1 }), -6.2, 0.52, 4.5, 10); // a beer
    rug(-6.5, 4.4, 4.6, 3.0, '#23262c', '#7a6040');
    // media console + TV
    this.box(3.2, 0.45, 0.45, tbl, -6.5, 0.23, 7.45, { collide: true });
    this.box(2.4, 1.38, 0.06, new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3 }), -6.5, 1.45, 7.62);
    this.tvCanvas = document.createElement('canvas'); this.tvCanvas.width = 512; this.tvCanvas.height = 288;
    this.tvTex = new THREE.CanvasTexture(this.tvCanvas); this.tvTex.colorSpace = THREE.SRGBColorSpace;
    const scr = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.29), new THREE.MeshBasicMaterial({ map: this.tvTex, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) })), false);
    scr.position.set(this.X(-6.5), 1.45, this.Z(7.58)); scr.rotation.y = Math.PI;
    this.light(-6.5, 1.4, 6.6, 0x7aa8ff, 3, 6);
    // floor lamp, bookshelf, plants
    this.cyl(0.18, 0.2, 0.04, M.iron, -9.6, 0.02, 5.6, 16); this.cyl(0.015, 0.015, 1.6, M.iron, -9.6, 0.8, 5.6, 6);
    this.add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, emissive: 0xffb060, emissiveIntensity: 0.8, side: THREE.DoubleSide })), false).position.set(this.X(-9.6), 1.68, this.Z(5.6));
    this.light(-9.6, 1.5, 5.6, 0xffb060, 4, 7);
    this.box(0.4, 2.2, 1.8, M.wood, -10.7, 1.1, 5.2, { collide: true });
    for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++) if (R() < 0.85) this.box(0.24, rr(0.2, 0.32), 0.05 + R() * 0.04, new THREE.MeshStandardMaterial({ color: [0x6a1a1a, 0x1a3a5a, 0x2a2a2a, 0x8a7a4a, 0x3a5a3a][Math.floor(R() * 5)], roughness: 0.7 }), -10.55, 0.3 + s * 0.52, 4.4 + i * 0.18);
    this.plant(-4.2, 7.2, 1.1); this.plant(-0.6, -6.9, 1.3); this.plant(10.2, 7.2, 1.0);

    // ---- desk with a laptop at the window
    this.box(1.6, 0.05, 0.75, M.wood, -2.4, 0.76, -7.05, { collide: true, h: 0.8 });
    for (const dx of [-0.75, 0.75]) this.box(0.05, 0.74, 0.7, M.iron, -2.4 + dx, 0.37, -7.05);
    this.box(0.4, 0.02, 0.28, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.3 }), -2.4, 0.8, -6.95);
    const lid = this.box(0.4, 0.27, 0.015, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.3 }), -2.4, 0.93, -7.1); lid.rotation.x = -0.25;
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.23), M.glow(0x4a8cff, 1.1)), false).position.set(this.X(-2.4), 0.935, this.Z(-7.09));
    this.box(0.5, 0.45, 0.5, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }), -2.4, 0.45, -6.3, { collide: true, h: 0.5 }); // chair

    // ---- kitchen (north-east): counter run, island with stools, fridge
    const stone = new THREE.MeshPhysicalMaterial({ color: 0x23262b, roughness: 0.18, clearcoat: 0.8 });
    const cab = new THREE.MeshStandardMaterial({ color: 0x2c3a34, roughness: 0.55 });
    this.box(6.2, 0.88, 0.65, cab, 6.4, 0.44, -7.35, { collide: true });
    this.box(6.3, 0.05, 0.7, stone, 6.4, 0.9, -7.35);
    for (let i = 0; i < 6; i++) this.box(0.4, 0.015, 0.015, M.chrome, 3.9 + i * 1.0, 0.75, -6.99);
    this.box(0.8, 0.02, 0.5, M.black, 5.0, 0.93, -7.35); // hob
    for (const [dx, dz] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.12], [0.2, 0.12]]) this.add(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 20), M.iron), false).position.set(this.X(5.0 + dx), 0.945, this.Z(-7.35 + dz));
    this.cyl(0.12, 0.1, 0.14, M.steel, 5.2, 1.0, -7.4, 16); // pot
    this.box(3.0, 0.9, 1.0, cab, 6.5, 0.45, -4.4, { collide: true });
    this.box(3.2, 0.05, 1.15, stone, 6.5, 0.92, -4.4);
    for (const sx of [5.5, 6.5, 7.5]) { this.cyl(0.2, 0.2, 0.05, M.leather, sx, 0.74, -3.4, 18); this.cyl(0.03, 0.03, 0.72, M.chrome, sx, 0.36, -3.4, 8); }
    for (const sx of [5.5, 7.5]) { this.cyl(0.004, 0.004, 1.1, M.iron, sx, 2.45, -4.4, 4); this.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12, 0, 6.29, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffb870, emissiveIntensity: 1.6, side: THREE.DoubleSide })), false).position.set(this.X(sx), 1.85, this.Z(-4.4)); }
    this.light(6.5, 1.7, -4.4, 0xffc080, 6, 7);
    const fridge = new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, metalness: 0.85, roughness: 0.28 });
    this.box(0.9, 2.0, 0.75, fridge, 10.4, 1.0, -6.9, { collide: true });
    this.box(0.03, 0.6, 0.03, M.chrome, 9.98, 1.3, -6.6);
    this.cyl(0.07, 0.07, 0.3, new THREE.MeshStandardMaterial({ color: 0x5a1a1a, roughness: 0.4 }), 7.5, 1.08, -4.3, 12); // wine
    for (let i = 0; i < 3; i++) this.cyl(0.05 + i * 0.01, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.3 }), 4.0 + i * 0.25, 0.95 + i * 0.05, -7.5, 14);

    // ---- gun wall (east): a pegboard with every gun Alex owns on its own hooks
    const peg = tex(256, 256, (x, w, h) => { x.fillStyle = '#2a2c2e'; x.fillRect(0, 0, w, h); x.fillStyle = '#121314'; for (let i = 8; i < w; i += 16) for (let j = 8; j < h; j += 16) { x.beginPath(); x.arc(i, j, 2.6, 0, 7); x.fill(); } }, [3, 2]);
    this.box(0.08, 2.2, 5.0, new THREE.MeshStandardMaterial({ map: peg, roughness: 0.7, metalness: 0.3 }), 10.9, 1.4, 2.6);
    this.box(0.5, 0.9, 5.0, M.iron, 10.7, 0.45, 2.6, { collide: true });
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.05), M.glow(0xfff0d0, 2)), false).position.set(this.X(10.84), 2.55, this.Z(2.6));
    this.light(10, 2.4, 2.6, 0xfff0d8, 5, 6);
    this.gunRack = new THREE.Group(); this.root.add(this.gunRack);
    // stations
    this.spots = [
      { lx: -7.3, lz: -3.0, label: 'sleep', act: () => this.bed() },
      { lx: -9.6, lz: 0.8, label: 'change clothes', act: () => this.wardrobe() },
      { lx: 9.7, lz: 2.6, label: 'use the gun wall', act: () => this.armory() },
      { lx: -2.4, lz: -5.7, label: 'use the laptop', act: () => this.laptop() },
      { lx: 9.5, lz: -6.2, label: 'open the fridge', act: () => this.fridge() },
      { lx: -6.5, lz: 4.0, label: 'change the TV channel', act: () => { this.channel = (this.channel + 1) % 3; this.g.audio.click(1200, 0.2); } },
    ];
  }
  enter() {
    const g = this.g;
    g.player.x = this.X(0); g.player.z = this.Z(4.5);
    this.refreshRack();
    g.interiors.offerExit();
    g.ui.banner('HOME', 'Sleep, change, restock and save. Walk up to things and press E.', '#d8b45a', 3600);
    g.objective = '<b>YOUR APARTMENT</b> · Bed, wardrobe, gun wall, laptop, fridge, TV';
  }
  leave() { this.g.pointToNext(); }
  spotNear() {
    const p = this.g.player; let best = null, bd = 1.5;
    for (const s of this.spots || []) { const d = Math.hypot(this.X(s.lx) - p.x, this.Z(s.lz) - p.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  refreshRack() {
    const g = this.g, R0 = this.gunRack; R0.clear();
    const guns = ['pistol', 'shotgun', 'smg', 'rifle', 'sniper', 'launcher', 'bazooka', 'minigun', 'knife'];
    const shadow = new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.9 });
    guns.forEach((k, i) => {
      const w = makeWeapon(g.W[k].model); if (!w) return;
      const owned = !!g.inv[k];
      if (!owned) w.traverse((m) => { if (m.isMesh) m.material = shadow; }); // an empty outline where it would hang
      const row = i % 3, col = Math.floor(i / 3);
      w.position.set(this.X(10.82), 0.95 + row * 0.6, this.Z(0.8 + col * 1.7)); w.rotation.set(0, -Math.PI / 2, 0); w.scale.setScalar(1.25);
      R0.add(w);
    });
  }
  // ---- stations
  panel(title, rows, bind) {
    const g = this.g; g.modal = 'shop';
    $('shopPanel').innerHTML = `<h3>${title}</h3>${rows}<div style="margin-top:14px"><button class="btn ghost" id="aptClose">DONE</button></div>`;
    $('shop').classList.remove('hidden');
    $('aptClose').onclick = () => g.closeModal();
    $('shopPanel').querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { g.audio.ui(1200); bind(b.dataset.a); });
  }
  row(label, hint, act, btn) { return `<div class="row"><div><div style="font-weight:700;letter-spacing:.1em">${label}</div>${hint ? `<div class="hint">${hint}</div>` : ''}</div><button class="btn ghost" data-a="${act}">${btn}</button></div>`; }
  bed() {
    const h = Math.floor(this.g.clock / 60) % 24;
    this.panel('BED', this.row('SLEEP TILL MORNING', 'Wake at 08:00, fully healed', '8', 'SLEEP') + this.row('SLEEP TILL NIGHT', 'Wake at 21:00, fully healed', '21', 'SLEEP') + this.row('TAKE A NAP', 'Two hours, fully healed', 'nap', 'NAP') + `<div class="hint" style="margin-top:10px">It's ${String(h).padStart(2, '0')}:${String(Math.floor(this.g.clock) % 60).padStart(2, '0')}. Sleeping saves the game.</div>`,
      (a) => this.sleep(a === 'nap' ? null : +a));
  }
  sleep(untilH) {
    const g = this.g; g.closeModal();
    const f = $('fade'); f.style.transition = 'opacity 1.2s'; f.style.opacity = 1;
    setTimeout(() => {
      const h = (g.clock / 60) % 24;
      const add = untilH == null ? 2 : ((untilH - h + 24) % 24) || 24;
      g.clock += add * 60; g.player.hp = g.player.maxHp;
      g.drunk = 0; g.drunkT = 0; g.drinks = 0; if (g.drug) g.drug.t = g.drug.dur;
      g.save();
      const nh = Math.floor(g.clock / 60) % 24;
      g.ui.banner('RESTED', `${String(nh).padStart(2, '0')}:${String(Math.floor(g.clock) % 60).padStart(2, '0')} · Fully healed · Game saved`, '#d8b45a', 3000);
      f.style.opacity = 0;
    }, 1400);
  }
  wardrobe() {
    const g = this.g, list = g.outfitList();
    const names = { DEFAULT: ['STREET', 'T-shirt and jeans'], FIGHTING: ['FIGHT GEAR', 'Tank top and cargos'], CLUBBER: ['NIGHT OUT', 'Leather jacket, white kicks'], SUIT: ['BLACK SUIT', 'For the important jobs'], TRACKSUIT: ['TRACKSUIT', 'Blue, comfortable, loud'], LEATHER: ['BIKER', 'Black leather head to toe'], RACER: ['RACE JACKET', 'Won on the Southside circuit'], TINFOIL: ['TINFOIL', 'Carl swears it blocks the signal'], CHAMPION: ['CHAMPION', "Vinnie's gold, for an unbeaten fighter"], TUXEDO: ['TUXEDO', 'For the man who took the city back'] };
    this.panel('WARDROBE', list.map((k) => this.row((names[k]?.[0] || k) + ((g.outfitName || 'DEFAULT') === k ? ' <span style="color:#7dff9b;font-size:11px">WEARING</span>' : ''), names[k]?.[1] || '', k, 'WEAR')).join(''),
      (k) => { g.setOutfit(k); g.ui.feed('Outfit: ' + (names[k]?.[0] || k).toLowerCase(), '#d8b45a'); g.save(); this.wardrobe(); });
  }
  armory() {
    const g = this.g;
    const owned = Object.keys(g.inv).filter((k) => k !== 'fists');
    this.panel('GUN WALL', this.row('RESTOCK EVERYTHING', 'Free. Fills every gun you own to double its box.', 'restock', 'RESTOCK') + owned.map((k) => this.row(g.W[k].name + (g.player.weapon === k ? ' <span style="color:#7dff9b;font-size:11px">IN HAND</span>' : ''), g.W[k].melee ? '' : `${g.inv[k].mag} loaded · ${g.inv[k].res} spare`, 'take:' + k, 'TAKE')).join(''),
      (a) => {
        if (a === 'restock') { for (const k of owned) if (!g.W[k].melee) { g.inv[k].mag = g.W[k].mag; g.inv[k].res = Math.max(g.inv[k].res, g.W[k].start * 2); } g.audio.reload(); g.ui.feed('Everything restocked', '#ffd23a'); }
        else g.switchTo(a.slice(5));
        this.armory();
      });
  }
  laptop() {
    const g = this.g, S = g.side;
    const story = g.STORY.filter((k) => g.done[k]).length, h = Math.floor((g.playT || 0) / 3600), m = Math.floor(((g.playT || 0) % 3600) / 60);
    const st = Object.values(S.strangers || {}).filter((v) => v && v.done).length;
    this.panel('LAPTOP', `<div class="hint" style="font-size:15px;line-height:1.8;margin-bottom:10px">Story <b>${story}/${g.STORY.length}</b> · Strangers <b>${st}</b> · Rampages <b>${S.rampages.length}/5</b><br>Ammo caches <b>${S.caches.length}/15</b> · Bounties <b>${S.bounties || 0}</b> · Played <b>${h ? h + ' h ' : ''}${m} min</b></div>` + this.row('SAVE GAME', 'Profile ' + ((g.playSlot ?? 0) + 1), 'save', 'SAVE') + this.row('JOBS & PROGRESS', 'Hit contracts, mission replays, challenges, stats', 'hustle', 'OPEN'),
      (a) => { if (a === 'hustle') { g.closeModal(); return g.hustle.open(); } g.save(); g.ui.feed('Game saved', '#7dff9b'); g.audio.ui(1500); this.laptop(); });
  }
  fridge() {
    const g = this.g;
    this.panel('FRIDGE', this.row('LEFTOVER PIZZA', 'Back to full health', 'eat', 'EAT') + this.row('COLD BEER', 'Takes the edge off. Have a few and the room spins.', 'beer', 'DRINK'),
      (a) => { if (a === 'eat') { g.player.hp = g.player.maxHp; g.audio.heal(); g.ui.feed('Full health', '#7dff9b'); } else { g.drink(); g.ui.feed('Cold one', '#ffd23a'); } g.closeModal(); });
  }
  // the TV: local news that follows Alex's story, a music channel, static
  drawTV(t) {
    const g = this.g, x = this.tvCanvas.getContext('2d'), W = 512, H = 288;
    if (this.channel === 2) { const id = x.createImageData(W, H); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } x.putImageData(id, 0, 0); this.tvTex.needsUpdate = true; return; }
    if (this.channel === 1) {
      const b = t * 2.07; x.fillStyle = `hsl(${(t * 30) % 360},70%,12%)`; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 24; i++) { const hgt = (0.2 + 0.8 * Math.abs(Math.sin(b * 3.1 + i * 0.7))) * H * 0.7; x.fillStyle = `hsl(${(i * 14 + t * 40) % 360},90%,60%)`; x.fillRect(16 + i * 20, H - hgt - 20, 14, hgt); }
      x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('NEON FM · LIVE FROM CLUB NEON', 18, 34); this.tvTex.needsUpdate = true; return;
    }
    const heads = g.newsLines();
    const i = Math.floor(t / 7) % heads.length;
    x.fillStyle = '#0a1830'; x.fillRect(0, 0, W, H);
    const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#16305a'); gr.addColorStop(1, '#050a18'); x.fillStyle = gr; x.fillRect(0, 0, W, H - 60);
    x.fillStyle = '#c8102e'; x.fillRect(0, 22, 150, 34); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('RECLIP 6', 14, 47);
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 15px sans-serif'; x.fillText('LIVE', 166, 46); x.fillStyle = '#ff3a3a'; x.beginPath(); x.arc(206, 41, 5, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif';
    const words = heads[i].split(' '); let line = '', y = 120; for (const w of words) { if (x.measureText(line + w).width > W - 40) { x.fillText(line, 20, y); line = ''; y += 32; } line += w + ' '; } x.fillText(line, 20, y);
    x.fillStyle = '#f0c23a'; x.fillRect(0, H - 60, W, 26); x.fillStyle = '#0a0a0a'; x.font = 'bold 16px sans-serif'; x.fillText('BREAKING', 10, H - 41);
    x.fillStyle = '#111'; x.fillRect(0, H - 34, W, 34); x.fillStyle = '#ddd'; x.font = '15px sans-serif';
    const tick = heads.join('   ·   '), tw = x.measureText(tick).width + 60, off = (t * 60) % tw; x.fillText(tick, W - off, H - 12); x.fillText(tick, W - off + tw, H - 12);
    this.tvTex.needsUpdate = true;
  }
  update(dt, t) {
    if ((this._tvT = (this._tvT || 0) - dt) <= 0) { this._tvT = this.channel === 2 ? 0.06 : 0.1; this.drawTV(t); }
  }
}

// the building door out in Old Town: a lit entry and a small sign, only once the keys are Alex's
export function buildAptDoor(g) {
  const root = new THREE.Group(); g.scene.add(root);
  const x = -65, z = -97.5;
  const frame = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.5 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x3a1c12, roughness: 0.5 })); door.position.set(x, 1.4, z + 0.05); root.add(door);
  for (const dx of [-0.82, 0.82]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.2), frame); p.position.set(x + dx, 1.5, z + 0.08); root.add(p); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.22), frame); top.position.set(x, 2.85, z + 0.08); root.add(top);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), MAT.gold); knob.position.set(x + 0.5, 1.3, z + 0.12); root.add(knob);
  const glassM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.7) }); const fan = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20, 0, Math.PI), glassM); fan.position.set(x, 2.9, z + 0.07); root.add(fan);
  const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.6), new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.9 })); step.position.set(x, 0.22, z + 0.35); root.add(step);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const cx = c.getContext('2d'); cx.fillStyle = '#121418'; cx.fillRect(0, 0, 512, 128); cx.strokeStyle = '#c9a050'; cx.lineWidth = 6; cx.strokeRect(6, 6, 500, 116); cx.fillStyle = '#e8d6a8'; cx.font = 'bold 64px Georgia, serif'; cx.textAlign = 'center'; cx.fillText('No. 22', 256, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); sign.position.set(x, 3.15, z + 0.12); root.add(sign);
  g.city.lights.push({ x, y: 3.0, z: z + 0.8, color: new THREE.Color(0xffc080), intensity: 4, dist: 7, lamp: true });
  root.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  g.aptDoor = { x, z: z + 1.3 };
  return root;
}

// LASER FACILITY: the Vectra security wing, four sectors of automated lasers between the lobby and
// the vault. Tripwires, a rotating sweep, sliding scanner walls and a pulsing grid. Checkpoints between
// sectors; a laser cuts deep, and enough of them cut Alex apart. Everything is built in code.
import * as THREE from 'three';
import { Room, MAT } from './interiors.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const HW = 11;          // half width of the wing (m)
const HEIGHTS = [0.45, 0.95, 1.5];

// ---------------------------------------------------------------- canvas textures
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t;
}
const floorTex = () => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#1a1d22'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 26 + Math.random() * 14; x.fillStyle = `rgb(${v},${v + 1},${v + 4})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  x.strokeStyle = '#0c0d10'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
  x.strokeStyle = 'rgba(120,140,160,.08)'; x.lineWidth = 1; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4 + 2, 0); x.lineTo(i * w / 4 + 2, h); x.stroke(); }
}, [11, 45]);
const wallTex = () => canvasTex(512, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9ced4'); g.addColorStop(1, '#a9afb6'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#7d848c'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); }
  x.beginPath(); x.moveTo(0, h * 0.62); x.lineTo(w, h * 0.62); x.stroke();
  x.fillStyle = '#3a3f46'; for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) x.fillRect(i * w / 4 + 40 + k * 9, h * 0.8, 4, 22);
  x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 300; i++) x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
}, [6, 1]);
const hazardTex = () => canvasTex(256, 32, (x, w, h) => { x.fillStyle = '#d8a420'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; for (let i = -2; i < 12; i++) { x.beginPath(); x.moveTo(i * 32, h); x.lineTo(i * 32 + 16, h); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0); x.fill(); } }, [8, 1]);
// big painted floor lettering, readable from the camera above
function floorText(lines, color = 'rgba(230,236,240,.55)', w = 1024, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach(([t, font, y]) => { x.font = font; x.fillText(t, w / 2, y * h); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
const glowTex = () => canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const stripTex = () => canvasTex(16, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });

// ---------------------------------------------------------------- a laser: a line in plan at one or more heights, or a vertical column
const UP = new THREE.Vector3(0, 1, 0);
class Beam {
  constructor(room, o) {
    this.room = room; this.heights = o.heights || HEIGHTS; this.vertical = !!o.vertical;
    this.state = 'hot'; this.k = 1; this.ax = 0; this.az = 0; this.bx = 0; this.bz = 0;
    const R = room.res;
    this.core = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.55, 0.5), toneMapped: false, transparent: true });
    this.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.05, 0.04), toneMapped: false, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
    this.floorM = new THREE.MeshBasicMaterial({ map: this.vertical ? R.glow : R.strip, color: new THREE.Color(1.4, 0.08, 0.05), toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    this.meshes = [];
    const lines = this.vertical ? [null] : this.heights;
    for (const y of lines) {
      const c = new THREE.Mesh(R.coreGeo, this.core), gl = new THREE.Mesh(R.glowGeo, this.glow); c.userData.y = y; gl.userData.y = y;
      room.root.add(c, gl); this.meshes.push(c, gl);
    }
    this.floor = new THREE.Mesh(this.vertical ? R.discGeo : R.planeGeo, this.floorM); this.floor.rotation.x = -Math.PI / 2; room.root.add(this.floor);
    if (o.a) this.set(o.a[0], o.a[1], o.b[0], o.b[1]); else if (o.at) this.set(o.at[0], o.at[1], o.at[0], o.at[1]);
  }
  // endpoints in room-local metres
  set(ax, az, bx, bz) {
    this.ax = ax; this.az = az; this.bx = bx; this.bz = bz;
    const X = this.room.X(0), Z = this.room.Z(0);
    if (this.vertical) {
      for (const m of this.meshes) { m.position.set(X + ax, 1.45, Z + az); m.quaternion.identity(); m.scale.set(1, 2.9, 1); }
      this.floor.position.set(X + ax, 0.02, Z + az); this.floor.scale.setScalar(1);
      return;
    }
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 0.001, q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(dx / L, 0, dz / L));
    for (const m of this.meshes) { m.position.set(X + (ax + bx) / 2, m.userData.y, Z + (az + bz) / 2); m.quaternion.copy(q); m.scale.set(1, L, 1); }
    this.floor.position.set(X + (ax + bx) / 2, 0.02, Z + (az + bz) / 2); this.floor.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); this.floor.scale.set(L, 1, 1);
  }
  // 'hot' burns; 'warn' flickers dimly a moment before it fires; 'off' is gone
  setState(s, t) {
    this.state = s; const on = s !== 'off';
    for (const m of this.meshes) m.visible = on; this.floor.visible = on;
    if (s === 'hot') { this.core.opacity = 1; this.glow.opacity = 0.42; this.floorM.opacity = 0.5; }
    else if (s === 'warn') { const f = 0.25 + 0.25 * Math.sin(t * 60) * Math.sin(t * 23); this.core.opacity = 0.18 + f; this.glow.opacity = 0.06; this.floorM.opacity = 0.12; }
  }
  // distance from a point (room-local) to the beam in plan
  dist(px, pz) {
    if (this.vertical) return Math.hypot(px - this.ax, pz - this.az);
    const dx = this.bx - this.ax, dz = this.bz - this.az, L2 = dx * dx + dz * dz || 1e-6;
    const t = clamp(((px - this.ax) * dx + (pz - this.az) * dz) / L2, 0, 1);
    return Math.hypot(px - (this.ax + dx * t), pz - (this.az + dz * t));
  }
  nearest(px, pz) {
    if (this.vertical) return [this.ax, this.az];
    const dx = this.bx - this.ax, dz = this.bz - this.az, L2 = dx * dx + dz * dz || 1e-6;
    const t = clamp(((px - this.ax) * dx + (pz - this.az) * dz) / L2, 0, 1); return [this.ax + dx * t, this.az + dz * t];
  }
}

// ---------------------------------------------------------------- the facility
export class LaserFacility extends Room {
  constructor(g) {
    super(g, 1200, 1400, HW * 2, 90, 'VECTRA SECURITY WING');
    this.music = 'lab';
    Object.assign(this, { fog: 0x07090c, fogD: 0.011, hemi: 0x8a96a8, hemiI: 1.25, moon: 0.04, exposure: 1.3, bloom: 0.95, env: 0.6 });
  }
  build() {
    const M = MAT, d = this.d;
    this.res = {
      coreGeo: new THREE.CylinderGeometry(0.013, 0.013, 1, 6, 1, true), glowGeo: new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 1, true),
      planeGeo: new THREE.PlaneGeometry(1, 0.7), discGeo: new THREE.PlaneGeometry(1.3, 1.3), glow: glowTex(), strip: stripTex(),
    };
    this.res.planeGeo.rotateX(0); // a strip along local X, laid flat by the beam
    const floor = this.floor(new THREE.MeshPhysicalMaterial({ map: floorTex(), roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.4 }));
    floor.receiveShadow = true;
    const wallM = new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.55, metalness: 0.1 });
    this.walls(wallM, 3.0, 3);
    const cyan = M.glow(0x48d8ff, 2.2), red = M.glow(0xff2a1a, 2.4), dark = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.4, metalness: 0.6 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1218, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.6 });
    // light strips along the top of the side walls
    for (const s of [-1, 1]) this.box(0.05, 0.05, d - 1, cyan, s * (HW - 0.03), 2.75, 0, { cast: false });
    // sector dividers with doorways, door frames and hazard stripes; checkpoint pads on the near side of each
    const haz = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6 });
    this.dividers = [34, 18, -2, -22, -36];
    for (const z of this.dividers) {
      const gap = 3.2, sw = HW - gap / 2;
      for (const s of [-1, 1]) {
        this.box(sw, 3.0, 0.5, wallM, s * (gap / 2 + sw / 2), 1.5, z, { collide: true });
        this.box(0.25, 3.0, 0.7, dark, s * (gap / 2 + 0.12), 1.5, z, { cast: false });
        this.box(0.04, 2.4, 0.05, cyan, s * (gap / 2 + 0.26), 1.3, z + 0.36, { cast: false });
      }
      this.box(gap + 0.5, 0.5, 0.7, dark, 0, 2.75, z, { cast: false });
      for (const dz of [-1.1, 1.1]) { const h = this.add(new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 0.35), haz), false); h.rotation.x = -Math.PI / 2; h.position.set(this.X(0), 0.012, this.Z(z + dz)); }
    }
    // sectors: floor names and the pads
    const sectors = [[26, 'SECTOR A', 'TRIPWIRES'], [8, 'SECTOR B', 'ROTATING SWEEP'], [-12, 'SECTOR C', 'SCANNER WALLS'], [-29, 'SECTOR D', 'PULSE GRID']];
    for (const [z, a, b] of sectors) { const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), floorText([[a, '800 120px "Avenir Next Condensed", Impact, sans-serif', 0.38], [b, '600 56px "Avenir Next Condensed", Impact, sans-serif', 0.82]])), false); m.rotation.x = -Math.PI / 2; m.position.set(this.X(-HW + 5.6), 0.015, this.Z(z + (z === 8 ? 7.5 : 5.5))); }
    this.checkpoints = [{ z: 38.5, n: 0 }, { z: 16.3, n: 1 }, { z: -3.9, n: 2 }, { z: -24.2, n: 3 }];
    const padM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.4, 0.6), toneMapped: false, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const c of this.checkpoints) {
      const ring = this.add(new THREE.Mesh(new THREE.RingGeometry(1.0, 1.15, 40), padM.clone()), false); ring.rotation.x = -Math.PI / 2; ring.position.set(this.X(0), 0.02, this.Z(c.z));
      const txt = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), floorText([['CHECKPOINT', '800 150px "Avenir Next Condensed", Impact, sans-serif', 0.5]], 'rgba(120,255,170,.7)')), false); txt.rotation.x = -Math.PI / 2; txt.position.set(this.X(0), 0.016, this.Z(c.z + 1.5));
      c.ring = ring;
    }
    // ---- lobby: reception desk, logo, glass partitions, plants
    const logo = this.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), floorText([['VECTRA', '900 170px "Avenir Next", "Helvetica Neue", sans-serif', 0.42], ['SECURE SYSTEMS DIVISION', '600 44px "Avenir Next", sans-serif', 0.85]], 'rgba(120,200,255,.35)')), false); logo.rotation.x = -Math.PI / 2; logo.position.set(this.X(0), 0.015, this.Z(41.3));
    this.box(4.2, 1.05, 0.9, new THREE.MeshPhysicalMaterial({ color: 0xe8eaec, roughness: 0.2, clearcoat: 1 }), -6.5, 0.52, 37, { collide: true });
    this.box(4.2, 0.04, 0.95, cyan, -6.5, 1.06, 37, { cast: false });
    for (const [x, z] of [[-9.6, 43], [9.6, 43], [9.6, 36]]) this.plant(x, z, 1.1);
    for (const s of [-1, 1]) this.box(0.08, 2.4, 5, glass, s * 5, 1.2, 39.5, { cast: false });
    this.box(1.2, 0.8, 0.5, dark, 6.8, 1.6, 35.4); // a monitor on the wall: "ARMED"
    this.box(1.1, 0.7, 0.02, new THREE.MeshBasicMaterial({ map: floorText([['SECURITY', '700 60px sans-serif', 0.35], ['ARMED', '900 110px sans-serif', 0.72]], 'rgba(255,60,40,1)', 512, 320).map, toneMapped: false }), 6.8, 1.6, 35.66, { cast: false });
    // ---- vault: server racks with blinking lights, the data core on its plinth
    const rackFront = canvasTex(128, 256, (x, w, h) => { x.fillStyle = '#0c0e11'; x.fillRect(0, 0, w, h); for (let r = 0; r < 14; r++) { x.fillStyle = '#1b1f25'; x.fillRect(6, 6 + r * 18, w - 12, 14); for (let k = 0; k < 6; k++) { x.fillStyle = Math.random() < 0.5 ? '#38e07a' : Math.random() < 0.5 ? '#3ab4ff' : '#20242a'; x.fillRect(12 + k * 7, 11 + r * 18, 3, 3); } } });
    this.rackMat = new THREE.MeshStandardMaterial({ map: rackFront, emissiveMap: rackFront, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const r = this.box(0.9, 2.2, 1.1, [dark, dark, dark, dark, this.rackMat, this.rackMat], s * (HW - 0.6), 1.1, -38.6 - i * 1.3, { collide: true }); r.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; }
    this.box(2.4, 0.9, 2.4, dark, 0, 0.45, -41.5, { collide: true });
    this.box(2.5, 0.04, 2.5, cyan, 0, 0.91, -41.5, { cast: false });
    this.core = new THREE.Group(); this.core.position.set(this.X(0), 1.75, this.Z(-41.5)); this.root.add(this.core);
    const coreMat = new THREE.MeshPhysicalMaterial({ color: 0x0a2030, emissive: 0x30c8ff, emissiveIntensity: 1.6, roughness: 0.1, transmission: 0, transparent: true, opacity: 0.9 });
    this.coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat); this.core.add(this.coreGem);
    this.coreRings = [0, 1, 2].map((i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.75 + i * 0.16, 0.015, 6, 60), cyan); this.core.add(r); return r; });
    this.light(0, 2.2, -41.5, 0x48d8ff, 14, 9);
    const vt = this.add(new THREE.Mesh(new THREE.PlaneGeometry(8, 1.8), floorText([['VAULT', '900 130px "Avenir Next Condensed", Impact, sans-serif', 0.4], ['PROJECT LANTERN · CORE STORAGE', '600 46px "Avenir Next Condensed", sans-serif', 0.85]], 'rgba(120,200,255,.45)')), false); vt.rotation.x = -Math.PI / 2; vt.position.set(this.X(0), 0.015, this.Z(-37.6));
    // ceiling lamps over each sector (white, cool), a red alarm beacon in each
    for (const z of [40, 30, 22, 12, 4, -8, -16, -26, -32, -41]) this.light(0, 2.7, z, 0xdfe8ff, 9, 12);
    this.beacons = [];
    for (const z of [33.4, 17.4, -2.6, -22.6, -36.6]) { const b = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), red), false); b.position.set(this.X(2.2), 2.65, this.Z(z)); this.beacons.push(b); }
    this.buildLasers(dark);
  }
  // ---- the four sectors' lasers
  buildLasers(dark) {
    const B = (o) => { const b = new Beam(this, o); this.beams.push(b); return b; };
    this.beams = [];
    const post = (x, z) => { this.box(0.22, 1.9, 0.22, dark, x, 0.95, z, { cast: false }); for (const y of HEIGHTS) this.box(0.1, 0.08, 0.1, MAT.glow(0xff2a1a, 2), x, y, z, { cast: false }); };
    // A: tripwires. Two fixed fences with a gap on opposite sides, and one that blinks between them.
    this.A = [];
    this.A.push(B({ a: [-HW + 3.2, 29.5], b: [HW, 29.5] })); post(-HW + 3.2, 29.5);
    this.A.push(B({ a: [-HW, 25.5], b: [HW, 25.5] })); this.A[1].blink = { on: 1.7, off: 1.5, warn: 0.5, ph: 0 };
    this.A.push(B({ a: [-HW, 21.5], b: [HW - 3.2, 21.5] })); post(HW - 3.2, 21.5);
    this.A.push(B({ a: [-4, 27.5], b: [4, 23.5], heights: [0.95] })); this.A[3].blink = { on: 1.5, off: 1.7, warn: 0.5, ph: 1.6 }; // a diagonal that cuts across the blink fence's gap time
    // B: a pivot in the middle of the hall with a long sweeping arm and a short counter-rotating one
    this.pivot = new THREE.Group(); this.pivot.position.set(this.X(0), 0, this.Z(8)); this.root.add(this.pivot);
    const piv = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.9, 6), dark); piv.position.y = 0.95; piv.castShadow = true; this.pivot.add(piv);
    this.pivotHead = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 30), MAT.glow(0xff2a1a, 2.5)); this.pivotHead.rotation.x = Math.PI / 2; this.pivotHead.position.y = 1.95; this.pivot.add(this.pivotHead);
    this.g.city.circles.push({ x: this.X(0), z: this.Z(8), r: 0.75 });
    this.sweepA = B({ a: [0, 8], b: [7.6, 8] }); this.sweepB = B({ a: [0, 8], b: [-5, 8], heights: [0.45, 1.5] });
    // fixed fences from each side wall to the edge of the sweep, so the only way across is through it
    for (const s of [-1, 1]) { B({ a: [s * 7.45, 8], b: [s * HW, 8] }); post(s * 7.45, 8); }
    // C: two scanner walls riding rails along the side walls, each with a moving gap
    this.C = [0, 1].map((i) => ({ L: B({ a: [0, 0], b: [0, 0] }), R: B({ a: [0, 0], b: [0, 0] }), ph: i * Math.PI, carts: [-1, 1].map((s) => { const c = this.box(0.35, 2.0, 0.6, dark, s * (HW - 0.2), 1.0, -10, { cast: false }); return c; }) }));
    for (const s of [-1, 1]) this.box(0.08, 0.08, 19, MAT.glow(0xff2a1a, 1.2), s * (HW - 0.05), 0.12, -12, { cast: false });
    // D: a grid of pulse emitters. Each fires a column and a cross of short beams, in a rolling pattern.
    this.D = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const x = -9 + i * 3.6, z = -27.2 - j * 3.6;
      const ped = this.cyl(0.18, 0.24, 0.12, dark, x, 0.06, z, 12); ped.castShadow = false;
      const col = B({ at: [x, z], vertical: true }), ax = B({ a: [x - 1.45, z], b: [x + 1.45, z], heights: [0.6, 1.3] }), az = B({ a: [x, z - 1.45], b: [x, z + 1.45], heights: [0.6, 1.3] });
      this.D.push({ i, j, x, z, beams: [col, ax, az] });
    }
  }
  enter() {
    const g = this.g;
    this.phase = 'run'; this.cp = this.checkpoints[0]; this.hitCool = 0; this.t0 = g.time; this.hits = 0; this.deaths = 0;
    for (const b of this.beams) b.setState('hot', 0);
    for (const c of this.checkpoints) c.ring.material.opacity = 0.35;
    this.coreGem.material.emissive.set(0x30c8ff);
    this.hum = this.makeHum();
    g.ui.banner('LASER FACILITY', 'Four sectors of lasers between you and the vault. Don\'t touch the red.', '#ff4a3a');
    g.help('Get through to the <b>vault</b>. Green pads are <b>checkpoints</b>. Lasers burn: wait for the gaps, then <b>SHIFT</b> to sprint through.', 10);
    this.markerCore = { x: this.X(0), z: this.Z(-39.6), keep: true, onReach: () => this.grab() };
    g.markers.push(this.markerCore);
  }
  leave() { this.hum?.stop(); this.hum = null; const i = this.g.markers.indexOf(this.markerCore); if (i >= 0) this.g.markers.splice(i, 1); }
  objective() {
    const s = ['the lobby', 'Sector A', 'Sector B', 'Sector C', 'Sector D'];
    const z = this.g.player.z - this.cz, sec = z > 34 ? 0 : z > 18 ? 1 : z > -2 ? 2 : z > -22 ? 3 : z > -36 ? 4 : 5;
    return sec === 5 ? '<b>LASER FACILITY</b> · Take the <b>data core</b>' : `<b>LASER FACILITY</b> · ${s[sec]} · Reach the <b>vault</b>`;
  }
  update(dt, t) {
    const g = this.g, p = g.player;
    // the core and the vault
    this.core.rotation.y += dt * 0.6; this.coreGem.rotation.x += dt * 0.4; this.core.position.y = 1.75 + Math.sin(t * 1.4) * 0.06;
    this.coreRings.forEach((r, i) => { r.rotation.x = t * (0.5 + i * 0.3); r.rotation.y = t * (0.7 - i * 0.2); });
    for (const b of this.beacons) b.material.color.setScalar(this.phase === 'run' ? (Math.sin(t * 6) > 0 ? 2.4 : 0.2) : 0.2).multiply(new THREE.Color(1, 0.1, 0.05));
    if (this.phase !== 'run') return;
    g.objective = this.objective();
    // A: blinkers
    for (const b of this.A) if (b.blink) {
      const B = b.blink, per = B.on + B.off, k = ((t + B.ph) % per + per) % per;
      b.setState(k < B.on ? 'hot' : k > per - B.warn ? 'warn' : 'off', t);
      if (b.state === 'hot' && b._last !== 'hot') this.zap(b, 0.25); b._last = b.state;
    }
    // B: sweep
    const a1 = t * 0.62, a2 = -t * 0.95 + 1.2;
    this.sweepA.set(0, 8, Math.cos(a1) * 7.6, 8 + Math.sin(a1) * 7.6);
    this.sweepB.set(0, 8, Math.cos(a2) * 5, 8 + Math.sin(a2) * 5);
    this.pivotHead.rotation.z = a1;
    // C: scanner walls slide down the hall; their gaps wander across it
    this.C.forEach((w, i) => {
      const z = -12 + Math.sin(t * 0.55 + w.ph) * 6.6, gc = Math.sin(t * 0.8 + w.ph * 0.7 + i) * (HW - 2.4), gw = 1.25;
      w.L.set(-HW + 0.3, z, gc - gw, z); w.R.set(gc + gw, z, HW - 0.3, z);
      for (const c of w.carts) c.position.z = this.Z(z);
    });
    // D: a rolling diagonal pattern; each emitter warns for half a second before it fires
    const cyc = 2.4;
    for (const e of this.D) {
      const k = ((t - (e.i + e.j * 2) * 0.4) % cyc + cyc) % cyc;
      const st = k < 0.85 ? 'hot' : k > cyc - 0.5 ? 'warn' : 'off';
      for (const b of e.beams) b.setState(st, t);
      if (st === 'hot' && e._last !== 'hot' && Math.hypot(this.X(e.x) - p.x, this.Z(e.z) - p.z) < 12) this.zap(e.beams[0], 0.18); e._last = st;
    }
    // checkpoints
    const lz = p.z - this.cz, lx = p.x - this.cx;
    for (const c of this.checkpoints) if (c.n > this.cp.n && Math.hypot(lx, lz - c.z) < 1.3) { this.cp = c; c.ring.material.opacity = 0.9; g.ui.feed('Checkpoint', '#7affaa'); g.audio.ui(1320); setTimeout(() => g.audio.ui(1760), 110); }
    // laser contact
    this.hitCool -= dt;
    let nearest = 99;
    if (!p.dead) for (const b of this.beams) {
      if (b.state !== 'hot') continue;
      const d = b.dist(lx, lz); nearest = Math.min(nearest, d);
      if (d < 0.34 && this.hitCool <= 0) this.burn(b, lx, lz);
    }
    this.hum?.set(nearest, p.x, p.z);
  }
  // a laser cuts Alex: heavy damage, a sizzle, smoke and a shove out of the beam
  burn(b, lx, lz) {
    const g = this.g, p = g.player; this.hitCool = 0.65; this.hits++;
    const [nx, nz] = b.nearest(lx, lz); let dx = lx - nx, dz = lz - nz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (d < 0.01) { dx = -Math.sin(p.aimYaw); dz = -Math.cos(p.aimYaw); }
    const zone = b.vertical ? 'torso' : Math.random() < 0.3 ? 'legs' : 'torso';
    p.damage(58, p.x - dx, p.z - dz, 'laser', null, { zone });
    if (!p.dead) { const [x2, z2] = g.collideFn(p.x + dx * 0.55, p.z + dz * 0.55, 0.35); p.x = x2; p.z = z2; }
    g.fx.shake = Math.max(g.fx.shake, 0.45); g.view.grade.uHurt.value = Math.max(g.view.grade.uHurt.value, 0.8); g.hitStop?.(0.06);
    this.sizzle(p.x, p.z);
    for (let i = 0; i < 3; i++) g.fx.gib?.(new THREE.Vector3(p.x, 1.0, p.z), new THREE.Vector3(dx * 2 + (Math.random() - 0.5) * 2, 2 + Math.random() * 2, dz * 2 + (Math.random() - 0.5) * 2), 0x1a0d08, 0.3, 'chunk', 0.01);
  }
  // Alex died in here: back to the last checkpoint instead of out on the street
  onPlayerDown() {
    const g = this.g; this.deaths++;
    g.ui.banner('SLICED', 'Back to the last checkpoint', '#ff4a3a', 2400);
    setTimeout(() => {
      if (g.interior !== this) return;
      const f = document.getElementById('fade'); f.style.transition = 'opacity .35s'; f.style.opacity = 1;
      setTimeout(() => {
        const keepInv = g.inv, keepW = g.player.weapon;
        g.makePlayer(); g.inv = keepInv; g.player.weapon = 'fists'; g.switchTo(keepW);
        g.player.x = this.X(0); g.player.z = this.Z(this.cp.z); g.player.y = 0; g.player.aimYaw = Math.PI; g.player.h.legsYaw = Math.PI;
        g.player.h.object.position.set(g.player.x, 0, g.player.z);
        g.view.grade.uHurt.value = 0; this.hitCool = 1.2;
        f.style.opacity = 0;
      }, 380);
    }, 2300);
    return true;
  }
  grab() {
    const g = this.g; if (this.phase !== 'run') return;
    this.phase = 'done';
    for (const b of this.beams) b.setState('off', 0);
    this.hum?.stop(); this.hum = null;
    this.coreGem.material.emissive.set(0x40ff90);
    const secs = g.time - this.t0, m = Math.floor(secs / 60), s = Math.floor(secs % 60);
    g.audio.door?.();
    g.completeMission('laser_dodge', 1200, 'LASER FACILITY', `Core taken · ${m}:${String(s).padStart(2, '0')} · ${this.hits} burns`);
    g.ui.feed('Security offline', '#7affaa');
    g.interiors.offerExit();
  }
  // ---- sound: a hum that rises near live beams, a zap when one fires, a sizzle on contact
  makeHum() {
    const A = this.g.audio; if (!A.ctx) return null; const C = A.ctx;
    const o1 = C.createOscillator(), o2 = C.createOscillator(); o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = 118; o2.frequency.value = 236.6;
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const trem = C.createOscillator(), tg = C.createGain(); trem.frequency.value = 7; tg.gain.value = 0.25; trem.connect(tg);
    const g = C.createGain(); g.gain.value = 0; tg.connect(g.gain);
    const m2 = C.createGain(); m2.gain.value = 0.35; o1.connect(lp); o2.connect(m2); m2.connect(lp); lp.connect(g); g.connect(A.sfx);
    for (const o of [o1, o2, trem]) o.start();
    return {
      set: (d) => { g.gain.setTargetAtTime(clamp(0.11 / (1 + d * d * 0.5), 0, 0.1), C.currentTime, 0.08); },
      stop: () => { g.gain.setTargetAtTime(0, C.currentTime, 0.1); setTimeout(() => { for (const o of [o1, o2, trem]) try { o.stop(); } catch (e) {} g.disconnect(); }, 500); },
    };
  }
  zap(b, vol) {
    const A = this.g.audio; if (!A.ctx) return; const C = A.ctx, t = C.currentTime;
    const o = C.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.12);
    const g = C.createGain(); A._env(g, t, 0.003, vol * 0.35, 0.14);
    o.connect(g); g.connect(A._out(this.X((b.ax + b.bx) / 2), this.Z((b.az + b.bz) / 2), 1, 0.25)); o.start(t); o.stop(t + 0.2);
  }
  sizzle(x, z) {
    const A = this.g.audio; if (!A.ctx) return; const C = A.ctx, t = C.currentTime;
    const n = A._noiseSrc(t, 0.6), hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const bp = C.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 5200; bp.gain.value = 6;
    const g = C.createGain(); A._env(g, t, 0.004, 0.32, 0.5);
    n.connect(hp); hp.connect(bp); bp.connect(g); g.connect(A._out(x, z, 1, 0.2));
    const o = C.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(200, t + 0.25);
    const og = C.createGain(); A._env(og, t, 0.002, 0.12, 0.25); o.connect(og); og.connect(A._out(x, z, 1, 0.1)); o.start(t); o.stop(t + 0.3);
    A.voice?.('pain', x, z, false);
  }
}

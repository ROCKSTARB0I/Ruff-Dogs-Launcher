// Interiors. Each room is built once, far east of the city (x > 1000), and shares the city's
// collision boxes, pooled lights and the game's actor list. Rooms: Club Neon, the fight club,
// the Grand Meridian lobby, Warehouse 7 and the steam basement.
import * as THREE from 'three';
import { Actor } from './actors.js';
import { look } from './npcs.js';

const R = Math.random;
const rr = (a, b) => a + R() * (b - a);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// ---------------------------------------------------------------- procedural textures
function tex(w, h, draw, rep = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const speckle = (x, w, h, n, a, light = false) => { for (let i = 0; i < n; i++) { const v = light ? 255 : 0; x.fillStyle = `rgba(${v},${v},${v},${R() * a})`; x.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } };
const TX = {
  clubFloor: () => tex(512, 512, (x, w, h) => {
    x.fillStyle = '#09090d'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 10 + R() * 8; x.fillStyle = `rgb(${v},${v},${v + 4})`; x.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    speckle(x, w, h, 3000, 0.08, true);
  }, [8, 8]),
  concrete: (stain = 0) => tex(512, 512, (x, w, h) => {
    x.fillStyle = '#5d5b57'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const g = x.createRadialGradient(R() * w, R() * h, 0, R() * w, R() * h, 20 + R() * 90); const v = R() < 0.5 ? 0 : 255; g.addColorStop(0, `rgba(${v},${v},${v},${0.03 + R() * 0.05})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    speckle(x, w, h, 9000, 0.25); speckle(x, w, h, 3000, 0.1, true);
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1;
    for (let i = 0; i < 7; i++) { x.beginPath(); let px = R() * w, py = R() * h; x.moveTo(px, py); for (let k = 0; k < 9; k++) { px += rr(-22, 22); py += rr(-22, 22); x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 0, w, 2); x.fillRect(0, 0, 2, h); // expansion joints
    for (let i = 0; i < stain; i++) { x.fillStyle = `rgba(${60 + R() * 30},4,6,${0.2 + R() * 0.3})`; x.beginPath(); x.ellipse(R() * w, R() * h, 6 + R() * 26, 4 + R() * 18, R() * 3, 0, 7); x.fill(); }
  }, [6, 6]),
  marble: () => tex(1024, 1024, (x, w, h) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const dark = (i + j) % 2; x.fillStyle = dark ? '#2b2622' : '#e8e2d6'; x.fillRect(i * 512, j * 512, 512, 512);
      x.strokeStyle = dark ? 'rgba(220,190,140,0.35)' : 'rgba(90,80,70,0.28)';
      for (let k = 0; k < 14; k++) { x.lineWidth = 0.5 + R() * 2.2; x.beginPath(); let px = i * 512 + R() * 512, py = j * 512; x.moveTo(px, py); for (let s = 0; s < 22; s++) { px += rr(-30, 30); py += 512 / 22; x.lineTo(px, py); } x.stroke(); }
    }
    x.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i <= 2; i++) { x.fillRect(i * 512 - 1, 0, 2, h); x.fillRect(0, i * 512 - 1, w, 2); }
  }, [6, 6]),
  carpet: () => tex(256, 256, (x, w, h) => {
    x.fillStyle = '#5a0f16'; x.fillRect(0, 0, w, h); speckle(x, w, h, 6000, 0.18);
    x.strokeStyle = '#b08a3c'; x.lineWidth = 3; x.strokeRect(14, 14, w - 28, h - 28);
    x.save(); x.translate(w / 2, h / 2); x.rotate(Math.PI / 4); x.strokeRect(-46, -46, 92, 92); x.fillStyle = 'rgba(176,138,60,0.6)'; x.fillRect(-12, -12, 24, 24); x.restore();
  }, [1, 6]),
  panel: (c1, c2) => tex(256, 256, (x, w, h) => { x.fillStyle = c1; x.fillRect(0, 0, w, h); x.fillStyle = c2; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, h); x.fillRect(0, h - 40, w, 3); speckle(x, w, h, 1500, 0.12); }, [4, 1]),
  brick: () => tex(512, 512, (x, w, h) => {
    x.fillStyle = '#231a17'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const ox = (r % 2) * 32; const v = 50 + R() * 30; x.fillStyle = `rgb(${v + 20},${v * 0.55},${v * 0.45})`; x.fillRect(c * 64 + ox + 2, r * 32 + 2, 60, 28); }
    speckle(x, w, h, 8000, 0.3);
    for (let i = 0; i < 18; i++) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = g; x.fillRect(R() * w, R() * h * 0.4, 4 + R() * 12, h); } // damp streaks
  }, [6, 1]),
  chain: () => tex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(190,195,200,1)'; x.lineWidth = 2.4;
    for (let i = -2; i < 6; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i * 32 + 128, 0); x.lineTo(i * 32, 128); x.stroke(); }
  }, [6, 2]),
  wood: () => tex(256, 256, (x, w, h) => {
    x.fillStyle = '#6a4a2a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(0,0,0,${0.1 + R() * 0.15})`; x.fillRect(0, i * 43, w, 3); }
    x.strokeStyle = 'rgba(40,24,10,0.35)'; for (let i = 0; i < 40; i++) { x.beginPath(); const y = R() * h; x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + rr(-6, 6), w * 0.6, y + rr(-6, 6), w, y); x.stroke(); }
    x.fillStyle = 'rgba(20,12,4,0.8)'; x.font = 'bold 34px sans-serif'; x.fillText('FRAGILE', 40, 150);
  }),
  sign: (text, color, w = 1024, h = 256, font = 'bold 150px Georgia, serif') => {
    const t = tex(w, h, (x) => { x.clearRect(0, 0, w, h); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(text, w / 2, h / 2 + 6); });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  },
};

// ---------------------------------------------------------------- poses (bones are reset by Human.update every frame)
export const EDDIE_FORE = { x: 0, y: 0, z: 0.9 };
export const POSE = {
  sit(B) {
    B.hips.position.y = 0.53;
    B.thighL.rotation.x = B.thighR.rotation.x = -1.52; B.thighL.rotation.z = 0.08; B.thighR.rotation.z = -0.08;
    B.shinL.rotation.x = B.shinR.rotation.x = 1.5;
    B.footL.rotation.x = B.footR.rotation.x = 0.02;
    B.spine.rotation.x = -0.12;
  },
  // Eddie: arms along the booth behind the girls' shoulders, hands hooked round them
  eddie(B, t) {
    POSE.sit(B);
    B.spine.rotation.x = -0.08;
    for (const [sd, s] of [['L', 1], ['R', -1]]) {
      B['upperArm' + sd].rotation.order = 'YXZ';
      B['upperArm' + sd].rotation.set(0, s * 0.42, s * 1.18); // out along the booth, swung back behind her shoulders
      B['foreArm' + sd].rotation.set(EDDIE_FORE.x, EDDIE_FORE.y * s, EDDIE_FORE.z * s); // hand hooks round her far shoulder
    }
    B.head.rotation.x = 0.18 + Math.sin(t * 0.6) * 0.03; B.head.rotation.y = Math.sin(t * 0.25) * 0.35;
  },
  // girl beside Eddie leans into him (side: +1 sits on his left, -1 on his right)
  lean(side) {
    return (B, t) => {
      POSE.sit(B);
      B.spine.rotation.z = side * 0.2; B.chest.rotation.z = side * 0.06; B.spine.rotation.y = side * 0.2;
      B.head.rotation.z = side * 0.25; B.head.rotation.y = side * 0.3 + Math.sin(t * 0.5 + side) * 0.08;
      const inner = side > 0 ? 'R' : 'L', outer = side > 0 ? 'L' : 'R', si = side > 0 ? -1 : 1;
      B['upperArm' + inner].rotation.order = 'YXZ'; B['upperArm' + inner].rotation.set(-0.5, 0, si * 0.16); // hand on his knee
      B['foreArm' + inner].rotation.x = -0.55;
      const sip = Math.max(0, Math.sin(t * 0.35 + side * 2)) ** 3;
      B['upperArm' + outer].rotation.set(-0.25 - sip * 0.35, 0, si * 0.2); B['foreArm' + outer].rotation.x = -0.95 - sip * 0.9; // drink in her lap, the odd sip
      B.thighL.rotation.y = B.thighR.rotation.y = -side * 0.12;
    };
  },
  dance(phase, style = 0) {
    return (B, t) => {
      const b = t * 2.07 * Math.PI * 2 + phase; // 124 bpm
      B.hips.position.y -= Math.abs(Math.sin(b / 2)) * 0.05;
      B.hips.rotation.y = Math.sin(b / 2) * 0.25; B.hips.rotation.z = Math.sin(b / 2) * 0.07;
      B.spine.rotation.z = Math.sin(b / 2 + 0.5) * 0.08; B.head.rotation.x = Math.max(0, Math.sin(b)) * 0.18;
      B.thighL.rotation.x = -Math.max(0, Math.sin(b / 2)) * 0.25; B.thighR.rotation.x = -Math.max(0, -Math.sin(b / 2)) * 0.25;
      B.shinL.rotation.x = -B.thighL.rotation.x * 1.4; B.shinR.rotation.x = -B.thighR.rotation.x * 1.4;
      for (const [sd, s] of [['L', 1], ['R', -1]]) {
        if (style === 0) { B['upperArm' + sd].rotation.set(-2.5 + Math.sin(b + s) * 0.35, 0, s * 0.35); B['foreArm' + sd].rotation.x = -0.5; }
        else if (style === 1) { B['upperArm' + sd].rotation.set(-0.6 + Math.sin(b / 2 + (s > 0 ? 0 : Math.PI)) * 0.5, 0, s * 0.3); B['foreArm' + sd].rotation.x = -1.6; }
        else { B['upperArm' + sd].rotation.set(-1.2 + Math.sin(b) * 0.25, 0, s * (0.6 + Math.sin(b / 2) * 0.4)); B['foreArm' + sd].rotation.x = -1.2; }
      }
    };
  },
  cheer(phase) {
    return (B, t) => {
      const k = 0.5 + 0.5 * Math.sin(t * 5.5 + phase);
      B['upperArmL'].rotation.set(-2.3 - k * 0.5, 0, 0.3); B['foreArmL'].rotation.x = -0.4 - k * 0.6;
      B['upperArmR'].rotation.set(-1.0 - (1 - k) * 1.2, 0, -0.3); B['foreArmR'].rotation.x = -1.4;
      B.hips.position.y -= k * 0.04; B.head.rotation.x = -0.15;
    };
  },
  bartend(B, t) { B.upperArmL.rotation.set(-0.7, 0, 0.1); B.foreArmL.rotation.x = -1.3; B.upperArmR.rotation.set(-0.5 + Math.sin(t * 3) * 0.3, 0, -0.1); B.foreArmR.rotation.x = -1.2 + Math.sin(t * 6) * 0.3; B.spine.rotation.x = 0.12; },
  dj(B, t) { const b = t * 2.07 * Math.PI * 2; B.head.rotation.x = 0.15 + Math.max(0, Math.sin(b)) * 0.2; B.upperArmL.rotation.set(-0.9, 0, 0.15); B.foreArmL.rotation.x = -0.9; B.upperArmR.rotation.set(-1.6 + (Math.sin(t * 0.7) > 0.6 ? -1.0 : 0), 0, -0.2); B.foreArmR.rotation.x = -0.6; B.spine.rotation.x = 0.15; B.hips.position.y -= Math.abs(Math.sin(b / 2)) * 0.03; },
  crossed(B) { B.upperArmL.rotation.set(-0.55, 0, 0.12); B.foreArmL.rotation.set(-1.75, 0.3, 0); B.upperArmR.rotation.set(-0.5, 0, -0.12); B.foreArmR.rotation.set(-1.8, -0.3, 0); },
  cower(B, t) { B.spine.rotation.x = 0.6; B.head.rotation.x = 0.4; B.hips.position.y -= 0.35; B.thighL.rotation.x = B.thighR.rotation.x = -1.2; B.shinL.rotation.x = B.shinR.rotation.x = 2.0; B.upperArmL.rotation.set(-2.2, 0, 0.6); B.upperArmR.rotation.set(-2.2, 0, -0.6); B.foreArmL.rotation.x = B.foreArmR.rotation.x = -1.8 + Math.sin(t * 20) * 0.05; },
};

// ---------------------------------------------------------------- room toolkit
const MAT = {};
function mats() {
  if (MAT.iron) return MAT;
  Object.assign(MAT, {
    iron: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.5, metalness: 0.75 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.28, metalness: 0.95 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.08, metalness: 1 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.25, metalness: 1 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.45 }),
    leather: new THREE.MeshPhysicalMaterial({ color: 0x4a0710, roughness: 0.38, sheen: 0.6, sheenColor: new THREE.Color(0xff6a7a), clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: 0x3a0a4a, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xb070ff) }),
    wood: new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.45 }),
    lightWood: new THREE.MeshStandardMaterial({ color: 0x7a5a36, roughness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, thickness: 0.05, transparent: true, opacity: 0.5 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xd9d0bd, roughness: 0.6 }),
    plant: new THREE.MeshStandardMaterial({ color: 0x23421f, roughness: 0.8 }),
    pot: new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.5, metalness: 0.2 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.85, metalness: 0.4 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.55, metalness: 0.6 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd6a312, roughness: 0.5, metalness: 0.2 }),
    sofa: new THREE.MeshPhysicalMaterial({ color: 0x2a3a34, roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color(0x7ab09a) }),
  });
  MAT.glow = (c, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  return MAT;
}

class Room {
  constructor(game, cx, cz, w, d, name) {
    this.g = game; this.cx = cx; this.cz = cz; this.w = w; this.d = d; this.name = name;
    this.root = new THREE.Group(); game.scene.add(this.root);
    this.actors = []; this.anim = []; this.built = false;
    mats();
  }
  X(x) { return this.cx + x; } Z(z) { return this.cz + z; }
  add(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; this.root.add(m); return m; }
  box(w, h, d, mat, x, y, z, o = {}) {
    const m = this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), o.cast !== false);
    m.position.set(this.X(x), y, this.Z(z)); if (o.ry) m.rotation.y = o.ry;
    if (o.collide) this.collider(x, z, o.ry && Math.abs(Math.sin(o.ry)) > 0.7 ? d : w, o.ry && Math.abs(Math.sin(o.ry)) > 0.7 ? w : d, o.h ?? y + h / 2);
    return m;
  }
  cyl(r0, r1, h, mat, x, y, z, seg = 16, o = {}) {
    const m = this.add(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat), o.cast !== false); m.position.set(this.X(x), y, this.Z(z));
    if (o.collide) this.g.city.circles.push({ x: this.X(x), z: this.Z(z), r: Math.max(r0, r1) + 0.05 });
    return m;
  }
  collider(x, z, w, d, h = 2.9) { const c = { minX: this.X(x) - w / 2, maxX: this.X(x) + w / 2, minZ: this.Z(z) - d / 2, maxZ: this.Z(z) + d / 2, h: Math.min(h, 2.9) }; this.g.city.colliders.push(c); return c; }
  removeCollider(c) { const L = this.g.city.colliders; const i = L.indexOf(c); if (i >= 0) L.splice(i, 1); }
  light(x, y, z, color, intensity, dist, flicker) { this.g.city.lights.push({ x: this.X(x), y, z: this.Z(z), color: new THREE.Color(color), intensity, dist, flicker }); }
  floor(mat) { const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.d), mat), false); m.rotation.x = -Math.PI / 2; m.position.set(this.cx, 0.001, this.cz); return m; }
  walls(mat, h = 2.8, door = 3) {
    const { w, d } = this, t = 0.5;
    this.box(w + t * 2, h, t, mat, 0, h / 2, -d / 2 - t / 2, { collide: true });
    this.box(t, h, d, mat, -w / 2 - t / 2, h / 2, 0, { collide: true });
    this.box(t, h, d, mat, w / 2 + t / 2, h / 2, 0, { collide: true });
    const sw = (w - door) / 2; // south wall with the entrance
    this.box(sw + t, h, t, mat, -w / 2 - t / 2 + (sw + t) / 2, h / 2, d / 2 + t / 2, { collide: true });
    this.box(sw + t, h, t, mat, w / 2 + t / 2 - (sw + t) / 2, h / 2, d / 2 + t / 2, { collide: true });
    this.doorCol = this.collider(0, d / 2 + t / 2, door, t); // the way out is "closed" by the exit marker instead
    const back = this.add(new THREE.Mesh(new THREE.PlaneGeometry(door, h), MAT.black), false); back.position.set(this.cx, h / 2, this.cz + d / 2 + t);
    back.rotation.y = Math.PI;
  }
  plant(x, z, s = 1) {
    this.cyl(0.32 * s, 0.24 * s, 0.6 * s, MAT.pot, x, 0.3 * s, z, 14, { collide: true });
    for (let i = 0; i < 7; i++) { const l = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 10, 8), MAT.plant)); l.scale.set(1, 1.6, 0.35); l.position.set(this.X(x) + rr(-0.25, 0.25) * s, (0.8 + R() * 0.6) * s, this.Z(z) + rr(-0.25, 0.25) * s); l.rotation.set(rr(-0.5, 0.5), R() * 6, rr(-0.5, 0.5)); }
  }
  // put a non-combat character in the room with a fixed pose
  npc(type, x, z, yaw, data = {}, pose = null, extra = {}) {
    const p = typeof type === 'string' ? look(type, R, extra) : type;
    const a = new Actor(this.g, p, { x: this.X(x), z: this.Z(z), team: 'civ', name: data.name || '', data: { stay: 'still', ...data } });
    a.y = extra.y || 0; a.sitYaw = yaw; a.aimYaw = yaw; a.h.legsYaw = yaw; a.h.poseFn = pose; a.room = this;
    a.brain = roomBrain; this.g.actors.push(a); this.actors.push(a); return a;
  }
  foe(x, z, weapon, opts = {}) {
    const e = this.g.spawnEnemy(this.X(x), this.Z(z), weapon, opts); e.sight = 40; e.alert = !opts.calm; e.lastSeen = new THREE.Vector2(this.g.player.x, this.g.player.z);
    this.actors.push(e); return e;
  }
  clear() { for (const a of this.actors) if (this.g.actors.includes(a)) this.g.removeActor(a); this.actors = []; this.cp = null; }
  drop(a) { if (this.g.actors.includes(a)) this.g.removeActor(a); const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); }
  // ---- checkpoints: a fixed spot in the level, plus Alex's guns and ammo exactly as they were when he got there
  setCheckpoint(lx, lz, state = {}, label = '') {
    const g = this.g;
    this.cp = { lx, lz, state, label, inv: JSON.parse(JSON.stringify(g.inv)), weapon: g.player.weapon };
    if (label) g.ui.feed('Checkpoint · ' + label, '#7affaa');
  }
  // Alex died in here. With a checkpoint, the room clears its living foes, puts him back at the checkpoint
  // with that ammo, and resetTo() rebuilds whatever he was fighting (the wave he failed, the boss...).
  onPlayerDown(cause) {
    if (!this.cp) return false;
    const g = this.g, cp = this.cp;
    g.dieThen(cause, 'Back to the checkpoint' + (cp.label ? ': <b>' + cp.label + '</b>' : '') + '\nGuns and ammo as you had them there', () => {
      if (g.interior !== this) return;
      for (const a of this.actors.slice()) if (a.team === 'enemy' && !a.dead) this.drop(a);
      g.respawnAt(this.X(cp.lx), this.Z(cp.lz), cp.inv, cp.weapon);
      this.resetTo?.(cp.state);
    });
    return true;
  }
  update() {}
}

// stationary characters: keep their pose, face Alex while he talks to them
function roomBrain(a, dt) {
  if (a.talking && !a.h.poseFn?.seated) { const f = Math.atan2(a.game.player.x - a.x, a.game.player.z - a.z); a.aimYaw += wrap(f - a.aimYaw) * Math.min(1, dt * 5); }
  else a.aimYaw += wrap(a.sitYaw - a.aimYaw) * Math.min(1, dt * 3);
  a.h.legsYaw = a.h.poseFn?.seated ? a.sitYaw : a.aimYaw; a.vx = a.vz = 0;
  a.h.object.position.set(a.x, a.y, a.z);
  a.h.update(dt, { aimYaw: a.aimYaw });
}
const seated = (fn) => { fn.seated = true; return fn; };

// ================================================================ CLUB NEON
class Club extends Room {
  constructor(g) { super(g, 1200, 0, 30, 24, 'CLUB NEON'); this.music = 'club'; Object.assign(this, { fog: 0x0c0614, fogD: 0.008, hemi: 0x3a2050, hemiI: 1.6, moon: 0.12, exposure: 1.35, bloom: 0.6, env: 0.45 }); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshPhysicalMaterial({ map: TX.clubFloor(), roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.1, color: 0xd8d0e0 }));
    this.walls(new THREE.MeshStandardMaterial({ map: TX.panel('#100c16', '#1c1424'), roughness: 0.6 }), 3.0);
    // neon strips round the walls
    const strip = (x, z, len, rot, c) => { const m = this.add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), M.glow(c, 1.6)), false); m.position.set(this.X(x), 2.55, this.Z(z)); m.rotation.y = rot; };
    strip(0, -11.94, 29.6, 0, 0xff2bd6); strip(-14.94, 0, 23.6, Math.PI / 2, 0x2bd9ff); strip(14.94, 0, 23.6, Math.PI / 2, 0x2bd9ff);
    strip(-8.5, 11.94, 12.5, 0, 0xff2bd6); strip(8.5, 11.94, 12.5, 0, 0xff2bd6);
    const neon = this.add(new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: TX.sign('Club Neon', '#ff4fd8', 1024, 256, 'italic bold 170px "Brush Script MT", cursive'), transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) })), false);
    neon.position.set(this.X(0), 2.15, this.Z(-11.7));
    // ---- DJ booth (north)
    this.box(9, 0.5, 3.2, M.black, 0, 0.25, -10.2, { collide: true, h: 0.5 });
    this.box(4.4, 1.15, 0.9, new THREE.MeshPhysicalMaterial({ color: 0x15151a, roughness: 0.2, clearcoat: 1 }), 0, 1.07, -9.1, { collide: true });
    const front = this.add(new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.8), M.glow(0x7b2bff, 1.6)), false); front.position.set(this.X(0), 1.0, this.Z(-8.64));
    for (const sx of [-1.1, 1.1]) { const deck = this.cyl(0.36, 0.36, 0.05, M.black, sx, 1.67, -9.1, 28); this.anim.push((t) => (deck.rotation.y = t * 3.5 * (sx > 0 ? 1 : 1.03))); const lbl = this.cyl(0.11, 0.11, 0.055, M.glow(0xff3c8c, 1), sx, 1.68, -9.1, 16); this.anim.push((t) => (lbl.rotation.y = t * 3.5)); }
    this.box(0.9, 0.06, 0.55, M.glow(0x22ffaa, 0.6), 0, 1.67, -9.1);
    for (const sx of [-6.3, 6.3]) { // speaker stacks
      for (let k = 0; k < 2; k++) {
        this.box(1.5, 1.4, 1.1, M.black, sx, 0.7 + k * 1.42, -10.6, { collide: k === 0 });
        for (const [cy, r] of [[0.38, 0.4], [-0.32, 0.18]]) { const cone = this.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.55, 0.12, 24), M.iron)); cone.rotation.x = Math.PI / 2; cone.position.set(this.X(sx), 0.7 + k * 1.42 + cy, this.Z(-10.02)); this.anim.push((t) => (cone.position.z = this.Z(-10.02) + Math.max(0, Math.sin(t * 13)) * 0.012)); }
      }
    }
    // ---- dance floor: LED tiles that chase the beat
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.05, 0.94), new THREE.MeshBasicMaterial({ toneMapped: false }), 80);
    const dm = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) { dm.position.set(this.X(-3.5 + i), 0.03, this.Z(-4.5 + j)); dm.updateMatrix(); tiles.setMatrixAt(k++, dm.matrix); }
    tiles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(240), 3); this.root.add(tiles);
    const col = new THREE.Color();
    this.anim.push((t) => {
      const beat = t * 124 / 60, bar = Math.floor(beat / 4) % 4, hot = this.drop > t ? 1.8 : 1;
      for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
        const idx = i * 8 + j; let v;
        if (bar === 0) v = (Math.floor(beat) + i + j) % 3 === 0;
        else if (bar === 1) v = Math.abs(Math.hypot(i - 4.5, j - 3.5) - (beat * 2 % 7)) < 0.9;
        else if (bar === 2) v = (i + Math.floor(beat * 2)) % 4 === 0;
        else v = Math.sin(i * 1.7 + j * 2.3 + Math.floor(beat) * 1.3) > 0.4;
        col.setHSL(((i + j) * 0.04 + beat * 0.03) % 1, 1, v ? 0.5 : 0.05).multiplyScalar((v ? 0.9 : 0.5) * hot);
        tiles.setColorAt(idx, col);
      }
      tiles.instanceColor.needsUpdate = true;
    });
    // mirror ball + sweeping beams from a truss
    for (const z of [-6, 3]) this.box(14, 0.18, 0.18, M.iron, 1, 4.2, z);
    for (const x of [-6, 8]) this.box(0.18, 0.18, 9, M.iron, x, 4.2, -1.5);
    const ball = this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, flatShading: true })));
    ball.position.set(this.X(1.5), 3.7, this.Z(-0.5)); this.anim.push((t) => (ball.rotation.y = t * 0.6));
    this.cyl(0.01, 0.01, 0.5, M.iron, 1.5, 4.15, -0.5, 4);
    const sparkTex = TX.sign('●', '#ffffff', 64, 64, 'bold 40px sans-serif');
    const sparks = new THREE.Group(); this.root.add(sparks); sparks.position.set(this.X(1.5), 0.06, this.Z(-0.5));
    for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: sparkTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.8) })); s.rotation.x = -Math.PI / 2; const a = R() * 6.28, r = 2 + R() * 9; s.position.set(Math.cos(a) * r, R() * 0.01, Math.sin(a) * r); sparks.add(s); }
    this.anim.push((t) => (sparks.rotation.y = t * 0.6));
    const beamMat = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.35), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beamGeo = new THREE.CylinderGeometry(0.04, 1.3, 5.5, 20, 1, true); beamGeo.translate(0, -2.75, 0);
    let beamVis = 1; this.anim.push(() => { beamVis = THREE.MathUtils.clamp((7 - this.g.camera.position.y) / 4, 0.15, 1); });
    [[-5, -6, 0xff2bd6], [7, -6, 0x2bd9ff], [-5, 3, 0x7b2bff], [7, 3, 0xffd23a]].forEach(([x, z, c], i) => {
      const piv = new THREE.Group(); piv.position.set(this.X(x), 4.1, this.Z(z)); this.root.add(piv);
      const b = new THREE.Mesh(beamGeo, beamMat(c)); piv.add(b);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.3, 12), M.black); piv.add(head);
      // a real moving-head spot rides each beam so the floor, crowd and walls actually catch the light
      const sp = new THREE.SpotLight(c, 55, 18, 0.4, 0.6, 1.5); sp.position.copy(piv.position); this.root.add(sp, sp.target);
      const dir = new THREE.Vector3(), hue = new THREE.Color(c).getHSL({});
      this.anim.push((t) => {
        piv.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.55; piv.rotation.x = Math.cos(t * 0.7 + i) * 0.45;
        const beat = t * 124 / 60, pulse = Math.max(0, Math.sin(t * 13 + i));
        b.material.opacity = (0.05 + 0.05 * pulse) * beamVis;
        piv.updateMatrixWorld(); dir.set(0, -1, 0).applyQuaternion(piv.quaternion); sp.target.position.copy(piv.position).addScaledVector(dir, 6);
        const h = (hue.h + Math.floor(beat / 8) * 0.18) % 1; sp.color.setHSL(h, 1, 0.55); b.material.color.setHSL(h, 1, 0.5).multiplyScalar(0.3);
        sp.intensity = (this.drop > t ? 110 : 55) * (0.75 + 0.25 * pulse);
      });
    });
    // two warm-white wash spots on the dance floor so faces read between sweeps
    for (const x of [-2, 5]) { const w = new THREE.SpotLight(0xffd6f0, 30, 12, 0.75, 0.8, 1.5); w.position.set(this.X(x), 4.1, this.Z(-0.5)); w.target.position.set(this.X(x * 0.6), 0, this.Z(-0.5)); this.root.add(w, w.target); }
    // uplighters: coloured wash fading up every wall, cans on the floor
    const washTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const washes = [];
    const wash = (x, z, rot, c, ph) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.9), new THREE.MeshBasicMaterial({ map: washTex, color: new THREE.Color(c).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.position.set(this.X(x), 1.45, this.Z(z)); m.rotation.y = rot; this.add(m, false); washes.push([m, new THREE.Color(c), ph]);
      const can = this.cyl(0.11, 0.13, 0.16, MAT.black, x + Math.sin(rot) * 0.25, 0.08, z + Math.cos(rot) * 0.25, 12); void can;
    };
    for (let i = 0; i < 6; i++) wash(-12.5 + i * 5, -11.68, 0, i % 2 ? 0x2b8cff : 0xff2bb0, i * 0.7);
    for (let i = 0; i < 4; i++) { wash(-14.68, -8.5 + i * 5.6, Math.PI / 2, i % 2 ? 0x8a2bff : 0x2bd9ff, i); wash(14.68, -8.5 + i * 5.6, -Math.PI / 2, i % 2 ? 0xff2b6a : 0x8a2bff, i + 2); }
    for (const x of [-11, -5, 5, 11]) wash(x, 11.68, Math.PI, x < 0 ? 0xff2bb0 : 0x2b8cff, x);
    this.anim.push((t) => { const beat = t * 124 / 60, k = 0.7 + 0.3 * Math.max(0, Math.cos(beat * Math.PI * 2)); for (const [m, c, ph] of washes) m.material.color.copy(c).multiplyScalar(0.5 * k * (0.8 + 0.2 * Math.sin(t * 0.8 + ph))); });
    // room ambience drifts magenta -> violet -> blue with the music (read by updateDay)
    const amb = new THREE.Color();
    this.anim.push((t) => { amb.setHSL(0.78 + Math.sin(t * 0.12) * 0.1, 0.55, 0.32); this.hemi = amb.getHex(); });
    // ---- bar (west)
    const barTop = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.1, clearcoat: 1, metalness: 0.3 });
    this.box(1.0, 1.05, 12, M.wood, -12.1, 0.52, -1.5, { collide: true });
    this.box(1.25, 0.07, 12.2, barTop, -12.1, 1.08, -1.5);
    const barGlow = this.add(new THREE.Mesh(new THREE.PlaneGeometry(12, 0.05), M.glow(0xff9a3a, 2.5)), false); barGlow.position.set(this.X(-11.58), 0.12, this.Z(-1.5)); barGlow.rotation.y = Math.PI / 2;
    this.box(0.5, 2.2, 12, M.black, -14.6, 1.1, -1.5);
    for (const y of [1.25, 1.8]) {
      this.box(0.45, 0.04, 11.6, M.glass, -14.3, y, -1.5);
      const sh = this.add(new THREE.Mesh(new THREE.PlaneGeometry(11.6, 0.5), M.glow(0xffb070, 0.6)), false); sh.position.set(this.X(-14.34), y + 0.26, this.Z(-1.5)); sh.rotation.y = Math.PI / 2;
      const bt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.05, transmission: 0.6, thickness: 0.1, transparent: true }), 34);
      const cc = new THREE.Color(); for (let i = 0; i < 34; i++) { dm.position.set(this.X(-14.3 + rr(-0.1, 0.1)), y + 0.18, this.Z(-7.1 + i * 0.34)); dm.updateMatrix(); bt.setMatrixAt(i, dm.matrix); bt.setColorAt(i, cc.setHSL([0.08, 0.33, 0.0, 0.55, 0.12][i % 5], 0.7, 0.3)); }
      this.add(bt);
    }
    for (let i = 0; i < 6; i++) { this.cyl(0.22, 0.22, 0.06, M.leather, -10.9, 0.78, -6.5 + i * 2, 20, { collide: true }); this.cyl(0.04, 0.04, 0.75, M.chrome, -10.9, 0.38, -6.5 + i * 2, 8); }
    this.light(-12.5, 2.4, -4, 0xff9a40, 7, 9); this.light(-12.5, 2.4, 2, 0xff9a40, 6, 9);
    // ---- VIP booth (north-east): dim, red leather, candle-lit
    this.box(6.6, 1.2, 0.4, M.leather, 11, 0.6, -11.5);
    this.box(6.2, 0.45, 0.95, M.leather, 11, 0.23, -10.75);
    for (const sx of [7.9, 14.1]) { this.box(0.4, 0.75, 3.4, M.leather, sx, 0.38, -9.6); this.box(0.35, 0.45, 2.6, M.leather, sx + (sx < 10 ? 0.45 : -0.45), 0.23, -9.3); }
    this.collider(11, -10.7, 6.8, 2.4, 1.2);
    this.cyl(0.85, 0.85, 0.06, new THREE.MeshPhysicalMaterial({ color: 0x0c0c0c, roughness: 0.05, clearcoat: 1 }), 11, 0.72, -8.4, 32, { collide: true });
    this.cyl(0.09, 0.3, 0.7, M.gold, 11, 0.35, -8.4, 12);
    const bucket = this.cyl(0.13, 0.11, 0.24, M.chrome, 11.4, 0.87, -8.2, 16);
    const bottle = this.cyl(0.04, 0.05, 0.38, new THREE.MeshStandardMaterial({ color: 0x0a2a14, roughness: 0.1 }), 11.4, 1.02, -8.2, 10); bottle.rotation.z = 0.25;
    for (const [gx, gz] of [[10.5, -8.0], [10.8, -8.7], [11.6, -8.75]]) { this.cyl(0.035, 0.02, 0.16, M.glass, gx, 0.84, gz, 10); }
    const candle = this.cyl(0.04, 0.04, 0.08, M.glow(0xffc070, 0.6), 10.7, 0.79, -8.35, 10);
    const flame = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M.glow(0xffa040, 5)), false); flame.scale.y = 2; flame.position.set(this.X(10.7), 0.87, this.Z(-8.35));
    this.anim.push((t) => (flame.scale.y = 1.8 + Math.sin(t * 23) * 0.3));
    this.light(10.7, 1.1, -8.4, 0xff8a3a, 2.5, 5, false);
    // neon dressing: tufted back panel framed by a pink tube arch, VIP script, cyan underglow, glowing table ring
    const tuft = new THREE.MeshPhysicalMaterial({ color: 0x2a0612, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0xff6090), clearcoat: 0.3 });
    this.box(6.4, 1.9, 0.08, tuft, 11, 1.95, -11.72);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) this.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.gold), false).position.set(this.X(8.2 + i * 0.7), 1.3 + j * 0.6, this.Z(-11.67));
    const tube = (pts, c, r = 0.025) => this.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(this.X(x), y, this.Z(z)))), 64, r, 8), M.glow(c, 1.5)), false);
    const arch = []; for (let i = 0; i <= 24; i++) { const a2 = Math.PI * i / 24; arch.push([11 - Math.cos(a2) * 3.1, 1.25 + Math.sin(a2) * 1.55, -11.62]); }
    tube([[7.9, 0.5, -11.62], ...arch, [14.1, 0.5, -11.62]], 0xff2bb0);
    const vip = this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshBasicMaterial({ map: TX.sign('VIP', '#4ff0ff', 512, 192, 'italic bold 150px "Brush Script MT", cursive'), transparent: true, toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1) })), false);
    vip.position.set(this.X(11), 2.55, this.Z(-11.6));
    this.anim.push((t) => { vip.material.opacity = Math.sin(t * 13) > 0.97 && Math.sin(t * 0.7) > 0.6 ? 0.25 : 1; });
    // light it like a music video: pink key from the front, cyan rim from behind, warm candle under the faces
    this.light(11, 2.1, -8.2, 0xff6ab8, 4.5, 6);
    this.light(11, 2.3, -11.3, 0x30d8ff, 2.5, 4);

    // velvet rope fencing the VIP corner
    for (let i = 0; i < 4; i++) { this.cyl(0.05, 0.08, 0.95, M.gold, 7.2, 0.48, -4.2 - i * 1.6, 10, { collide: true }); if (i < 3) { const rope = this.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(this.X(7.2), 0.88, this.Z(-4.2 - i * 1.6)), new THREE.Vector3(this.X(7.2), 0.62, this.Z(-5.0 - i * 1.6)), new THREE.Vector3(this.X(7.2), 0.88, this.Z(-5.8 - i * 1.6))), 12, 0.03, 6), M.velvet)); } }
    // lounge tables south-east
    for (const [x, z] of [[9, 4], [12, 7], [9, 8.5]]) { this.cyl(0.5, 0.5, 0.04, M.black, x, 1.05, z, 24, { collide: true }); this.cyl(0.05, 0.05, 1.05, M.chrome, x, 0.52, z, 8); const gl = this.cyl(0.14, 0.14, 0.02, M.glow(0x33e6ff, 0.8), x, 1.08, z, 16); }
    this.light(1.5, 3.5, -0.5, 0xff2bd6, 9, 12); this.light(-4, 3, 4, 0x2bd9ff, 6, 10); this.light(0, 2.8, -10, 0x7b2bff, 8, 9); this.light(0, 2.6, 9.5, 0xff4060, 4, 7);
  }
  enter() {
    const g = this.g, M = this;
    // the cast, after the original Club Neon
    M.npc('worker', 0, -10.1, 0, { name: 'DJ Pulse', club: 'dj', line: "Welcome to Club Neon! I'm spinning the hottest tracks tonight. The bass is pumping and the crowd is loving it! Want me to drop something for you?" }, POSE.dj, { y: 0.5, hairStyle: 'cap', hatColor: 0x111111, top: 'hoodie', topColor: 0x2a1a3a, glasses: true }).y = 0.5;
    M.npc('businessman', -13.3, -2.2, Math.PI / 2, { name: 'Bartender Mike', club: 'bar', line: 'What can I get you tonight? We\'ve got the best cocktails in the city! First drink is on the house for VIP guests like yourself.' }, POSE.bartend, { top: 'suit', topColor: 0x0e0e0e, top2: 0xffffff, tie: 0x8a1020, hairStyle: 'short' });
    M.npc('swat', -1.8, 10.4, Math.PI, { name: 'Big Tony', club: 'bouncer', line: 'Keep it cool in here, alright? No trouble on my watch. But you seem like good people - enjoy the party!' }, POSE.crossed, { hairStyle: 'bald', top: 'tshirt', topColor: 0x0b0b0b, pants: 'slacks', pantsColor: 0x0b0b0b, glasses: false, build: 1.32, gloves: 0 });
    M.npc('swat', 6.5, -2.6, -Math.PI / 2, { name: 'Security Sam', club: 'bouncer', line: "VIP section is over there if you're looking to meet some special people. Just keep things classy, you know?" }, POSE.crossed, { hairStyle: 'buzz', top: 'jacket', topColor: 0x0b0b0b, top2: 0x0b0b0b, pants: 'slacks', pantsColor: 0x0b0b0b, glasses: true, build: 1.22, gloves: 0 });
    // Eddie's booth: Candy on his left, Roxy on his right, his arms round them both
    M.eddie = M.npc('dealer', 11, -10.55, 0, { name: 'Shady Eddie', sells: 'drugs', id: 'eddie', line: "Psst... looking for something to enhance your night? I've got the good stuff - pills, powder, whatever you need to take this party to the next level. First taste is free, my friend..." }, seated(POSE.eddie), { top: 'jacket', topColor: 0x3a0e1e, top2: 0x111111, glasses: true, skin: 0xb9805a, hairStyle: 'short', beard: 0.5 });
    M.candy = M.npc('lady', 10.15, -10.5, 0.12, { name: 'Candy', club: 'booth', line: "Eddie's buying tonight. Isn't that right, baby? You want something, you ask him nicely." }, seated(POSE.lean(-1)), { hairStyle: 'long', hair: 0xd8b060, top: 'dress', topColor: 0xc01850 });
    M.roxy = M.npc('lady', 11.85, -10.5, -0.12, { name: 'Roxy', club: 'booth', line: "You a friend of Eddie's? Any friend of Eddie's is a friend of ours. Sit down, have a drink." }, seated(POSE.lean(1)), { hairStyle: 'long', hair: 0x140c08, top: 'dress', topColor: 0x101010 });
    // bling: Eddie's gold rope chain + rings, the girls' earrings and pendants
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc95a, metalness: 1, roughness: 0.18, clearcoat: 1 });
    const silver = new THREE.MeshPhysicalMaterial({ color: 0xe8eef8, metalness: 1, roughness: 0.12 });
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 32), gold); chain.rotation.x = Math.PI / 2 + 0.5; chain.position.set(0, 0.0, 0.035); chain.scale.set(1.15, 1, 1);
    const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 16), gold); medal.rotation.x = Math.PI / 2; medal.position.set(0, -0.09, 0.105);
    M.eddie.h.bones.neck.add(chain, medal);
    for (const sd of ['L', 'R']) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.004, 6, 12), gold); rg.position.set(0, -0.06, 0); M.eddie.h.bones['hand' + sd].add(rg); }
    for (const [girl, mat] of [[M.candy, gold], [M.roxy, silver]]) {
      for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat); e.position.set(sx * 0.072, 0.02, 0.0); e.scale.y = 1.8; girl.h.bones.head.add(e); }
      const pend = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.003, 4, 24), mat); pend.rotation.x = Math.PI / 2 + 0.6; pend.position.set(0, -0.01, 0.03); girl.h.bones.neck.add(pend);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.012), MAT.glow(girl === M.candy ? 0xff3a8a : 0x3ad8ff, 2)); gem.position.set(0, -0.065, 0.075); girl.h.bones.neck.add(gem);
    }
    // dance floor: Sophia, Isabella, Maya (friendship) + dancers Alex D, Jordan, Zoe + crowd
    const girls = [['Sophia', 0.3, -2.2, "Hey there! I love this song! Want to dance with me? I come here every weekend - the music is amazing and the people are so fun!", 0x8a1a5a, 0x6b4a2a],
      ['Isabella', 3.2, 1.4, "This place has such great energy! I'm here with my friends celebrating. You seem really cool - want to join us?", 0x1a4a8a, 0x111111],
      ['Maya', -2.4, 1.0, "I love meeting new people here! The nightlife scene is incredible. Are you new to Club Neon?", 0x5a1a8a, 0xc9a35a]];
    for (const [name, x, z, line, c, hair] of girls) M.npc('lady', x, z, rr(-3, 3), { name, club: 'girl', line }, POSE.dance(R() * 6, Math.floor(R() * 3)), { hairStyle: 'long', top: 'dress', topColor: c, hair });
    for (const [name, x, z] of [['Alex D', 4.5, -3.2], ['Jordan', -1, 3.2], ['Zoe', 1.8, -4.1]]) M.npc(name === 'Zoe' ? 'lady' : 'clubber', x, z, rr(-3, 3), { name, club: 'dancer', line: ['This DJ is unreal tonight!', 'Can\'t talk - this is my song!', 'Watch this move!'][Math.floor(R() * 3)] }, POSE.dance(R() * 6, Math.floor(R() * 3)));
    for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = 2 + R() * 3.5; M.npc(R() < 0.5 ? 'lady' : 'clubber', 1 + Math.cos(a) * r * 1.2, -0.5 + Math.sin(a) * r, rr(-3, 3), { club: 'crowd' }, POSE.dance(R() * 6, Math.floor(R() * 3)), R() < 0.5 ? { top: 'dress', topColor: [0x8a1a3a, 0x111111, 0x1a5a6a, 0xc0c0c0][i % 4] } : {}); }
    for (const [x, z] of [[-10.9, -4.5], [-10.9, 1.5]]) M.npc(R() < 0.5 ? 'lady' : 'businessman', x, z, -Math.PI / 2, { club: 'crowd' }, seated(POSE.sit)).y = 0.32;
    this.drinks = 0; this.angry = false;
  }
  // custom dialog for club staff and guests; returns null to fall through to the default
  talk(a, C) {
    const g = this.g, opts = [];
    if (C.club === 'bar') {
      let line = this.drinks === 0 ? C.line : g.drunk > 0.5 ? "Whoa there, buddy! You've had quite a few drinks tonight. Maybe slow down a bit? Or... want another round?" : "How's the drink? Ready for another?";
      const pour = (price, name) => () => { if (price === 0 || g.pay(price)) { this.drinks++; g.drink(); g.closeModal(); g.ui.feed(name, '#ffd23a'); if (this.drinks === 3) g.ui.banner('YOU ARE DRUNK', 'The room is starting to spin', '#e8a33a'); if (this.drinks >= 6) this.throwOut(); } };
      opts.push([this.drinks === 0 ? 'HOUSE COCKTAIL (FREE)' : 'COCKTAIL · $15', pour(this.drinks === 0 ? 0 : 15, 'Neon Sour')], ['WHISKEY · $20', pour(20, 'Whiskey, neat')], ['NOTHING', () => g.closeModal()]);
      return { line, opts };
    }
    if (C.club === 'dj') {
      opts.push(['DROP THE BASS · $25', () => { if (g.pay(25)) { this.drop = g.time + 10; g.audio.cheer(a.x, a.z, 1.4); g.closeModal(); g.ui.feed('DJ Pulse drops the bass', '#ff4fd8'); for (const x of this.actors) if (x.data?.club === 'crowd' || x.data?.club === 'girl') g.ui.floatText('♪', x.x, 2.3, x.z, '#ff8ae0'); } }], ['LATER', () => g.closeModal()]);
      return { line: C.line, opts };
    }
    if (C.club === 'girl') {
      a.friend = a.friend || 0;
      const hearts = '♥'.repeat(Math.min(5, Math.floor(a.friend / 20) + (a.friend > 0 ? 1 : 0)));
      let line = a.friend >= 100 ? 'Hey you! 💋 That kiss was absolutely magical! Stay with me tonight?' : a.friend >= 60 ? "You're actually really fun, you know that? Don't disappear on me." : a.friend > 0 ? "Back for more? I like that." : C.line;
      const up = (n, msg) => () => { a.friend = Math.min(100, a.friend + n); g.ui.floatText('♥ +' + n, a.x, 2.2, a.z, '#ff7ab0'); g.closeModal(); g.ui.feed(msg, '#ff7ab0'); if (a.friend >= 100 && !a.kissed) { a.kissed = true; g.ui.banner(C.name.toUpperCase() + ' 💋', 'You made a real friend at Club Neon', '#ff5aa8'); if (g.activeMission?.id === 'nightclub') setTimeout(() => g.completeMission('nightclub', 300, 'CLUB NEON', 'VIP STATUS EARNED'), 1500); } };
      if (a.friend < 100) opts.push(['DANCE WITH HER', up(25, 'You dance with ' + C.name)], ['BUY HER A DRINK · $15', () => { if (g.pay(15)) up(35, 'You buy ' + C.name + ' a drink')(); }]);
      if (!a.complimented && a.friend < 100) opts.push(['COMPLIMENT HER', () => { a.complimented = true; up(15, C.name + ' smiles')(); }]);
      opts.push(['SEE YOU AROUND', () => g.closeModal()]);
      return { line: (hearts ? hearts + '  ' : '') + line, opts };
    }
    if (C.club === 'bouncer' && this.drinks >= 4) return { line: "You're pushing it, pal. One more and you're out on your ear.", opts: [['ALRIGHT, ALRIGHT', () => g.closeModal()]] };
    return null;
  }
  throwOut() {
    if (this.angry) return; this.angry = true; const g = this.g;
    g.ui.banner('BOUNCERS', "You've had too many. They're coming for you.", '#ff3b3b');
    for (const a of this.actors) if (a.data?.club === 'bouncer') { a.team = 'enemy'; a.weapon = 'fists'; a.h.poseFn = null; a.brain = g.shooterBrain; a.alert = true; a.sight = 40; a.hp = a.maxHp = 220; a.lastSeen = new THREE.Vector2(g.player.x, g.player.z); a.speedMul = 1.1; a.home.set(a.x, a.z); a.wander.set(a.x, a.z); }
    for (const a of this.actors) if (a.data?.club === 'crowd' || a.data?.club === 'dancer') a.h.poseFn = POSE.cower;
  }
  update(dt, t) { for (const f of this.anim) f(t); }
}

// ================================================================ FIGHT CLUB
class FightClub extends Room {
  constructor(g) { super(g, 1200, 120, 26, 26, 'FIGHT CLUB'); this.music = 'rock'; Object.assign(this, { fog: 0x0a0706, fogD: 0.01, hemi: 0x3a2c22, hemiI: 0.85, moon: 0.05, exposure: 1.45, bloom: 0.8, env: 0.25 }); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshStandardMaterial({ map: TX.concrete(40), roughness: 0.85 }));
    this.walls(new THREE.MeshStandardMaterial({ map: TX.brick(), roughness: 0.9 }), 3.2);
    // the cage: 12 x 12, chain link on steel posts, gate on the south side
    const S = 6, chain = new THREE.MeshStandardMaterial({ map: TX.chain(), alphaTest: 0.4, transparent: false, side: THREE.DoubleSide, metalness: 0.8, roughness: 0.4 });
    for (const [x, z, ry] of [[0, -S, 0], [-S, 0, Math.PI / 2], [S, 0, Math.PI / 2], [-S / 2 - 0.9, S, 0], [S / 2 + 0.9, S, 0]]) {
      const len = Math.abs(x) === S / 2 + 0.9 ? S - 1.8 : S * 2;
      const p = this.add(new THREE.Mesh(new THREE.PlaneGeometry(len, 2.3), chain), false); p.position.set(this.X(x), 1.2, this.Z(z)); p.rotation.y = ry; p.material.map.repeat.set(len / 2, 1);
      this.box(ry ? 0.06 : len, 0.06, ry ? len : 0.06, M.steel, x, 2.38, z);
      this.collider(x, z, ry ? 0.2 : len, ry ? len : 0.2);
    }
    for (let i = -S; i <= S; i += 3) for (const [x, z] of [[i, -S], [i, S], [-S, i], [S, i]]) this.cyl(0.06, 0.06, 2.45, M.steel, x, 1.22, z, 8);
    this.gate = this.collider(0, S, 3.6, 0.2);
    this.gateMesh = this.add(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.3), chain), false); this.gateMesh.position.set(this.X(0), 1.2, this.Z(S));
    // canvas mat inside the cage, stained
    const mat = this.add(new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), new THREE.MeshStandardMaterial({ map: TX.concrete(70), color: 0xb8a890, roughness: 0.95 })), false);
    mat.rotation.x = -Math.PI / 2; mat.position.set(this.cx, 0.006, this.cz);
    // hanging work lamps over the cage
    for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      this.cyl(0.006, 0.006, 1.2, M.iron, x, 3.6, z, 4);
      const shade = this.add(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a3a2a, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })));
      shade.position.set(this.X(x), 2.95, this.Z(z));
      this.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.glow(0xffe2b0, 4)), false).position.set(this.X(x), 2.82, this.Z(z));
      this.light(x, 2.7, z, 0xffd8a0, 16, 9, x < 0 && z > 0);
    }
    // burning oil drums in the corners, crowd barriers, a banner
    for (const [x, z] of [[-11, -11], [11, -11], [-11, 10], [11, 10]]) {
      this.cyl(0.32, 0.32, 0.9, M.rust, x, 0.45, z, 16, { collide: true });
      const fl = this.add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 10), M.glow(0xff7a20, 3)), false); fl.position.set(this.X(x), 1.15, this.Z(z));
      this.anim.push((t) => { fl.scale.set(1 + Math.sin(t * 17 + x) * 0.15, 1 + Math.sin(t * 23 + z) * 0.25, 1); });
      this.light(x, 1.6, z, 0xff7a2a, 6, 8, true);
    }
    const banner = this.add(new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshStandardMaterial({ map: TX.sign('NO PAIN NO GAIN', '#c81e24', 1024, 180, 'bold 120px Impact, sans-serif'), transparent: true, roughness: 0.9 })), false);
    banner.position.set(this.X(0), 2.3, this.Z(-12.72));
    for (const [x, z, w, d] of [[-9, 0, 0.12, 14], [9, 0, 0.12, 14], [0, -9, 14, 0.12]]) this.box(w, 0.9, d, M.yellow, x, 0.45, z, { collide: true });
  }
  enter() {
    const g = this.g;
    // crowd round the barriers, cheering
    this.crowd = [];
    for (let i = 0; i < 22; i++) {
      const side = i % 3, t = rr(-6.5, 6.5);
      const [x, z] = side === 0 ? [-10.2, t] : side === 1 ? [10.2, t] : [t, -10.2];
      const yaw = Math.atan2(-x, -z);
      const a = this.npc(R() < 0.25 ? 'lady' : R() < 0.5 ? 'worker' : 'civilian', x + rr(-0.4, 0.4), z + rr(-0.4, 0.4), yaw, { club: 'crowd', name: '' }, POSE.cheer(R() * 6));
      a.data.crowd = true; this.crowd.push(a);
    }
    this.npc('fighter', -2.5, 8.2, Math.PI, { name: 'Underground Fighter', line: "Twenty of them, then the big man with the hammer. Fists only. Don't let me down - I've got money on you." }, POSE.crossed);
    // Alex strips to his jeans, fists only
    g.setOutfit('SHIRTLESS', true); g.fistsOnly = true; g.switchTo('fists');
    g.player.x = this.X(0); g.player.z = this.Z(3.5);
    this.kills = 0; this.spawned = 0; this.boss = null; this.over = false; this.nextT = g.time + 2.5;
    this.setCheckpoint(0, 3.5, { kills: 0 });
    this.removeCollider(this.gate); this.gate = this.collider(0, 6, 3.6, 0.2); this.gateMesh.visible = true;
    g.ui.banner('FIGHT CLUB', 'Twenty fighters, then the man with the sledgehammer. Fists only.', '#e8c24a');
    this.objective();
  }
  objective() {
    const g = this.g;
    g.objective = this.boss ? `<b>THE HAMMER</b> <span class="bossbar"><i style="width:${Math.max(0, this.boss.hp / this.boss.maxHp * 100)}%"></i></span>` : `<b>FIGHT CLUB</b> · Fighters down <b>${this.kills}/20</b>`;
  }
  update(dt, t) {
    for (const f of this.anim) f(t);
    const g = this.g; if (this.over) return;
    const alive = this.actors.filter((a) => a.team === 'enemy' && !a.dead);
    for (const a of this.actors) if (a.team === 'enemy' && a.dead && !a.counted) { a.counted = true; if (a !== this.boss) { this.kills++; if (this.kills % 5 === 0 && this.kills < 20) this.setCheckpoint(0, 3.5, { kills: this.kills }, this.kills + '/20 DOWN'); } g.audio.cheer(a.x, a.z, 1); this.objective(); }
    if (this.boss) { this.objective(); if (this.boss.dead) { this.over = true; g.audio.cheer(this.boss.x, this.boss.z, 2); setTimeout(() => this.win(), 1800); } return; }
    if (this.spawned < 20 && alive.length < 3 && t > this.nextT) {
      const side = R() < 0.5 ? -1 : 1;
      const e = this.foe(side * 4.5, rr(-4, 2), 'fists', { hp: 70 + this.spawned * 4, extra: {} });
      Object.assign(e.h.params || {}, {}); e.speedMul = 1.05 + R() * 0.2; this.spawned++; this.nextT = t + 1.2 + R();
      restyle(g, e, { top: 'shirtless', pants: R() < 0.5 ? 'jeans' : 'cargo', pantsColor: [0x283754, 0x2e3326, 0x1a1a1a][Math.floor(R() * 3)], build: rr(1.12, 1.32), mask: 0, hairStyle: ['buzz', 'bald', 'short'][Math.floor(R() * 3)], beard: R() * 0.8 });
    }
    if (this.spawned >= 20 && alive.length === 0 && !this.boss && this.kills >= 20) {
      g.ui.banner('THE HAMMER', 'The boss steps into the cage', '#ff3b3b'); g.audio.cheer(this.cx, this.cz, 2);
      this.setCheckpoint(0, 3.5, { kills: 20, boss: true }, 'THE HAMMER');
      this.boss = this.foe(0, -4, 'sledge', { hp: 700 }); this.boss.name = 'THE HAMMER'; this.boss.speedMul = 0.85;
      restyle(g, this.boss, { top: 'shirtless', pants: 'cargo', pantsColor: 0x111111, build: 1.6, hairStyle: 'bald', beard: 1, belly: 0.05 });
      this.boss.h.setWeapon('sledgehammer');
    }
  }
  win() {
    const g = this.g;
    this.removeCollider(this.gate); this.gateMesh.visible = false;
    g.completeMission('fight_club', 700, 'FIGHT CLUB', 'UNDISPUTED CHAMPION');
    g.interiors.offerExit();
  }
  resetTo(s) {
    const g = this.g;
    g.setOutfit('SHIRTLESS', true); g.fistsOnly = true;
    this.kills = this.spawned = s.kills; this.boss = null; this.over = false; this.nextT = g.time + 2.5;
    g.ui.banner(s.boss ? 'THE HAMMER' : 'BACK IN THE CAGE', s.boss ? 'Round two with the big man' : `Fighter ${s.kills + 1} of 20`, '#e8c24a');
    this.objective();
  }
  leave() { const g = this.g; g.fistsOnly = false; g.setOutfit(g.outfitName || 'DEFAULT'); }
}

// swap an enemy's look while keeping its brain/stats
function restyle(g, a, params) {
  const old = a.h; const p = Object.assign(look('enemy', R), params);
  const fresh = new Actor(g, p, { x: a.x, z: a.z, team: a.team });
  g.scene.remove(fresh.h.object); g.scene.remove(old.object);
  const fi = g.actors.indexOf(fresh); if (fi >= 0) g.actors.splice(fi, 1); // Actor() doesn't join the list itself: splice(-1) used to delete the fighter
  a.h = fresh.h; a.radius = fresh.radius; g.scene.add(a.h.object); a.h.setWeapon(null);
}

// ================================================================ WAVE ROOMS (hotel + warehouse share the wave logic)
class WaveRoom extends Room {
  startWaves(waves, mission, pay, title, sub) {
    Object.assign(this, { waves, mission, pay, winTitle: title, winSub: sub, wave: -1, gap: this.g.time + 2.5, over: false });
  }
  update(dt, t) {
    for (const f of this.anim) f(t);
    if (this.over || !this.waves) return;
    const g = this.g;
    const alive = this.actors.filter((a) => a.team === 'enemy' && !a.dead).length;
    if (this.wave >= 0 && alive === 0 && this.gap === null) {
      if (this.wave === this.waves.length - 1) { this.over = true; this.onCleared(); return; }
      this.gap = t + 3; g.ui.banner('WAVE ' + (this.wave + 1) + ' CLEARED', 'Reload. More are coming.', '#e8c24a');
    }
    if (this.gap !== null && t > this.gap) {
      this.gap = null; this.wave++;
      this.setCheckpoint(this.entry[0], this.entry[1], { wave: this.wave }, this.wave ? 'WAVE ' + (this.wave + 1) : '');
      for (const s of this.waves[this.wave]) { const [x, z] = s.at; const e = this.foe(x + rr(-0.6, 0.6), z + rr(-0.6, 0.6), s.w, { hp: s.hp, brute: s.brute }); e.prefer = 4 + R() * 6; }
      if (this.wave > 0) g.ui.feed(`Wave ${this.wave + 1} of ${this.waves.length}`, '#ff6a6a');
    }
    g.objective = `<b>${this.name}</b> · Wave <b>${Math.max(1, this.wave + 1)}/${this.waves.length}</b> · Tribe Blue left <b>${alive}</b>`;
  }
  onCleared() { this.g.completeMission(this.mission, this.pay, this.winTitle, this.winSub); this.g.interiors.offerExit(); }
  resetTo(s) {
    if (s.cleared) { this.over = true; return; }
    this.wave = s.wave - 1; this.gap = this.g.time + 3; this.over = false;
    this.g.ui.banner('WAVE ' + (s.wave + 1), 'They\'re coming back in. Get to cover.', '#e8c24a');
  }
}

// ================================================================ GRAND MERIDIAN LOBBY
class Hotel extends WaveRoom {
  constructor(g) { super(g, 1200, 240, 34, 26, 'GRAND MERIDIAN'); this.music = 'rock'; Object.assign(this, { fog: 0x0c0906, fogD: 0.007, hemi: 0x6a5440, hemiI: 1.05, moon: 0.12, exposure: 1.25, bloom: 0.75, env: 0.8 }); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshPhysicalMaterial({ map: TX.marble(), roughness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.12 }));
    this.walls(new THREE.MeshStandardMaterial({ map: TX.panel('#3a2a1e', '#2a1d14'), roughness: 0.55 }), 3.3, 4);
    // wainscot + gold trim
    for (const [x, z, w, d] of [[0, -12.9, 34, 0.08], [-16.9, 0, 0.08, 26], [16.9, 0, 0.08, 26]]) { this.box(w, 1.1, d, M.wood, x, 0.55, z); this.box(w + 0.02, 0.05, d + 0.02, M.gold, x, 1.12, z); }
    // carpet runner from the doors to the desk
    const run = this.add(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 22), new THREE.MeshStandardMaterial({ map: TX.carpet(), roughness: 0.95 })), false); run.rotation.x = -Math.PI / 2; run.position.set(this.cx, 0.008, this.cz + 1);
    // reception desk (north), elevators behind it, key boxes
    this.box(10, 1.1, 1.2, M.wood, 0, 0.55, -8.5, { collide: true }); this.box(10.3, 0.07, 1.45, new THREE.MeshPhysicalMaterial({ color: 0x1b1612, roughness: 0.1, clearcoat: 1 }), 0, 1.13, -8.5);
    for (const x of [-4.2, -1.4, 1.4, 4.2]) this.box(0.08, 1.0, 0.02, M.gold, x, 0.55, -7.88);
    const deskSign = this.add(new THREE.Mesh(new THREE.PlaneGeometry(4, 0.45), new THREE.MeshBasicMaterial({ map: TX.sign('RECEPTION', '#e8c88a', 1024, 120, '600 90px Georgia, serif'), transparent: true })), false); deskSign.position.set(this.X(0), 0.75, this.Z(-7.88));
    this.cyl(0.1, 0.12, 0.05, M.gold, 2.5, 1.19, -8.6, 14); // bell
    this.box(0.5, 0.35, 0.4, M.black, -2.5, 1.33, -8.6); // computer
    for (const x of [-9, -3, 3, 9]) { // elevator banks
      this.box(2.4, 2.8, 0.15, M.steel, x, 1.4, -12.8);
      this.box(0.04, 2.6, 0.16, M.black, x, 1.35, -12.75);
      this.box(0.6, 0.18, 0.05, M.glow(0xffb040, 1.4), x, 3.0, -12.72);
      this.box(2.7, 0.12, 0.2, M.gold, x, 2.86, -12.75);
    }
    // pillars with gold capitals
    for (const x of [-11, 11]) for (const z of [-5, 1, 7]) { this.cyl(0.55, 0.55, 3.2, M.cream, x, 1.6, z, 24, { collide: true }); this.cyl(0.7, 0.6, 0.25, M.gold, x, 3.15, z, 24); this.cyl(0.65, 0.7, 0.22, M.gold, x, 0.11, z, 24); }
    // lounge: sofas, coffee tables, plants, a grand piano
    const sofa = (x, z, ry) => { const s = new THREE.Group(); s.position.set(this.X(x), 0, this.Z(z)); s.rotation.y = ry; this.root.add(s); const part = (w, h, d, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.sofa); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; s.add(m); }; part(2.6, 0.45, 0.9, 0, 0.25, 0); part(2.6, 0.55, 0.22, 0, 0.7, -0.35); part(0.22, 0.4, 0.9, -1.3, 0.55, 0); part(0.22, 0.4, 0.9, 1.3, 0.55, 0); for (const px of [-0.65, 0.65]) part(1.2, 0.16, 0.75, px, 0.53, 0.04); this.collider(x, z, Math.abs(Math.sin(ry)) > 0.7 ? 1.0 : 2.8, Math.abs(Math.sin(ry)) > 0.7 ? 2.8 : 1.0, 0.9); };
    for (const [bx, bz] of [[-6.5, 2], [6.5, 2]]) { sofa(bx - 2.2, bz, Math.PI / 2); sofa(bx + 2.2, bz, -Math.PI / 2); this.box(1.3, 0.42, 2.0, new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.08, clearcoat: 1 }), bx, 0.21, bz, { collide: true }); this.cyl(0.12, 0.08, 0.25, M.glass, bx, 0.55, bz - 0.4, 12); }
    for (const [x, z] of [[-15.6, -11.6], [15.6, -11.6], [-15.6, 11.6], [15.6, 11.6], [-6, -8.5], [6, -8.5]]) this.plant(x, z, 1.3);
    this.box(2.2, 0.95, 1.4, new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, clearcoat: 1 }), 12.6, 0.85, 7.6, { collide: true }); // piano body
    this.box(2.2, 0.06, 0.3, M.cream, 12.6, 1.0, 8.35);
    // chandeliers: brass rings with glowing crystals
    for (const [x, z] of [[0, -3], [0, 5]]) {
      const ring = this.add(new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 8, 32), M.gold)); ring.rotation.x = Math.PI / 2; ring.position.set(this.X(x), 3.2, this.Z(z));
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; const c = this.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), M.glow(0xfff0d0, 2.2)), false); c.position.set(this.X(x) + Math.cos(a), 3.05, this.Z(z) + Math.sin(a)); }
      this.light(x, 3.0, z, 0xffe4b8, 14, 14);
    }
    this.light(-12, 2.8, -10, 0xffc890, 6, 10); this.light(12, 2.8, -10, 0xffc890, 6, 10); this.light(0, 2.4, 11, 0xffd8a8, 5, 9);
    // revolving door frame at the entrance
    { const ring = this.add(new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.05, 8, 48), M.gold)); ring.rotation.x = Math.PI / 2; ring.position.set(this.X(0), 2.9, this.Z(12.2)); } // open ring, so the top-down camera sees through it
    this.files = this.add(new THREE.Group()); const brief = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.12), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.4 })); this.files.add(brief);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), M.gold); handle.position.y = 0.18; this.files.add(handle);
    this.files.position.set(this.X(0), 1.33, this.Z(-8.5)); this.files.visible = false;
  }
  enter() {
    const g = this.g;
    g.player.x = this.X(0); g.player.z = this.Z(9); this.entry = [0, 9];
    // terrified desk clerk + guests cowering behind cover
    this.npc('businessman', 0, -9.9, 0, { name: 'Night Clerk', line: "Please - they came out of the elevators with guns! The files are in the safe behind the desk!" }, POSE.cower, { top: 'suit', topColor: 0x3a0e10, top2: 0xeeeeee, tie: 0x111111 });
    this.npc('lady', 12.4, 9.8, Math.PI, { name: 'Guest', line: 'Is it over?!' }, POSE.cower);
    const el = (x) => [x, -11.6];
    this.startWaves([
      [{ w: 'pistol', at: el(-9) }, { w: 'pistol', at: el(-9) }, { w: 'fists', at: el(-3) }, { w: 'pistol', at: el(3) }, { w: 'knife', at: el(9) }, { w: 'pistol', at: [14, -4] }],
      [{ w: 'smg', at: el(-9) }, { w: 'shotgun', at: el(-3) }, { w: 'pistol', at: el(3) }, { w: 'smg', at: el(9) }, { w: 'pistol', at: [-14, 6] }, { w: 'pistol', at: [14, 6] }, { w: 'knife', at: [-14, -2] }, { w: 'shotgun', at: [14, -2] }],
      [{ w: 'rifle', at: el(-9) }, { w: 'rifle', at: el(9) }, { w: 'smg', at: el(-3) }, { w: 'smg', at: el(3) }, { w: 'fists', at: el(-3), brute: true, hp: 320 }, { w: 'shotgun', at: [-14, 0] }, { w: 'shotgun', at: [14, 0] }, { w: 'pistol', at: [-14, 8] }, { w: 'pistol', at: [14, 8] }, { w: 'fists', at: el(3), brute: true, hp: 320 }],
    ], 'hotel_assault', 600, 'HOTEL CLEARED', 'Grab the stolen files from behind the desk');
    g.ui.banner('HOTEL ASSAULT', 'Tribe Blue hold the lobby. Clear them out and recover the files.', '#e8c24a');
  }
  onCleared() {
    const g = this.g; this.files.visible = true; this.setCheckpoint(0, 2, { cleared: true }, 'LOBBY CLEAR');
    g.ui.banner('LOBBY CLEAR', 'Recover the stolen files from the reception desk', '#e8c24a');
    g.objective = '<b>HOTEL ASSAULT</b> · Recover the <b>stolen files</b> at the reception desk';
    g.markers = [{ x: this.X(0), z: this.Z(-7.2), onReach: () => { this.files.visible = false; g.audio.cash(); g.completeMission('hotel_assault', 600, 'HOTEL CLEARED', 'Classified files recovered'); g.interiors.offerExit(); } }];
  }
  update(dt, t) { super.update(dt, t); if (this.files.visible) this.files.rotation.y = t * 1.5; }
}

// ================================================================ WAREHOUSE 7
class Warehouse extends WaveRoom {
  constructor(g) { super(g, 1200, 360, 36, 28, 'WAREHOUSE 7'); this.music = 'rock'; Object.assign(this, { fog: 0x0b0c0e, fogD: 0.007, hemi: 0x5a626c, hemiI: 1.3, moon: 0.1, exposure: 1.4, bloom: 0.7, env: 0.3 }); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshStandardMaterial({ map: TX.concrete(6), roughness: 0.8 }));
    this.walls(new THREE.MeshStandardMaterial({ map: TX.panel('#3a3d40', '#2a2c2f'), roughness: 0.7, metalness: 0.4 }), 3.4, 4);
    // painted lanes
    for (const x of [-6, 6]) { const l = this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.15, 26), new THREE.MeshStandardMaterial({ color: 0xd6a312, roughness: 0.6 })), false); l.rotation.x = -Math.PI / 2; l.position.set(this.X(x), 0.004, this.cz); }
    // pallet racking along both long walls
    for (const sx of [-15.5, 15.5]) for (let z = -10; z <= 8; z += 6) {
      for (const dz of [-2.4, 2.4]) this.box(0.12, 3.2, 0.12, new THREE.MeshStandardMaterial({ color: 0x1a4a8a, roughness: 0.5, metalness: 0.5 }), sx + (sx < 0 ? 0.9 : -0.9), 1.6, z + dz);
      for (const y of [0.15, 1.35, 2.55]) { this.box(1.9, 0.1, 5, M.rust, sx, y, z); for (let k = 0; k < 2; k++) if (R() < 0.85) this.box(1.5, 0.9, 2.1, new THREE.MeshStandardMaterial({ map: TX.wood(), roughness: 0.8 }), sx, y + 0.5, z + (k ? 1.2 : -1.2)); }
      this.collider(sx, z, 2, 5.2);
    }
    // crate stacks for cover
    const crateM = new THREE.MeshStandardMaterial({ map: TX.wood(), roughness: 0.8 });
    for (const [x, z, n] of [[-6, -6, 2], [6, -4, 1], [-3, 3, 1], [4, 5, 2], [-9, 7, 1], [10, -9, 2], [0, -10, 1], [-10, -2, 1]]) {
      for (let k = 0; k < n; k++) { const c = this.box(1.4, 1.4, 1.4, crateM, x + rr(-0.1, 0.1), 0.7 + k * 1.4, z + rr(-0.1, 0.1)); c.rotation.y = rr(-0.15, 0.15); }
      this.collider(x, z, 1.6, 1.6, 1.4 * n);
    }
    // forklift
    this.box(1.3, 0.9, 2.2, M.yellow, 9, 0.6, 3, { collide: true }); this.box(1.2, 1.2, 0.08, M.iron, 9, 1.65, 2.4); this.box(0.08, 2.4, 0.08, M.iron, 8.5, 1.2, 4.2); this.box(0.08, 2.4, 0.08, M.iron, 9.5, 1.2, 4.2);
    for (const dx of [-0.25, 0.25]) this.box(0.12, 0.05, 1.1, M.steel, 9 + dx, 0.1, 4.8);
    for (const [x, z] of [[8.4, 2.3], [9.6, 2.3], [8.4, 3.8], [9.6, 3.8]]) { const w = this.cyl(0.25, 0.25, 0.2, M.black, x, 0.25, z, 12); w.rotation.z = Math.PI / 2; }
    // oil drums
    for (const [x, z] of [[-13, 11], [-12.3, 11.4], [12.5, 11.2], [-2, -11.5]]) this.cyl(0.3, 0.3, 0.88, new THREE.MeshStandardMaterial({ color: [0x7a1a12, 0x1a4a7a, 0x2a5a2a][Math.floor(R() * 3)], roughness: 0.5, metalness: 0.4 }), x, 0.44, z, 16, { collide: true });
    // sodium high-bay lamps
    for (const x of [-10, 0, 10]) for (const z of [-7, 2, 10]) {
      this.cyl(0.45, 0.2, 0.35, M.iron, x, 3.6, z, 16);
      this.add(new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), M.glow(0xffb060, 3)), false).position.set(this.X(x), 3.42, this.Z(z));
      this.light(x, 3.3, z, 0xffb060, 18, 15, x === 10 && z === 2);
    }
    // roll-up doors on the north wall
    for (const x of [-8, 8]) { this.box(5, 3, 0.1, new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.5, metalness: 0.6 }), x, 1.5, -13.9); for (let y = 0.2; y < 3; y += 0.25) this.box(5, 0.02, 0.12, M.iron, x, y, -13.86); }
  }
  enter() {
    const g = this.g; g.player.x = this.X(0); g.player.z = this.Z(11); this.entry = [0, 11];
    const N = [-8, -13], N2 = [8, -13];
    this.startWaves([
      [{ w: 'pistol', at: N }, { w: 'pistol', at: N2 }, { w: 'fists', at: [-6, -8] }, { w: 'pistol', at: [6, -8] }, { w: 'knife', at: [0, -11] }],
      [{ w: 'smg', at: N }, { w: 'smg', at: N2 }, { w: 'shotgun', at: [-12, -8] }, { w: 'pistol', at: [12, -8] }, { w: 'pistol', at: [-6, -8] }, { w: 'shotgun', at: [6, -8] }, { w: 'knife', at: [0, -11] }],
      [{ w: 'rifle', at: N }, { w: 'rifle', at: N2 }, { w: 'smg', at: [-12, -8] }, { w: 'smg', at: [12, -8] }, { w: 'shotgun', at: [-6, -8] }, { w: 'shotgun', at: [6, -8] }, { w: 'fists', brute: true, hp: 320, at: [0, -11] }, { w: 'pistol', at: [-12, 0] }, { w: 'pistol', at: [12, 0] }],
      [{ w: 'minigun', brute: true, hp: 600, at: [0, -11] }, { w: 'rifle', at: N }, { w: 'rifle', at: N2 }, { w: 'smg', at: [-12, -4] }, { w: 'smg', at: [12, -4] }],
    ], 'warehouse_fight', 500, 'WAREHOUSE CLEARED', 'Tribe Blue\'s armoury is finished');
    g.ui.banner('WAREHOUSE SHOWDOWN', 'Four waves of Tribe Blue. Use the crates for cover.', '#e8c24a');
  }
}

// ================================================================ THE STEAM BASEMENT
class Basement extends Room {
  constructor(g) { super(g, 1200, 520, 12, 60, 'STEAMY BASEMENT'); this.music = 'rock'; Object.assign(this, { fog: 0x0b0906, fogD: 0.016, hemi: 0x44342a, hemiI: 0.8, moon: 0.03, exposure: 1.55, bloom: 0.9, env: 0.2 }); }
  build() {
    const M = MAT;
    this.floor(new THREE.MeshPhysicalMaterial({ map: TX.concrete(30), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, color: 0x8a8070 }));
    this.walls(new THREE.MeshStandardMaterial({ map: TX.brick(), roughness: 0.85 }), 3.0, 3);
    for (const sx of [-5.4, 5.4]) for (const y of [2.4, 2.75]) { const p = this.cyl(0.12, 0.12, 59, M.pipe, sx, y, 0, 12); p.rotation.x = Math.PI / 2; }
    for (let z = -26; z <= 26; z += 6.5) { for (const sx of [-5.4, 5.4]) this.box(0.34, 0.08, 0.34, M.iron, sx, 2.6, z); }
    // puddles
    for (let i = 0; i < 10; i++) { const p = this.add(new THREE.Mesh(new THREE.CircleGeometry(rr(0.6, 1.6), 20), new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.75 })), false); p.rotation.x = -Math.PI / 2; p.scale.x = rr(1, 2); p.position.set(this.X(rr(-4, 4)), 0.006, this.Z(rr(-28, 28))); }
    // flickering bulbs every 8m, steam vents
    for (let z = -24; z <= 24; z += 8) {
      this.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M.glow(0xffc070, 3)), false).position.set(this.X(0), 2.7, this.Z(z));
      this.cyl(0.004, 0.004, 0.4, M.iron, 0, 2.95, z, 4);
      this.light(0, 2.6, z, 0xffb060, 10, 11, (z / 8) % 2 === 0);
    }
    const steamTex = TX.sign('●', 'rgba(255,255,255,0.9)', 128, 128, 'bold 120px sans-serif');
    this.steam = [];
    for (const [x, z] of [[-5, -18], [5, -6], [-5, 6], [5, 18]]) for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0x8a7a6a, transparent: true, opacity: 0, depthWrite: false })); s.position.set(this.X(x), 0, this.Z(z)); this.root.add(s); this.steam.push({ s, x: this.X(x), z: this.Z(z), t: i * 0.4 });
    }
    // boss room crates + blood
    for (const [x, z] of [[-3.5, -25], [3.8, -22], [-4, -15], [3.5, -9], [-3.6, 2], [3.6, 12]]) { this.box(1.2, 1.0, 1.2, new THREE.MeshStandardMaterial({ map: TX.wood(), roughness: 0.85 }), x, 0.5, z, { collide: true }); }
  }
  enter() {
    const g = this.g; g.player.x = this.X(0); g.player.z = this.Z(27);
    // the homeless man comes with you, pistol in hand
    const c = this.companion = new Actor(g, look('homeless', R), { x: this.X(1.2), z: this.Z(28), team: 'ally', name: 'Homeless Man', weapon: 'pistol', hp: 99999 });
    c.brain = companionBrain; c.inaccuracy = 2; g.actors.push(c); this.actors.push(c);
    this.groups = [[18, 3], [8, 4], [-2, 4], [-12, 5]];
    this.groups.forEach((_, k) => this.spawnGroup(k));
    this.phase = 'fight'; this.boss = null; this.stage = 0;
    this.setCheckpoint(0, 27, { stage: 0 });
    g.ui.banner('STEAMY BASEMENT', 'Stay with your companion. Something big lives down here.', '#e8c24a');
  }
  spawnGroup(k) {
    const [z, n] = this.groups[k];
    for (let i = 0; i < n; i++) { const e = this.foe(rr(-4, 4), z + rr(-2, 2), i === 0 ? 'fists' : R() < 0.5 ? 'knife' : 'pistol', { brute: i === 0, hp: i === 0 ? 260 : 90, calm: true }); e.sight = 14; e.grp = k; }
  }
  resetTo(s) {
    const g = this.g, c = this.companion, p = g.player;
    if (c && !c.dead) { c.x = p.x + 1.2; c.z = p.z + 1; c.h.object.position.set(c.x, 0, c.z); }
    if (s.stage === 'end') return;
    if (s.boss) {
      this.phase = 'boss'; const b = this.boss = this.foe(0, -26, 'morningstar', { brute: true, hp: 1100 }); b.name = 'THE BUTCHER'; b.speedMul = 0.8; b.h.setWeapon('morningstar');
      g.ui.banner('THE BUTCHER', 'He\'s still swinging', '#ff3b3b'); return;
    }
    // the groups not yet beaten come back whole (their bodies cleared away)
    for (const a of this.actors.slice()) if (a.grp >= s.stage && a.dead) this.drop(a);
    for (let k = s.stage; k < this.groups.length; k++) this.spawnGroup(k);
    this.phase = 'fight'; this.boss = null; this.stage = s.stage;
  }
  update(dt, t) {
    const g = this.g;
    for (const p of this.steam) { const k = ((t * 0.35 + p.t) % 1.6) / 1.6; p.s.position.set(p.x + Math.sin(t + p.t) * 0.2, 0.3 + k * 2.4, p.z); p.s.scale.setScalar(0.6 + k * 2.2); p.s.material.opacity = Math.sin(k * Math.PI) * 0.18; }
    if (this.phase === 'fight') {
      const left = this.actors.filter((a) => a.team === 'enemy' && !a.dead).length;
      while (this.stage < this.groups.length && !this.actors.some((a) => a.grp === this.stage && !a.dead)) {
        this.stage++; if (this.stage < this.groups.length) this.setCheckpoint(0, [13, 3, -7][this.stage - 1], { stage: this.stage }, 'TUNNEL ' + this.stage + '/4');
      }
      g.objective = `<b>STEAMY BASEMENT</b> · Push to the end of the tunnel · Tribe Blue left <b>${left}</b>`;
      if (left === 0) {
        this.phase = 'boss'; this.setCheckpoint(0, -14, { boss: true }, 'THE BUTCHER'); g.ui.banner('THE BUTCHER', 'Tribe Blue\'s enforcer, with a morning star', '#ff3b3b');
        const b = this.boss = this.foe(0, -26, 'morningstar', { brute: true, hp: 1100 }); b.name = 'THE BUTCHER'; b.speedMul = 0.8; b.h.setWeapon('morningstar');
      }
    } else if (this.phase === 'boss') {
      g.objective = `<b>THE BUTCHER</b> <span class="bossbar"><i style="width:${Math.max(0, this.boss.hp / this.boss.maxHp * 100)}%"></i></span>`;
      if (this.boss.dead) { this.setCheckpoint(0, -14, { stage: 'end' }); this.phase = 'twist'; setTimeout(() => this.twist(), 2200); }
    }
  }
  // the original's ending: a last masked man comes out of the steam and stabs the companion
  twist() {
    const g = this.g, c = this.companion;
    const e = this.foe(c.x - this.cx + 1.2, c.z - this.cz - 1.5, 'knife', { hp: 60 });
    setTimeout(() => {
      if (c.dead) return;
      c.hp = 50; c.damage(9999, e.x, e.z, 'stab', e, { weapon: 'knife', zone: 'torso' });
      g.ui.banner('COMPANION STABBED!', 'He came out of the steam. Too late to stop it.', '#ff3b3b');
      g.audio.gurgle?.(c.x, c.z, false, 2.5);
      const wait = setInterval(() => { if (e.dead || !g.actors.includes(e)) { clearInterval(wait); setTimeout(() => { g.completeMission('basement_mission', 800, 'BASEMENT CLEARED', 'Companion lost'); g.interiors.offerExit(); }, 1500); } }, 300);
    }, 900);
    this.phase = 'done';
  }
}

function companionBrain(a, dt) {
  const g = a.game; a.cool -= dt; if (a.dead) return;
  let best = null, bd = 18;
  for (const e of g.actors) if (e.team === 'enemy' && !e.dead) { const d = Math.hypot(e.x - a.x, e.z - a.z); if (d < bd && a.lineOfSight(e.x, e.z)) { bd = d; best = e; } }
  const p = g.player, px = p.x - a.x, pz = p.z - a.z, pd = Math.hypot(px, pz);
  let mx = 0, mz = 0;
  if (pd > 3) { mx = px / pd; mz = pz / pd; }
  if (best) {
    const yaw = Math.atan2(best.x - a.x, best.z - a.z); a.aimYaw += wrap(yaw - a.aimYaw) * Math.min(1, dt * 6);
    // don't shoot through Alex
    const bx = best.x - a.x, bz = best.z - a.z, along = (px * bx + pz * bz) / (bd || 1), lat = Math.abs(px * bz - pz * bx) / (bd || 1);
    const clear = !(along > 0 && along < bd && lat < 0.9);
    if (clear && Math.abs(wrap(yaw - a.aimYaw)) < 0.2 && a.cool <= 0) { a.fire(1.4); a.cool += 0.35 + R() * 0.5; }
  } else if (pd > 0.5) a.aimYaw += wrap(Math.atan2(px, pz) - a.aimYaw) * Math.min(1, dt * 4);
  const ml = Math.hypot(mx, mz);
  a.move(dt, ml ? mx / ml : 0, ml ? mz / ml : 0, pd > 6 ? 5.5 : 3.4);
  a.animate(dt, !!best);
  g.inventoryAmmoFor?.(a);
}

// ================================================================ manager
export class Interiors {
  constructor(game) {
    this.g = game;
    this.rooms = { club: new Club(game), fightclub: new FightClub(game), hotel: new Hotel(game), warehouse: new Warehouse(game), basement: new Basement(game) };
  }
  enter(key) {
    const g = this.g, room = this.rooms[key]; if (!room || g.interior) return;
    const f = document.getElementById('fade'); f.style.transition = 'opacity .45s'; f.style.opacity = 1;
    g.audio.door?.();
    setTimeout(() => {
      if (!room.built) { room.build(); room.built = true; }
      const p = g.player; this.back = { x: p.x, z: p.z };
      g.interior = room; g.markers = g.markers.filter((m) => m.keep);
      p.x = room.X(0); p.z = room.Z(room.d / 2 - 4.5); p.vx = p.vz = 0; p.aimYaw = Math.PI; p.h.legsYaw = Math.PI; // spawn well clear of the exit marker
      room.enter();
      p.y = 0; p.h.object.position.set(p.x, 0, p.z);
      g.camYaw = g.camYawTarget = 0; g._near = null; g._lt = 0;
      g.audio.stopMusic(0.3); setTimeout(() => g.audio.startMusic(room.music), 350);
      if (key === 'club') this.offerExit();
      f.style.opacity = 0;
    }, 480);
  }
  offerExit() {
    const g = this.g, room = g.interior; if (!room) return;
    g.markers.push({ x: room.X(0), z: room.Z(room.d / 2 - 0.6), exit: true, armAt: g.time + 1.5, onReach: () => this.exit() });
  }
  exit(silent) {
    const g = this.g, room = g.interior; if (!room) return;
    const f = document.getElementById('fade'); f.style.transition = 'opacity .45s'; f.style.opacity = 1;
    setTimeout(() => {
      room.leave?.(); room.clear();
      for (const pk of g.pickups) if (pk.x > 1000) { pk.alive = false; g.scene.remove(pk.g); } // loose cash stays in the room
      g.pickups = g.pickups.filter((q) => q.alive);
      g.interior = null; g.markers = g.markers.filter((m) => !m.exit);
      const p = g.player;
      if (!silent && this.back) { p.x = this.back.x; p.z = this.back.z + 3; p.y = g.city.groundAt(p.x, p.z); } // clear of the door's mission marker
      g._near = null; g._lt = 0;
      g.audio.stopMusic(0.3); setTimeout(() => g.audio.startMusic('city'), 350);
      f.style.opacity = 0;
      g.afterInterior?.();
    }, silent ? 0 : 480);
  }
  talk(a, C) { return a.room?.talk ? a.room.talk(a, C) : null; }
  update(dt, t) { this.g.interior?.update(dt, t); }
}

export { Room, MAT, TX, tex, seated, mats };

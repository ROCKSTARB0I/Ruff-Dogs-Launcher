// The opening: Halcyon Data, 31st floor, 11:42 PM. Tribe Blue raid the office and take the files.
// The same office (empty, after hours) is the main-menu backdrop.
import * as THREE from 'three';
import { Actor } from './actors.js';
import { look } from './npcs.js';
import { WEAPONS } from './combat.js';
import { Room, MAT, tex, POSE } from './interiors.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => k * k * (3 - 2 * k);
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- textures
const carpetTex = () => tex(512, 512, (x, w, h) => {
  x.fillStyle = '#3a3f47'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#373c44' : '#3e434c'; x.fillRect(i * 256, j * 256, 256, 256); }
  for (let i = 0; i < 9000; i++) { const v = 40 + R() * 40; x.fillStyle = `rgba(${v},${v + 4},${v + 12},.5)`; x.fillRect(R() * w, R() * h, 1.5, 1.5); }
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(0, 0, 256, 256); x.strokeRect(256, 256, 256, 256);
}, [10, 8]);
const ceilTex = () => tex(256, 256, (x, w, h) => {
  x.fillStyle = '#c9c8c2'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.12})`; x.fillRect(R() * w, R() * h, 2, 2); }
  x.fillStyle = '#9a9a96'; x.fillRect(0, 0, w, 4); x.fillRect(0, 0, 4, h);
}, [22, 15]);
const fabricTex = () => tex(128, 128, (x, w, h) => { x.fillStyle = '#5b6878'; x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},255,.05)`; x.fillRect(R() * w, R() * h, 1, 1); } }, [2, 2]);
const screenTex = (kind) => tex(256, 160, (x, w, h) => {
  x.fillStyle = kind === 'code' ? '#0c1420' : '#e8ecf2'; x.fillRect(0, 0, w, h);
  if (kind === 'code') {
    for (let i = 0; i < 16; i++) { let px = 8 + (i % 4) * 8; while (px < w - 20 && R() < 0.85) { const ln = 6 + R() * 30; x.fillStyle = ['#7fb3ff', '#e0e6ef', '#ffcf6a', '#8ae6a0', '#c792ea'][Math.floor(R() * 5)]; x.globalAlpha = 0.85; x.fillRect(px, 8 + i * 9, ln, 4); px += ln + 5; } }
    x.globalAlpha = 1;
  } else {
    x.fillStyle = '#2e5e9e'; x.fillRect(0, 0, w, 14);
    x.strokeStyle = '#b9c4d2'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(0, 22 + i * 11); x.lineTo(w, 22 + i * 11); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(20 + i * 40, 14); x.lineTo(20 + i * 40, h); x.stroke(); }
    x.fillStyle = '#58606c'; for (let i = 0; i < 60; i++) x.fillRect(24 + (i % 6) * 40, 25 + Math.floor(i / 6) * 11, 10 + R() * 22, 4);
    x.fillStyle = '#3a8a4a'; x.fillRect(150, 100, 80, 40); x.fillStyle = '#e8ecf2'; for (let i = 0; i < 8; i++) x.fillRect(154 + i * 10, 136 - R() * 32, 6, 40);
  }
});
const blindsTex = () => tex(256, 256, (x, w, h) => {
  const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2a44'); gr.addColorStop(1, '#0c1222'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,${180 + R() * 60},${120 + R() * 80},${R() * 0.5})`; x.fillRect(R() * w, 120 + R() * 130, 2 + R() * 4, 2); } // far-off windows through the slats
  for (let y = 0; y < h; y += 8) { x.fillStyle = '#b8b6ae'; x.fillRect(0, y, w, 6); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, y + 5, w, 1); }
});
const labelTex = (lines, bg, fg, font, w = 512, h = 256) => tex(w, h, (x) => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => { x.font = l[1] || font; x.fillText(l[0], w / 2, h / (lines.length + 1) * (i + 1)); });
});

// ---------------------------------------------------------------- the set
export class Office extends Room {
  constructor(g) {
    super(g, 1200, 760, 26, 18, 'HALCYON DATA');
    Object.assign(this, { fog: 0x0a0c10, fogD: 0.018, hemi: 0x6a7088, hemiI: 0.55, moon: 0.12, exposure: 1.15, bloom: 0.35, env: 0.5 });
  }
  build() {
    const M = MAT, g = this.g;
    this.floor(new THREE.MeshStandardMaterial({ map: carpetTex(), roughness: 0.95 }));
    const wall = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.85 });
    // walls by hand: the west wall has two lift openings
    const H = 3.0, t = 0.5;
    this.box(26 + t * 2, H, t, wall, 0, H / 2, -9.25, { collide: true });
    this.box(26 + t * 2, H, t, wall, 0, H / 2, 9.25, { collide: true });
    this.box(t, H, 18, wall, 13.25, H / 2, 0, { collide: true });
    for (const [z0, z1] of [[-9, -5.3], [-3.7, -0.3], [1.3, 9]]) this.box(t, H, z1 - z0, wall, -13.25, H / 2, (z0 + z1) / 2, { collide: true });
    for (const z of [0.5, -4.5]) this.box(t, 0.55, 1.6, wall, -13.25, H - 0.275, z);
    const ceil = this.add(new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshStandardMaterial({ map: ceilTex(), roughness: 0.9 })), false);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(this.cx, 3.0, this.cz);
    this.box(26, 0.12, 0.04, new THREE.MeshStandardMaterial({ color: 0x2a2c30 }), 0, 0.06, -8.98); // skirting
    // windows with blinds along the north wall
    const bl = new THREE.MeshBasicMaterial({ map: blindsTex(), color: 0x8a8c90 });
    for (let i = 0; i < 6; i++) { const w = this.add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), bl), false); w.position.set(this.X(-10 + i * 4), 1.75, this.Z(-8.97)); this.box(3.3, 0.08, 0.14, M.steel, -10 + i * 4, 0.78, -8.92); }
    // ceiling lights: 2x6 panels, each pair feeding one pooled light
    this.panels = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const x = -10 + i * 4, z = j ? 3.5 : -3, mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.27, 1.3) });
      const m = this.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.6), mat), false); m.position.set(this.X(x), 2.98, this.Z(z));
      this.light(x, 2.6, z, 0xe4ecff, 5.5, 9); const L = g.city.lights[g.city.lights.length - 1];
      this.panels.push({ m, mat, L, x, z, base: 5.5, dead: false });
    }
    this.flickerPanel = this.panels[9];
    // cubicles
    this.monitors = [];
    const fab = new THREE.MeshStandardMaterial({ map: fabricTex(), roughness: 1 });
    const deskTop = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.55 });
    const plastic = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.4 });
    const spread = screenTex('sheet'), code = screenTex('code');
    this.seats = {};
    const desk = (x0, z0, id, screen = spread, lamp = false) => {
      this.box(1.7, 0.04, 0.8, deskTop, x0, 0.74, z0, { collide: true, h: 0.76 });
      this.box(1.7, 1.25, 0.05, fab, x0, 0.62, z0 - 0.45);
      for (const sx of [-0.87, 0.87]) this.box(0.05, 1.25, 0.9, fab, x0 + sx, 0.62, z0 - 0.0);
      this.box(1.72, 0.03, 0.07, M.steel, x0, 1.26, z0 - 0.45);
      // monitor
      const mon = new THREE.Group(); mon.position.set(this.X(x0), 0.76, this.Z(z0 - 0.18)); this.root.add(mon);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), plastic); mon.add(base);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.03), plastic); neck.position.y = 0.13; mon.add(neck);
      const bez = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.03), plastic); bez.position.set(0, 0.42, 0.01); bez.castShadow = true; mon.add(bez);
      const scrMat = new THREE.MeshBasicMaterial({ map: screen, color: 0xb8bcc4 });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.33), scrMat); scr.position.set(0, 0.42, 0.027); mon.add(scr);
      this.monitors.push({ g: mon, scrMat, x: x0, z: z0, id });
      this.box(0.46, 0.02, 0.15, plastic, x0, 0.77, z0 + 0.14); // keyboard
      this.box(0.07, 0.02, 0.11, plastic, x0 + 0.38, 0.77, z0 + 0.14); // mouse
      if (R() < 0.8) this.cyl(0.04, 0.036, 0.1, new THREE.MeshStandardMaterial({ color: [0xffffff, 0x9a2a2a, 0x2a4a8a][Math.floor(R() * 3)], roughness: 0.3 }), x0 - 0.55, 0.81, z0 + 0.05, 14);
      for (let k = 0; k < 3; k++) { const p = this.box(0.21, 0.004, 0.297, new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.9 }), x0 + 0.45 + rr(-0.05, 0.05), 0.762 + k * 0.004, z0 - 0.1 + rr(-0.05, 0.05)); p.rotation.y = rr(-0.3, 0.3); }
      // chair
      const ch = new THREE.Group(); ch.position.set(this.X(x0), 0, this.Z(z0 + 0.82)); this.root.add(ch);
      const cs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.48), plastic); cs.position.y = 0.47; ch.add(cs);
      const cb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.06), plastic); cb.position.set(0, 0.82, 0.25); cb.rotation.x = -0.12; ch.add(cb);
      const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4), M.steel); cp.position.y = 0.25; ch.add(cp);
      for (let k = 0; k < 5; k++) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.3), plastic); leg.position.set(Math.sin(k * 1.256) * 0.15, 0.05, Math.cos(k * 1.256) * 0.15); leg.rotation.y = k * 1.256; ch.add(leg); }
      ch.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      if (lamp) {
        this.cyl(0.07, 0.08, 0.02, M.black, x0 - 0.6, 0.77, z0 - 0.25, 16);
        const arm = this.cyl(0.01, 0.01, 0.42, M.black, x0 - 0.6, 0.97, z0 - 0.25, 6); arm.rotation.z = 0.3;
        const shade = this.cyl(0.03, 0.09, 0.1, M.black, x0 - 0.5, 1.16, z0 - 0.22, 16); shade.rotation.z = 0.6;
        this.light(x0 - 0.45, 1.05, z0 - 0.15, 0xffc890, 0.9, 3);
      }
      this.seats[id] = { x: x0, z: z0 + 0.74 };
    };
    desk(-7.5, -2.5, 'a'); desk(-5.7, -2.5, 'marcus'); desk(-1.5, -2.5, 'b'); desk(0.3, -2.5, 'ken');
    desk(-7.5, 3, 'c'); desk(-5.7, 3, 'd'); desk(-1.5, 3, 'alex', code, true); desk(0.3, 3, 'e');
    // elevator bank (west wall)
    this.lift = [];
    const steel = new THREE.MeshStandardMaterial({ color: 0x9ea4aa, roughness: 0.22, metalness: 0.95 });
    for (const z of [0.5, -4.5]) {
      this.box(0.2, 2.6, 0.2, M.steel, -12.85, 1.3, z - 0.75); this.box(0.2, 2.6, 0.2, M.steel, -12.85, 1.3, z + 0.75); this.box(0.2, 0.2, 1.7, M.steel, -12.85, 2.42, z);
      const L = this.box(0.04, 2.3, 0.66, steel, -12.82, 1.15, z - 0.33), Rr = this.box(0.04, 2.3, 0.66, steel, -12.82, 1.15, z + 0.33);
      const ind = labelTex([['31', 'bold 150px "DIN Alternate", Arial']], '#050505', '#ff7a2a', '', 256, 128);
      const indMat = new THREE.MeshBasicMaterial({ map: ind }); const im = this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), indMat), false); im.position.set(this.X(-12.74), 2.72, this.Z(z)); im.rotation.y = Math.PI / 2;
      this.box(0.04, 0.16, 0.08, M.steel, -12.82, 1.15, z + 1.0);
      this.lift.push({ L, Rr, z, indMat });
      // cab behind the doors
      this.box(2.2, 0.05, 1.8, new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.6 }), -14.2, 0.02, z);
      this.box(0.05, 2.6, 1.8, steel, -15.3, 1.3, z); this.box(2.2, 2.6, 0.05, steel, -14.2, 1.3, z - 0.92); this.box(2.2, 2.6, 0.05, steel, -14.2, 1.3, z + 0.92);
      this.light(-14.2, 2.4, z, 0xfff0d8, 1.1, 3);
    }
    this.liftA = this.lift[0];
    // records room: glass box in the NE corner
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, roughness: 0.04, transmission: 0.85, thickness: 0.02, transparent: true, opacity: 0.35 });
    this.box(0.06, 3, 5.4, glass, 7.4, 1.5, -6.2); this.box(3.5, 3, 0.06, glass, 10.85, 1.5, -3.5); this.box(1.3, 3, 0.06, glass, 7.95, 1.5, -3.5);
    this.collider(7.4, -6.2, 0.1, 5.4); this.collider(10.85, -3.5, 3.5, 0.1); this.collider(7.95, -3.5, 1.3, 0.1);
    this.glassDoor = this.box(1.0, 2.4, 0.05, glass, 9.1, 1.2, -3.5); this.doorCol2 = this.collider(9.1, -3.5, 1.0, 0.1);
    const rec = this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: labelTex([['RECORDS', 'bold 110px Arial']], '#1c2430', '#e8e8e8', '', 512, 128) })), false); rec.position.set(this.X(9.1), 2.6, this.Z(-3.46));
    const cab = new THREE.MeshStandardMaterial({ color: 0x6a6e72, roughness: 0.45, metalness: 0.6 });
    this.drawers = [];
    for (let i = 0; i < 4; i++) {
      this.box(0.5, 1.35, 0.6, cab, 8.3 + i * 0.6, 0.68, -8.6, { collide: true });
      for (let k = 0; k < 4; k++) { const d = this.box(0.46, 0.28, 0.04, cab, 8.3 + i * 0.6, 0.2 + k * 0.32, -8.28); this.box(0.12, 0.02, 0.03, M.chrome, 8.3 + i * 0.6, 0.27 + k * 0.32, -8.25); if (i === 2 && k === 2) this.drawer = d; }
    }
    this.drawer0 = this.drawer.position.z;
    this.box(0.6, 2.0, 0.8, M.black, 12.4, 1.0, -6, { collide: true }); // server rack
    this.leds = [];
    for (let k = 0; k < 24; k++) { const m = new THREE.MeshBasicMaterial({ color: R() < 0.5 ? 0x30ff60 : 0xffa020 }); const l = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.01), m), false); l.position.set(this.X(12.08), 0.3 + (k % 12) * 0.14, this.Z(-6.25 + Math.floor(k / 12) * 0.3)); this.leds.push(m); }
    this.light(10, 2.6, -6, 0xe4ecff, 3.5, 6);
    // the rest of the floor: copier, water cooler, plants, whiteboard, clock, logo
    this.box(0.9, 1.0, 0.65, new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.5 }), -11.2, 0.5, 7.6, { collide: true });
    this.box(0.95, 0.12, 0.7, new THREE.MeshStandardMaterial({ color: 0x404448 }), -11.2, 1.05, 7.6);
    this.box(0.35, 1.0, 0.35, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4 }), 4.8, 0.5, 8.4, { collide: true });
    this.cyl(0.15, 0.15, 0.45, new THREE.MeshPhysicalMaterial({ color: 0x8ac8ff, transmission: 0.7, roughness: 0.05, transparent: true, opacity: 0.7 }), 4.8, 1.22, 8.4, 16);
    for (const [x, z] of [[-12, -8], [6.4, -8.2], [12.2, 8], [-3.6, 8.2]]) this.plant(x, z, 1.1);
    const wb = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: tex(512, 256, (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2a4aa8'; x.lineWidth = 4; x.beginPath(); x.moveTo(30, 200); x.bezierCurveTo(120, 60, 220, 220, 470, 40); x.stroke(); x.fillStyle = '#c8202a'; x.font = 'bold 34px Marker Felt, Arial'; x.fillText('Q4 AUDIT: MON!!', 40, 50); x.fillStyle = '#1a1a1a'; x.font = '24px Marker Felt, Arial'; x.fillText('Henderson acct', 300, 200); x.fillText('Project Lantern = ?', 60, 240); }), roughness: 0.3 })), false);
    wb.position.set(this.X(12.9), 1.55, this.Z(3)); wb.rotation.y = -Math.PI / 2;
    const clock = this.add(new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshStandardMaterial({ map: tex(256, 256, (x) => { x.fillStyle = '#f2f0ea'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.beginPath(); x.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); x.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116); x.stroke(); } const hand = (a, l, wd) => { x.lineWidth = wd; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); x.stroke(); }; hand((11 + 42 / 60) / 12 * 6.283, 60, 9); hand(42 / 60 * 6.283, 92, 6); }) })), false);
    clock.position.set(this.X(-3), 2.45, this.Z(-8.96));
    const logo = this.add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), new THREE.MeshStandardMaterial({ map: labelTex([['HALCYON DATA', '300 120px "Avenir Next", Arial']], '#b9b6ae', '#20324a', '', 1024, 220), roughness: 0.6 })), false);
    logo.position.set(this.X(0), 2.3, this.Z(8.96)); logo.rotation.y = Math.PI;
    // red emergency light for the aftermath
    this.light(-3, 2.7, 0.5, 0xff1a10, 0, 14); this.emergency = g.city.lights[g.city.lights.length - 1];
    this.light(-1.5, 1.2, 2.7, 0x8ab0ff, 0.6, 2.5); // Alex's screen glow
    this.fx = []; this.tweens = [];
  }
  // put everything back the way it was at 11:41
  reset() {
    for (const p of this.panels) { p.dead = false; p.mat.color.setRGB(1.25, 1.27, 1.3); p.L.intensity = p.base; }
    for (const m of this.monitors) { m.g.rotation.set(0, 0, 0); m.g.position.set(this.X(m.x), 0.76, this.Z(m.z - 0.18)); m.scrMat.color.set(0xb8bcc4); }
    for (const l of this.lift) { l.L.position.z = this.Z(l.z - 0.33); l.Rr.position.z = this.Z(l.z + 0.33); }
    this.glassDoor.visible = true; if (!this.g.city.colliders.includes(this.doorCol2)) this.g.city.colliders.push(this.doorCol2);
    this.drawer.position.z = this.drawer0; this.emergency.intensity = 0;
    for (const f of this.fx) this.root.remove(f.m); this.fx = []; this.tweens = [];
    this.hemiI = 0.55; this.hemi = 0x6a7088;
  }
  tween(dur, fn) { this.tweens.push({ t: 0, dur, fn }); }
  burst(p) { // a shot ceiling panel: sparks, glass, dark
    if (p.dead) return; p.dead = true; p.mat.color.setRGB(0.05, 0.05, 0.05); p.L.intensity = 0;
    const pos = V(this.X(p.x), 2.95, this.Z(p.z)); this.sparks(pos, 26); this.shards(pos, 10, 0xe8f0ff);
    this.g.audio.click(4200, 0.35, pos.x, pos.z);
  }
  sparks(pos, n) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.5), toneMapped: false }));
      m.position.copy(pos); this.root.add(m);
      this.fx.push({ m, v: V(rr(-3, 3), rr(-1, 2.5), rr(-3, 3)), life: rr(0.4, 1.1), g: 9.8, kind: 'spark' });
    }
  }
  shards(pos, n, c = 0xcfe8ff) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(rr(0.03, 0.09), rr(0.03, 0.09)), new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      m.position.copy(pos).add(V(rr(-0.4, 0.4), rr(-0.3, 0.3), rr(-0.4, 0.4))); this.root.add(m);
      this.fx.push({ m, v: V(rr(-1.5, 1.5), rr(-0.5, 1.5), rr(-1.5, 1.5)), life: 6, g: 9.8, kind: 'shard', spin: V(rr(-9, 9), rr(-9, 9), rr(-9, 9)) });
    }
  }
  papers(n, around) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ color: 0xf2f2ec, roughness: 0.9, side: THREE.DoubleSide }));
      m.position.set(around.x + rr(-5, 5), rr(2.2, 2.95), around.z + rr(-4, 4)); m.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); this.root.add(m);
      this.fx.push({ m, v: V(0, -rr(0.25, 0.45), 0), life: 30, kind: 'paper', ph: R() * 6 });
    }
  }
  update(dt, t) {
    for (const tw of this.tweens) { tw.t += dt; tw.fn(Math.min(1, tw.t / tw.dur)); }
    this.tweens = this.tweens.filter((tw) => tw.t < tw.dur);
    for (const f of this.fx) {
      f.life -= dt;
      if (f.kind === 'paper') { if (f.m.position.y > 0.01) { f.m.position.y += f.v.y * dt; f.m.position.x += Math.sin(t * 1.7 + f.ph) * 0.4 * dt; f.m.rotation.x += Math.sin(t * 2 + f.ph) * dt; f.m.rotation.z += dt * 0.7; } else { f.m.rotation.set(-Math.PI / 2, 0, f.ph); f.m.position.y = 0.006; } continue; }
      f.v.y -= f.g * dt; f.m.position.addScaledVector(f.v, dt);
      if (f.spin) { f.m.rotation.x += f.spin.x * dt; f.m.rotation.y += f.spin.y * dt; }
      if (f.kind === 'spark') f.m.lookAt(f.m.position.clone().add(f.v));
      if (f.m.position.y < 0.01) { f.m.position.y = 0.01; if (f.kind === 'shard') { f.v.set(0, 0, 0); f.spin = null; f.m.rotation.set(-Math.PI / 2, 0, f.m.rotation.z); } else f.life = 0; }
    }
    for (const f of this.fx) if (f.life <= 0) { this.root.remove(f.m); f.m.geometry.dispose(); }
    this.fx = this.fx.filter((f) => f.life > 0);
    for (let i = 0; i < this.leds.length; i++) if (R() < dt * 2) this.leds[i].color.set(R() < 0.5 ? 0x30ff60 : R() < 0.5 ? 0xffa020 : 0x103010);
    const fp = this.flickerPanel; if (!fp.dead) { const on = !(Math.sin(t * 31) > 0.9 && Math.sin(t * 1.3) > 0.4); fp.mat.color.setScalar(on ? 1.25 : 0.2); fp.L.intensity = on ? fp.base : 0.5; }
  }
}

// ---------------------------------------------------------------- poses
const P = {
  typing: (B, t) => { POSE.sit(B); B.spine.rotation.x = 0.05; B.head.rotation.x = 0.12; for (const [s, k] of [['L', 1], ['R', -1]]) { B['upperArm' + s].rotation.set(-0.55, 0, k * 0.12); B['foreArm' + s].rotation.set(-0.95 + Math.sin(t * (11 + k * 3)) * 0.05, 0, 0); B['hand' + s].rotation.x = 0.25 + Math.max(0, Math.sin(t * 17 + k)) * 0.15; } },
  phone: (B, t) => { POSE.sit(B); B.spine.rotation.x = -0.05; B.head.rotation.z = 0.18; B.head.rotation.y = Math.sin(t * 0.7) * 0.2; B.upperArmR.rotation.set(-0.35, 0, -0.55); B.foreArmR.rotation.set(-2.35, 0, 0); B.upperArmL.rotation.set(-0.5, 0, 0.12); B.foreArmL.rotation.set(-1.0, 0, 0); },
  copier: (B, t) => { B.spine.rotation.x = 0.25; B.head.rotation.x = 0.3; B.upperArmL.rotation.set(-0.7, 0, 0.1); B.foreArmL.rotation.set(-0.6, 0, 0); B.upperArmR.rotation.set(-0.6 + Math.sin(t * 2) * 0.05, 0, -0.1); B.foreArmR.rotation.set(-0.7, 0, 0); },
  coffee: (B, t) => { const s = Math.max(0, Math.sin(t * 0.6)) ** 4; B.upperArmR.rotation.set(-0.45 - s * 0.35, 0, -0.15); B.foreArmR.rotation.set(-1.7 - s * 0.5, 0, 0); B.head.rotation.x = -s * 0.2; B.upperArmL.rotation.set(0.05, 0, 0.12); },
  cower: (B, t) => { POSE.cower(B, t); },
  hands: (B, t) => { B.upperArmL.rotation.set(-2.6, 0, 0.35); B.upperArmR.rotation.set(-2.6, 0, -0.35); B.foreArmL.rotation.set(-0.6, 0, 0); B.foreArmR.rotation.set(-0.6, 0, 0); B.head.rotation.x = 0.2 + Math.sin(t * 9) * 0.02; },
  dazed: (B, t) => { B.spine.rotation.x = 0.18; B.head.rotation.x = 0.25 + Math.sin(t * 0.8) * 0.05; B.upperArmL.rotation.set(-1.9, 0, 0.5); B.foreArmL.rotation.set(-2.1, 0, 0); B.upperArmR.rotation.set(0.05, 0, -0.08); },
  shootUp: (B, t) => { B.spine.rotation.x -= 0.22; B.chest.rotation.x -= 0.55; B.head.rotation.x -= 0.25; B.neck && (B.neck.rotation.x -= 0.1); },
};

// ---------------------------------------------------------------- the film
const LINES = [
  [5.0, 'MARCUS', "Alex! It's almost midnight, man. Go home."],
  [7.8, 'ALEX', 'Ten more minutes. Henderson wants the audit by Monday.'],
  [10.9, 'MARCUS', "No, baby, I'm leaving right now. I swear."],
  [20.3, 'TRIBE BLUE', 'NOBODY MOVES!'],
  [22.2, 'TRIBE BLUE', 'Phones on the floor! Hands where I can see them!'],
  [24.2, 'MARCUS', 'Please, man, I got kids!'],
  [27.0, 'TRIBE BLUE', 'Records room. Where is it?'],
  [28.6, 'DANA', 'B-back corner... the glass room...'],
  [38.9, 'TRIBE BLUE', 'Project Lantern. Jackpot.'],
  [42.0, 'TRIBE BLUE', 'Look at me.'],
  [43.4, 'TRIBE BLUE', 'You saw nothing. You talk, we come back for you.'],
  [47.0, 'ALEX', 'They took the files. They hurt my friends.'],
  [50.4, 'ALEX', 'Tribe Blue. They thought I would stay down.'],
  [53.2, 'ALEX', 'They were wrong.'],
];

export class Cinematic {
  constructor(game, office, alexLook) { this.g = game; this.room = office; this.alexLook = alexLook; }
  start(onDone) {
    const g = this.g, room = this.room;
    if (!room.built) { room.build(); room.built = true; }
    room.reset(); room.root.visible = true;
    this.onDone = onDone; this.T = 0; this.ts = 1; this.fired = new Set(); this.walks = []; this.cast = []; this.lastLine = -1;
    this.shake = 0; this.cutBlack = false;
    // cast
    const mk = (type, extra, x, z, yaw, pose, opts = {}) => {
      const a = new Actor(g, look(type, R, { ...extra, hiRes: opts.hi !== false }), { x: room.X(x), z: room.Z(z), team: opts.team || 'civ', weapon: opts.weapon });
      a.aimYaw = yaw; a.h.legsYaw = yaw; a.h.poseFn = pose; a.aim = false; this.cast.push(a); return a;
    };
    const S = room.seats;
    this.alex = mk('alex', this.alexLook, S.alex.x, S.alex.z, Math.PI, P.typing);
    this.marcus = mk('businessman', { top: 'shirt', topColor: 0xc8c4bc, tie: 0x6a1820, pants: 'slacks', pantsColor: 0x2a2a30, skin: 0x5a3622, hairStyle: 'buzz' }, S.marcus.x, S.marcus.z, Math.PI, P.phone);
    this.ken = mk('businessman', { top: 'shirt', topColor: 0xbfd0e0, pants: 'slacks', pantsColor: 0x303438, glasses: true }, S.ken.x, S.ken.z, Math.PI, P.typing);
    this.dana = mk('lady', { top: 'shirt', topColor: 0xd8c0d0, pants: 'slacks', pantsColor: 0x1a1a1e, hairStyle: 'long', hair: 0x4a2a14 }, -11.2, 7.0, Math.PI, P.copier);
    this.priya = mk('lady', { top: 'shirt', topColor: 0x8aa0c0, pants: 'slacks', pantsColor: 0x23262c, skin: 0x8a5537, hairStyle: 'long', hair: 0x0c0806 }, 4.6, 7.7, Math.PI * 0.85, P.coffee);
    const gun = (w, extra = {}, hi = false) => mk('enemy', extra, -14.3, room.liftA.z, Math.PI / 2, null, { team: 'enemy', weapon: w, hi });
    this.lead = gun('rifle', { build: 1.15, top: 'jacket', topColor: 0x1c2028, top2: 0x2a2f38, pantsColor: 0x23272e }, true);
    this.g2 = gun('smg', { topColor: 0x2a2d33 }); this.g3 = gun('pistol', { topColor: 0x30302c }, true); this.g4 = gun('shotgun', { topColor: 0x262a30 });
    [this.lead, this.g2, this.g3, this.g4].forEach((a, i) => { a.z = room.Z(room.liftA.z + [-0.35, 0.35, -0.35, 0.35][i]); a.x = room.X(i < 2 ? -13.9 : -14.7); a.aim = true; a.h.object.visible = false; });
    const folder = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.02), new THREE.MeshStandardMaterial({ map: labelTex([['PROJECT LANTERN', 'bold 46px Arial'], ['CLASSIFIED', 'bold 64px Impact, Arial']], '#c8a060', '#7a1010', '', 256, 340), roughness: 0.8 }));
    folder.visible = false; folder.position.set(0, -0.1, 0.06); this.lead.h.bones.handL.add(folder); this.folder = folder;
    // cutscene lighting: a soft key from beside the lens and a cool rim behind whoever the shot is about
    if (!this.room.key) {
      const key = new THREE.SpotLight(0xffe2c8, 0, 14, 0.55, 0.9, 1.4), rim = new THREE.SpotLight(0x9ec4ff, 0, 12, 0.5, 0.8, 1.4);
      room.root.add(key, key.target, rim, rim.target); room.key = key; room.rim = rim;
    }
    room.key.intensity = 5; room.rim.intensity = 7; room.rim.color.set(0x9ec4ff);
    // the film's own UI
    $('cine').classList.remove('hidden'); $('cine').classList.add('on'); $('cineSub').innerHTML = ''; $('cineCap').innerHTML = ''; $('cineTitle').className = 'ctitle';
    $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
    g.interior = room; g.city.root.visible = false;
    g.audio.stopMusic(0.5); g.audio.setRain(0.35);
    g.audio.listener = { x: room.X(0), z: room.Z(0) };
  }
  skip() { if (this.T > 1) this.end(); }
  end() {
    if (this.done) return; this.done = true;
    const g = this.g;
    for (const a of this.cast) g.scene.remove(a.h.object);
    this.room.key.intensity = 0; this.room.rim.intensity = 0;
    this.cast = []; this.room.root.visible = false; g.interior = null; g.city.root.visible = true;
    $('cine').classList.add('hidden'); $('cine').classList.remove('on');
    g.view.grade.uHurt.value = 0; g.audio.siren(false); g.audio.setRain(0); g.audio.stopMusic(0.4);
    $('fade').style.transition = 'opacity .8s'; $('fade').style.opacity = 1;
    setTimeout(() => { this.onDone?.(); }, 300);
  }
  // walk an actor through points (room coords) from scene time t0
  walk(a, pts, speed, t0) { this.walks = this.walks.filter((w) => w.a !== a); this.walks.push({ a, pts: pts.map(([x, z]) => V(this.room.X(x), 0, this.room.Z(z))), speed, t0, i: 0 }); }
  at(t, fn) { if (this.T >= t && !this.fired.has(t)) { this.fired.add(t); fn(); } }
  fire(a, target, w) {
    const g = this.g, mz = a.muzzlePos(), dir = target.clone().sub(mz).normalize();
    g.fx.muzzle(mz, dir, w === 'shotgun' ? 1.5 : 1); g.fx.tracer(mz, target); a.h.recoil = 1;
    g.audio.gun(a.weapon, a.x, a.z); g.fx.casing(mz.clone(), a.aimYaw); this.shake = Math.max(this.shake, 0.25);
  }
  ding() { const A = this.g.audio, C = A.ctx; if (!C) return; const t = C.currentTime; [[1318, 0], [1046, 0.45]].forEach(([f, d]) => { const o = C.createOscillator(); o.type = 'sine'; o.frequency.value = f; const gg = C.createGain(); gg.gain.setValueAtTime(0, t + d); gg.gain.linearRampToValueAtTime(0.25, t + d + 0.01); gg.gain.exponentialRampToValueAtTime(0.001, t + d + 1.6); o.connect(gg); gg.connect(A.sfx); gg.connect(A.verbSend); o.start(t + d); o.stop(t + d + 1.7); }); }
  smash() { const A = this.g.audio, C = A.ctx; if (!C) return; const t = C.currentTime; for (let i = 0; i < 14; i++) { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = rr(2500, 7000); const gg = C.createGain(); const d = i * 0.025 + R() * 0.05; gg.gain.setValueAtTime(0, t + d); gg.gain.linearRampToValueAtTime(0.06, t + d + 0.002); gg.gain.exponentialRampToValueAtTime(0.0005, t + d + rr(0.2, 0.6)); o.connect(gg); gg.connect(A.sfx); o.start(t + d); o.stop(t + d + 0.7); } A.crunch?.(this.room.X(9), this.room.Z(-3.5), 1); }
  ring() { const A = this.g.audio, C = A.ctx; if (!C) return; const t = C.currentTime, o = C.createOscillator(); o.frequency.value = 3900; const gg = C.createGain(); gg.gain.setValueAtTime(0.08, t); gg.gain.exponentialRampToValueAtTime(0.0005, t + 4.5); o.connect(gg); gg.connect(A.sfx); o.start(t); o.stop(t + 4.6); }
  lift(z, n) { const L = this.room.liftA; L.indMat.map.image.getContext('2d'); const c = L.indMat.map.image, x = c.getContext('2d'); x.fillStyle = '#050505'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#ff7a2a'; x.font = 'bold 110px "DIN Alternate", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), c.width / 2, c.height / 2); L.indMat.map.needsUpdate = true; void z; }
  say(i) { const [t0, who, text] = LINES[i];
    const sp = { MARCUS: this.marcus, ALEX: t0 < 40 ? this.alex : null, DANA: this.dana, 'TRIBE BLUE': t0 > 22 && t0 < 23 ? this.g3 : this.lead }[who];
    if (sp) { sp.talkUntil = this.T + 0.6 + text.length * 0.055; } const el = $('cineSub'); el.innerHTML = `<b>${who}</b> ${text}`; el.classList.add('show'); clearTimeout(this._st); this._st = setTimeout(() => el.classList.remove('show'), 2600 + text.length * 30); }
  caption(html) { $('cineCap').innerHTML = html; $('cineCap').classList.add('show'); }

  update(dt) {
    const g = this.g, room = this.room, X = (x) => room.X(x), Z = (z) => room.Z(z);
    if (this.done) return;
    this.T += dt * this.ts; const T = this.T, sdt = dt * this.ts;
    // ---------------------------------------------------------------- events
    this.at(0.2, () => { this.caption('<span>11:42 PM</span>HALCYON DATA · 31ST FLOOR'); });
    this.at(2.6, () => { $('cineCap').classList.remove('show'); });
    this.at(3.2, () => { $('fade').style.transition = 'opacity 1.6s'; $('fade').style.opacity = 0; });
    LINES.forEach((l, i) => this.at(l[0], () => this.say(i)));
    this.at(10.6, () => { this.alex.h.poseFn = P.typing; });
    this.at(13.9, () => this.lift(0, 29)); this.at(14.8, () => this.lift(0, 30)); this.at(15.7, () => { this.lift(0, 31); this.ding(); });
    this.at(16.4, () => { this.ts = 0.5; [this.lead, this.g2, this.g3, this.g4].forEach((a) => (a.h.object.visible = true));
      const L = room.liftA; room.tween(1.0, (k) => { L.L.position.z = Z(L.z - 0.33 - ease(k) * 0.62); L.Rr.position.z = Z(L.z + 0.33 + ease(k) * 0.62); });
      g.audio.startMusic('rock'); });
    this.at(16.9, () => { this.walk(this.lead, [[-10.2, 0.5]], 1.6, 16.9); this.walk(this.g2, [[-12, 0.9], [-10.8, -0.8]], 1.6, 17.1); this.walk(this.g3, [[-12, 0.1], [-10.8, 1.8]], 1.6, 17.4); this.walk(this.g4, [[-11.9, 0.5]], 1.4, 17.8); });
    this.at(19.6, () => { this.ts = 1; this.lead.h.poseFn = P.shootUp; this.lead.aim = true; });
    const row = room.panels.filter((p) => p.z < 0).sort((a, b) => a.x - b.x);
    [20.0, 20.13, 20.26, 20.6, 20.73, 20.86, 21.2, 21.33].forEach((t, i) => this.at(t, () => {
      const p = row[Math.min(row.length - 1, Math.floor(i / 2) + 1)] || row[0];
      this.fire(this.lead, V(X(p.x) + rr(-0.3, 0.3), 2.95, Z(p.z) + rr(-0.2, 0.2)), 'rifle');
      if (i % 2) room.burst(p);
      if (i === 0) room.burst(room.panels.find((q) => q.z > 0 && q.x === -10));
    }));
    this.at(21.0, () => { g.audio.voice('pain', this.dana.x, this.dana.z, true); this.dana.h.poseFn = P.cower; this.priya.h.poseFn = P.hands; });
    this.at(21.4, () => { this.alex.h.poseFn = P.cower; this.alex.z = Z(room.seats.alex.z + 0.25); this.ken.h.poseFn = P.cower; this.marcus.h.poseFn = P.hands; });
    this.at(21.6, () => { this.lead.h.poseFn = null; this.lead.aim = true; });
    this.at(21.5, () => { this.walk(this.g2, [[-8.6, -1.3]], 2.4, 21.5); this.walk(this.g3, [[-4.6, -0.9]], 2.4, 21.7); this.g3.aimYaw = Math.PI; });
    this.at(23.7, () => { const m = room.monitors.find((q) => q.id === 'a'); this.g2.h.punchT = 0; this.g2.h.punchSide = 1; g.audio.punch(this.g2.x, this.g2.z, 1);
      room.tween(0.45, (k) => { m.g.rotation.x = -ease(k) * 1.5; m.g.position.z = Z(m.z - 0.18 - ease(k) * 0.35); m.g.position.y = 0.76 - Math.max(0, k - 0.5) * 1.4; }); setTimeout(() => { m.scrMat.color.set(0x050505); g.audio.crunch(this.g2.x, this.g2.z, 0.6); room.sparks(V(X(m.x), 0.4, Z(m.z - 0.6)), 10); }, 420); });
    this.at(24.6, () => { this.fire(this.g2, V(X(-1.5), 1.18, Z(-2.68)), 'smg'); const m = room.monitors.find((q) => q.id === 'b'); m.scrMat.color.set(0x050505); room.sparks(V(X(-1.5), 1.18, Z(-2.65)), 14); room.shards(V(X(-1.5), 1.18, Z(-2.65)), 8, 0x223344); });
    this.at(24.0, () => { this.marcus.h.poseFn = P.cower; });
    this.at(25.0, () => { this.walk(this.lead, [[6.2, 0.5], [9.1, -2.5]], 2.6, 26.2); });
    this.at(34.1, () => { this.lead.h.punchT = 0; this.lead.h.punchSide = 1; });
    this.at(34.3, () => { room.glassDoor.visible = false; room.removeCollider(room.doorCol2); this.smash(); room.shards(V(X(9.1), 1.2, Z(-3.5)), 60); this.shake = 0.5; });
    this.at(34.8, () => { this.walk(this.lead, [[9.1, -5.5], [9.5, -7.5]], 2.2, 34.8); });
    this.at(36.9, () => { this.lead.aimYaw = Math.PI; room.tween(0.4, (k) => (room.drawer.position.z = room.drawer0 + ease(k) * 0.42)); g.audio.click(900, 0.3, this.lead.x, this.lead.z); });
    this.at(37.6, () => { this.folder.visible = true; this.lead.aim = false; this.lead.h.poseFn = (B) => { B.upperArmL.rotation.set(-1.15, 0, 0.25); B.foreArmL.rotation.set(-1.3, 0, 0); B.head.rotation.x = 0.3; }; });
    this.at(40.6, () => { this.lead.x = X(2.6); this.lead.z = Z(5.25); this.lead.h.poseFn = null; this.folder.visible = false; this.lead.aim = false; this.walk(this.lead, [[1.5, 6.0]], 2.0, 40.6); this.alex.aimYaw = 0.6; });
    this.at(44.6, () => { this.walk(this.lead, [[1.1, 5.2]], 2.6, 44.6); }); // one step closer before the blow
    this.at(45.55, () => { this.cutBlack = true; g.audio.punch(this.alex.x, this.alex.z, 2.5); this.ring(); g.audio.stopMusic(0.05); g.view.grade.uHurt.value = 1; $('fade').style.transition = 'none'; $('fade').style.opacity = 1; $('cineSub').classList.remove('show'); });
    this.at(46.5, () => { g.audio.siren(true); });
    this.at(49.4, () => { // aftermath
      for (const a of [this.lead, this.g2, this.g3, this.g4]) a.h.object.visible = false;
      this.alex.x = X(-3.0); this.alex.z = Z(0.6); this.alex.aimYaw = -Math.PI / 2; this.alex.h.legsYaw = -Math.PI / 2; this.alex.h.poseFn = P.dazed;
      this.ken.h.poseFn = P.cower; this.priya.x = X(-9.5); this.priya.z = Z(6.6); this.priya.h.poseFn = P.cower; this.priya.aimYaw = 2.4;
      for (const p of room.panels) if (!p.dead && R() < 0.5) room.burst(p);
      room.papers(70, V(X(-3), 0, Z(0.6))); room.hemiI = 0.18; room.hemi = 0x402020;
      g.view.grade.uHurt.value = 0.25; this.cutBlack = false; $('fade').style.transition = 'opacity 1.4s'; $('fade').style.opacity = 0; });
    this.at(55.2, () => { $('fade').style.transition = 'opacity .25s'; $('fade').style.opacity = 1; $('cineSub').classList.remove('show'); });
    this.at(55.6, () => { g.audio.boom(room.X(0), room.Z(0), 1.6); g.audio.siren(false); const el = $('cineTitle'); el.innerHTML = 'RECLIP<br><span>RAMPAGE</span><small>Tribe Blue run things from the Grand Meridian Hotel. Get armed first.</small>'; el.className = 'ctitle show'; });
    this.at(61.0, () => this.end());
    if (this.done) return;
    // emergency strobe in the aftermath
    room.emergency.intensity = T > 49.4 ? (Math.sin(T * 5) > 0 ? 9 : 1.5) : 0;
    // ---------------------------------------------------------------- walking
    for (const w of this.walks) {
      if (T < w.t0 || w.i >= w.pts.length) continue;
      const a = w.a, p = w.pts[w.i], dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz);
      if (d < 0.08) { w.i++; if (w.i >= w.pts.length) { a.vx = a.vz = 0; } continue; }
      const s = Math.min(w.speed, d / Math.max(sdt, 1e-3)); a.vx = dx / d * s; a.vz = dz / d * s;
      a.x += a.vx * sdt; a.z += a.vz * sdt; if (a.aim || a.team === 'enemy') a.aimYaw = Math.atan2(dx, dz);
    }
    this.walks = this.walks.filter((w) => w.i < w.pts.length);
    // leader keeps his eyes (and gun) on Alex at the end
    if (T > 41.6 && T < 45.6) this.lead.aimYaw = Math.atan2(this.alex.x - this.lead.x, this.alex.z - this.lead.z);
    if (T > 23 && T < 30) this.g3.aimYaw = Math.atan2(this.marcus.x - this.g3.x, this.marcus.z - this.g3.z);
    for (const a of this.cast) {
      a.h.object.position.set(a.x, 0, a.z);
      if (a.h.poseFn && !a.vx && !a.vz) a.h.legsYaw = a.aimYaw;
      a.h.update(sdt, { vx: a.vx, vz: a.vz, aimYaw: a.aimYaw, aiming: a.aim });
      a.cool = Math.max(0, (a.cool || 0) - sdt);
      a.h.talk = a.talkUntil > this.T ? 1 : 0;
    }
    room.update(sdt, T);
    g.fx.update(sdt, () => false);
    // ---------------------------------------------------------------- camera
    const cam = g.camera; let pos, tgt, fov = 40, roll = 0, hand = 0.6;
    const k = (a, b) => ease(THREE.MathUtils.clamp((T - a) / (b - a), 0, 1));
    const hd = (o) => this.alex.h.bones.head.getWorldPosition(new THREE.Vector3()).add(o || V(0, 0, 0));
    if (T < 7.6) { const q = k(3.2, 7.6); pos = V(X(-0.1 - q * 0.9), 1.78 - q * 0.3, Z(8.4 - q * 3.2)); tgt = V(X(-1.5), 1.05, Z(2.8)); fov = 38; }
    else if (T < 10.5) { const q = k(7.6, 10.5); pos = V(X(-0.7), 1.32, Z(2.9 - q * 0.05)); tgt = hd(V(0, -0.12, 0)); fov = 38 - q * 4; hand = 0.35; } // Alex, three-quarter front, lit by his screen
    else if (T < 14) { const q = k(10.5, 14); pos = V(X(-4.7), 1.36, Z(-2.15 + q * 0.05)); tgt = this.marcus.h.bones.head.getWorldPosition(new THREE.Vector3()).add(V(0, -0.12, 0)); fov = 38 - q * 4; hand = 0.35; }
    else if (T < 16.4) { const q = k(14, 16.4); pos = V(X(-9.3 - q * 0.9), 1.55, Z(0.5)); tgt = V(X(-13), 1.75 + q * 0.2, Z(0.5)); fov = 34; hand = 0.3; }
    else if (T < 19.6) { const q = k(16.4, 19.6); pos = V(X(-6.4 + q * 0.5), 0.42, Z(1.7 - q * 0.3)); tgt = V(X(-12.4), 1.5, Z(0.5)); fov = 46; roll = -0.05; hand = 0.4; }
    else if (T < 23.5) { pos = V(X(5.2), 2.7, Z(7.6)); tgt = V(X(-7), 0.9, Z(0)); fov = 46; hand = 0.5; }
    else if (T < 26.5) { const q = k(23.5, 26.5); pos = V(X(-9.8 + q * 0.8), 1.55, Z(1.9)); tgt = V(this.g2.x, 1.0, this.g2.z - 0.4); fov = 40; hand = 1.6; }
    else if (T < 30) { pos = V(X(-3.4), 0.14, Z(1.2)); tgt = V(X(-9.5), 0.38, Z(0.45)); fov = 38; hand = 0.3; }
    else if (T < 35.8) { pos = V(X(5.4), 1.55, Z(0.2)); tgt = V(X(9.3), 1.2, Z(-4.4)); fov = 42; hand = 0.8; }
    else if (T < 38.6) { pos = V(X(11.4), 1.65, Z(-4.4)); tgt = V(X(9.4), 0.95, Z(-7.6)); fov = 42; hand = 0.6; }
    else if (T < 40.6) { const f = this.folder.getWorldPosition(new THREE.Vector3()), y = this.lead.aimYaw; pos = f.clone().add(V(Math.cos(y) * 0.62, 0.12, -Math.sin(y) * 0.62)); tgt = f; fov = 34; hand = 0.4; this.folder.lookAt(pos); this.folder.rotateZ(Math.sin(T * 2) * 0.04); }
    else if (T < 45.6) { const q = k(40.6, 45.6), h = hd(), d = V(this.lead.x - h.x, 0, this.lead.z - h.z).normalize(); pos = h.addScaledVector(d, 0.22).add(V(0, 0.02, 0)); tgt = this.lead.h.bones.head.getWorldPosition(new THREE.Vector3()).add(V(0, -0.22, 0)); fov = 38 - q * 8; roll = 0.05; hand = 0.6;
      const hit = k(45.22, 45.55); if (hit > 0) { pos.lerp(tgt, hit * hit * 0.45); roll += hit * 0.5; fov += hit * 6; } } // the blow: Alex's view lurches into him
    else if (T < 49.4) { pos = V(X(0), 1.6, Z(6)); tgt = V(X(0), 1, Z(0)); }
    else { const a = (T - 49.4) * 0.12 + 0.6; pos = V(X(-3) + Math.sin(a) * 3.4, 1.55, Z(0.6) + Math.cos(a) * 3.4); tgt = V(X(-3), 1.3, Z(0.6)); fov = 40; hand = 0.4; }
    // key light beside the lens, rim light behind the subject
    { const subj = tgt.clone(), side = V(0, 0, 0).subVectors(subj, pos).normalize(), right = V(side.z, 0, -side.x);
      room.key.position.copy(pos).addScaledVector(right, 1.1).add(V(0, 0.7, 0)); room.key.target.position.copy(subj);
      room.rim.position.copy(subj).addScaledVector(side, 2.2).addScaledVector(right, -0.8).add(V(0, 1.4, 0)); room.rim.target.position.copy(subj);
      const wide = pos.distanceTo(subj) > 6; room.key.intensity = this.cutBlack ? 0 : wide ? 2.5 : 5; room.rim.intensity = this.cutBlack ? 0 : wide ? 4 : 7;
      if (T > 49.4) { room.rim.color.set(0xff3020); room.key.intensity *= 0.5; } }
    const n = this.T, s = this.shake; this.shake = Math.max(0, this.shake - dt * 1.5);
    pos.x += (Math.sin(n * 1.1) * 0.012 + Math.sin(n * 2.7) * 0.006) * hand + (R() - 0.5) * s * 0.12;
    pos.y += (Math.sin(n * 1.7) * 0.01) * hand + (R() - 0.5) * s * 0.1;
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(tgt); if (roll) cam.rotateZ(roll);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // lights + grade
    g._lightFocus = tgt.clone().lerp(pos, 0.3); g.updateLights(true);
    g.moon.position.set(room.X(-4), 40, room.Z(-10)); g.moon.target.position.set(room.X(0), 0, room.Z(0)); g.moon.target.updateMatrixWorld();
    g.updateDay();
    if (T > 49.4) g.view.grade.uHurt.value = Math.max(0.08, g.view.grade.uHurt.value - dt * 0.05);
    else if (g.view.grade.uHurt.value > 0 && !this.cutBlack) g.view.grade.uHurt.value = Math.max(0, g.view.grade.uHurt.value - dt);
    g.audio.listener = { x: pos.x, z: pos.z };
    g.view.grade.uTime.value = g.time;
    g.view.composer.render();
  }
}

// the empty office after hours, slowly drifting: the main-menu backdrop
export function menuBackdrop(g, room, dt) {
  if (!room.built) { room.build(); room.built = true; room.reset(); }
  room.root.visible = true; g.interior = room; g.city.root.visible = false;
  const t = (g._menuT = (g._menuT || 0) + dt), cam = g.camera;
  const a = t * 0.03;
  cam.position.set(room.X(-6 + Math.sin(a) * 4.5), 1.6 + Math.sin(t * 0.21) * 0.08, room.Z(6.4 + Math.cos(a * 1.3) * 0.6));
  cam.up.set(0, 1, 0); cam.lookAt(room.X(-1.5 + Math.sin(a * 0.7) * 2), 1.05, room.Z(-1)); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); }
  room.update(dt, t);
  g._lightFocus = V(room.X(-2), 0, room.Z(2)); g.updateLights(true);
  g.moon.position.set(room.X(-4), 40, room.Z(-10)); g.moon.target.position.set(room.X(0), 0, room.Z(0)); g.moon.target.updateMatrixWorld();
  g.updateDay();
}

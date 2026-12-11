// STREET RACE: three laps of an underground circuit under Southside, against three local drivers.
// Everything here is built in code: the car-park circuit, the car handling, the rivals, the engine sound.
import * as THREE from 'three';
import { Room, MAT, POSE } from './interiors.js';
import { makeCar } from './props.js';

const TAU = Math.PI * 2;
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const clamp = THREE.MathUtils.clamp;
const LAPS = 3;
const HALF_W = 6.5;           // half the track width (m)
const STEP = 1.0;             // centreline sample spacing (m)
const S = 1.5;                // circuit scale
const SY = 41 * S;            // z of the start straight

// circuit centreline, in room-local metres. Clockwise from the start line on the north straight.
const PTS = [
  [-30, 40], [0, 41], [32, 40], [54, 34], [63, 18], [62, 2], [54, -10], [60, -24], [56, -40], [38, -48],
  [18, -42], [8, -26], [-8, -16], [-24, -26], [-42, -44], [-60, -38], [-67, -16], [-62, 8], [-58, 26], [-48, 38],
];

// ---------------------------------------------------------------- canvas textures
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t;
}
function speckle(x, w, h, n, base, spread, size = 2) {
  for (let i = 0; i < n; i++) { const v = base + (Math.random() - 0.5) * spread; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * w, Math.random() * h, size * Math.random() + 0.5, size * Math.random() + 0.5); }
}
const asphaltTex = () => canvasTex(512, 1024, (x, w, h) => {
  x.fillStyle = '#34353a'; x.fillRect(0, 0, w, h); speckle(x, w, h, 26000, 52, 34, 2);
  // rubbered-in racing line, darker down the middle-ish
  const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,.28)'); g.addColorStop(0.62, 'rgba(0,0,0,.22)'); g.addColorStop(0.85, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // oil stains and patched cracks
  for (let i = 0; i < 14; i++) { const r = 10 + Math.random() * 40; const rg = x.createRadialGradient(0, 0, 0, 0, 0, r); rg.addColorStop(0, 'rgba(8,8,10,.45)'); rg.addColorStop(1, 'rgba(8,8,10,0)'); x.save(); x.translate(w * (0.25 + Math.random() * 0.5), Math.random() * h); x.scale(1, 1.6); x.fillStyle = rg; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.restore(); }
  x.strokeStyle = 'rgba(12,12,14,.7)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (Math.random() - 0.5) * 40; py += 12 + Math.random() * 20; x.lineTo(px, py); } x.stroke(); }
  // painted edge lines, a bit worn
  x.fillStyle = 'rgba(225,225,215,.85)'; x.fillRect(w * 0.025, 0, w * 0.022, h); x.fillRect(w * 0.953, 0, w * 0.022, h);
  x.fillStyle = '#34353a'; for (let i = 0; i < 40; i++) { const side = Math.random() < 0.5 ? 0.025 : 0.953; x.fillRect(w * side, Math.random() * h, w * 0.022, 2 + Math.random() * 6); }
}, [1, 1]);
const concreteTex = (light = 1) => canvasTex(512, 512, (x, w, h) => {
  const b = Math.round(70 * light); x.fillStyle = `rgb(${b},${b},${b + 3})`; x.fillRect(0, 0, w, h); speckle(x, w, h, 14000, b, 30, 2);
  for (let i = 0; i < 10; i++) { const rg = x.createRadialGradient(0, 0, 0, 0, 0, 60); rg.addColorStop(0, 'rgba(20,18,16,.25)'); rg.addColorStop(1, 'rgba(20,18,16,0)'); x.save(); x.translate(Math.random() * w, Math.random() * h); x.fillStyle = rg; x.fillRect(-60, -60, 120, 120); x.restore(); }
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); // slab joints
}, [1, 1]);
const barrierTex = () => canvasTex(512, 64, (x, w, h) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#c8202a' : '#e6e2da'; x.fillRect(i * w / 8, 0, w / 8, h); }
  speckle(x, w, h, 3000, 120, 120, 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, h - 10, w, 10); // scuffed base
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(20,20,20,${0.2 + Math.random() * 0.4})`; x.fillRect(Math.random() * w, h * 0.3 + Math.random() * h * 0.5, 10 + Math.random() * 50, 2 + Math.random() * 3); } // tyre rubs
}, [1, 1]);
const hazardTex = () => canvasTex(256, 64, (x, w, h) => {
  x.fillStyle = '#d9a812'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; for (let i = -2; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 16 + h, h); x.lineTo(i * 32 + h, h); x.fill(); }
  speckle(x, w, h, 900, 90, 80, 2);
}, [1, 1]);
function signTex(text, fg, bg, w = 1024, h = 160, font = '800 110px "Avenir Next Condensed","Arial Narrow",sans-serif') {
  return canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + 6); });
}

// ---------------------------------------------------------------- engine sound (one per car)
class Engine {
  constructor(audio, loud) {
    this.a = audio; this.ok = !!audio.ctx; if (!this.ok) return;
    const C = audio.ctx;
    this.o1 = C.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = C.createOscillator(); this.o2.type = 'square';
    this.o3 = C.createOscillator(); this.o3.type = 'sawtooth'; this.o3.detune.value = 9;
    const shaper = C.createWaveShaper(); const curve = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 2.6); } shaper.curve = curve;
    this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 600; this.lp.Q.value = 2.5;
    this.mix = C.createGain(); this.mix.gain.value = 0.0;
    const m1 = C.createGain(); m1.gain.value = 0.35; const m2 = C.createGain(); m2.gain.value = 0.25; const m3 = C.createGain(); m3.gain.value = 0.25;
    this.o1.connect(m1); this.o2.connect(m2); this.o3.connect(m3); m1.connect(shaper); m2.connect(shaper); m3.connect(shaper); shaper.connect(this.lp); this.lp.connect(this.mix);
    // tyres: band-passed noise that rises with slip
    this.n = C.createBufferSource(); this.n.buffer = audio.noiseBuf; this.n.loop = true;
    this.bp = C.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.frequency.value = 1500; this.bp.Q.value = 6;
    this.sq = C.createGain(); this.sq.gain.value = 0; this.n.connect(this.bp); this.bp.connect(this.sq);
    this.pan = C.createStereoPanner(); this.out = C.createGain(); this.out.gain.value = loud ? 0.55 : 0.4;
    this.mix.connect(this.pan); this.sq.connect(this.pan); this.pan.connect(this.out); this.out.connect(audio.sfx);
    const send = C.createGain(); send.gain.value = 0.25; this.out.connect(send); send.connect(audio.verbSend); // the car park rings
    for (const o of [this.o1, this.o2, this.o3, this.n]) o.start();
  }
  set(rpm, throttle, slip, x, z, listener) {
    if (!this.ok) return; const C = this.a.ctx, t = C.currentTime;
    const f = rpm / 60 * 2; // four-cylinder: two firings per revolution
    this.o1.frequency.setTargetAtTime(f, t, 0.03); this.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03); this.o3.frequency.setTargetAtTime(f * 1.01, t, 0.03);
    this.lp.frequency.setTargetAtTime(380 + throttle * 2200 + rpm * 0.12, t, 0.05);
    this.mix.gain.setTargetAtTime(0.12 + throttle * 0.22, t, 0.05);
    this.sq.gain.setTargetAtTime(clamp((slip - 2.5) * 0.04, 0, 0.22), t, 0.04);
    let att = 1, pan = 0;
    if (listener) { const dx = x - listener.x, dz = z - listener.z, d = Math.hypot(dx, dz); att = 1 / (1 + d * d * 0.006); pan = clamp(dx / 25, -1, 1); }
    this.pan.pan.setTargetAtTime(pan, t, 0.05); this.out.gain.setTargetAtTime(att * this.base(), t, 0.05);
  }
  base() { return this._base ?? 0.5; }
  stop() { if (!this.ok) return; const t = this.a.ctx.currentTime; this.out.gain.setTargetAtTime(0, t, 0.1); setTimeout(() => { for (const o of [this.o1, this.o2, this.o3, this.n]) try { o.stop(); } catch (e) {} this.out.disconnect(); }, 500); }
}

// ---------------------------------------------------------------- a car: model + handling
const GEARS = [0, 10, 17.5, 25, 32.5, 40, 99]; // upshift speeds (m/s)
class Car {
  constructor(room, kind, color, name, isPlayer) {
    this.room = room; this.name = name; this.isPlayer = isPlayer;
    const m = this.mesh = makeCar(kind, color); m.userData.race = true;
    // tinted race glass, its own brake lights, a driver in the seat, wheels we can turn
    const tint = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82, clearcoat: 1 });
    this.wheels = []; this.tails = [];
    const brake = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 1.2 });
    m.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material?.transmission > 0.5) o.material = tint;
      if (o.material?.emissive && o.material.emissive.r > 0.9 && o.material.emissive.g < 0.2) { o.material = brake; this.tails.push(o); }
      const p = o.geometry?.parameters; if (p && o.geometry.type === 'CylinderGeometry' && (p.radiusTop === 0.36 || p.radiusTop === 0.22)) this.wheels.push(o);
    });
    this.brakeMat = brake;
    this.front = this.wheels.filter((w) => w.position.x > 0); this.wheels.forEach((w) => { w.userData.z0 = w.position.z; });
    const driver = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.7 })); driver.position.set(-0.15, 1.16, 0.38); m.add(driver);
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.5), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.8 })); shoulders.position.set(-0.2, 0.92, 0.38); m.add(shoulders);
    room.add(m);
    // racing numbers on the doors
    this.x = 0; this.z = 0; this.a = 0; this.vx = 0; this.vz = 0; this.w = 0; this.steer = 0;
    this.lap = 0; this.half = false; this.idx = 0; this.finished = false; this.place = 0; this.finishT = 0;
    this.thr = 0; this.brk = 0; this.hb = 0; this.slip = 0; this.rpm = 900; this.gear = 1; this.spin = 0; this.shiftT = 0;
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get fwd() { return this.vx * Math.sin(this.a) + this.vz * Math.cos(this.a); }
  place3d() {
    const m = this.mesh; m.position.set(this.x, 0, this.z); m.rotation.set(0, this.a - Math.PI / 2, 0);
    // body roll and pitch from cornering and braking
    m.rotateX(clamp(-this.w * this.fwd * 0.004, -0.06, 0.06)); m.rotateZ(clamp((this.brk - this.thr * 0.5) * 0.02, -0.03, 0.03));
    for (const w of this.wheels) { w.rotation.set(0, 0, 0); if (this.front.includes(w)) w.rotation.y = this.steer; w.rotateZ(-this.spin); }
    this.brakeMat.emissiveIntensity = this.brk > 0.1 ? 2.6 : 0.9;
  }
  // one physics step. thr/brk in 0..1, steer -1..1 (positive = right), hb 0/1
  step(dt, thr, brk, steerIn, hb) {
    const vf0 = this.fwd;
    const maxSteer = 0.52 / (1 + Math.abs(vf0) / 20);
    this.steer += (steerIn * maxSteer - this.steer) * Math.min(1, dt * 9);
    const fx = Math.sin(this.a), fz = Math.cos(this.a), sx = Math.cos(this.a), sz = -Math.sin(this.a);
    let vf = this.vx * fx + this.vz * fz, vs = this.vx * sx + this.vz * sz;
    const top = this.top || 46;
    if (thr > 0) vf += thr * 15.5 * Math.pow(Math.max(0, 1 - vf / top), 0.55) * dt * (this.shiftT > 0 ? 0.35 : 1);
    if (brk > 0) { if (vf > 0.8) vf -= brk * 24 * dt; else vf = Math.max(-9, vf - brk * 7 * dt); }
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 6 * dt);
    vf -= (0.00075 * vf * Math.abs(vf) + 0.35 * Math.sign(vf) * (thr > 0 ? 0 : 1)) * dt;
    // yaw follows the front wheels; grip decides how quickly the body obeys
    const wantW = -vf * Math.tan(this.steer) / 2.7; // right steer turns the heading clockwise (a decreases)
    const grip = hb ? 1.6 : 7.5 - Math.min(3.5, Math.abs(vf) * 0.05);
    this.w += (wantW - this.w) * Math.min(1, dt * (hb ? 2.5 : 8)) + (hb ? -this.steer * Math.abs(vf) * 0.02 * dt : 0);
    vs *= Math.exp(-grip * dt);
    this.slip = Math.abs(vs) + (hb ? Math.abs(vf) * 0.15 : 0) + (thr > 0.9 && vf < 8 && vf > 0 ? 3.5 - vf * 0.4 : 0);
    this.vx = fx * vf + sx * vs; this.vz = fz * vf + sz * vs;
    this.a += this.w * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.spin += vf * dt / 0.36;
    // gearbox and revs
    const s = Math.abs(vf); this.shiftT -= dt;
    let gr = 1; while (gr < GEARS.length - 2 && s > GEARS[gr]) gr++;
    if (gr !== this.gear) { if (gr > this.gear) this.shiftT = 0.18; this.gear = gr; }
    const lo = GEARS[gr - 1], hi = GEARS[gr];
    const target = (vf < 0 ? 1500 + s * 300 : 1000 + clamp((s - lo) / (hi - lo), 0, 1) * 5600) + (thr > 0 && s < 3 ? 1800 * thr : 0);
    this.rpm += (Math.min(7400, target) - this.rpm) * Math.min(1, dt * (this.shiftT > 0 ? 30 : 10));
    this.thr = thr; this.brk = brk; this.hb = hb;
  }
}

// ---------------------------------------------------------------- the circuit room
export class RaceTrack extends Room {
  constructor(g) {
    super(g, 1200, 1100, 150 * S, 110 * S, 'SOUTHSIDE UNDERGROUND');
    this.music = 'rock';
    Object.assign(this, { fog: 0x0b0c0f, fogD: 0.009, hemi: 0x6a707c, hemiI: 2.1, moon: 0.05, exposure: 1.55, bloom: 0.7, env: 0.35 });
    this.driving = false;
  }
  // ---- geometry helpers along the centreline
  sampleTrack() {
    const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(this.X(x * S), 0, this.Z(z * S))), true, 'centripetal');
    const len = curve.getLength(), N = this.N = Math.round(len / STEP);
    this.len = len; this.C = []; this.T = []; this.Nn = [];
    const pts = curve.getSpacedPoints(N);
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[(i + 1) % N]; const t = new THREE.Vector3().subVectors(q, p).normalize();
      this.C.push(p); this.T.push(t); this.Nn.push(new THREE.Vector3(t.z, 0, -t.x)); // normal points to the LEFT of travel
    }
    // safe cornering speed at each sample (from curvature), then smoothed backwards so cars brake in time
    const vmax = this.vmax = new Array(N);
    for (let i = 0; i < N; i++) {
      const a = this.T[(i - 4 + N) % N], b = this.T[(i + 4) % N]; const ang = Math.acos(clamp(a.dot(b), -1, 1)); const k = ang / (8 * STEP);
      vmax[i] = Math.min(46, Math.sqrt(15.5 / Math.max(k, 1e-4)));
    }
    for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) { const n = vmax[(i + 1) % N]; vmax[i] = Math.min(vmax[i], Math.sqrt(n * n + 2 * 15 * STEP)); }
  }
  nearest(x, z, guess) {
    // search a window round the last known sample; full search when lost
    const N = this.N; let best = guess ?? 0, bd = Infinity;
    const scan = (a, b) => { for (let k = a; k <= b; k++) { const i = (k + N) % N, c = this.C[i]; const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = i; } } };
    if (guess === undefined) scan(0, N - 1); else { scan(guess - 25, guess + 25); if (bd > 400) scan(0, N - 1); }
    return best;
  }
  ribbon(offA, offB, y0, y1, mat, vScale, uFlip) {
    // a strip between two lateral offsets (and heights), running the full loop
    const N = this.N, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const c = this.C[i % N], n = this.Nn[i % N], v = (i * STEP) / vScale;
      pos.push(c.x + n.x * offA, y0, c.z + n.z * offA, c.x + n.x * offB, y1, c.z + n.z * offB);
      uv.push(uFlip ? 1 : 0, v, uFlip ? 0 : 1, v);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.root.add(m); return m;
  }

  build() {
    this.sampleTrack();
    const M = MAT, N = this.N;
    // ground: old car-park slab, painted bays
    const slab = new THREE.MeshStandardMaterial({ map: concreteTex(0.85), roughness: 0.82 }); slab.map.repeat.set(this.w / 8, this.d / 8);
    const fl = this.add(new THREE.Mesh(new THREE.PlaneGeometry(this.w + 30, this.d + 30), slab), false); fl.rotation.x = -Math.PI / 2; fl.position.set(this.cx, -0.01, this.cz);
    // the track itself, with kerbs either side
    const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.62, metalness: 0.05 });
    const road = this.ribbon(-HALF_W, HALF_W, 0.02, 0.02, asphalt, 18); road.material.side = THREE.DoubleSide;
    const kerbT = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#c8202a'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e4dc'; x.fillRect(0, 0, w, h / 2); speckle(x, w, h, 300, 110, 80, 2); });
    const kerb = new THREE.MeshStandardMaterial({ map: kerbT, roughness: 0.55 });
    this.ribbon(-HALF_W - 0.9, -HALF_W, 0.05, 0.05, kerb, 3); this.ribbon(HALF_W, HALF_W + 0.9, 0.05, 0.05, kerb, 3, true);
    // jersey barriers both sides (sloped face, flat top)
    const bar = new THREE.MeshStandardMaterial({ map: barrierTex(), roughness: 0.7 });
    for (const s of [-1, 1]) {
      const e = HALF_W + 1.1;
      this.ribbon(s * e, s * (e + 0.25), 0.0, 0.55, bar, 8, s > 0);
      this.ribbon(s * (e + 0.25), s * (e + 0.4), 0.55, 0.95, bar, 8, s > 0);
      this.ribbon(s * (e + 0.4), s * (e + 0.6), 0.95, 0.95, bar, 8);
    }
    // a skid-marked floor: start/finish chequers
    const chk = canvasTex(256, 64, (x, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#eee'; x.fillRect(i * 16, j * 16, 16, 16); } });
    const c0 = this.C[0], t0 = this.T[0];
    const line = this.add(new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, 1.6), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6 })), false);
    line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(t0.x, t0.z) + Math.PI / 2; line.position.set(c0.x, 0.03, c0.z);
    // grid boxes
    for (let k = 1; k <= 4; k++) { const i = (N - 9 * k) % N, c = this.C[(i + N) % N], n = this.Nn[(i + N) % N], side = k % 2 ? -2.6 : 2.6; const b = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5), new THREE.MeshBasicMaterial({ color: 0xdedad0, transparent: true, opacity: 0.5 })), false); b.rotation.x = -Math.PI / 2; b.rotation.z = Math.atan2(t0.x, t0.z); b.position.set(c.x + n.x * side, 0.03, c.z + n.z * side); const inner = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.7), new THREE.MeshStandardMaterial({ map: asphalt.map, roughness: 0.6 })), false); inner.rotation.copy(b.rotation); inner.position.copy(b.position).setY(0.035); }

    // the concrete deck above, beams, pillars
    const ceilM = new THREE.MeshStandardMaterial({ map: concreteTex(0.7), roughness: 0.9 }); ceilM.map.repeat.set(this.w / 10, this.d / 10);
    const ceil = this.add(new THREE.Mesh(new THREE.PlaneGeometry(this.w + 30, this.d + 30), ceilM), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(this.cx, 6.2, this.cz); ceil.castShadow = false;
    const beamM = new THREE.MeshStandardMaterial({ map: concreteTex(0.62), roughness: 0.9 });
    for (let x = -this.w / 2 - 10; x <= this.w / 2 + 10; x += 12) { const b = this.box(0.6, 0.7, this.d + 30, beamM, x, 5.85, 0); b.castShadow = false; }
    const pillarM = new THREE.MeshStandardMaterial({ map: concreteTex(1.0), roughness: 0.8 }); const hz = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6 }); hz.map.repeat.set(2, 1);
    this.pillars = [];
    const levelT = signTex('B2', '#111', '#d9a812', 128, 128, '800 90px "Avenir Next Condensed","Arial Narrow",sans-serif');
    for (let x = -this.w / 2 - 6; x <= this.w / 2 + 6; x += 12) for (let z = -this.d / 2 - 6; z <= this.d / 2 + 6; z += 14) {
      const i = this.nearest(this.X(x), this.Z(z)), c = this.C[i]; const d = Math.hypot(c.x - this.X(x), c.z - this.Z(z));
      if (d < HALF_W + 3.2) continue;
      this.box(0.8, 5.9, 0.8, pillarM, x, 2.95, z, { cast: true });
      this.box(0.84, 1.0, 0.84, hz, x, 0.5, z, { cast: false });
      const s = this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: levelT, roughness: 0.6 })), false); s.position.set(this.X(x), 2.6, this.Z(z) + 0.41);
      this.pillars.push({ x: this.X(x), z: this.Z(z) });
    }
    // outer walls
    const wallM = new THREE.MeshStandardMaterial({ map: concreteTex(0.8), roughness: 0.85 }); wallM.map.repeat.set(12, 1);
    for (const [w, d, x, z] of [[this.w + 30, 0.6, 0, -this.d / 2 - 15], [this.w + 30, 0.6, 0, this.d / 2 + 15], [0.6, this.d + 30, -this.w / 2 - 15, 0], [0.6, this.d + 30, this.w / 2 + 15, 0]]) this.box(w, 6.2, d, wallM, x, 3.1, z, { cast: false });

    // strip lights hung above the track every few metres; every other one is a real light
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8f0ff).multiplyScalar(2.2), toneMapped: false });
    const housing = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.6 });
    for (let i = 0, k = 0; i < N; i += 13, k++) {
      const c = this.C[i], t = this.T[i]; const yaw = Math.atan2(t.x, t.z);
      const h = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 2.4), housing), false); h.position.set(c.x, 5.35, c.z); h.rotation.y = yaw + Math.PI / 2;
      const tb = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 2.2), tube), false); tb.position.set(c.x, 5.29, c.z); tb.rotation.y = yaw + Math.PI / 2;
      if (k % 2 === 0) this.g.city.lights.push({ x: c.x, y: 5.1, z: c.z, color: new THREE.Color(0xdfe8ff), intensity: 34, dist: 24, flicker: k === 8 });
    }
    // a few sodium lamps out in the bays, so the dark corners aren't empty
    for (const [x0, z0] of [[-40, 0], [20, 0], [30, -22], [-20, 18], [0, -52], [-70, 45], [70, -50]]) { const x = x0 * S, z = z0 * S; this.g.city.lights.push({ x: this.X(x), y: 5, z: this.Z(z), color: new THREE.Color(0xffb060), intensity: 14, dist: 18 }); const lm = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), M.glow(0xffb060, 3)), false); lm.position.set(this.X(x), 5.4, this.Z(z)); }

    // neon along the north wall behind the start straight, and the race organiser's banner over the grid
    for (const [c, z] of [[0xff2bd6, -this.d / 2 - 14.6], [0x2bd9ff, -this.d / 2 - 14.6]]) void c, void z;
    const neonA = this.add(new THREE.Mesh(new THREE.BoxGeometry(70, 0.08, 0.08), M.glow(0xff2bd6, 2.2)), false); neonA.position.set(this.X(-5), 3.4, this.Z(SY + 13));
    const neonB = this.add(new THREE.Mesh(new THREE.BoxGeometry(70, 0.08, 0.08), M.glow(0x2bd9ff, 2.2)), false); neonB.position.set(this.X(-5), 0.5, this.Z(SY + 13));
    this.g.city.lights.push({ x: this.X(-5), y: 2.5, z: this.Z(SY + 11), color: new THREE.Color(0xff3fd0), intensity: 10, dist: 16 });
    // gantry over the start line: banner + start lights
    const yaw0 = Math.atan2(t0.x, t0.z);
    const gant = new THREE.Group(); gant.position.set(c0.x, 0, c0.z); gant.rotation.y = yaw0; this.root.add(gant);
    const steel = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.8 });
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 0.3), steel); leg.position.set(s * (HALF_W + 1.9), 2.6, 0); leg.castShadow = true; gant.add(leg); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 4.2, 0.5, 0.4), steel); beam.position.set(0, 4.95, 0); gant.add(beam);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.4), new THREE.MeshBasicMaterial({ map: signTex('SOUTHSIDE UNDERGROUND', '#ff3fd0', '#0b0b10'), toneMapped: false })); ban.position.set(0, 4.25, -0.22); ban.rotation.y = Math.PI; gant.add(ban);
    const ban2 = ban.clone(); ban2.position.z = 0.22; ban2.rotation.y = 0; gant.add(ban2);
    this.lamps = [];
    for (let i = 0; i < 5; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.3), steel); box.position.set(-1.4 + i * 0.7, 5.45, 0); gant.add(box);
      const mat = new THREE.MeshBasicMaterial({ color: 0x1a0505, toneMapped: false }); const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), mat); bulb.position.set(-1.4 + i * 0.7, 5.45, -0.16); bulb.rotation.y = Math.PI; gant.add(bulb); this.lamps.push(mat);
    }
    // parked cars in the bays: the crowd came in them
    const kinds = ['sedan', 'sports', 'van', 'sedan', 'taxi', 'sports', 'sedan'];
    let n = 0;
    for (let x = -this.w / 2 + 2; x < this.w / 2 - 2 && n < 26; x += 3.4) for (const z of [-this.d / 2 - 11, this.d / 2 + 11]) {
      const i = this.nearest(this.X(x), this.Z(z)), c = this.C[i]; if (Math.hypot(c.x - this.X(x), c.z - this.Z(z)) < HALF_W + 5 || Math.random() < 0.35) continue;
      const car = makeCar(kinds[n % kinds.length]); car.position.set(this.X(x), 0, this.Z(z)); car.rotation.y = z < 0 ? Math.PI / 2 : -Math.PI / 2; car.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); this.root.add(car); n++;
    }
    // skid marks (ring buffer of dark quads) and tyre smoke
    this.skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.6), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, depthWrite: false }), 2400);
    this.skids.count = 0; this.skidI = 0; this.skids.frustumCulled = false; this.root.add(this.skids);
    const smokeT = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(220,220,225,.55)'); g.addColorStop(1, 'rgba(220,220,225,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
    this.smoke = []; for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; this.root.add(s); this.smoke.push({ s, t: 9 }); }
    this.smokeI = 0;
    const sparkG = new THREE.BufferGeometry(); this.sparkPos = new Float32Array(120 * 3); sparkG.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkPts = new THREE.Points(sparkG, new THREE.PointsMaterial({ color: new THREE.Color(3, 2, 0.6), size: 0.12, toneMapped: false })); this.sparkPts.frustumCulled = false; this.root.add(this.sparkPts);
    this.sparks = [];
  }

  enter() {
    const g = this.g, N = this.N;
    // the organiser and a crowd behind the barriers on the start straight
    this.npc('racer', 0, SY + 10.4, Math.PI, { name: 'Street Racer' }, POSE.cheer?.(1) || null);
    for (let i = 0; i < 18; i++) { const x = -34 + i * 3.6 + (Math.random() - 0.5); const type = ['civilian', 'lady', 'worker', 'civilian'][i % 4]; this.npc(type, x, SY + 9.6 + (Math.random() - 0.5) * 1.0, Math.PI + (Math.random() - 0.5) * 0.6, { name: '', club: 'crowd' }, POSE.cheer ? POSE.cheer(Math.random() * 6) : null); }
    // the field
    const field = [
      ['sports', 0xc8102e, 'ALEX', true],
      ['sports', 0x1a1d24, 'VIPER', false],
      ['sedan', 0xe8e4da, 'NIKKI', false],
      ['sports', 0x2a6cd6, 'DRE', false],
    ];
    this.cars = field.map(([k, c, n, p]) => new Car(this, k, c, n, p));
    // grid: player starts 4th, rivals ahead (staggered)
    const slot = [4, 1, 2, 3];
    this.cars.forEach((car, j) => {
      const i = (N - 9 * slot[j] + N) % N, c = this.C[i], nn = this.Nn[i], t = this.T[i], side = slot[j] % 2 ? -2.6 : 2.6;
      car.x = c.x + nn.x * side; car.z = c.z + nn.z * side; car.a = Math.atan2(t.x, t.z); car.idx = i; car.lane = side;
      car.skill = [1, 0.985, 0.955, 0.97][j]; car.top = [46, 45.2, 44.2, 44.8][j]; car.place3d();
    });
    this.player = this.cars[0];
    g.player.h.object.visible = false;
    this._goDelay = undefined; this._lastN = -1; this.driving = true; this.phase = 'intro'; this.t = 0; this.raceT = 0; this.results = []; this.lastPos = 4; this.camInit = false;
    this.lamps.forEach((m) => m.color.set(0x1a0505));
    this.engines = this.cars.map((c) => { const e = new Engine(g.audio, c.isPlayer); e._base = c.isPlayer ? 0.55 : 0.32; return e; });
    this.hud = document.createElement('div'); this.hud.id = 'raceHud'; this.hud.innerHTML = `
      <div class="rh-pos"><b id="rhPos">4</b><span id="rhPosSuf">th</span><i>/4</i></div>
      <div class="rh-lap">LAP <b id="rhLap">1</b>/${LAPS}</div><div class="rh-time" id="rhTime">0:00.00</div>
      <div class="rh-speed"><b id="rhSpd">0</b><span>MPH</span><i id="rhGear">1</i></div>
      <div class="rh-count" id="rhCount"></div>
      <div class="rh-help">W / S drive and brake &nbsp;·&nbsp; A / D steer &nbsp;·&nbsp; SPACE handbrake &nbsp;·&nbsp; R back on track</div>`;
    document.getElementById('hud').appendChild(this.hud); document.getElementById('hud').classList.add('racing'); g.helpUntil = 0;
    g.ui.banner('STREET RACE', 'Three laps under Southside. Beat Viper, Nikki and Dre.', '#e8c24a');
    g.objective = '<b>STREET RACE</b> · Win the race';
    this._keyR = (e) => { if (e.code === 'KeyR' && this.phase === 'race') this.resetCar(this.player); };
    addEventListener('keydown', this._keyR);
  }
  leave() {
    const g = this.g; this.driving = false;
    for (const e of this.engines || []) e.stop();
    for (const c of this.cars || []) this.root.remove(c.mesh);
    this.cars = []; this.hud?.remove(); document.getElementById('hud').classList.remove('racing'); removeEventListener('keydown', this._keyR);
    g.player.h.object.visible = true; g.camera.fov = 38; g.camera.near = 0.3; g.camera.updateProjectionMatrix(); g.camYaw = g.camYawTarget = 0;
    this.skids.count = 0; this.skidI = 0;
  }
  resetCar(car) {
    const i = this.nearest(car.x, car.z, car.idx), c = this.C[i], t = this.T[i];
    car.x = c.x; car.z = c.z; car.a = Math.atan2(t.x, t.z); car.vx = car.vz = car.w = 0; car.idx = i;
  }

  // ---------------------------------------------------------------- per frame
  update(dt, time) {
    if (!this.driving || !this.cars?.length) return;
    const g = this.g, k = g.keys, P = this.player;
    this.t += dt;
    // phases: a slow sweep over the grid, then the lights, then racing
    if (this.phase === 'intro' && this.t > 3.2) { this.phase = 'count'; this.t = 0; }
    if (this.phase === 'count') {
      const n = Math.floor(this.t / 0.8);
      this.lamps.forEach((m, i) => m.color.set(i < n ? 0xff1a1a : 0x1a0505).multiplyScalar(i < n ? 3 : 1));
      if (n !== this._lastN && n <= 5) { this._lastN = n; if (n > 0) this.beep(520, 0.18); }
      const cd = document.getElementById('rhCount'); cd.textContent = n >= 1 ? '' : '';
      if (this.t > 4.0 + this.goDelay()) { this.phase = 'race'; this.raceT = 0; this.lamps.forEach((m) => m.color.set(0x1aff3a).multiplyScalar(3)); this.beep(1040, 0.5); cd.textContent = 'GO'; cd.classList.add('go'); setTimeout(() => { cd.textContent = ''; cd.classList.remove('go'); }, 900); g.audio.cheer?.(this.X(0), this.Z(SY + 8), 1.4); }
    }
    const racing = this.phase === 'race' || this.phase === 'done';
    if (this.phase === 'race') this.raceT += dt;

    // inputs
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const car of this.cars) {
        let thr = 0, brk = 0, st = 0, hb = 0;
        if (car.isPlayer && !car.finished && !this.autoPlayer) { // (autoPlayer: tests only; after the flag the AI brings Alex's car round)
          if (racing) {
            const up = k.KeyW || k.ArrowUp, dn = k.KeyS || k.ArrowDown;
            thr = up ? 1 : 0; brk = dn ? 1 : 0; st = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0); hb = k.Space ? 1 : 0;
          } else { thr = (k.KeyW || k.ArrowUp) ? 0 : 0; brk = 1; }
        } else if (racing) [thr, brk, st] = this.ai(car);
        else brk = 1;
        if (!racing) { car.vx = car.vz = car.w = 0; car.thr = (car.isPlayer && (k.KeyW || k.ArrowUp)) ? 1 : 0; car.brk = 0; car.rpm += ((car.thr ? 6200 : 950) - car.rpm) * Math.min(1, h * 6); continue; } // revving on the grid
        car.step(h, thr, brk, st, hb);
        this.walls(car);
      }
      this.bump();
    }
    // laps and places
    for (const car of this.cars) {
      const prev = car.idx; car.idx = this.nearest(car.x, car.z, car.idx);
      if (car.idx > this.N * 0.45 && car.idx < this.N * 0.55) car.half = true;
      if (prev > this.N * 0.85 && car.idx < this.N * 0.15) { if (car.half && racing) { car.lap++; car.half = false; if (car.isPlayer && car.lap < LAPS) { g.ui.feed(car.lap === LAPS - 1 ? 'FINAL LAP' : 'LAP ' + (car.lap + 1), '#f0c23a'); this.beep(880, 0.12); } } }
      car.prog = car.lap * this.N + (!car.half && car.idx > this.N / 2 ? car.idx - this.N : car.idx);
      if (!car.finished && car.lap >= LAPS) { car.finished = true; car.finishT = this.raceT; this.results.push(car); car.place = this.results.length; if (car.isPlayer) this.finish(); }
      car.place3d();
      this.tyreFx(car, dt);
    }
    const order = [...this.cars].sort((a, b) => (a.finished && b.finished) ? a.place - b.place : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
    order.forEach((c, i) => { if (!c.finished) c.pos = i + 1; else c.pos = c.place; });
    // carry Alex with his car (lights, audio and the radar follow him)
    g.player.x = P.x; g.player.z = P.z; g.player.h.object.position.set(P.x, 0, P.z);
    this.engines.forEach((e, i) => { const c = this.cars[i]; e.set(c.rpm, c.thr, c.slip, c.x, c.z, { x: P.x, z: P.z }); });
    this.updateSparks(dt);
    this.updateHud();
  }
  goDelay() { return this._goDelay ??= 0.3 + Math.random() * 0.7; } // the lights go out after a random pause, like the real thing
  beep(f, len) { const A = this.g.audio; if (!A.ctx) return; const C = A.ctx, t = C.currentTime, o = C.createOscillator(), gn = C.createGain(); o.type = 'square'; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.12, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(gn); gn.connect(A.sfx); o.start(t); o.stop(t + len + 0.05); }

  // rivals: aim at a point ahead on their lane, brake for corners, dodge whoever's in front
  ai(car) {
    const N = this.N, P = this.player, sp = Math.max(0, car.fwd);
    // rubber band, gently: rivals far ahead ease off, rivals far behind push
    const gap = (car.prog - P.prog) / N; const band = clamp(1 - gap * 0.12, 0.94, 1.05);
    const look = Math.round(7 + sp * 0.55); const j = (car.idx + look) % N;
    // lane: drift toward the inside of the next corner, keep clear of cars just ahead
    const tA = this.T[car.idx], tB = this.T[(car.idx + 30) % N]; const turn = tA.x * tB.z - tA.z * tB.x; // <0 left-hander
    let lane = clamp(-turn * 18, -3.6, 3.6); // + is left (along Nn): hug the inside
    for (const o of this.cars) { if (o === car) continue; const ahead = (o.prog - car.prog); if (ahead > 0 && ahead < 14) { const ol = (o.x - this.C[o.idx].x) * this.Nn[o.idx].x + (o.z - this.C[o.idx].z) * this.Nn[o.idx].z; if (Math.abs(ol - lane) < 2.4) lane = ol > 0 ? ol - 3.2 : ol + 3.2; } }
    car.lane += (clamp(lane, -4.2, 4.2) - car.lane) * 0.02;
    const c = this.C[j], n = this.Nn[j]; const tx = c.x + n.x * car.lane, tz = c.z + n.z * car.lane;
    const want = Math.atan2(tx - car.x, tz - car.z); const err = wrap(want - car.a);
    const st = clamp(-err * 2.4, -1, 1); // steer right is +1, which turns the heading clockwise (negative)
    let vt = Infinity; for (let q = 0; q < 45; q++) vt = Math.min(vt, this.vmax[(car.idx + q) % N] + q * 0.32);
    vt *= car.skill * band;
    const thr = sp < vt - 0.5 ? 1 : sp < vt ? 0.4 : 0; const brk = sp > vt + 1.5 ? clamp((sp - vt) / 6, 0.2, 1) : 0;
    return [thr, brk, st];
  }
  // keep cars inside the barriers; scrape and spark when they touch
  walls(car) {
    const i = this.nearest(car.x, car.z, car.idx), c = this.C[i], n = this.Nn[i];
    const d = (car.x - c.x) * n.x + (car.z - c.z) * n.z, lim = HALF_W + 0.95 - 1.0;
    if (Math.abs(d) > lim) {
      const s = Math.sign(d), over = Math.abs(d) - lim; car.x -= n.x * over * s; car.z -= n.z * over * s;
      const vn = car.vx * n.x + car.vz * n.z;
      if (vn * s > 0) {
        car.vx -= n.x * vn * 1.25; car.vz -= n.z * vn * 1.25; car.vx *= 0.985; car.vz *= 0.985; car.w *= 0.7;
        const hit = Math.abs(vn);
        if (hit > 1.5) { this.spark(car.x + n.x * s * 0.9, car.z + n.z * s * 0.9, hit); this.thud(car, hit); if (car.isPlayer) this.g.fx.shake = Math.max(this.g.fx.shake, Math.min(0.8, hit * 0.06)); }
      }
      // glance off: the barrier turns the nose along it instead of trapping the car head-on
      { const t = this.T[i]; let ty = Math.atan2(t.x, t.z); if (Math.abs(wrap(ty - car.a)) > Math.PI / 2) ty += Math.PI; const turn = wrap(ty - car.a) * 0.18; car.a += turn; const c2 = Math.cos(turn), s2 = Math.sin(turn); const vx = car.vx, vz = car.vz; car.vx = vx * c2 + vz * s2; car.vz = -vx * s2 + vz * c2; }
      // scraping along the wall
      if (car.speed > 8) { car.vx *= 0.997; car.vz *= 0.997; if (Math.random() < 0.4) this.spark(car.x + n.x * s * 0.95, car.z + n.z * s * 0.95, 2); }
    }
  }
  // car-on-car contact: two discs per car, equal masses
  bump() {
    const cs = this.cars;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const A = cs[i], B = cs[j];
      for (const oa of [-1.1, 1.1]) for (const ob of [-1.1, 1.1]) {
        const ax = A.x + Math.sin(A.a) * oa, az = A.z + Math.cos(A.a) * oa, bx = B.x + Math.sin(B.a) * ob, bz = B.z + Math.cos(B.a) * ob;
        const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), R = 2.0;
        if (d > 0.01 && d < R) {
          const nx = dx / d, nz = dz / d, push = (R - d) / 2;
          A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
          const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
          if (rv < 0) { const imp = -rv * 0.7; A.vx -= nx * imp; A.vz -= nz * imp; B.vx += nx * imp; B.vz += nz * imp; A.w += (Math.random() - 0.5) * imp * 0.08; B.w += (Math.random() - 0.5) * imp * 0.08;
            if (imp > 1.2) { this.thud(A, imp * 1.5); this.spark((ax + bx) / 2, (az + bz) / 2, imp); if (A.isPlayer || B.isPlayer) this.g.fx.shake = Math.max(this.g.fx.shake, Math.min(0.7, imp * 0.08)); } }
        }
      }
    }
  }
  thud(car, k) {
    const A = this.g.audio; if (!A.ctx || this.g.time - (car._thudT || 0) < 0.15) return; car._thudT = this.g.time;
    const C = A.ctx, t = C.currentTime, n = A._noiseSrc(t, 0.5), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500 + k * 60;
    const gn = A._out(car.x, car.z, Math.min(1, 0.12 + k * 0.05), 0.5); gn.gain.setValueAtTime(gn.gain.value, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    n.connect(lp); lp.connect(gn);
    const hi = C.createBiquadFilter(); hi.type = 'bandpass'; hi.frequency.value = 3400; hi.Q.value = 2; const g2 = A._out(car.x, car.z, Math.min(0.5, k * 0.03), 0.4); g2.gain.setValueAtTime(g2.gain.value, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); const n2 = A._noiseSrc(t, 0.3); n2.connect(hi); hi.connect(g2); // metal
  }
  spark(x, z, k) { for (let i = 0; i < Math.min(10, 2 + k); i++) this.sparks.push({ x, y: 0.5, z, vx: (Math.random() - 0.5) * 8, vy: 1 + Math.random() * 4, vz: (Math.random() - 0.5) * 8, t: 0.3 + Math.random() * 0.4 }); if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120); }
  updateSparks(dt) {
    let n = 0; for (const s of this.sparks) { s.t -= dt; s.vy -= 14 * dt; s.x += s.vx * dt; s.y = Math.max(0.02, s.y + s.vy * dt); s.z += s.vz * dt; }
    this.sparks = this.sparks.filter((s) => s.t > 0);
    for (const s of this.sparks) { this.sparkPos[n * 3] = s.x; this.sparkPos[n * 3 + 1] = s.y; this.sparkPos[n * 3 + 2] = s.z; n++; }
    this.sparkPts.geometry.setDrawRange(0, n); this.sparkPts.geometry.attributes.position.needsUpdate = true;
    for (const p of this.smoke) { if (p.t > 3) continue; p.t += dt; p.s.position.y += dt * 0.5; p.s.scale.setScalar(1.2 + p.t * 2.4); p.s.material.opacity = Math.max(0, 0.38 * (1 - p.t / 2.2)); if (p.t > 2.2) p.s.visible = false; }
  }
  tyreFx(car, dt) {
    if (car.slip < 3 || car.speed < 3) return;
    const sx = Math.cos(car.a), sz = -Math.sin(car.a), fx = Math.sin(car.a), fz = Math.cos(car.a), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, car.a + Math.PI, 'YXZ'));
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), car.a); yawQ.multiply(q);
    for (const s of [-0.85, 0.85]) {
      const x = car.x - fx * 1.42 + sx * s, z = car.z - fz * 1.42 + sz * s;
      m.compose(new THREE.Vector3(x, 0.025 + (this.skidI % 7) * 0.0006, z), yawQ, new THREE.Vector3(1, 1, 1)); this.skids.setMatrixAt(this.skidI % 2400, m); this.skidI++;
    }
    this.skids.count = Math.min(2400, this.skidI); this.skids.instanceMatrix.needsUpdate = true;
    if (car.slip > 6 && Math.random() < dt * 30) { const p = this.smoke[this.smokeI++ % this.smoke.length]; p.t = 0; p.s.visible = true; p.s.position.set(car.x - fx * 1.6 + (Math.random() - 0.5), 0.4, car.z - fz * 1.6 + (Math.random() - 0.5)); }
  }

  finish() {
    const g = this.g, P = this.player; this.phase = 'done';
    const place = P.place, suf = ['st', 'nd', 'rd', 'th'][place - 1];
    const tt = this.fmt(P.finishT);
    if (place === 1) {
      g.audio.cheer?.(P.x, P.z, 2);
      setTimeout(() => { g.completeMission('street_racing', 1000, 'STREET RACE', `First across the line · ${tt}`); }, 1200);
    } else {
      g.ui.banner('RACE LOST', `You finished ${place}${suf}. Go back to the garage to run it again.`, '#ff3b3b');
      g.activeMission && (g.activeMission.lost = true);
    }
    // ease Alex to a stop, then back up to the street
    setTimeout(() => { if (g.interior === this) g.interiors.exit(); }, 6500);
  }
  fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; }
  updateHud() {
    const P = this.player, $ = (i) => document.getElementById(i); if (!$('rhPos')) return;
    $('rhPos').textContent = P.pos; $('rhPosSuf').textContent = ['st', 'nd', 'rd', 'th'][P.pos - 1];
    $('rhLap').textContent = Math.min(LAPS, P.lap + 1); $('rhTime').textContent = this.fmt(P.finished ? P.finishT : this.raceT);
    $('rhSpd').textContent = Math.round(Math.abs(P.fwd) * 2.237); $('rhGear').textContent = P.fwd < -0.5 ? 'R' : P.gear;
    const cd = $('rhCount'); if (this.phase === 'count') { const n = Math.floor(this.t / 0.8); cd.textContent = n < 5 ? '' : ''; }
  }

  // chase camera; the intro sweeps along the grid first
  driveCam(dt) {
    const g = this.g, cam = g.camera, P = this.player;
    if (this.phase === 'intro') {
      const q = clamp(this.t / 3.2, 0, 1), e = q * q * (3 - 2 * q); const c = this.C[(P.idx + 40 - Math.round(e * 30)) % this.N], n = this.Nn[P.idx];
      cam.position.set(c.x + n.x * (5 - e * 4), 1.0 + e * 1.8, c.z + n.z * (5 - e * 4)); cam.up.set(0, 1, 0); cam.lookAt(P.x, 0.8, P.z);
      cam.fov = 50; cam.near = 0.1; cam.updateProjectionMatrix(); this.camInit = false; return;
    }
    const fx = Math.sin(P.a), fz = Math.cos(P.a);
    g.camYaw = g.camYawTarget = P.a + Math.PI; // the radar turns with the car
    // look partly along the velocity when sliding, so a drift reads on screen
    const sp = P.speed; let dx = fx, dz = fz; if (sp > 4) { const vx = P.vx / sp, vz = P.vz / sp; dx = fx * 0.7 + vx * 0.3; dz = fz * 0.7 + vz * 0.3; }
    const want = new THREE.Vector3(P.x - dx * 6.6, 2.35 + sp * 0.006, P.z - dz * 6.6);
    if (!this.camInit) { this.camPos = want.clone(); this.camInit = true; }
    this.camPos.lerp(want, 1 - Math.exp(-dt * 7));
    cam.position.copy(this.camPos);
    const sh = g.fx.shake; if (sh > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * sh * 0.3, (Math.random() - 0.5) * sh * 0.3, (Math.random() - 0.5) * sh * 0.3));
    cam.up.set(0, 1, 0); cam.lookAt(P.x + fx * 4, 1.05, P.z + fz * 4);
    const fov = 60 + Math.min(14, sp * 0.3); cam.near = 0.1;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); }
    cam.updateProjectionMatrix();
  }
  // radar: the circuit and every car on it
  drawMap(x, px, pz, s) {
    x.lineWidth = HALF_W * 2 * s; x.strokeStyle = '#3d424a'; x.lineJoin = 'round'; x.beginPath();
    for (let i = 0; i <= this.N; i += 3) { const c = this.C[i % this.N]; if (i === 0) x.moveTo((c.x - px) * s, (c.z - pz) * s); else x.lineTo((c.x - px) * s, (c.z - pz) * s); }
    x.closePath(); x.stroke();
    const c0 = this.C[0]; x.fillStyle = '#fff'; x.fillRect((c0.x - px) * s - 4, (c0.z - pz) * s - 4, 8, 8);
    for (const c of this.cars || []) { if (c.isPlayer) continue; x.fillStyle = '#' + c.mesh.userData.paint.color.getHexString(); x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc((c.x - px) * s, (c.z - pz) * s, 7, 0, 7); x.fill(); x.stroke(); }
  }
}

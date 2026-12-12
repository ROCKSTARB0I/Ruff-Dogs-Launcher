// Collectibles out in the city: 15 hidden ammo caches (find them all and an apartment is yours) and
// five rampage skulls (pick one up and you have a minute and a half to cut down a crowd of Tribe Blue).
// Every spot is hardcoded and was checked as reachable on foot from the plaza.
import * as THREE from 'three';

export const CACHES = [
  { id: 'c01', x: -118, z: -104, hint: 'Southside garages, back alley' },
  { id: 'c02', x: -111, z: -46, hint: 'Old Town, behind the houses' },
  { id: 'c03', x: -113, z: 71, hint: 'Old Town, the long alley' },
  { id: 'c04', x: -53, z: -128, hint: 'Old Town, north edge' },
  { id: 'c05', x: -60, z: 70, hint: 'The Narrows' },
  { id: 'c06', x: -3, z: 128, hint: 'The Underpass, far end' },
  { id: 'c07', x: 58, z: -104, hint: 'Old Town, east alley' },
  { id: 'c08', x: 57, z: 46, hint: 'The Narrows, east' },
  { id: 'c09', x: 117, z: 71, hint: 'Warehouse district alley' },
  { id: 'c10', x: 128, z: 112, hint: 'Warehouse district, south-east corner' },
  { id: 'c11', x: -15, z: -15, hint: 'Central Plaza, under the trees' },
  { id: 'c12', x: -116, z: -15.5, hint: 'Behind Precinct 9' },
  { id: 'c13', x: 17, z: -60, hint: 'Beside the Grand Meridian' },
  { id: 'c14', x: -45, z: -72, hint: 'Vectra Campus, back lot' },
  { id: 'c15', x: 104, z: 2, hint: 'Behind the fight club' },
];

export const RAMPAGES = [
  { id: 'r1', x: 29, z: 29, weapon: 'smg', kills: 20, time: 90, pay: 400, title: 'SPRAY AND PRAY' },
  { id: 'r2', x: -87, z: -87, weapon: 'shotgun', kills: 15, time: 90, pay: 450, title: 'CLOSE QUARTERS' },
  { id: 'r3', x: 87, z: -60, weapon: 'launcher', kills: 20, time: 75, pay: 550, title: 'FIREWORKS' },
  { id: 'r4', x: -29, z: 87, weapon: 'knife', kills: 12, time: 90, pay: 600, title: 'CUTTHROAT' },
  { id: 'r5', x: 87, z: 116, weapon: 'minigun', kills: 35, time: 75, pay: 800, title: 'BULLET HOSE' },
];
const WNAME = { smg: 'SMG', shotgun: 'shotgun', launcher: 'grenade launcher', knife: 'knife', minigun: 'minigun' };

// ---------------------------------------------------------------- models
function stencil(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let crateMats = null;
function crateMaterials() {
  if (crateMats) return crateMats;
  const side = stencil(512, 256, (x, w, h) => {
    x.fillStyle = '#4b5434'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { const v = Math.random(); x.fillStyle = v < 0.5 ? `rgba(0,0,0,${Math.random() * 0.12})` : `rgba(255,255,230,${Math.random() * 0.05})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2); }
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10);
    x.fillStyle = '#e7d9a0'; x.font = 'bold 74px "Arial Narrow", Impact, sans-serif'; x.textAlign = 'center'; x.fillText('AMMUNITION', w / 2, 112);
    x.font = 'bold 34px "Arial Narrow", sans-serif'; x.fillText('CTG 7.62MM · 840 RDS', w / 2, 160);
    x.font = '26px "Arial Narrow", sans-serif'; x.fillStyle = 'rgba(231,217,160,.75)'; x.fillText('LOT RC-0915 · HANDLE WITH CARE', w / 2, 200);
    x.fillStyle = '#d8a420'; for (let i = 0; i < 8; i++) { x.save(); x.translate(16 + i * 64, 228); x.fillRect(0, 0, 36, 12); x.restore(); } // stripe band
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; x.fillRect(Math.random() * w, 60 + Math.random() * 150, 2 + Math.random() * 10, 2 + Math.random() * 6); } // worn paint
  });
  const body = new THREE.MeshStandardMaterial({ map: side, color: 0xffffff, roughness: 0.62, metalness: 0.35 });
  const plain = new THREE.MeshStandardMaterial({ color: 0x4b5434, roughness: 0.6, metalness: 0.35 });
  crateMats = {
    body, plain,
    frame: new THREE.MeshStandardMaterial({ color: 0x2f3522, roughness: 0.5, metalness: 0.55 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d9196, roughness: 0.35, metalness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc89a45, roughness: 0.22, metalness: 1 }),
    tip: new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.3, metalness: 1 }),
    rope: new THREE.MeshStandardMaterial({ color: 0x5a4a32, roughness: 0.95 }),
    can: new THREE.MeshStandardMaterial({ color: 0x3d4529, roughness: 0.45, metalness: 0.6 }),
  };
  return crateMats;
}
// a battered military ammo crate with an open ammo can of brass on top
export function makeCacheCrate() {
  const M = crateMaterials(), g = new THREE.Group();
  const W = 0.95, H = 0.5, D = 0.56;
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [M.plain, M.plain, M.plain, M.plain, M.body, M.body]);
  box.position.y = H / 2; g.add(box);
  // reinforcing frame: corner posts, top and bottom bands
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, H + 0.01, 0.05), M.frame); p.position.set(sx * (W / 2 - 0.02), H / 2, sz * (D / 2 - 0.02)); g.add(p); }
  for (const y of [0.025, H - 0.02]) { const b1 = new THREE.Mesh(new THREE.BoxGeometry(W + 0.012, 0.045, D + 0.012), M.frame); b1.position.y = y; g.add(b1); }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.04, D - 0.04), M.plain); lid.position.set(0.03, H + 0.02, 0); lid.rotation.y = 0.04; g.add(lid);
  // latches and rope handles
  for (const sx of [-0.28, 0.28]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.02), M.steel); l.position.set(sx, H - 0.06, D / 2 + 0.012); g.add(l); }
  for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16, Math.PI), M.rope); r.rotation.set(0, Math.PI / 2, Math.PI); r.position.set(sx * (W / 2 + 0.012), H * 0.62, 0); g.add(r); }
  // ammo can, lid hinged open, full of rounds
  const can = new THREE.Group(); can.position.set(-0.16, H + 0.04, 0.02); can.rotation.y = 0.35; g.add(can);
  const cb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.14), M.can); cb.position.y = 0.09; can.add(cb);
  const cl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.15), M.can); cl.position.set(0, 0.19, -0.1); cl.rotation.x = -1.1; can.add(cl);
  const rnd = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), M.brass, 30);
  const tip = new THREE.InstancedMesh(new THREE.ConeGeometry(0.008, 0.025, 8), M.tip, 30);
  const o = new THREE.Object3D(); let k = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) { o.position.set(-0.125 + i * 0.028, 0.2, -0.04 + j * 0.035); o.rotation.set((Math.random() - 0.5) * 0.25, 0, (Math.random() - 0.5) * 0.25); o.updateMatrix(); rnd.setMatrixAt(k, o.matrix); o.position.y += 0.047; o.updateMatrix(); tip.setMatrixAt(k++, o.matrix); }
  can.add(rnd, tip);
  // a loose belt of rounds spilling over the front
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), M.brass); r.rotation.z = Math.PI / 2; r.rotation.y = 0.5; r.position.set(0.2 + i * 0.03, H + 0.06 - i * 0.004, 0.18 - i * 0.02); g.add(r); }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
// a bone-white skull with deep sockets, a nasal cavity and a row of teeth
export function makeSkull() {
  const g = new THREE.Group();
  const bone = new THREE.MeshPhysicalMaterial({ color: 0xe9dfc8, roughness: 0.45, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color(0xffe8c0) });
  const dark = new THREE.MeshBasicMaterial({ color: 0x080303 });
  const cran = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), bone); cran.scale.set(0.95, 0.92, 1.12); cran.position.y = 0.08; g.add(cran);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), bone); face.scale.set(0.98, 0.9, 0.75); face.position.set(0, 0.0, 0.1); g.add(face);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), dark); eye.scale.set(1.05, 0.9, 0.6); eye.position.set(sx * 0.068, 0.04, 0.188); g.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), bone); cheek.position.set(sx * 0.11, -0.03, 0.14); g.add(cheek);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.06, 3), dark); nose.rotation.x = Math.PI; nose.position.set(0, -0.035, 0.205); g.add(nose);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.12), bone); jaw.position.set(0, -0.13, 0.1); g.add(jaw);
  for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.03, 0.012), bone); const a = (i - 3.5) * 0.14; t.position.set(Math.sin(a) * 0.075, -0.088, 0.1 + Math.cos(a) * 0.06); g.add(t); }
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.006, 0.08), dark); gap.position.set(0, -0.1, 0.13); g.add(gap);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
let glowTex = null;
function glow(color, size, opacity) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity }));
  s.scale.setScalar(size); return s;
}

// ---------------------------------------------------------------- the collectibles manager
export class Collectibles {
  constructor(g) {
    this.g = g; this.items = [];
    for (const c of CACHES) {
      const root = new THREE.Group(), crate = makeCacheCrate(); crate.rotation.y = (c.x * 7 + c.z * 3) % 6.28; root.add(crate);
      const halo = glow(0xffc860, 2.6, 0.22); halo.position.y = 0.5; root.add(halo);
      root.position.set(c.x, g.city.groundAt(c.x, c.z), c.z); g.scene.add(root);
      this.items.push({ kind: 'cache', def: c, root, halo });
    }
    for (const r of RAMPAGES) {
      const root = new THREE.Group(), sk = makeSkull(); sk.position.y = 1.0; root.add(sk);
      const halo = glow(0xff2a1a, 2.4, 0.45); halo.position.y = 1.0; root.add(halo);
      root.position.set(r.x, g.city.groundAt(r.x, r.z), r.z); g.scene.add(root);
      this.items.push({ kind: 'rampage', def: r, root, halo, skull: sk });
    }
  }
  get state() { return this.g.side; }
  found() { return this.state.caches.length; }
  sync() { // show only what's still out there
    for (const it of this.items) it.root.visible = it.kind === 'cache' ? !this.state.caches.includes(it.def.id) : !this.state.rampages.includes(it.def.id) && this.ramp?.def !== it.def;
  }
  update(dt) {
    const g = this.g, p = g.player; if (!p || g.interior) return;
    const t = g.time;
    for (const it of this.items) {
      if (!it.root.visible) continue;
      if (it.kind === 'cache') it.halo.material.opacity = 0.16 + 0.1 * Math.sin(t * 2.2 + it.def.x);
      else { it.skull.rotation.y = t * 1.6; it.skull.position.y = 1.0 + Math.sin(t * 2.4) * 0.1; it.halo.material.opacity = 0.35 + 0.15 * Math.sin(t * 5); }
      if (p.dead || Math.hypot(it.def.x - p.x, it.def.z - p.z) > (it.kind === 'cache' ? 1.3 : 1.2)) continue;
      if (it.kind === 'cache') this.takeCache(it); else this.startRampage(it);
    }
    if (this.ramp) this.updateRampage(dt);
  }
  // ---- ammo caches
  takeCache(it) {
    const g = this.g, S = this.state; it.root.visible = false;
    S.caches.push(it.def.id);
    let any = false;
    for (const k in g.inv) { const W = g.W[k]; if (W && !W.melee) { g.inv[k].res += W.start; any = true; } }
    g.money += 100; g.audio.cash(); g.audio.reload();
    const n = S.caches.length;
    g.ui.banner('AMMO CACHE ' + n + '/15', (any ? 'Ammo for every gun you carry' : 'Nothing to load yet, but the cash spends') + ' · +$100', '#d8b45a', 3200);
    if (n >= 15 && !S.apt) {
      S.apt = true;
      setTimeout(() => { g.ui.banner('ALL 15 CACHES FOUND', 'An Old Town loft is yours: No. 22, west side. Look for the gold house on your radar.', '#f0c23a', 5200); g.audio.passed?.(); }, 3400);
    }
    g.save();
  }
  // nearest caches still out there show on the radar once you're close: a nudge, not a trail
  radarHints() {
    const g = this.g, p = g.player, out = [];
    for (const it of this.items) if (it.root.visible && it.kind === 'cache' && Math.hypot(it.def.x - p.x, it.def.z - p.z) < 26) out.push({ x: it.def.x, z: it.def.z, c: '#c9a24a', g: '▪', name: 'Ammo cache', edge: false, hint: true });
    for (const it of this.items) if (it.root.visible && it.kind === 'rampage' && Math.hypot(it.def.x - p.x, it.def.z - p.z) < 40) out.push({ x: it.def.x, z: it.def.z, c: '#d8262e', g: '☠', name: 'Rampage', edge: false, hint: true });
    return out;
  }
  // ---- rampages
  startRampage(it) {
    const g = this.g, d = it.def;
    if (this.ramp) return;
    if (g.activeMission || g.interior || g.side.busy) { if (!this._nagT || g.time > this._nagT) { this._nagT = g.time + 4; g.help('Finish your current job before starting a <b>rampage</b>.', 3); } return; }
    it.root.visible = false;
    this.ramp = { it, def: d, t: d.time, kills: 0, had: !!g.inv[d.weapon], prevW: g.player.weapon, inf: g.infiniteAmmo, spawnT: 0, foes: [] };
    if (!this.ramp.had) g.giveWeapon(d.weapon, true);
    g.switchTo(d.weapon); g.infiniteAmmo = true; g.side.busy = 'rampage';
    g.ui.banner('RAMPAGE · ' + d.title, `Kill ${d.kills} Tribe Blue in ${Math.floor(d.time / 60)}:${String(d.time % 60).padStart(2, '0')} with the ${WNAME[d.weapon]}. Ammo is endless.`, '#e0303a', 4200);
    g.audio.passed?.();
  }
  onKill(a) { if (this.ramp && a.rampage) this.ramp.kills++; }
  spawnRing(n) {
    const g = this.g, p = g.player;
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 14; tries++) {
        const ang = Math.random() * 6.28, d = 15 + Math.random() * 12, x = p.x + Math.cos(ang) * d, z = p.z + Math.sin(ang) * d;
        if (Math.abs(x) > 140 || Math.abs(z) > 140) continue;
        const [cx, cz] = g.collideFn(x, z, 0.5); if (Math.hypot(cx - x, cz - z) > 0.05) continue;
        const e = g.spawnEnemy(x, z, ['pistol', 'smg', 'fists', 'knife', 'shotgun', 'pistol'][Math.floor(Math.random() * 6)], Math.random() < 0.12 ? { brute: true, hp: 240 } : {});
        e.alert = true; e.sight = 40; e.lastSeen = new THREE.Vector2(p.x, p.z); e.rampage = true; this.ramp.foes.push(e); break;
      }
    }
  }
  updateRampage(dt) {
    const g = this.g, r = this.ramp, d = r.def;
    r.t -= dt; r.spawnT -= dt;
    const alive = r.foes.filter((e) => !e.dead && g.actors.includes(e)).length;
    if (r.spawnT <= 0 && alive < 8) { this.spawnRing(Math.min(3, 8 - alive)); r.spawnT = 1.4; }
    const s = Math.max(0, Math.ceil(r.t));
    g.objective = `<b>RAMPAGE</b> · ${d.title} · Kills <b>${r.kills}/${d.kills}</b> · <b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`;
    if (r.kills >= d.kills) this.endRampage(true);
    else if (r.t <= 0) this.endRampage(false);
  }
  endRampage(won, silent) {
    const g = this.g, r = this.ramp; if (!r) return;
    this.ramp = null; g.side.busy = null; g.infiniteAmmo = r.inf;
    if (!r.had) { delete g.inv[r.def.weapon]; if (g.player.weapon === r.def.weapon) { g.player.weapon = 'fists'; g.switchTo(g.inv[r.prevW] ? r.prevW : 'fists'); if (g.player.weapon === r.def.weapon) g.player.h.setWeapon(null); } }
    else g.switchTo(r.prevW);
    for (const e of r.foes) if (!e.dead && g.actors.includes(e) && Math.hypot(e.x - g.player.x, e.z - g.player.z) > 30) g.removeActor(e);
    if (won) { g.side.rampages.push(r.def.id); g.money += r.def.pay; g.audio.cash(); g.audio.passed?.(); g.ui.banner('RAMPAGE COMPLETE', `${r.def.title} · +$${r.def.pay} · ${g.side.rampages.length}/5 rampages`, '#f0c23a', 4200); g.save(); }
    else { r.it.root.visible = true; if (!silent) g.ui.banner('RAMPAGE FAILED', 'The skull is back where you found it. Try again any time.', '#c8c8c8', 3600); }
    g.pointToNext();
  }
}

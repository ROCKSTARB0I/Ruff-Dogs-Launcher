// Weapons, bullets, gore and explosions.
import * as THREE from 'three';
import * as T from './textures.js';

export const WEAPONS = {
  fists:    { name: 'FISTS', melee: true, dmg: 20, rate: 0.36, range: 1.35 },
  knife:    { name: 'KNIFE', melee: true, dmg: 48, rate: 0.42, range: 1.5, model: 'knife' },
  pistol:   { name: 'PISTOL', dmg: 34, rate: 0.2, mag: 12, spread: 0.025, auto: false, model: 'pistol', reload: 1.2, start: 48 },
  shotgun:  { name: 'SHOTGUN', dmg: 17, pellets: 9, rate: 0.8, mag: 6, spread: 0.13, auto: false, model: 'shotgun', reload: 2.0, start: 24, knock: 2.5 },
  rifle:    { name: 'RIFLE', dmg: 30, rate: 0.1, mag: 30, spread: 0.035, auto: true, model: 'rifle', reload: 1.8, start: 120 },
  smg:      { name: 'SMG', dmg: 21, rate: 0.065, mag: 32, spread: 0.06, auto: true, model: 'smg', reload: 1.5, start: 160 },
  sniper:   { name: 'SNIPER', dmg: 160, rate: 1.1, mag: 5, spread: 0.002, auto: false, model: 'sniper', reload: 2.4, start: 25, pierce: 3, range: 120 },
  launcher: { name: 'GRENADE LAUNCHER', dmg: 150, rate: 0.9, mag: 6, auto: false, model: 'launcher', reload: 2.6, start: 18, projectile: 'grenade', radius: 4.5 },
  bazooka:  { name: 'BAZOOKA', dmg: 320, rate: 1.4, mag: 1, auto: false, model: 'bazooka', reload: 2.2, start: 8, projectile: 'rocket', radius: 7 },
  sledge:   { name: 'SLEDGEHAMMER', melee: true, dmg: 46, rate: 1.25, range: 2.1, model: 'sledgehammer' },
  morningstar: { name: 'MORNING STAR', melee: true, dmg: 40, rate: 1.0, range: 1.95, model: 'morningstar' },
  minigun:  { name: 'MINIGUN', dmg: 19, rate: 0.04, mag: 300, spread: 0.07, auto: true, model: 'minigun', reload: 3, start: 900 },
};
export const ORDER = ['fists', 'knife', 'pistol', 'shotgun', 'smg', 'rifle', 'sniper', 'launcher', 'bazooka', 'minigun'];

export class Effects {
  constructor(scene, audio) {
    this.scene = scene; this.audio = audio; this.blood = 2;
    // blood droplets: instanced
    this.maxDrops = 900;
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 6, 4), new THREE.MeshStandardMaterial({ color: 0x5a0306, roughness: 0.25, metalness: 0.1 }), this.maxDrops);
    this.drops.count = 0; this.drops.frustumCulled = false; scene.add(this.drops);
    this.dropData = [];
    // decals
    this.decalTex = [T.bloodTex(0), T.bloodTex(1), T.bloodTex(1), T.bloodTex(0)];
    this.decals = [];
    this.pools = [];
    // tracers
    this.tracers = [];
    this.tracerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true); this.tracerGeo.rotateX(Math.PI / 2); this.tracerGeo.translate(0, 0, 0.5);
    // muzzle flash
    const fc = document.createElement('canvas'); fc.width = fc.height = 128; const fx = fc.getContext('2d');
    const g = fx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.2, 'rgba(255,200,90,0.9)'); g.addColorStop(0.6, 'rgba(255,90,20,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    fx.fillStyle = g; fx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 6; i++) { fx.save(); fx.translate(64, 64); fx.rotate(i * Math.PI / 3); fx.fillStyle = 'rgba(255,230,160,0.7)'; fx.beginPath(); fx.moveTo(0, -4); fx.lineTo(62, 0); fx.lineTo(0, 4); fx.fill(); fx.restore(); }
    this.flashTex = new THREE.CanvasTexture(fc);
    this.flashes = [];
    this.flashLight = new THREE.PointLight(0xffb060, 0, 12, 1.5); scene.add(this.flashLight);
    // casings
    this.casingGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.025, 6); this.casingMat = new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: 1, roughness: 0.3 });
    this.casings = [];
    // smoke/explosion sprites
    this.smokeTex = T.glowTex('rgba(255,255,255,0.9)');
    this.puffs = [];
    this.projectiles = [];
    this.shake = 0; this.gravity = 22;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1);
  }

  muzzle(pos, dir, big = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, color: new THREE.Color(4, 3, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.position.copy(pos).addScaledVector(dir, 0.08); s.scale.setScalar(0.55 * big); s.material.rotation = Math.random() * 6;
    this.scene.add(s); this.flashes.push({ s, t: 0.05 });
    this.flashLight.position.copy(pos); this.flashLight.intensity = 30 * big;
    this.flashT = 0.05;
  }

  casing(pos, yaw) {
    if (this.casings.length > 120) { const o = this.casings.shift(); this.scene.remove(o.m); }
    const m = new THREE.Mesh(this.casingGeo, this.casingMat); m.position.copy(pos);
    const side = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const v = side.multiplyScalar(1.6 + Math.random()).add(new THREE.Vector3(0, 2.4 + Math.random(), 0));
    this.scene.add(m); this.casings.push({ m, v, spin: new THREE.Vector3(Math.random() * 20, Math.random() * 20, 0), rest: false });
  }

  tracer(a, b) {
    const m = new THREE.Mesh(this.tracerGeo, this.tracerMat.clone());
    m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b));
    this.scene.add(m); this.tracers.push({ m, t: 0.06 });
  }

  // spray blood from a wound, flying along dir (xz unit), dmg scales amount
  bleed(pos, dirX, dirZ, amount = 1, floor = 0.17, up = 1) {
    if (!this.blood) return;
    const n = Math.floor(16 * amount * (this.blood === 2 ? 1.8 : 0.8));
    for (let i = 0; i < n; i++) {
      if (this.dropData.length >= this.maxDrops) this.dropData.shift();
      const sp = 1.5 + Math.random() * 5 * amount;
      const v = new THREE.Vector3(dirX * sp + (Math.random() - 0.5) * 2.2, (0.4 + Math.random() * 2.8) * up, dirZ * sp + (Math.random() - 0.5) * 2.2);
      this.dropData.push({ p: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.15)), v, s: 0.5 + Math.random() * 1.5, floor });
    }
    this.splat(pos.x + dirX * (0.6 + Math.random() * 1.4 * amount), pos.z + dirZ * (0.6 + Math.random() * 1.4 * amount), 0.6 + Math.random() * 1.1 * amount, 1, floor);
    this.mist(pos, dirX, dirZ, amount);
  }

  // fine red mist hanging in the air for a moment after an impact
  mist(pos, dx, dz, amount = 1) {
    if (!this.blood) return;
    for (let i = 0; i < Math.min(8, 2 + amount * 3); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0x6a0408, transparent: true, depthWrite: false, opacity: 0.5 }));
      s.position.copy(pos).add(new THREE.Vector3(dx * 0.2, (Math.random() - 0.5) * 0.2, dz * 0.2));
      this.scene.add(s);
      this.puffs.push({ s, v: new THREE.Vector3(dx * (2 + Math.random() * 3) + (Math.random() - 0.5), Math.random() * 0.8, dz * (2 + Math.random() * 3) + (Math.random() - 0.5)), t: 0, life: 0.35 + Math.random() * 0.35, size: 0.35 + 0.25 * amount, fire: false, mist: true });
    }
  }

  // a wound that stays on the body: dark hole + blood running down from it
  wound(actor, boneName, dirX, dirZ, big = 1) {
    if (!this.blood) return;
    actor.wounds = actor.wounds || [];
    if (actor.wounds.length > 14) return;
    const bone = actor.h.bones[boneName]; if (!bone) return;
    actor.h.object.updateMatrixWorld(true);
    const c = bone.getWorldPosition(new THREE.Vector3());
    const R = ({ head: 0.1, chest: 0.15, spine: 0.14, hips: 0.15, thighL: 0.08, thighR: 0.08, shinL: 0.06, shinR: 0.06 }[boneName] || 0.12) * actor.h.scale;
    const yo = ({ chest: 0.08, spine: 0.05, head: 0.1, thighL: -0.15, thighR: -0.15 }[boneName] || 0) * actor.h.scale;
    const n = new THREE.Vector3(-dirX + (Math.random() - 0.5) * 0.5, 0, -dirZ + (Math.random() - 0.5) * 0.5).normalize();
    const p = c.clone().addScaledVector(n, R).add(new THREE.Vector3(0, yo + (Math.random() - 0.5) * 0.12, 0));
    if (!this.woundMat) {
      this.woundMat = new THREE.MeshStandardMaterial({ map: this.decalTex[0], color: 0x9a1010, transparent: true, depthWrite: false, roughness: 0.15, polygonOffset: true, polygonOffsetFactor: -4 });
      this.runMat = this.woundMat.clone(); this.runMat.color.set(0x7a0a0a);
      this.holeMat = new THREE.MeshBasicMaterial({ color: 0x120000 });
    }
    const g = new THREE.Group();
    const splash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.woundMat); splash.scale.setScalar((0.07 + Math.random() * 0.05) * big); g.add(splash);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.009 * big, 8), this.holeMat); hole.position.z = 0.002; g.add(hole);
    const run = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.runMat); run.scale.set(0.03 * big, 0.001, 1); run.position.z = 0.001; g.add(run);
    g.position.copy(p); g.lookAt(p.clone().add(n));
    bone.attach(g);
    actor.wounds.push({ g, run, len: (0.12 + Math.random() * 0.25) * big, t: 0, pos: g });
  }

  // severed bits and chunks with simple physics
  gib(pos, vel, color, size = 1, kind = 'chunk', floor = 0.17) {
    if (!this.blood) return;
    if (!this.gibs) this.gibs = [];
    if (this.gibs.length > 80) { const o = this.gibs.shift(); this.scene.remove(o.m); }
    let m;
    if (kind === 'limb') m = color; // a prepared mesh
    else {
      const geo = new THREE.IcosahedronGeometry(0.035 * size, 1);
      const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, pa.getX(i) * (0.6 + Math.random() * 0.8), pa.getY(i) * (0.6 + Math.random() * 0.8), pa.getZ(i) * (0.6 + Math.random() * 0.8));
      geo.computeVertexNormals();
      m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05 }));
    }
    m.castShadow = true; m.position.copy(pos); this.scene.add(m);
    this.gibs.push({ m, v: vel.clone(), spin: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18), floor: floor + (kind === 'limb' ? 0.05 : 0.02), rest: false, trail: kind === 'limb' ? 1.2 : 0.4 });
  }

  // a pulsing jet from an open wound or stump
  spurt(pos, dir, strength = 1, floor = 0.17) {
    if (!this.blood) return;
    for (let i = 0; i < 6 * strength; i++) {
      if (this.dropData.length >= this.maxDrops) this.dropData.shift();
      const sp = (1.5 + Math.random() * 2) * strength;
      const v = dir.clone().multiplyScalar(sp).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
      this.dropData.push({ p: pos.clone(), v, s: 0.7 + Math.random() * 0.9, floor });
    }
  }

  splat(x, z, size, kind = 1, y = 0.17) {
    if (y < 0.05) y = 0.012;
    if (!this.blood) return;
    if (this.decals.length > 420) { const o = this.decals.shift(); this.scene.remove(o); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: this.decalTex[Math.floor(Math.random() * this.decalTex.length)], transparent: true, depthWrite: false, roughness: 0.15, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -6 - Math.random() * 4 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.position.set(x, y + 0.005, z); m.scale.setScalar(size);
    m.renderOrder = 2;
    this.scene.add(m); this.decals.push(m);
    return m;
  }

  // a pool that spreads out under a body
  pool(x, z, max = 2.4, y = 0.17) {
    if (!this.blood) return;
    if (!this.poolTex) this.poolTex = [T.bloodTex(0), T.bloodTex(0), T.bloodTex(0)];
    const m = this.splat(x, z, 0.2, 0, y + 0.002);
    if (m) {
      m.material.map = this.poolTex[Math.floor(Math.random() * 3)]; m.material.roughness = 0.06; m.material.metalness = 0.15; m.material.color.set(0xffffff);
      m.material.envMapIntensity = 1.6; m.renderOrder = 3;
      this.pools.push({ m, max: max * (this.blood === 2 ? 1 : 0.7), t: 0, sy: 0.7 + Math.random() * 0.3 });
    }
  }

  explode(pos, radius) {
    this.audio.boom(pos.x, pos.z, radius / 5);
    this.shake = Math.min(1.5, this.shake + radius / 5);
    this.flashLight.position.copy(pos).add(new THREE.Vector3(0, 1.5, 0)); this.flashLight.intensity = 400; this.flashT = 0.25;
    for (let i = 0; i < 26; i++) {
      const fire = i < 12;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: fire ? new THREE.Color(5, 2.2, 0.6) : new THREE.Color(0.12, 0.11, 0.1), transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !fire }));
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * radius * 0.5, 0.5 + Math.random() * radius * 0.4, (Math.random() - 0.5) * radius * 0.5));
      this.scene.add(s);
      this.puffs.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 5, (Math.random() - 0.5) * 5), t: 0, life: fire ? 0.5 + Math.random() * 0.4 : 1.6 + Math.random() * 1.5, size: (fire ? 1.6 : 2.4) * radius / 4, fire });
    }
    const scorch = this.splat(pos.x, pos.z, radius * 1.1, 0);
    if (scorch) { scorch.material.color.set(0x050505); scorch.material.opacity = 0.85; }
  }

  launch(kind, pos, dir, owner, onBoom) {
    const geo = kind === 'rocket' ? new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8) : new THREE.SphereGeometry(0.07, 8, 6);
    if (kind === 'rocket') geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.5, metalness: 0.4, emissive: kind === 'rocket' ? 0x331100 : 0 }));
    m.position.copy(pos); m.lookAt(pos.clone().add(dir)); this.scene.add(m);
    const sp = kind === 'rocket' ? 34 : 19;
    this.projectiles.push({ m, kind, v: dir.clone().multiplyScalar(sp).add(new THREE.Vector3(0, kind === 'grenade' ? 3.2 : 0, 0)), t: 0, owner, onBoom });
  }

  // wounds: blood runs down from them over time
  updateWounds(actors, dt) {
    for (const a of actors) if (a.wounds) for (const w of a.wounds) {
      if (w.t > 6) continue; w.t += dt;
      const k = Math.min(1, w.t / 6) ** 0.5; const L = w.len * k;
      w.run.scale.y = Math.max(0.001, L); w.run.position.y = -L / 2;
    }
  }

  update(dt, collideFn) {
    // droplets
    const D = this.dropData;
    for (let i = D.length - 1; i >= 0; i--) {
      const d = D[i];
      d.v.y -= this.gravity * dt; d.p.addScaledVector(d.v, dt);
      const floor = d.floor ?? 0.17;
      if (d.p.y < floor) { if (Math.random() < 0.18) this.splat(d.p.x, d.p.z, 0.12 + Math.random() * 0.35, 1, floor); D.splice(i, 1); }
    }
    this.drops.count = D.length;
    for (let i = 0; i < D.length; i++) {
      const d = D[i]; const st = Math.min(2.2, 1 + d.v.length() * 0.06);
      this._q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.v.clone().normalize());
      this._s.set(d.s, d.s * st, d.s);
      this._m.compose(d.p, this._q, this._s); this.drops.setMatrixAt(i, this._m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    for (let i = this.pools.length - 1; i >= 0; i--) { const p = this.pools[i]; p.t += dt; const k = 1 - Math.exp(-p.t * 0.35); const sc = 0.3 + (p.max - 0.3) * k; p.m.scale.set(sc, sc * p.sy, 1); if (p.t > 12) this.pools.splice(i, 1); }
    for (let i = this.tracers.length - 1; i >= 0; i--) { const t = this.tracers[i]; t.t -= dt; t.m.material.opacity = Math.max(0, t.t / 0.06); if (t.t <= 0) { this.scene.remove(t.m); this.tracers.splice(i, 1); } }
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.t -= dt; if (f.t <= 0) { this.scene.remove(f.s); this.flashes.splice(i, 1); } }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flashLight.intensity = 0; else this.flashLight.intensity *= 0.8; }
    if (this.gibs) for (const g of this.gibs) {
      if (g.rest) continue;
      g.v.y -= this.gravity * 0.9 * dt; g.m.position.addScaledVector(g.v, dt);
      g.m.rotation.x += g.spin.x * dt; g.m.rotation.y += g.spin.y * dt; g.m.rotation.z += g.spin.z * dt;
      if (g.trail > 0 && Math.random() < 0.5) { g.trail -= dt; this.spurt(g.m.position.clone(), new THREE.Vector3(0, 0.3, 0), 0.25, g.floor - 0.03); }
      if (g.m.position.y < g.floor) {
        g.m.position.y = g.floor; g.v.y *= -0.25; g.v.x *= 0.55; g.v.z *= 0.55; g.spin.multiplyScalar(0.5);
        this.splat(g.m.position.x, g.m.position.z, 0.25 + Math.random() * 0.3, 1, g.floor - 0.03);
        if (Math.abs(g.v.y) < 0.6) g.rest = true;
      }
    }
    for (const c of this.casings) {
      if (c.rest) continue;
      c.v.y -= 20 * dt; c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt;
      if (c.m.position.y < 0.18) { c.m.position.y = 0.18; if (Math.abs(c.v.y) < 1.2) { c.rest = true; c.m.rotation.x = Math.PI / 2; } c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; this.audio.click(5000 + Math.random() * 1500, 0.03, c.m.position.x, c.m.position.z); }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]; p.t += dt; const k = p.t / p.life;
      if (p.mist) { p.v.multiplyScalar(1 - dt * 6); p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size * (0.6 + k * 1.8)); p.s.material.opacity = 0.45 * (1 - k) ** 2; if (k >= 1) { this.scene.remove(p.s); this.puffs.splice(i, 1); } continue; }
      p.v.multiplyScalar(1 - dt * 1.8); p.v.y += (p.fire ? 1 : 1.5) * dt; p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * (0.5 + k * 1.6)); p.s.material.opacity = (p.fire ? 1 : 0.55) * (1 - k);
      if (k >= 1) { this.scene.remove(p.s); this.puffs.splice(i, 1); }
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += dt;
      if (p.kind === 'grenade') p.v.y -= 9.8 * dt;
      const prev = p.m.position.clone();
      p.m.position.addScaledVector(p.v, dt); p.m.lookAt(p.m.position.clone().add(p.v));
      if (p.kind === 'rocket' && Math.random() < 0.8) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0x777777, transparent: true, depthWrite: false, opacity: 0.4 }));
        s.position.copy(prev); this.scene.add(s); this.puffs.push({ s, v: new THREE.Vector3((Math.random() - 0.5), 0.6, (Math.random() - 0.5)), t: 0, life: 1.2, size: 0.7, fire: false });
      }
      let boom = false;
      if (p.m.position.y < 0.2) { if (p.kind === 'grenade' && p.t < 1.6) { p.m.position.y = 0.2; p.v.y *= -0.4; p.v.x *= 0.6; p.v.z *= 0.6; } else boom = true; }
      if (collideFn(prev, p.m.position, p)) boom = true;
      if (p.t > (p.kind === 'grenade' ? 1.8 : 4)) boom = true;
      if (boom) { this.scene.remove(p.m); this.projectiles.splice(i, 1); p.onBoom(p.m.position.clone()); }
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
}

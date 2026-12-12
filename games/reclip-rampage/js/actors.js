// Actors = a Human body + brain. Player, civilians, blue masks, police.
import * as THREE from 'three';
import { Human } from './humans.js';
import { collide, raycastWalls } from './city.js';
import { WEAPONS } from './combat.js';

const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class Actor {
  constructor(game, params, opts = {}) {
    this.game = game;
    this.h = new Human(params);
    this.female = !!params.female;
    this.x = opts.x || 0; this.z = opts.z || 0; this.y = opts.y ?? game.city.groundAt(this.x, this.z);
    this.vx = 0; this.vz = 0;
    this.hp = this.maxHp = opts.hp || 100;
    this.team = opts.team || 'civ';
    this.name = opts.name || '';
    this.data = opts.data || null;
    this.weapon = opts.weapon || 'fists';
    this.cool = Math.random(); this.state = 'idle'; this.t = 0; this.target = null;
    this.home = new THREE.Vector2(this.x, this.z);
    this.wander = new THREE.Vector2(this.x, this.z);
    this.speedMul = opts.speed || 1;
    this.aimYaw = Math.random() * 6; this.radius = 0.38 * (params.build || 1);
    this.h.setWeapon(this.weapon === 'fists' ? null : WEAPONS[this.weapon]?.model);
    this.h.object.position.set(this.x, this.y, this.z);
    this.h.legsYaw = this.aimYaw;
    game.scene.add(this.h.object);
    this.dead = false; this.removeAt = 0;
    this.stepT = 0; this.lastHit = 0;
  }
  get pos() { return this.h.object.position; }
  chest() { return new THREE.Vector3(this.x, this.y + 1.25 * this.h.scale, this.z); }

  // opts: { zone: 'head'|'torso'|'legs', weapon, dist }
  damage(amount, fromX, fromZ, kind = 'bullet', attacker = null, opts = {}) {
    if (this.dead) return;
    const g = this.game, fx = g.fx;
    const dx0 = this.x - fromX, dz0 = this.z - fromZ, d = Math.hypot(dx0, dz0) || 1, dx = dx0 / d, dz = dz0 / d;
    const zone = opts.zone || (kind === 'melee' ? (Math.random() < 0.5 ? 'head' : 'torso') : 'torso');
    const weapon = opts.weapon || '';
    this.h.hit(dx, dz, Math.min(2.5, amount / 25) * (zone === 'head' ? 1.6 : 1));
    if (this.god) return;
    this.hp -= amount;
    const bone = zone === 'head' ? 'head' : zone === 'legs' ? (Math.random() < 0.5 ? 'thighL' : 'thighR') : (Math.random() < 0.6 ? 'chest' : 'spine');
    this.h.object.updateMatrixWorld(true);
    const at = this.h.bones[bone].getWorldPosition(new THREE.Vector3()); at.y += zone === 'head' ? 0.08 * this.h.scale : 0;
    const amt = Math.min(2.8, amount / 22) * (kind === 'blast' ? 2 : 1) * (zone === 'head' ? 1.5 : 1);
    fx.bleed(at, dx, dz, amt, this.y + 0.005);
    if (kind === 'bullet' || weapon === 'knife') fx.wound(this, bone, dx, dz, weapon === 'shotgun' ? 0.8 : weapon === 'knife' ? 1.3 : 1);
    if (kind === 'melee') g.audio.punch(this.x, this.z, amount > 30 ? 2 : 1);
    else if (zone === 'head') g.audio.crunch(this.x, this.z);
    else g.audio.flesh(this.x, this.z, Math.min(1.6, amount / 30));
    this.lastHit = g.time; this.lastAttacker = attacker;
    if (zone === 'legs' && this.hp > 0) { this.vx *= 0.3; this.vz *= 0.3; this.limpT = g.time + 4; }
    if (this.hp <= 0) this.die(dx, dz, kind, attacker, { zone, weapon, dist: opts.dist ?? d, amount, at });
    else {
      if (Math.random() < 0.6) g.audio.voice(this.team === 'player' ? 'grunt' : 'pain', this.x, this.z, this.female);
      this.onHurt?.(attacker);
    }
  }
  die(dx, dz, kind, attacker, info = {}) {
    this.dead = true; this.hp = 0;
    const g = this.game, fx = g.fx, h = this.h, floor = this.y + 0.005;
    const { zone = 'torso', weapon = '', dist = 10, amount = 50 } = info;
    h.kill(dx, dz);
    // how they go down
    let style = 'back', head = false, limbs = 0;
    if (kind === 'blast') { style = 'blown'; if (dist < 2.2) head = Math.random() < 0.5; limbs = dist < 3.5 ? 1 + (Math.random() < 0.5 ? 1 : 0) : Math.random() < 0.3 ? 1 : 0; }
    else if (weapon === 'shotgun' && dist < 7) { style = 'blown'; if (zone === 'head') head = dist < 5; else if (dist < 3.5 && Math.random() < 0.35) limbs = 1; }
    else if (zone === 'head') { style = 'crumple'; if (weapon === 'sniper' || (weapon === 'minigun' && Math.random() < 0.3)) head = Math.random() < 0.7; }
    else if (kind === 'laser') { style = Math.random() < 0.5 ? 'writhe' : 'crumple'; limbs = 1 + (Math.random() < 0.45 ? 1 : 0); head = Math.random() < 0.2; } // cut clean through
    else if (weapon === 'knife') style = 'writhe';
    else if (kind === 'melee') style = Math.random() < 0.5 ? 'crumple' : 'back';
    else if (Math.random() < 0.38) style = 'writhe';
    if (g.cheatGore) { if (Math.random() < 0.5) head = true; limbs = Math.max(limbs, 1 + Math.floor(Math.random() * 2)); if (style === 'back') style = 'blown'; }
    h.setDeath(style);
    h.writheFor = 3 + Math.random() * 4;
    this.stumps = [];
    const P = h.params;
    if (head) {
      h.object.updateMatrixWorld(true);
      const hp = h.bones.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.08 * h.scale, 0));
      const st = h.sever('head'); if (st) this.stumps.push({ ...st, strength: 1.6, t: 0, dur: 7 });
      const cols = [P.skin, P.skin, 0x5a0508, 0x5a0508, 0x7a0a0a, 0xd8cfc0, P.hairStyle === 'beanie' || P.hairStyle === 'cap' || P.hairStyle === 'helmet' ? P.hatColor : P.hair];
      for (let i = 0; i < 18; i++) {
        const v = new THREE.Vector3(dx * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 4, dz * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4);
        fx.gib(hp, v, cols[i % cols.length], 0.6 + Math.random() * 1.1, 'chunk', floor);
      }
      fx.bleed(hp, dx, dz, 3.5, floor); fx.bleed(hp, dx * 0.5, dz * 0.5, 2.5, floor);
      for (let i = 0; i < 4; i++) fx.splat(this.x + dx * (1 + Math.random() * 3.5) + (Math.random() - 0.5), this.z + dz * (1 + Math.random() * 3.5) + (Math.random() - 0.5), 0.8 + Math.random() * 1.2, 1, floor);
      g.audio.crunch(this.x, this.z, 1.6); g.audio.squelch(this.x, this.z);
    }
    const parts = ['armL', 'armR', 'legL', 'legR'].sort(() => Math.random() - 0.5);
    for (let i = 0; i < limbs; i++) this.dismember(parts[i], dx, dz, floor);
    if (!head) {
      if (style === 'writhe') g.audio.gurgle(this.x, this.z, this.female, h.writheFor * 0.6);
      else g.audio.voice('death', this.x, this.z, this.female);
    }
    if (head || limbs) g.hitStop?.(0.09);
    else if (zone === 'head' && attacker === g.player) g.hitStop?.(0.05);
    if (kind === 'blast') { fx.bleed(this.chest(), dx, dz, 3, floor); fx.bleed(this.chest(), -dx, -dz, 2, floor); }
    this.artery = Math.random() < 0.4 || style === 'writhe';
    this.bleedT = 0; this.pooled = false;
    if (weapon === 'shotgun' || kind === 'blast') { this.vx += dx * (kind === 'blast' ? 9 : 6); this.vz += dz * (kind === 'blast' ? 9 : 6); }
    this.removeAt = g.time + 180;
    g.onDeath(this, attacker, kind);
  }
  dismember(part, dx, dz, floor) {
    const h = this.h, fx = this.game.fx, P = h.params;
    h.object.updateMatrixWorld(true);
    const from = { armL: h.bones.foreArmL, armR: h.bones.foreArmR, legL: h.bones.shinL, legR: h.bones.shinR }[part];
    const pos = from.getWorldPosition(new THREE.Vector3());
    const st = h.sever(part); if (!st) return;
    this.stumps.push({ ...st, strength: 1.1, t: 0, dur: 5 });
    // the severed limb
    const leg = part.startsWith('leg'), len = (leg ? 0.46 : 0.3) * h.scale, r = (leg ? 0.055 : 0.042) * h.scale;
    const geo = new THREE.CylinderGeometry(r * 0.75, r, len, 12, 6);
    const pa = geo.attributes.position, cs = [];
    const sleeve = { tshirt: 0.3, police: 0.33, tank: 0, shirtless: 0, dress: 0.05, rags: 0.85 }[P.top];
    const cloth = new THREE.Color(leg ? P.pantsColor : P.topColor), skin = new THREE.Color(P.skin), meat = new THREE.Color(0x6a0508), shoe = new THREE.Color(P.shoes);
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i) / len + 0.5; // 0 at far end (hand/foot), 1 at the torn end
      let c = leg ? (y < 0.18 ? shoe : (P.pants === 'shorts' || P.pants === 'skirt' ? skin : cloth)) : ((sleeve === undefined ? 0.93 : sleeve) > 0.6 && y > 0.25 ? cloth : skin);
      if (y > 0.93) c = meat;
      cs.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    const v = new THREE.Vector3(dx * (3 + Math.random() * 4) + (Math.random() - 0.5) * 3, 2.5 + Math.random() * 3, dz * (3 + Math.random() * 4) + (Math.random() - 0.5) * 3);
    fx.gib(pos, v, m, 1, 'limb', floor);
    fx.bleed(pos, dx, dz, 2.5, floor);
    this.game.audio.crunch(this.x, this.z, 1.3);
  }
  // bleeding out after death: stumps and arteries pump in pulses, a pool grows where the body lies
  deadFx(dt) {
    const g = this.game, fx = g.fx, floor = this.y + 0.005; this.bleedT += dt;
    if (!fx.blood) return;
    const beat = 0.55 + this.bleedT * 0.08;
    const pulse = (Math.sin(this.bleedT / beat * Math.PI * 2) > 0.7);
    this.h.object.updateMatrixWorld(true);
    for (const s of this.stumps || []) {
      s.t += dt; if (s.t > s.dur) continue;
      if (pulse && Math.random() < 0.6) {
        const p = s.cap.getWorldPosition(new THREE.Vector3());
        const dir = new THREE.Vector3(0, 1, 0).transformDirection(s.bone.matrixWorld).add(new THREE.Vector3(0, 0.4, 0)).normalize();
        fx.spurt(p, dir, s.strength * (1 - s.t / s.dur) + 0.2, floor);
      }
    }
    if (this.artery && this.wounds && this.wounds.length && this.bleedT < 6 && pulse && Math.random() < 0.35) {
      const w = this.wounds[this.wounds.length - 1].g; const p = w.getWorldPosition(new THREE.Vector3());
      const dir = new THREE.Vector3(0, 0, 1).transformDirection(w.matrixWorld).add(new THREE.Vector3(0, 0.6, 0)).normalize();
      fx.spurt(p, dir, 0.7 * (1 - this.bleedT / 6) + 0.15, floor);
    }
    if (!this.pooled && this.bleedT > 1.1) {
      this.pooled = true;
      const c = this.h.bones.chest.getWorldPosition(new THREE.Vector3());
      fx.pool(c.x, c.z, 1.1 + Math.random() * 0.7 + (this.stumps?.length ? 0.5 : 0), floor);
      if (this.stumps?.some((s) => s.bone === this.h.bones.neck)) { const n = this.h.bones.neck.getWorldPosition(new THREE.Vector3()); fx.pool(n.x, n.z, 1.4, floor); }
    }
  }

  move(dt, wantX, wantZ, maxSpeed) {
    if (this.limpT && this.game.time < this.limpT) maxSpeed *= 0.55;
    const ax = wantX * maxSpeed, az = wantZ * maxSpeed;
    const k = Math.min(1, dt * 10);
    this.vx += (ax - this.vx) * k; this.vz += (az - this.vz) * k;
    let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    if (this.game.collideFn) [nx, nz] = this.game.collideFn(nx, nz, this.radius);
    // the real velocity after collision
    this.vx = (nx - this.x) / Math.max(dt, 1e-4); this.vz = (nz - this.z) / Math.max(dt, 1e-4);
    this.x = nx; this.z = nz;
    const gy = this.game.city.groundAt(nx, nz) - 0.0;
    this.y += (gy - this.y) * Math.min(1, dt * 14);
  }

  animate(dt, aiming) {
    this.h.object.position.set(this.x, this.y, this.z);
    this.h.update(dt, { vx: this.vx, vz: this.vz, aimYaw: this.aimYaw, aiming, face: this.face });
    // footsteps
    const sp = Math.hypot(this.vx, this.vz);
    if (sp > 0.8 && !this.dead) {
      this.stepT += dt * sp / (sp > 3 ? 1.1 : 0.75);
      if (this.stepT > 1) { this.stepT = 0; if (this.game.near(this, 22)) this.game.audio.step(this.x, this.z, true, this.team === 'player' ? 1.2 : 0.7); }
    }
  }

  lineOfSight(x, z) { return raycastWalls(this.game.city, this.x, this.z, x, z) >= 0.999; }

  // fire current weapon toward aimYaw
  fire(spreadMul = 1) {
    const g = this.game; const W = WEAPONS[this.weapon];
    if (!W || this.cool > 0) return false;
    this.cool = W.rate * (this.team === 'player' ? 1 : 1.6);
    if (W.melee) {
      this.h.punchT = 0; this.h.punchSide = -this.h.punchSide || 1;
      g.audio.whoosh(this.x, this.z);
      setTimeout(() => g.melee(this, W), 110);
      return true;
    }
    const muzzle = this.muzzlePos();
    const dir = new THREE.Vector3(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw));
    if (this.h.weapon) this.h.recoil = 1;
    g.fx.muzzle(muzzle, dir, W.pellets ? 1.5 : W.dmg > 100 ? 1.8 : 1);
    g.audio.gun(this.weapon, this.x, this.z);
    g.noise(this.x, this.z, 40, this);
    if (W.projectile) { g.fx.launch(W.projectile, muzzle, dir, this, (p) => g.blast(p, W.radius, W.dmg, this)); return true; }
    g.fx.casing(muzzle.clone().add(new THREE.Vector3(0, 0.05, 0)), this.aimYaw);
    g.audio.shell(this.x, this.z);
    const n = W.pellets || 1;
    for (let i = 0; i < n; i++) {
      const a = this.aimYaw + (Math.random() - 0.5) * 2 * (W.spread || 0) * spreadMul;
      g.shoot(this, muzzle, a, W.dmg, W.range || 60, W.pierce || 1, W.knock || 1);
    }
    return true;
  }
  muzzlePos() {
    const w = this.h.weapon;
    if (w) { w.updateMatrixWorld(true); return w.localToWorld(w.userData.muzzle.clone()); }
    return this.chest();
  }
}

// ---------------------------------------------------------------- brains
export function civilianBrain(a, dt) {
  const g = a.game; a.t -= dt;
  if (a.dead) return;
  if (a.talking) { a.move(dt, 0, 0, 0); a.face = Math.atan2(g.player.x - a.x, g.player.z - a.z); a.aimYaw = a.face; a.animate(dt, false); return; }
  a.face = undefined;
  if (a.state === 'flee') {
    const fx = a.x - a.fleeFrom.x, fz = a.z - a.fleeFrom.y; const d = Math.hypot(fx, fz) || 1;
    a.move(dt, fx / d, fz / d, 5.2 * a.speedMul);
    a.aimYaw = Math.atan2(a.vx, a.vz);
    if (a.t < 0) { a.state = 'idle'; a.t = 2; a.wander.set(a.x, a.z); a.home.set(a.x, a.z); }
    if (Math.random() < dt * 0.4) g.audio.voice('pain', a.x, a.z, a.female);
  } else {
    if (a.t < 0) {
      if (a.state === 'walk') { a.state = 'idle'; a.t = 2 + Math.random() * 4; }
      else if (a.data?.stay === 'still') { a.state = 'idle'; a.t = 3; }
      else {
        a.state = 'walk'; a.t = 4 + Math.random() * 6;
        const ang = Math.random() * Math.PI * 2, r = 2 + Math.random() * (a.data?.stay ? 3 : 10);
        a.wander.set(a.home.x + Math.cos(ang) * r, a.home.y + Math.sin(ang) * r);
      }
    }
    if (a.state === 'walk') {
      const dx = a.wander.x - a.x, dz = a.wander.y - a.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { a.state = 'idle'; a.t = 2 + Math.random() * 3; a.move(dt, 0, 0, 0); }
      else { a.move(dt, dx / d, dz / d, 1.35 * a.speedMul); a.aimYaw = Math.atan2(dx, dz); }
    } else a.move(dt, 0, 0, 0);
  }
  a.animate(dt, false);
}

export function panic(a, x, z) {
  if (a.dead || a.team !== 'civ' || a.talking || a.data?.mission || a.data?.sells) {
    if (a.data && !a.dead && a.team === 'civ') { a.face = Math.atan2(x - a.x, z - a.z); }
    return;
  }
  a.state = 'flee'; a.fleeFrom = new THREE.Vector2(x, z); a.t = 6 + Math.random() * 4;
}

// blue-mask gunmen / police share a shooter brain
export function shooterBrain(a, dt) {
  const g = a.game; a.t -= dt; a.cool -= dt;
  if (a.dead) return;
  const tgt = a.pickTarget ? a.pickTarget() : g.player;
  if (!tgt || tgt.dead) { a.move(dt, 0, 0, 0); a.animate(dt, false); return; }
  const dx = tgt.x - a.x, dz = tgt.z - a.z, d = Math.hypot(dx, dz);
  const sees = d < (a.sight || 22) && a.lineOfSight(tgt.x, tgt.z);
  if (sees) { a.alert = true; a.lastSeen = new THREE.Vector2(tgt.x, tgt.z); a.lostT = 0; } else a.lostT = (a.lostT || 0) + dt;
  if (!a.alert) { // patrol around post
    if (a.t < 0) { a.t = 3 + Math.random() * 4; const ang = Math.random() * 6.28; a.wander.set(a.home.x + Math.cos(ang) * 3, a.home.y + Math.sin(ang) * 3); }
    const wx = a.wander.x - a.x, wz = a.wander.y - a.z, wd = Math.hypot(wx, wz);
    if (wd > 0.5) { a.move(dt, wx / wd, wz / wd, 1.2); a.aimYaw = Math.atan2(wx, wz); } else a.move(dt, 0, 0, 0);
    a.animate(dt, false); return;
  }
  const W = WEAPONS[a.weapon];
  const want = W.melee ? 0.9 : (a.prefer || 8);
  let mx = 0, mz = 0;
  if (!sees && a.lastSeen) { // hunt last known position
    const lx = a.lastSeen.x - a.x, lz = a.lastSeen.y - a.z, ld = Math.hypot(lx, lz);
    if (ld > 1) { mx = lx / ld; mz = lz / ld; }
    if (a.lostT > 12) a.alert = false;
  } else {
    const ux = dx / (d || 1), uz = dz / (d || 1);
    if (d > want + 1.5) { mx = ux; mz = uz; }
    else if (d < want - 2 && !W.melee) { mx = -ux; mz = -uz; }
    // strafe
    if (!W.melee) { if (a.t < 0) { a.strafe = Math.random() < 0.5 ? -1 : 1; a.t = 1 + Math.random() * 2; } mx += -uz * a.strafe * 0.7; mz += ux * a.strafe * 0.7; }
    const lead = W.melee ? 0 : 0.15;
    const yaw = Math.atan2(dx + tgt.vx * lead, dz + tgt.vz * lead);
    a.aimYaw += wrap(yaw - a.aimYaw) * Math.min(1, dt * 7);
    const facing = Math.abs(wrap(yaw - a.aimYaw)) < 0.25;
    if (facing && a.cool <= 0 && (W.melee ? d < W.range + 0.3 : d < 30)) {
      if (!a.burst || a.burst <= 0) a.burst = W.auto ? 3 + Math.floor(Math.random() * 5) : 1;
      if (a.fire(a.inaccuracy || 2.5)) { a.burst--; if (a.burst <= 0) a.cool += 0.5 + Math.random() * 1.2; }
    }
  }
  const ml = Math.hypot(mx, mz);
  if (ml > 0.01) a.move(dt, mx / ml, mz / ml, (W.melee ? 4.6 : 3.2) * a.speedMul); else a.move(dt, 0, 0, 0);
  a.animate(dt, !W.melee || d < 3);
  if (W.melee) a.h.guard = d < 4;
}

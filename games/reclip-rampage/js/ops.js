// Outdoor jobs (stranger side missions and the story missions that play out on the streets) share this:
// their own foes, allies and markers, and clean-up that leaves the city as it was.
import * as THREE from 'three';
import { look } from './npcs.js';
import { Actor, civilianBrain } from './actors.js';

export const V2 = (x, z) => new THREE.Vector2(x, z);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class Op {
  constructor(g, o = {}) { this.g = g; this.foes = []; this.allies = []; this.props = []; this.t = 0; this.over = false; Object.assign(this, o); }
  foe(x, z, weapon = 'pistol', o = {}) {
    const g = this.g, e = g.spawnEnemy(x, z, weapon, o);
    e.sight = o.sight || 30; e.op = this;
    if (!o.calm) { e.alert = true; e.lastSeen = V2(g.player.x, g.player.z); }
    if (o.name) e.name = o.name;
    this.foes.push(e); return e;
  }
  // a friendly who fights Tribe Blue from where they stand (cops at the precinct, the technician...)
  ally(type, x, z, o = {}) {
    const g = this.g, a = new Actor(g, look(type, Math.random, o.look || {}), { x, z, team: 'ally', name: o.name || '', weapon: o.weapon || 'pistol', hp: o.hp || 160 });
    a.brain = guardBrain; a.post = V2(x, z); a.inaccuracy = 2.2; a.cool = Math.random(); a.data = { op: true };
    g.actors.push(a); this.allies.push(a); return a;
  }
  npc(type, x, z, o = {}) {
    const g = this.g, a = new Actor(g, look(type, Math.random, o.look || {}), { x, z, team: 'civ', name: o.name || '', data: { stay: 'still', ...(o.data || {}) } });
    a.brain = o.brain || civilianBrain; g.actors.push(a); this.allies.push(a); return a;
  }
  alive() { return this.foes.filter((e) => !e.dead && this.g.actors.includes(e)); }
  mark(x, z, o = {}) { const m = { x, z, op: this, ...o }; this.g.markers.push(m); return m; }
  unmark(m) { const L = this.g.markers, i = L.indexOf(m); if (i >= 0) L.splice(i, 1); }
  prop(obj) { this.g.scene.add(obj); this.props.push(obj); return obj; }
  dropFoes() { const g = this.g; for (const e of this.foes) if (g.actors.includes(e) && !e.dead) g.removeActor(e); this.foes = this.foes.filter((e) => e.dead); }
  cleanup(keepFoes = false) {
    const g = this.g;
    g.markers = g.markers.filter((m) => m.op !== this);
    for (const a of this.allies) if (g.actors.includes(a)) g.removeActor(a);
    if (!keepFoes) for (const e of this.foes) if (!e.dead && g.actors.includes(e) && Math.hypot(e.x - g.player.x, e.z - g.player.z) > 25) g.removeActor(e);
    for (const e of this.foes) if (!e.dead) e.op = null;
    for (const o of this.props) g.scene.remove(o);
    this.props = []; this.allies = [];
  }
}

// allies hold a post and shoot the nearest Tribe Blue they can see
export function guardBrain(a, dt) {
  const g = a.game; a.cool -= dt; if (a.dead) return;
  let best = null, bd = 26;
  for (const e of g.actors) if (e.team === 'enemy' && !e.dead) { const d = Math.hypot(e.x - a.x, e.z - a.z); if (d < bd && a.lineOfSight(e.x, e.z)) { bd = d; best = e; } }
  let mx = 0, mz = 0; const px = a.post.x - a.x, pz = a.post.y - a.z, pd = Math.hypot(px, pz);
  if (pd > 1.2) { mx = px / pd; mz = pz / pd; }
  if (best) {
    const yaw = Math.atan2(best.x - a.x, best.z - a.z); a.aimYaw += wrap(yaw - a.aimYaw) * Math.min(1, dt * 6);
    const p = g.player, bx = best.x - a.x, bz = best.z - a.z, qx = p.x - a.x, qz = p.z - a.z;
    const along = (qx * bx + qz * bz) / (bd || 1), lat = Math.abs(qx * bz - qz * bx) / (bd || 1);
    if (!(along > 0 && along < bd && lat < 0.9) && Math.abs(wrap(yaw - a.aimYaw)) < 0.2 && a.cool <= 0) { a.fire(a.inaccuracy || 2.2); a.cool += 0.4 + Math.random() * 0.7; }
  }
  const ml = Math.hypot(mx, mz);
  a.move(dt, ml ? mx / ml : 0, ml ? mz / ml : 0, 3.2);
  a.animate(dt, !!best);
}

// someone walking a fixed route of waypoints (the bagman, the aide); onEnd fires at the last one
export function routeBrain(a, dt) {
  if (a.dead) return;
  if (a.halt) { a.move(dt, 0, 0, 0); a.animate(dt, false); return; }
  const w = a.route[a.leg]; if (!w) { a.move(dt, 0, 0, 0); a.animate(dt, false); return; }
  const dx = w[0] - a.x, dz = w[1] - a.z, d = Math.hypot(dx, dz);
  if (d < 0.8) { a.leg++; if (a.leg >= a.route.length) a.onEnd?.(a); }
  else { a.move(dt, dx / d, dz / d, a.pace || 1.5); a.aimYaw = Math.atan2(dx, dz); }
  a.animate(dt, false);
}

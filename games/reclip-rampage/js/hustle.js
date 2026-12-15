// Things to do again and again once the story is moving:
//  - TURF WARS: eight Tribe Blue corners. Step into one to start a gang war; take it and it pays you.
//    Tribe Blue hit back at your corners now and then: get there in time or lose them.
//  - STREET CRIMES: muggings, hold-ups, getaways and gang-vs-police fights pop up near Alex.
//  - MISSION REPLAYS with medals (time + deaths) and best times.
//  - HIT CONTRACTS with a bonus condition (fast, untouched, quiet, blade).
//  - CHALLENGES with cash rewards, a stats page and a completion percentage.
// Everything is saved under g.side.hustle, and all jobs run in the side-job slot (one at a time).
import * as THREE from 'three';
import { Op, V2, routeBrain } from './ops.js';
import { POSE } from './interiors.js';
import { civilianBrain } from './actors.js';

const $ = (id) => document.getElementById(id);
const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const title = (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const LINES = [-87, -29, 29, 87];

export const TURFS = [
  { id: 'rust', name: 'Rust Yard', x: -87, z: -87 },
  { id: 'market', name: 'Old Market', x: -29, z: -87 },
  { id: 'cannery', name: 'Cannery Row', x: 87, z: -87 },
  { id: 'fifth', name: 'Fifth & Main', x: 87, z: -29 },
  { id: 'sprawl', name: 'The Sprawl', x: 87, z: 87 },
  { id: 'hollow', name: 'Hollow Street', x: 29, z: 87 },
  { id: 'chapel', name: 'Chapel Street', x: -29, z: 87 },
  { id: 'south', name: 'Southgate', x: -87, z: 87 },
];
// par times (seconds) for gold medals; nightclub isn't replayable (the friendship is for keeps)
const PAR = { weapon_hunt: 240, hotel_assault: 360, warehouse_fight: 360, fight_club: 420, basement_mission: 420, street_racing: 260, laser_dodge: 330, core_defense: 330, bagman: 240, precinct_siege: 420, tail_aide: 360, lieutenants: 600, club_siege: 360, blue_monday: 600, tower_assault: 600 };
const MEDAL = [null, ['BRONZE', '#c08050'], ['SILVER', '#c8ccd4'], ['GOLD', '#f0c23a']];
const BONUS = [0, 150, 350, 700];
const MODS = {
  fast: ['FAST', 'Kill the target within 100 seconds of taking the job'],
  untouched: ['UNTOUCHED', 'Take less than 35 damage'],
  quiet: ['QUIET', 'Kill the target before he knows you\'re there'],
  blade: ['BLADE', 'Kill the target with your fists or a knife'],
};
const MARKS = ['Johnny "Socks" Lugo', 'Mags Delaney', 'Big Earl Pruitt', 'Nico Varga', '"Doc" Halloran', 'Freddie Two-Phones', 'Ronnie Blue', 'Silas Crane', 'Pauly Marchetti', 'Victor "Vic" Moss', 'Gus the Greek', 'Lenny Ash'];

const stat = (S, k, n = 1) => { S.stats[k] = (S.stats[k] || 0) + n; };
export const CHALLENGES = [
  ['kills1', 'FIRST BLOOD', 'Kill a Tribe Blue member', (h) => h.stats.kills >= 1, 50],
  ['kills100', 'BODY COUNT', 'Kill 100 Tribe Blue', (h) => h.stats.kills >= 100, 500],
  ['kills500', 'ONE MAN ARMY', 'Kill 500 Tribe Blue', (h) => h.stats.kills >= 500, 2000],
  ['kills1000', 'THE REAPER OF RECLIP', 'Kill 1,000 Tribe Blue', (h) => h.stats.kills >= 1000, 5000],
  ['melee50', 'BARE KNUCKLES', '50 kills with fists or a knife', (h) => h.stats.melee >= 50, 800],
  ['blast25', 'DEMOLITION', '25 kills with explosives', (h) => h.stats.blast >= 25, 800],
  ['crime1', 'GOOD SAMARITAN', 'Stop a street crime', (h) => h.stats.crimes >= 1, 100],
  ['crime10', 'NEIGHBOURHOOD WATCH', 'Stop 10 street crimes', (h) => h.stats.crimes >= 10, 600],
  ['crime50', 'THE VIGILANTE', 'Stop 50 street crimes', (h) => h.stats.crimes >= 50, 3000],
  ['turf1', 'FOOTHOLD', 'Take a Tribe Blue corner', (h) => h.stats.turfsTaken >= 1, 300],
  ['turf4', 'HALF THE MAP', 'Hold 4 corners at once', (h, g) => owned(g) >= 4, 1000],
  ['turf8', 'KING OF RECLIP', 'Hold all 8 corners at once', (h, g) => owned(g) >= 8, 5000],
  ['defend5', 'NOT ON MY BLOCK', 'Fight off 5 counter-attacks', (h) => h.stats.defends >= 5, 1200],
  ['contract1', 'FOR HIRE', 'Finish a hit contract', (h) => h.stats.contracts >= 1, 200],
  ['contract10', 'PROFESSIONAL', 'Finish 10 hit contracts', (h) => h.stats.contracts >= 10, 1500],
  ['bonus5', 'PERFECTIONIST', 'Meet the bonus on 5 contracts', (h) => h.stats.bonuses >= 5, 1200],
  ['gold1', 'GOLDEN', 'Earn a gold medal', (h) => golds(h) >= 1, 300],
  ['gold8', 'MEDAL CABINET', 'Earn 8 gold medals', (h) => golds(h) >= 8, 2000],
  ['goldall', 'FLAWLESS RUN', 'Gold on every replayable mission', (h) => golds(h) >= Object.keys(PAR).length, 10000],
  ['story', 'THE END', 'Finish the story', (h, g) => !g.nextMission(), 1000],
  ['strangers', 'FRIEND OF THE CITY', 'Finish all six strangers\' jobs', (h, g) => Object.values(g.side.strangers || {}).filter((v) => v?.done).length >= 6, 1000],
  ['caches', 'SCAVENGER', 'Find all 15 ammo caches', (h, g) => g.side.caches.length >= 15, 500],
  ['rampages', 'RAMPAGE', 'Beat all 5 rampages', (h, g) => g.side.rampages.length >= 5, 1000],
  ['bounty10', 'BOUNTY HUNTER', 'Collect 10 of the Captain\'s bounties', (h, g) => (g.side.bounties || 0) >= 10, 1500],
  ['walk5', 'STREET LEGS', 'Walk 5 km', (h) => h.stats.walked >= 5000, 300],
  ['walk25', 'MARATHON MAN', 'Walk 25 km', (h) => h.stats.walked >= 25000, 1500],
  ['rich', 'HIGH ROLLER', 'Have $25,000 on you', (h, g) => g.money >= 25000, 2500],
];
const owned = (g) => TURFS.filter((t) => g.side.hustle.turf[t.id] === 'ours').length;
const golds = (h) => Object.values(h.medals).filter((m) => m.medal >= 3).length;

// points on the street grid: every crossing, plus the middle of each block's side
const near = (v) => LINES.reduce((b, l) => (Math.abs(l - v) < Math.abs(b - v) ? l : b), LINES[0]);
function roadPoints() { const pts = []; for (const a of LINES) for (const b of LINES) pts.push([a, b]); for (const a of LINES) for (const b of [-58, 0, 58, -116, 116]) pts.push([a, b], [b, a]); return pts; }
// a free spot near (x, z): nobody spawns inside a wall
function safe(g, x, z) {
  for (let r = 0; r < 9; r += 0.8) for (let k = 0; k < (r ? 10 : 1); k++) {
    const a = k / 10 * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const [cx, cz] = g.collideFn(px, pz, 0.5); if (Math.hypot(cx - px, cz - pz) < 0.02) return [px, pz];
  }
  return [x, z];
}
function stillBrain(a, dt) { if (a.dead) return; a.vx = a.vz = 0; a.h.object.position.set(a.x, a.y, a.z); a.h.legsYaw = a.aimYaw; a.h.update(dt, { aimYaw: a.aimYaw }); }
// someone Tribe Blue shoot at first if they're closer than Alex (police in a gang fight)
const nearestOf = (g, list) => (e) => {
  if (e._tgtT > g.time && e._tgt && !e._tgt.dead) return e._tgt;
  let best = g.player, bd = Math.hypot(g.player.x - e.x, g.player.z - e.z);
  for (const v of list()) if (!v.dead) { const d = Math.hypot(v.x - e.x, v.z - e.z) - 2; if (d < bd) { bd = d; best = v; } }
  e._tgt = best; e._tgtT = g.time + 2 + R() * 2; return best;
};
// a robber legging it along the streets until he's shot at or sees Alex up close, then a gunman
function runnerBrain(a, dt) {
  const g = a.game; if (a.dead) return;
  const p = g.player, d = Math.hypot(p.x - a.x, p.z - a.z);
  if (a.alert || a.hp < a.maxHp || d < 9) { a.alert = true; a.lastSeen = V2(p.x, p.z); a.brain = g.shooterBrain; return g.shooterBrain(a, dt); }
  return routeBrain(a, dt);
}

export class Hustle {
  constructor(g) {
    this.g = g; this.side = g.sideMgr; this.run = null; this.replay = null; this.crimeT = 75; this.payT = 0; this.achT = 0;
    this.buildRings();
    this.hook();
    const pb = $('progress'); if (pb) pb.onclick = () => { g.togglePause(); this.open(); };
  }
  static fresh() { return { turf: {}, attackAt: 0, medals: {}, contracts: [], ach: [], stats: { kills: 0, melee: 0, blast: 0, crimes: 0, turfsTaken: 0, defends: 0, lost: 0, contracts: 0, bonuses: 0, walked: 0, deaths: 0, earned: 0 } }; }
  get H() { const S = this.g.side; if (!S.hustle) S.hustle = Hustle.fresh(); const f = Hustle.fresh(); for (const k in f) if (S.hustle[k] == null) S.hustle[k] = f[k]; S.hustle.stats = { ...f.stats, ...S.hustle.stats }; return S.hustle; }
  unlocked() { return !!this.g.done?.weapon_hunt; }
  busy() { const g = this.g; return !!(g.activeMission || this.side.op || g.interior || g.dying || g.player?.dead || this.side.collect?.ramp || g.state !== 'play'); }

  // ---------------------------------------------------------------- wiring into main
  hook() {
    const g = this.g, side = this.side, self = this;
    const oStart = g.startMission.bind(g);
    g.startMission = (id, giver) => { self.run = { id, t: 0, deaths: 0 }; oStart(id, giver); };
    const oDown = g.playerDown.bind(g);
    g.playerDown = (k, kind) => { if (g.activeMission && self.run) self.run.deaths++; stat(self.H, 'deaths'); return oDown(k, kind); };
    const oComplete = g.completeMission.bind(g);
    g.completeMission = (id, pay, t, sub) => {
      if (g.done[id]) return;
      const r = self.run?.id === id ? self.run : null; let medal = 0;
      if (r && PAR[id]) {
        medal = r.deaths === 0 && r.t <= PAR[id] ? 3 : r.deaths <= 1 && r.t <= PAR[id] * 1.6 ? 2 : 1;
        const M = self.H.medals[id] || (self.H.medals[id] = { medal: 0, best: null });
        const newBest = M.best == null || r.t < M.best; M.medal = Math.max(M.medal, medal); if (newBest) M.best = Math.round(r.t);
        sub = (sub ? sub + ' · ' : '') + `${MEDAL[medal][0]} MEDAL · ${fmt(r.t)}${newBest ? ' (best)' : ''}`;
      }
      if (self.replay === id) { pay = BONUS[medal]; self.replay = null; }
      self.run = null;
      oComplete(id, pay, t, sub);
    };
    const oAbandon = g.abandonMission.bind(g);
    g.abandonMission = () => { const was = self.replay; oAbandon(); self.endReplay(); if (was) g.pointToNext(); };
    // a replay must never lose the mission from the save
    const oSave = g.save.bind(g);
    g.save = () => {
      const id = self.replay;
      if (id && !g.done[id]) { g.done[id] = true; const am = g.activeMission; g.activeMission = null; oSave(); delete g.done[id]; g.activeMission = am; }
      else oSave();
    };
    const oDeath = g.onDeath.bind(g);
    g.onDeath = (a, killer, kind) => {
      a._killKind = kind;
      if (killer === g.player && a.team === 'enemy' && a !== g.player) { const H = self.H; stat(H, 'kills'); if (kind === 'melee' || kind === 'stab') stat(H, 'melee'); if (kind === 'blast') stat(H, 'blast'); }
      return oDeath(a, killer, kind);
    };
    const oPD = side.onPlayerDown.bind(side);
    side.onPlayerDown = () => { const o = side.op; if (o?.hustle) { if (side.collect.ramp) side.collect.endRampage(false, true); side.endOp(false, o.failMsg || 'You went down.'); } else oPD(); };
    const oBlips = side.blips.bind(side);
    side.blips = () => oBlips().concat(self.blips());
    const oUpd = side.update.bind(side);
    side.update = (dt) => { oUpd(dt); self.update(dt); };
    const oLoad = side.load.bind(side);
    side.load = (s) => { oLoad(s); self.H; self.syncRings(); self.replay = null; self.run = null; };
    addEventListener('keydown', (e) => { if (e.code === 'KeyJ' && g.state === 'play' && !g.paused && (!g.modal || g.modal === 'hustle')) { if (g.modal === 'hustle') g.closeModal(); else this.open(); } });
  }
  // step out of the apartment (or any room) onto the street in front of its door
  leaveRoom() { const g = this.g; if (!g.interior) return; const b = g.interiors.back, p = g.player; g.interiors.exit(true); if (b && p) { p.x = b.x; p.z = b.z + 3; p.h.object.position.set(p.x, g.city.groundAt(p.x, p.z), p.z); g.camT = null; } }
  endReplay() { const id = this.replay; if (id) { this.g.done[id] = true; this.replay = null; } this.run = null; }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.g, H = this.H, p = g.player; if (!p || g.state !== 'play') return;
    if (this.run && g.activeMission?.id === this.run.id) this.run.t += dt;
    // damage taken (for contracts) and distance walked
    if (p !== this.lastP) { this.lastP = p; this.lastHp = p.hp; this.lastPos = [p.x, p.z]; }
    if (p.hp < this.lastHp) this.dmg = (this.dmg || 0) + (this.lastHp - p.hp);
    this.lastHp = p.hp;
    if (!g.interior && this.lastPos) { const d = Math.hypot(p.x - this.lastPos[0], p.z - this.lastPos[1]); if (d < 3) H.stats.walked += d; }
    this.lastPos = [p.x, p.z];
    this.animRings(g.time);
    if ((this.achT += dt) > 2) { this.achT = 0; this.checkChallenges(); }
    if (!this.unlocked() || g.interior) return;
    // turf income every three minutes of play
    const n = owned(g);
    if (n && (this.payT += dt) > 180) { this.payT = 0; const cash = n * 60 * (n === 8 ? 2 : 1); g.money += cash; stat(H, 'earned', cash); g.audio.cash(); g.ui.feed(`Turf income · ${n} corner${n > 1 ? 's' : ''} · +$${cash}`, '#7dff9b'); }
    if (this.busy()) return;
    // stepping onto a Tribe Blue corner starts a war
    for (const t of TURFS) {
      if (H.turf[t.id] === 'ours') continue;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < 8) return this.side.startOp(this.warOp(t, false));
      if (d < 22 && this.warnT !== t.id) { this.warnT = t.id; g.ui.feed(`Tribe Blue turf: ${t.name}. Step into the ring to start a war.`, '#6aa0ff'); }
    }
    // counter-attacks on Alex's corners
    if (n && g.playT > (H.attackAt || 0)) {
      if (!H.attackAt) { H.attackAt = g.playT + rr(300, 420); }
      else { H.attackAt = g.playT + rr(330, 540); return this.side.startOp(this.defendOp(pick(TURFS.filter((t) => H.turf[t.id] === 'ours')))); }
    }
    // street crimes near Alex
    if ((this.crimeT -= dt) < 0) { this.crimeT = rr(70, 130); const op = this.crimeOp(); if (op) this.side.startOp(op); }
  }

  // ---------------------------------------------------------------- turf rings
  buildRings() {
    const g = this.g; this.rings = {};
    for (const t of TURFS) {
      const grp = new THREE.Group(); grp.position.set(t.x, 0.04, t.z);
      const mat = new THREE.MeshBasicMaterial({ color: 0x3a7bff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(9.4, 10, 72), mat); ring.rotation.x = -Math.PI / 2; grp.add(ring);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(9.4, 48), new THREE.MeshBasicMaterial({ color: 0x3a7bff, transparent: true, opacity: 0.07, depthWrite: false, toneMapped: false })); fill.rotation.x = -Math.PI / 2; grp.add(fill);
      // a flag on a pole: blue rag for Tribe Blue, a green one once it's Alex's
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x333438, metalness: 0.8, roughness: 0.4 }));
      pole.position.set(8, 1.7, 8); pole.castShadow = true; grp.add(pole);
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.88, 8, 1), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
      flag.position.set(8.72, 2.95, 8); grp.add(flag);
      g.scene.add(grp);
      this.rings[t.id] = { grp, mat, fill, flag, cv, tex, owner: null, base: flag.geometry.attributes.position.array.slice() };
    }
    this.syncRings();
  }
  paintFlag(r, ours) {
    const x = r.cv.getContext('2d'), W = 256, H = 160;
    x.fillStyle = ours ? '#1d5a2a' : '#173a8a'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(0,0,0,${R() * 0.12})`; x.fillRect(R() * W, R() * H, 3, 3); }
    x.fillStyle = ours ? '#cfe8c8' : '#9cc0ff'; x.font = 'bold 44px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ours ? 'ALEX' : 'TRIBE', W / 2, H * 0.36); x.fillText(ours ? 'RUNS IT' : 'BLUE', W / 2, H * 0.7);
    r.tex.needsUpdate = true;
  }
  syncRings() {
    const g = this.g; if (!this.rings || !g.side) return; const H = this.H, on = this.unlocked();
    for (const t of TURFS) {
      const r = this.rings[t.id], ours = H.turf[t.id] === 'ours'; r.grp.visible = on;
      if (r.owner !== (ours ? 'ours' : 'blue')) { r.owner = ours ? 'ours' : 'blue'; this.paintFlag(r, ours); }
      const c = ours ? 0x4ad16a : 0x3a7bff; r.mat.color.setHex(c); r.fill.material.color.setHex(c);
    }
  }
  animRings(t) {
    if (!this.rings) return; const att = this.side.op?.kind === 'defend' ? this.side.op.turf.id : null;
    if ((this._syncT = (this._syncT || 0) + 1) % 60 === 0) this.syncRings();
    for (const id in this.rings) {
      const r = this.rings[id];
      r.mat.opacity = id === att ? 0.4 + 0.5 * Math.abs(Math.sin(t * 6)) : 0.45 + 0.12 * Math.sin(t * 2 + id.length);
      if (id === att) r.mat.color.setHex(0xff3a3a);
      const P = r.flag.geometry.attributes.position, B = r.base; // the flag waves
      for (let i = 0; i < P.count; i++) { const x0 = B[i * 3]; P.array[i * 3 + 2] = Math.sin(t * 4 + x0 * 3) * 0.08 * (x0 + 0.7); }
      P.needsUpdate = true;
    }
  }
  blips() {
    const g = this.g, out = []; if (!this.unlocked() || !g.side) return out; const H = this.H;
    for (const t of TURFS) {
      const ours = H.turf[t.id] === 'ours', att = this.side.op?.kind === 'defend' && this.side.op.turf === t;
      out.push({ x: t.x, z: t.z, c: att ? '#ff3a3a' : ours ? '#4ad16a' : '#3a7bff', g: att ? '!' : 'T', name: (ours ? 'Your turf: ' : 'Tribe Blue turf: ') + t.name, sub: att ? 'UNDER ATTACK' : ours ? 'Pays every 3 minutes' : 'Step inside to start a war', edge: att });
    }
    const o = this.side.op; if (o?.kind === 'crime' && o.at && !o.engaged) out.push({ x: o.at[0], z: o.at[1], c: '#ff3030', g: '!', name: 'Crime in progress', sub: o.label, edge: true, big: true });
    return out;
  }

  // ---------------------------------------------------------------- turf wars
  diff() { const g = this.g; return owned(g) + g.STORY.filter((k) => g.done[k]).length / 4; }
  squad(n, d) {
    const pool = d < 2 ? ['pistol', 'pistol', 'fists', 'knife', 'smg'] : d < 4 ? ['pistol', 'smg', 'shotgun', 'knife', 'smg'] : d < 6 ? ['smg', 'shotgun', 'rifle', 'smg', 'pistol'] : ['rifle', 'smg', 'shotgun', 'rifle', 'launcher', 'smg'];
    return Array.from({ length: n }, () => pick(pool));
  }
  // the streets into a corner: Tribe Blue come down the roads
  entries(t) { return [[t.x + 30, t.z], [t.x - 30, t.z], [t.x, t.z + 30], [t.x, t.z - 30]].filter(([x, z]) => Math.abs(x) < 140 && Math.abs(z) < 140); }
  warOp(t, defend) {
    const g = this.g, self = this, H = this.H, d = this.diff();
    const waves = defend ? 2 : 3;
    const op = new Op(g, {
      kind: defend ? 'defend' : 'war', hustle: true, turf: t, wave: -1, gap: g.time + 2.5, far: 0,
      failMsg: defend ? `Tribe Blue took ${t.name} back.` : `You lost the war for ${t.name}.`,
      start() {
        g.ui.banner(defend ? 'DEFEND YOUR TURF' : 'GANG WAR', defend ? `${t.name}. Hold it.` : `${t.name}. ${waves} waves. Stay inside the area.`, defend ? '#ff4a3a' : '#6aa0ff', 3200);
        g.audio.siren?.(false);
      },
      update(dt) {
        const p = g.player, dist = Math.hypot(p.x - t.x, p.z - t.z), alive = this.alive().length;
        this.far = dist > 45 ? this.far + dt : 0;
        if (this.far > 8) return self.side.endOp(false, defend ? `You left ${t.name}. Tribe Blue have it now.` : `You ran from the war for ${t.name}.`);
        if (this.wave >= 0 && alive === 0 && this.gap === null) {
          if (this.wave === waves - 1) return this.win();
          this.gap = g.time + 3.5; g.ui.feed(`Wave ${this.wave + 1} down. More coming.`, '#e8c24a');
        }
        if (this.gap !== null && g.time > this.gap) {
          this.gap = null; this.wave++;
          const n = Math.min(13, 4 + Math.floor(d * 0.8) + this.wave * 2), ws = self.squad(n, d + this.wave), E = self.entries(t);
          ws.forEach((w, i) => { const [ex, ez] = E[i % E.length]; const [x, z] = safe(g, ex + rr(-3, 3), ez + rr(-3, 3)); const e = this.foe(x, z, w, { sight: 45, hp: 80 + d * 8 }); e.prefer = 5 + R() * 6; });
          if (this.wave === waves - 1 && d >= 3) { const [ex, ez] = pick(E); const [x, z] = safe(g, ex, ez); this.foe(x, z, d >= 6 ? 'minigun' : 'shotgun', { brute: true, hp: 300 + d * 40, name: 'Corner Boss', sight: 45 }); }
        }
        g.objective = `<b>${defend ? 'DEFEND' : 'GANG WAR'}</b> · ${t.name} · Wave <b>${Math.max(1, this.wave + 1)}/${waves}</b> · Tribe Blue left <b>${alive}</b>${this.far > 0 ? ` · <span style="color:#ff6a6a">GET BACK ${Math.max(0, 8 - this.far).toFixed(1)}s</span>` : ''}`;
      },
      win() {
        this.won = true; const pay = defend ? 300 + Math.round(d * 40) : 500 + Math.round(d * 60);
        H.turf[t.id] = 'ours'; stat(H, defend ? 'defends' : 'turfsTaken'); g.money += pay; stat(H, 'earned', pay); g.audio.cash(); g.audio.passed?.();
        const n = owned(g);
        g.ui.banner(defend ? 'TURF DEFENDED' : 'TURF TAKEN', `${t.name} is yours · ${n}/8 corners · +$${pay}`, '#4ad16a', 3800);
        if (n === 8 && !defend) setTimeout(() => g.ui.banner('KING OF RECLIP', 'Every corner in the city is yours. Turf income doubled.', '#f0c23a', 4500), 4200);
        if (!H.attackAt || H.attackAt - g.playT > 600) H.attackAt = g.playT + rr(300, 420);
        self.syncRings(); self.side.endOp(true); g.save();
      },
      finish(won) { if (!won && defend) { H.turf[t.id] = 'blue'; stat(H, 'lost'); self.syncRings(); } },
    });
    return op;
  }
  // Tribe Blue hit one of Alex's corners: 90 seconds to get there, then two waves
  defendOp(t) {
    const g = this.g, self = this, H = this.H;
    const war = this.warOp(t, true), wStart = war.start, wUpdate = war.update;
    Object.assign(war, {
      left: 90, arrived: false, kind: 'defend',
      start() {
        g.ui.banner('YOUR TURF IS UNDER ATTACK', `Tribe Blue are hitting ${t.name}. Get there in 90 seconds.`, '#ff4a3a', 4000);
        g.audio.siren?.(false); this.m = this.mark(t.x, t.z);
      },
      update(dt) {
        if (!this.arrived) {
          this.left -= dt; const d = Math.hypot(g.player.x - t.x, g.player.z - t.z);
          g.objective = `<b>TURF UNDER ATTACK</b> · Get to <b>${t.name}</b> · <span style="color:${this.left < 20 ? '#ff6a6a' : '#fff'}">${fmt(Math.max(0, this.left))}</span> · ${Math.round(d)} m`;
          if (this.left <= 0) return self.side.endOp(false, `Too late. Tribe Blue took ${t.name}.`);
          if (d < 20) { this.arrived = true; this.unmark(this.m); this.gap = g.time + 1; wStart.call(this); }
          return;
        }
        wUpdate.call(this, dt);
      },
    });
    return war;
  }

  // ---------------------------------------------------------------- street crimes
  crimeSpot() {
    const g = this.g, p = g.player, pts = roadPoints();
    const ok = pts.filter(([x, z]) => { const d = Math.hypot(x - p.x, z - p.z); return d > 32 && d < 80 && !TURFS.some((t) => Math.hypot(t.x - x, t.z - z) < 14); });
    if (!ok.length) return null; const [x, z] = pick(ok); this.rawSpot = [x, z]; return safe(g, x, z);
  }
  crimeOp() {
    const g = this.g, self = this, H = this.H, at = this.crimeSpot(); if (!at) return null;
    const type = pick(['mugging', 'mugging', 'holdup', 'getaway', 'gangfight']);
    const area = title(g.city.areaAt(at[0], at[1]));
    const label = { mugging: `Mugging in ${area}`, holdup: `Armed hold-up in ${area}`, getaway: `Robbers fleeing ${area}`, gangfight: `Police under fire in ${area}` }[type];
    const pay = { mugging: rr(120, 220), holdup: rr(300, 450), getaway: rr(400, 700), gangfight: rr(350, 500) }[type] | 0;
    const op = new Op(g, {
      kind: 'crime', hustle: true, at, label, type, life: 80, engaged: false, failMsg: 'You went down. The crooks got away.',
      start() {
        const [x, z] = at, d = self.diff();
        if (type === 'mugging' || type === 'holdup') {
          const [vx, vz] = safe(g, x + 1.2, z); const v = this.victim = this.npc(pick(['civilian', 'lady', 'worker', 'businessman']), vx, vz, { name: 'Victim' });
          v.brain = stillBrain; v.h.poseFn = POSE.cower; v.aimYaw = rr(-3, 3); v.data = { op: true, line: 'Help! Please, help me!', name: 'Victim' };
          const n = type === 'mugging' ? 1 + (R() < 0.5) : 3 + Math.min(2, d / 3 | 0);
          for (let i = 0; i < n; i++) { const [ex, ez] = safe(g, x + rr(-2.5, 2.5), z + rr(-2.5, 2.5)); const e = this.foe(ex, ez, type === 'mugging' ? pick(['knife', 'fists', 'pistol']) : pick(['pistol', 'smg', 'shotgun']), { calm: true, sight: 14 }); e.aimYaw = Math.atan2(vx - ex, vz - ez); }
        } else if (type === 'getaway') {
          // run to the nearest crossing on this street, then crossing to crossing (never back the way they came)
          const [rx, rz] = self.rawSpot; let cx = LINES.includes(rx) ? rx : near(rx), cz = LINES.includes(rx) ? near(rz) : rz;
          const route = [[cx, cz]]; let last = null;
          for (let i = 0; i < 6; i++) {
            const nb = []; const xi = LINES.indexOf(cx), zi = LINES.indexOf(cz);
            for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = LINES[xi + dx], nz = LINES[zi + dz]; if (nx !== undefined && nz !== undefined && !(last && last[0] === nx && last[1] === nz)) nb.push([nx, nz]); }
            last = [cx, cz]; [cx, cz] = pick(nb); route.push([cx, cz]);
          }
          for (let i = 0; i < 3; i++) { const [ex, ez] = safe(g, x + rr(-2, 2), z + rr(-2, 2)); const e = this.foe(ex, ez, pick(['pistol', 'smg', 'pistol']), { calm: true, sight: 10 }); e.brain = runnerBrain; e.route = route.map(([a, b]) => [a + rr(-1.5, 1.5), b + rr(-1.5, 1.5)]); e.leg = 0; e.pace = 3.6; e.onEnd = () => { if (!this.over && !e.dead) self.side.endOp(false, 'They got away with the money.'); }; }
        } else {
          for (let i = 0; i < 3; i++) { const [cx, cz] = safe(g, x + rr(-3, 3), z + rr(-3, 3)); this.ally(i ? 'police' : 'swat', cx, cz, { name: 'Officer', weapon: i ? 'pistol' : 'smg', hp: 200 }); }
          const E = self.entries({ x, z }).map(([ex, ez]) => [x + (ex - x) * 0.6, z + (ez - z) * 0.6]);
          const n = 4 + Math.min(4, d / 2 | 0);
          for (let i = 0; i < n; i++) { const [ex, ez] = E[i % E.length]; const [fx, fz] = safe(g, ex + rr(-2, 2), ez + rr(-2, 2)); const e = this.foe(fx, fz, pick(self.squad(1, d)), { sight: 35 }); const pt = nearestOf(g, () => this.allies); e.pickTarget = () => pt(e); }
        }
        g.ui.banner('CRIME IN PROGRESS', `${label}. $${pay} if you deal with it.`, '#ff4a3a', 3000);
        g.ui.feed('Red ! on the radar', '#ff6a6a');
      },
      update(dt) {
        const p = g.player, dist = Math.hypot(p.x - at[0], p.z - at[1]), alive = this.alive();
        if (!this.engaged) {
          if (dist < 28 || alive.some((e) => e.alert || e.hp < e.maxHp)) { this.engaged = true; this.over2 = 0; }
          else if (type !== 'getaway' && (this.life -= dt) < 0) { g.ui.feed('Too late. The crooks are gone.', '#bdbdbd'); return self.side.endOp(false); }
        }
        if (type === 'getaway' && !this.engaged) this.at = [alive[0]?.x ?? at[0], alive[0]?.z ?? at[1]];
        if (this.victim?.dead) return self.side.endOp(false, 'The victim didn\'t make it.');
        if (type === 'gangfight' && this.allies.every((a) => a.dead)) return self.side.endOp(false, 'The officers are down.');
        if (dist > 120 && this.engaged && type !== 'getaway') return self.side.endOp(false, 'You left the scene.');
        g.objective = `<b>CRIME</b> · ${label} · Crooks left <b>${alive.length}</b>${!this.engaged && type !== 'getaway' ? ` · ${Math.round(dist)} m · <span style="opacity:.7">${Math.ceil(this.life)}s</span>` : ''}`;
        if (alive.length === 0) {
          g.money += pay; stat(H, 'crimes'); stat(H, 'earned', pay); g.audio.cash();
          if (type === 'gangfight' && g.wanted) { g.wanted = 0; g.audio.siren(false); }
          const thanks = type === 'mugging' || type === 'holdup' ? ' · "Thank you, thank you!"' : type === 'gangfight' ? ' · The police owe you one' : '';
          g.ui.banner('CRIME STOPPED', `+$${pay}${thanks} · ${H.stats.crimes} stopped`, '#4ad16a', 3000);
          if (this.victim) { const v = this.victim; v.brain = civilianBrain; v.h.poseFn = null; v.data = null; v.home?.set(v.x, v.z); this.allies = this.allies.filter((a) => a !== v); }
          self.side.endOp(true);
        }
      },
      // the cleared victim walks off and fades out later with the crowd
      finish() {},
    });
    Object.defineProperty(op, 'at', { get() { return this._at || at; }, set(v) { this._at = v; } });
    return op;
  }

  // ---------------------------------------------------------------- hit contracts
  contracts() {
    const H = this.H, g = this.g;
    while (H.contracts.length < 3) {
      const [x, z] = pick(roadPoints().filter(([a, b]) => !TURFS.some((t) => Math.hypot(t.x - a, t.z - b) < 16) && !H.contracts.some((c) => Math.hypot(c.x - a, c.z - b) < 30)));
      const n = H.stats.contracts;
      H.contracts.push({ name: pick(MARKS.filter((m) => !H.contracts.some((c) => c.name === m))), x, z, mod: pick(Object.keys(MODS)), pay: 450 + Math.min(12, n) * 70 + (R() * 100 | 0), guards: 2 + Math.min(5, n / 2 | 0) });
    }
    void g; return H.contracts;
  }
  contractOp(c) {
    const g = this.g, self = this, H = this.H;
    return new Op(g, {
      kind: 'contract', hustle: true, t: 0, failMsg: `${c.name} lives another day. The contract is still open.`,
      start() {
        const [x, z] = safe(g, c.x, c.z);
        this.boss = this.foe(x, z, pick(['pistol', 'shotgun', 'smg']), { calm: true, sight: 13, hp: 240, name: c.name, brute: R() < 0.3 });
        for (let i = 0; i < c.guards; i++) { const [gx, gz] = safe(g, x + rr(-6, 6), z + rr(-6, 6)); this.foe(gx, gz, pick(['pistol', 'smg', 'knife', 'shotgun']), { calm: true, sight: 13 }); }
        this.m = this.mark(x, z); self.dmg = 0;
        g.ui.banner('HIT CONTRACT', `${c.name} · $${c.pay} · Bonus: ${MODS[c.mod][1].toLowerCase()}`, '#d8b45a', 3600);
      },
      update(dt) {
        this.t += dt; const b = this.boss;
        if (!b.dead) { if (b.alert) this.wasAlert = true; if (this.m && Math.hypot(g.player.x - b.x, g.player.z - b.z) < 15) { this.unmark(this.m); this.m = null; } }
        const okNow = { fast: this.t <= 100, untouched: (self.dmg || 0) < 35, quiet: !this.wasAlert, blade: true }[c.mod];
        g.objective = `<b>CONTRACT</b> · ${c.name} · $${c.pay} · Bonus <b>${MODS[c.mod][0]}</b> ${okNow ? '<span style="color:#7dff9b">on</span>' : '<span style="color:#ff6a6a">missed</span>'}${c.mod === 'fast' ? ' · ' + fmt(this.t) : ''}`;
        if (b.dead) {
          const kindOk = c.mod !== 'blade' || b._killKind === 'melee' || b._killKind === 'stab';
          const bonus = okNow && kindOk && !(c.mod === 'quiet' && b.alert) ? Math.round(c.pay * 0.6) : 0;
          const total = c.pay + bonus; g.money += total; stat(H, 'contracts'); stat(H, 'earned', total); if (bonus) stat(H, 'bonuses');
          g.audio.cash(); g.audio.passed?.();
          g.ui.banner('CONTRACT COMPLETE', `${c.name} · +$${c.pay}${bonus ? ` · ${MODS[c.mod][0]} bonus +$${bonus}` : ' · no bonus'}`, '#f0c23a', 3800);
          H.contracts = H.contracts.filter((k) => k !== c); self.contracts();
          self.side.endOp(true); g.save();
        }
      },
    });
  }

  // ---------------------------------------------------------------- replays
  replayMission(id) {
    const g = this.g; if (!g.done[id] || !PAR[id]) return;
    g.closeModal();
    if (this.side.op) this.side.endOp(false);
    if (g.activeMission) g.abandonMission();
    const f = $('fade'); f.style.transition = 'opacity .5s'; f.style.opacity = 1;
    setTimeout(() => {
      this.leaveRoom();
      delete g.done[id]; this.replay = id;
      g.startMission(id);
      const m = g.markers.find((k) => k.onReach);
      if (m && m.x < 1000) { const [x, z] = safe(g, m.x + 3.5, m.z + 3.5); const p = g.player; p.x = x; p.z = z; p.h.object.position.set(x, g.city.groundAt(x, z), z); g.camT = null; }
      g.ui.banner('REPLAY', `${g.MISSION_TITLES?.[id] || id} · Gold: no deaths, under ${fmt(PAR[id])}`, '#d8b45a', 3600);
      f.style.opacity = 0;
    }, 520);
  }

  // ---------------------------------------------------------------- challenges + completion
  checkChallenges() {
    const g = this.g; if (!g.side || g.state !== 'play') return; const H = this.H;
    for (const [id, name, , test, cash] of CHALLENGES) {
      if (H.ach.includes(id)) continue;
      let ok = false; try { ok = test(H, g); } catch (e) { ok = false; }
      if (ok) { H.ach.push(id); g.money += cash; stat(H, 'earned', cash); g.audio.cash(); g.ui.banner('CHALLENGE COMPLETE', `${name} · +$${cash}`, '#d8b45a', 3200); return; }
    }
  }
  completion() {
    const g = this.g, S = g.side, H = this.H;
    const parts = [
      ['Story missions', g.STORY.filter((k) => g.done[k]).length, g.STORY.length],
      ['Strangers', Object.values(S.strangers || {}).filter((v) => v?.done).length, 6],
      ['Rampages', S.rampages.length, 5],
      ['Ammo caches', S.caches.length, 15],
      ['Corners held', owned(g), 8],
      ['Gold medals', golds(H), Object.keys(PAR).length],
      ['Challenges', H.ach.length, CHALLENGES.length],
    ];
    const done = parts.reduce((s, p) => s + Math.min(p[1], p[2]), 0), all = parts.reduce((s, p) => s + p[2], 0);
    return { parts, pct: Math.floor(done / all * 100) };
  }

  // ---------------------------------------------------------------- the J menu
  open(tab = this.tab || 'jobs') {
    const g = this.g; if (!g.side || g.state !== 'play') return;
    this.tab = tab; g.modal = 'hustle';
    const H = this.H, tabs = [['jobs', 'JOBS'], ['replay', 'REPLAYS'], ['chal', 'CHALLENGES'], ['stats', 'STATS']];
    const row = (label, hint, act, btn, dim) => `<div class="row" style="${dim ? 'opacity:.55' : ''}"><div><div style="font-weight:700;letter-spacing:.1em">${label}</div>${hint ? `<div class="hint">${hint}</div>` : ''}</div>${btn ? `<button class="btn ghost" data-a="${act}">${btn}</button>` : ''}</div>`;
    let body = '';
    const { pct } = this.completion();
    if (tab === 'jobs') {
      if (!this.unlocked()) body = '<div class="hint" style="font-size:15px">Finish <b>Weapon Hunt</b> first. Then Tribe Blue\'s corners, street crimes and hit contracts open up.</div>';
      else {
        const n = owned(g), busy = !!(g.activeMission || (g.interior && g.interior !== g.interiors.rooms.apartment));
        body += `<div class="hint" style="font-size:15px;margin-bottom:10px">Corners held <b>${n}/8</b>${n ? ` · paying <b>$${n * 60 * (n === 8 ? 2 : 1)}</b> every 3 min` : ''} · Crimes stopped <b>${H.stats.crimes}</b><br><span style="opacity:.7">Blue T on the map = Tribe Blue corner: walk into the ring to start a war. Red ! = a crime in progress.</span></div>`;
        body += '<div style="font-weight:700;letter-spacing:.2em;margin:12px 0 6px;color:#d8b45a">HIT CONTRACTS</div>';
        body += this.contracts().map((c, i) => row(`${c.name} · $${c.pay}`, `${title(g.city.areaAt(c.x, c.z))} · ${c.guards} bodyguards · <b>Bonus +60%:</b> ${MODS[c.mod][1].toLowerCase()}`, 'c' + i, busy ? '' : 'TAKE', busy)).join('');
        if (busy) body += '<div class="hint">Finish what you\'re doing first (and be out on the street).</div>';
        if (this.side.op?.hustle) body += row('CALL IT OFF', 'Drop the job you\'re on', 'quit', 'DROP');
      }
    } else if (tab === 'replay') {
      body = `<div class="hint" style="margin-bottom:8px">Gold = no deaths and under par. Silver = one death at most and under par +60%. Replays pay a medal bonus.</div>` +
        g.STORY.filter((k) => PAR[k]).map((k) => {
          const M = H.medals[k], md = M?.medal ? MEDAL[M.medal] : null, done = !!g.done[k] && this.replay !== k;
          return row(`${g.MISSION_TITLES?.[k] || k}${md ? ` <span style="color:${md[1]};font-size:11px;letter-spacing:.15em">● ${md[0]}</span>` : ''}`, done ? `Par ${fmt(PAR[k])}${M?.best != null ? ` · best ${fmt(M.best)}` : ''}` : 'Not played yet', 'r:' + k, done ? 'REPLAY' : '', !done);
        }).join('');
    } else if (tab === 'chal') {
      body = `<div class="hint" style="margin-bottom:8px"><b>${H.ach.length}/${CHALLENGES.length}</b> done</div>` + CHALLENGES.map(([id, name, desc, , cash]) => {
        const got = H.ach.includes(id);
        return `<div class="row" style="${got ? '' : 'opacity:.6'}"><div><div style="font-weight:700;letter-spacing:.1em">${got ? '<span style="color:#7dff9b">✓</span> ' : ''}${name}</div><div class="hint">${desc}</div></div><div style="font-weight:700;color:${got ? '#7dff9b' : '#d8b45a'}">$${cash.toLocaleString()}</div></div>`;
      }).join('');
    } else {
      const s = H.stats, c = this.completion(), h = Math.floor((g.playT || 0) / 3600), m = Math.floor(((g.playT || 0) % 3600) / 60);
      const md = [1, 2, 3].map((k) => Object.values(H.medals).filter((x) => x.medal === k).length);
      const L = [['Tribe Blue killed', s.kills], ['With fists or a knife', s.melee], ['With explosives', s.blast], ['Times flatlined', s.deaths], ['Crimes stopped', s.crimes], ['Corners taken', s.turfsTaken], ['Counter-attacks beaten', s.defends], ['Corners lost', s.lost], ['Contracts done', `${s.contracts} (${s.bonuses} with bonus)`], ['Bounties collected', g.side.bounties || 0], ['Medals', `${md[2]} gold · ${md[1]} silver · ${md[0]} bronze`], ['Walked', `${(s.walked / 1000).toFixed(1)} km`], ['Earned on the side', '$' + (s.earned | 0).toLocaleString()], ['Played', `${h ? h + ' h ' : ''}${m} min`]];
      body = `<div style="font-size:42px;font-weight:200;letter-spacing:.1em;margin-bottom:6px">${c.pct}%<span style="font-size:14px;letter-spacing:.3em;opacity:.7"> COMPLETE</span></div>` +
        `<div class="hint" style="line-height:1.8;margin-bottom:10px">${c.parts.map(([n, a, b]) => `${n} <b>${Math.min(a, b)}/${b}</b>`).join(' · ')}</div>` +
        L.map(([k, v]) => `<div class="row" style="padding:5px 0"><div>${k}</div><div style="font-weight:700">${v}</div></div>`).join('');
    }
    $('shopPanel').innerHTML = `<h3>RECLIP · ${pct}%</h3><div style="display:flex;gap:8px;margin-bottom:14px">${tabs.map(([k, n]) => `<button class="btn ${k === tab ? '' : 'ghost'}" data-t="${k}" style="padding:6px 12px;font-size:12px">${n}</button>`).join('')}</div><div style="max-height:56vh;overflow:auto;padding-right:6px">${body}</div><div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center"><span class="hint">J to open this anywhere</span><button class="btn ghost" id="hClose">CLOSE</button></div>`;
    $('shop').classList.remove('hidden');
    $('hClose').onclick = () => g.closeModal();
    $('shopPanel').querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { g.audio.ui(1200); this.open(b.dataset.t); });
    $('shopPanel').querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      g.audio.ui(1300); const a = b.dataset.a;
      if (a === 'quit') { this.side.endOp(false, 'Job dropped.'); return this.open(); }
      if (a[0] === 'c') { const c = this.contracts()[+a.slice(1)]; g.closeModal(); this.leaveRoom(); this.side.startOp(this.contractOp(c)); return; }
      if (a.startsWith('r:')) return this.replayMission(a.slice(2));
    });
  }
}

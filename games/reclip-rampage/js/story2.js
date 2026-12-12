// Acts II and III: the story after Vectra. Eight more missions: four out on the streets of Act II
// ("The Man in the Suit"), three street battles and a tower assault in Act III ("Blue Monday").
// Every mission has hardcoded checkpoints: die and you're back at the last one with the ammo you had there.
import * as THREE from 'three';
import { Actor } from './actors.js';
import { look } from './npcs.js';
import { Op, guardBrain, routeBrain, V2 } from './ops.js';
import { Room, MAT, TX, tex, POSE } from './interiors.js';
import { skyline } from './apartment.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export const ACT2 = ['core_defense', 'bagman', 'precinct_siege', 'tail_aide'];
export const ACT3 = ['lieutenants', 'club_siege', 'blue_monday', 'tower_assault'];
export const STORY_MORE = [...ACT2, ...ACT3];
export const MORE_MISSIONS = {
  core_defense: { title: 'HOLD THE LINE', brief: 'Tribe Blue want the Vectra files back. Protect the Security Technician while he uploads them.' },
  bagman: { title: 'THE BAGMAN', brief: 'Stop a Tribe Blue cash courier before he makes his drop, and take the bag.' },
  precinct_siege: { title: 'SIEGE AT PRECINCT 9', brief: 'Tribe Blue are coming for the ledger. Hold the street outside the precinct with the police.' },
  tail_aide: { title: 'THE AIDE', brief: 'Follow Councilman Voss\'s aide from the Grand Meridian without being seen.' },
  lieutenants: { title: 'THREE NAMES', brief: 'Kill Voss\'s three Tribe Blue lieutenants.' },
  club_siege: { title: 'LAST CALL', brief: 'Tribe Blue are holding hostages outside Club Neon. Get them out alive.' },
  blue_monday: { title: 'BLUE MONDAY', brief: 'Every Tribe Blue left in Reclip is marching on the plaza. Stand with the police and break them.' },
  tower_assault: { title: 'VOSS TOWER', brief: 'Storm Voss Tower, get past the Chief, and bring Harlan Voss down.' },
};
export const MORE_HINTS = {
  core_defense: 'The <b>Security Technician</b> outside Vectra is in trouble again.',
  bagman: '<b>Detective Johnson</b> at Precinct 9 wants a word about those files.',
  precinct_siege: '<b>Captain Rodriguez</b> at Precinct 9 needs every gun he can get.',
  tail_aide: '<b>Detective Johnson</b> has a name from the ledger.',
  lieutenants: 'The <b>SWAT Commander</b> at Precinct 9 has three names for you.',
  club_siege: 'The <b>Clubber</b> outside Club Neon is panicking.',
  blue_monday: 'The <b>SWAT Commander</b> says this is it.',
  tower_assault: '<b>Officer Martinez</b> in the plaza has a warrant with Voss\'s name on it.',
};
const GIVERS = { techie: ['core_defense'], detective: ['bagman', 'tail_aide'], captain: ['precinct_siege'], swat: ['lieutenants', 'blue_monday'], clubber: ['club_siege'], police1: ['tower_assault'] };
const OFFER = {
  core_defense: "Those files you pulled out of Vectra? I cracked them. Payment records, routing numbers, the works. Somebody's bankrolling Tribe Blue, and Tribe Blue know I know. A van just parked at the corner and those aren't delivery guys. I need four minutes to push everything to the precinct. Keep me breathing.",
  bagman: "Your techie friend's upload is a gold mine. Every Friday a Tribe Blue courier walks a bag of cash from the warehouse district to a drop downtown, with a couple of minders. Somebody's getting paid. Take the courier down before he reaches the drop and bring me whatever's in that bag. Don't let him get there.",
  precinct_siege: "That ledger landed on my desk an hour ago. Now every radio in the city says Tribe Blue are coming to my precinct to take it back. I have four officers, a coffee machine and you. Hold the street with us.",
  tail_aide: "Every page of that ledger says 'H.V.' Harlan Voss. City councilman. Mr. Clean Streets. His aide, Dorian Fell, leaves the Grand Meridian every night and walks somewhere he doesn't want to be seen. Follow him. Not too close, he's jumpy. Don't lose him either.",
  lieutenants: "Fell talked. He talked a lot. Voss runs Tribe Blue through three lieutenants: Dutch Kowal, Sal Okafor and Tommy Teeth. Take out the three of them and Voss has nobody left to give orders to. My team can't touch them without paperwork. You don't need paperwork.",
  club_siege: "Man, they took the club! Tribe Blue dragged everybody out front and they're saying they'll start shooting at midnight unless Voss gets his ledger back. My girl's out there. Please. Please.",
  blue_monday: "This is it. Voss put out the call: every Tribe Blue left in the city, the plaza, Monday morning, in broad daylight. He wants a war on the evening news. This time you don't go alone. Every badge we've got is standing with you.",
  tower_assault: "You started all this with three guns from an alley. Finish it. Voss is in the penthouse of his tower with what's left of his private army and a man they call the Chief. I've got a warrant with his name on it. I'd like it served.",
};
const ACTS = { core_defense: ['ACT II', 'THE MAN IN THE SUIT', 'Somebody is paying for all of this.'], lieutenants: ['ACT III', 'BLUE MONDAY', 'Now it\'s personal.'] };

// a free spot near (x, z) on the street: Tribe Blue never spawn inside a wall
function safe(g, x, z) {
  for (let r = 0; r < 9; r += 0.8) for (let k = 0; k < (r ? 10 : 1); k++) {
    const a = k / 10 * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const [cx, cz] = g.collideFn(px, pz, 0.5); if (Math.hypot(cx - px, cz - pz) < 0.02) return [px, pz];
  }
  return [x, z];
}
// keep someone in a fixed pose (hostages kneeling, a VIP cowering)
function stillBrain(a, dt) {
  if (a.dead) return; a.vx = a.vz = 0;
  a.h.object.position.set(a.x, a.y, a.z); a.h.legsYaw = a.aimYaw;
  a.h.update(dt, { aimYaw: a.aimYaw });
}
// a minder walking beside someone until he spots Alex (or his man goes down), then a normal gunman
function escortBrain(a, dt) {
  const g = a.game, L = a.lead;
  if (a.dead) return;
  if (a.alert || !L || L.dead) { a.alert = true; a.lastSeen = a.lastSeen || V2(g.player.x, g.player.z); a.brain = g.shooterBrain; return g.shooterBrain(a, dt); }
  const tx = L.x + a.off[0], tz = L.z + a.off[1], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
  if (d > 0.4) { a.move(dt, dx / d, dz / d, Math.min(2.8, 0.6 + d * 1.4)); a.aimYaw = Math.atan2(L.vx || dx, L.vz || dz); } else a.move(dt, 0, 0, 0);
  a.animate(dt, false);
  const p = g.player; if (Math.hypot(p.x - a.x, p.z - a.z) < (a.sight || 14) && a.lineOfSight(p.x, p.z)) { a.alert = true; a.lastSeen = V2(p.x, p.z); }
}
const opData = (name, line) => ({ name, line, op: true, stay: 'still' });
function chapterCard(act, title, sub) {
  let el = document.getElementById('chapterCard');
  if (!el) {
    el = document.createElement('div'); el.id = 'chapterCard';
    el.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;z-index:40;opacity:0;transition:opacity 1.2s;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,.85));font-family:inherit;text-align:center';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div style="letter-spacing:.8em;font-size:15px;color:#c9a050;font-weight:600">${act}</div><div style="margin-top:14px;font-size:64px;font-weight:200;letter-spacing:.32em;color:#f4efe4">${title}</div><div style="margin-top:22px;width:220px;height:1px;background:#c9a050;opacity:.7"></div><div style="margin-top:18px;font-size:16px;letter-spacing:.2em;color:#bdb6a8;font-style:italic">${sub}</div>`;
  requestAnimationFrame(() => (el.style.opacity = 1));
  setTimeout(() => (el.style.opacity = 0), 4200);
}

export class Story2 {
  constructor(g) {
    this.g = g; this.op = null;
    for (const [id, ms] of Object.entries(GIVERS)) {
      const a = g.actors.find((x) => x.data?.id === id); if (!a) continue;
      a.data.missions = ms; a.contact = true; a.data.stay = 'still'; a.home.set(a.x, a.z);
      if (!a.beacon) g.addBeacon(a);
    }
    g.storyTalk = (a, C) => this.talk(a, C);
    g.interiors.rooms.tower = new VossTower(g);
  }
  owns(id) { return STORY_MORE.includes(id); }
  talk(a, C) {
    const g = this.g, ms = C.missions; if (!ms || a.room) return null;
    const close = () => g.closeModal(), nx = g.nextMission();
    if (g.activeMission && ms.includes(g.activeMission.id)) return { line: 'What are you still doing here? Go.', opts: [['ON IT', close]] };
    if (ms.includes(nx) && (!C.mission || g.done[C.mission])) {
      return { line: OFFER[nx] + (g.activeMission ? '\n\n(You\'re already on a job. Accepting this drops it.)' : ''), opts: [['ACCEPT', () => { close(); if (g.activeMission) g.abandonMission(); g.startMission(nx, a); }], ['NOT YET', close]] };
    }
    return null;
  }
  // ---- lifecycle (called from main)
  start(id) {
    const g = this.g, card = ACTS[id], S = g.side;
    if (card && !(S.cards || (S.cards = [])).includes(id)) { S.cards.push(id); setTimeout(() => chapterCard(...card), 600); }
    this.marker(id);
  }
  marker(id) {
    const g = this.g, D = DEFS[id]; this.abort(true);
    g.markers = g.markers.filter((m) => m.exit);
    g.markers.push({ x: D.at[0], z: D.at[1], armAt: g.time + 1.5, onReach: () => this.begin(id) });
    g.objective = `${MORE_MISSIONS[id].brief} Go to the <b>marker</b>.`;
    return true;
  }
  begin(id) {
    const g = this.g, D = DEFS[id];
    g.markers = g.markers.filter((m) => m.exit);
    if (D.room) return g.interiors.enter(D.room);
    this.op = new Op(g, { kind: id, story: this });
    D.begin.call(this, this.op, g);
  }
  abort(quiet) { if (this.op) { this.op.over = true; this.op.cleanup(); this.op = null; } if (!quiet) this.g.fieldCP = null; }
  finished() { if (this.op) { this.op.over = true; this.op.cleanup(true); this.op = null; } }
  update(dt) { const o = this.op; if (o && !o.over && !this.g.interior && !this.g.dying) o.update(dt); }
  // a failure that isn't Alex dying (the VIP died, the courier got away): back to the checkpoint
  fail(title, msg) {
    const g = this.g, cp = g.fieldCP; if (!cp || this._failing) return;
    this._failing = true;
    g.ui.banner(title, msg, '#c8c8c8', 3000);
    setTimeout(() => {
      const f = document.getElementById('fade'); f.style.transition = 'opacity .45s'; f.style.opacity = 1;
      setTimeout(() => { this._failing = false; if (g.fieldCP !== cp) { f.style.opacity = 0; return; } g.respawnAt(cp.x, cp.z, cp.inv, cp.weapon, cp.yaw); cp.onReset?.(); f.style.opacity = 0; }, 480);
    }, 1800);
  }
  // ---- shared building blocks
  // waves of Tribe Blue from fixed street entrances; a checkpoint at the start of every wave
  waves(op, o) {
    const g = this.g;
    Object.assign(op, { wave: -1, gap: g.time + (o.delay ?? 3), wavesDone: false });
    const spawn = (i) => {
      for (const s of o.waves[i]) {
        const [x, z] = safe(g, s.at[0] + rr(-1.2, 1.2), s.at[1] + rr(-1.2, 1.2));
        const e = op.foe(x, z, s.w, { hp: s.hp, brute: s.brute, name: s.name, sight: 45 }); e.prefer = 6 + R() * 7; e.speedMul = 1.0 + R() * 0.15;
        if (o.target) e.pickTarget = () => o.target(e);
      }
    };
    op.waveTick = () => {
      if (op.wavesDone) return;
      const alive = op.alive().length;
      if (op.wave >= 0 && alive === 0 && op.gap === null) {
        if (op.wave === o.waves.length - 1) { op.wavesDone = true; o.onDone(); return; }
        op.gap = g.time + 4; g.ui.banner('WAVE ' + (op.wave + 1) + ' CLEARED', o.between || 'Reload. More are coming.', '#e8c24a', 2600);
      }
      if (op.gap !== null && g.time > op.gap) {
        op.gap = null; op.wave++; const i = op.wave;
        g.fieldCheckpoint(o.entry[0], o.entry[1], i ? 'WAVE ' + (i + 1) : '', () => { op.dropFoes(); op.wave = i - 1; op.gap = g.time + 3; op.wavesDone = false; o.onReset?.(i); g.ui.banner('WAVE ' + (i + 1), 'They\'re regrouping. Get to cover.', '#e8c24a', 2400); }, o.yaw);
        spawn(i);
        if (i > 0) g.ui.feed(`Wave ${i + 1} of ${o.waves.length}`, '#ff6a6a');
      }
      g.objective = `<b>${o.title}</b> · Wave <b>${Math.max(1, op.wave + 1)}/${o.waves.length}</b> · Tribe Blue left <b>${alive}</b>${o.extra ? ' · ' + o.extra() : ''}`;
    };
  }
  // the nearest one of these Tribe Blue can see: the player, or someone Alex is protecting
  targetAmong(list) {
    const g = this.g;
    return (e) => {
      if (e._tgtT > g.time && e._tgt && !e._tgt.dead) return e._tgt;
      let best = g.player, bd = Math.hypot(g.player.x - e.x, g.player.z - e.z);
      for (const v of list()) if (v && !v.dead) { const d = Math.hypot(v.x - e.x, v.z - e.z) - 3; if (d < bd) { bd = d; best = v; } }
      e._tgt = best; e._tgtT = g.time + 2 + R() * 2; return best;
    };
  }
}

// ================================================================ the missions
const DEFS = {
  // ---------------------------------------------------------------- ACT II
  core_defense: {
    at: [-45, -33],
    begin(op, g) {
      const story = this;
      const makeTech = () => { const [x, z] = safe(g, -45, -35.6); const t = op.npc('tech', x, z, { name: 'Security Technician' }); t.brain = stillBrain; t.h.poseFn = POSE.cower; t.hp = t.maxHp = 220; t.aimYaw = Math.PI; t.data = opData('Security Technician', 'Ninety percent... ninety-one... keep them off me!'); op.tech = t; return t; };
      makeTech();
      const W = (w, at, o = {}) => ({ w, at, ...o }), E = [-12, -29], Wst = [-80, -29], N = [-45, -16];
      story.waves(op, {
        title: 'HOLD THE LINE', entry: [-43, -31], yaw: 0,
        target: story.targetAmong(() => [op.tech]),
        waves: [
          [W('pistol', E), W('pistol', E), W('fists', Wst), W('pistol', Wst), W('knife', N), W('pistol', N)],
          [W('smg', E), W('shotgun', E), W('pistol', Wst), W('smg', Wst), W('pistol', N), W('shotgun', N), W('knife', E), W('fists', Wst)],
          [W('rifle', E), W('rifle', Wst), W('smg', N), W('smg', E), W('shotgun', Wst), W('fists', N, { brute: true, hp: 320 }), W('pistol', E), W('pistol', Wst), W('fists', E, { brute: true, hp: 320 })],
        ],
        extra: () => `Technician <b>${Math.max(0, Math.round((op.tech?.hp || 0) / 2.2))}%</b>`,
        onReset: () => { if (op.tech && g.actors.includes(op.tech)) g.removeActor(op.tech); op.allies = op.allies.filter((a) => a !== op.tech); makeTech(); },
        onDone: () => { g.completeMission('core_defense', 700, 'HOLD THE LINE', 'The files are safe at Precinct 9'); },
      });
      g.ui.banner('HOLD THE LINE', 'Keep the technician alive until the upload finishes. Three waves.', '#e8c24a', 3400);
      op.update = () => { op.waveTick(); if (op.tech?.dead && !op.wavesDone) story.fail('THE TECHNICIAN IS DEAD', 'The upload never finished.'); };
    },
  },
  bagman: {
    at: [45, 33],
    begin(op, g) {
      const story = this;
      const ROUTE = [[87, 60], [87, 29], [58, 29], [29, 29], [29, -5], [29, -29], [8, -29]];
      g.fieldCheckpoint(45, 33, 'THE BAGMAN', () => setup());
      const setup = () => {
        op.dropFoes(); if (op.bagM) op.unmark(op.bagM); op.bagM = null; if (op.bag) { g.scene.remove(op.bag); op.bag = null; }
        if (op.courier && g.actors.includes(op.courier)) g.removeActor(op.courier);
        const c = op.courier = new Actor(g, look('enemy', R, { top: 'jacket', topColor: 0x1a2a4a, mask: null }), { x: ROUTE[0][0], z: ROUTE[0][1] - 3, team: 'enemy', name: 'Courier', weapon: 'fists', hp: 90 });
        c.brain = routeBrain; c.route = ROUTE; c.leg = 0; c.pace = 1.6; c.noCash = true; c.onEnd = () => { if (!c.dead) story.fail('THE COURIER MADE THE DROP', 'The money\'s gone. Catch him before the drop this time.'); };
        g.actors.push(c); op.allies.push(c); // cleaned up with the job
        op.guards = [0, 1, 2].map((i) => { const e = op.foe(ROUTE[0][0] + (i - 1) * 1.2, ROUTE[0][1] - 4, i === 2 ? 'smg' : 'pistol', { calm: true, sight: 14 }); e.off = [(i - 1) * 1.4, i === 1 ? -1.8 : 0.6]; e.lead = c; e.brain = escortBrain; return e; });
        op.m = op.mark(c.x, c.z, { keep: false });
        g.objective = '<b>THE BAGMAN</b> · Take the <b>courier</b> down before he reaches the drop';
      };
      setup();
      g.ui.banner('THE BAGMAN', 'Courier and three minders, heading downtown. Don\'t let him reach the drop.', '#e8c24a', 3200);
      op.update = () => {
        const c = op.courier;
        if (op.m) { op.m.x = c.x; op.m.z = c.z; }
        // spooked: a guard's alert, or the courier hurt -> he runs for it
        if (!c.dead && (c.hp < c.maxHp || op.guards.some((e) => e.alert))) { if (c.pace < 4) { c.pace = 4.2; g.ui.feed('The courier is running!', '#ff8a6a'); } }
        if (c.dead && !op.bag) {
          if (op.m) { op.unmark(op.m); op.m = null; }
          const bag = op.bag = op.prop(new THREE.Group()); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.22), new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.5 })); b.castShadow = true; bag.add(b);
          const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12, Math.PI), MAT.gold || new THREE.MeshStandardMaterial({ color: 0xc9a050 })); hnd.position.y = 0.16; bag.add(hnd);
          bag.position.set(c.x + 0.6, 0.3, c.z);
          op.bagM = op.mark(c.x + 0.6, c.z, { onReach: () => { g.scene.remove(bag); g.money += 1500; g.audio.cash(); g.ui.feed('+$1,500 in the bag, and a ledger', '#ffd23a'); g.completeMission('bagman', 500, 'THE BAGMAN', 'The ledger says "H.V." on every page'); } });
          g.objective = '<b>THE BAGMAN</b> · Grab the <b>bag</b>';
        }
        if (op.bag) op.bag.rotation.y += 0.03;
      };
    },
  },
  precinct_siege: {
    at: [-91, 6],
    begin(op, g) {
      const story = this;
      const posts = [[-92, -5], [-92, 5], [-90, 0], [-93.5, 9], [-93.5, -9]];
      const cops = () => { for (const a of op.allies.slice()) if (g.actors.includes(a)) g.removeActor(a); op.allies = []; posts.forEach(([px, pz], i) => { const [x, z] = safe(g, px, pz); const a = op.ally(i === 2 ? 'swat' : 'police', x, z, { name: i === 0 ? 'Captain Rodriguez' : 'Officer', weapon: i === 2 ? 'smg' : 'pistol', hp: 220 }); a.aimYaw = Math.PI / 2; }); };
      cops();
      const W = (w, at, o = {}) => ({ w, at, ...o }), Nn = [-87, -55], Ss = [-87, 55], NE = [-60, -29], SE = [-60, 29];
      story.waves(op, {
        title: 'SIEGE AT PRECINCT 9', entry: [-93, 2], yaw: Math.PI / 2,
        target: story.targetAmong(() => op.allies),
        waves: [
          [W('pistol', Nn), W('pistol', Nn), W('smg', Ss), W('pistol', Ss), W('fists', NE), W('knife', SE)],
          [W('smg', Nn), W('shotgun', NE), W('smg', Ss), W('shotgun', SE), W('pistol', Nn), W('pistol', Ss), W('rifle', NE), W('knife', SE)],
          [W('rifle', Nn), W('rifle', Ss), W('fists', NE, { brute: true, hp: 320 }), W('fists', SE, { brute: true, hp: 320 }), W('smg', Nn), W('smg', Ss), W('shotgun', NE), W('shotgun', SE)],
          [W('launcher', NE, { brute: true, hp: 420, name: 'Rocket Ray' }), W('rifle', Nn), W('rifle', Ss), W('smg', NE), W('smg', SE), W('shotgun', Nn), W('shotgun', Ss), W('pistol', NE), W('pistol', SE)],
        ],
        extra: () => `Officers standing <b>${op.allies.filter((a) => !a.dead).length}</b>`,
        onReset: () => cops(),
        onDone: () => g.completeMission('precinct_siege', 900, 'SIEGE AT PRECINCT 9', 'The precinct stands. So does the ledger.'),
      });
      g.ui.banner('SIEGE AT PRECINCT 9', 'Four waves from both ends of the street. The officers will hold with you.', '#e8c24a', 3400);
      op.update = () => op.waveTick();
    },
  },
  tail_aide: {
    at: [0, -20],
    begin(op, g) {
      const story = this;
      const ROUTE = [[0, -31], [8, -29], [29, -29], [29, 0], [29, 29], [58, 29], [87, 29], [87, 52]];
      const MEET = [87, 60];
      const setup = () => {
        op.dropFoes(); for (const a of op.allies.slice()) if (g.actors.includes(a)) g.removeActor(a); op.allies = [];
        const [ax, az] = safe(g, 0, -35.4); // just outside the hotel's front steps (the doorway itself is walled off)
        const a = op.aide = op.npc('businessman', ax, az, { name: 'Dorian Fell', look: { top: 'suit', topColor: 0x2a2f3a, tie: 0x7a1a1a, glasses: true, hairStyle: 'short', hair: 0x6a4a2a } });
        a.brain = routeBrain; a.route = ROUTE; a.leg = 0; a.pace = 1.7; a.data = opData('Dorian Fell', 'Do I know you? ...I have to go.'); a.onEnd = () => meet();
        op.grace = g.time + 3;
        op.lt = op.foe(MEET[0], MEET[1], 'shotgun', { calm: true, sight: 9, hp: 280, name: 'Marco Vance', brute: true });
        for (let i = 0; i < 4; i++) { const [x, z] = safe(g, MEET[0] + rr(-4, 4), MEET[1] + rr(-3, 4)); op.foe(x, z, pick(['pistol', 'smg', 'pistol']), { calm: true, sight: 9 }); }
        op.phase = 'tail'; op.far = 0; op.m = op.mark(a.x, a.z);
      };
      const meet = () => {
        op.phase = 'meet'; op.aide.halt = true; if (op.m) { op.unmark(op.m); op.m = null; }
        g.ui.banner('THE HANDOFF', 'Fell is handing a briefcase to a Tribe Blue lieutenant. Take them.', '#e8c24a', 3200);
        g.fieldCheckpoint(87, 36, 'THE HANDOFF', () => { setup(); op.aide.x = 87; op.aide.z = 50; op.aide.leg = ROUTE.length - 1; op.aide.h.object.position.set(87, 0, 50); });
      };
      g.fieldCheckpoint(0, -20, 'THE AIDE', () => setup(), Math.PI);
      setup();
      g.ui.banner('THE AIDE', 'Stay between 6 and 30 metres. Too close and he sees you. Too far and he\'s gone.', '#e8c24a', 3600);
      op.update = (dt) => {
        const a = op.aide, p = g.player;
        if (op.phase === 'tail') {
          const d = Math.hypot(a.x - p.x, a.z - p.z);
          if (op.m) { op.m.x = a.x; op.m.z = a.z; }
          op.far = d > 30 ? op.far + dt : 0;
          const status = d < 6 ? '<span style="color:#ff6a6a">TOO CLOSE</span>' : d > 30 ? `<span style="color:#ffb06a">LOSING HIM ${Math.max(0, 6 - op.far).toFixed(1)}s</span>` : '<span style="color:#7dff9b">GOOD</span>';
          g.objective = `<b>THE AIDE</b> · Follow <b>Dorian Fell</b> · ${Math.round(d)} m · ${status}`;
          if (g.time < op.grace && !a.dead) return;
          if (d < 4.5 || a.dead) story.fail(a.dead ? 'HE WAS THE ONLY LEAD' : 'HE MADE YOU', a.dead ? 'Fell was more use alive.' : 'Fell saw you and ran. Keep your distance.');
          else if (op.far > 6) story.fail('YOU LOST HIM', 'Stay within 30 metres.');
          else if (op.alive().some((e) => e.alert)) meet();
        } else if (op.phase === 'meet') {
          for (const e of op.alive()) if (!e.alert) { e.alert = true; e.sight = 40; e.lastSeen = V2(p.x, p.z); }
          const left = op.alive().length;
          g.objective = `<b>THE HANDOFF</b> · Tribe Blue left <b>${left}</b>`;
          if (left === 0) { op.phase = 'done'; g.ui.feed('Fell has his hands up. He\'ll talk.', '#ffd23a'); g.completeMission('tail_aide', 650, 'THE AIDE', 'Fell is in custody and singing'); }
        }
      };
    },
  },
  // ---------------------------------------------------------------- ACT III
  lieutenants: {
    at: [-91, -6],
    begin(op, g) {
      const story = this;
      const LT = [
        { name: 'Dutch Kowal', at: [87, -100], w: 'shotgun', crew: ['pistol', 'smg', 'pistol', 'knife', 'shotgun'] },
        { name: 'Sal Okafor', at: [-87, 110], w: 'rifle', crew: ['rifle', 'smg', 'pistol', 'pistol', 'fists'] },
        { name: 'Tommy Teeth', at: [-110, -87], w: 'minigun', crew: ['smg', 'smg', 'shotgun', 'pistol', 'knife'] },
      ];
      op.downed = op.downed || [];
      const spawnLeft = () => {
        op.dropFoes(); op.bosses = {}; g.markers = g.markers.filter((m) => m.op !== op);
        for (const L of LT) {
          if (op.downed.includes(L.name)) continue;
          const [x, z] = safe(g, ...L.at);
          op.bosses[L.name] = op.foe(x, z, L.w, { calm: true, sight: 18, hp: 420, brute: true, name: L.name });
          for (const w of L.crew) { const [cx, cz] = safe(g, x + rr(-6, 6), z + rr(-6, 6)); op.foe(cx, cz, w, { calm: true, sight: 18 }); }
          op.mark(L.at[0], L.at[1], { name: L.name });
        }
      };
      g.fieldCheckpoint(-91, -6, 'THREE NAMES', () => { op.downed = []; spawnLeft(); });
      spawnLeft();
      g.ui.banner('THREE NAMES', 'Dutch Kowal, Sal Okafor, Tommy Teeth. Any order.', '#e8c24a', 3400);
      op.update = () => {
        for (const [n, b] of Object.entries(op.bosses)) if (b.dead && !op.downed.includes(n)) {
          op.downed.push(n); delete op.bosses[n];
          const L = LT.find((l) => l.name === n); g.markers = g.markers.filter((m) => !(m.op === op && m.name === n));
          g.ui.banner(n.toUpperCase(), op.downed.length < 3 ? `${3 - op.downed.length} to go` : 'That\'s all three', '#ff4a3a', 2600);
          if (op.downed.length < 3) { const sp = safe(g, L.at[0], L.at[1] + 8); const done = op.downed.slice(); g.fieldCheckpoint(sp[0], sp[1], n.toUpperCase() + ' DOWN', () => { op.downed = done.slice(); spawnLeft(); }); }
        }
        g.objective = `<b>THREE NAMES</b> · ${LT.map((l) => op.downed.includes(l.name) ? `<s style="opacity:.5">${l.name}</s>` : `<b>${l.name}</b>`).join(' · ')}`;
        if (op.downed.length >= 3) { op.over = true; g.completeMission('lieutenants', 1000, 'THREE NAMES', 'Voss has nobody left to give orders to'); }
      };
    },
  },
  club_siege: {
    at: [58, 31],
    begin(op, g) {
      const story = this;
      const HOST = [[51, 23.5], [55, 24], [61, 24], [65, 23.5]];
      const hostages = () => {
        for (const h of op.hostages || []) if (g.actors.includes(h)) g.removeActor(h);
        op.allies = op.allies.filter((a) => !(op.hostages || []).includes(a));
        op.hostages = HOST.map(([x, z], i) => { const [sx, sz] = safe(g, x, z); const h = op.npc(i % 2 ? 'lady' : 'clubber', sx, sz, { name: 'Hostage' }); h.brain = stillBrain; h.h.poseFn = POSE.cower; h.aimYaw = Math.PI; h.data = opData('Hostage', pick(['Please, please get us out of here!', 'They said midnight. What time is it?', 'Don\'t let them shoot us!'])); return h; });
      };
      hostages();
      const W = (w, at, o = {}) => ({ w, at, ...o }), A = [40, 27], B = [76, 27], C = [58, 33], Wr = [29, 10], Er = [87, 10];
      story.waves(op, {
        title: 'LAST CALL', entry: [58, 40], yaw: Math.PI, delay: 2,
        waves: [
          [W('pistol', A), W('smg', B), W('pistol', C), W('shotgun', A), W('pistol', B)],
          [W('smg', Wr), W('smg', Er), W('shotgun', A), W('pistol', B), W('rifle', Wr), W('knife', C), W('pistol', Er)],
          [W('rifle', Wr), W('rifle', Er), W('fists', A, { brute: true, hp: 340 }), W('smg', B), W('smg', C), W('shotgun', A), W('shotgun', B), W('pistol', Wr)],
        ],
        between: 'More of them coming out of the club. Watch the hostages.',
        extra: () => `Hostages alive <b>${op.hostages.filter((h) => !h.dead).length}/4</b>`,
        onReset: () => hostages(),
        onDone: () => { for (const h of op.hostages) if (!h.dead) { h.brain = routeBrain; h.route = [[h.x, h.z + 10], [h.x + rr(-20, 20), 40]]; h.leg = 0; h.pace = 4; } g.completeMission('club_siege', 900, 'LAST CALL', `${op.hostages.filter((h) => !h.dead).length} hostages walk out alive`); },
      });
      g.ui.banner('LAST CALL', 'Four hostages on the pavement. Lose two and it\'s over. Watch your fire.', '#e8c24a', 3400);
      op.update = () => { op.waveTick(); if (!op.wavesDone && op.hostages.filter((h) => h.dead).length >= 2) story.fail('THE HOSTAGES ARE DEAD', 'Two of them didn\'t make it. Pick your shots.'); };
    },
  },
  blue_monday: {
    at: [0, 22],
    begin(op, g) {
      const story = this;
      const posts = [[-8, 14], [8, 14], [-14, 0], [14, 0], [-8, -14], [8, -14]];
      const squad = () => { for (const a of op.allies.slice()) if (g.actors.includes(a)) g.removeActor(a); op.allies = []; posts.forEach(([x, z], i) => { const [sx, sz] = safe(g, x, z); op.ally(i % 2 ? 'swat' : 'police', sx, sz, { name: i % 2 ? 'SWAT' : 'Officer', weapon: i % 2 ? 'rifle' : 'smg', hp: 260 }); }); };
      squad();
      const W = (w, at, o = {}) => ({ w, at, ...o });
      const P = [[-40, -29], [40, -29], [-40, 29], [40, 29], [29, -45], [-29, 45], [29, 45], [-29, -45]];
      const mix = (n, ws, extra = []) => [...Array.from({ length: n }, (_, i) => W(ws[i % ws.length], P[i % P.length])), ...extra];
      story.waves(op, {
        title: 'BLUE MONDAY', entry: [0, 8], yaw: Math.PI,
        target: story.targetAmong(() => op.allies),
        waves: [
          mix(8, ['pistol', 'smg', 'pistol', 'knife']),
          mix(10, ['smg', 'shotgun', 'pistol', 'rifle', 'fists']),
          mix(10, ['rifle', 'smg', 'shotgun'], [W('fists', P[0], { brute: true, hp: 340 }), W('fists', P[3], { brute: true, hp: 340 })]),
          mix(11, ['rifle', 'smg', 'launcher', 'shotgun', 'smg']),
          mix(8, ['rifle', 'smg', 'shotgun', 'rifle'], [W('minigun', P[4], { brute: true, hp: 800, name: 'Big Blue' }), W('minigun', P[5], { brute: true, hp: 800, name: 'Little Blue' })]),
        ],
        between: 'Hold the plaza. They\'re regrouping on the avenues.',
        extra: () => `Police standing <b>${op.allies.filter((a) => !a.dead).length}</b>`,
        onReset: () => squad(),
        onDone: () => g.completeMission('blue_monday', 1500, 'BLUE MONDAY', 'Tribe Blue broke on the plaza steps'),
      });
      g.ui.banner('BLUE MONDAY', 'Five waves from every avenue. The police hold the plaza with you.', '#e8c24a', 3600);
      op.update = () => op.waveTick();
    },
  },
  tower_assault: { at: [0, 39], room: 'tower' },
};

// ================================================================ VOSS TOWER (the finale)
// One long build, south to north: the marble lobby, the executive floor, then the roof and the helipad.
// Zone gates open as each floor is cleared; a checkpoint at the start of every floor.
class VossTower extends Room {
  constructor(g) { super(g, 1200, 2100, 24, 60, 'VOSS TOWER'); this.music = 'rock'; Object.assign(this, { fog: 0x07080c, fogD: 0.005, hemi: 0x5a6070, hemiI: 1.2, moon: 0.2, exposure: 1.4, bloom: 0.8, env: 0.8 }); }
  build() {
    const M = MAT, w = this.w;
    // floors per zone: black marble lobby, carpet offices, concrete roof
    const zfloor = (z0, z1, mat) => { const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, z1 - z0), mat), false); m.rotation.x = -Math.PI / 2; m.position.set(this.cx, 0.002, this.Z((z0 + z1) / 2)); };
    const marble = new THREE.MeshPhysicalMaterial({ map: TX.marble(), color: 0x3a3a40, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
    const carpet = new THREE.MeshStandardMaterial({ map: tex(256, 256, (x, W, H) => { x.fillStyle = '#23262e'; x.fillRect(0, 0, W, H); for (let i = 0; i < 8000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? 0 : 120},${R() < 0.5 ? 0 : 130},${R() < 0.5 ? 0 : 150},${R() * 0.06})`; x.fillRect(R() * W, R() * H, 1.5, 1.5); } x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; for (let i = 0; i <= W; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); } }, [8, 8]), roughness: 1 });
    const roofM = new THREE.MeshStandardMaterial({ map: TX.concrete(10), color: 0x8a8a8a, roughness: 0.9 });
    zfloor(10, 30, marble); zfloor(-10, 10, carpet); zfloor(-30, -10, roofM);
    // walls: full height inside, low parapet on the roof so the city shows
    const wallM = new THREE.MeshStandardMaterial({ map: TX.panel('#24262c', '#1a1c21'), roughness: 0.5, metalness: 0.3 });
    for (const sx of [-1, 1]) { this.box(0.5, 3.4, 40, wallM, sx * (w / 2 + 0.25), 1.7, 10, { collide: true }); this.box(0.5, 1.1, 20, M.steel, sx * (w / 2 + 0.25), 0.55, -20, { collide: true }); }
    this.box(w + 1, 1.1, 0.5, M.steel, 0, 0.55, -30.25, { collide: true });
    const sw = (w - 3) / 2; for (const sx of [-1, 1]) this.box(sw, 3.4, 0.5, wallM, sx * (w / 2 - sw / 2), 1.7, 30.25, { collide: true });
    this.collider(0, 30.25, 3, 0.5);
    // floor gates: a wall with a lift/stair gap, closed until the floor is clear
    this.gates = [];
    for (const z of [10, -10]) {
      for (const sx of [-1, 1]) this.box(sw, 3.4, 0.5, wallM, sx * (w / 2 - sw / 2), 1.7, z, { collide: true });
      const door = this.box(3, 3.2, 0.2, M.steel, 0, 1.6, z); const col = this.collider(0, z, 3, 0.5);
      this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), M.glow(z > 0 ? 0xffb040 : 0x40ff80, 1.6)), false).position.set(this.X(0), 3.15, this.Z(z + 0.12));
      this.gates.push({ door, col });
    }
    // --- lobby: security desk, metal detectors, the Voss logo, uplights
    this.box(7, 1.1, 1.1, M.black, 0, 0.55, 17, { collide: true }); this.box(7.2, 0.06, 1.3, M.gold, 0, 1.13, 17);
    for (const x of [-4.5, 4.5]) { this.box(0.15, 2.3, 0.6, M.steel, x - 0.6, 1.15, 24); this.box(0.15, 2.3, 0.6, M.steel, x + 0.6, 1.15, 24); this.box(1.35, 0.15, 0.6, M.steel, x, 2.3, 24); this.collider(x - 0.6, 24, 0.3, 0.6); this.collider(x + 0.6, 24, 0.3, 0.6); }
    const logo = this.add(new THREE.Mesh(new THREE.PlaneGeometry(7, 1.2), new THREE.MeshBasicMaterial({ map: TX.sign('VOSS HOLDINGS', '#d8b45a', 1024, 160, '300 110px Georgia, serif'), transparent: true })), false); logo.position.set(this.X(0), 2.5, this.Z(10.3)); logo.rotation.y = Math.PI;
    for (const [x, z] of [[-9, 26], [9, 26], [-9, 14], [9, 14]]) { this.cyl(0.4, 0.4, 3.4, new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.15, clearcoat: 1 }), x, 1.7, z, 20, { collide: true }); this.light(x, 3.0, z, 0xffd8a0, 10, 9); }
    for (const [x, z] of [[-10.6, 20], [10.6, 20]]) this.plant(x, z, 1.4);
    // --- executive floor: desks in rows with monitors, glass-walled corner office
    const desk = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.4 });
    for (const x of [-7, -2.5, 2.5, 7]) for (const z of [5, 0, -5]) {
      this.box(2.4, 0.06, 1.1, desk, x, 0.75, z, { collide: true, h: 0.8 }); this.box(0.06, 0.74, 1.0, M.iron, x - 1.15, 0.37, z); this.box(0.06, 0.74, 1.0, M.iron, x + 1.15, 0.37, z);
      this.box(0.6, 0.38, 0.04, M.black, x, 1.02, z - 0.35); this.add(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), M.glow(pick([0x4a8cff, 0x3ad0a0, 0xd8d8ff]), 0.9)), false).position.set(this.X(x), 1.02, this.Z(z - 0.325));
      this.box(1.6, 0.05, 1.6, M.black, x, 1.25, z + 0.3, { cast: false }).visible = false;
    }
    for (const x of [-10.6, 10.6]) for (const z of [7, -7]) this.plant(x, z, 1.1);
    this.box(0.08, 2.6, 6, M.glass, 6.5, 1.3, -6.5); this.box(5, 2.6, 0.08, M.glass, 9, 1.3, -3.5);
    for (const [x, z] of [[-5, 2.5], [5, 2.5], [0, -3]]) this.light(x, 2.9, z, 0xe8f0ff, 9, 10);
    // --- the roof: helipad, skyline, Voss's helicopter
    const sky = this.add(new THREE.Mesh(new THREE.PlaneGeometry(90, 22), new THREE.MeshBasicMaterial({ map: skyline(), toneMapped: false, fog: false, color: new THREE.Color(1.1, 1.1, 1.1) })), false);
    sky.position.set(this.cx, 4, this.Z(-50));
    const padT = tex(512, 512, (x, W, H) => { x.fillStyle = '#2a2c30'; x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 4, 0, 7); x.fill(); x.strokeStyle = '#f0c23a'; x.lineWidth = 14; x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 24, 0, 7); x.stroke(); x.fillStyle = '#f2f2f2'; x.font = 'bold 260px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', W / 2, H / 2 + 10); });
    const pad = this.add(new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.MeshStandardMaterial({ map: padT, transparent: true, roughness: 0.8 })), false); pad.rotation.x = -Math.PI / 2; pad.position.set(this.X(0), 0.01, this.Z(-21));
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; this.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.glow(i % 2 ? 0x40ff80 : 0xfff0a0, 2.5)), false).position.set(this.X(Math.cos(a) * 5.3), 0.06, this.Z(-21 + Math.sin(a) * 5.3)); }
    const heli = new THREE.Group(); heli.position.set(this.X(3.5), 0, this.Z(-23)); heli.rotation.y = -0.5; this.root.add(heli);
    const hm = new THREE.MeshPhysicalMaterial({ color: 0x101418, roughness: 0.25, metalness: 0.6, clearcoat: 1 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.2, 8, 20), hm); body.rotation.z = Math.PI / 2; body.position.y = 1.35; heli.add(body);
    const glassH = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14, 0, 3.2), new THREE.MeshPhysicalMaterial({ color: 0x223040, roughness: 0.05, metalness: 0.2, transmission: 0.3 })); glassH.rotation.z = -Math.PI / 2; glassH.position.set(1.4, 1.45, 0); heli.add(glassH);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 4, 12), hm); boom.rotation.z = Math.PI / 2; boom.position.set(-3.4, 1.55, 0); heli.add(boom);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.08), hm); fin.position.set(-5.3, 2.0, 0); heli.add(fin);
    for (const s of [-1, 1]) { const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), M.steel); skid.rotation.z = Math.PI / 2; skid.position.set(0.2, 0.1, s * 0.9); heli.add(skid); for (const dx of [-0.8, 1.0]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), M.steel); st.position.set(dx, 0.4, s * 0.75); st.rotation.x = s * 0.3; heli.add(st); } }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10), M.iron); mast.position.set(0, 2.5, 0); heli.add(mast);
    this.rotor = new THREE.Group(); this.rotor.position.set(0, 2.72, 0); heli.add(this.rotor);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.04, 0.24), M.black); b.rotation.y = i * Math.PI / 4 * 2; b.position.x = 0; this.rotor.add(b); }
    heli.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.collider(3.5, -23, 6, 3.2, 2.5);
    for (const [x, z] of [[-10, -12], [10, -12], [-10, -28], [10, -28]]) { this.cyl(0.08, 0.1, 2.6, M.iron, x, 1.3, z, 8); this.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.glow(0xff3030, 3)), false).position.set(this.X(x), 2.65, this.Z(z)); }
    for (const [x, z] of [[-6, -14], [6, -16], [-7, -25]]) { this.box(1.6, 1.2, 1.6, M.iron, x, 0.6, z, { collide: true }); } // AC units for cover
    this.light(0, 4, -21, 0xbfd0ff, 14, 16); this.light(-8, 3, -15, 0xffc890, 6, 9); this.light(8, 3, -27, 0xffc890, 6, 9);
  }
  enter() {
    const g = this.g;
    g.player.x = this.X(0); g.player.z = this.Z(27);
    for (const gt of this.gates) { gt.door.visible = true; if (!this.g.city.colliders.includes(gt.col)) this.g.city.colliders.push(gt.col); }
    this.zone = 0; this.wave = -1; this.spawnAt = g.time + 2.5; this.phase = 'fight'; this.voss = null; this.boss = null;
    this.setCheckpoint(0, 27, { zone: 0 }, '');
    g.ui.banner('VOSS TOWER', 'Lobby, executive floor, then the roof. Voss is waiting at the top.', '#e8c24a', 3600);
  }
  // [zone][wave] = list of [weapon, x, z, opts]
  get plan() {
    return [
      [[['pistol', -6, 12], ['pistol', 6, 12], ['smg', 0, 13], ['shotgun', -9, 18], ['pistol', 9, 18], ['knife', 0, 20]],
        [['smg', -6, 12], ['smg', 6, 12], ['rifle', -9, 13], ['rifle', 9, 13], ['shotgun', -3, 14], ['shotgun', 3, 14], ['fists', 0, 12, { brute: true, hp: 360 }]]],
      [[['smg', -7, -7], ['smg', 7, -7], ['pistol', -2.5, -7], ['pistol', 2.5, -7], ['rifle', -9, -3], ['rifle', 9, -3], ['shotgun', 0, -8]],
        [['rifle', -7, -8], ['rifle', 7, -8], ['launcher', 9, -7, { brute: true, hp: 400 }], ['smg', -9, 0], ['smg', 9, 0], ['shotgun', -2.5, -8], ['shotgun', 2.5, -8], ['fists', 0, -8, { brute: true, hp: 380 }]]],
      [[['minigun', 0, -19, { brute: true, hp: 1600, name: 'THE CHIEF' }], ['rifle', -7, -18], ['rifle', 7, -18], ['rifle', -6, -26], ['smg', 6, -26]]],
    ];
  }
  spawn() {
    for (const [w, x, z, o = {}] of this.plan[this.zone][this.wave]) {
      const e = this.foe(x + rr(-0.5, 0.5), z + rr(-0.5, 0.5), w, { hp: o.hp, brute: o.brute }); e.prefer = 5 + R() * 6;
      if (o.name) { e.name = o.name; this.boss = e; e.speedMul = 0.75; }
    }
    if (this.zone === 2) this.g.ui.banner('THE CHIEF', 'Voss\'s last line. He doesn\'t go down easy.', '#ff3b3b', 3200);
    else if (this.wave > 0) this.g.ui.feed('More of them coming up the stairs', '#ff6a6a');
  }
  update(dt, t) {
    const g = this.g; if (this.rotor) this.rotor.rotation.y += dt * (this.phase === 'escape' ? 30 : 0.4);
    if (this.phase !== 'fight') { if (this.phase === 'voss' && this.voss?.dead && !this.ended) this.end(true); this.objectiveText(); return; }
    const alive = this.actors.filter((a) => a.team === 'enemy' && !a.dead).length;
    if (this.spawnAt !== null && t > this.spawnAt) { this.spawnAt = null; this.wave++; this.spawn(); }
    else if (this.spawnAt === null && this.wave >= 0 && alive === 0) {
      if (this.wave < this.plan[this.zone].length - 1) { this.spawnAt = t + 3; g.ui.banner('FLOOR HELD', 'Reload. More coming.', '#e8c24a', 2200); }
      else if (this.zone < 2) { // open the gate to the next floor; walking through starts it
        const gt = this.gates[this.zone]; gt.door.visible = false; this.removeCollider(gt.col);
        this.phase = 'walk'; const z = this.zone === 0 ? 7 : -13;
        g.ui.banner(this.zone === 0 ? 'LOBBY CLEAR' : 'FLOOR CLEAR', this.zone === 0 ? 'Up to the executive floor' : 'Up to the roof', '#e8c24a', 2600);
        g.markers.push({ x: this.X(0), z: this.Z(z), onReach: () => { this.zone++; this.wave = -1; this.spawnAt = g.time + 1.5; this.phase = 'fight'; this.setCheckpoint(0, z, { zone: this.zone }, this.zone === 1 ? 'EXECUTIVE FLOOR' : 'THE ROOF'); } });
      } else this.vossPhase();
    }
    this.objectiveText();
  }
  objectiveText() {
    const g = this.g, alive = this.actors.filter((a) => a.team === 'enemy' && !a.dead).length;
    if (this.phase === 'voss') g.objective = '<b>VOSS TOWER</b> · Deal with <b>Harlan Voss</b>';
    else if (this.phase === 'walk') g.objective = '<b>VOSS TOWER</b> · Head through to the next floor';
    else if (this.boss && !this.boss.dead) g.objective = `<b>THE CHIEF</b> <span class="bossbar"><i style="width:${Math.max(0, this.boss.hp / this.boss.maxHp * 100)}%"></i></span>`;
    else if (this.phase === 'fight') g.objective = `<b>VOSS TOWER</b> · ${['Lobby', 'Executive floor', 'Roof'][this.zone]} · Tribe Blue left <b>${alive}</b>`;
  }
  vossPhase() {
    const g = this.g; this.phase = 'voss';
    this.setCheckpoint(0, -12, { voss: true }, 'THE CHIEF IS DOWN');
    this.voss = this.npc('businessman', 1, -21.5, 0, { name: 'Harlan Voss', line: '' }, null, { top: 'suit', topColor: 0xd8d4cc, top2: 0x1a1a1a, tie: 0x7a1a1a, hairStyle: 'short', hair: 0xb8b8b8, glasses: true, belly: 0.04, build: 1.05 });
    g.ui.banner('HARLAN VOSS', 'He\'s at the helicopter. No more guards.', '#d8b45a', 3000);
  }
  talk(a) {
    const g = this.g; if (a !== this.voss || this.ended) return null;
    const close = () => g.closeModal();
    return {
      line: "So you're the one. Do you know what this city cost me? Every inspector, every judge, every cop who looked the other way. Tribe Blue were an investment. And you think it ends with me? Reclip was rotten long before I bought it. Let me get on that helicopter and you'll never hear my name again. Name a number.",
      opts: [['THE NUMBER IS ZERO', () => { close(); this.end(false); }], ['YOU\'RE UNDER ARREST', () => { close(); this.end(false); }]],
    };
  }
  end(killed) {
    const g = this.g; if (this.ended) return; this.ended = true; this.phase = 'done';
    if (!killed && this.voss) { this.voss.h.poseFn = POSE.cower; }
    g.completeMission('tower_assault', 3000, 'VOSS TOWER', killed ? 'Harlan Voss is dead' : 'Martinez reads Voss his rights on the roof');
    g.interiors.offerExit();
    setTimeout(() => { chapterCard('THE END', 'RECLIP IS YOURS', 'The city is still out there. So are the strangers, the caches and the rampages.'); g.ui.feed('New outfit in your wardrobe: tuxedo', '#d8b45a'); }, 4600);
  }
  resetTo(s) {
    const g = this.g;
    if (s.voss) { this.phase = 'voss'; return; }
    this.zone = s.zone; this.wave = -1; this.spawnAt = g.time + 2.5; this.phase = 'fight'; this.boss = null;
    g.ui.banner(['LOBBY', 'EXECUTIVE FLOOR', 'THE ROOF'][s.zone], 'They\'re back. Get to cover.', '#e8c24a', 2400);
  }
  leave() { this.ended = false; this.voss = null; this.g.markers = this.g.markers.filter((m) => m.exit); }
}
void wrap; void guardBrain;

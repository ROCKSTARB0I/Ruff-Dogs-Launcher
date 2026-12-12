// Strangers, street life and the sandbox. Six strangers with their own jobs (red ? on the radar),
// bounties from the precinct, taxis, and things to do with any passer-by: chat, ask the way, tip,
// insult or rob them. One manager (Side) owns it all plus the collectibles and the apartment keys.
import * as THREE from 'three';
import { Actor, civilianBrain } from './actors.js';
import { look } from './npcs.js';
import { Op, V2 } from './ops.js';
import { Collectibles } from './collect.js';
import { buildAptDoor } from './apartment.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const STRANGERS = {
  edna: { name: 'Edna Pruitt', type: 'lady', x: -110, z: -37.5, look: { hair: 0xc8c8c8, hairStyle: 'bun', top: 'dress', topColor: 0x6a5a8a, pants: 'skirt', shoes: 0x2a1a1a, skin: 0xe8c3a6, glasses: true } },
  rosa: { name: 'Rosa Delgado', type: 'lady', x: 52, z: -95.5, look: { hair: 0x1a120c, hairStyle: 'bun', top: 'apron', topColor: 0xe8e0d0, pants: 'slacks', pantsColor: 0x2a2a2a, skin: 0xb9805a } },
  sarge: { name: 'Sarge Duncan', type: 'civilian', x: -12, z: 19.5, look: { hairStyle: 'buzz', hair: 0x8a8a8a, beard: 0.8, top: 'jacket', topColor: 0x3b4128, top2: 0x2a2e1e, pants: 'cargo', pantsColor: 0x3b3d2c, shoes: 0x1a140e, build: 1.12 } },
  dash: { name: 'Dash', type: 'civilian', x: 38, z: 38, look: { hairStyle: 'cap', hatColor: 0x111111, top: 'hoodie', topColor: 0xd8b414, pants: 'cargo', pantsColor: 0x222428, shoes: 0xeeeeee, sneakers: true, build: 0.96 } },
  vinnie: { name: 'Vinnie Marconi', type: 'businessman', x: 95.5, z: -10, look: { top: 'suit', topColor: 0x4a1f5a, top2: 0xf0e8d8, tie: 0xc9a050, pants: 'suit', pantsColor: 0x2a1a30, belly: 0.05, glasses: true, hairStyle: 'short', hair: 0x111111, build: 1.1 } },
  carl: { name: 'Crazy Carl', type: 'homeless', x: -60, z: 37.8, look: { hairStyle: 'beanie', hatColor: 0xc8ccd2, beard: 1, top: 'rags', topColor: 0x5a5040 } },
};
const LINES = {
  edna: {
    intro: "Young man! Oh, thank heavens. Mr. Whiskers got out when those masked hooligans kicked my door in, and the shooting has him terrified. Orange tabby, white socks, answers to 'Whiskers' or the sound of a tin opener. He'll be hiding in the alley behind my building. Would you bring him home?",
    active: "He's in the alley out back. Go gently, he bolts at the slightest thing.",
    done: "Mr. Whiskers sends his regards. He's asleep on the radiator and he hasn't moved since.",
  },
  rosa: {
    intro: "Coffee? Sit. ...No? Then listen. Every Friday the boys in blue masks come for 'insurance'. Five hundred dollars or they put my windows in. Today they came early. They're out front right now, eating my pie and not paying for it. You look like a man who could ask them to leave.",
    active: "They're still out there. Go on, I'll keep the coffee hot.",
    done: "My hero! Sit, eat. For you it's always free, and I don't want to hear another word about it.",
  },
  sarge: {
    intro: "Twenty-two years in the Army and the city gave me a folding chair in a park. So I built a range. Cardboard Tribe Blue on pop-up frames, forty-five seconds on the clock. Bronze is fifteen hits, silver twenty-two, gold twenty-eight. Nobody's made gold yet. Nobody.",
    done: "Gold. In my park. I'll be telling that one at the Legion for years, son. Range is open any time.",
  },
  dash: {
    intro: "You run? Like, actually run? I deliver across this whole city on foot. Rings marked out round the blocks, best line wins. Record's mine, one forty-eight. Get under one fifty and I'll pay you. Beat my record and I'll be very upset and also pay you.",
    done: "You took my record. I'm not crying, it's the wind. Run it again whenever you want.",
  },
  vinnie: {
    intro: "Vinnie Marconi, purveyor of fine fisticuffs. Here's how it works: you put money down, my guy comes out, you fight right here in the street. No guns, no knives, no crying. Win and I double your money. Lose and, well, the pavement's soft this time of year.",
    done: "The champ! You've cleaned out my whole stable. Wear the gold with pride, kid. Fights are still on if you want to keep your hand in.",
  },
  carl: {
    intro: "Shh. SHH. They're watching. Not the cops. Tribe Blue. They've put cameras up all over the city, little red eyes on poles. They know when you sleep. They know what you had for breakfast. I had beans. Rip them down, all five, and I'll make you a hat.",
    active: "Five cameras. Five red eyes. I can feel them on the back of my neck.",
    done: "Can you feel that? The silence. Beautiful. The hat suits you. It's not tinfoil, by the way. It's a premium aluminium composite.",
  },
};
const VINNIE_TIERS = [
  { bet: 100, title: 'KNUCKLES KOWALSKI', foes: [{ hp: 150, build: 1.15 }] },
  { bet: 300, title: 'THE BRANKO TWINS', foes: [{ hp: 150, build: 1.2 }, { hp: 150, build: 1.2 }] },
  { bet: 1000, title: 'BIG EARL', foes: [{ hp: 420, build: 1.5, belly: 0.06 }] },
];
const CAMERAS = [[78, -78], [-38, 98], [98, 38], [-96, 20], [20, 96]];
const HIDEOUTS = [[-113, 58], [57, 58], [116, -54], [-58, 4], [58, -116], [-3, 116]];
const BOUNTY_NAMES = ['"Slim" Dorsey', 'Marcus "Twitch" Hale', 'Benny Two-Times', 'Lou "The Lid" Abato', 'Rocco Vance', 'Deacon Price', '"Spanner" McGee', 'Teddy Blue', 'Wade "Mouth" Kerrigan', 'Ivan the Lesser'];
const RANGE_SPOTS = [[-15, -9], [-12, -3.5], [-16.5, 3.5], [-11, 8.5], [-6.5, -13], [-9.5, -16.5], [-15.5, 13], [-5.5, 15.5], [-8, -7], [-16, -15]];
const DASH_ROUTE = [[29, 50], [29, 87], [60, 87], [87, 87], [87, 40], [87, -29], [50, -29], [-29, -29], [-29, -87], [-60, -87], [-87, -87], [-87, -20], [-87, 29], [-50, 29], [-15, 29]];

// ---------------------------------------------------------------- props
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// an orange tabby: body, head, ears, white socks, a long curling tail
function makeCat() {
  const fur = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#c87830'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(110,50,14,.55)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(i * 20, 0); x.quadraticCurveTo(i * 20 + 12, h / 2, i * 20 - 4, h); x.lineTo(i * 20 + 5, h); x.quadraticCurveTo(i * 20 + 20, h / 2, i * 20 + 8, 0); x.fill(); } x.fillStyle = 'rgba(255,230,200,.5)'; x.fillRect(0, h * 0.8, w, h * 0.2); });
  const M = new THREE.MeshStandardMaterial({ map: fur, roughness: 0.9 }), W = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.9 });
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.24, 6, 14), M); body.rotation.x = Math.PI / 2; body.position.y = 0.2; g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.28, 0.19); g.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), M); hd.scale.set(1.1, 0.95, 1); head.add(hd);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), W); muz.position.set(0, -0.02, 0.055); head.add(muz);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 4), M); e.position.set(s * 0.04, 0.07, -0.005); e.rotation.z = -s * 0.25; head.add(e); const ey = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9ad24a })); ey.position.set(s * 0.028, 0.012, 0.062); head.add(ey); }
  const legs = [];
  for (const [lx, lz] of [[-0.05, 0.12], [0.05, 0.12], [-0.05, -0.12], [0.05, -0.12]]) { const L = new THREE.Group(); L.position.set(lx, 0.17, lz); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.17, 8), M); m.position.y = -0.085; const sock = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), W); sock.position.y = -0.165; L.add(m, sock); g.add(L); legs.push(L); }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.2), new THREE.Vector3(0, 0.3, -0.3), new THREE.Vector3(0, 0.42, -0.33), new THREE.Vector3(0.03, 0.5, -0.28)]), 16, 0.016, 8), M); g.add(tail);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  g.userData = { legs, head, tail };
  return g;
}
function makeTarget() {
  const t = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#b89a6a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1a1b1e'; x.beginPath(); x.arc(w / 2, 110, 62, 0, 7); x.fill(); // head
    x.beginPath(); x.moveTo(40, 500); x.lineTo(52, 250); x.quadraticCurveTo(w / 2, 175, w - 52, 250); x.lineTo(w - 40, 500); x.fill(); // shoulders
    x.fillStyle = '#1a64ff'; x.fillRect(w / 2 - 60, 88, 120, 46); x.fillStyle = '#e8e8e8'; x.fillRect(w / 2 - 38, 100, 22, 12); x.fillRect(w / 2 + 16, 100, 22, 12);
    x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 4; for (const r of [30, 60, 90]) { x.beginPath(); x.arc(w / 2, 330, r, 0, 7); x.stroke(); }
    x.fillStyle = '#c8102e'; x.beginPath(); x.arc(w / 2, 330, 14, 0, 7); x.fill();
    for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(60,40,20,${R() * 0.15})`; x.fillRect(R() * w, R() * h, 2, 2); }
  });
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.4), new THREE.MeshStandardMaterial({ color: 0x2a2c2e, metalness: 0.6, roughness: 0.5 })); base.position.y = 0.06; g.add(base);
  const hinge = new THREE.Group(); hinge.position.y = 0.14; g.add(hinge);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); board.position.y = 0.64; hinge.add(board);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.3, 0.03), new THREE.MeshStandardMaterial({ color: 0x3a2a1a })); post.position.set(0, 0.64, -0.02); hinge.add(post);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  g.userData.hinge = hinge; return g;
}
function makeRing() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.6), toneMapped: false })); ring.position.y = 1.6; g.add(ring);
  const disc = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.5, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.2, 1.4), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
  g.userData.ring = ring; return g;
}
function makeCamera() {
  const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.8, roughness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 10), iron); pole.position.y = 1.6; g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), iron); arm.position.set(0, 3.1, 0.22); g.add(arm);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.42), new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.4 })); body.position.set(0, 2.98, 0.45); body.rotation.x = 0.35; g.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05 })); lens.rotation.x = Math.PI / 2 + 0.35; lens.position.set(0, 2.9, 0.66); g.add(lens);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.2, 0.1), toneMapped: false })); led.position.set(0.07, 3.04, 0.62); g.add(led);
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a64ff, roughness: 0.6 })); tag.position.set(0, 1.5, 0.07); g.add(tag); // a blue Tribe Blue tag sprayed on the pole box
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.userData.led = led; return g;
}
function aFrame(text1, text2) {
  const t = canvasTex(256, 384, (x, w, h) => { x.fillStyle = '#1a1612'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a050'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#f2e6c8'; x.textAlign = 'center'; x.font = 'bold 46px Georgia, serif'; x.fillText(text1, w / 2, 110); x.font = 'italic 30px Georgia, serif'; x.fillStyle = '#e8b860'; text2.split('|').forEach((l, i) => x.fillText(l, w / 2, 190 + i * 46)); });
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ color: 0x3a2414 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.03), [wood, wood, wood, wood, s > 0 ? m : wood, s > 0 ? wood : m]); p.position.set(0, 0.45, s * 0.16); p.rotation.x = s * 0.18; g.add(p); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}

// ================================================================ the manager
export class Side {
  constructor(g) {
    this.g = g; this.people = {};
    g.side = Side.fresh();
    for (const [id, S] of Object.entries(STRANGERS)) {
      const a = new Actor(g, look(S.type, R, S.look), { x: S.x, z: S.z, team: 'civ', name: S.name, data: { stranger: id, name: S.name, stay: 'still' } });
      a.brain = civilianBrain; a.speedMul = 0.8; a.contact = true; a.home.set(S.x, S.z);
      g.actors.push(a); g.addBeacon(a); this.people[id] = a;
    }
    const diner = aFrame("ROSA'S", 'Hot coffee|Real pie|Since 1971'); diner.position.set(54, g.city.groundAt(54, -95.5), -95.2); diner.rotation.y = 0.3; g.scene.add(diner);
    const range = aFrame('RANGE', "Sarge's rules:|eyes up, muzzle|down range"); range.position.set(-13.8, g.city.groundAt(-13.8, 19), 19); range.rotation.y = -0.4; g.scene.add(range);
    this.collect = new Collectibles(g);
    this.aptDoor = buildAptDoor(g);
  }
  static fresh() { return { caches: [], rampages: [], apt: false, outfits: [], strangers: {}, best: {}, bounties: 0, vinnie: 0, busy: null }; }
  load(s) {
    const g = this.g; g.side = Object.assign(Side.fresh(), s ? JSON.parse(JSON.stringify(s)) : {}); g.side.busy = null;
    this.collect.sync();
  }
  st(id) { return this.g.side.strangers[id] || (this.g.side.strangers[id] = {}); }
  unlock(outfit) { const o = this.g.side.outfits; if (!o.includes(outfit)) { o.push(outfit); this.g.ui.feed('New outfit in your wardrobe: ' + outfit.toLowerCase(), '#d8b45a'); } }
  // ---- per frame
  update(dt) {
    const g = this.g;
    this.collect.update(dt);
    if (this.op && !this.op.over && !g.interior) this.op.update(dt);
  }
  onKill(a) { this.collect.onKill(a); this.op?.onKill?.(a); }
  onPlayerDown() {
    if (this.collect.ramp) this.collect.endRampage(false, true);
    if (this.op) this.endOp(false, 'You went down. Talk to them again to have another go.');
  }
  endOp(won, msg) {
    const o = this.op; if (!o) return; this.op = null; o.over = true; this.g.side.busy = null;
    o.finish?.(won); o.cleanup();
    if (!won && msg) this.g.ui.banner('JOB FAILED', msg, '#c8c8c8', 3600);
    this.g.pointToNext();
  }
  startOp(op) {
    const g = this.g;
    if (g.activeMission) { g.ui.banner('BUSY', 'Finish your story mission first.', '#c8c8c8', 2400); return; }
    if (this.op) this.endOp(false);
    if (this.collect.ramp) this.collect.endRampage(false, true);
    this.op = op; g.side.busy = op.kind; op.start(); g.audio.ui(1500);
  }
  blips() {
    const g = this.g, out = [];
    for (const [id, a] of Object.entries(this.people)) { if (a.dead) continue; const done = this.st(id).done; out.push({ x: a.x, z: a.z, c: done ? '#8a5a5a' : '#e0443a', g: '?', name: a.name, sub: done ? 'repeatable' : 'Stranger', edge: false }); }
    if (g.side.apt && g.aptDoor) out.push({ x: g.aptDoor.x, z: g.aptDoor.z, c: '#d8b45a', g: '⌂', name: 'Your apartment', sub: 'Sleep, change, restock, save', edge: true });
    return out.concat(this.collect.radarHints());
  }
  doorNear() {
    const g = this.g, p = g.player, d = g.aptDoor; if (!d || g.interior) return null;
    if (Math.hypot(p.x - d.x, p.z - d.z) < 2.2) return g.side.apt ? { room: 'apartment', name: 'your apartment' } : { locked: true };
    return null;
  }

  // ---------------------------------------------------------------- dialog
  // returns { line, opts } for anyone the side layer handles, or null
  talk(a, C) {
    const g = this.g, close = () => g.closeModal();
    if (C.op) return { line: C.line, opts: [['OK', close]] };
    if (C.stranger) return this.talkStranger(a, C.stranger);
    if (C.id === 'taxi') return { line: "Twenty-five bucks, anywhere in the city. I don't ask questions, you don't bleed on the seats.", opts: [...this.taxiOpts(), ['NOWHERE', close]] };
    if (C.id === 'captain') return this.talkCaptain(a, C);
    if (!a.data) return this.talkPed(a);
    if (!C.mission && !C.sells) return this.talkLocal(a, C);
    return null;
  }
  talkStranger(a, id) {
    const g = this.g, L = LINES[id], S = this.st(id), close = () => g.closeModal();
    const busy = this.op?.kind === id;
    if (id === 'edna') {
      if (S.done) return { line: L.done, opts: [['TAKE CARE, EDNA', close]] };
      if (busy && this.op.carrying) { return { line: "WHISKERS! Oh, you wonderful boy, come here to mummy. Look at him, he's shaking. Take this, dear. No, I insist. It was for my funeral, but I'm feeling much better now.", opts: [['THANKS, EDNA', () => { close(); this.op.deliver(); }]] }; }
      if (busy) return { line: L.active, opts: [['ON IT', close]] };
      return { line: L.intro, opts: [["I'LL FIND HIM", () => { close(); this.startOp(this.catOp()); }], ['NOT NOW', close]] };
    }
    if (id === 'rosa') {
      if (S.done) return { line: L.done, opts: [['EAT (FREE)', () => { g.player.hp = g.player.maxHp; g.audio.heal(); g.ui.feed("Rosa's pie. Full health.", '#7dff9b'); close(); }], ['JUST PASSING', close]] };
      if (busy) return { line: L.active, opts: [['ON IT', close]] };
      return { line: L.intro, opts: [["I'LL HANDLE IT", () => { close(); this.startOp(this.rosaOp()); }], ['NOT TODAY', close]] };
    }
    if (id === 'sarge') {
      const best = g.side.best.range || 0;
      return { line: (S.done ? L.done : L.intro) + (best ? `\n\nYour best: ${best} hits.` : ''), opts: [['START A ROUND', () => { close(); const gun = Object.keys(g.inv).find((k) => !g.W[k].melee); if (!gun) return g.ui.banner('NO GUN', 'Sarge says come back with something that shoots.', '#c8c8c8'); this.startOp(this.rangeOp()); }], ['LATER', close]] };
    }
    if (id === 'dash') {
      const best = g.side.best.dash;
      return { line: (S.done ? L.done : L.intro) + (best ? `\n\nYour best: ${fmt(best)}.` : ''), opts: [['RUN THE ROUTE', () => { close(); this.startOp(this.dashOp()); }], ['NAH', close]] };
    }
    if (id === 'vinnie') {
      const won = g.side.vinnie || 0, opts = [];
      VINNIE_TIERS.forEach((T, i) => { if (i <= won) opts.push([`BET $${T.bet} · ${T.title}`, () => { if (!g.pay(T.bet)) return; close(); this.startOp(this.fightOp(i)); }]); });
      opts.push(['WALK AWAY', close]);
      return { line: (S.done ? L.done : L.intro) + (won < 3 ? `\n\nNext up: ${VINNIE_TIERS[won].title}.` : ''), opts };
    }
    if (id === 'carl') {
      if (S.done) return { line: L.done, opts: [['STAY SAFE, CARL', close]] };
      if (busy) return { line: L.active, opts: [['ON IT', close]] };
      return { line: L.intro, opts: [["I'LL TEAR THEM DOWN", () => { close(); this.startOp(this.carlOp()); }], ['YOU NEED HELP, CARL', close]] };
    }
    return null;
  }
  taxiOpts() {
    const g = this.g, L = g.city.landmarks, dest = [['hotel', 'GRAND MERIDIAN'], ['club', 'CLUB NEON'], ['gunshop', "JOE'S GUNS"], ['police', 'PRECINCT 9'], ['tech', 'VECTRA'], ['fightclub', 'WAREHOUSE DISTRICT'], ['basement', 'THE UNDERPASS'], ['garage', 'SOUTHSIDE GARAGES']];
    const go = (x, z, name) => () => { if (!g.pay(25)) return; g.closeModal(); const f = document.getElementById('fade'); f.style.transition = 'opacity .5s'; f.style.opacity = 1; setTimeout(() => { const p = g.player; p.x = x; p.z = z; p.y = g.city.groundAt(x, z); g.camT = null; f.style.opacity = 0; g.ui.banner(name, 'Twenty-five bucks well spent', '#d8b45a', 2000); }, 700); };
    const out = dest.filter(([k]) => L[k]).map(([k, n]) => [n + ' · $25', go(L[k].door.x, L[k].door.z + 3.2, n)]);
    if (g.side.apt && g.aptDoor) out.unshift(['HOME · $25', go(g.aptDoor.x, g.aptDoor.z + 1, 'HOME')]);
    return out;
  }
  talkCaptain(a, C) {
    const g = this.g, close = () => g.closeModal();
    const b = this.op?.kind === 'bounty' ? this.op : null;
    const line = b ? `${b.target} is still breathing. He's holed up where I showed you.` : C.line + "\n\nThe department can't pay you. Officially. Unofficially, there's a board in my office with names on it. Bring one down and there's an envelope with cash in it.";
    const opts = b ? [['ON IT', close]] : [['TAKE A BOUNTY', () => { close(); if (g.activeMission) return g.ui.banner('BUSY', 'Finish your current job first.', '#c8c8c8'); this.startOp(this.bountyOp()); }], ['NOT NOW', close]];
    return { line: line + (g.side.bounties ? `\n\nBounties collected: ${g.side.bounties}.` : ''), opts };
  }
  // the named locals: their own line, then questions that follow the story
  talkLocal(a, C) {
    const g = this.g, n = g.STORY.filter((k) => g.done[k]).length, close = () => g.closeModal();
    const tribe = n < 2 ? "Tribe Blue? Blue masks, guns, no fear. They showed up last spring and now they run half the city." : n < 5 ? "They're rattled. Somebody's been hitting them back. Hard. Wait... that's you, isn't it?" : n < 9 ? "Word is they answer to someone. Not a street boss. Someone in a suit, with friends at City Hall." : n < 13 ? "They're scared now. Scared people with guns, that's worse, if you ask me." : n < 16 ? "It's open war. Lock your doors, keep your head down, and if you see blue, run." : "Tribe Blue? Gone. I still flinch at the colour, though.";
    const city = pick(["Reclip used to be a nice town. Docks, a ballroom at the Meridian, a racetrack. Then the money moved in, and the masks came after.", "Best pie in the city is at Rosa's, up in Old Town. Tell her I sent you. She won't know who I am.", "There's a man in the park who runs a shooting range out of a shopping cart. The cops let him, because he used to be one of them. Or the Army. Depends who tells it.", "You ever been to Club Neon? Don't drink with Eddie. Just... don't.", "People say there's ammo stashed all over town. Tribe Blue hid it from the cops. Nobody knows where, exactly."]);
    const say = (l) => () => g.say(a, l, [['ANYTHING ELSE?', () => g.talk(a)], ['BYE', close]]);
    return { line: C.line, opts: [['ASK ABOUT TRIBE BLUE', say(tribe)], ['ASK ABOUT THE CITY', say(city)], ['BYE', close]] };
  }
  // anybody on the street
  talkPed(a) {
    const g = this.g, close = () => g.closeModal();
    const line = a.pedLine || (a.pedLine = g.randomStreetLine(a));
    if (a.robbed) return { line: "You already took my money! Leave me alone!", opts: [['WALK AWAY', close]] };
    const chat = () => g.say(a, pick(["My cousin says the hotel's haunted now. Too many people died in that lobby.", "I used to work at Halcyon Data. You hear what happened there? Whole floor shot up.", "Cops won't come past the warehouses after dark. Not since the Hammer.", "I saw a guy dodge lasers once. Well, I saw it on the news. Still counts.", "Rain's coming. You can smell it on the river.", "If you see an orange cat, it belongs to old Edna. Don't touch it, it bites.", "They say Vinnie Marconi fixes the street fights. They also say he'll break your legs for saying so.", "I'm on my way to work. Night shift. Every shift's a night shift in Reclip."]), [['MORE', () => g.talk(a)], ['BYE', close]]);
    const directions = () => { const n = g.nextMission(); const giver = n && g.actors.find((x) => x.data?.mission === n || x.data?.missions?.includes?.(n)); if (giver) { g.say(a, `Looking for ${giver.name}? Try ${g.city.areaAt(giver.x, giver.z).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}. I'll show you on your map.`, [['THANKS', close]]); g.ui.feed('Next job marked on your map', '#f0c23a'); } else g.say(a, "Directions? Mister, I barely know where I am.", [['FAIR', close]]); };
    const tip = () => { if (!g.pay(20)) return; close(); g.ui.floatText('♥', a.x, 2.3, a.z, '#ff8ab0'); g.ui.feed(pick(['"Bless you!"', '"For real? Thank you!"', '"I\'m buying a sandwich. A big one."']), '#ffb0d0'); };
    const insult = () => {
      close();
      const tough = !a.female && R() < 0.55;
      g.ui.feed(pick(['"What did you just say to me?"', '"You want to go? Let\'s go."', '"Say that again. I dare you."']), '#ff8a6a');
      if (tough) { a.team = 'enemy'; a.weapon = 'fists'; a.brain = g.shooterBrain; a.alert = true; a.sight = 30; a.lastSeen = V2(g.player.x, g.player.z); a.speedMul = 1.05; a.hp = a.maxHp = 110; a.name = 'Angry local'; a.noCash = true; a.data = null; }
      else { a.state = 'flee'; a.fleeFrom = V2(g.player.x, g.player.z); a.t = 6; g.audio.voice('pain', a.x, a.z, a.female); }
    };
    const rob = () => {
      close();
      const n = 10 + Math.floor(R() * 60); g.money += n; g.audio.cash(); a.robbed = true;
      g.ui.floatText('+$' + n, a.x, 2, a.z); g.ui.feed(pick(['"Take it, take it, just don\'t hurt me!"', '"This is all I\'ve got, I swear!"']), '#ffb0a0');
      a.state = 'flee'; a.fleeFrom = V2(g.player.x, g.player.z); a.t = 8;
      if (g.actors.some((c) => c.team === 'police' && !c.dead && Math.hypot(c.x - g.player.x, c.z - g.player.z) < 25) || R() < 0.25) g.addWanted(1);
    };
    return { line, opts: [['CHAT', chat], ['ASK FOR DIRECTIONS', directions], ['GIVE $20', tip], ['INSULT', insult], ['ROB', rob], ['BYE', close]] };
  }

  // ================================================================ stranger jobs
  // EDNA: Mr. Whiskers bolts down the alley twice, then lets himself be picked up
  catOp() {
    const g = this.g, side = this, spots = [[-111, -50], [-110.5, -63], [-111.5, -72.5]];
    const cat = makeCat();
    const op = new Op(g, {
      kind: 'edna', stage: 0, carrying: false,
      start() {
        this.prop(cat); cat.position.set(spots[0][0], g.city.groundAt(spots[0][0], spots[0][1]), spots[0][1]);
        this.m = this.mark(spots[0][0], spots[0][1]); this.run = null;
        g.objective = '<b>MR. WHISKERS</b> · Find Edna\'s cat in the alley behind her building';
        g.help('Get close and he\'ll bolt. Keep after him.', 5);
      },
      update(dt) {
        const p = g.player, U = cat.userData, t = g.time;
        if (this.carrying) { cat.position.set(p.x + Math.sin(p.aimYaw) * 0.35, p.y + 1.05, p.z + Math.cos(p.aimYaw) * 0.35); cat.rotation.y = p.aimYaw + Math.PI / 2; U.tail.rotation.z = Math.sin(t * 2) * 0.2; return; }
        if (this.run) {
          const [tx, tz] = spots[this.stage], dx = tx - cat.position.x, dz = tz - cat.position.z, d = Math.hypot(dx, dz);
          if (d < 0.2) { this.run = null; this.unmark(this.m); this.m = this.mark(tx, tz); g.audio.click(700, 0.05, tx, tz); }
          else { const sp = 7 * dt; cat.position.x += dx / d * Math.min(sp, d); cat.position.z += dz / d * Math.min(sp, d); cat.rotation.y = Math.atan2(dx, dz); for (let i = 0; i < 4; i++) U.legs[i].rotation.x = Math.sin(t * 22 + i * 1.6) * 0.8; }
          return;
        }
        for (const L of U.legs) L.rotation.x *= 0.8;
        U.head.rotation.y = Math.sin(t * 1.3) * 0.5; U.tail.rotation.z = Math.sin(t * 3) * 0.15;
        const d = Math.hypot(p.x - cat.position.x, p.z - cat.position.z);
        if (this.stage < spots.length - 1 && d < 5) { this.stage++; this.run = true; g.ui.feed(pick(['MRRAOW!', 'Hsssss!', 'He bolts!']), '#ffb060'); }
        else if (this.stage === spots.length - 1 && d < 1.3) {
          this.carrying = true; this.unmark(this.m);
          const e = side.people.edna; this.m = this.mark(e.x, e.z, { keep: true });
          g.ui.banner('GOT HIM', 'Mr. Whiskers is shaking but safe. Take him home to Edna.', '#d8b45a', 3000);
          g.objective = '<b>MR. WHISKERS</b> · Take him back to <b>Edna</b>';
          // a pair of Tribe Blue lookouts didn't like the noise
          for (let i = 0; i < 2; i++) this.foe(-111 + rr(-1, 1), -40 + i * 2, 'pistol');
        }
      },
      deliver() { side.st('edna').done = true; g.money += 250; g.audio.cash(); g.audio.passed?.(); g.ui.banner('STRANGER · EDNA', 'Mr. Whiskers is home · +$250', '#f0c23a', 4200); side.endOp(true); g.save(); },
    });
    return op;
  }
  // ROSA: the collectors loiter outside the diner until Alex starts it
  rosaOp() {
    const g = this.g, side = this;
    return new Op(g, {
      kind: 'rosa',
      start() {
        const spots = [[48, -93], [50.5, -92.2], [56, -93.4], [58.5, -92.6], [53, -91.6]];
        spots.forEach(([x, z], i) => { const e = this.foe(x, z, i === 4 ? 'shotgun' : i % 2 ? 'pistol' : 'fists', { calm: true, sight: 12, name: i === 4 ? 'Collector Dez' : '', hp: i === 4 ? 180 : 90 }); e.home.set(x, z); });
        g.objective = '<b>PROTECTION MONEY</b> · Run Tribe Blue\'s collectors off Rosa\'s street';
        g.fieldCheckpointSide = null;
      },
      update() {
        const left = this.alive().length;
        g.objective = `<b>PROTECTION MONEY</b> · Collectors left <b>${left}</b>`;
        if (left === 0 && !this.paid) { this.paid = true; side.st('rosa').done = true; g.money += 400; g.audio.cash(); g.audio.passed?.(); g.ui.banner('STRANGER · ROSA', 'The collectors are done · +$400 · Rosa feeds you free from now on', '#f0c23a', 4600); side.endOp(true); g.save(); }
      },
    });
  }
  // SARGE: pop-up cardboard targets in the west half of the park, 45 seconds
  rangeOp() {
    const g = this.g, side = this;
    return new Op(g, {
      kind: 'sarge', hits: 0, left: 45,
      start() {
        this.targets = RANGE_SPOTS.map(([x, z]) => { const m = makeTarget(); m.position.set(x, g.city.groundAt(x, z), z); m.rotation.y = Math.atan2(-12 - x, 19 - z) * 0 + Math.atan2(g.player.x - x, g.player.z - z); m.userData.hinge.rotation.x = -Math.PI / 2; this.prop(m); return { m, x, z, up: 0, want: 0, t: 0 }; });
        this.sh = this.targets.map((T) => ({ isTarget: true, x: T.x, z: T.z, r: 0.4, on: false, onHit: () => { if (!T.want) return; T.want = 0; T.t = 0.6; this.hits++; g.audio.click(900, 0.3, T.x, T.z); g.ui.floatText('+1', T.x, 1.8, T.z, '#f0c23a'); } }));
        g.shootables.push(...this.sh); this.popT = 1.2;
        g.ui.banner('RANGE IS HOT', '45 seconds. Bronze 15 · Silver 22 · Gold 28', '#d8b45a', 2600);
      },
      update(dt) {
        this.left -= dt; this.popT -= dt;
        if (this.popT <= 0) { this.popT = 0.55 + R() * 0.45; const idle = this.targets.filter((T) => !T.want && T.up < 0.05); if (idle.length) { const T = pick(idle); T.want = 1; T.t = 1.6 + R() * 1.1; T.m.rotation.y = Math.atan2(g.player.x - T.x, g.player.z - T.z); } }
        this.targets.forEach((T, i) => { if (T.want) { T.t -= dt; if (T.t <= 0) T.want = 0; } T.up += ((T.want ? 1 : 0) - T.up) * Math.min(1, dt * 14); T.m.userData.hinge.rotation.x = -Math.PI / 2 * (1 - T.up); this.sh[i].on = T.want && T.up > 0.6; });
        g.objective = `<b>SARGE'S RANGE</b> · Hits <b>${this.hits}</b> · <b>${Math.max(0, Math.ceil(this.left))}</b>s`;
        if (this.left <= 0) {
          const h = this.hits, S = g.side, tier = h >= 28 ? 'GOLD' : h >= 22 ? 'SILVER' : h >= 15 ? 'BRONZE' : null, pay = { GOLD: 500, SILVER: 250, BRONZE: 100 }[tier] || 0;
          const rec = h > (S.best.range || 0); if (rec) S.best.range = h;
          if (tier === 'GOLD') side.st('sarge').done = true;
          g.money += pay; if (pay) g.audio.cash();
          g.ui.banner(tier ? tier + ' · ' + h + ' HITS' : h + ' HITS', (tier ? `+$${pay}` : 'Not even bronze. Sarge looks away.') + (rec ? ' · New best' : ''), tier === 'GOLD' ? '#f0c23a' : '#d8d8d8', 4200);
          side.endOp(true); g.save();
        }
      },
      finish() { g.shootables = g.shootables.filter((s) => !this.sh.includes(s)); },
    });
  }
  // DASH: fifteen rings round the blocks, on foot
  dashOp() {
    const g = this.g, side = this;
    return new Op(g, {
      kind: 'dash', i: 0, t: 0, count: 3,
      start() {
        this.rings = DASH_ROUTE.map(([x, z]) => { const r = makeRing(); r.position.set(x, g.city.groundAt(x, z), z); r.visible = false; this.prop(r); return r; });
        const p = g.player; p.x = 36.5; p.z = 40.5; g.camT = null;
        this.showRings(); g.ui.banner('ON YOUR MARKS', 'Fifteen rings. Sprint with SHIFT. Par 1:50, record 1:48.', '#4fd8ff', 2600);
      },
      showRings() { this.rings.forEach((r, k) => { r.visible = k === this.i || k === this.i + 1; r.userData.ring.material.color.setRGB(k === this.i ? 0.4 : 0.25, k === this.i ? 2.2 : 0.8, k === this.i ? 2.6 : 0.9); }); this.markers?.forEach((m) => this.unmark(m)); const w = DASH_ROUTE[this.i]; this.markers = w ? [this.mark(w[0], w[1])] : []; },
      update(dt) {
        const p = g.player;
        if (this.count > 0) { this.count -= dt; p.x = 36.5; p.z = 40.5; p.vx = p.vz = 0; g.objective = `<b>DASH'S ROUTE</b> · <b>${Math.ceil(this.count)}</b>`; if (this.count <= 0) { g.ui.banner('GO!', '', '#4fd8ff', 900); g.audio.ui(1800); } return; }
        this.t += dt;
        for (const r of this.rings) if (r.visible) r.userData.ring.rotation.y += dt * 1.5;
        const w = DASH_ROUTE[this.i];
        if (Math.hypot(p.x - w[0], p.z - w[1]) < 2.2) { this.i++; g.audio.ui(1300 + this.i * 40); if (this.i >= DASH_ROUTE.length) return this.done(); this.showRings(); }
        g.objective = `<b>DASH'S ROUTE</b> · Ring <b>${this.i + 1}/${DASH_ROUTE.length}</b> · <b>${fmt(this.t)}</b>.${String(Math.floor((this.t % 1) * 10))}`;
      },
      done() {
        const t = this.t, S = g.side, rec = !S.best.dash || t < S.best.dash; if (rec) S.best.dash = t;
        let pay = 0, sub = '';
        if (t < 108 && !side.st('dash').done) { side.st('dash').done = true; pay = 650; sub = 'You beat Dash\'s record'; }
        else if (t < 110) { pay = side.st('dash').paid ? 100 : 400; side.st('dash').paid = true; sub = 'Under par'; }
        else sub = 'Over par. Dash is smirking.';
        g.money += pay; if (pay) g.audio.cash();
        g.ui.banner(fmt(t) + '.' + Math.floor((t % 1) * 10), sub + (pay ? ` · +$${pay}` : '') + (rec ? ' · New best' : ''), '#4fd8ff', 4200);
        side.endOp(true); g.save();
      },
    });
  }
  // VINNIE: bare-knuckle in the street, fists only, knocked down below 35 health
  fightOp(tier) {
    const g = this.g, side = this, T = VINNIE_TIERS[tier];
    return new Op(g, {
      kind: 'vinnie',
      start() {
        const p = g.player; this.prevW = p.weapon; g.fistsOnly = true; g.switchTo('fists');
        p.x = 88; p.z = -6; g.camT = null; if (p.hp < 120) p.hp = 120;
        T.foes.forEach((f, i) => {
          const a = new Actor(g, look('fighter', R, { top: 'tank', topColor: [0x8a1a1a, 0x1a1a1a, 0xd8d0c0][i % 3], pants: 'jeans', hairStyle: pick(['buzz', 'bald', 'short']), beard: R() * 0.8, build: f.build, belly: f.belly || 0 }), { x: 88 + (i - (T.foes.length - 1) / 2) * 2.5, z: -15, team: 'enemy', weapon: 'fists', hp: f.hp });
          a.brain = g.shooterBrain; a.alert = true; a.sight = 30; a.lastSeen = V2(p.x, p.z); a.speedMul = 1.0 + tier * 0.06; a.noCash = true; a.name = T.foes.length > 1 ? 'Branko' : T.title.split(' ').slice(-1)[0];
          g.actors.push(a); this.foes.push(a);
        });
        g.ui.banner(T.title, `$${T.bet} on the table. Fists only. Stay on your feet.`, '#e8c24a', 2800);
        g.audio.cheer(88, -10, 1);
      },
      update() {
        const p = g.player, left = this.alive().length;
        g.objective = `<b>STREET FIGHT</b> · ${T.title} · Standing <b>${left}</b>`;
        if (p.hp < 35 && !p.dead) {
          p.hp = 35; for (const e of this.alive()) { e.team = 'civ'; e.brain = civilianBrain; e.state = 'idle'; e.data = { stay: true }; }
          g.ui.banner('KNOCKED DOWN', `Vinnie keeps the $${T.bet}. "Better luck next time, kid."`, '#c8c8c8', 3600);
          this.lost = true; side.endOp(false);
        } else if (left === 0) {
          g.money += T.bet * 2; g.audio.cash(); g.audio.cheer(p.x, p.z, 1.6);
          if (tier >= (g.side.vinnie || 0)) g.side.vinnie = tier + 1;
          let sub = `+$${T.bet * 2}`;
          if (g.side.vinnie >= 3 && !side.st('vinnie').done) { side.st('vinnie').done = true; side.unlock('CHAMPION'); sub += ' · Undefeated. The CHAMPION outfit is yours.'; }
          g.ui.banner('WINNER', sub, '#f0c23a', 4200); side.endOp(true); g.save();
        }
      },
      finish() { g.fistsOnly = false; if (g.inv[this.prevW]) g.switchTo(this.prevW); for (const e of this.foes) if (!e.dead && g.actors.includes(e)) setTimeout(() => { if (g.actors.includes(e)) g.removeActor(e); }, 8000); this.foes = []; },
    });
  }
  // CARL: five spy cameras, two lookouts each; stand at the pole to rip it out
  carlOp() {
    const g = this.g, side = this;
    return new Op(g, {
      kind: 'carl', down: 0,
      start() {
        this.cams = CAMERAS.map(([x, z]) => {
          const c = makeCamera(); c.position.set(x, g.city.groundAt(x, z), z); c.rotation.y = R() * 6; this.prop(c);
          const m = this.mark(x, z, { onReach: () => this.rip(c, m) });
          for (let i = 0; i < 2; i++) this.foe(x + rr(-4, 4), z + rr(-4, 4), R() < 0.5 ? 'pistol' : 'smg', { calm: true, sight: 14 });
          return c;
        });
        g.objective = '<b>THE RED EYES</b> · Tear down Tribe Blue\'s spy cameras <b>0/5</b>';
      },
      rip(c, m) {
        this.unmark(m); this.down++; g.audio.crunch(c.position.x, c.position.z, 1); g.fx.shake = 0.2;
        c.children.slice(1).forEach((o) => (o.visible = false)); c.userData.led.visible = false;
        g.objective = `<b>THE RED EYES</b> · Tear down Tribe Blue's spy cameras <b>${this.down}/5</b>`;
        g.ui.feed('Camera down', '#ffd23a');
        if (this.down >= 5) { side.st('carl').done = true; side.unlock('TINFOIL'); g.money += 500; g.audio.cash(); g.audio.passed?.(); g.ui.banner('STRANGER · CARL', 'The red eyes are blind · +$500 · Carl made you a hat', '#f0c23a', 4600); side.endOp(true); g.save(); }
      },
      update(dt) { for (const c of this.cams) if (c.userData.led.visible) c.userData.led.material.color.setRGB(Math.sin(g.time * 6) > 0 ? 4 : 0.4, 0.2, 0.1); void dt; },
    });
  }
  // CAPTAIN RODRIGUEZ: a named Tribe Blue lieutenant and his crew in one of six hideouts
  bountyOp() {
    const g = this.g, side = this;
    const [hx, hz] = pick(HIDEOUTS), target = pick(BOUNTY_NAMES), n = g.side.bounties || 0, pay = 300 + Math.min(10, n) * 60;
    return new Op(g, {
      kind: 'bounty', target,
      start() {
        this.boss = this.foe(hx, hz, pick(['shotgun', 'rifle', 'smg']), { calm: true, sight: 16, hp: 260 + n * 20, name: target, brute: R() < 0.4 });
        for (let i = 0; i < 3 + Math.min(4, n); i++) this.foe(hx + rr(-5, 5), hz + rr(-5, 5), pick(['pistol', 'pistol', 'smg', 'fists', 'knife']), { calm: true, sight: 16 });
        this.m = this.mark(hx, hz);
        g.objective = `<b>BOUNTY</b> · ${target} · <b>$${pay}</b>`;
        g.ui.banner('BOUNTY', `${target}. Last seen in ${g.city.areaAt(hx, hz).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}. $${pay}.`, '#d8b45a', 3200);
      },
      update() {
        if (this.boss.dead && !this.paid) { this.paid = true; g.side.bounties = n + 1; g.money += pay; g.audio.cash(); g.audio.passed?.(); g.ui.banner('BOUNTY COLLECTED', `${target} · +$${pay}`, '#f0c23a', 3800); side.endOp(true); g.save(); }
        else if (!this.paid && this.m && Math.hypot(g.player.x - hx, g.player.z - hz) < 14) { this.unmark(this.m); this.m = null; }
      },
    });
  }
}

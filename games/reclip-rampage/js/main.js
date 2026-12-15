import * as THREE from 'three';
import { createRenderer } from './render.js';
import { buildCity, collide, raycastWalls, PITCH, HALF } from './city.js';
import { Audio } from './audio.js';
import { Effects, WEAPONS, ORDER } from './combat.js';
import { Actor, civilianBrain, shooterBrain, panic } from './actors.js';
import { CAST, look, MISSIONS, SHOP, EDDIE_HIGH } from './npcs.js';
import { UI } from './ui.js';
import { makeWeapon, eyeTexture } from './humans.js';
import { Interiors } from './interiors.js';
import { Office, Cinematic, menuBackdrop } from './cinematic.js';
import { SLOTS, readSlot, writeSlot, clearSlot, snapshot, describe } from './profiles.js';
import { RaceTrack } from './race.js';
import { LaserFacility } from './laser.js';
import { Side } from './strangers.js';
import { Apartment } from './apartment.js';
import { Story2, STORY_MORE, MORE_MISSIONS, MORE_HINTS } from './story2.js';
import { Hustle } from './hustle.js';

// Alex's wardrobe, after the original's cheat menu (plus the fight-club look, and the office clothes he wears in the opening)
export const OUTFITS = {
  DEFAULT: {},
  FIGHTING: { top: 'tank', topColor: 0x2b2e26, pants: 'cargo', pantsColor: 0x3b3d2c, shoes: 0x16130f },
  CLUBBER: { top: 'jacket', topColor: 0x15120f, top2: 0x6a1420, pants: 'jeans', pantsColor: 0x16181e, shoes: 0xf0f0f0, sneakers: true },
  SUIT: { top: 'suit', topColor: 0x121317, top2: 0xf2f2f2, tie: 0x0c0c0c, pants: 'suit', pantsColor: 0x121317, shoes: 0x050505 },
  SHIRTLESS: { top: 'shirtless', pants: 'jeans', pantsColor: 0x283754 },
  OFFICE: { top: 'shirt', topColor: 0xa9b8c8, tie: 0x23314f, pants: 'slacks', pantsColor: 0x2a2d33, shoes: 0x1a120c },
  // the apartment wardrobe: two to start with, the rest earned
  TRACKSUIT: { top: 'hoodie', topColor: 0x1d3f8a, pants: 'cargo', pantsColor: 0x1d3f8a, shoes: 0xf2f2f2, sneakers: true },
  LEATHER: { top: 'jacket', topColor: 0x0c0c0d, top2: 0x0c0c0d, pants: 'jeans', pantsColor: 0x0e0e10, shoes: 0x0a0a0a },
  RACER: { top: 'jacket', topColor: 0xc8102e, top2: 0xf2f2f2, pants: 'jeans', pantsColor: 0x16181e, shoes: 0x111111, sneakers: true },
  TINFOIL: { hairStyle: 'beanie', hatColor: 0xc8ccd2, top: 'hoodie', topColor: 0x4a4a3a, pants: 'cargo', pantsColor: 0x3b3d2c, shoes: 0x2a2018 },
  CHAMPION: { top: 'tank', topColor: 0xc9a050, pants: 'cargo', pantsColor: 0x111111, shoes: 0xc9a050, sneakers: true },
  TUXEDO: { top: 'suit', topColor: 0x050505, top2: 0xffffff, tie: 0x050505, pants: 'suit', pantsColor: 0x050505, shoes: 0x020202 },
};
const BASE_WARDROBE = ['DEFAULT', 'FIGHTING', 'CLUBBER', 'SUIT', 'TRACKSUIT', 'LEATHER'];
const CHEAT_OUTFITS = ['DEFAULT', 'FIGHTING', 'CLUBBER', 'SUIT'];
const STORY = ['weapon_hunt', 'hotel_assault', 'warehouse_fight', 'fight_club', 'nightclub', 'basement_mission', 'street_racing', 'laser_dodge'];
const NEXT_HINT = {
  weapon_hunt: 'Talk to <b>Officer Martinez</b> about getting armed.',
  hotel_assault: 'The <b>Corporate Executive</b> outside the Grand Meridian has work for you.',
  warehouse_fight: 'The <b>Street Informant</b> by the warehouse knows where Tribe Blue keep their guns.',
  fight_club: 'The <b>Underground Fighter</b> wants to see what you can do with your fists.',
  nightclub: 'The <b>Clubber</b> wants to show you Club Neon.',
  basement_mission: 'The <b>Homeless Man</b> knows where Tribe Blue\'s enforcer hides.',
  street_racing: 'The <b>Street Racer</b> at the garage has something lined up.',
  laser_dodge: 'The <b>Security Technician</b> at Vectra needs help.',
};
// Acts II and III (story2.js): eight more missions after Vectra
STORY.push(...STORY_MORE); Object.assign(MISSIONS, MORE_MISSIONS); Object.assign(NEXT_HINT, MORE_HINTS);

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
let seedR = 99; const R = () => { seedR = (seedR * 16807) % 2147483647; return (seedR - 1) / 2147483646; };

class Game {
  constructor() {
    this.view = createRenderer($('view'));
    this.renderer = this.view.renderer; this.scene = this.view.scene; this.camera = this.view.camera;
    this.audio = new Audio();
    this.time = 0; this.clock = 16.5 * 60; this.money = 100; this.wanted = 0; this.wantedT = 0;
    this.actors = []; this.pickups = []; this.markers = []; this.done = {}; this.objective = '';
    this.keys = {}; this.mouse = { x: 0, y: 0, down: false, right: false }; this.aimPoint = new THREE.Vector3();
    this.state = 'loading'; this.paused = false;
    this.trip = 0; this.tripT = 0; this.drunk = 0; this.drunkT = 0; this.drinks = 0; this.eddieFree = true;
    this.inv = { fists: {} }; this.reloading = false; this.lastWeapon = 'fists';
    this.settings = JSON.parse(localStorage.getItem('reclip.settings') || '{"vol":0.8,"music":0.5,"blood":2,"quality":2}');
    this.collideFn = (x, z, r) => collide(this.city, x, z, r);
    this.camYaw = 0; this.camYawTarget = 0; this.camManualT = -99; this.occT = 0;
  }

  async boot() {
    const fill = $('loadFill');
    const S = this.scene;
    S.fog = new THREE.FogExp2(0x0a0d17, 0.008);
    this.envMap();
    S.add(this.hemi = new THREE.HemisphereLight(0x4a5f8e, 0x1a1410, 1.1));
    const moon = this.moon = new THREE.DirectionalLight(0x9db4ff, 1.3);
    moon.position.set(-30, 60, -20); moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048); const sc = moon.shadow.camera; sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160;
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
    S.add(moon, moon.target);
    await wait(30);
    this.city = buildCity(S, (p) => (fill.style.width = (p * 80) + '%'));
    // pooled dynamic lights from city light sources
    this.lightPool = [];
    for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.8); S.add(l); this.lightPool.push(l); }
    this.fx = new Effects(S, this.audio);
    this.fx.blood = this.settings.blood;
    fill.style.width = '88%'; await wait(20);
    this.spawnCast();
    this.interiors = new Interiors(this); this.interiors.rooms.race = new RaceTrack(this); this.interiors.rooms.laser = new LaserFacility(this); this.shooterBrain = shooterBrain; this.office = new Office(this);
    this.W = WEAPONS; this.STORY = STORY; this.shootables = [];
    this.interiors.rooms.apartment = new Apartment(this);
    this.sideMgr = new Side(this);
    this.story2 = new Story2(this);
    this.hustle = new Hustle(this);
    this.MISSION_TITLES = Object.fromEntries(Object.entries(MISSIONS).map(([k, v]) => [k, v.title]));
    fill.style.width = '100%'; await wait(60);
    this.ui = new UI(this);
    this.bindInput();
    this.applySettings();
    this.renderer.compile(S, this.camera);
    $('loading').classList.add('hidden');
    const auto = JSON.parse(sessionStorage.getItem('reclip.autostart') || 'null'); sessionStorage.removeItem('reclip.autostart');
    if (auto) { this.slot = auto.slot; this.confirm = auto.act; }
    this.showMenu();
    if (auto) setTimeout(() => { this.confirm = auto.act; this.menuAct(auto.act === 'continue' ? 'continue' : auto.act === 'story' ? 'story' : 'free'); }, 300);
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  envMap() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const es = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ', fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(vec3(0.20,0.11,0.08), vec3(0.01,0.015,0.04), smoothstep(-0.1,0.5,h)); c += vec3(0.25,0.12,0.05)*exp(-abs(h)*12.0); gl_FragColor = vec4(c,1.0);} ' }));
    es.add(sky);
    const em = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, y, 0); es.add(m); };
    em(new THREE.Color(4, 0.6, 2), 30, 4, 10, 8, 3); em(new THREE.Color(0.4, 2.5, 4), -25, 6, 20, 10, 3); em(new THREE.Color(4, 2.2, 0.8), 10, 3, -30, 14, 2); em(new THREE.Color(3, 1.6, 0.6), -20, 9, -25, 6, 6);
    this.scene.environment = pm.fromScene(es, 0.03).texture;
    this.scene.environmentIntensity = 0.9;
  }

  // ---------------------------------------------------------------- people
  spawnCast() {
    const C = this.city, L = C.landmarks, bc = (i, j) => C.blockCenter(i, j);
    const plaza = bc(2, 2);
    const spot = {
      plaza: () => [plaza.x + (R() - 0.5) * 24, plaza.y + 22 + (R() < 0.5 ? -44 : 0) * 0 + (R() - 0.5) * 2],
      hotel: () => [L.hotel.door.x + (R() - 0.5) * 8, L.hotel.door.z + 2 + R() * 2],
      warehouse: () => [L.warehouse.door.x - 2, L.warehouse.door.z + (R() - 0.5) * 6],
      fightclub: () => [L.fightclub.door.x - 1.5, L.fightclub.door.z + 2],
      club: () => [L.club.door.x + 3, L.club.door.z + 2],
      basement: () => [L.basement.door.x + 2, L.basement.door.z - 1.5],
      garage: () => [L.garage.door.x + 1.5, L.garage.door.z + 2],
      police: () => [L.police.door.x + 1 + R() * 2, L.police.door.z + (R() - 0.5) * 8],
      bank: () => { const c = bc(2, 3); return [c.x + (R() - 0.5) * 14, c.y - 20.5]; },
      gunshop: () => [L.gunshop.door.x + 5, L.gunshop.door.z + 1],
      gunshopdoor: () => [L.gunshop.door.x, L.gunshop.door.z + 0.6],
      tech: () => [L.tech.door.x, L.tech.door.z + 1.5],
      alley: () => { const a = this.city.alleys[3]; return [a.x, a.z]; },
      any: () => { const c = bc(Math.floor(R() * 5), Math.floor(R() * 5)); const e = 20.5; const s = (R() - 0.5) * 30; return R() < 0.5 ? [c.x + s, c.y + (R() < 0.5 ? e : -e)] : [c.x + (R() < 0.5 ? e : -e), c.y + s]; },
    };
    // Everyone works their own patch of the city; the radar and the M map show where.
    for (const c of CAST) {
      const [x, z] = spot[c.where]();
      const params = look(c.look || c.type, R);
      if (c.id === 'eddie') params.skin = 0xb9805a;
      const a = new Actor(this, params, { x, z, team: 'civ', name: c.name, data: { ...c, stay: true } });
      a.brain = civilianBrain; a.speedMul = 0.8; this.actors.push(a);
      if (c.id === 'joe') { a.data.stay = true; a.home.set(x, z); }
      if (c.mission || c.sells) { a.contact = true; a.data.stay = 'still'; a.home.set(x, z); this.addBeacon(a); }
    }
    // ambient pedestrians
    for (let i = 0; i < 26; i++) {
      const [x, z] = spot.any();
      const a = new Actor(this, look(R() < 0.4 ? 'lady' : R() < 0.15 ? 'businessman' : 'civilian', R), { x, z, team: 'civ' });
      a.brain = civilianBrain; a.speedMul = 0.8 + R() * 0.4; this.actors.push(a);
    }
    // Tribe Blue crews holding the warehouse district + a couple of street corners
    const crews = [[4, 1], [4, 3], [3, 3], [4, 4], [1, 3]];
    for (const [i, j] of crews) {
      const c = bc(i, j);
      for (let k = 0; k < 3; k++) this.spawnEnemy(c.x - 21 + (R() - 0.5) * 2, c.y + (R() - 0.5) * 20, R() < 0.3 ? 'smg' : R() < 0.5 ? 'fists' : 'pistol');
    }
  }

  // floating icon over an important character's head
  addBeacon(a) {
    const C = a.data, cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    const [glyph, col] = C.stranger ? ['?', '#ff4a3a'] : C.sells === 'drugs' ? ['✺', '#d28cff'] : C.sells === 'guns' ? ['$', '#ff7a2f'] : C.sells === 'beer' ? ['🍺', '#7dff9b'] : ['!', '#ffd23a'];
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill();
    x.lineWidth = 7; x.strokeStyle = col; x.stroke();
    x.fillStyle = col; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glyph, 64, 68);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true, fog: false }));
    s.scale.setScalar(0.75); s.renderOrder = 10; this.scene.add(s);
    a.beacon = s;
  }
  updateBeacons() {
    for (const a of this.actors) if (a.beacon) {
      const D = a.data, nx = D.missions ? this.nextMission() : null;
      const done = D.stranger ? this.side?.strangers?.[D.stranger]?.done : D.missions ? !(D.missions.includes(nx) || (D.mission && !this.done[D.mission])) && !D.sells : D.mission && this.done[D.mission];
      a.beacon.visible = !a.dead && !done && !this.modal && !this.interior;
      a.beacon.position.set(a.x, a.y + 2.55 * a.h.scale + Math.sin(this.time * 3 + a.x) * 0.1, a.z);
      const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
      a.beacon.scale.setScalar(0.6 + Math.min(1.2, d * 0.03));
    }
  }

  spawnEnemy(x, z, weapon = 'pistol', opts = {}) {
    const a = new Actor(this, look(opts.brute ? 'brute' : 'enemy', R), { x, z, team: 'enemy', weapon, hp: opts.hp || (opts.brute ? 260 : 80) });
    a.brain = shooterBrain; a.sight = 20; a.prefer = 6 + R() * 6; a.inaccuracy = 3;
    a.cool = 1 + R(); a.speedMul = 0.95 + R() * 0.2;
    Object.assign(a, opts.extra || {});
    this.actors.push(a); return a;
  }

  spawnPolice(n) {
    const p = this.player;
    for (let i = 0; i < n; i++) {
      // pick a road point 35-50m away, out of sight if possible
      let x = 0, z = 0;
      for (let tries = 0; tries < 12; tries++) {
        const ang = R() * 6.28, d = 35 + R() * 15;
        x = p.x + Math.cos(ang) * d; z = p.z + Math.sin(ang) * d;
        const gx = Math.round(x / PITCH - 0.5) * PITCH + PITCH / 2; // snap to nearest road line
        if (R() < 0.5) x = Math.max(-HALF, Math.min(HALF, gx)); else z = Math.max(-HALF, Math.min(HALF, Math.round(z / PITCH - 0.5) * PITCH + PITCH / 2));
        if (raycastWalls(this.city, p.x, p.z, x, z) < 1) break;
      }
      const swat = this.wanted >= 3 && R() < 0.5;
      const a = new Actor(this, look(swat ? 'swat' : 'police', R), { x, z, team: 'police', weapon: this.wanted >= 4 ? 'rifle' : swat ? 'smg' : 'pistol', hp: swat ? 140 : 90 });
      a.brain = shooterBrain; a.alert = true; a.sight = 30; a.prefer = 7 + R() * 5; a.inaccuracy = 2.2; a.lastSeen = new THREE.Vector2(p.x, p.z);
      a.speedMul = 1.1; a.cool = 1.5 + R();
      a.pickTarget = () => (this.wanted > 0 ? this.player : null);
      this.actors.push(a);
    }
  }

  makePlayer() {
    const C = this.city, s = C.landmarks.spawn;
    if (this.player && this.actors.includes(this.player)) this.removeActor(this.player); // never leave an old, brainless Alex behind
    const p = this.player = new Actor(this, look('alex', R, OUTFITS[this.outfitName] || {}), { x: s.x, z: s.z, team: 'player', name: '', hp: 200 });
    p.aimYaw = Math.PI; p.h.legsYaw = Math.PI; p.radius = 0.4;
    this.actors.push(p);
  }

  // ---------------------------------------------------------------- input
  bindInput() {
    addEventListener('keydown', (e) => {
      if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) return;
      this.keys[e.code] = true;
      this.audio.init();
      if (this.state === 'cinema') { if (['Space', 'Escape', 'Enter'].includes(e.code)) this.cine?.skip(); return; }
      if (this.state !== 'play') return;
      if (e.code === 'Escape') { if (this.modal) this.closeModal(); else this.togglePause(); }
      if (e.code === 'KeyM' && !this.paused && (!this.modal || this.modal === 'map')) { if (this.modal === 'map') this.closeModal(); else { this.modal = 'map'; this.ui.openMap(); } return; }
      if (this.paused || this.modal) return;
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'KeyR') this.reload();
      if (e.code === 'KeyQ') this.switchTo(this.lastWeapon);
      if (e.code === 'KeyP') this.openCheats();
      if (/^Digit[1-9]$/.test(e.code)) { const owned = ORDER.filter((k) => this.inv[k]); const k = owned[+e.code.slice(5) - 1]; if (k) this.switchTo(k); }
    });
    addEventListener('keyup', (e) => (this.keys[e.code] = false));
    const cv = $('view');
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX / innerWidth * 2 - 1; this.mouse.y = -(e.clientY / innerHeight) * 2 + 1; });
    cv.addEventListener('mousedown', (e) => { this.audio.init(); if (e.button === 0) this.mouse.down = true; if (e.button === 2) this.mouse.right = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; if (e.button === 2) this.mouse.right = false; this.semiLatch = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { if (this.state !== 'play' || this.modal) return; this.camYawTarget += e.deltaY * 0.0025; this.camManualT = this.time; }, { passive: true });
    addEventListener('blur', () => { this.keys = {}; this.mouse.down = false; });

    // menus
    $('menuList').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; this.audio.init(); this.audio.ui(); this.menuAct(b.dataset.act, b); });
    addEventListener('beforeunload', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    $('enterCity').onclick = () => { this.audio.ui(); $('story').classList.add('hidden'); this.startPlay(); };
    $('resume').onclick = () => this.togglePause();
    $('quit').onclick = () => this.toMainMenu();
    const vm = $('volMaster'), vmu = $('volMusic'), ob = $('optBlood'), oq = $('optQuality');
    vm.value = this.settings.vol; vmu.value = this.settings.music; ob.value = this.settings.blood; oq.value = this.settings.quality;
    vm.oninput = vmu.oninput = ob.onchange = oq.onchange = () => { this.settings = { vol: +vm.value, music: +vmu.value, blood: +ob.value, quality: +oq.value }; this.applySettings(); };
  }
  applySettings() {
    localStorage.setItem('reclip.settings', JSON.stringify(this.settings));
    this.audio.setVolumes(this.settings.vol, this.settings.music);
    if (this.fx) this.fx.blood = this.settings.blood;
    this.view.setQuality(this.settings.quality);
  }

  // ---------------------------------------------------------------- menus / flow
  showMenu() {
    this.state = 'menu';
    $('menu').classList.remove('hidden');
    this.menuCam = 0; this.confirm = null;
    this.renderMenu();
  }
  // two pages: pick one of three profiles, then that profile's menu
  renderMenu() {
    const list = $('menuList'), head = $('menuHead');
    if (this.slot == null) {
      head.textContent = 'SELECT PROFILE';
      list.innerHTML = [...Array(SLOTS)].map((_, i) => {
        const d = readSlot(i), t = describe(d), sure = this.confirm === 'del:' + i;
        return `<div class="prow"><button class="btn prof${d ? '' : ' empty'}" data-act="slot:${i}"><span class="pn">PROFILE ${i + 1}</span><span class="pt">${t.title}</span><span class="ps">${t.sub}</span></button>`
          + (d ? `<button class="btn del${sure ? ' sure' : ''}" data-act="del:${i}" title="Delete this profile">${sure ? 'DELETE?' : '✕'}</button>` : '') + '</div>';
      }).join('');
      return;
    }
    const d = readSlot(this.slot), t = describe(d);
    head.textContent = `PROFILE ${this.slot + 1}` + (d ? ' · ' + t.title : '');
    const B = (act, label, warn) => `<button class="btn${warn ? ' warn' : ''}" data-act="${act}">${label}</button>`;
    const over = (act) => this.confirm === act;
    list.innerHTML = (d ? B('continue', 'CONTINUE') : '')
      + B('story', over('story') ? 'OVERWRITE THIS PROFILE?' : d ? 'NEW STORY' : 'STORY', over('story'))
      + B('free', over('free') ? 'OVERWRITE THIS PROFILE?' : 'FREE ROAM', over('free'))
      + B('settings', 'SETTINGS') + B('controls', 'CONTROLS') + B('profiles', 'CHANGE PROFILE');
  }
  menuAct(act, el) {
    const has = this.slot != null && !!readSlot(this.slot);
    if (act.startsWith('slot:')) { this.slot = +act.slice(5); this.confirm = null; return this.renderMenu(); }
    if (act.startsWith('del:')) { if (this.confirm === act) { clearSlot(+act.slice(4)); this.confirm = null; } else this.confirm = act; return this.renderMenu(); }
    if (act === 'profiles') { if (this.started) this.save(); this.slot = null; this.confirm = null; return this.renderMenu(); }
    // a new game over a saved one asks first
    if ((act === 'story' || act === 'free') && has && this.confirm !== act) { this.confirm = act; return this.renderMenu(); }
    if (act === 'story' || act === 'free' || act === 'continue') {
      // the world already ran this session (or for another profile): start from a clean page
      if (this.started && !(act === 'continue' && this.slot === this.playSlot)) { sessionStorage.setItem('reclip.autostart', JSON.stringify({ slot: this.slot, act })); this.save(); location.reload(); return; }
      if (act === 'continue' && this.started) return this.resumePlay();
      if (act !== 'continue') clearSlot(this.slot);
      this.playSlot = this.slot;
    }
    if (act === 'continue') { $('menu').classList.add('hidden'); this.startPlay(readSlot(this.slot)); }
    if (act === 'story') this.playIntro();
    if (act === 'free') { $('menu').classList.add('hidden'); this.freeRoam = true; this.startPlay(); }
    if (act === 'settings') { $('menu').classList.add('hidden'); this.state = 'play-paused-menu'; $('pause').classList.remove('hidden'); $('quit').style.display = 'none'; $('resume').onclick = () => { $('pause').classList.add('hidden'); $('quit').style.display = ''; this.showMenu(); $('resume').onclick = () => this.togglePause(); }; }
    if (act === 'controls') this.ui ? this.ui.toast('WASD MOVE · MOUSE AIM · CLICK FIRE · SHIFT SPRINT\nSCROLL or - / = TURN CAMERA · 1-9 / Q WEAPONS\nR RELOAD · E TALK · P CHEATS', '#ffffff', 4500) : 0;
  }
  save() {
    if (!this.started || this.playSlot == null || this.state === 'cinema') return;
    const d = snapshot(this); if (d) writeSlot(this.playSlot, d);
  }
  // pause menu -> MAIN MENU: save, step out of any room, and show the office menu without reloading
  toMainMenu() {
    if (this.state === 'play-paused-menu') return;
    this.save();
    if (this.interior && this.interior !== this.office) { const b = this.interiors.back, p = this.player; this.interiors.exit(true); if (b && p) { p.x = b.x; p.z = b.z + 3; } }
    this.closeModal();
    this.paused = false; this.audio.ctx?.resume(); this.audio.siren(false);
    for (const id of ['pause', 'hud', 'prompt']) $(id).classList.add('hidden');
    $('fade').style.transition = 'none'; $('fade').style.opacity = 1; setTimeout(() => { $('fade').style.transition = 'opacity .6s'; $('fade').style.opacity = 0; }, 60);
    if (this.office.built) this.office.reset();
    this.audio.stopMusic(0.4);
    this._menuT = 0; this.showMenu();
    setTimeout(() => { if (this.state === 'menu') this.audio.stopMusic(0.3); }, 900); // leaving a room restarts the city music
  }
  resumePlay() {
    $('menu').classList.add('hidden');
    this.office.root.visible = false; this.interior = null; this.city.root.visible = true;
    this.camera.near = 0.3; this.camera.up.set(0, 1, 0); this.camera.fov = 38; this.camera.updateProjectionMatrix();
    this.state = 'play'; $('hud').classList.remove('hidden');
    this.audio.startMusic('city');
    $('fade').style.opacity = 1; setTimeout(() => ($('fade').style.opacity = 0), 50);
  }
  storyIntro() {
    const st = $('story'); st.classList.remove('hidden');
    const ps = st.querySelectorAll('p'); ps.forEach((p) => p.classList.remove('in'));
    ps.forEach((p, i) => setTimeout(() => p.classList.add('in'), 500 + i * 2200));
    this.audio.startMusic('combat');
  }
  startPlay(save) {
    // leave the office set behind: back to the city with the game camera
    this.office.root.visible = false; this.interior = null; this.city.root.visible = true;
    this.camera.near = 0.3; this.camera.up.set(0, 1, 0); this.camera.fov = 38; this.camera.updateProjectionMatrix();
    if (save) { this.outfitName = save.outfit === 'DEFAULT' ? undefined : save.outfit; this.freeRoam = !!save.freeRoam; }
    this.makePlayer();
    this.clock = 16.5 * 60; this.playT = 0; this.started = true; this.autoSaveT = 0;
    if (save) {
      const p = this.player;
      this.done = { ...save.done }; this.money = save.money ?? 100; this.clock = save.clock ?? this.clock; this.playT = save.playT || 0; this.eddieFree = save.eddieFree ?? true;
      this.inv = save.inv && save.inv.fists ? save.inv : { fists: {} };
      p.x = save.x ?? p.x; p.z = save.z ?? p.z; p.y = this.city.groundAt(p.x, p.z); p.hp = Math.min(p.maxHp || 200, save.hp || 200);
      p.weapon = 'fists'; if (save.weapon && save.weapon !== 'fists') this.switchTo(save.weapon);
    } else if (this.freeRoam) { this.giveWeapon('pistol'); this.switchTo('pistol'); this.money = 500; }
    this.sideMgr.load(save?.side);
    this.state = 'play';
    $('hud').classList.remove('hidden');
    this.audio.startMusic('city');
    if (save?.mission && !this.done[save.mission]) { this.activeMission = { id: save.mission }; if (save.mission === 'weapon_hunt') this.weaponHunt(); else this.missionMarker(save.mission); }
    else this.pointToNext();
    this.save();
    this.help('Look for the <b>yellow blips</b> on your radar: those people have work. Press <kbd>M</kbd> for the full map.', 9);
    this.scatterPickups();
    $('fade').style.opacity = 1; setTimeout(() => ($('fade').style.opacity = 0), 50);
  }
  togglePause() {
    this.paused = !this.paused;
    $('pause').classList.toggle('hidden', !this.paused);
    if (this.paused) this.audio.ctx?.suspend(); else this.audio.ctx?.resume();
  }

  // ---------------------------------------------------------------- inventory
  giveWeapon(k, silent) {
    const W = WEAPONS[k];
    if (!this.inv[k]) this.inv[k] = W.melee ? {} : { mag: W.mag, res: W.start };
    else if (!W.melee) this.inv[k].res += W.start;
    if (!silent) { this.ui.feed('+ ' + W.name, '#ffd23a'); this.audio.reload(); }
  }
  switchTo(k) {
    if (!k || !this.inv[k] || this.player.weapon === k) return;
    if (this.fistsOnly && k !== 'fists') { this.help('Fists only in the cage.', 2); return; }
    this.lastWeapon = this.player.weapon;
    this.player.weapon = k; this.reloading = false; clearTimeout(this.reloadTimer);
    this.player.h.setWeapon(WEAPONS[k].model || null);
    this.player.cool = 0.25; this.audio.click(1500, 0.2);
  }
  reload() {
    const k = this.player.weapon, W = WEAPONS[k], s = this.inv[k];
    if (W.melee || this.reloading || s.mag >= W.mag || (s.res <= 0 && !this.infiniteAmmo)) return;
    this.reloading = true; this.audio.reload();
    this.reloadTimer = setTimeout(() => {
      const need = W.mag - s.mag, take = this.infiniteAmmo ? need : Math.min(need, s.res);
      s.mag += take; if (!this.infiniteAmmo) s.res -= take; this.reloading = false;
    }, W.reload * 1000);
  }

  // ---------------------------------------------------------------- combat world hooks
  hitStop(sec) { this.hitStopUntil = this.time + sec; }
  near(a, r) { const p = this.player; return !p || Math.hypot(a.x - p.x, a.z - p.z) < r; }
  shoot(src, from, yaw, dmg, range, pierce, knock) {
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const ex = from.x + dx * range, ez = from.z + dz * range;
    const tw = raycastWalls(this.city, from.x, from.z, ex, ez);
    let maxD = range * tw;
    const hits = [];
    // pop-up targets and the like (Sarge's range): the nearest live one along the shot stops it
    if (src === this.player && this.shootables.length) {
      let best = null, bd = maxD;
      for (const s of this.shootables) { if (!s.on) continue; const rx = s.x - from.x, rz = s.z - from.z, along = rx * dx + rz * dz; if (along < 0 || along > bd) continue; if (Math.abs(rx * dz - rz * dx) < s.r) { bd = along; best = s; } }
      if (best) { maxD = bd; best.onHit(); }
    }
    for (const a of this.actors) {
      if (a === src || a.dead) continue;
      if (src.team !== 'player' && a.team === src.team) continue;
      if (src.team === 'police' && a.team !== 'player') continue;
      if (src.team === 'ally' && a.team !== 'enemy') continue;
      if (a.team === 'ally' && src.team === 'player') continue;
      const rx = a.x - from.x, rz = a.z - from.z;
      const along = rx * dx + rz * dz; if (along < 0 || along > maxD) continue;
      const lat = Math.abs(rx * dz - rz * dx);
      if (lat < 0.42 * a.h.scale) hits.push([along, a]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    let n = 0, endD = maxD;
    for (const [d, a] of hits) {
      if (n >= pierce) break;
      // where it lands: head / torso / legs (Alex is spared most headshots)
      const r = Math.random(), wk = src.weapon;
      const headP = a === this.player ? 0.04 : wk === 'sniper' ? 0.35 : wk === 'pistol' || wk === 'rifle' ? 0.16 : 0.1;
      const zone = r < headP ? 'head' : r > 0.8 ? 'legs' : 'torso';
      const mul = zone === 'head' ? (a === this.player ? 1.4 : 2.6) : zone === 'legs' ? 0.65 : 1;
      a.damage(dmg * mul * (0.85 + Math.random() * 0.3) * (this.cheatOneHit && src === this.player ? 100 : 1), from.x, from.z, 'bullet', src, { zone, weapon: wk, dist: d });
      if (a.dead && knock > 1) { a.vx += dx * knock * 3; a.vz += dz * knock * 3; }
      n++; endD = d;
    }
    const end = new THREE.Vector3(from.x + dx * endD, from.y + (n ? 0 : -0.15), from.z + dz * endD);
    if (this.cheatBoom && src === this.player && (n || tw < 1)) this.blast(end.clone().setY(0.5), 2.8, 90, src);
    if (Math.random() < 0.7) this.fx.tracer(from, end);
    if (!n && tw < 1) { // wall impact
      this.fx.puffs.push(...[]);
      this.audio.click(2500 + Math.random() * 2000, 0.12, end.x, end.z);
    }
  }
  melee(src, W) {
    if (src.dead) return;
    const dx = Math.sin(src.aimYaw), dz = Math.cos(src.aimYaw);
    let hit = false;
    for (const a of this.actors) {
      if (a === src || a.dead) continue;
      if (src.team !== 'player' && (a.team === src.team || (src.team === 'police' && a.team !== 'player'))) continue;
      if (a.team === 'ally' && src.team === 'player') continue;
      const rx = a.x - src.x, rz = a.z - src.z, d = Math.hypot(rx, rz);
      if (d > W.range + a.radius) continue;
      if ((rx * dx + rz * dz) / (d || 1) < 0.35) continue;
      a.damage(W.dmg * (0.8 + Math.random() * 0.4), src.x, src.z, W.name === 'KNIFE' ? 'stab' : 'melee', src, { weapon: W.name === 'KNIFE' ? 'knife' : 'fists', zone: W.name === 'KNIFE' ? (Math.random() < 0.2 ? 'head' : 'torso') : undefined, dist: d });
      a.vx += dx * 3; a.vz += dz * 3;
      hit = true;
      if (src.team === 'player') break;
    }
    if (hit && src.team === 'player') this.fx.shake = Math.max(this.fx.shake, 0.25);
  }
  blast(p, radius, dmg, src) {
    this.fx.explode(p, radius);
    for (const a of this.actors) {
      if (a.dead) continue;
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d < radius) { const k = 1 - d / radius; a.damage(dmg * k * k + 10, p.x, p.z, 'blast', src, { dist: d, zone: 'torso' }); }
    }
    this.noise(p.x, p.z, 60, src);
    for (const c of this.city.cars) if (c.position.distanceTo(p) < radius * 0.8 && !c.userData.wrecked) { c.userData.wrecked = true; c.userData.paint.color.multiplyScalar(0.15); c.userData.paint.roughness = 0.9; c.rotation.z = (Math.random() - 0.5) * 0.3; }
  }
  noise(x, z, r, src) {
    for (const a of this.actors) {
      if (a.dead) continue;
      const d = Math.hypot(a.x - x, a.z - z); if (d > r) continue;
      if (a.team === 'civ') panic(a, x, z);
      if (a.team === 'enemy' && src && src.team === 'player') { a.alert = true; a.lastSeen = new THREE.Vector2(src.x, src.z); }
      if (a.team === 'police' && src === this.player && d < 25 && this.wanted < 1) this.addWanted(1);
    }
  }
  addWanted(n) {
    if (this.neverWanted) return;
    const before = this.wanted;
    this.wanted = Math.min(5, this.wanted + n); this.wantedT = 0;
    if (this.wanted > before) { this.ui.feed('WANTED LEVEL ' + this.wanted, '#ffd23a'); this.audio.siren(true); this.spawnPolice(1 + this.wanted); }
  }
  onDeath(a, killer, kind) {
    if (a === this.player) return this.playerDown(killer, kind);
    if (killer === this.player) this.sideMgr?.onKill(a);
    if (killer === this.player) {
      if (a.team === 'civ') this.addWanted(1);
      if (a.team === 'police') this.addWanted(2);
      if (a.team === 'enemy') {
        this.dropCash(a.x, a.z, 20 + Math.floor(Math.random() * 40));
        this.missionKill?.(a);
      }
    }
    // cleanup oldest bodies
    const bodies = this.actors.filter((x) => x.dead);
    if (bodies.length > 45) this.removeActor(bodies[0]);
  }
  removeActor(a) { this.scene.remove(a.h.object); const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); if (a.beacon) a.beacon.visible = false; }

  // what the death chart says killed Alex
  causeOf(killer, kind) {
    const how = { laser: 'Laser burns', blast: 'Blast injuries', melee: 'Blunt force trauma', stab: 'Stab wounds', bullet: 'Gunshot wounds' }[kind] || 'Massive injuries';
    const who = !killer || killer === this.player ? (killer ? 'Self-inflicted' : '') : killer.name ? killer.name : killer.team === 'enemy' ? 'Tribe Blue' : killer.team === 'police' ? 'Reclip City PD' : killer.team === 'civ' ? 'An angry local' : '';
    return how + (who ? ' · ' + who : '');
  }
  // the death screen runs, the world crawls in slow motion, then fade out, fn() puts things right, fade in
  dieThen(cause, sub, fn) {
    this.dying = true; this.ui.death(cause, sub);
    clearTimeout(this._dieT);
    this._dieT = setTimeout(() => {
      const f = $('fade'); f.style.transition = 'opacity .4s'; f.style.opacity = 1;
      setTimeout(() => { fn(); this.ui.hideDeath(); this.dying = false; this.view.grade.uHurt.value = 0; f.style.opacity = 0; }, 450);
    }, 3400);
  }
  // shared by every checkpoint: a fresh Alex at a fixed spot holding exactly the guns and ammo he had there
  respawnAt(x, z, inv, weapon, yaw = Math.PI) {
    this.inv = JSON.parse(JSON.stringify(inv)); this.reloading = false; clearTimeout(this.reloadTimer);
    this.makePlayer(); const p = this.player;
    p.x = x; p.z = z; p.y = this.city.groundAt(x, z); p.aimYaw = yaw; p.h.legsYaw = yaw; p.h.object.position.set(x, p.y, z);
    this.switchTo(this.inv[weapon] ? weapon : 'fists');
    this.camT = null;
  }
  // a checkpoint out on the streets during a job (hardcoded spots in each mission)
  fieldCheckpoint(x, z, label, onReset, yaw) {
    if (!this.activeMission) return;
    this.fieldCP = { x, z, label, onReset, yaw, mission: this.activeMission.id, inv: JSON.parse(JSON.stringify(this.inv)), weapon: this.player.weapon };
    if (label) this.ui.feed('Checkpoint · ' + label, '#7affaa');
  }
  playerDown(killer, kind) {
    const cause = this.causeOf(killer, kind);
    this.audio.siren(false);
    this.sideMgr?.onPlayerDown();
    if (this.interior?.onPlayerDown?.(cause)) return; // rooms put Alex back at their own checkpoints
    const cp = this.fieldCP;
    if (!this.interior && cp && this.activeMission?.id === cp.mission) {
      return this.dieThen(cause, 'Back to the checkpoint' + (cp.label ? ': <b>' + cp.label + '</b>' : '') + '\nGuns and ammo as you had them there', () => {
        this.wanted = 0; for (const a of this.actors.filter((x) => x.team === 'police')) this.removeActor(a);
        this.respawnAt(cp.x, cp.z, cp.inv, cp.weapon, cp.yaw);
        cp.onReset?.();
      });
    }
    const lost = Math.floor(this.money * 0.1); this.money -= lost;
    this.dieThen(cause, (this.interior ? 'Mission failed. Try again from the marker.\n' : '') + 'Hospital bill <b>-$' + lost + '</b>', () => {
      if (this.interior) { this.interiors.exit(true); this.fistsOnly = false; }
      const p = this.player, keepInv = this.inv, keepW = p.weapon;
      this.makePlayer(); this.inv = keepInv; this.player.weapon = 'fists'; this.switchTo(keepW);
      this.wanted = 0;
      for (const a of this.actors.filter((x) => x.team === 'police')) this.removeActor(a);
      this.afterInterior();
    });
  }

  // ---------------------------------------------------------------- pickups
  scatterPickups() {
    for (let i = 0; i < 26; i++) { const c = this.city.blockCenter(Math.floor(R() * 5), Math.floor(R() * 5)); const e = 20 + R() * 1.5, s = (R() - 0.5) * 36; const [x, z] = R() < 0.5 ? [c.x + s, c.y + (R() < 0.5 ? e : -e)] : [c.x + (R() < 0.5 ? e : -e), c.y + s]; this.addPickup(R() < 0.65 ? 'cash' : 'health', x, z, 25 + Math.floor(R() * 60)); }
  }
  dropCash(x, z, amount) { this.addPickup('cash', x + (Math.random() - 0.5), z + (Math.random() - 0.5), amount); }
  addPickup(kind, x, z, amount = 0, weapon = null) {
    const g = new THREE.Group();
    if (kind === 'cash') {
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.16), new THREE.MeshStandardMaterial({ color: 0x5d8a4a, roughness: 0.7, emissive: 0x1a4a12, emissiveIntensity: 0.6 }));
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.105, 0.165), new THREE.MeshStandardMaterial({ color: 0xd8c080, roughness: 0.5 }));
      g.add(bill, band);
    } else if (kind === 'health') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.26), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4 }));
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.265), new THREE.MeshStandardMaterial({ color: 0xcc0000, emissive: 0x880000 }));
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.265), c1.material); g.add(box, c1, c2);
    } else if (kind === 'weapon') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.7), new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.8 }));
      crate.position.y = -0.3; g.add(crate);
      const w = makeWeapon(WEAPONS[weapon].model); w.rotation.y = Math.PI / 2; w.position.y = 0.05; g.add(w);
    }
    g.children.forEach((m) => (m.castShadow = true));
    if (!this._glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); this._glowTex = new THREE.CanvasTexture(c); }
    const gc = new THREE.Color(kind === 'cash' ? 0x44ff77 : kind === 'health' ? 0xff4444 : 0xffc23a).multiplyScalar(1.6);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTex, color: gc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    glow.scale.setScalar(kind === 'weapon' ? 1.6 : 0.75); glow.material.opacity = 0.35; g.add(glow);
    g.position.set(x, 0.8, z); this.scene.add(g);
    const pk = { kind, x, z, amount, weapon, g, alive: true, t: Math.random() * 6 };
    this.pickups.push(pk); return pk;
  }
  updatePickups(dt) {
    const p = this.player;
    for (const pk of this.pickups) {
      if (!pk.alive) continue;
      pk.t += dt; pk.g.rotation.y += dt * 1.6; pk.g.position.y = (pk.kind === 'weapon' ? 0.75 : 0.55) + Math.sin(pk.t * 2.4) * 0.08;
      if (Math.hypot(pk.x - p.x, pk.z - p.z) < 1.1) {
        if (pk.kind === 'health' && p.hp >= p.maxHp) continue;
        pk.alive = false; this.scene.remove(pk.g);
        if (pk.kind === 'cash') { this.money += pk.amount; this.audio.cash(); this.ui.floatText('+$' + pk.amount, pk.x, 1.8, pk.z); }
        if (pk.kind === 'health') { p.hp = Math.min(p.maxHp, p.hp + 60); this.audio.heal(); this.ui.floatText('+HEALTH', pk.x, 1.8, pk.z, '#ff8a8a'); }
        if (pk.kind === 'weapon') { this.giveWeapon(pk.weapon); this.switchTo(pk.weapon); pk.onTake?.(); }
      }
    }
    this.pickups = this.pickups.filter((q) => q.alive);
  }

  // ---------------------------------------------------------------- dialog
  nearestTalker() {
    const p = this.player; let best = null, bd = 3.0;
    for (const a of this.actors) { if (a.dead || a.team !== 'civ' || a === p) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd && (a.name || true)) { bd = d; best = a; } }
    return best;
  }
  interact() {
    if (this.modal) return;
    const s = this.interior?.spotNear?.(); if (s) return s.act();
    const a = this.nearestTalker(); if (a && (a.data || !this.nearDoor)) return this.talk(a); // a passer-by never blocks a door
    if (this.nearDoor?.locked) { this.audio.dry(); return this.ui.feed('Locked. Residents only.', '#c8c8c8'); }
    if (this.nearDoor) this.interiors.enter(this.nearDoor.room);
  }
  // Club Neon is open all night: walk up to the door any time. Alex's building, once it's his.
  doorNear() {
    if (this.interior || !this.player) return null; const L = this.city.landmarks.club;
    const apt = this.sideMgr?.doorNear(); if (apt) return apt;
    return L && Math.hypot(this.player.x - L.door.x, this.player.z - L.door.z) < 2.6 && this.activeMission?.id !== 'nightclub' ? { room: 'club', name: 'Club Neon' } : null;
  }
  outfitList() { return [...BASE_WARDROBE, ...(this.done.street_racing ? ['RACER'] : []), ...(this.side?.outfits || []), ...(this.nextMission() ? [] : ['TUXEDO'])].filter((k, i, A) => A.indexOf(k) === i && OUTFITS[k]); }
  // what Reclip 6 is saying, by how far Alex has got
  newsLines() {
    const d = this.done, S = this.side || {}, L = [];
    if (!d.weapon_hunt) L.push('Masked gang "Tribe Blue" blamed for wave of armed robberies across Reclip', 'Halcyon Data shooting: police seek witnesses');
    if (d.hotel_assault) L.push('Grand Meridian gun battle leaves Tribe Blue cell wiped out', 'Hotel guests describe "one man against an army"');
    if (d.warehouse_fight) L.push('Police find illegal arms stockpile at Warehouse 7');
    if (d.fight_club) L.push('Underground fight ring busted after champion falls');
    if (d.basement_mission) L.push('Enforcer known as "the Hammer" found dead in the Underpass');
    if (d.laser_dodge) L.push('Vectra Systems breach: classified files recovered');
    if (d.core_defense) L.push('Shootout at Vectra: lone gunman holds off masked attackers');
    if (d.precinct_siege) L.push('Precinct 9 survives night-long siege');
    if (d.lieutenants) L.push('Three Tribe Blue lieutenants dead in a single night');
    if (d.club_siege) L.push('Club Neon reopens after hostage drama');
    if (d.blue_monday) L.push('BLUE MONDAY: war in the plaza leaves Tribe Blue broken');
    if (d.tower_assault) L.push('Councilman Harlan Voss dead in Voss Tower; files link him to Tribe Blue', 'Mayor: "Reclip is ours again"');
    if (S.rampages?.length) L.push(`Police baffled by ${S.rampages.length} "rampage" massacres of gang members`);
    if (S.bounties) L.push(`Precinct 9 quietly closes ${S.bounties} wanted cases`);
    if (S.strangers?.edna?.done) L.push('Local cat returned home safe. Owner "over the moon"');
    if (S.strangers?.carl?.done) L.push('Mystery cameras torn down across the city');
    L.push('Weather: rain later, clearing by morning', 'Southside circuit races "out of control", say residents');
    return L.slice(-7);
  }
  // swap the dialog's line and buttons without closing it (follow-up questions)
  say(a, line, opts) {
    if (this.modal !== 'dialog') return;
    this.typeLine(line);
    const box = $('dlgOpts'); box.innerHTML = '';
    for (const [label, fn] of opts) { const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = label; b.onclick = () => { this.audio.ui(1200); fn(); }; box.appendChild(b); }
  }
  help(html, sec = 6) { this.helpText = html; this.helpUntil = this.time + sec; }
  talk(a) {
    const C = a.data || { name: 'Passer-by', line: this.randomStreetLine(a) };
    this.modal = 'dialog'; a.talking = true; this.talker = a;
    $('dialog').classList.remove('hidden');
    $('dlgName').textContent = (C.name || 'PASSER-BY').toUpperCase();
    this.ui.portraitFor(a);
    let line = C.line;
    const opts = [];
    const custom = a.room ? this.interiors.talk(a, C) : this.storyTalk?.(a, C) || this.sideMgr?.talk(a, C);
    if (custom) { line = custom.line; opts.push(...custom.opts); }
    else if (C.mission && MISSIONS[C.mission].soon && !this.done[C.mission]) {
      line += '\n\n(This job isn\'t ready yet. Come back after the next update.)'; opts.push(['ALRIGHT', () => this.closeModal()]);
    } else if (C.mission && this.done[C.mission]) {
      line = ['We\'re square. You did good out there.', 'Word travels fast. Tribe Blue know your name now.', 'Thanks again. I owe you one.'][STORY.indexOf(C.mission) % 3]; opts.push(['SEE YOU', () => this.closeModal()]);
    } else if (C.mission && !this.done[C.mission] && this.activeMission?.id !== C.mission) {
      if (this.activeMission) line += '\n\n(You\'re already on a job. Accepting this drops it.)';
      opts.push(['ACCEPT', () => { this.closeModal(); if (this.activeMission) this.abandonMission(); this.startMission(C.mission, a); }]);
      opts.push(['DECLINE', () => this.closeModal()]);
    } else if (C.mission && this.activeMission?.id === C.mission) {
      line = 'What are you waiting for? Get moving.'; opts.push(['CONTINUE', () => this.closeModal()]);
    } else if (C.sells === 'drugs') {
      if (this.drug) line = EDDIE_HIGH;
      const buy = (kind, price) => () => { if (price === 0 || this.pay(price)) { if (price === 0) this.eddieFree = false; this.takeDrug(kind); this.closeModal(); } };
      if (this.eddieFree) opts.push(['FIRST TASTE (FREE)', buy('pills', 0)]);
      opts.push(['CANDY PILLS · $50', buy('pills', 50)]);
      opts.push(['ROCKET POWDER · $120', buy('powder', 120)]);
      opts.push(['MAGIC MUSHROOMS · $80', buy('shrooms', 80)]);
      opts.push(['MYSTERY VIAL · $200', buy('vial', 200)]);
      opts.push(['NO THANKS', () => this.closeModal()]);
    } else if (C.sells === 'guns') {
      opts.push(['BROWSE', () => this.openShop()]); opts.push(['LEAVE', () => this.closeModal()]);
    } else if (C.sells === 'beer') {
      opts.push(['BEER · $10', () => { if (this.pay(10)) { this.drink(); this.closeModal(); } }]); opts.push(['NO', () => this.closeModal()]);
    } else opts.push(['CONTINUE', () => this.closeModal()]);
    this.typeLine(line);
    const box = $('dlgOpts'); box.innerHTML = '';
    for (const [label, fn] of opts) { const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = label; b.onclick = () => { this.audio.ui(1200); fn(); }; box.appendChild(b); }
    this.audio.ui(700);
  }
  randomStreetLine(a) {
    const L = ["Keep your head down out here.", "You hear those sirens last night? Tribe Blue again.", "I'm not looking for trouble, man.", "Stay away from the warehouse district after dark.", "Got any change? ...No? Alright."];
    if (this.weather?.raining) L.push('Ugh, this rain. Should pass soon though.', 'Forgot my umbrella. Of course.');
    else if ((this.dayK || 0) > 0.5) L.push('Nice day out. Shame about all the gunfire.', 'Sun\'s out and Tribe Blue still won\'t quit.');
    else L.push('City looks pretty at night. Dangerous, but pretty.', 'Shouldn\'t be out this late with Tribe Blue around.');
    return L[Math.floor(Math.random() * L.length)];
  }
  typeLine(text) {
    const el = $('dlgText'); el.textContent = ''; let i = 0; this.typing = true;
    clearInterval(this._typeI);
    this._typeI = setInterval(() => { i += 2; el.textContent = text.slice(0, i); if (i % 6 === 0) this.audio.click(900 + Math.random() * 300, 0.03); if (i >= text.length) { clearInterval(this._typeI); this.typing = false; } }, 22);
  }
  closeModal() {
    for (const id of ['dialog', 'shop', 'cheats', 'bigmap']) $(id).classList.add('hidden');
    if (this.talker) { this.talker.talking = false; this.talker = null; }
    this.modal = null; this.typing = false; clearInterval(this._typeI);
  }
  pay(n) { if (this.infiniteMoney) return true; if (this.money < n) { this.ui.feed('Not enough cash', '#ff7a7a'); this.audio.dry(); return false; } this.money -= n; this.audio.cash(); return true; }

  openShop() {
    $('dialog').classList.add('hidden'); this.modal = 'shop';
    const panel = $('shopPanel');
    panel.innerHTML = `<h3>JOE'S GUNS</h3>` + SHOP.map((s) => `<div class="row"><div><div style="font-weight:700;letter-spacing:.1em">${s.name}${this.inv[s.id] ? ' <span style="color:#7dff9b;font-size:11px">OWNED</span>' : ''}</div><div class="hint">${s.desc}</div></div><button class="btn ghost" data-buy="${s.id}">$${s.price}</button></div>`).join('') + `<div style="margin-top:14px" class="hint">Cash: $${this.money}</div><div style="margin-top:12px"><button class="btn ghost" id="shopClose">DONE</button></div>`;
    $('shop').classList.remove('hidden');
    panel.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => {
      const it = SHOP.find((s) => s.id === b.dataset.buy);
      if (!this.pay(it.price)) return;
      if (it.id === 'ammo') { for (const k of ORDER) if (this.inv[k] && !WEAPONS[k].melee) this.inv[k].res = Math.max(this.inv[k].res, WEAPONS[k].start * 2); this.ui.feed('Ammo restocked', '#ffd23a'); }
      else { this.giveWeapon(it.id); this.switchTo(it.id); }
      this.openShop();
    });
    $('shopClose').onclick = () => this.closeModal();
  }

  openCheats() {
    this.modal = 'cheats';
    const list = [
      ['Infinite Health', () => { this.player.god = !this.player.god; return this.player.god; }, () => this.player.god],
      ['All Weapons', () => { for (const k of ORDER) this.giveWeapon(k, true); this.ui.feed('All weapons', '#ffd23a'); }],
      ['Infinite Ammo', () => (this.infiniteAmmo = !this.infiniteAmmo), () => this.infiniteAmmo],
      ['Kill All Enemies', () => { for (const a of this.actors) if (a.team === 'enemy' && !a.dead) a.damage(9999, a.x, a.z - 1, 'bullet', this.player); }],
      ['Full Heal', () => (this.player.hp = this.player.maxHp)],
      ['Give Money (+$1000)', () => (this.money += 1000)],
      ['Infinite Money', () => (this.infiniteMoney = !this.infiniteMoney), () => this.infiniteMoney],
      ['Clear Wanted Level', () => { this.wanted = 0; this.audio.siren(false); }],
      ['One-Hit Kills', () => (this.cheatOneHit = !this.cheatOneHit), () => this.cheatOneHit],
      ['Explosive Bullets', () => (this.cheatBoom = !this.cheatBoom), () => this.cheatBoom],
      ['Maximum Gore', () => (this.cheatGore = !this.cheatGore), () => this.cheatGore],
      ['Low Gravity Gore', () => (this.fx.gravity = this.fx.gravity === 6 ? 22 : 6, this.fx.gravity === 6), () => this.fx.gravity === 6],
      ['Big Head Mode', () => (this.cheatBigHeads = !this.cheatBigHeads), () => this.cheatBigHeads],
      ['Slow Motion', () => (this.cheatSlow = !this.cheatSlow), () => this.cheatSlow],
      ['Super Speed', () => (this.cheatSpeed = !this.cheatSpeed), () => this.cheatSpeed],
      ['Never Wanted', () => { this.neverWanted = !this.neverWanted; if (this.neverWanted) { this.wanted = 0; this.audio.siren(false); } return this.neverWanted; }, () => this.neverWanted],
      ['Raise Wanted Level', () => this.addWanted(1)],
      ['Spawn Tribe Blue Squad', () => { const p = this.player; for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; const e = this.spawnEnemy(p.x + Math.cos(a) * 14, p.z + Math.sin(a) * 14, ['pistol', 'smg', 'rifle', 'fists', 'shotgun'][i]); e.alert = true; e.lastSeen = new THREE.Vector2(p.x, p.z); } this.ui.feed('Tribe Blue incoming', '#3a7bff'); }],
      ['Teleport: Next Landmark', () => this.cheatTeleport()],
      ['Skip Time +3 Hours', () => (this.clock += 180)],
      ['Toggle Rain', () => this.weather?.toggle(), () => this.weather?.raining],
      ['Change Outfit', () => this.cycleOutfit(), () => this.outfitName || 'DEFAULT'],
      ['Drug: Candy Pills', () => this.takeDrug('pills')],
      ['Drug: Rocket Powder', () => this.takeDrug('powder')],
      ['Drug: Magic Mushrooms', () => this.takeDrug('shrooms')],
      ['Drug: Mystery Vial', () => this.takeDrug('vial')],
      ['Sober Up', () => { if (this.drug) this.drug.t = Math.max(this.drug.t, this.drug.dur - 3); this.drunkT = 0; this.drunk = 0; }],
    ];
    const panel = $('cheatPanel');
    const render = () => {
      panel.innerHTML = '<h3>CHEAT CONSOLE</h3><div class="cheatgrid">' + list.map(([n, , st], i) => `<div class="row">${n}<button class="btn ghost ${st && st() === true ? 'on' : ''}" data-c="${i}">${st ? (typeof st() === 'string' ? st() : st() ? 'ON' : 'OFF') : 'DO IT'}</button></div>`).join('') + '</div><div style="margin-top:12px"><button class="btn ghost" id="cheatClose">CLOSE (P)</button></div>';
      panel.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { list[+b.dataset.c][1](); this.audio.ui(1400); render(); });
      $('cheatClose').onclick = () => this.closeModal();
    };
    render(); $('cheats').classList.remove('hidden');
    const close = (e) => { if (e.code === 'KeyP' && this.modal === 'cheats') { this.closeModal(); removeEventListener('keydown', close); } };
    setTimeout(() => addEventListener('keydown', close), 0);
  }
  cheatTeleport() {
    const L = this.city.landmarks, keys = ['hotel', 'club', 'gunshop', 'police', 'tech', 'fightclub', 'warehouse', 'basement', 'garage'].filter((k) => L[k]);
    this.tpI = ((this.tpI ?? -1) + 1) % keys.length; const d = L[keys[this.tpI]].door;
    this.player.x = d.x; this.player.z = d.z; this.camT = null; this.closeModal();
    this.ui.toast((L[keys[this.tpI]].name || keys[this.tpI]).toUpperCase(), '#33e6ff', 1800);
  }
  cycleOutfit() {
    if (this.fistsOnly) return;
    const i = CHEAT_OUTFITS.indexOf(this.outfitName || 'DEFAULT');
    this.outfitName = CHEAT_OUTFITS[(i + 1) % CHEAT_OUTFITS.length]; this.setOutfit(this.outfitName);
    this.ui.feed('Outfit: ' + this.outfitName.toLowerCase(), '#f0c23a');
  }
  // temp = don't remember it (fight club strip-down)
  setOutfit(name, temp) {
    if (!temp && name !== 'SHIRTLESS') this.outfitName = name;
    const p = this.player, old = p.h;
    const fresh = new Actor(this, look('alex', R, OUTFITS[name] || {}), { x: p.x, z: p.z, team: 'player', hp: p.maxHp });
    this.scene.remove(fresh.h.object); this.scene.remove(old.object);
    const fi = this.actors.indexOf(fresh); if (fi >= 0) this.actors.splice(fi, 1); // never splice(-1): that deleted whoever was last in the list
    p.h = fresh.h; this.scene.add(p.h.object); p.h.setWeapon(WEAPONS[p.weapon].model || null);
    p.h.legsYaw = old.legsYaw;
    this.ui.portraitCache.delete(p);
  }

  // ---------------------------------------------------------------- vices
  // Shady Eddie's merchandise. Each kind drives its own mix of screen + world + gameplay effects.
  takeDrug(kind = 'pills') {
    if (typeof kind === 'number') kind = 'pills';
    const DUR = { pills: 45, powder: 45, shrooms: 45, vial: 45 }; // every trip wears off after 45 s
    const stack = this.drug && this.drug.kind === kind ? Math.min(2, this.drug.stack + 0.5) : 1;
    this.drug = { kind, t: 0, dur: DUR[kind], stack };
    this.audio.trip(); this.audio.setTrip?.(kind);
    const msg = { pills: 'CANDY FLIP', powder: 'ROCKET FUEL', shrooms: 'THE WORLD IS MELTING', vial: '???' }[kind];
    this.ui.toast(msg, ['#ff5ad8', '#ff4040', '#7dff9b', '#ffd23a'][['pills', 'powder', 'shrooms', 'vial'].indexOf(kind)], 2400);
  }
  updateDrug(dt) {
    const T = { trip: 0, kaleido: 0, melt: 0, neon: 0, invert: 0, tunnel: 0, swirl: 0, trail: 0, heads: 0, speed: 1, eyes: 0, breathe: 0 };
    const d = this.drug;
    if (d) {
      d.t += dt;
      const k = Math.min(1, d.t / 6) * Math.min(1, (d.dur - d.t) / 10) * d.stack; // come up, come down
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.7);
      const kind = d.kind === 'vial' ? ['pills', 'powder', 'shrooms'][Math.floor(d.t / 9) % 3] : d.kind;
      if (kind === 'pills') Object.assign(T, { trip: 0.9 * k, kaleido: 0.6 * k * pulse, neon: 0.55 * k, trail: 0.9 * k, heads: k });
      if (kind === 'powder') { const crash = d.t > d.dur * 0.75; Object.assign(T, crash ? { trip: 0.15 * k, tunnel: 0.3 * k, speed: 0.75 } : { trip: 0.25 * k, tunnel: k, speed: 1 + 0.55 * Math.min(1, k), trail: 0.5 * k }); }
      if (kind === 'shrooms') Object.assign(T, { trip: 0.6 * k, melt: 0.9 * k, swirl: 0.7 * k, trail: 0.7 * k, eyes: k, breathe: k });
      if (d.kind === 'vial') { for (const key of ['trip', 'kaleido', 'melt', 'neon', 'swirl', 'trail', 'heads', 'eyes', 'breathe']) T[key] = Math.max(T[key], 0.45 * k); T.invert = Math.sin(this.time * 1.7) > 0.93 ? k : 0; }
      if (d.t >= d.dur) {
        if (d.kind === 'vial' && Math.random() < 0.4) this.blackout();
        this.drug = null; this.audio.setTrip?.(null);
      }
    }
    const S = this.fxs || (this.fxs = { ...T });
    for (const key in T) S[key] += (T[key] - S[key]) * Math.min(1, dt * (key === 'invert' ? 12 : 0.8));
    const G = this.view.grade;
    G.uTrip.value = this.trip = S.trip; G.uKaleido.value = S.kaleido; G.uMelt.value = S.melt; G.uNeon.value = S.neon; G.uInvert.value = S.invert; G.uTunnel.value = S.tunnel; G.uSwirl.value = S.swirl;
    this.view.trail.enabled = S.trail > 0.02; this.view.trail.mat.uniforms.uDamp.value = 0.55 + 0.38 * Math.min(1, S.trail); this.view.trail.mat.uniforms.uTime.value = this.time; this.view.trail.mat.uniforms.uZoom.value = S.swirl + S.kaleido;
    this.drugSpeed = S.speed;
    // giant bobbing heads on everyone
    const hs = 1 + 1.3 * Math.max(S.heads, this.cheatBigHeads ? 1.2 : 0);
    for (const a of this.actors) { const hb = a.h.bones.head; if (hb.scale.x > 0.01) hb.scale.setScalar(a === this.player ? 1 + 0.4 * S.heads : hs * (1 + 0.08 * Math.sin(this.time * 4 + a.x))); }
    // buildings breathe
    this.city.root.scale.y = 1 + 0.035 * S.breathe * Math.sin(this.time * 1.3);
    // floating eyeballs watching Alex
    if (S.eyes > 0.02) {
      if (!this.skyEyes) {
        const tex = eyeTexture(0x2a7a3a);
        this.skyEyes = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false })); m.userData.o = i * 2.1; this.scene.add(m); return m; });
      }
      for (const m of this.skyEyes) {
        const o = m.userData.o, p = this.player;
        m.visible = true; m.material.opacity = Math.min(1, S.eyes * 1.5);
        m.position.set(p.x + Math.sin(this.time * 0.2 + o) * 22, 18 + 6 * Math.sin(this.time * 0.3 + o), p.z - 16 + Math.cos(this.time * 0.17 + o) * 12);
        m.scale.setScalar(3 + 2 * Math.sin(this.time * 0.5 + o) + S.eyes * 2);
        m.lookAt(p.x, 1.5, p.z);
      }
    } else if (this.skyEyes) for (const m of this.skyEyes) m.visible = false;
    this.audio.tripLevel?.(Math.max(S.trip, S.melt, S.kaleido, S.tunnel), this.time);
  }
  blackout() {
    const f = $('fade'); f.style.transition = 'opacity 1.5s'; f.style.opacity = 1;
    this.audio.stopMusic(1);
    setTimeout(() => {
      const s = this.city.landmarks.spawn, p = this.player, lost = Math.floor(this.money * 0.2);
      p.x = s.x + 3; p.z = s.z - 6; this.money -= lost; p.hp = Math.max(30, p.hp * 0.6);
      f.style.opacity = 0; this.audio.startMusic('city');
      this.ui.toast('YOU WAKE UP IN THE PARK\nYour wallet feels lighter (-$' + lost + ')', '#d28cff', 4200);
    }, 3200);
  }
  drink() { this.audio.gulp(); this.drinks++; this.drunkTarget = Math.min(1, 0.3 + this.drinks * 0.2); this.drunkT = 60; }

  // ---------------------------------------------------------------- missions
  startMission(id, giver) {
    const M = MISSIONS[id];
    this.activeMission = { id, giver };
    this.ui.toast('MISSION ACCEPTED\n' + M.title, '#ffd23a', 2600);
    this.audio.ui(1500);
    if (id === 'weapon_hunt') return this.weaponHunt();
    if (this.story2.owns(id)) return this.story2.start(id);
    this.missionMarker(id);
  }
  missionMarker(id) {
    if (this.story2.owns(id)) return this.story2.marker(id);
    const M = MISSIONS[id], L = this.city.landmarks[M.dest];
    this.markers = [{ x: L.door.x, z: L.door.z, armAt: this.time + 2, onReach: () => this.arriveAt(id) }];
    this.objective = `${M.brief} Go to the <b>${L.name ? L.name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : 'marker'}</b>.`;
  }
  arriveAt(id) {
    const room = { hotel_assault: 'hotel', warehouse_fight: 'warehouse', fight_club: 'fightclub', nightclub: 'club', basement_mission: 'basement', street_racing: 'race', laser_dodge: 'laser' }[id];
    this.markers = [];
    if (room) { this.interiors.enter(room); if (id === 'nightclub') { this.objective = 'Make a friend at <b>Club Neon</b>. Dance, buy drinks, talk. Don\'t drink too much.'; this.ui.banner('CLUB NEON', 'Have a good time. Keep it classy.', '#e0509a'); } }
  }
  abandonMission() { this.story2?.abort(); this.fieldCP = null; this.activeMission = null; this.markers = this.markers.filter((m) => m.exit); }
  nextMission() { return STORY.find((m) => !this.done[m] && !MISSIONS[m].soon); }
  afterInterior() { if (!this.activeMission) this.pointToNext(); else if (!this.interior) this.missionMarker(this.activeMission.id); this.save(); }
  pointToNext() { const n = this.nextMission(); this.objective = n ? NEXT_HINT[n] + ' <span style="opacity:.6">(M for map)</span>' : 'Tribe Blue are finished. The city is yours.'; }
  weaponHunt() {
    const al = this.city.alleys.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 6);
    const pickA = [al[0], al[2], al[4]].filter(Boolean);
    const guns = ['pistol', 'shotgun', 'rifle'];
    let found = 0;
    this.markers = [];
    pickA.forEach((a, i) => {
      const pk = this.addPickup('weapon', a.cache.x, a.cache.z, 0, guns[i]);
      const mk = { x: a.cache.x, z: a.cache.z }; this.markers.push(mk);
      pk.onTake = () => {
        found++; this.markers.splice(this.markers.indexOf(mk), 1);
        if (found < pickA.length) this.fieldCheckpoint(a.cache.x, a.cache.z, `CACHE ${found}/${pickA.length}`);
        this.objective = `<b>WEAPON HUNT</b> · Caches found <b>${found}/${pickA.length}</b>`;
        if (found === pickA.length) this.completeMission('weapon_hunt', 250, 'WEAPON HUNT', 'Armed and ready');
      };
      // guards
      const n = 2 + i;
      for (let k = 0; k < n; k++) {
        const ox = (a.along === 'z' ? (Math.random() - 0.5) * 2 : (Math.random() - 0.5) * 12), oz = (a.along === 'z' ? (Math.random() - 0.5) * 12 : (Math.random() - 0.5) * 2);
        this.spawnEnemy(a.x + ox, a.z + oz, k === 0 && i > 0 ? 'smg' : (Math.random() < 0.4 ? 'fists' : 'pistol'));
      }
    });
    this.objective = `<b>WEAPON HUNT</b> · Search the alleyways for weapon caches <b>0/${pickA.length}</b>`;
    this.fieldCheckpoint(this.player.x, this.player.z, '');
  }
  completeMission(id, pay, title, sub) {
    if (this.done[id]) return;
    this.done[id] = true; this.activeMission = null; this.fieldCP = null; this.markers = this.markers.filter((m) => m.exit);
    this.story2?.finished();
    this.money += pay; this.audio.cash(); this.audio.passed?.();
    this.ui.banner('MISSION PASSED', `${title}${sub ? ' · ' + sub : ''}\n+$${pay}`, '#f0c23a', 4200);
    if (!this.interior) this.pointToNext(); else this.objective = 'Head for the <b>exit</b>.';
    this.save(); this.ui.feed('Progress saved', '#bdbdbd');
  }

  // ---------------------------------------------------------------- frame
  frame() {
    const now = performance.now(); let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.paused) { this.view.composer.render(); return; }
    this.time += dt;
    if (this.state === 'menu' || this.state === 'loading' || this.state === 'play-paused-menu') { this.menuFrame(dt); return; }
    if (this.state === 'cinema') { this.cine?.update(dt); return; }
    if (this.modal === 'dialog') { this.ui.renderPortrait(dt, this.typing); }
    const slow = this.modal ? 0.0 : (this.time < (this.hitStopUntil || 0) ? 0.15 : 1) * (this.cheatSlow ? 0.4 : 1) * (this.dying ? 0.3 : 1);
    const sdt = dt * slow;
    this.clock += sdt; // one game minute per real second: a full day every 24 minutes
    this.playT = (this.playT || 0) + dt;
    if ((this.autoSaveT = (this.autoSaveT || 0) + dt) > 30) { this.autoSaveT = 0; if (!this.interior && !this.player?.dead) this.save(); }
    this.updateWeather(sdt); this.updateDay();
    this.updatePlayer(sdt);
    for (const a of this.actors) {
      if (a === this.player || !a.brain) continue;
      if (a.dead) { a.h.update(sdt); a.deadFx?.(sdt); a.vx *= 0.9; a.vz *= 0.9; if (Math.abs(a.vx) + Math.abs(a.vz) > 0.01) { const [nx, nz] = this.collideFn(a.x + a.vx * sdt, a.z + a.vz * sdt, 0.3); a.x = nx; a.z = nz; } a.y = this.city.groundAt(a.x, a.z); a.h.object.position.set(a.x, a.y, a.z); if (this.time > a.removeAt) this.removeActor(a); continue; }
      // cheap LOD: far civilians tick slower
      const far = Math.hypot(a.x - this.player.x, a.z - this.player.z) > 60;
      if (far && a.team === 'civ' && ((this.frameN + this.actors.indexOf(a)) % 4)) continue;
      a.brain(a, far ? sdt * 4 : sdt);
    }
    this.frameN = (this.frameN || 0) + 1;
    this.fx.update(sdt, (a, b, p) => {
      if (raycastWalls(this.city, a.x, a.z, b.x, b.z, 0.5) < 1) return true;
      for (const x of this.actors) if (!x.dead && x !== p.owner && Math.hypot(x.x - b.x, x.z - b.z) < 0.6 && b.y < 2) return true;
      return false;
    });
    this.fx.updateWounds(this.actors, sdt);
    this.interiors.update(sdt, this.time);
    this.sideMgr.update(sdt);
    this.story2.update(sdt);
    this.updatePickups(sdt);
    this.updateWanted(sdt);
    for (const m of this.markers) if (m.onReach && !(m.armAt > this.time) && Math.hypot(m.x - this.player.x, m.z - this.player.z) < 1.6) { const f = m.onReach; m.onReach = null; f(); }
    this.updateMarkers(sdt);
    this.updateBeacons();
    this.updateLights();
    this.city.update(sdt, this.player.pos);
    this.updateCamera(dt);
    this.updateVices(sdt);
    this.ui.update(dt);
    this.nearDoor = this.interior?.driving ? null : this.doorNear();
    let t = this.interior?.driving ? null : this.nearestTalker(); if (t && !t.data && this.nearDoor) t = null;
    const pr = $('prompt'), spot = this.interior?.spotNear?.();
    if (spot && !this.modal) { pr.classList.remove('hidden'); pr.innerHTML = `Press <kbd>E</kbd> to ${spot.label}.`; }
    else if (this.nearDoor?.locked && !this.modal) { pr.classList.remove('hidden'); pr.innerHTML = '<b>No. 22</b> · Residents only. Find all <b>15 ammo caches</b> and it\'s yours.'; }
    else if (t && !this.modal) { pr.classList.remove('hidden'); pr.innerHTML = `Press <kbd>E</kbd> to talk to <b>${t.name || 'this person'}</b>.`; }
    else if (this.nearDoor && !this.modal) { pr.classList.remove('hidden'); pr.innerHTML = `Press <kbd>E</kbd> to go into <b>${this.nearDoor.name}</b>.`; }
    else if (this.helpUntil > this.time && !this.modal) { pr.classList.remove('hidden'); pr.innerHTML = this.helpText; }
    else pr.classList.add('hidden');
    this.audio.listener = this.player;
    // action music: wanted, enemies onto Alex nearby, or Alex just fought
    const heat = this.wanted > 0 || this.time - (this.lastFight || -99) < 5 || this.actors.some((a) => a.team === 'enemy' && a.alert && !a.dead && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 30);
    this.audio.setAction(heat);
    this.view.grade.uTime.value = this.time;
    this.view.composer.render();
  }

  menuFrame(dt) {
    // the menu sits over the empty Halcyon Data office after hours, not the city
    this.camera.near = 0.05; this.camera.updateProjectionMatrix();
    menuBackdrop(this, this.office, dt);
    this.view.grade.uTime.value = this.time;
    this.view.composer.render();
  }
  playIntro() {
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('prompt').classList.add('hidden');
    this.state = 'cinema'; this.camera.near = 0.05; this.camera.updateProjectionMatrix();
    this.cine = new Cinematic(this, this.office, OUTFITS.OFFICE);
    this.cine.start(() => { this.cine = null; this.freeRoam = false; this.startPlay(); });
  }

  updatePlayer(dt) {
    const p = this.player, k = this.keys;
    if (p.dead) { p.h.update(dt); return; }
    if (this.interior?.driving) return; // behind the wheel: the race drives Alex
    p.cool -= dt;
    if (p.hp < (p._fightHp ?? p.hp)) this.lastFight = this.time; p._fightHp = p.hp;
    let mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), mz = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);
    if (this.modal) { mx = mz = 0; }
    const ml = Math.hypot(mx, mz); if (ml > 0) { mx /= ml; mz /= ml; }
    { const c = Math.cos(this.camYaw), s = Math.sin(this.camYaw); [mx, mz] = [mx * c + mz * s, -mx * s + mz * c]; }
    if (!this.modal) {
      const turn = (k.Equal ? 1 : 0) - (k.Minus ? 1 : 0);
      if (turn) { this.camYawTarget += turn * dt * 1.8; this.camManualT = this.time; }
    }
    // drunk steering drift
    if (this.drunk > 0.05 && ml > 0) { const w = Math.sin(this.time * 1.3) * this.drunk * 0.6; const c = Math.cos(w), s = Math.sin(w); [mx, mz] = [mx * c - mz * s, mx * s + mz * c]; }
    const sprint = k.ShiftLeft || k.ShiftRight;
    p.move(dt, mx, mz, (sprint ? 6.8 : 4.1) * (this.drugSpeed || 1) * (this.cheatSpeed ? 1.8 : 1));
    if ((this.drugSpeed || 1) > 1.05) p.cool -= dt * (this.drugSpeed - 1);
    // aim at the mouse on a plane at chest height
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2);
    if (ray.ray.intersectPlane(plane, this.aimPoint)) p.aimYaw = Math.atan2(this.aimPoint.x - p.x, this.aimPoint.z - p.z);
    const W = WEAPONS[p.weapon];
    const armed = !W.melee;
    p.h.guard = !armed && (this.mouse.down || this.nearEnemy(5));
    if (this.mouse.down && !this.modal) {
      if (W.melee) { if (p.fire() && this.nearEnemy(4)) this.lastFight = this.time; }
      else if (!this.reloading && (W.auto || !this.semiLatch)) {
        const s = this.inv[p.weapon];
        if (s.mag > 0) { if (p.fire(sprint ? 2 : 1)) { s.mag--; this.lastFight = this.time; this.semiLatch = true; this.fx.shake = Math.max(this.fx.shake, W.dmg > 100 ? 0.6 : W.pellets ? 0.45 : 0.12); if (s.mag === 0) this.reload(); } }
        else if (!this.semiLatch) { this.audio.dry(); this.semiLatch = true; this.reload(); }
      }
    }
    p.animate(dt, armed);
  }
  nearEnemy(r) { return this.actors.some((a) => a.team !== 'civ' && a !== this.player && !a.dead && a.alert && Math.hypot(a.x - this.player.x, a.z - this.player.z) < r); }

  updateWanted(dt) {
    if (this.wanted <= 0 || this.interior) return;
    const seen = this.actors.some((a) => a.team === 'police' && !a.dead && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 26 && a.lineOfSight(this.player.x, this.player.z));
    this.wantedT += dt;
    if (seen) this.wantedT = Math.min(this.wantedT, 4);
    if (this.wantedT > 22) { this.wanted--; this.wantedT = 0; if (this.wanted === 0) { this.audio.siren(false); this.ui.feed('Lost the cops', '#7dff9b'); for (const a of this.actors) if (a.team === 'police') a.alert = false; } }
    const cops = this.actors.filter((a) => a.team === 'police' && !a.dead).length;
    if (this.wanted > 0 && cops < this.wanted * 2 && Math.random() < dt * 0.3) this.spawnPolice(1);
    // send idle cops away when the heat is off
    for (const a of this.actors) if (a.team === 'police' && !a.dead && this.wanted === 0 && Math.hypot(a.x - this.player.x, a.z - this.player.z) > 50) this.removeActor(a);
  }

  updateMarkers(dt) {
    if (!this._beams) this._beams = [];
    while (this._beams.length < this.markers.length) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.3), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const r = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      r.rotation.x = -Math.PI / 2; r.position.y = -19.8; b.add(r);
      this.scene.add(b); this._beams.push(b);
    }
    this._beams.forEach((b, i) => {
      const m = this.markers[i];
      b.visible = !!m;
      if (m) {
        const inside = m.x > 1000; // indoors: a short, soft column instead of the 40 m sky pillar
        if (inside) { b.scale.set(0.6, 0.07, 0.6); b.position.set(m.x, 1.4, m.z); b.material.opacity = 0.07 + Math.sin(this.time * 3) * 0.03; }
        else { b.scale.set(1, 1, 1); b.position.set(m.x, 20.2, m.z); b.material.opacity = 0.12 + Math.sin(this.time * 3) * 0.05; }
        b.children[0].scale.setScalar(1 + (this.time % 1) * 0.4);
      }
    });
  }

  updateLights(menu) {
    // assign the pooled point lights to the nearest city light sources
    const f = menu ? this._lightFocus : this.player.pos;
    this._lt = (this._lt || 0) - 1;
    if (this._lt <= 0 || !this._near) {
      this._lt = 10;
      const src = this.city.lights;
      this._near = src.map((l) => [l, (l.x - f.x) ** 2 + (l.z - f.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, this.lightPool.length).map((q) => q[0]);
    }
    this.lightPool.forEach((L, i) => {
      const s = this._near[i]; if (!s) { L.intensity = 0; return; }
      L.position.set(s.x, s.y, s.z); L.color.copy(s.color); L.distance = s.dist;
      let k = s.intensity * (s.lamp ? this.lampK ?? 1 : 0.35 + 0.65 * (this.lampK ?? 1));
      if (s.flicker) k *= (Math.sin(this.time * 37 + i) > 0.96 || Math.sin(this.time * 2.3 + i * 3) > 0.993) ? 0.1 : 1;
      L.intensity = k;
    });
    if (!menu) {
      const p = this.player.pos;
      const L = this.lightDir || new THREE.Vector3(-0.4, 0.8, -0.3);
      this.moon.position.set(p.x + L.x * 70, L.y * 70, p.z + L.z * 70); this.moon.target.position.set(p.x, 0, p.z); this.moon.target.updateMatrixWorld();
    }
  }

  updateCamera(dt) {
    if (this.interior?.driveCam && this.interior.driving) return this.interior.driveCam(dt);
    const p = this.player;
    const W = WEAPONS[p.weapon];
    const scope = this.mouse.right && p.weapon === 'sniper';
    const zoom = scope ? 1.6 : 1;
    const lead = new THREE.Vector3(this.aimPoint.x - p.x, 0, this.aimPoint.z - p.z);
    const maxLead = scope ? 22 : W.melee ? 2.5 : 5;
    if (lead.length() > maxLead) lead.setLength(maxLead);
    lead.multiplyScalar(scope ? 0.9 : 0.35);
    const target = new THREE.Vector3(p.x + lead.x, 0.8, p.z + lead.z);
    if (!this.camT) this.camT = target.clone();
    this.camT.lerp(target, 1 - Math.exp(-dt * 6));
    this.deathK = THREE.MathUtils.clamp((this.deathK || 0) + (this.dying ? dt * 0.45 : -dt * 3), 0, 1);
    const dk = this.deathK * this.deathK * (3 - 2 * this.deathK);
    this.view.grade.uDeath.value = dk;
    if (dk > 0) { this.camT.lerp(new THREE.Vector3(p.x, 0.6, p.z), dk * 0.25); }
    const dist = 17 * zoom * (1 - 0.38 * dk), pitch = 0.95 + 0.15 * dk;
    // keep Alex in sight: if a building blocks the view for a moment, swing to the nearest clear angle
    if (!this._occCheck || this.time - this._occCheck > 0.12) {
      this._occCheck = this.time;
      if (this.camOccluded(this.camYawTarget, dist, pitch)) {
        this.occT += 0.12;
        if (this.occT > 0.3) {
          let best = null;
          for (const d of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
            if (!this.camOccluded(this.camYawTarget + d, dist, pitch)) { best = d; break; }
          }
          if (best !== null) this.camYawTarget += best;
          this.occT = 0;
        }
      } else this.occT = 0;
    }
    this.camYaw += (this.camYawTarget - this.camYaw) * (1 - Math.exp(-dt * 5));
    const off = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(this.camYaw) * Math.cos(pitch) * dist);
    this.camera.position.copy(this.camT).add(off);
    const sh = this.fx.shake;
    if (sh > 0) this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * sh * 0.5, (Math.random() - 0.5) * sh * 0.5, (Math.random() - 0.5) * sh * 0.5));
    this.camera.lookAt(this.camT);
    // trip: breathing fov + roll
    const fov = 38 + this.trip * Math.sin(this.time * 0.9) * 6 + this.drunk * Math.sin(this.time * 0.6) * 2;
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camera.rotation.z += this.drunk * Math.sin(this.time * 0.7) * 0.05 + this.trip * Math.sin(this.time * 0.4) * 0.06;
  }

  // does a building stand between the camera (at this yaw) and Alex's head?
  camOccluded(yaw, dist, pitch) {
    const p = this.player, tx = this.camT ? this.camT.x : p.x, tz = this.camT ? this.camT.z : p.z;
    const cx = tx + Math.sin(yaw) * Math.cos(pitch) * dist, cz = tz + Math.cos(yaw) * Math.cos(pitch) * dist, cy = 0.8 + Math.sin(pitch) * dist;
    const px = p.x, pz = p.z, py = 1.5, dx = px - cx, dz = pz - cz;
    const lo = [Math.min(cx, px) - 1, Math.min(cz, pz) - 1], hi = [Math.max(cx, px) + 1, Math.max(cz, pz) + 1];
    for (const b of this.city.colliders) {
      if (b.h < 3 || b.maxX < lo[0] || b.minX > hi[0] || b.maxZ < lo[1] || b.minZ > hi[1]) continue;
      let t0 = 0, t1 = 0.97, ok = true;
      for (const [o, d, mn, mx] of [[cx, dx, b.minX, b.maxX], [cz, dz, b.minZ, b.maxZ]]) {
        if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { ok = false; break; } continue; }
        let a = (mn - o) / d, c = (mx - o) / d; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) { ok = false; break; }
      }
      if (ok && cy + (py - cy) * t1 < b.h) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- day / night + weather
  updateWeather(dt) {
    const W = this.weather || (this.weather = {
      raining: false, k: 0, next: 150 + Math.random() * 150, left: 0,
      toggle: () => { W.raining = !W.raining; W.left = 90 + Math.random() * 90; W.next = 240 + Math.random() * 240; return W.raining; },
    });
    if (W.raining) { W.left -= dt; if (W.left <= 0) { W.raining = false; W.next = 240 + Math.random() * 300; } }
    else { W.next -= dt; if (W.next <= 0) { W.raining = true; W.left = 60 + Math.random() * 90; this.ui.feed('It\'s starting to rain', '#9ab8d8'); } }
    W.k += ((W.raining ? 1 : 0) - W.k) * Math.min(1, dt * 0.25);
    this.audio.setRain(this.interior ? 0 : W.k);
  }
  updateDay() {
    if (this.interior) { // each room sets its own mood
      const I = this.interior, D = this.city.dayRig;
      this.dayK = 0; this.lampK = 1; this.lightDir = new THREE.Vector3(-0.25, 1, -0.3).normalize();
      this.moon.color.set(0xb0a0ff); this.moon.intensity = I.moon ?? 0.2;
      this.hemi.color.set(I.hemi ?? 0x2a2440); this.hemi.groundColor.set(0x0a0806); this.hemi.intensity = I.hemiI ?? 0.5;
      this.scene.fog.color.set(I.fog ?? 0x050407); this.scene.fog.density = I.fogD ?? 0.02;
      this.renderer.toneMappingExposure = I.exposure ?? 1.3; this.scene.environmentIntensity = I.env ?? 0.4;
      D.rain.visible = false; this.bloomBase = I.bloom ?? 0.8; return;
    }
    const h = (this.clock / 60) % 24, rain = this.weather?.k || 0;
    const el = Math.sin((h - 6) / 12 * Math.PI), az = (h / 24) * Math.PI * 2 + 0.6;
    const sun = new THREE.Vector3(Math.cos(az) * Math.sqrt(1 - el * el * 0.81), el * 0.9, Math.sin(az) * Math.sqrt(1 - el * el * 0.81)).normalize();
    const dayK = this.dayK = THREE.MathUtils.smoothstep(el, -0.12, 0.2), night = 1 - dayK;
    const dusk = Math.exp(-Math.abs(el) * 6);
    // one shadow-casting light: the sun by day, the moon by night
    const moonDir = new THREE.Vector3(-sun.x, Math.max(0.5, -sun.y), -sun.z).normalize();
    this.lightDir = (dayK > 0.5 ? sun.clone().setY(Math.max(0.25, sun.y)) : moonDir).normalize();
    const sunCol = new THREE.Color(0xfff0d8).lerp(new THREE.Color(0xff8a40), dusk);
    this.moon.color.copy(dayK > 0.5 ? sunCol : new THREE.Color(0x9db4ff));
    this.moon.intensity = (dayK > 0.5 ? 3.4 * dayK : 1.3 * night) * (1 - 0.6 * rain);
    this.hemi.color.set(0x4a5f8e).lerp(new THREE.Color(0xa8c8ff), dayK); this.hemi.groundColor.set(0x1a1410).lerp(new THREE.Color(0x6a5a48), dayK);
    this.hemi.intensity = 1.1 + 0.5 * dayK;
    const fogC = new THREE.Color(0x0a0d17).lerp(new THREE.Color(0xb9c6d6), dayK).lerp(new THREE.Color(0xc08060), dusk * 0.35).lerp(new THREE.Color(dayK > 0.5 ? 0x8a929c : 0x14171c), rain * 0.6);
    this.scene.fog.color.copy(fogC); this.scene.fog.density = 0.008 - 0.0045 * dayK + 0.007 * rain;
    this.renderer.toneMappingExposure = 1.35 - 0.4 * dayK;
    this.scene.environmentIntensity = 0.9 + 0.4 * dayK;
    this.lampK = THREE.MathUtils.smoothstep(night, 0.3, 0.8);
    const D = this.city.dayRig;
    D.skyMat.uniforms.uDay.value = dayK; D.skyMat.uniforms.uSun.value.copy(sun); D.skyMat.uniforms.uTime.value = this.time; D.skyMat.uniforms.uRain.value = rain;
    D.rainMat.uniforms.uAmount.value = rain; D.rain.visible = rain > 0.01;
    for (const m of D.windowMats) m.emissiveIntensity = m.userData.baseEmissive * (0.06 + 0.94 * this.lampK);
    D.bulbMat.emissiveIntensity = D.bulbBase * (0.03 + 0.97 * this.lampK);
    D.lightPools.material.opacity = this.lampK; D.lightPools.visible = this.lampK > 0.02;
    for (const sg of D.signs) sg.mesh.material.opacity = 0.45 + 0.55 * night;
    this.bloomBase = 0.35 + 0.5 * night;
  }

  updateVices(dt) {
    this.updateDrug(dt);
    if (this.drunkT > 0) { this.drunkT -= dt; this.drunk += ((this.drunkTarget || 0) - this.drunk) * Math.min(1, dt * 0.4); }
    else { this.drunk = Math.max(0, this.drunk - dt * 0.03); if (this.drunk === 0) this.drinks = 0; }
    const G = this.view.grade;
    G.uDrunk.value = this.drunk;
    G.uHurt.value = Math.max(0, (G.uHurt.value || 0) - dt * 2);
    this.view.bloom.strength = (this.bloomBase ?? 0.85) + this.trip * 1.4;
    // world colour drift while tripping
    if (this.trip > 0.01) this.scene.fog.color.lerp(new THREE.Color().setHSL((this.time * 0.05) % 1, 0.7, 0.08 + 0.3 * (this.dayK || 0)), Math.min(1, this.trip));
    // hurt feedback for the player
    const p = this.player;
    if (p._lastHp === undefined) p._lastHp = p.hp;
    if (p.hp < p._lastHp) { const k = (p._lastHp - p.hp) / 40; G.uHurt.value = Math.min(1, G.uHurt.value + k); this.ui.hurtFlash(k); this.fx.shake = Math.max(this.fx.shake, k * 0.5); }
    p._lastHp = p.hp;
    if (p.god) p.hp = p.maxHp;
    // regen a little when out of combat
    if (!p.dead && this.time - p.lastHit > 6 && p.hp < p.maxHp * 0.4) p.hp += dt * 4;
  }
}

const game = new Game();
window.game = game; // debug handle
game.boot().catch((e) => { console.error(e); document.querySelector('#loading div').textContent = 'ERROR: ' + e.message; });

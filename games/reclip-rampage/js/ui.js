// HUD, minimap, floating tags, dialog portraits.
import * as THREE from 'three';
import { Human } from './humans.js';
import { WEAPONS, ORDER } from './combat.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.g = game;
    this.hp = $('hpFill'); this.money = $('money'); this.area = $('area'); this.clock = $('clock'); this.stars = $('stars');
    this.obj = $('objective'); this.prompt = $('prompt'); this.toastEl = $('toast'); this.feedEl = $('feed'); this.tags = $('tags');
    this.weaponBar = $('weaponBar'); this.dmg = $('damage');
    this.mm = $('minimap'); this.mx = this.mm.getContext('2d');
    this.tagPool = [];
    this.shownMoney = 0;
    this._wbKey = '';
    // portrait renderer
    this.pc = $('portrait');
    this.pr = new THREE.WebGLRenderer({ canvas: this.pc, antialias: true, alpha: false });
    this.pr.setPixelRatio(2); this.pr.setSize(360, 400, false);
    this.pr.toneMapping = THREE.ACESFilmicToneMapping; this.pr.toneMappingExposure = 1.1; this.pr.outputColorSpace = THREE.SRGBColorSpace;
    this.pr.shadowMap.enabled = true; this.pr.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ps = new THREE.Scene(); this.ps.background = new THREE.Color(0x07080c);
    this.pcam = new THREE.PerspectiveCamera(22, 360 / 400, 0.05, 10);
    // soft environment: dark room with a warm window and neon spill, for skin and eye reflections
    const pm = new THREE.PMREMGenerator(this.pr), es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0b0c12, side: THREE.BackSide })));
    const pan = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    pan(new THREE.Color(3, 2.4, 1.8), 2, 2.5, 3, 2.5, 1.6); pan(new THREE.Color(0.3, 1.6, 2.6), -3, 0.5, -2, 2, 2); pan(new THREE.Color(2.4, 0.4, 1), 3, 0, -2.5, 1.5, 2);
    this.ps.environment = pm.fromScene(es, 0.04).texture; this.ps.environmentIntensity = 0.5;
    const key = this.pkey = new THREE.DirectionalLight(0xffdcc0, 3.4); key.position.set(0.9, 1.4, 1.3); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -0.3, right: 0.3, top: 0.3, bottom: -0.3, near: 0.1, far: 5 });
    key.shadow.bias = -0.0002; key.shadow.normalBias = 0.002; key.shadow.radius = 4;
    this.ps.add(key, key.target);
    const fill = new THREE.DirectionalLight(0x8aa4d0, 0.7); fill.position.set(-1.2, 0.3, 1); this.ps.add(fill);
    const rim = new THREE.DirectionalLight(0x40c8ff, 4); rim.position.set(-1, 0.6, -1.2); this.ps.add(rim);
    const rim2 = new THREE.DirectionalLight(0xff3060, 2.5); rim2.position.set(1.2, 0.2, -1); this.ps.add(rim2);
    this.ps.add(new THREE.HemisphereLight(0x8090b0, 0x201010, 0.25));
    this.portraitCache = new Map();
    this.portraitHuman = null;
  }

  // centre banner: big condensed title + a white subline (old toast calls map onto it)
  toast(text, color = '#f0c23a', ms = 2600) { const [t, ...rest] = String(text).split('\n'); this.banner(t, rest.join('\n'), color, ms); }
  banner(title, sub = '', color = '#f0c23a', ms = 3200) {
    const el = this.toastEl, bt = el.querySelector('.bt'), bs = el.querySelector('.bs');
    const neon = { '#ffffff': '#f0c23a', '#ff4d6d': '#f0c23a', '#33e6ff': '#f0c23a', '#7dff9b': '#f0c23a', '#ffd23a': '#f0c23a' };
    bt.textContent = title; bs.textContent = sub; bt.style.color = neon[color] || color;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), ms);
  }
  // Alex goes down: the picture drains to grey and a heart monitor runs across the screen,
  // beats twice more, slower, and goes flat. Then the chart: time of death, what did it, what happens next.
  death(cause, sub) {
    const g = this.g, el = $('death'), cv = $('ecg'), x = cv.getContext('2d'), W = cv.width, H = cv.height, mid = H * 0.55;
    const mins = Math.floor(g.clock) % 60, hrs = Math.floor(g.clock / 60) % 24;
    $('dTime').textContent = String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    el.classList.add('show'); document.body.classList.add('dying'); g.audio.flatline?.();
    // the trace: a beat is a small P bump, the sharp QRS spike and a T wave
    const gs = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
    const beat = (u) => (u < 0 || u > 1) ? 0 : gs(u, 0.18, 0.04) * 0.12 - gs(u, 0.38, 0.012) * 0.15 + gs(u, 0.42, 0.014) - gs(u, 0.46, 0.014) * 0.32 + gs(u, 0.7, 0.07) * 0.22;
    const beats = [[0.04, 0.13], [0.3, 0.16], [0.6, 0.2]]; // [start, width] across the strip, each further apart and weaker
    const y = (u) => { let v = 0; beats.forEach(([s0, w], i) => { v += beat((u - s0) / w) * (1 - i * 0.22); }); return mid - v * H * 0.5; };
    const t0 = performance.now() + 500, dur = 2200; cancelAnimationFrame(this._ecgRaf);
    const draw = () => {
      const k = Math.max(0, Math.min(1, (performance.now() - t0) / dur)), head = k * 1.02;
      x.clearRect(0, 0, W, H);
      x.lineWidth = 2.5; x.lineJoin = 'round'; x.strokeStyle = '#e8343c'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; x.beginPath();
      for (let i = 0; i <= 600; i++) { const u = i / 600; if (u > head) break; const px = u * W; i ? x.lineTo(px, y(u)) : x.moveTo(px, y(u)); }
      x.stroke();
      if (head < 1) { x.fillStyle = '#fff'; x.beginPath(); x.arc(head * W, y(head), 4, 0, 7); x.fill(); }
      if (k < 1) this._ecgRaf = requestAnimationFrame(draw);
    };
    draw();
  }
  hideDeath() { $('death').classList.remove('show'); document.body.classList.remove('dying'); }
  feed(text, color = '#ddd') { const d = document.createElement('div'); d.textContent = text; d.style.color = color; this.feedEl.appendChild(d); setTimeout(() => d.remove(), 5200); while (this.feedEl.children.length > 6) this.feedEl.firstChild.remove(); }
  floatText(text, x, y, z, color = '#7dff9b') {
    const el = document.createElement('div'); el.className = 'float'; el.textContent = text; el.style.color = color; document.getElementById('hud').appendChild(el);
    const p = new THREE.Vector3(x, y, z); let t = 0;
    const tick = () => {
      t += 1 / 60; const s = p.clone().add(new THREE.Vector3(0, t * 1.5, 0)).project(this.g.camera);
      el.style.left = ((s.x * 0.5 + 0.5) * innerWidth) + 'px'; el.style.top = ((-s.y * 0.5 + 0.5) * innerHeight) + 'px'; el.style.opacity = String(1 - t);
      if (t < 1) requestAnimationFrame(tick); else el.remove();
    };
    tick();
  }
  hurtFlash(k) { this.dmg.style.boxShadow = `inset 0 0 160px 40px rgba(200,0,0,${Math.min(0.7, k)})`; clearTimeout(this._ht); this._ht = setTimeout(() => (this.dmg.style.boxShadow = 'inset 0 0 160px 40px rgba(200,0,0,0)'), 160); }

  update(dt) {
    const g = this.g, p = g.player;
    this.hp.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%';
    $('hpBox').classList.toggle('low', p.hp / p.maxHp < 0.25);
    // current weapon + ammo, top right
    const W = WEAPONS[p.weapon], s0 = g.inv[p.weapon] || {};
    const wn = W.name, wa = W.melee ? '' : g.reloading ? '<small>RELOADING</small>' : `${s0.mag}<small>${g.infiniteAmmo ? '∞' : s0.res}</small>`;
    if (this._wn !== wn + wa) { this._wn = wn + wa; $('wname').textContent = wn; $('wammo').innerHTML = wa; }
    // district name pops up bottom-right when it changes
    const an = g.interior ? g.interior.name : g.city.areaAt(p.x, p.z);
    if (an !== this._area) { this._area = an; this.area.innerHTML = an.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) + '<small>' + (g.interior ? 'INTERIOR' : 'RECLIP CITY') + '</small>'; this.area.classList.add('show'); clearTimeout(this._at); this._at = setTimeout(() => this.area.classList.remove('show'), 3500); }
    this.shownMoney += (g.money - this.shownMoney) * Math.min(1, dt * 8);
    if (Math.abs(g.money - this.shownMoney) < 1) this.shownMoney = g.money;
    this.money.textContent = '$' + Math.round(this.shownMoney).toLocaleString();
    const mins = Math.floor(g.clock) % 60, hrs = Math.floor(g.clock / 60) % 24;
    this.clock.textContent = String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    let st = ''; for (let i = 0; i < 5; i++) st += i < g.wanted ? '<b>★</b>' : '★';
    if (this.stars.innerHTML !== st) this.stars.innerHTML = st;
    this.stars.style.visibility = g.wanted > 0 ? 'visible' : 'hidden';
    this.obj.innerHTML = g.objective || '';
    this.obj.style.display = g.objective ? '' : 'none';
    // weapon bar
    const owned = ORDER.filter((k) => g.inv[k]);
    const key = owned.map((k) => k + (g.inv[k].mag ?? '') + '/' + (g.inv[k].res ?? '')).join() + p.weapon + (g.reloading ? 'r' : '');
    if (key !== this._wbKey) {
      if (this._wbW !== p.weapon) { this._wbW = p.weapon; this.weaponBar.classList.add('show'); clearTimeout(this._wbt); this._wbt = setTimeout(() => this.weaponBar.classList.remove('show'), 1800); }
      this._wbKey = key;
      this.weaponBar.innerHTML = owned.map((k, i) => {
        const W = WEAPONS[k], s = g.inv[k];
        const am = W.melee ? '—' : (g.reloading && p.weapon === k ? 'RELOAD' : `${s.mag}<small style="opacity:.5"> / ${g.infiniteAmmo ? '∞' : s.res}</small>`);
        return `<div class="slot ${p.weapon === k ? 'on' : ''}">${i + 1}  ${W.name}<span class="am">${W.melee ? '' : am}</span></div>`;
      }).join('');
    }
    this.minimap();
    this.updateTags();
  }

  updateTags() {
    const g = this.g, cam = g.camera; let n = 0;
    const list = g.actors.filter((a) => !a.dead && a.name && a.team !== 'enemy' && Math.hypot(a.x - g.player.x, a.z - g.player.z) < 16);
    for (const a of list) {
      let el = this.tagPool[n];
      if (!el) { el = document.createElement('div'); el.className = 'tag'; this.tags.appendChild(el); this.tagPool.push(el); }
      const p = new THREE.Vector3(a.x, a.y + 2.15 * a.h.scale, a.z).project(cam);
      if (p.z > 1) { el.style.display = 'none'; n++; continue; }
      el.style.display = ''; el.style.left = ((p.x * 0.5 + 0.5) * innerWidth) + 'px'; el.style.top = ((-p.y * 0.5 + 0.5) * innerHeight) + 'px';
      const label = a.name + (a.data?.mission && !g.done[a.data.mission] ? '  !' : '') + (a.data?.sells === 'guns' ? '  $' : '');
      if (el.textContent !== label) el.textContent = label;
      el.className = 'tag' + (a.data?.mission && !g.done[a.data.mission] ? ' mission' : '') + (a.data?.sells === 'drugs' ? ' dealer' : '');
      n++;
    }
    for (let i = n; i < this.tagPool.length; i++) this.tagPool[i].style.display = 'none';
  }

  // blips for everyone worth finding: mission givers, shops, Eddie, the club door
  blips() {
    const g = this.g, out = [];
    for (const a of g.actors) {
      if (a.dead || a === g.player || a.room) continue;
      const D = a.data || {};
      if (D.mission || D.missions) {
        // a contact can have several jobs across the acts: show the one that's live, else the last one done
        const ms = [D.mission, ...(D.missions || [])].filter(Boolean), nx = g.nextMission?.();
        const m = ms.includes(nx) ? nx : ms.find((k) => !g.done[k] && g.STORY.indexOf(k) < 8) || [...ms].reverse().find((k) => g.done[k]);
        if (!m) continue;
        const done = !!g.done[m], next = nx === m;
        out.push({ x: a.x, z: a.z, c: done ? '#7a7a7a' : '#f0c23a', g: (a.name || '?')[0], name: a.name, sub: done ? 'done' : (g.MISSION_TITLES?.[m] || ''), big: next, done, edge: !done });
      }
      else if (D.sells === 'drugs') out.push({ x: a.x, z: a.z, c: '#b07cff', g: 'E', name: a.name, sub: 'Pills, powder, mushrooms', edge: true });
      else if (D.sells === 'guns') out.push({ x: a.x, z: a.z, c: '#e8752a', g: '$', name: a.name, sub: 'Guns & ammo', edge: true });
      else if (D.sells === 'beer') out.push({ x: a.x, z: a.z, c: '#5aa851', g: 'B', name: a.name, sub: 'Beer', edge: false });
    }
    const L = g.city.landmarks;
    if (L.club) out.push({ x: L.club.door.x, z: L.club.door.z, c: '#e0509a', g: '♫', name: 'Club Neon', sub: 'Open all night', edge: false });
    if (L.hotel) out.push({ x: L.hotel.door.x, z: L.hotel.door.z, c: '#d8d8d8', g: 'H', name: 'Grand Meridian Hotel', sub: 'Tribe Blue hideout', edge: false });
    if (g.sideMgr) out.push(...g.sideMgr.blips());
    return out;
  }
  drawBlip(x, b, px, py, r = 11) {
    x.fillStyle = '#000'; x.beginPath(); x.arc(px, py, r + 2.5, 0, 7); x.fill();
    x.fillStyle = b.c; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    x.fillStyle = '#000'; x.font = `bold ${Math.round(r * 1.3)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.g, px, py + 1);
  }
  // world -> map drawing shared by the radar and the full map
  drawCity(x, tx, tz, sc) {
    const g = this.g;
    x.fillStyle = '#4a4f57'; // roads are the background colour; blocks sit on top
    const B = 44;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const c = g.city.blockCenter(i, j); x.fillStyle = '#23262c'; x.fillRect(tx(c.x - B / 2), tz(c.y - B / 2), B * sc, B * sc); }
    const park = g.city.blockCenter(2, 2); x.fillStyle = '#2d4a2c'; x.fillRect(tx(park.x - 18.4), tz(park.y - 18.4), 36.8 * sc, 36.8 * sc);
    x.fillStyle = '#353a42';
    for (const b of g.city.colliders) { if (b.car || b.minX > 1000) continue; x.fillRect(tx(b.minX), tz(b.minZ), (b.maxX - b.minX) * sc, (b.maxZ - b.minZ) * sc); }
  }
  minimap() {
    const g = this.g, x = this.mx, W = this.mm.width, H = this.mm.height, sc = 3.0;
    const p = g.player, px = p.x, pz = p.z, yaw = g.camYaw || 0;
    x.save(); x.clearRect(0, 0, W, H);
    x.beginPath(); x.roundRect(0, 0, W, H, 22); x.clip();
    x.fillStyle = '#5a5f68'; x.fillRect(0, 0, W, H);
    if (g.interior) { // simple floor plan of the room
      const r = g.interior; x.fillStyle = '#121418'; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W / 2, H * 0.62); x.rotate(yaw); const s2 = r.drawMap ? 1.6 : 5;
      if (r.drawMap) { r.drawMap(x, px, pz, s2); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill(); x.restore(); }
      else { x.fillStyle = '#2a2d33'; x.fillRect((r.cx - r.w / 2 - px) * s2, (r.cz - r.d / 2 - pz) * s2, r.w * s2, r.d * s2);
      x.fillStyle = '#3d424a'; for (const b of g.city.colliders) if (b.minX > 1000 && Math.abs(b.minZ - r.cz) < 60) x.fillRect((b.minX - px) * s2, (b.minZ - pz) * s2, (b.maxX - b.minX) * s2, (b.maxZ - b.minZ) * s2);
      for (const a of g.actors) if (!a.dead && a !== p && a.team === 'enemy' && Math.abs(a.z - r.cz) < 60) { x.fillStyle = '#c0392b'; x.beginPath(); x.arc((a.x - px) * s2, (a.z - pz) * s2, 6, 0, 7); x.fill(); }
      for (const m of g.markers) { x.fillStyle = '#f0c23a'; x.beginPath(); x.arc((m.x - px) * s2, (m.z - pz) * s2, 9, 0, 7); x.fill(); }
      x.restore(); }
    } else {
      // rotate with the camera so "up" on the radar is where the camera looks
      x.translate(W / 2, H * 0.62); x.rotate(yaw);
      const tx = (wx) => (wx - px) * sc, tz = (wz) => (wz - pz) * sc;
      this.drawCity(x, tx, tz, sc);
      for (const a of g.actors) {
        if (a.dead || a === p || a.x > 1000) continue;
        let c = null;
        if (a.team === 'enemy' && (a.alert || Math.hypot(a.x - px, a.z - pz) < 40)) c = '#c0392b';
        else if (a.team === 'police') c = (Math.floor(g.time * 4) % 2) ? '#3a6bff' : '#c0392b';
        if (!c) continue;
        x.fillStyle = '#000'; x.beginPath(); x.arc(tx(a.x), tz(a.z), 6.5, 0, 7); x.fill();
        x.fillStyle = c; x.beginPath(); x.arc(tx(a.x), tz(a.z), 5, 0, 7); x.fill();
      }
      for (const pk of g.pickups) { if (!pk.alive) continue; x.fillStyle = pk.kind === 'cash' ? '#6fbf6a' : pk.kind === 'health' ? '#e8e8e8' : '#f0c23a'; x.fillRect(tx(pk.x) - 3, tz(pk.z) - 3, 6, 6); }
      x.restore(); x.save(); x.beginPath(); x.roundRect(0, 0, W, H, 22); x.clip();
      // blips: rotate positions by hand so the glyphs stay upright; important ones cling to the rim
      const cx = W / 2, cy = H * 0.62, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const place = (wx, wz) => { const dx = (wx - px) * sc, dz = (wz - pz) * sc; return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; };
      const clamp = (q) => { const m = 18; return [Math.max(m, Math.min(W - m, q[0])), Math.max(m, Math.min(H - m, q[1]))]; };
      for (const b of this.blips()) {
        let q = place(b.x, b.z); const off = q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H;
        if (off && !b.edge && !b.big) continue;
        q = clamp(q); this.drawBlip(x, b, q[0], q[1], b.big ? 13 : 10);
      }
      for (const m of g.markers) { const q = clamp(place(m.x, m.z)); x.fillStyle = '#000'; x.beginPath(); x.arc(q[0], q[1], 13, 0, 7); x.fill(); x.fillStyle = '#f0c23a'; x.beginPath(); x.arc(q[0], q[1], 10, 0, 7); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(q[0], q[1], 4, 0, 7); x.stroke(); }
    }
    x.restore();
    // player arrow (always centre-low, pointing where Alex aims relative to the camera)
    x.save(); x.translate(W / 2, H * 0.62); x.rotate(-p.aimYaw + Math.PI + yaw);
    x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 6); x.lineTo(-10, 11); x.closePath(); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, -12); x.lineTo(7.5, 8); x.lineTo(0, 4); x.lineTo(-7.5, 8); x.closePath(); x.fill();
    x.restore();
    // north marker on the rim
    const nx = W / 2 + Math.sin(-yaw) * -1, ny = 0; const ang = yaw; const R2 = Math.min(W, H) * 0.5 - 16;
    const nX = W / 2 + Math.sin(-ang) * 0 - Math.sin(ang) * 0; void nx; void ny; void nX;
    const nq = [W / 2 - Math.sin(-yaw) * R2 * 1.4, H * 0.62 - Math.cos(-yaw) * R2 * 1.4];
    const ncl = [Math.max(16, Math.min(W - 16, nq[0])), Math.max(16, Math.min(H - 16, nq[1]))];
    x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.arc(ncl[0], ncl[1], 12, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 16px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', ncl[0], ncl[1] + 1);
  }
  // M: the whole city with every contact and a legend
  openMap() {
    const g = this.g, cv = $('bigmapCanvas'), x = cv.getContext('2d'), S = cv.width;
    const ext = 160, sc = S / (ext * 2), c0 = g.city.blockCenter(2, 2);
    const tx = (wx) => S / 2 + (wx - c0.x) * sc, tz = (wz) => S / 2 + (wz - c0.y) * sc;
    x.fillStyle = '#5a5f68'; x.fillRect(0, 0, S, S); this.drawCity(x, tx, tz, sc);
    x.font = '600 15px sans-serif'; x.fillStyle = 'rgba(255,255,255,0.35)'; x.textAlign = 'center';
    const L = g.city.landmarks; for (const k in L) if (L[k]?.name && L[k].door) x.fillText(L[k].name, tx(L[k].door.x), tz(L[k].door.z) + 30);
    const bl = this.blips();
    for (const b of bl) this.drawBlip(x, b, tx(b.x), tz(b.z), b.big ? 15 : 12);
    for (const m of g.markers) if (m.x < 1000) { x.strokeStyle = '#f0c23a'; x.lineWidth = 4; x.beginPath(); x.arc(tx(m.x), tz(m.z), 20, 0, 7); x.stroke(); }
    const p = g.player; x.save(); x.translate(tx(p.x), tz(p.z)); x.rotate(-p.aimYaw + Math.PI); x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, -18); x.lineTo(12, 13); x.lineTo(0, 7); x.lineTo(-12, 13); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.fill(); x.restore();
    const lg = $('legend');
    const SD = g.side || {}, st = Object.values(SD.strangers || {}).filter((v) => v && v.done).length;
    lg.innerHTML = '<h3>RECLIP CITY</h3>' + bl.filter((b) => !b.hint).map((b) => `<div class="li ${b.done ? 'done' : ''}"><i style="background:${b.c}"></i><span><b>${b.name}</b>${b.sub ? ' · <span style="opacity:.6">' + b.sub + '</span>' : ''}</span></div>`).join('') +
      `<div class="hint" style="margin-top:14px;line-height:1.7">Ammo caches <b>${(SD.caches || []).length}/15</b>${SD.apt ? ' · apartment unlocked' : ' · find all 15 for an apartment'}<br>Rampages <b>${(SD.rampages || []).length}/5</b> · Strangers <b>${st}/6</b> · Bounties <b>${SD.bounties || 0}</b>${g.hustle?.unlocked() ? `<br>Corners held <b>${Object.values(SD.hustle?.turf || {}).filter((v) => v === 'ours').length}/8</b> · Completion <b>${g.hustle.completion().pct}%</b>` : ''}</div>` +
      '<div class="hint" style="margin-top:12px">Yellow = mission · red ? = stranger · blue T = Tribe Blue corner · green T = yours · red ! = crime · bigger blip = next story mission<br>M or Esc to close</div>';
    $('bigmap').classList.remove('hidden');
  }

  // ---------------------------------------------------------------- portraits
  portraitFor(actor) {
    if (this.portraitHuman) this.ps.remove(this.portraitHuman.object);
    let h = this.portraitCache.get(actor);
    if (!h) { h = new Human({ ...actor.h.params, hiRes: true }); h.setWeapon(null); this.portraitCache.set(actor, h); }
    this.portraitHuman = h; this.ps.add(h.object);
    h.object.position.set(0, 0, 0); h.legsYaw = 0;
    const s = h.scale; this.pcam.position.set(0.1 * s, 1.73 * s, 0.92 * s); this.pcam.lookAt(0, 1.665 * s, 0);
    h.eyeTarget = this.pcam.position.clone();
    this.pkey.target.position.set(0, 1.68 * s, 0); this.pkey.position.set(0.9, 1.68 * s + 1.4, 1.3);
  }
  renderPortrait(dt, talking) {
    if (!this.portraitHuman) return;
    this.portraitHuman.talk = talking ? 1 : 0;
    this.portraitHuman.update(dt, { vx: 0, vz: 0, aimYaw: 0, aiming: false, face: 0 });
    this.pr.render(this.ps, this.pcam);
  }
}

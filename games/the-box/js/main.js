'use strict';
// THE BOX — the game screen: camera, mouse and keys, tools, the spawn menu, the inspector, and the main loop.
(() => {
const B = window.BOX;
const { W, H, clamp, rand, chance, world } = B;
const $ = id => document.getElementById(id);
const cv = $('view'), ctx = cv.getContext('2d');
const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const saved = (() => { try { return JSON.parse(store && store.getItem('thebox.settings')) || {}; } catch (e) { return {}; } })();
B.settings = Object.assign({ gore: 1, volume: .7, muted: false, help: true }, saved);
const saveSettings = () => { try { store && store.setItem('thebox.settings', JSON.stringify(B.settings)); } catch (e) {} };

// ---------- camera ----------
// cam is what's on screen; cam.t* is where it's heading (keys, follow and the zoom buttons ease toward it)
let dpr = 1, cw = 0, ch = 0, fit = 1;
const cam = { x: W / 2, y: H - 150, z: 1.7, tx: W / 2, ty: H - 150, tz: 1.7, follow: null };
const ZMIN = .75, ZMAX = 6;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = cv.clientWidth; ch = cv.clientHeight;
  cv.width = cw * dpr | 0; cv.height = ch * dpr | 0;
  fit = Math.min(cw / (W + 60), ch / (H + 150));
}
window.addEventListener('resize', resize);
const scale = () => fit * cam.z;
const toWorld = (sx, sy) => ({ x: (sx - cw / 2) / scale() + cam.x, y: (sy - ch / 2) / scale() + cam.y });
const toScreen = (x, y) => ({ x: (x - cam.x) * scale() + cw / 2, y: (y - cam.y) * scale() + ch / 2 });
// keep some of the box on screen, but let the view wander past the walls a little
function clampXY(o, z) {
  const s = fit * z, hw = cw / 2 / s, hh = ch / 2 / s, mx = 160, my = 140;
  o.x = hw * 2 >= W + mx * 2 ? W / 2 : clamp(o.x, hw - mx, W + mx - hw);
  o.y = hh * 2 >= H + my * 2 ? H / 2 : clamp(o.y, hh - my - 60, H + my - hh);
}
function clampCam() {
  const t = { x: cam.tx, y: cam.ty }; clampXY(t, cam.tz); cam.tx = t.x; cam.ty = t.y;
  const c = { x: cam.x, y: cam.y }; clampXY(c, cam.z); cam.x = c.x; cam.y = c.y;
}
function setView(x, y, z, snap) { cam.tx = x; cam.ty = y; cam.tz = clamp(z, ZMIN, ZMAX); if (snap) { cam.x = x; cam.y = y; cam.z = cam.tz; } clampCam(); }
function zoomAt(f, sx, sy) {   // zoom keeping the point under (sx, sy) still
  const before = toWorld(sx, sy);
  cam.z = cam.tz = clamp(cam.z * f, ZMIN, ZMAX);
  const after = toWorld(sx, sy);
  cam.x += before.x - after.x; cam.y += before.y - after.y; cam.tx = cam.x; cam.ty = cam.y; clampCam();
}
function stopFollow() { if (cam.follow) { cam.follow = null; updateUI(); } }
function moveCam(dt) {
  // keyboard look-around
  let kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky) { stopFollow(); const sp = 900 / cam.z * (keys.shift ? 2.2 : 1); cam.tx += kx * sp * dt; cam.ty += ky * sp * dt; }
  if (keys['='] || keys['+']) cam.tz = clamp(cam.tz * Math.exp(dt * 1.6), ZMIN, ZMAX);
  if (keys['-'] || keys['_']) cam.tz = clamp(cam.tz * Math.exp(-dt * 1.6), ZMIN, ZMAX);
  const f = cam.follow;
  if (f) {
    if (f.removed) stopFollow();
    else { const p = f.type === 'human' ? (f.s.chest.gone ? f.parts[0] : f.p.mid) : f.parts[0]; cam.tx = p.x; cam.ty = p.y - (f.type === 'human' ? 10 : 0); }
  }
  clampCam();
  const k = 1 - Math.exp(-dt * (f ? 7 : 12));
  cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; cam.z += (cam.tz - cam.z) * k;
  clampCam();
}

// ---------- state ----------
const S = { tool: 'hand', placing: null, ghost: null, keep: false, paused: false, slow: false, mouse: { x: 0, y: 0, sx: 0, sy: 0, down: false, rdown: false }, drag: null, hand: null, pan: null, hover: null, knife: [], lastKnife: null, held: null, ang: 0, cat: 'people', spawnOpen: true };
// little line icons (24x24, stroked)
const IC = {
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v5c0 4-3 7-7 7h-1c-3 0-4.5-1.5-6-4l-2.5-4a1.5 1.5 0 0 1 2.5-1.6L8 15"/>',
  knife: '<path d="M3 21l7.5-7.5M10.5 13.5L20 4c1 3 0 7-3 10l-3.5 3.5z"/><path d="M3 21l2-2"/>',
  hammer: '<path d="M14 6l4 4M4 20l9-9M12 4l6 6 3-3-6-6z" transform="translate(-1 2)"/>',
  gun: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1"/>',
  boom: '<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/>',
  pin: '<path d="M9 3h6l-1 6 3 3H7l3-3zM12 12v9"/>',
  heal: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
  erase: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
  slow: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>',
  clean: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M4 4l16 16"/>',
  reset: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>',
  empty: '<path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM17 8a5 5 0 0 1 0 8M19.5 5.5a9 9 0 0 1 0 13"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.01"/>',
  people: '<circle cx="12" cy="6" r="3"/><path d="M12 9v7M7 12l5-2 5 2M9 22l3-6 3 6"/>',
  guns: '<path d="M3 9h17v4h-6l-1 2h-3l-1 5H5l1-7H3z"/>',
  melee: '<path d="M14 4l6 0 0 6L9 21l-6-6z"/><path d="M6 12l6 6"/>',
  explosives: '<circle cx="11" cy="14" r="7"/><path d="M14 8l3-3M17 5l2-1M19 7l1-1"/>',
  things: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M21 21l-5-5"/>',
  zout: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M21 21l-5-5"/>',
  fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  side: '<path d="M15 5l-7 7 7 7"/>', sideR: '<path d="M9 5l7 7-7 7"/>',
  fire: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 3 1-1-3 0-5 0-6z"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24">${IC[n] || ''}</svg>`;
const TOOLS = [
  { id: 'hand', key: '1', name: 'Grab', tip: 'Drag people and things. Fling them by letting go mid-swing. Drag empty space to move the view.' },
  { id: 'knife', key: '2', name: 'Blade', tip: 'Slash fast across someone. Keep cutting the same place to take it off.' },
  { id: 'hammer', key: '3', name: 'Hammer', tip: 'Click to hit. Breaks bones; enough blows to the head will cave it in.' },
  { id: 'gun', key: '4', name: 'Shoot', tip: 'Click to fire a bullet from the nearest wall at the cursor.' },
  { id: 'boom', key: '5', name: 'Explode', tip: 'Click to set off an explosion.' },
  { id: 'pin', key: '6', name: 'Pin', tip: 'Click a body part or object to nail it to the wall. Click it again to pull the nail.' },
  { id: 'heal', key: '7', name: 'Heal', tip: 'Click a person to patch them up. Brings back the dead, if they still have a head.' },
  { id: 'erase', key: '8', name: 'Remove', tip: 'Click something to take it out of the box.' },
];
const CATS = [
  { id: 'people', name: 'People', ic: 'people', items: [['random', 'Anyone'], ['man', 'Man'], ['woman', 'Woman'], ['big', 'Heavyset'], ['worker', 'Builder'], ['suit', 'Businessman'], ['doctor', 'Doctor'], ['elder', 'Pensioner'],
    ['cop', 'Police officer'], ['soldier', 'Soldier'], ['firefighter', 'Firefighter'], ['chef', 'Chef'], ['mechanic', 'Mechanic'], ['farmer', 'Farmer'],
    ['prisoner', 'Prisoner'], ['punk', 'Punk'], ['athlete', 'Athlete'], ['tourist', 'Tourist']] },
  { id: 'guns', name: 'Guns', ic: 'guns', items: [['pistol', 'Pistol'], ['revolver', 'Revolver'], ['smg', 'SMG'], ['rifle', 'Assault rifle'], ['shotgun', 'Shotgun'], ['hunting', 'Hunting rifle'], ['minigun', 'Minigun'], ['flamer', 'Flamethrower']] },
  { id: 'melee', name: 'Melee', ic: 'melee', items: [['knife', 'Kitchen knife'], ['machete', 'Machete'], ['katana', 'Katana'], ['axe', 'Fire axe'], ['bat', 'Baseball bat'], ['crowbar', 'Crowbar'], ['sledge', 'Sledgehammer'], ['chainsaw', 'Chainsaw']] },
  { id: 'boom', name: 'Explosive', ic: 'explosives', items: [['grenade', 'Grenade'], ['rpg', 'Rocket launcher'], ['barrel', 'Explosive barrel']] },
  { id: 'things', name: 'Objects', ic: 'things', items: [['crate', 'Wooden crate'], ['ball', 'Steel ball'], ['anvil', 'Anvil'], ['block', 'Concrete block'], ['plank', 'Plank'], ['spikes', 'Spike bed']] },
];
const PEOPLE = new Set(CATS[0].items.map(i => i[0]));
const JOB = Object.fromEntries(CATS[0].items);
const whoIs = b => ['random', 'man', 'woman', 'big'].includes(b.L.kind) || !JOB[b.L.kind] ? (b.L.fem ? 'woman' : 'man') : b.L.kind === 'suit' ? (b.L.fem ? 'businesswoman' : 'businessman') : JOB[b.L.kind].toLowerCase();
// weapons you can hold in your own hand: where the hand grips (fraction along it from the back end, and how far below
// the line the fingers sit), and what a left click does with it
const HOLD = {
  pistol: { u: .14, gy: 7, use: 'fire' }, rifle: { u: .34, gy: 10, use: 'fire' }, shotgun: { u: .14, gy: 5, use: 'fire' }, hunting: { u: .17, gy: 6, use: 'fire' },
  knife: { u: .17, gy: 0, use: 'stab' }, katana: { u: .12, gy: 0, use: 'slash', k: 1.25 }, axe: { u: .12, gy: 0, use: 'chop', k: 1.2 }, bat: { u: .12, gy: 0, use: 'chop', k: 1.3 },
  sledge: { u: .1, gy: 0, use: 'chop', k: 1.05 },
  revolver: { u: .1, gy: 7, use: 'fire' }, smg: { u: .17, gy: 8, use: 'fire' }, minigun: { u: .21, gy: 12, use: 'fire' }, rpg: { u: .38, gy: 10, use: 'fire' },
  flamer: { u: .24, gy: 8, use: 'fire' }, machete: { u: .12, gy: 0, use: 'slash', k: 1.35 }, crowbar: { u: .12, gy: 0, use: 'chop', k: 1.3 },
  chainsaw: { u: .14, gy: -9, use: 'run' }, grenade: { u: 0, gy: 0, use: 'throw' },
};

// ---------- spawning ----------
function spawn(key, x, y) {
  if (PEOPLE.has(key)) {
    const f = x < W / 2 ? 1 : -1;
    const L = S.ghost && S.ghost.key === key ? S.ghost.b.L : null;
    const b = B.makeHuman(clamp(x, 40, W - 40), clamp(y + 95, 260, H), key, f, L);
    if (L) makeGhost(key);
    B.addBody(b); B.sfx('spawn', .6, x); return b;
  }
  const b = B.makeProp(key, clamp(x, 60, W - 60), clamp(y, 30, H - 40), 0);
  B.addBody(b); B.sfx('spawn', .6, x); return b;
}
function startScene() {
  for (const b of world.bodies.slice()) B.removeBody(b);
  B.cleanStain(); B.clearFx();
  const kinds = ['random', 'cop', 'suit', 'tourist', 'random'];
  kinds.forEach((k, i) => { const x = 430 + i * 240; const b = B.makeHuman(x, H, k, x < W / 2 ? 1 : -1); B.addBody(b); });
  B.addBody(B.makeProp('crate', 200, H - 34));
  B.addBody(B.makeProp('pistol', 200, H - 90));
  B.addBody(B.makeProp('barrel', 1690, H - 36));
  B.addBody(B.makeProp('katana', 1560, H - 8));
}

// ---------- physics hooks ----------
B.preSolve = () => {
  for (const b of world.bodies) if (b.type === 'human') B.humanForces(b);
  driveHand();
  const d = S.drag; if (!d) return;
  if (d.seg.body.removed || d.seg.gone) { S.drag = null; return; }
  const s = d.seg, a = s.a, c = s.b, u = d.u, m = S.mouse;
  const k = d.seg.body.type === 'human' ? .3 : .45;
  if (a === c && s.body.item) { steer(a, m.x, m.y); return; }
  if (a === c) { a.x += (m.x - a.x) * k; a.y += (m.y - a.y) * k; a.px += (a.x - a.px) * .08; a.py += (a.y - a.py) * .08; return; }
  if (s.body.item) {
    // held items keep the angle you give them
    const len = Math.hypot(c.x - a.x, c.y - a.y) || 1, dx = Math.cos(S.ang), dy = Math.sin(S.ang);
    steer(a, m.x - dx * len * u, m.y - dy * len * u); steer(c, m.x + dx * len * (1 - u), m.y + dy * len * (1 - u));
    return;
  }
  const px = a.x + (c.x - a.x) * u, py = a.y + (c.y - a.y) * u, ex = m.x - px, ey = m.y - py, den = (1 - u) * (1 - u) + u * u;
  a.x += ex * k * (1 - u) / den; a.y += ey * k * (1 - u) / den; c.x += ex * k * u / den; c.y += ey * k * u / den;
  for (const p of [a, c]) { p.px += (p.x - p.px) * .06; p.py += (p.y - p.py) * .06; }
};

// ---------- the weapon in your hand ----------
// It is a real object in the box: it hits, cuts and gets knocked about like anything else. The hand pulls it
// toward the cursor every physics step at the angle you give it.
const faceOf = a => Math.cos(a) >= 0 ? 1 : -1;
let strokes = 0;
// Move a particle toward a point the way an arm would: it wants to get there in about T seconds, no faster than
// VMAX, and it can only change its speed so quickly (its strength), so whatever it runs into pushes back.
// Runs right after integrate(), when x is this substep's position and px the last one.
function steer(p, tx, ty, T = .045, VMAX = 3400, AMAX = 52000) {
  const h = B.h;
  const vx = p.x - p.px, vy = p.y - p.py;
  let wx = (tx - p.px) * h / T, wy = (ty - p.py) * h / T;
  const w = Math.hypot(wx, wy), wm = VMAX * h; if (w > wm) { wx *= wm / w; wy *= wm / w; }
  let ax = wx - vx, ay = wy - vy;
  const a = Math.hypot(ax, ay), am = AMAX * h * h; if (a > am) { ax *= am / a; ay *= am / a; }
  p.x = p.px + vx + ax; p.y = p.py + vy + ay; p.vx = vx + ax; p.vy = vy + ay;
}
function handAngle() {
  const h = S.hand, base = S.ang, f = faceOf(base);
  let a = base - f * h.recoil;
  if (h.swing) {
    const sw = h.swing, t = sw.t / sw.dur;
    // wind up, strike fast through the arc, then come back to where it was
    const r = t < .28 ? sw.from * Math.sin(t / .28 * Math.PI / 2)
      : t < .55 ? sw.from + (sw.to - sw.from) * Math.pow((t - .28) / .27, 1.7)
      : sw.to * (1 - (t - .55) / .45);
    a = base + f * r;
  }
  return a;
}
function handTarget() {
  const h = S.hand, m = S.mouse;
  if (h.aimFrom) return { x: h.aimFrom.x, y: h.aimFrom.y };
  let x = m.x, y = m.y;
  const a = S.ang;
  if (h.thrust) { const t = h.thrust.t / h.thrust.dur, k = t < .3 ? t / .3 : 1 - (t - .3) / .7; x += Math.cos(a) * 46 * k; y += Math.sin(a) * 46 * k; }
  if (h.swing) {
    // the arm steps into a swing: back a little on the wind-up, well forward through the strike
    const t = h.swing.t / h.swing.dur, k = t < .28 ? -.3 * Math.sin(t / .28 * Math.PI / 2) : t < .55 ? -.3 + 1.3 * ((t - .28) / .27) : 1 - (t - .55) / .45;
    x += Math.cos(a) * 55 * k; y += Math.sin(a) * 55 * k;
  }
  return { x, y };
}
function driveHand() {
  const h = S.hand; if (!h) return;
  const b = h.body;
  if (b.removed || !b.segs[0] || b.segs[0].gone) { S.hand = null; updateUI(); return; }
  const s = b.segs[0], a = s.a, c = s.b, T = handTarget();
  if (a === c) { steer(a, T.x, T.y); return; }
  // turn toward the angle you want at an arm's pace, and over the top: a flip never drives the weapon through the floor
  const want = handAngle(), cur = Math.atan2(c.y - a.y, c.x - a.x), u = HOLD[b.prop].u;
  let d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
  if (Math.abs(d) > 2.2 && Math.sin(cur + d / 2) > 0) d -= Math.sign(d) * Math.PI * 2;
  const ang = cur + clamp(d, -.15, .15);
  const len = Math.hypot(c.x - a.x, c.y - a.y) || 1, dx = Math.cos(ang), dy = Math.sin(ang);
  // a swing whips the far end round faster than the hand itself can move
  const fast = h.swing ? (h.swing.k || 1.6) : h.thrust ? 2.2 : 1, hf = h.thrust ? 2.2 : 1.3;
  steer(a, T.x - dx * len * u, T.y - dy * len * u, .045 / hf, 3400 * hf, 52000 * hf);
  steer(c, T.x + dx * len * (1 - u), T.y + dy * len * (1 - u), .045 / fast, 3400 * fast, 52000 * fast);
}
function handTick(dt) {
  const h = S.hand; if (!h) return;
  h.recoil *= .82;
  if (h.swing && (h.swing.t += dt) >= h.swing.dur) { h.swing = null; h.body.stroke = 0; }
  if (h.thrust && (h.thrust.t += dt) >= h.thrust.dur) { h.thrust = null; h.body.stroke = 0; }
  if (h.aimFrom && Math.hypot(S.mouse.x - h.aimFrom.x, S.mouse.y - h.aimFrom.y) > 12) S.ang = Math.atan2(S.mouse.y - h.aimFrom.y, S.mouse.x - h.aimFrom.x);
  const b = h.body;
  if (b.gun && b.gun.auto && S.mouse.down && !S.placing) shootHand();
  if (b.saw && (S.mouse.down || keys.f) && !S.placing) b.saw.run = Math.max(b.saw.run, .12);
}
function shootHand() {
  const b = S.hand.body;
  if (B.fire(b)) S.hand.recoil = Math.min(.6, S.hand.recoil + b.gun.kick * .07);
}
function takeInHand(key, existing) {
  if (existing) dropHand(); else putAway();
  setPlacing(null);
  const m = S.mouse, face = existing ? faceOf(Math.atan2(existing.segs[0].b.y - existing.segs[0].a.y, existing.segs[0].b.x - existing.segs[0].a.x)) : (m.x < W / 2 ? 1 : -1);
  S.ang = face > 0 ? 0 : Math.PI;
  let b = existing;
  if (!b) {
    const x = clamp(m.x || W / 2, 30, W - 30), y = clamp(m.y || H / 2, 30, H - 30);
    b = B.makeProp(key, x, y, S.ang); B.addBody(b); B.sfx('spawn', .5, x);
  }
  for (const p of b.parts) { if (p.pin) B.pin(p, false); if (p.fr0 == null) p.fr0 = p.fr; p.fr = 0; }   // the hand lifts it: no dragging along the floor
  if (S.drag && S.drag.seg.body === b) S.drag = null;
  S.hand = { body: b, key: b.prop, recoil: 0, swing: null, thrust: null, aimFrom: null, fromWorld: !!existing };
  updateUI();
}
function putAway() { const h = S.hand; if (!h) return; if (h.fromWorld) { dropHand(); return; } S.hand = null; if (!h.body.removed) B.removeBody(h.body); updateUI(); }
function letGo(b) { for (const p of b.parts) if (p.fr0 != null) { p.fr = p.fr0; p.fr0 = null; } if (b.saw) b.segs[0].sinks = false; }
function dropHand() {
  const h = S.hand; if (!h) return;
  S.hand = null; letGo(h.body);
  // it keeps the speed the hand gave it, so a flick throws it
  B.sfx('swish', .4, h.body.parts[0].x); updateUI();
}
function useHand() {
  const h = S.hand, b = h.body, how = HOLD[b.prop].use;
  if (how === 'fire') { shootHand(); return; }
  if (how === 'run') { b.saw.run = Math.max(b.saw.run, .3); return; }
  if (how === 'throw') {
    if (!b.fuse) { B.activate(b); updateUI(); return; }
    // second click: let it fly
    const p = b.parts[0], vx = (p.x - p.px) / B.h, vy = (p.y - p.py) / B.h, sp = Math.hypot(vx, vy);
    const f = faceOf(S.ang), tx = sp > 350 ? vx * 1.4 : f * 900, ty = sp > 350 ? vy * 1.4 : -520;
    p.px = p.x - tx * B.h; p.py = p.y - ty * B.h; S.hand = null; letGo(b); B.sfx('swish', .6, p.x); updateUI(); return;
  }
  if (h.swing || h.thrust) return;
  b.stroke = ++strokes;
  if (how === 'stab') { h.thrust = { t: 0, dur: .24 }; B.sfx('swish', .35, S.mouse.x); }
  else if (how === 'slash') { h.swing = { t: 0, dur: .36, from: -1.5, to: .9, k: HOLD[b.prop].k }; B.sfx('swish', .6, S.mouse.x); }
  else { const heavy = b.prop === 'sledge'; h.swing = { t: 0, dur: heavy ? .62 : .44, from: -2.1, to: .8, k: HOLD[b.prop].k }; B.sfx('swish', heavy ? .8 : .6, S.mouse.x); }
}
const holdable = key => !!HOLD[key];

// ---------- tools ----------
const fleshAt = (x, y, pad = 4) => B.segAt(x, y, pad, s => s.kind === 'flesh');
function useTool(m) {
  const t = S.tool;
  if (t === 'hammer') {
    const h = B.segAt(m.x, m.y, 5);
    B.sfx('thud', .8, m.x);
    if (!h) { B.dust(m.x, m.y, 4); return; }
    const s = h.seg;
    if (s.kind === 'flesh') B.hurt(s, rand(30, 46), 'blunt', m.x, m.y, 0, 1);
    for (const p of s.a === s.b ? [s.a] : [s.a, s.b]) { p.py -= -260 * B.h; p.px -= rand(-80, 80) * B.h; }
  } else if (t === 'boom') {
    B.explode(m.x, m.y, 1);
  } else if (t === 'gun') {
    const fromX = m.x < cam.x ? Math.max(0, cam.x - cw / 2 / scale()) : Math.min(W, cam.x + cw / 2 / scale());
    const ox = clamp(fromX, 4, W - 4), oy = clamp(m.y - 60, 20, H - 20);
    const dx = m.x - ox, dy = m.y - oy, d = Math.hypot(dx, dy) || 1;
    B.shoot(ox, oy, dx / d, dy / d, { dmg: 55, pen: 3, type: 'tool' }, null);
    B.flash(ox, oy, 26); B.sfx('pistol', .9, ox); B.shake = Math.max(B.shake || 0, 2);
  } else if (t === 'pin') {
    const h = B.segAt(m.x, m.y, 5); if (!h) return;
    const s = h.seg, p = s.a === s.b ? s.a : (h.u < .5 ? s.a : s.b);
    B.pin(p, !p.pin); B.sfx('pin', .8, m.x);
  } else if (t === 'heal') {
    const h = fleshAt(m.x, m.y, 8); if (h) B.heal(h.seg.body);
  } else if (t === 'erase') {
    const h = B.segAt(m.x, m.y, 6); if (h) { B.removeBody(h.seg.body); B.sfx('click', .8, m.x); }
  }
}
function knifeStroke(x0, y0, x1, y1, dt) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 2) return;
  const speed = L / Math.max(dt, .008);
  if (speed < 260) return;
  if (B.world.dirty) B.rebuild();
  let any = false;
  const seen = new Set();
  for (const ht of B.raycast(x0, y0, dx / L, dy / L, L, null)) {
    const s = ht.seg;
    if (s.kind !== 'flesh' || s.gone || seen.has(s) || (s.cutT || 0) > world.time) continue;
    seen.add(s);
    const hx = x0 + dx / L * ht.dist, hy = y0 + dy / L * ht.dist;
    s.cutT = world.time + .09;
    B.hurt(s, clamp(speed * .011, 8, 30), 'cut', hx, hy, dx / L, dy / L);
    any = true;
  }
  if (!any && speed > 900) B.sfx('swish', .5, x1);
}

// ---------- input ----------
const keys = {};
function setMouse(e) { const r = cv.getBoundingClientRect(); S.mouse.sx = e.clientX - r.left; S.mouse.sy = e.clientY - r.top; const w = toWorld(S.mouse.sx, S.mouse.sy); S.mouse.x = w.x; S.mouse.y = w.y; }
const startPan = m => { S.pan = { sx: m.sx, sy: m.sy, cx: cam.x, cy: cam.y, moved: 0 }; };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  B.audioInit(); setMouse(e); cv.setPointerCapture(e.pointerId); closeCtx();
  const m = S.mouse;
  if (e.button === 1) { startPan(m); return; }
  if (e.button === 2) {
    if (S.placing) { setPlacing(null); return; }
    if (S.hand) {
      // right-drag aims from where the hand is; a plain right click still opens options for what's under it
      const s0 = S.hand.body.segs[0], u = HOLD[S.hand.key].u, hit = B.segAt(m.x, m.y, 8);
      S.hand.aimFrom = { x: s0.a.x + (s0.b.x - s0.a.x) * u, y: s0.a.y + (s0.b.y - s0.a.y) * u, sx: e.clientX, sy: e.clientY, ang0: S.ang, ctx: hit && hit.seg.body !== S.hand.body ? hit : null };
      return;
    }
    const hb = held();
    if (hb) { if (B.activate(hb)) { S.rTarget = hb; S.mouse.rdown = true; } return; }
    // right click: options for what's under the cursor, or drag to move the view
    startPan(m); S.pan.ctx = B.segAt(m.x, m.y, 8); return;
  }
  if (e.button !== 0) return;
  S.mouse.down = true;
  if (S.placing) {
    spawn(S.placing, m.x, m.y);
    if (!(e.shiftKey || S.keep)) setPlacing(null);
    return;
  }
  if (S.hand) { useHand(); return; }
  if (S.tool === 'hand') {
    const h = B.segAt(m.x, m.y, 8);
    if (h) {
      S.drag = { seg: h.seg, u: h.seg.a === h.seg.b ? 0 : h.u };
      const s = h.seg; if (s.body.item && s.a !== s.b) S.ang = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x);
      if (s.body.item && s.a !== s.b && s.body.gun) S.drag.u = .25;
      for (const p of s.body.parts) if (p.pin && s.body.type === 'prop') B.pin(p, false);
    } else startPan(m);
  } else if (S.tool === 'knife') { S.lastKnife = { x: m.x, y: m.y, t: performance.now() }; S.knife = [{ x: m.x, y: m.y, t: performance.now() }]; }
  else useTool(m);
});
cv.addEventListener('pointermove', e => {
  setMouse(e);
  const m = S.mouse;
  if (S.pan) {
    const s = scale(), dx = m.sx - S.pan.sx, dy = m.sy - S.pan.sy;
    S.pan.moved = Math.max(S.pan.moved, Math.hypot(dx, dy));
    if (S.pan.moved > 4) { stopFollow(); cam.x = cam.tx = S.pan.cx - dx / s; cam.y = cam.ty = S.pan.cy - dy / s; clampCam(); const w = toWorld(m.sx, m.sy); m.x = w.x; m.y = w.y; }
    return;
  }
  if (S.mouse.down && S.tool === 'knife' && S.lastKnife) {
    const now = performance.now(), dt = (now - S.lastKnife.t) / 1000;
    if (!S.paused) knifeStroke(S.lastKnife.x, S.lastKnife.y, m.x, m.y, dt * (S.slow ? 4 : 1));
    S.lastKnife = { x: m.x, y: m.y, t: now };
    S.knife.push({ x: m.x, y: m.y, t: now }); if (S.knife.length > 20) S.knife.shift();
  }
});
const up = e => {
  if (e.button === 0) { S.mouse.down = false; S.drag = null; S.lastKnife = null; }
  if (e.button === 2) {
    S.mouse.rdown = false; S.rTarget = null;
    if (S.hand && S.hand.aimFrom) {
      const af = S.hand.aimFrom; S.hand.aimFrom = null;
      if (af.ctx && Math.hypot(e.clientX - af.sx, e.clientY - af.sy) < 5) { S.ang = af.ang0 ?? S.ang; openCtx(af.ctx.seg.body, af.ctx.seg, e.clientX, e.clientY); }
    }
    if (S.pan && S.pan.moved <= 4 && S.pan.ctx) openCtx(S.pan.ctx.seg.body, S.pan.ctx.seg, e.clientX, e.clientY);
  }
  S.pan = null;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => {
  e.preventDefault(); setMouse(e); closeCtx();
  if (held()) { S.ang += Math.sign(e.deltaY) * .12; return; }
  zoomAt(Math.exp(-e.deltaY * .0015), S.mouse.sx, S.mouse.sy);
}, { passive: false });
window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  const k = e.key.toLowerCase();
  if (k === 'tab') { e.preventDefault(); toggleSpawn(); return; }
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  // the title screen takes the first key itself, so it can't pause the game behind it
  if ($('title') && !$('title').classList.contains('gone')) { enterGame(); return; }
  if (keys[k] && k !== ' ') return; keys[k] = true;
  B.audioInit();
  const tool = TOOLS.find(t => t.key === k); if (tool) { putAway(); setTool(tool.id); return; }
  if (k === ' ') togglePause();
  else if (k === 't') toggleSlow();
  else if (k === 'c') { B.cleanStain(); B.clearFx(); }
  else if (k === 'escape') { if (!$('ctx').classList.contains('hidden')) closeCtx(); else if (S.placing) setPlacing(null); else if (S.hand) putAway(); else { $('help').classList.add('hidden'); $('settings').classList.add('hidden'); stopFollow(); } }
  else if (k === 'h' || k === '?') $('help').classList.toggle('hidden');
  else if (k === 'f') { if (S.hand) useHand(); else { const b = held() || hoveredProp(); if (b) B.activate(b); } }
  else if (k === 'g') { if (S.hand) dropHand(); else { const b = hoveredProp(); if (b && holdable(b.prop)) takeInHand(b.prop, b); } }
  else if (k === 'r') { if (held()) S.ang += Math.PI; }
  else if (k === 'v') { const h = B.segAt(S.mouse.x, S.mouse.y, 10); if (h) follow(h.seg.body); else stopFollow(); }
  else if (k === 'delete' || k === 'backspace') { const h = B.segAt(S.mouse.x, S.mouse.y, 6); if (h) B.removeBody(h.seg.body); }
  else if (k === 'z') { stopFollow(); setView(W / 2, H / 2, 1); }
  else if (k === 'm') toggleMute();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const held = () => S.hand ? S.hand.body : S.drag && S.drag.seg.body.item ? S.drag.seg.body : null;
const hoveredProp = () => { const h = B.segAt(S.mouse.x, S.mouse.y, 8, s => s.body.type === 'prop'); return h ? h.seg.body : null; };
function follow(b) { cam.follow = b; if (cam.tz < 1.8) cam.tz = 2.2; updateUI(); }

// ---------- right-click menu ----------
function actName(b) {
  if (b.gun) return b.gun.rocket ? 'Fire a rocket' : b.gun.flame ? 'Fire it' : 'Fire';
  if (b.saw) return 'Start it';
  if (b.prop === 'grenade') return b.fuse ? null : 'Pull the pin';
  if (b.explosive) return b.boom ? null : 'Set it off';
  return null;
}
function openCtx(b, seg, x, y) {
  const el = $('ctx'), items = [];
  const pinPart = seg.a === seg.b ? seg.a : null;
  const anyPin = b.parts.some(p => p.pin);
  if (b.type === 'human') {
    items.push(['follow', 'eye', cam.follow === b ? 'Stop following' : 'Follow with camera', 'V']);
    items.push(['heal', 'heal', b.alive ? 'Heal' : 'Revive', '']);
    items.push(['pin', 'pin', 'Nail this part to the wall', '']);
    if (anyPin) items.push(['unpin', 'pin', 'Pull all the nails', '']);
    items.push(['grab', 'hand', 'Pick up', '']);
    items.push(['dress', 'people', 'New clothes', '']);
  } else {
    if (holdable(b.prop)) items.push(['take', 'hand', 'Hold in your hand', 'G']);
    const an = actName(b); if (an) items.push(['act', 'fire', an, 'F']);
    items.push(['follow', 'eye', cam.follow === b ? 'Stop following' : 'Follow with camera', 'V']);
    items.push([anyPin ? 'unpin' : 'pin', 'pin', anyPin ? 'Pull the nails' : 'Nail it to the wall', '']);
  }
  items.push(['erase', 'erase', 'Remove', 'Del']);
  el.innerHTML = `<h5>${b.name}</h5>` + items.map(([id, ic, label, k]) => `<button data-a="${id}" class="${id === 'erase' ? 'bad' : ''}">${icon(ic)}${label}${k ? `<span class="k">${k}</span>` : ''}</button>`).join('');
  el.classList.remove('hidden');
  const r = el.getBoundingClientRect();
  el.style.left = Math.min(x, innerWidth - r.width - 8) + 'px'; el.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  el.onclick = ev => {
    const btn = ev.target.closest('[data-a]'); if (!btn) return;
    const a = btn.dataset.a, wx = seg.a.x + (seg.b.x - seg.a.x) * .5, wy = seg.a.y + (seg.b.y - seg.a.y) * .5;
    if (a === 'follow') cam.follow === b ? stopFollow() : follow(b);
    else if (a === 'heal') B.heal(b);
    else if (a === 'pin') { const p = pinPart || (Math.hypot(seg.a.x - S.ctxAt.x, seg.a.y - S.ctxAt.y) < Math.hypot(seg.b.x - S.ctxAt.x, seg.b.y - S.ctxAt.y) ? seg.a : seg.b); B.pin(p, true); B.sfx('pin', .8, wx); }
    else if (a === 'unpin') { for (const p of b.parts) if (p.pin) B.pin(p, false); }
    else if (a === 'grab') setTool('hand');
    else if (a === 'dress') { const n = B.look(b.L.kind); b.L.o = n.o; if (['afro', 'mohawk'].includes(n.hair) || ['soldier', 'prisoner', 'punk', 'athlete'].includes(b.L.kind)) { b.L.hair = n.hair; b.L.dye = n.dye; } if (['afro', 'mohawk'].includes(b.L.hair)) b.L.o.hat = null; B.sfx('click', .8, wx); }
    else if (a === 'act') B.activate(b);
    else if (a === 'take') takeInHand(b.prop, b);
    else if (a === 'erase') { B.removeBody(b); B.sfx('click', .8, wx); }
    closeCtx();
  };
  S.ctxAt = { x: S.mouse.x, y: S.mouse.y };
}
function closeCtx() { $('ctx').classList.add('hidden'); }
document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctx') && e.target !== cv) closeCtx(); });

// ---------- spawn preview ----------
// a real body built off-screen, drawn see-through under the cursor; the person you place is the one you saw
function makeGhost(key) {
  if (!key) { S.ghost = null; return; }
  const b = PEOPLE.has(key) ? B.makeHuman(0, 0, key, 1) : B.makeProp(key, 0, 0, 0);
  S.ghost = { key, b };
}
function setPlacing(key) { S.placing = key; makeGhost(key); updateUI(); }
function drawGhost(m) {
  const g = S.ghost; if (!g) return;
  const human = g.b.type === 'human';
  const x = clamp(m.x, 40, W - 40), y = human ? clamp(m.y + 95, 260, H) : clamp(m.y, 30, H - 40);
  ctx.save(); ctx.globalAlpha = .5; ctx.translate(x, y);
  if (human && x >= W / 2) ctx.scale(-1, 1);
  if (human) B.drawHuman(ctx, g.b); else B.drawProp(ctx, g.b);
  ctx.restore();
}
// thumbnails for the spawn menu, drawn with the game's own renderer
const thumbs = {};
function thumb(key) {
  if (thumbs[key]) return thumbs[key];
  const c = document.createElement('canvas'), w = 220, h = 156; c.width = w; c.height = h;
  const g = c.getContext('2d');
  const b = PEOPLE.has(key) ? B.makeHuman(0, 0, key, 1) : B.makeProp(key, 0, 0, key === 'plank' ? -.35 : ['grenade', 'ball'].includes(key) ? 0 : -.28);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of b.segs) for (const p of [s.a, s.b]) { const r = Math.max(s.ra, s.rb) + 2; x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r); y0 = Math.min(y0, p.y - r); y1 = Math.max(y1, p.y + r); }
  if (b.prop === 'anvil') x0 -= 16;
  const k = Math.min((w - 20) / (x1 - x0), (h - 16) / (y1 - y0), 6);
  g.setTransform(k, 0, 0, k, w / 2 - (x0 + x1) / 2 * k, h / 2 - (y0 + y1) / 2 * k);
  if (b.type === 'human') B.drawHuman(g, b); else B.drawProp(g, b);
  return (thumbs[key] = c.toDataURL());
}

// ---------- interface ----------
function setTool(id) { putAway(); S.tool = id; setPlacing(null); updateUI(); }
function togglePause() { S.paused = !S.paused; updateUI(); }
function toggleSlow() { S.slow = !S.slow; updateUI(); }
function toggleMute() { B.settings.muted = !B.settings.muted; B.setVolume(B.settings.muted ? 0 : B.settings.volume); saveSettings(); updateUI(); }
function toggleSpawn() { S.spawnOpen = !S.spawnOpen; updateUI(); }
function buildUI() {
  $('tools').innerHTML = TOOLS.map(t => `<button class="btn" id="t-${t.id}" data-tool="${t.id}" title="${t.name} (${t.key}): ${t.tip}">${icon(t.id)}<span class="l">${t.name}</span><span class="k">${t.key}</span></button>`).join('');
  $('tools').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
  $('cats').innerHTML = CATS.map(c => `<button data-cat="${c.id}" title="${c.name}">${icon(c.ic)}${c.name}</button>`).join('');
  $('cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; S.cat = b.dataset.cat; updateUI(true); });
  $('items').addEventListener('click', e => {
    const b = e.target.closest('[data-item]'); if (!b) return; B.audioInit();
    const key = b.dataset.item;
    // weapons go straight into your hand; their Place button (and everything else) puts one in the box
    if (holdable(key) && !e.target.closest('.pl')) { if (S.hand && S.hand.key === key) putAway(); else takeInHand(key); return; }
    putAway(); setPlacing(S.placing === key ? null : key);
  });
  $('paused-tag').onclick = togglePause;
  $('b-pause').onclick = togglePause; $('b-slow').onclick = toggleSlow;
  $('b-clean').innerHTML = icon('clean') + '<span class="lbl">Clean up</span>'; $('b-clean').onclick = () => { B.cleanStain(); B.clearFx(); };
  $('b-reset').innerHTML = icon('reset') + '<span class="lbl">Reset</span>'; $('b-reset').onclick = () => { startScene(); setView(W / 2, H - 150, 1.7); };
  $('b-clear').innerHTML = icon('empty') + '<span class="lbl">Empty</span>'; $('b-clear').onclick = () => { for (const b of world.bodies.slice()) B.removeBody(b); B.cleanStain(); B.clearFx(); stopFollow(); };
  $('b-settings').innerHTML = icon('gear'); $('b-settings').onclick = () => $('settings').classList.remove('hidden');
  $('b-help').innerHTML = icon('help'); $('b-help').onclick = () => $('help').classList.toggle('hidden');
  $('b-mute').onclick = toggleMute;
  $('spawn-hide').innerHTML = icon('side'); $('spawn-hide').onclick = toggleSpawn;
  $('spawn-tab').innerHTML = icon('sideR') + '<span>Spawn</span><span class="k">Tab</span>'; $('spawn-tab').onclick = toggleSpawn;
  $('c-in').innerHTML = icon('zin'); $('c-in').onclick = () => { cam.tz = clamp(cam.tz * 1.35, ZMIN, ZMAX); };
  $('c-out').innerHTML = icon('zout'); $('c-out').onclick = () => { cam.tz = clamp(cam.tz / 1.35, ZMIN, ZMAX); };
  $('c-fit').innerHTML = icon('fit'); $('c-fit').onclick = () => { stopFollow(); setView(W / 2, H / 2, 1); };
  $('follow-tag').onclick = stopFollow;
  $('help-close').onclick = () => { $('help').classList.add('hidden'); B.settings.help = false; saveSettings(); };
  $('settings-close').onclick = () => $('settings').classList.add('hidden');
  for (const id of ['help', 'settings']) $(id).addEventListener('pointerdown', e => { if (e.target.id === id) $(id).classList.add('hidden'); });
  $('gore').value = String(B.settings.gore); $('gore').onchange = e => { B.settings.gore = +e.target.value; saveSettings(); };
  $('vol').value = String(Math.round(B.settings.volume * 100)); $('vol').oninput = e => { B.settings.volume = +e.target.value / 100; if (!B.settings.muted) B.setVolume(B.settings.volume); saveSettings(); };
  $('keep').onchange = e => { S.keep = e.target.checked; };
}
let shownCat = null;
function updateUI(force) {
  for (const t of TOOLS) $('t-' + t.id).classList.toggle('on', S.tool === t.id && !S.placing && !S.hand);
  for (const b of document.querySelectorAll('[data-cat]')) b.classList.toggle('on', b.dataset.cat === S.cat);
  const cat = CATS.find(c => c.id === S.cat);
  if (shownCat !== S.cat || force) {
    shownCat = S.cat;
    $('items').innerHTML = cat.items.map(([id, name]) => holdable(id)
      ? `<button data-item="${id}" title="Click to hold it in your hand · Place puts one in the box"><img alt="" src="${thumb(id)}"><span class="hd">IN HAND</span><span class="pl" title="Put one in the box">Place</span><span class="nm">${name}</span></button>`
      : `<button data-item="${id}" title="Click, then click in the box to place it"><img alt="" src="${thumb(id)}"><span class="nm">${name}</span></button>`).join('');
  }
  for (const b of document.querySelectorAll('[data-item]')) {
    const inHand = !!S.hand && S.hand.key === b.dataset.item;
    b.classList.toggle('on', b.dataset.item === S.placing || inHand); b.classList.toggle('held', inHand);
    const pl = b.querySelector('.pl'); if (pl) pl.classList.toggle('on', b.dataset.item === S.placing);
  }
  $('paused-tag').classList.toggle('hidden', !S.paused);
  $('b-pause').classList.toggle('on', S.paused); $('b-pause').innerHTML = icon(S.paused ? 'play' : 'pause') + `<span class="lbl">${S.paused ? 'Resume' : 'Pause'}</span>`;
  $('b-slow').classList.toggle('on', S.slow); $('b-slow').innerHTML = icon('slow') + '<span class="lbl">Slow-mo</span>';
  $('b-mute').innerHTML = icon(B.settings.muted ? 'mute' : 'sound');
  $('spawn').classList.toggle('shut', !S.spawnOpen); $('spawn-tab').classList.toggle('hidden', S.spawnOpen);
  const f = cam.follow; $('follow-tag').classList.toggle('hidden', !f); if (f) $('follow-tag').textContent = `Following ${f.name} · click or Esc to stop`;
  hint();
}
function hint() {
  let t;
  const h = held();
  if (S.placing) t = `Click in the box to place: ${CATS.flatMap(c => c.items).find(i => i[0] === S.placing)[1]}. Shift-click for more · right-click or Esc to cancel.`;
  else if (S.hand) {
    const b = S.hand.body, n = b.name.toLowerCase(), use = HOLD[b.prop].use;
    const what = use === 'fire' ? (b.gun.spin ? 'hold to spin up and fire' : b.gun.flame ? 'hold to spray fire' : b.gun.rocket ? 'click to fire a rocket' : `click to fire${b.gun.auto ? ' (hold for full auto)' : ''}`) : use === 'run' ? 'hold to run the chain, then push it into someone' : use === 'throw' ? (b.fuse ? 'click again to throw it!' : 'click to pull the pin') : use === 'stab' ? 'click to stab, or swing it fast' : 'click to swing, or swing it fast';
    t = `${b.name} in your hand: ${what} · right-drag to aim · wheel/Q/E turn, R flip · G drop · Esc put away`;
  }
  else if (h && h.gun) t = `Holding the ${h.name.toLowerCase()}: F or right-click to fire${h.gun.auto ? ' (hold for full auto)' : ''} · wheel or Q/E to aim, R to turn around.`;
  else if (h) t = `Holding the ${h.name.toLowerCase()}: swing it fast into someone · wheel or Q/E to turn it, R to flip.${h.prop === 'grenade' ? ' F to pull the pin.' : ''}`;
  else if (S.drag) t = 'Let go mid-swing to throw.';
  else t = TOOLS.find(x => x.id === S.tool).tip + ' Right-click anything for more options.';
  if ($('hint').textContent !== t) $('hint').textContent = t;
  $('c-z').textContent = Math.round(cam.z * 100) + '%';
  cv.className = S.hand && !S.placing && !(S.pan && S.pan.moved > 4) ? 'none' : S.pan && S.pan.moved > 4 ? 'pan' : S.tool === 'hand' && !S.placing ? (S.drag ? 'grabbing' : B.segAt(S.mouse.x, S.mouse.y, 8) ? 'grab' : '') : '';
}
const STATUS = b => !b.alive ? 'Dead' : !b.conscious ? 'Unconscious' : b.pain > 45 ? 'In agony' : b.mode === 'stand' ? 'Standing' : b.stun > 0 ? 'Stunned' : 'Down';
const CAUSE = { head: 'head destroyed', brain: 'fatal head injury', decapitated: 'decapitated', 'cut in half': 'cut in half', 'torn apart': 'torn apart', heart: 'chest trauma', organs: 'internal injuries', 'blood loss': 'bled out', burned: 'burned to death' };
let infoT = 0;
function info(dt) {
  infoT -= dt; if (infoT > 0) return; infoT = .15;
  const h = S.drag ? { seg: S.drag.seg } : B.segAt(S.mouse.x, S.mouse.y, 10);
  const b = h && h.seg.body.type === 'human' ? h.seg.body : cam.follow && cam.follow.type === 'human' ? cam.follow : null;
  const el = $('info');
  if (!b || b.removed) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const rows = [];
  for (const n of B.PARTS) {
    const s = b.s[n]; let st = '';
    if (s.gone) st = s.pulped ? 'destroyed' : 'gone';
    else if (!B.attached(b, n) && n !== 'chest') st = 'severed';
    else {
      const bits = [];
      if (s.broken) bits.push(n === 'head' ? 'fractured skull' : n === 'chest' ? 'broken ribs' : 'broken');
      const holes = s.wounds.filter(w => w.type === 'hole').length; if (holes) bits.push(holes === 1 ? 'shot' : `shot ${holes}x`);
      const cuts = s.wounds.filter(w => w.type === 'cut' || w.type === 'stab').length; if (cuts) bits.push(cuts === 1 ? 'cut' : `${cuts} cuts`);
      if (s.wounds.some(w => w.type === 'burn')) bits.push('burned');
      if (!bits.length && s.dmg > 8) bits.push('bruised');
      st = bits.join(', ');
    }
    if (st) rows.push(`<li><span>${B.LABEL[n]}</span><b class="${/gone|severed|destroyed/.test(st) ? 'x' : ''}">${st}</b></li>`);
  }
  const blood = Math.round(b.blood * 100), stt = STATUS(b);
  el.innerHTML = `<h3>${b.name}</h3><p class="meta">${b.L.age} · ${whoIs(b)} · ${Math.round(b.L.height)} cm</p>
    <p class="st ${b.alive ? (stt === 'Standing' ? '' : 'warn') : 'dead'}">${stt}${!b.alive && b.cause ? ' — ' + (CAUSE[b.cause] || b.cause) : ''}</p>
    <div class="bar"><i style="width:${blood}%"></i></div><p class="meta">Blood ${blood}%${b.alive ? ` · pulse ${Math.round(b.bpm)}` : ''}</p>
    ${rows.length ? `<ul>${rows.join('')}</ul>` : '<p class="meta">No injuries</p>'}`;
}

// ---------- loop ----------
let acc = 0, last = performance.now(), fireHeld = 0;
function tick() {
  B.step();
  B.applyHits();
  for (const b of world.bodies.slice()) { if (b.type === 'human') { B.updateHuman(b, B.DT); B.updateBurning(b, B.DT); } else B.updateProp(b, B.DT); }
  B.updateFx(B.DT);
  // automatic fire while F or the right button is held
  handTick(B.DT);
  const g = held() || (S.mouse.rdown ? S.rTarget : null);
  if (g && g.gun && g.gun.auto && (keys.f || (S.mouse.rdown && !S.hand))) { if (S.hand) shootHand(); else B.fire(g); }
  if (keys.q && held()) S.ang -= .05; if (keys.e && held()) S.ang += .05;
}
function frame(t) {
  const dt = Math.min(.1, (t - last) / 1000); last = t;
  if (!S.paused) {
    acc += dt * (S.slow ? .25 : 1);
    let n = 0; while (acc >= B.DT && n < 4) { tick(); acc -= B.DT; n++; }
    if (n === 4) acc = 0;
  }
  B.shake = Math.max(0, (B.shake || 0) - dt * 40);
  moveCam(dt);
  draw(dt);
  info(dt); hint();
  requestAnimationFrame(frame);
}
function draw(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#060606'; ctx.fillRect(0, 0, cv.width, cv.height);
  const s = scale() * dpr, sh = B.shake || 0;
  ctx.setTransform(s, 0, 0, s, cv.width / 2 - cam.x * s + rand(-sh, sh) * s, cv.height / 2 - cam.y * s + rand(-sh, sh) * s);
  B.drawRoom(ctx);
  ctx.drawImage(B.stain, 0, 0);
  B.drawPool(ctx);
  const bodies = world.bodies;
  for (const b of bodies) if (b.type === 'prop' && (b.corners || b.prop === 'ball')) B.drawProp(ctx, b);
  // nothing hangs through the floor
  ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, W + 800, H + 401); ctx.clip();
  for (const b of bodies) if (b.type === 'human') B.drawHuman(ctx, b);
  B.drawGibs(ctx);
  ctx.restore();
  for (const b of bodies) if (b.type === 'prop' && !(b.corners || b.prop === 'ball')) B.drawProp(ctx, b);
  B.drawBlood(ctx);
  B.drawFx(ctx);
  B.drawLight(ctx);
  B.drawFront(ctx);
  // overlays
  const m = S.mouse;
  if (S.tool === 'knife' && S.knife.length > 1 && !S.placing) {
    const now = performance.now();
    ctx.lineCap = 'round';
    for (let i = 1; i < S.knife.length; i++) { const a = S.knife[i - 1], c = S.knife[i], k = 1 - (now - c.t) / 160; if (k <= 0) continue; ctx.strokeStyle = `rgba(235,240,245,${.55 * k})`; ctx.lineWidth = 2.5 * k / scale() * 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
  }
  if (S.placing) drawGhost(m);
  if (S.hand) drawHand();
  if (S.drag) { const d = S.drag.seg, px = d.a.x + (d.b.x - d.a.x) * S.drag.u, py = d.a.y + (d.b.y - d.a.y) * S.drag.u; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1 / scale(); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(m.x, m.y); ctx.stroke(); }
  if (S.tool === 'gun' && !S.placing) { ctx.strokeStyle = 'rgba(255,60,50,.8)'; ctx.lineWidth = 1.5 / scale(); const r = 9 / scale(); ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, 7); ctx.moveTo(m.x - r * 1.6, m.y); ctx.lineTo(m.x + r * 1.6, m.y); ctx.moveTo(m.x, m.y - r * 1.6); ctx.lineTo(m.x, m.y + r * 1.6); ctx.stroke(); }
  if (S.paused) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, cv.width, cv.height); }
}

function drawHand() {
  const h = S.hand, b = h.body, s = b.segs[0]; if (!s) return;
  const a = s.a, c = s.b, hold = HOLD[b.prop];
  if (b.gun) {
    // a faint line where the next shot goes
    let dx = c.x - a.x, dy = c.y - a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const end = Math.min(B.rayWall(c.x, c.y, dx, dy), 1400);
    const g = ctx.createLinearGradient(c.x, c.y, c.x + dx * end, c.y + dy * end);
    g.addColorStop(0, 'rgba(255,60,50,.6)'); g.addColorStop(1, 'rgba(255,60,50,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.5 / scale(); ctx.setLineDash([6 / scale(), 5 / scale()]);
    ctx.beginPath(); ctx.moveTo(c.x + dx * 4, c.y + dy * 4); ctx.lineTo(c.x + dx * end, c.y + dy * end); ctx.stroke(); ctx.setLineDash([]);
  }
  // a gloved hand around the grip, with the forearm running off toward the bottom of the screen
  let ux = 1, uy = 0, gx = a.x, gy = a.y;
  if (a !== c) { const L = Math.hypot(c.x - a.x, c.y - a.y) || 1; ux = (c.x - a.x) / L; uy = (c.y - a.y) / L; gx = a.x + (c.x - a.x) * hold.u; gy = a.y + (c.y - a.y) * hold.u; }
  const sg = ux >= 0 ? 1 : -1, nx = -uy * sg, ny = ux * sg;      // "down" across the weapon, kept toward the floor
  const px = gx + nx * hold.gy, py = gy + ny * hold.gy;
  ctx.save();
  ctx.translate(px, py); ctx.rotate(Math.atan2(uy, ux)); if (sg < 0) ctx.scale(1, -1);
  // local frame: x along the weapon, y toward the floor. The arm comes up from below and behind.
  const ax = -30, ay = 44;
  const fg = ctx.createLinearGradient(-2, 6, ax, ay); fg.addColorStop(0, '#3a3d43'); fg.addColorStop(.55, 'rgba(46,48,54,.85)'); fg.addColorStop(1, 'rgba(46,48,54,0)');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 3); ctx.lineTo(3, 6); ctx.lineTo(ax + 9, ay + 3); ctx.lineTo(ax - 7, ay - 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(3, 6); ctx.lineTo(ax + 9, ay + 3); ctx.stroke();
  // cuff
  ctx.fillStyle = '#26282c'; ctx.beginPath(); ctx.moveTo(-7.5, 1.5); ctx.lineTo(3.5, 4.5); ctx.lineTo(2, 8.5); ctx.lineTo(-9, 5.5); ctx.closePath(); ctx.fill();
  // back of the hand, behind the grip
  ctx.fillStyle = '#2b2d31'; ctx.beginPath(); ctx.ellipse(-1, 1, 6.2, 5.4, -.25, 0, 7); ctx.fill();
  // fingers wrapped round the grip, seen from the side
  for (let k = 0; k < 4; k++) {
    const fx = -4.6 + k * 2.9;
    ctx.fillStyle = k % 2 ? '#25272b' : '#2e3035';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(fx, -3.2, 2.8, 8.6, 1.4) : ctx.rect(fx, -3.2, 2.8, 8.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(fx + .4, -2.8, 2, 1);          // knuckle
  }
  // thumb over the top of the grip
  ctx.fillStyle = '#33363b'; ctx.beginPath(); ctx.ellipse(2.4, -4, 5, 2.1, -.12, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(2.8, -4.7, 3.2, .7, -.12, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- start ----------
resize(); setView(W / 2, H - 150, 1.7, true);
B.buildRoom();
buildUI(); updateUI();
startScene();
for (let i = 0; i < 60; i++) { B.step(); for (const b of world.bodies) if (b.type === 'human') B.updateHuman(b, B.DT); }
function enterGame() {
  const t = $('title'); if (!t || t.classList.contains('gone')) return;
  B.audioInit(); B.setVolume(B.settings.muted ? 0 : B.settings.volume);
  S.paused = false; updateUI();
  t.classList.add('gone'); setTimeout(() => t.remove(), 700);
}
$('title').addEventListener('click', enterGame);
// a button you clicked keeps focus, and Space would press it again: let go of focus after every click
document.addEventListener('click', e => { const bt = e.target.closest && e.target.closest('button'); if (bt) bt.blur(); });
requestAnimationFrame(t => { last = t; frame(t); });
B.S = S; B.cam = cam; B.tick = tick; B.setView = setView; B.draw = draw; B.takeInHand = takeInHand; B.useHand = useHand;
})();

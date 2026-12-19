'use strict';
// THE BOX — objects and weapons, shooting, explosions, and what happens when things hit each other.
(() => {
const B = window.BOX;
const { W, H, rand, pick, clamp, lerp, chance } = B;

function box(b, x, y, w, h, m, kind, r = 2.5, mu = .5) {
  const P = [B.part(b, x - w / 2, y - h / 2, m / 4), B.part(b, x + w / 2, y - h / 2, m / 4), B.part(b, x + w / 2, y + h / 2, m / 4), B.part(b, x - w / 2, y + h / 2, m / 4)];
  for (let i = 0; i < 4; i++) { B.con(b, P[i], P[(i + 1) % 4]); B.seg(b, P[i], P[(i + 1) % 4], r, r, kind, { mu }); }
  B.con(b, P[0], P[2]); B.con(b, P[1], P[3]);
  B.seg(b, P[0], P[2], r, r, kind, { mu, inner: true }); B.seg(b, P[1], P[3], r, r, kind, { mu, inner: true });
  for (const p of P) { p.fr = .6; }
  b.w = w; b.h = h; b.corners = P;
  return P;
}
function stick(b, x, y, len, m1, m2, r, kind, ang = 0) {
  const a = B.part(b, x - Math.cos(ang) * len / 2, y - Math.sin(ang) * len / 2, m1), c = B.part(b, x + Math.cos(ang) * len / 2, y + Math.sin(ang) * len / 2, m2);
  B.con(b, a, c); const s = B.seg(b, a, c, r, r, kind, { mu: .4 });
  a.fr = c.fr = .5; b.len = len;
  return s;
}

const GUNS = {
  pistol: { label: 'Pistol', len: 24, m: [.6, .5], dmg: 46, pen: 2, spread: .01, pellets: 1, auto: false, cool: .16, kick: 1, snd: 'pistol' },
  rifle: { label: 'Assault rifle', len: 84, m: [1.6, 1.2], dmg: 72, pen: 4, spread: .02, pellets: 1, auto: true, cool: .095, kick: 1.1, snd: 'rifle', big: true },
  shotgun: { label: 'Shotgun', len: 82, m: [1.6, 1.4], dmg: 20, pen: 1, spread: .075, pellets: 9, auto: false, cool: .75, kick: 3, snd: 'shotgun', big: true },
  hunting: { label: 'Hunting rifle', len: 104, m: [1.8, 1.3], dmg: 150, pen: 6, spread: .002, pellets: 1, auto: false, cool: 1.1, kick: 2.6, snd: 'hunting', big: true },
  revolver: { label: 'Revolver', len: 30, m: [.8, .6], dmg: 92, pen: 3, spread: .008, pellets: 1, auto: false, cool: .42, kick: 2.2, snd: 'revolver' },
  smg: { label: 'SMG', len: 48, m: [1.3, 1], dmg: 32, pen: 2, spread: .045, pellets: 1, auto: true, cool: .062, kick: .55, snd: 'smg' },
  // six barrels that have to spin up before it fires, then about thirty rounds a second
  minigun: { label: 'Minigun', len: 124, m: [8, 6], dmg: 44, pen: 3, spread: .05, pellets: 1, auto: true, cool: .034, kick: .3, snd: 'minigun', big: true, spin: true, r: 5.5 },
  rpg: { label: 'Rocket launcher', len: 112, m: [3.4, 3], auto: false, cool: 1.4, kick: 1.6, snd: 'rocket', big: true, rocket: true, r: 5.5 },
  flamer: { label: 'Flamethrower', len: 84, m: [3.4, 1.4], auto: true, cool: .016, kick: 0, snd: 'flame', big: true, flame: true, r: 4.5 },
};
B.GUNS = GUNS;

B.ITEMS = {
  pistol: 'Pistol', rifle: 'Assault rifle', shotgun: 'Shotgun', hunting: 'Hunting rifle', katana: 'Katana', axe: 'Fire axe', knife: 'Kitchen knife', bat: 'Baseball bat', sledge: 'Sledgehammer',
  revolver: 'Revolver', smg: 'SMG', minigun: 'Minigun', rpg: 'Rocket launcher', flamer: 'Flamethrower', chainsaw: 'Chainsaw', machete: 'Machete', crowbar: 'Crowbar', rocket: 'Rocket',
  grenade: 'Grenade', barrel: 'Explosive barrel', crate: 'Wooden crate', ball: 'Steel ball', anvil: 'Anvil', block: 'Concrete block', plank: 'Plank', spikes: 'Spike bed',
};

B.makeProp = (type, x, y, ang = 0) => {
  const b = B.newBody('prop'); b.prop = type; b.name = B.ITEMS[type] || type; b.f = 1;
  if (GUNS[type]) {
    const g = GUNS[type]; const s = stick(b, x, y, g.len, g.m[0], g.m[1], g.r || (g.big ? 4 : 3.4), 'metal', ang);
    b.gun = Object.assign({ cd: 0, type }, g); b.item = true;
  } else if (type === 'katana') { const s = stick(b, x, y, 100, 1.1, .6, 2.2, 'metal', ang); s.sharp = .26; b.item = true; b.blade = { stab: true }; }
  else if (type === 'knife') { const s = stick(b, x, y, 32, .3, .2, 1.8, 'metal', ang); s.sharp = .4; b.item = true; b.blade = { stab: true }; }
  else if (type === 'axe') { const s = stick(b, x, y, 80, .8, 2.6, 3, 'metal', ang); s.sharp = .82; b.item = true; b.blade = {}; }
  else if (type === 'bat') { const s = stick(b, x, y, 84, .5, 1.1, 3.6, 'wood', ang); s.rb = 4.2; b.item = true; b.blunt = 1.4; }
  else if (type === 'sledge') { const s = stick(b, x, y, 90, 1, 7, 3, 'metal', ang); s.rb = 6; b.item = true; b.blunt = 2.2; }
  else if (type === 'machete') { const s = stick(b, x, y, 62, .35, .35, 2.1, 'metal', ang); s.sharp = .3; b.item = true; b.blade = {}; }
  else if (type === 'crowbar') { const s = stick(b, x, y, 74, .9, 1.1, 2.2, 'metal', ang); s.rb = 2.8; b.item = true; b.blunt = 1.5; }
  else if (type === 'chainsaw') { const s = stick(b, x, y, 80, 4.6, 1, 4, 'metal', ang); s.ra = 6.5; s.rb = 3; s.sharp = .45; b.item = true; b.blade = {}; b.saw = { run: 0, ph: 0, snd: 0, bite: 0 }; }
  else if (type === 'rocket') { const p = B.part(b, x, y, 1.2); p.fr = .2; B.seg(b, p, p, 3.5, 3.5, 'metal', { mu: .3 }); b.rocket = { dx: Math.cos(ang), dy: Math.sin(ang), t: 0, from: null }; }
  else if (type === 'grenade') { const p = B.part(b, x, y, .6); p.bounce = .3; p.fr = .3; B.seg(b, p, p, 5.5, 5.5, 'metal', { mu: .5 }); b.item = true; b.fuse = 0; }
  else if (type === 'ball') { const p = B.part(b, x, y, 40); p.bounce = .25; p.fr = .02; B.seg(b, p, p, 17, 17, 'metal', { mu: .3 }); b.roll = 0; }
  else if (type === 'crate') box(b, x, y, 64, 64, 22, 'wood', 3, .6);
  else if (type === 'anvil') box(b, x, y, 76, 42, 150, 'metal', 3, .6);
  else if (type === 'block') box(b, x, y, 100, 46, 90, 'stone', 3, .7);
  else if (type === 'barrel') { box(b, x, y, 46, 68, 26, 'metal', 3, .5); b.explosive = true; b.boom = 0; }
  else if (type === 'plank') { const s = stick(b, x, y, 190, 6, 6, 4, 'wood', ang); b.plank = true; }
  else if (type === 'spikes') { box(b, x, y, 180, 18, 160, 'metal', 3, .7); b.spikes = true; for (const s of b.segs) if (!s.inner && Math.abs(s.a.y - s.b.y) < 1 && s.a.y < y) s.spiky = true; }
  for (const p of b.parts) p.seg = b.segs[0];
  return b;
};

// ---------- shooting ----------
B.fire = b => {
  const g = b.gun; if (!g) return false;
  if (g.spin) { g.want = .15; if ((g.spinv || 0) < .8) return false; }
  if (g.cd > 0) return false;
  g.cd = g.cool;
  const s = b.segs[0], a = s.a, m = s.b;
  let dx = m.x - a.x, dy = m.y - a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const ox = m.x + dx * 3, oy = m.y + dy * 3;
  if (g.flame) {
    // a jet of burning fuel: it carries the nozzle's own speed, slows, rises and sets fire to what it touches
    const mvx = (m.x - m.px) / B.h * .5, mvy = (m.y - m.py) / B.h * .5;
    for (let i = 0; i < 2; i++) {
      const sp = rand(-.07, .07), c = Math.cos(sp), sn = Math.sin(sp), v = rand(700, 950);
      B.flameJet(ox + dx * 4, oy + dy * 4, (dx * c - dy * sn) * v + mvx, (dx * sn + dy * c) * v + mvy, b);
    }
    if (B.world.time > (g.sndT || 0)) { g.sndT = B.world.time + .13; B.sfx('flame', .9, ox); }
    return true;
  }
  if (g.rocket) {
    const r = B.makeProp('rocket', m.x + dx * 12, m.y + dy * 12, Math.atan2(dy, dx)); r.rocket.from = b; B.addBody(r);
    const p = r.parts[0], v0 = 1500; p.px = p.x - dx * v0 * B.h; p.py = p.y - dy * v0 * B.h;
    B.flash(ox, oy, 40); B.flash(a.x - dx * 14, a.y - dy * 14, 60, .1);
    B.smoke(a.x - dx * 16, a.y - dy * 16, 10, 18, .15); B.smoke(ox, oy, 3, 10, .2);
    const k = g.kick * 900 * B.h; a.px += dx * k; a.py += dy * k; m.px += dx * k; m.py += dy * k + k * .6;
    B.sfx('rocket', 1, ox); B.shake = Math.max(B.shake || 0, 7);
    return true;
  }
  for (let i = 0; i < g.pellets; i++) {
    const sp = rand(-g.spread, g.spread), c = Math.cos(sp), sn = Math.sin(sp);
    B.shoot(ox, oy, dx * c - dy * sn, dx * sn + dy * c, g, b, g.pellets > 1);
  }
  B.flash(ox + dx * 6, oy + dy * 6, g.big ? 40 : 26); B.smoke(ox + dx * 8, oy + dy * 8, 3, 6, 0);
  const k = g.kick * 900 * B.h;
  a.px += dx * k; a.py += dy * k + k * .3 * (dx > 0 ? 1 : 1); m.px += dx * k * 1.2; m.py += dy * k * 1.2 + k * .8;
  const ex = a.x + dx * L * .55, ey = a.y + dy * L * .55;
  B.casing(ex, ey, -dy * 180 * (dx >= 0 ? -1 : 1) - dx * 60, -200 + rand(-40, 40), g.big);
  B.sfx(g.snd, 1, ox);
  B.shake = Math.max(B.shake || 0, g.big ? 5 : 2.5);
  return true;
};

B.shoot = (x, y, dx, dy, g, src, pellet) => {
  const hits = B.raycast(x, y, dx, dy, 4000, src);
  let e = g.dmg, pen = g.pen, endD = B.rayWall(x, y, dx, dy), stopped = false;
  const headHits = new Map();
  for (const ht of hits) {
    if (ht.dist > endD) break;
    const s = ht.seg, hx = x + dx * ht.dist, hy = y + dy * ht.dist;
    if (s.gone) continue;
    if (s.kind === 'flesh') {
      if (s.body.removed) continue;
      const exit = { x: hx + dx * ht.chord, y: hy + dy * ht.chord };
      const through = pen > 1 && e > 18;
      let pop = false;
      if (s.name === 'head') { const tot = (headHits.get(s) || 0) + e; headHits.set(s, tot); pop = (g.type === 'hunting' && chance(.85)) || (g.type === 'revolver' && chance(.35)) || (g.type === 'rifle' && chance(.3)) || (g.type === 'shotgun' && (B.shotHead = (B.shotHead || 0) + e) > 75 && chance(.7)); }
      B.hurt(s, e, 'bullet', hx, hy, dx, dy, { exit: through ? exit : null, pop });
      push(s, ht.u, dx, dy, e * (g.type === 'hunting' ? 2.2 : 1.1));
      e *= (s.name === 'chest' || s.name === 'abdomen' || s.name === 'head') ? .5 : .68; pen--;
      if (!through) { stopped = true; endD = ht.dist + ht.chord * .5; break; }
    } else if (s.kind === 'metal') {
      push(s, ht.u, dx, dy, e * .8);
      B.spark(hx, hy, -dx, -dy, 10); B.sfx(chance(.5) ? 'ric' : 'clank', .7, hx);
      if (s.body.explosive) s.body.boom = s.body.boom || .05;
      if (s.body.prop === 'grenade' && chance(.5)) s.body.fuse = .01;
      stopped = true; endD = ht.dist; break;
    } else {
      push(s, ht.u, dx, dy, e * .8); B.dust(hx, hy, 8); B.sfx('knock', .6, hx);
      e *= .5; pen--; if (pen <= 0 || e < 10) { stopped = true; endD = ht.dist; break; }
    }
  }
  B.shotHead = 0;
  const ex = x + dx * endD, ey = y + dy * endD;
  if (!stopped) {
    B.bulletHole(clamp(ex, 2, W - 2), clamp(ey, 2, H - 2)); B.spark(ex, ey, -dx, -dy, 6); B.dust(ex, ey, 6);
    if (chance(.25)) B.sfx('ric', .4, ex);
  }
  if (!pellet || chance(.35)) B.tracer(x, y, ex, ey);
};
function push(s, u, dx, dy, imp) {
  const v = imp * 9 * B.h;
  const wa = s.a === s.b ? 1 : 1 - u, wb = s.a === s.b ? 0 : u;
  const ka = v * wa / Math.max(.6, s.a.m * .35), kb = v * wb / Math.max(.6, s.b.m * .35);
  s.a.px -= dx * ka; s.a.py -= dy * ka;
  if (s.a !== s.b) { s.b.px -= dx * kb; s.b.py -= dy * kb; }
}

// ---------- explosions ----------
B.explode = (x, y, power = 1) => {
  const R = 300 * power;
  B.flash(x, y, 220 * power, .18); B.flames(x, y, 14, power); B.smoke(x, y, 16, 26 * power, .6); B.spark(x, y, 0, -1, 40);
  B.scorch(x, Math.min(y, H - 10), 120 * power);
  B.sfx('boom', 1.2, x); B.shake = Math.max(B.shake || 0, 26 * power);
  for (let i = 0; i < 12; i++) B.dust(x, y, 2);
  const chained = [];
  for (const b of B.world.bodies.slice()) {
    for (const p of b.parts) {
      if (!p.used || p.pin) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const f = Math.pow(1 - d / R, 1.6) * 2800 * power / (1 + p.m * .03);
      p.px -= dx / d * f * B.h; p.py -= (dy / d * f + f * .35) * B.h;
    }
    for (const s of b.segs.slice()) {
      if (s.gone) continue;
      const cx = (s.a.x + s.b.x) / 2, cy = (s.a.y + s.b.y) / 2, d = Math.hypot(cx - x, cy - y);
      if (d > R) continue;
      if (s.kind === 'flesh') {
        const dmg = Math.pow(1 - d / R, 1.4) * 150 * power; if (dmg > 3) B.hurt(s, dmg, 'blast', cx, cy, (cx - x) / d, (cy - y) / d);
        if (d < R * .45 && b.type === 'human') b.burning = Math.max(b.burning || 0, rand(1.5, 3.5));
      }
      if (b.explosive && !b.boom && b.boomed !== true) chained.push(b);
      if (b.prop === 'grenade' && !b.fuse) b.fuse = rand(.05, .3);
    }
  }
  for (const b of chained) b.boom = rand(.08, .25);
};

// ---------- contacts ----------
const segSpeed = (s, u) => s.a === s.b ? Math.hypot(s.a.x - s.a.px, s.a.y - s.a.py) / B.h : Math.hypot(lerp(s.a.x - s.a.px, s.b.x - s.b.px, u), lerp(s.a.y - s.a.py, s.b.y - s.b.py, u)) / B.h;
function bluntDmg(sp, mf) { return sp > 600 ? 1.5 * Math.pow((sp - 600) / 100, 1.5) * mf : 0; }
function note(seg, dmg, x, y, dx, dy) { if (dmg > seg.hit) { seg.hit = dmg; seg.hx = x; seg.hy = y; seg.hdx = dx; seg.hdy = dy; } }
B.onContact = (A, C, sp, ts, x, y, nx, ny, s, t, rvx, rvy) => {
  for (const [S, O, u, w, sg] of [[A, C, s, t, 1], [C, A, t, s, -1]]) {
    if (S.kind !== 'flesh') {
      if (sp > 350 && !S.body.noise) { S.body.noise = .06; B.sfx(S.kind === 'metal' ? 'clank' : S.kind === 'wood' ? 'knock' : 'thud', clamp(sp / 1600, .1, .8), x); }
      if (S.body.explosive && sp > 1300) S.body.boom = S.body.boom || .05;
      continue;
    }
    // something sharp moving into flesh
    if (O.sharp != null && w >= O.sharp) {
      const vrel = Math.hypot(rvx, rvy);
      // a swing from your hand cuts each part once on its way through, not again on every rub after
      const stroke = O.body.stroke ? O.body.id + ':' + O.body.stroke : null;
      if (vrel > 380 && (S.cutT || 0) < B.world.time && (!stroke || S.stroke !== stroke)) {
        S.cutT = B.world.time + .07; if (stroke) S.stroke = stroke;
        const along = O.body.blade && O.body.blade.stab && w > .9 && Math.abs((O.b.x - O.a.x) * rvx + (O.b.y - O.a.y) * rvy) / (Math.hypot(O.b.x - O.a.x, O.b.y - O.a.y) * vrel) > .8;
        const dmg = clamp((vrel - 380) * .045, 4, 60) * (O.body.prop === 'axe' ? 1.5 : 1);
        const d = Math.hypot(rvx, rvy) || 1;
        B.hurt(S, dmg, along ? 'stab' : 'cut', x, y, -rvx / d * sg, -rvy / d * sg);
      }
      continue;
    }
    if (O.spiky && O.body.spikes) {
      if (sp > 200 && (S.cutT || 0) < B.world.time) { S.cutT = B.world.time + .15; B.hurt(S, clamp(sp * .03, 6, 50), 'stab', x, y, 0, 1); }
    }
    const mo = O.body.type === 'prop' ? B.segMass(O) * (O.body.blunt || 1) : B.segMass(O);
    const ratio = mo / (S.bmass || B.segMass(S)), mf = O.body.type === 'prop' ? clamp(Math.max(ratio, mo / 8), .25, 30) : clamp(ratio, .25, 7);   // heavy objects crush
    // a heavy object carries its energy into whatever it lands on
    // (only for real weight: a bat or an axe handle hurts by its speed, not by crushing)
    const crush = O.body.type === 'prop' && sp > 200 ? mo * clamp((mo - 5) / 10, 0, 1) * Math.pow((sp - 200) / 100, 2) * .1 : 0;
    const dmg = Math.max(bluntDmg(sp, mf), crush);
    if (dmg > 2) note(S, dmg, x, y, -nx * sg, -ny * sg);
  }
};
B.onWall = (p, v, nx, ny) => {
  const s = p.seg; if (!s || s.gone) return;
  if (s.kind === 'flesh') { const dmg = bluntDmg(v, 1); if (dmg > 2) note(s, dmg, p.x - nx * p.r, p.y - ny * p.r, -nx, -ny); if (v > 500) B.sfx('thud', clamp(v / 2000, .15, .9), p.x); }
  else {
    if (v > 350 && !p.body.noise) { p.body.noise = .06; B.sfx(s.kind === 'metal' ? 'clank' : s.kind === 'wood' ? 'knock' : 'thud', clamp(v / 1600, .1, .8), p.x); }
    if (p.body.explosive && v > 1300) p.body.boom = p.body.boom || .05;
  }
};
// after a physics frame: turn the hardest knocks into injuries
B.applyHits = () => {
  const now = B.world.time;
  for (const s of B.world.segs) if (s.hit > 3 && !s.gone && s.kind === 'flesh') {
    // one hard landing counts once, not once per frame it keeps touching
    let dmg = s.hit;
    if (now < (s.hitT || 0)) { if (s.hit <= s.hitLast) continue; dmg = s.hit - s.hitLast; }   // same crash: only the extra counts
    s.hitLast = Math.max(s.hit, now < (s.hitT || 0) ? s.hitLast : 0); s.hitT = now + .25;
    B.hurt(s, dmg, 'blunt', s.hx, s.hy, s.hdx, s.hdy);
    if (s.hit > 12) B.sfx('hit', clamp(s.hit / 50, .2, 1), s.hx);
  }
};

// ---------- per frame for props ----------
B.updateProp = (b, dt) => {
  if (b.noise) b.noise = Math.max(0, b.noise - dt);
  if (b.gun && b.gun.cd > 0) b.gun.cd -= dt;
  if (b.fuse > 0) {
    b.fuse -= dt; b.tick = (b.tick || 0) - dt;
    if (b.tick < 0) { b.tick = b.fuse < 1 ? .12 : .4; B.sfx('beep', .5, b.parts[0].x); }
    if (b.fuse <= 0) { const p = b.parts[0]; B.removeBody(b); B.explode(p.x, p.y, .85); for (let i = 0; i < 10; i++) B.gib(p.x, p.y, rand(-500, 500), rand(-600, 0), 'metal', 1.4); }
  }
  if (b.boom > 0) {
    b.boom -= dt;
    if (b.boom <= 0 && !b.boomed) { b.boomed = true; const c = b.corners; const x = (c[0].x + c[2].x) / 2, y = (c[0].y + c[2].y) / 2; B.removeBody(b); B.explode(x, y, 1.15); }
  }
  if (b.prop === 'ball') { const p = b.parts[0]; b.roll += (p.x - p.px) / 17; }
  if (b.gun && b.gun.spin) {
    const g = b.gun;
    if (g.want > 0) { g.want -= dt; g.spinv = Math.min(1, (g.spinv || 0) + dt / .5); } else g.spinv = Math.max(0, (g.spinv || 0) - dt / 1.4);
    g.rot = (g.rot || 0) + g.spinv * dt * 50;
    if (g.spinv > .03) { g.whir = (g.whir || 0) - dt; if (g.whir <= 0) { g.whir = .08; B.sfx('whir', .4 + g.spinv * .5, b.parts[0].x, { p: g.spinv }); } }
  }
  if (b.saw) updateSaw(b, dt);
  if (b.rocket) updateRocket(b, dt);
};

// ---------- chainsaw: while it runs, the chain chews through whatever the bar is pressed into ----------
function updateSaw(b, dt) {
  const w = b.saw;
  const s = b.segs[0], now = B.world.time;
  if (w.run <= 0) { w.bite = 0; s.sinks = false; return; }
  w.run -= dt; w.ph += dt * 90; s.sinks = true;
  let dx = s.b.x - s.a.x, dy = s.b.y - s.a.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  let bite = 0;
  for (let i = 0; i < 6; i++) {
    const t = .42 + i * .11, x = s.a.x + dx * L * t, y = s.a.y + dy * L * t;
    const hit = B.segAt(x, y, 3.5, g => g.body !== b && g.kind === 'flesh');
    if (!hit) continue;
    const g = hit.seg; bite++;
    if ((g.sawT || 0) > now) continue;
    g.sawT = now + .07;
    const side = chance(.5) ? 1 : -1;
    B.hurt(g, rand(5, 8), 'cut', x, y, -dy * side, dx * side, { saw: true });
    B.blood(x, y, -dy * side * rand(150, 420) + dx * 120, -dy * 60 - rand(80, 260), 6, 200, 1.7);
    if (chance(.12)) B.gib(x, y, -dy * side * rand(200, 400), rand(-350, -100), chance(.25) ? 'bone' : 'flesh', rand(1, 2));
    // the chain kicks and drags what it's chewing along the bar
    s.b.px += rand(-.25, .25); s.b.py += rand(-.25, .25);
    g.a.px -= dx * .04; g.a.py -= dy * .04;
  }
  w.bite = bite;
  // meat and bone drag on the chain: it sinks in slowly instead of sliding through
  if (bite) for (const p of [s.a, s.b]) { p.px += (p.x - p.px) * .3; p.py += (p.y - p.py) * .3; }
  w.snd -= dt; if (w.snd <= 0) { w.snd = .085; B.sfx(bite ? 'grind' : 'saw', .8, s.a.x); }
}

// ---------- rockets fly straight and go off against the first thing in their way ----------
function updateRocket(b, dt) {
  const R = b.rocket, p = b.parts[0]; R.t += dt;
  const sp = Math.min(3000, 1500 + R.t * 3000);
  const vx = (p.x - p.px) / B.h, vy = (p.y - p.py) / B.h, v = Math.hypot(vx, vy) || 1;
  R.dx = vx / v; R.dy = vy / v;
  p.px = p.x - R.dx * sp * B.h; p.py = p.y - R.dy * sp * B.h;
  B.smoke(p.x - R.dx * 10, p.y - R.dy * 10, 1, 6, .12);
  if (chance(.5)) B.spark(p.x - R.dx * 9, p.y - R.dy * 9, -R.dx, -R.dy, 1);
  const look = sp * dt * 1.2 + 8;
  let hitD = null;
  for (const h of B.raycast(p.x, p.y, R.dx, R.dy, look, b)) {
    if (h.seg.gone || (h.seg.body === R.from && R.t < .3)) continue;
    hitD = h.dist; break;
  }
  const wd = B.rayWall(p.x, p.y, R.dx, R.dy);
  if (wd < look && (hitD === null || wd < hitD)) hitD = wd;
  if (hitD === null && R.t < 6) return;
  const ex = p.x + R.dx * (hitD || 0), ey = p.y + R.dy * (hitD || 0);
  B.removeBody(b); B.explode(ex, ey, 1.25);
  for (let i = 0; i < 8; i++) B.gib(ex, ey, rand(-500, 500), rand(-600, 0), 'metal', 1.2);
}

// ---------- fire ----------
// something touched by flame: people catch fire, barrels and grenades cook off
B.burnAt = (seg, x, y) => {
  const b = seg.body, now = B.world.time;
  if (b.explosive && !b.boom && chance(.04)) b.boom = rand(.3, .9);
  if (b.prop === 'grenade' && !b.fuse && chance(.03)) b.fuse = .4;
  if (seg.kind !== 'flesh' || (seg.burnT || 0) > now) return;
  seg.burnT = now + .08;
  b.burning = Math.min(9, Math.max(b.burning || 0, 2.5) + .5);      // fuel sticks: once it catches, it keeps going
  B.hurt(seg, 1.8, 'burn', x, y);
};
// a person on fire: flames all over, slow burns, screaming
B.updateBurning = (b, dt) => {
  if (!(b.burning > 0)) return;
  b.burning = Math.max(0, b.burning - dt);
  b.fireT = (b.fireT || 0) - dt;
  if (b.fireT > 0) return;
  b.fireT = .045;
  const segs = b.segs.filter(s => !s.gone && s.kind === 'flesh'); if (!segs.length) { b.burning = 0; return; }
  const s = pick(segs), t = Math.random(), x = s.a.x + (s.b.x - s.a.x) * t, y = s.a.y + (s.b.y - s.a.y) * t;
  const k = Math.min(1, b.burning / 4);
  B.flames(x, y - 4, 1, .3 + k * .3);
  if (chance(.1)) B.smoke(x, y - 10, 1, 9, .6);
  if ((s.burnT || 0) < B.world.time) { s.burnT = B.world.time + .25; B.hurt(s, 1.4 + k * 1.6, 'burn', x, y); }
  b.burnSnd = (b.burnSnd || 0) - .045; if (b.burnSnd <= 0) { b.burnSnd = .3; B.sfx('fire', .25 + k * .5, x); }
  if (b.alive && b.conscious && b.voiceT <= 0 && chance(.3)) { b.voiceT = rand(.6, 1.3); B.sfx('scream', .9, x, { fem: b.L.fem }); }
};

B.activate = b => {
  if (b.gun) return B.fire(b);
  if (b.saw) { b.saw.run = 3; return true; }
  if (b.prop === 'grenade' && !b.fuse) { b.fuse = 3; B.sfx('pin', 1, b.parts[0].x); return true; }
  if (b.explosive && !b.boom) { b.boom = .02; return true; }
  return false;
};
})();

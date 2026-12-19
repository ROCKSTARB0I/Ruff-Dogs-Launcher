'use strict';
// THE BOX — blood, pools, stains, gibs, sparks, smoke, and synthesized sound.
(() => {
const B = window.BOX;
const { W, H, rand, pick, clamp, chance } = B;

// ---------- the stain layer: blood, bullet holes and scorch marks painted onto the room ----------
const stain = B.stain = document.createElement('canvas');
stain.width = W; stain.height = H + 40;
const sx = stain.getContext('2d');
B.cleanStain = () => { sx.clearRect(0, 0, stain.width, stain.height); pool.fill(0); drips.length = 0; };

const BLOODS = ['#5e0303', '#6a0505', '#760808', '#560202', '#7e0b0b', '#4a0101'];
// one drop of blood hitting a surface: an uneven blob with a darker rim, a tail, and satellite droplets
function splat(x, y, vx, vy, size, floor) {
  const sp = Math.hypot(vx, vy), ang = Math.atan2(vy, vx);
  const stretch = clamp(1 + sp / 650, 1, 3.6), col = pick(BLOODS);
  sx.save(); sx.translate(x, y);
  if (floor) sx.scale(1, .3); else sx.rotate(ang);
  sx.globalAlpha = rand(.7, .95); sx.fillStyle = col;
  sx.beginPath();
  const n = 3 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) { const ox = rand(-.4, .5) * size * stretch, oy = rand(-.35, .35) * size, r = size * rand(.55, 1); sx.moveTo(ox + r, oy); sx.ellipse(ox, oy, r * (1 + (stretch - 1) * .4), r, 0, 0, 6.283); }
  sx.fill();
  // dried rim
  sx.globalAlpha = .35; sx.strokeStyle = '#2a0000'; sx.lineWidth = Math.max(.4, size * .18); sx.stroke();
  sx.globalAlpha = rand(.7, .9); sx.fillStyle = col;
  if (sp > 380) {
    // the tail points the way it was travelling, with little drops thrown ahead
    sx.beginPath(); sx.moveTo(size * .4, -size * .45); sx.quadraticCurveTo(size * stretch * 1.6, 0, size * .4, size * .45); sx.fill();
    const k = 2 + (Math.random() * 5 | 0);
    for (let i = 0; i < k; i++) { const d = size * stretch * rand(1.3, 3.4), r = size * rand(.1, .32); sx.beginPath(); sx.ellipse(d, rand(-size, size) * .7, r * 1.6, r, 0, 0, 6.283); sx.fill(); }
  } else if (size > 1.6) {
    const k = 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < k; i++) { const a = rand(0, 6.28), d = size * rand(1.2, 2.4); sx.beginPath(); sx.arc(Math.cos(a) * d, Math.sin(a) * d, size * rand(.08, .22), 0, 6.283); sx.fill(); }
  }
  sx.restore(); sx.globalAlpha = 1;
  if (!floor && size > 2 && chance(.3) && drips.length < 300) drips.push({ x, y, len: rand(20, 160), w: size * rand(.4, .65), v: rand(10, 26), c: col });
}
B.splat = splat;
const drips = [];
B.bulletHole = (x, y, metal) => {
  sx.save(); sx.translate(x, y);
  const g = sx.createRadialGradient(0, 0, 0, 0, 0, 7);
  g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.3, 'rgba(20,18,16,.8)'); g.addColorStop(.55, 'rgba(60,58,55,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = g; sx.beginPath(); sx.arc(0, 0, 7, 0, 7); sx.fill();
  sx.strokeStyle = 'rgba(200,200,195,.25)'; sx.lineWidth = .6;
  for (let i = 0; i < 5; i++) { const a = rand(0, 6.3); sx.beginPath(); sx.moveTo(Math.cos(a) * 2.5, Math.sin(a) * 2.5); sx.lineTo(Math.cos(a) * rand(5, 10), Math.sin(a) * rand(5, 10)); sx.stroke(); }
  sx.restore();
};
B.scorch = (x, y, r) => {
  sx.save();
  const g = sx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(8,6,5,.85)'); g.addColorStop(.5, 'rgba(15,12,10,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = g; sx.beginPath(); sx.arc(x, y, r, 0, 7); sx.fill(); sx.restore();
};

// ---------- floor pool: blood that reaches the floor spreads out along it ----------
const PB = 4, NP = Math.ceil(W / PB);
const pool = B.pool = new Float32Array(NP);
B.addPool = (x, ml) => { const i = clamp(x / PB | 0, 0, NP - 1); pool[i] += ml; };
function spreadPool(dt) {
  for (let k = 0; k < 2; k++) for (let i = 1; i < NP - 1; i++) {
    const v = pool[i]; if (v < 14) continue;
    const f = Math.min(.2, (v - 14) * .0012) * dt * 30; if (f <= 0) continue;
    const l = pool[i - 1], r = pool[i + 1];
    if (l < v) { const m = (v - l) * f; pool[i] -= m; pool[i - 1] += m; }
    if (r < pool[i]) { const m = (pool[i] - r) * f; pool[i] -= m; pool[i + 1] += m; }
  }
}

// ---------- blood droplets ----------
const MAXB = 5000;
const bx = new Float32Array(MAXB), by = new Float32Array(MAXB), bvx = new Float32Array(MAXB), bvy = new Float32Array(MAXB);
const bs = new Float32Array(MAXB), bt = new Float32Array(MAXB), bland = new Float32Array(MAXB);
let nb = 0;
B.blood = (x, y, vx, vy, n = 1, spread = 60, size = 1.6) => {
  if (B.settings && B.settings.gore === 0) return;
  for (let i = 0; i < n; i++) {
    if (nb >= MAXB) return;
    bx[nb] = x + rand(-1.5, 1.5); by[nb] = y + rand(-1.5, 1.5);
    bvx[nb] = vx + rand(-spread, spread); bvy[nb] = vy + rand(-spread, spread);
    bs[nb] = size * rand(.5, 1.4); bt[nb] = 0;
    bland[nb] = chance(.33) ? rand(.12, .9) : 99;   // some drops land on the back wall mid-flight
    nb++;
  }
};
B.bloodCount = () => nb;
function killB(i) { nb--; bx[i] = bx[nb]; by[i] = by[nb]; bvx[i] = bvx[nb]; bvy[i] = bvy[nb]; bs[i] = bs[nb]; bt[i] = bt[nb]; bland[i] = bland[nb]; }
function updBlood(dt) {
  const g = B.GRAV * dt;
  for (let i = nb - 1; i >= 0; i--) {
    bvy[i] += g; bvx[i] *= .995;
    bx[i] += bvx[i] * dt; by[i] += bvy[i] * dt; bt[i] += dt;
    const sz = bs[i];
    if (by[i] >= H - 1) { B.addPool(bx[i], sz * sz * .9); if (chance(.5)) splat(bx[i] + rand(-3, 3), H - rand(1, 16), bvx[i], 0, sz * 1.4, true); killB(i); continue; }
    if (bx[i] < 1 || bx[i] > W - 1 || by[i] < 1) { splat(clamp(bx[i], 1, W - 1), clamp(by[i], 1, H), bvx[i], bvy[i], sz * 1.2); killB(i); continue; }
    if (bt[i] > bland[i]) { splat(bx[i], by[i], bvx[i], bvy[i], sz); killB(i); continue; }
  }
}

// ---------- gibs (chunks of flesh, bone, brain) ----------
const gibs = B.gibs = [];
const GIBC = { flesh: ['#7d1414', '#8f1d1d', '#6a0f0f', '#9c2a25'], bone: ['#ece5d2', '#ddd4bd', '#e6dcc4'], brain: ['#c99b98', '#d4a5a0', '#bf8d8a'], gut: ['#c27a70', '#b86a62', '#cf8a7f'], metal: ['#3a3d33', '#4a4c44', '#2f312b'] };
B.gib = (x, y, vx, vy, kind = 'flesh', size = 4, skin) => {
  if (B.settings && B.settings.gore === 0) return;
  if (gibs.length > 360) gibs.shift();
  const n = 7 + (Math.random() * 4 | 0), pts = [];
  const ex = kind === 'bone' ? rand(1.6, 2.6) : kind === 'gut' ? 2.4 : rand(1, 1.5);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = size * rand(kind === 'bone' || kind === 'metal' ? .35 : .6, 1.1); pts.push(Math.cos(a) * r * ex, Math.sin(a) * r * (kind === 'bone' ? .45 : 1)); }
  gibs.push({ x, y, vx, vy, a: rand(0, 6.3), va: rand(-12, 12), r: size, pts, kind, seed: Math.random() * 999,
    col: kind === 'skin' ? (skin || '#c99') : pick(GIBC[kind] || GIBC.flesh), t: 0, rest: 0, stuck: false, bleed: kind === 'bone' || kind === 'metal' ? 0 : rand(.8, 3) });
};
function updGibs(dt) {
  const g = B.GRAV * dt;
  for (const q of gibs) {
    q.t += dt;
    if (q.rest > 1.5) { if (!q.stuck) { q.stuck = true; if (q.kind !== 'metal') { splat(q.x, H - rand(1, 6), 0, 0, q.r * 1.1, true); B.addPool(q.x, q.r * 1.5); } } continue; }
    q.vy += g; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
    if (q.y > H - q.r * .5) {
      q.y = H - q.r * .5;
      if (q.vy > 160 && q.kind !== 'metal' && chance(.7)) { splat(q.x, H - rand(2, 14), q.vx, 0, q.r * .9, true); B.addPool(q.x, q.r * 2); }
      if (q.vy > 300) B.sfx('splat', Math.min(1, q.vy / 1600) * .4, q.x);
      // wet meat doesn't bounce much; it slides and leaves a smear
      q.vy *= q.kind === 'bone' || q.kind === 'metal' ? -.3 : -.1; q.vx *= .55; q.va *= .4;
      if (Math.abs(q.vx) > 40 && q.kind !== 'metal' && chance(.5)) splat(q.x, H - rand(1, 10), q.vx, 0, q.r * .5, true);
      if (Math.abs(q.vy) < 30 && Math.abs(q.vx) < 20) q.rest += dt; else q.rest = 0;
    }
    // meat thrown at a wall sticks for a moment, then slides down
    if (q.x < q.r) { q.x = q.r; splat(1, q.y, q.vx, q.vy, q.r * 1.1); q.vx *= -.15; }
    if (q.x > W - q.r) { q.x = W - q.r; splat(W - 1, q.y, q.vx, q.vy, q.r * 1.1); q.vx *= -.15; }
    if (q.y < q.r) { q.y = q.r; q.vy *= -.2; splat(q.x, 1, q.vx, q.vy, q.r); }
    if (q.bleed > 0 && q.t < q.bleed && chance(.4)) B.blood(q.x, q.y, q.vx * .3, q.vy * .3, 1, 30, 1.1);
  }
}

// ---------- sparks, smoke, flashes, tracers, casings ----------
const fx = B.fx = [];
B.spark = (x, y, dx, dy, n = 8) => { for (let i = 0; i < n; i++) { const a = Math.atan2(dy, dx) + rand(-1.2, 1.2), s = rand(200, 900); fx.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: rand(.1, .35) }); } };
B.smoke = (x, y, n = 4, size = 10, dark = .5) => { for (let i = 0; i < n; i++) fx.push({ k: 'smoke', x: x + rand(-5, 5), y: y + rand(-5, 5), vx: rand(-30, 30), vy: rand(-60, -10), r: size * rand(.6, 1.3), t: 0, life: rand(.8, 2.2), dark }); };
B.dust = (x, y, n = 6) => { for (let i = 0; i < n; i++) fx.push({ k: 'dust', x, y, vx: rand(-120, 120), vy: rand(-160, -20), r: rand(1, 2.4), t: 0, life: rand(.3, .8) }); };
B.flash = (x, y, r, life = .06) => fx.push({ k: 'flash', x, y, r, t: 0, life });
B.tracer = (x1, y1, x2, y2) => fx.push({ k: 'tracer', x: x1, y: y1, x2, y2, t: 0, life: .07 });
B.casing = (x, y, vx, vy, big) => fx.push({ k: 'shell', x, y, vx, vy, a: rand(0, 6), va: rand(-30, 30), t: 0, life: 8, big, clinked: 0 });
B.flames = (x, y, n = 6, s = 1) => { for (let i = 0; i < n; i++) fx.push({ k: 'fire', x: x + rand(-20, 20) * s, y: y + rand(-20, 20) * s, vx: rand(-100, 100) * s, vy: rand(-220, -40) * s, r: rand(14, 34) * s, t: 0, life: rand(.25, .6) }); };
// burning fuel from the flamethrower: it slows, rises, spreads along the floor and burns what it touches
B.flameJet = (x, y, vx, vy, src) => fx.push({ k: 'flame', x, y, vx, vy, r: 3, t: 0, life: rand(.42, .6), src, hits: 0, n: 0, seed: Math.random() });
function updFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    if (f.t > f.life) { fx.splice(i, 1); continue; }
    if (f.k === 'spark') { f.vy += B.GRAV * dt * .6; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y > H) { f.y = H; f.vy *= -.4; } }
    else if (f.k === 'smoke') { f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 14; f.vx *= .99; }
    else if (f.k === 'dust') { f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    else if (f.k === 'fire') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 200 * dt; }
    else if (f.k === 'flame') {
      const drag = 1 - 2.2 * dt; f.vx *= drag; f.vy = f.vy * drag - 300 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.r = 3 + 30 * Math.pow(f.t / f.life, .7);
      if (f.y > H - 5) { f.y = H - 5; f.vy = -Math.abs(f.vy) * .15; f.vx *= 1.04; }
      if (f.x < 4 || f.x > W - 4) { f.x = clamp(f.x, 4, W - 4); f.vx *= -.2; }
      if (f.t > .02 && f.hits < 3 && (f.n++ & 1) === 0) {
        const hit = B.segAt(f.x, f.y, f.r * .3, g => g.body !== f.src);
        if (hit) { B.burnAt(hit.seg, f.x, f.y); f.hits++; f.vx *= .35; f.vy *= .35; }
      }
      if (f.t > f.life * .75 && Math.random() < .03) B.smoke(f.x + rand(-6, 6), f.y - f.r * .9, 1, 6, .55);
    }
    else if (f.k === 'shell') {
      f.vy += B.GRAV * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt;
      if (f.y > H - 1.5) { f.y = H - 1.5; if (f.vy > 120 && f.clinked < 3) { B.sfx('shell', .25, f.x); f.clinked++; } f.vy *= -.35; f.vx *= .6; f.va *= .6; }
      if (f.x < 2 || f.x > W - 2) f.vx *= -.5;
    }
  }
  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i], step = d.v * dt;
    sx.strokeStyle = d.c; sx.lineWidth = d.w; sx.lineCap = 'round'; sx.globalAlpha = .8;
    sx.beginPath(); sx.moveTo(d.x, d.y); d.y += step; d.len -= step; d.w *= .996; d.x += rand(-.15, .15); sx.lineTo(d.x, d.y); sx.stroke();
    if (d.len <= step) { sx.fillStyle = d.c; sx.beginPath(); sx.arc(d.x, d.y, d.w * .9, 0, 7); sx.fill(); }
    sx.globalAlpha = 1;
    if (d.len <= 0 || d.y > H - 2) drips.splice(i, 1);
  }
}

B.updateFx = dt => { updBlood(dt); updGibs(dt); updFx(dt); spreadPool(dt); };

// ---------- drawing ----------
const grr = (seed, i) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
// floor puddles: flat glossy ellipses lying on the floor, merging into each other
B.drawPool = ctx => {
  const fy = H - 12;
  const shape = (grow, minV) => {
    ctx.beginPath();
    for (let i = 0; i < NP; i++) {
      const v = pool[i]; if (v < minV) continue;
      const x = i * PB + PB / 2, d = Math.min(34, Math.sqrt(v) * 1.3) + grow;
      const n1 = grr(i, 1), n2 = grr(i >> 1, 2), oy = (n2 - .5) * Math.min(8, d * .3);
      ctx.moveTo(x + d * .8 + PB, fy + oy); ctx.ellipse(x, fy + oy, d * .8 + PB, Math.min(15, d * (.3 + n1 * .3) + .8), 0, 0, 6.283);
    }
  };
  shape(1.2, 4); ctx.fillStyle = '#2c0101'; ctx.fill();          // dark soaked edge
  shape(0, 4); ctx.fillStyle = '#560303'; ctx.fill();
  shape(-2, 14); ctx.fillStyle = '#6b0606'; ctx.fill();
  // the ceiling lights reflected in the wet surface
  ctx.fillStyle = 'rgba(255,190,185,.16)'; ctx.beginPath();
  for (let i = 0; i < NP; i++) { const v = pool[i]; if (v > 18 && grr(i, 3) > .35) { const x = i * PB, d = Math.min(30, Math.sqrt(v) * 1.5); ctx.rect(x, fy - Math.min(7, d * .22) + (grr(i >> 1, 2) - .5) * 4, PB, 1.1); } }
  ctx.fill();
};
B.drawBlood = ctx => {
  // dark body, then a lighter core: reads as a wet drop rather than a dot
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass ? '#9a1010' : '#5a0303';
    ctx.beginPath();
    for (let i = 0; i < nb; i++) {
      const s = bs[i] * (pass ? .55 : 1), vx = bvx[i], vy = bvy[i], sp = Math.hypot(vx, vy);
      if (sp > 300) { // stretched along its flight
        const k = Math.min(.018, 4 / sp) * (pass ? .6 : 1), ux = vx / sp, uy = vy / sp;
        ctx.moveTo(bx[i] + ux * s, by[i] + uy * s); ctx.lineTo(bx[i] - vx * k - uy * s * .5, by[i] - vy * k + ux * s * .5); ctx.lineTo(bx[i] - vx * k * 1.15, by[i] - vy * k * 1.15); ctx.lineTo(bx[i] - vx * k + uy * s * .5, by[i] - vy * k - ux * s * .5); ctx.closePath();
        ctx.moveTo(bx[i] + s, by[i]); ctx.arc(bx[i], by[i], s, 0, 6.283);
      } else { ctx.moveTo(bx[i] + s, by[i]); ctx.arc(bx[i], by[i], s, 0, 6.283); }
    }
    ctx.fill();
  }
};
B.drawGibs = ctx => {
  for (const q of gibs) {
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
    const r = q.r, P = new Path2D(), pts = q.pts;
    P.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) { const j = (i + 2) % pts.length; P.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[j]) / 2, (pts[i + 1] + pts[j + 1]) / 2); }
    P.closePath();
    if (q.kind === 'gut') {
      // a loop of intestine
      ctx.lineCap = 'round'; ctx.strokeStyle = q.col; ctx.lineWidth = r * .9;
      const k = .8 + grr(q.seed, 1) * 1.2, bend = grr(q.seed, 2) - .5; ctx.lineWidth = r * (.6 + grr(q.seed, 3) * .35); ctx.beginPath(); ctx.moveTo(-r * 1.8 * k, r * .2); ctx.bezierCurveTo(-r * k, -r * 2.6 * bend, r * .4 * k, r * 2.4 * bend, r * 1.8 * k, -r * .3); ctx.stroke();
      ctx.strokeStyle = 'rgba(110,30,30,.45)'; ctx.lineWidth = r * .12; ctx.setLineDash([r * .3, r * .5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,220,210,.25)'; ctx.lineWidth = r * .2; ctx.beginPath(); ctx.moveTo(-r * 1.4, -r * .1); ctx.bezierCurveTo(-r * .8, -r * 1.1, r * .3, r * .8, r * 1.5, -r * .55); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(30,0,0,.55)'; ctx.save(); ctx.scale(1.12, 1.12); ctx.fill(P); ctx.restore();   // dark wet edge
      ctx.fillStyle = q.col; ctx.fill(P);
      if (q.kind === 'flesh') {
        ctx.save(); ctx.clip(P); ctx.strokeStyle = 'rgba(50,0,0,.45)'; ctx.lineWidth = r * .1;
        for (let i = 0; i < 4; i++) { const y = (grr(q.seed, i) - .5) * r * 1.6; ctx.beginPath(); ctx.moveTo(-r * 1.4, y); ctx.lineTo(r * 1.4, y + (grr(q.seed, i + 5) - .5) * r); ctx.stroke(); }
        ctx.fillStyle = '#d9c48c'; ctx.beginPath(); ctx.arc((grr(q.seed, 9) - .5) * r, (grr(q.seed, 10) - .5) * r, r * .28, 0, 7); ctx.fill();   // fat
        ctx.restore();
      } else if (q.kind === 'skin') {
        // skin on one face, raw meat on the other
        ctx.save(); ctx.clip(P); ctx.fillStyle = '#8f1d1d'; ctx.fillRect(-r * 2, r * .15, r * 4, r * 2); ctx.fillStyle = '#e0cc94'; ctx.fillRect(-r * 2, r * .05, r * 4, r * .22); ctx.restore();
      } else if (q.kind === 'bone') {
        ctx.fillStyle = 'rgba(130,20,15,.7)'; ctx.beginPath(); ctx.ellipse(r * 1.2, 0, r * .4, r * .3, 0, 0, 7); ctx.fill();   // marrow end
        ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(-r * 1.5, r * .1, r * 2.6, r * .25);
      } else if (q.kind === 'brain') {
        ctx.save(); ctx.clip(P); ctx.strokeStyle = 'rgba(120,55,60,.7)'; ctx.lineWidth = r * .14;
        for (let i = 0; i < 3; i++) { const y = (i - 1) * r * .5; ctx.beginPath(); ctx.moveTo(-r, y); ctx.bezierCurveTo(-r * .4, y - r * .4, 0, y + r * .4, r, y); ctx.stroke(); }
        ctx.fillStyle = 'rgba(120,0,0,.45)'; ctx.beginPath(); ctx.arc(r * .3, r * .3, r * .4, 0, 7); ctx.fill();
        ctx.restore();
      }
      if (q.kind !== 'metal') { ctx.fillStyle = 'rgba(255,225,215,.28)'; ctx.beginPath(); ctx.ellipse(-r * .35, -r * .35, r * .3, r * .15, -.5, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }
};
B.drawFx = ctx => {
  for (const f of fx) {
    const k = 1 - f.t / f.life;
    if (f.k === 'spark') { ctx.strokeStyle = `rgba(255,${200 + k * 55 | 0},${120 * k | 0},${k})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * .015, f.y - f.vy * .015); ctx.stroke(); }
    else if (f.k === 'smoke') { const c = f.dark ? 40 : 150; ctx.fillStyle = `rgba(${c},${c},${c + 4},${.35 * k})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    else if (f.k === 'dust') { ctx.fillStyle = `rgba(150,148,140,${k})`; ctx.fillRect(f.x, f.y, f.r, f.r); }
    else if (f.k === 'flash') { const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); g.addColorStop(0, `rgba(255,250,220,${k})`); g.addColorStop(.3, `rgba(255,200,90,${.8 * k})`); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    else if (f.k === 'flame') {
      const a = f.t / f.life, r = f.r;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      if (a < .15) { g.addColorStop(0, `rgba(190,215,255,${.9 * k})`); g.addColorStop(.5, `rgba(110,150,255,${.45 * k})`); }
      else { g.addColorStop(0, `rgba(255,${235 - a * 90 | 0},${150 - a * 130 | 0},${.85 * k})`); g.addColorStop(.45, `rgba(255,${120 - a * 60 | 0},20,${.55 * k})`); }
      g.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(f.x, f.y, r * (1 + .3 * Math.sin(f.seed * 9 + f.t * 30)), r * .85, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    else if (f.k === 'fire') { const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); g.addColorStop(0, `rgba(255,240,180,${k})`); g.addColorStop(.4, `rgba(255,140,40,${.7 * k})`); g.addColorStop(1, 'rgba(120,30,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    else if (f.k === 'tracer') { ctx.strokeStyle = `rgba(255,236,170,${.7 * k})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke(); }
    else if (f.k === 'shell') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.fillStyle = '#c9a046'; ctx.fillRect(-1.6, -.8, f.big ? 5 : 3.2, f.big ? 1.6 : 1.3); ctx.restore(); }
  }
};
B.clearFx = () => { nb = 0; gibs.length = 0; fx.length = 0; };

// ---------- sound: everything is synthesized ----------
let ac = null, master, verb, noiseBuf, lastPlay = {};
B.audioInit = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = B.settings ? B.settings.volume : .7;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  master.connect(comp); comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a concrete room: short, hard reverb
  verb = ac.createConvolver();
  const L = ac.sampleRate * 1.6 | 0, ir = ac.createBuffer(2, L, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2) * (i < 400 ? i / 400 : 1); }
  verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .32; verb.connect(vg); vg.connect(master);
};
B.setVolume = v => { if (master) master.gain.value = v; };
function out(x, wet = .5) {
  const g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (p) { p.pan.value = x == null ? 0 : clamp((x / W) * 1.4 - .7, -.8, .8); g.connect(p); p.connect(master); if (wet) { const s = ac.createGain(); s.gain.value = wet; p.connect(s); s.connect(verb); } }
  else { g.connect(master); if (wet) g.connect(verb); }
  return g;
}
function nz(dest, t, dur, type, f0, f1, q, vol, att = .002) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rand(.8, 1.2);
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, rand(0, 1.5)); s.stop(t + dur + .05);
}
function tone(dest, t, dur, type, f0, f1, vol, att = .003) {
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05);
}
function voice(dest, t, dur, f0, f1, vow, vol, vib = 0) {
  const o = ac.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rand(5, 8); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  const mix = ac.createGain(); mix.gain.value = 1;
  for (const [fr, q, a] of vow) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = q; const fg = ac.createGain(); fg.gain.value = a; o.connect(f); f.connect(fg); fg.connect(mix); }
  // breath
  const s = ac.createBufferSource(); s.buffer = noiseBuf; const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = vow[0][0] * 1.5; bf.Q.value = 1.5; const bg = ac.createGain(); bg.gain.value = .25;
  s.connect(bf); bf.connect(bg); bg.connect(mix); s.start(t); s.stop(t + dur + .05);
  mix.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05);
}
const VOW = { ah: [[750, 6, 1], [1150, 8, .6], [2600, 10, .25]], uh: [[580, 6, 1], [1000, 8, .5], [2400, 10, .2]], eh: [[530, 6, 1], [1850, 9, .6], [2500, 10, .3]], oh: [[480, 6, 1], [850, 8, .6], [2400, 10, .2]] };

B.sfx = (name, vol = 1, x = null, o = {}) => {
  if (!ac || ac.state !== 'running' || vol < .02) return;
  const now = ac.currentTime;
  const gap = { thud: .04, splat: .05, squish: .03, clank: .05, knock: .05, shell: .02, crack: .04, grunt: .05 }[name] || 0;
  if (gap && now - (lastPlay[name] || 0) < gap) return; lastPlay[name] = now;
  const t = now + .001;
  switch (name) {
    case 'pistol': { const d = out(x, .9); nz(d, t, .22, 'bandpass', 2600, 500, .8, 1.1 * vol); tone(d, t, .14, 'sine', 160, 45, .9 * vol); nz(d, t, .05, 'highpass', 5000, 3000, .7, .5 * vol); break; }
    case 'rifle': { const d = out(x, .9); nz(d, t, .26, 'bandpass', 3200, 600, .7, 1.2 * vol); tone(d, t, .12, 'sine', 140, 40, 1 * vol); nz(d, t, .04, 'highpass', 6000, 4000, .7, .7 * vol); break; }
    case 'shotgun': { const d = out(x, 1); nz(d, t, .45, 'lowpass', 2400, 200, .7, 1.4 * vol); tone(d, t, .22, 'sine', 110, 35, 1.2 * vol); break; }
    case 'hunting': { const d = out(x, 1.1); nz(d, t, .5, 'bandpass', 2200, 300, .6, 1.5 * vol); tone(d, t, .25, 'sine', 120, 30, 1.3 * vol); nz(d, t, .06, 'highpass', 6000, 4000, .7, .8 * vol); break; }
    case 'revolver': { const d = out(x, 1); nz(d, t, .34, 'bandpass', 2000, 300, .7, 1.4 * vol); tone(d, t, .2, 'sine', 120, 35, 1.2 * vol); nz(d, t, .05, 'highpass', 5500, 3500, .7, .7 * vol); break; }
    case 'smg': { const d = out(x, .7); nz(d, t, .13, 'bandpass', 3400, 900, .8, .9 * vol); tone(d, t, .07, 'sine', 180, 60, .6 * vol); break; }
    case 'minigun': { const d = out(x, .6); nz(d, t, .09, 'bandpass', 2800, 1100, .9, .85 * vol); tone(d, t, .05, 'sine', 150, 70, .55 * vol); break; }
    case 'whir': { const d = out(x, .2), p = o.p ?? 1; tone(d, t, .1, 'sawtooth', 50 + p * 130, 52 + p * 135, .05 * vol, .01); tone(d, t, .1, 'sine', 380 + p * 700, 390 + p * 720, .045 * vol, .01); break; }
    case 'rocket': { const d = out(x, 1); nz(d, t, .9, 'bandpass', 600, 2600, 1.2, 1.1 * vol, .01); nz(d, t, .25, 'lowpass', 1500, 200, .7, 1 * vol); tone(d, t, .3, 'sine', 90, 40, .8 * vol); break; }
    case 'flame': { const d = out(x, .4); nz(d, t, .2, 'lowpass', 700, 500, .8, .6 * vol, .03); nz(d, t, .18, 'bandpass', 2400, 1800, 2, .16 * vol, .03); break; }
    case 'fire': { const d = out(x, .3); for (let i = 0; i < 3; i++) nz(d, t + rand(0, .2), .02, 'highpass', 3000, 2500, 1, .22 * vol); nz(d, t, .3, 'lowpass', 400, 300, 1, .22 * vol, .05); break; }
    case 'saw': { const d = out(x, .2); tone(d, t, .1, 'sawtooth', 95, 100, .14 * vol, .005); tone(d, t, .1, 'square', 190, 200, .04 * vol, .005); nz(d, t, .09, 'bandpass', 1800, 1800, 3, .07 * vol, .005); break; }
    case 'grind': { const d = out(x, .3); tone(d, t, .1, 'sawtooth', 78, 70, .17 * vol, .005); nz(d, t, .1, 'bandpass', 900, 600, 2, .6 * vol, .005); nz(d, t, .09, 'highpass', 3500, 3000, 1, .25 * vol, .005); break; }
    case 'hit': { const d = out(x, .2); nz(d, t, .09, 'lowpass', 900, 200, 1, .9 * vol); tone(d, t, .07, 'sine', 120, 50, .6 * vol); break; }
    case 'squish': { const d = out(x, .25); nz(d, t, rand(.12, .24), 'bandpass', rand(500, 900), 160, 4, .9 * vol); nz(d, t + .03, .12, 'lowpass', 600, 150, 1, .5 * vol); break; }
    case 'splat': { const d = out(x, .2); nz(d, t, .1, 'bandpass', rand(400, 800), 200, 3, .7 * vol); break; }
    case 'gore': { const d = out(x, .5); nz(d, t, .5, 'lowpass', 900, 90, 1.5, 1.3 * vol); nz(d, t, .25, 'bandpass', 700, 200, 4, 1 * vol); nz(d, t + .02, .05, 'highpass', 2500, 1800, 1, .9 * vol); tone(d, t, .2, 'sine', 90, 35, .8 * vol); break; }
    case 'crack': { const d = out(x, .3); nz(d, t, .05, 'highpass', 2600, 1600, 1, 1.1 * vol); nz(d, t + .015, .04, 'bandpass', 1500, 900, 2, .7 * vol); break; }
    case 'tear': { const d = out(x, .3); nz(d, t, .25, 'bandpass', 1800, 400, 2, .9 * vol); nz(d, t, .3, 'lowpass', 700, 120, 1, .8 * vol); break; }
    case 'thud': { const d = out(x, .35); tone(d, t, .16, 'sine', 95, 38, .9 * vol); nz(d, t, .1, 'lowpass', 500, 120, 1, .6 * vol); break; }
    case 'slice': { const d = out(x, .3); nz(d, t, .14, 'highpass', 2500, 6500, 1, .55 * vol); nz(d, t + .02, .12, 'bandpass', 700, 300, 3, .6 * vol); break; }
    case 'swish': { const d = out(x, .1); nz(d, t, .18, 'bandpass', 900, 2800, 2, .35 * vol); break; }
    case 'boom': {
      const d = out(x, 1.3); nz(d, t, 1.8, 'lowpass', 1400, 60, .7, 1.6 * vol, .004); tone(d, t, .9, 'sine', 70, 22, 1.4 * vol);
      nz(d, t, .2, 'highpass', 3000, 1000, .5, .8 * vol); nz(d, t + .1, 1.2, 'bandpass', 300, 80, 1, .7 * vol); break;
    }
    case 'clank': { const d = out(x, .4); const b = rand(.85, 1.15); for (const [f, v] of [[620, .5], [1340, .35], [2210, .25], [3100, .15]]) tone(d, t, rand(.2, .45), 'sine', f * b, f * b * .98, v * vol); break; }
    case 'knock': { const d = out(x, .3); nz(d, t, .07, 'bandpass', 600, 300, 3, .9 * vol); tone(d, t, .08, 'triangle', 230, 140, .4 * vol); break; }
    case 'shell': { const d = out(x, .15); tone(d, t, .06, 'sine', rand(3800, 5200), 3600, .25 * vol); tone(d, t, .1, 'sine', rand(6500, 7500), 6000, .1 * vol); break; }
    case 'ric': { const d = out(x, .4); tone(d, t, .3, 'sine', rand(2400, 3400), rand(900, 1400), .18 * vol); nz(d, t, .04, 'highpass', 4000, 3000, 1, .4 * vol); break; }
    case 'click': { const d = out(x, .1); tone(d, t, .03, 'square', 1800, 1200, .15 * vol); break; }
    case 'pin': { const d = out(x, .2); tone(d, t, .08, 'square', 900, 600, .2 * vol); nz(d, t, .04, 'highpass', 3000, 2000, 1, .3 * vol); break; }
    case 'heal': { const d = out(x, .4); tone(d, t, .4, 'sine', 520, 1040, .25 * vol); tone(d, t + .08, .4, 'sine', 780, 1560, .18 * vol); break; }
    case 'spawn': { const d = out(x, .2); tone(d, t, .1, 'sine', 300, 500, .15 * vol); break; }
    case 'beep': { const d = out(x, .2); tone(d, t, .06, 'square', 2200, 2200, .12 * vol); break; }
    case 'grunt': {
      const d = out(x, .4); const f = o.fem ? rand(210, 260) : rand(105, 140); const v = pick([VOW.uh, VOW.ah, VOW.eh]);
      voice(d, t, rand(.18, .32), f * 1.1, f * .8, v, .5 * vol); break;
    }
    case 'scream': {
      const d = out(x, .6); const f = (o.fem ? rand(380, 480) : rand(220, 300)); const v = pick([VOW.ah, VOW.eh, VOW.ah]);
      const dur = rand(.6, 1.2); voice(d, t, dur, f, f * rand(.7, .9), v, .55 * vol, f * .04); break;
    }
    case 'groan': {
      const d = out(x, .4); const f = o.fem ? rand(170, 210) : rand(85, 110);
      voice(d, t, rand(.8, 1.4), f, f * .75, pick([VOW.oh, VOW.uh]), .35 * vol, 3); break;
    }
    case 'gasp': { const d = out(x, .3); nz(d, t, .5, 'bandpass', 1400, 900, 2, .35 * vol, .05); break; }
  }
};
})();

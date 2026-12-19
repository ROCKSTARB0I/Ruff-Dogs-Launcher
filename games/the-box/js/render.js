'use strict';
// THE BOX — drawing: the concrete room, people (skin, clothes, faces, wounds), and props.
(() => {
const B = window.BOX;
const { W, H, rand, clamp, lerp } = B;

// ---------- colour helpers ----------
const rgb = (c, k = 1, a = 1) => `rgba(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0},${a})`;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const HX = {}; const hx = h => HX[h] || (HX[h] = hex(h));
const PALE = [196, 200, 206];
function skinOf(b) {
  let c = b.L.skin;
  if (b.pale > 0) c = mix(c, mix(c, PALE, .7), b.pale);
  if (!b.alive && b.deadT > 4) c = mix(c, [150, 160, 175], Math.min(.25, (b.deadT - 4) / 80));
  return c;
}
B.skinCss = b => rgb(skinOf(b));

// ---------- the room ----------
let room = null, light = null;
const M = { l: 90, r: 90, t: 80, b: 140 };
B.ROOM = M;
function noiseFill(g, x, y, w, h, n, base, var_) {
  for (let i = 0; i < n; i++) { const v = base + rand(-var_, var_); g.fillStyle = `rgba(${v},${v},${v + 2},${rand(.05, .22)})`; g.fillRect(x + rand(0, w), y + rand(0, h), rand(1, 3), rand(1, 3)); }
}
B.buildRoom = () => {
  room = document.createElement('canvas'); room.width = W + M.l + M.r; room.height = H + M.t + M.b;
  const g = room.getContext('2d'); g.translate(M.l, M.t);
  // back wall: poured concrete in form panels
  const wg = g.createLinearGradient(0, 0, 0, H); wg.addColorStop(0, '#4c4f52'); wg.addColorStop(.6, '#5d6063'); wg.addColorStop(1, '#4f5154');
  g.fillStyle = wg; g.fillRect(0, 0, W, H);
  const PW = 240, PH = 180;
  for (let y = 0; y < H; y += PH) for (let x = 0; x < W; x += PW) {
    const v = rand(-8, 8); g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`; g.fillRect(x, y, PW, PH);
    // water streaks
    if (Math.random() < .5) { const sx = x + rand(20, PW - 20), sg = g.createLinearGradient(0, y, 0, y + PH * rand(.6, 2)); sg.addColorStop(0, 'rgba(20,22,24,.18)'); sg.addColorStop(1, 'rgba(20,22,24,0)'); g.fillStyle = sg; g.fillRect(sx, y, rand(6, 30), PH * 2); }
    // form-tie holes
    for (const [tx, ty] of [[30, 30], [PW - 30, 30], [30, PH - 30], [PW - 30, PH - 30]]) {
      g.fillStyle = 'rgba(20,20,22,.55)'; g.beginPath(); g.arc(x + tx, y + ty, 3.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.arc(x + tx + .8, y + ty + 1, 3.2, 0, 7); g.fill();
    }
  }
  g.strokeStyle = 'rgba(25,26,28,.45)'; g.lineWidth = 2;
  for (let x = PW; x < W; x += PW) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = PH; y < H; y += PH) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
  for (let x = PW; x < W; x += PW) { g.beginPath(); g.moveTo(x + 2, 0); g.lineTo(x + 2, H); g.stroke(); }
  noiseFill(g, 0, 0, W, H, 26000, 120, 70);
  // old stains and cracks
  for (let i = 0; i < 24; i++) { const x = rand(0, W), y = rand(0, H), r = rand(20, 90), sg = g.createRadialGradient(x, y, 0, x, y, r); sg.addColorStop(0, 'rgba(30,28,24,.12)'); sg.addColorStop(1, 'rgba(30,28,24,0)'); g.fillStyle = sg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = 'rgba(20,20,22,.4)'; g.lineWidth = .8;
  for (let i = 0; i < 14; i++) { let x = rand(0, W), y = rand(0, H); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rand(-14, 14); y += rand(4, 18); g.lineTo(x, y); } g.stroke(); }
  // stencils
  g.save(); g.fillStyle = 'rgba(225,222,212,.13)'; g.font = '900 150px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('THE BOX', W / 2, 330);
  g.font = '700 34px "Arial Narrow", Arial, sans-serif'; g.fillStyle = 'rgba(225,222,212,.16)'; g.fillText('TEST CHAMBER 01  ·  NO EXIT', W / 2, 385); g.restore();
  g.save(); g.fillStyle = 'rgba(215,40,40,.16)'; g.font = '700 26px "Arial Narrow", Arial, sans-serif'; g.fillText('KEEP CLEAR OF DRAIN', W / 2 - 120, H - 70); g.restore();
  // height marks
  g.fillStyle = 'rgba(230,228,220,.35)'; g.font = '600 15px Arial, sans-serif';
  for (let y = 0; y <= 400; y += 25) { const yy = H - y, big = y % 100 === 0; g.fillRect(14, yy - 1, big ? 34 : 18, 2); if (big) g.fillText(y / 100 + ' m', 54, yy + 5); }
  // hazard band
  const band = H - 34;
  g.save(); g.beginPath(); g.rect(0, band - 22, W, 18); g.clip();
  g.fillStyle = '#c9a419'; g.fillRect(0, band - 22, W, 18); g.fillStyle = '#1b1b1b';
  for (let x = -40; x < W + 40; x += 36) { g.beginPath(); g.moveTo(x, band - 4); g.lineTo(x + 18, band - 4); g.lineTo(x + 36, band - 22); g.lineTo(x + 18, band - 22); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.35)'; noiseFill(g, 0, band - 22, W, 18, 3000, 40, 30); g.restore();
  // floor: seen from slightly above, it recedes to the wall
  const fg = g.createLinearGradient(0, band, 0, H); fg.addColorStop(0, '#3e4042'); fg.addColorStop(1, '#6a6c6d');
  g.fillStyle = fg; g.fillRect(0, band, W, H - band);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.2;
  for (let x = 0; x <= W; x += 200) { g.beginPath(); g.moveTo(x + (x - W / 2) * -.06, band); g.lineTo(x, H); g.stroke(); }
  g.beginPath(); g.moveTo(0, band + 12); g.lineTo(W, band + 12); g.stroke();
  noiseFill(g, 0, band, W, H - band, 6000, 110, 60);
  // drain
  g.fillStyle = '#1a1b1c'; g.beginPath(); g.ellipse(W / 2, H - 15, 50, 9, 0, 0, 7); g.fill();
  g.strokeStyle = '#454749'; g.lineWidth = 2; for (let i = -40; i <= 40; i += 10) { g.beginPath(); g.moveTo(W / 2 + i, H - 22); g.lineTo(W / 2 + i, H - 8); g.stroke(); }
  // floor slab front
  const sg = g.createLinearGradient(0, H, 0, H + M.b); sg.addColorStop(0, '#2c2d2f'); sg.addColorStop(.08, '#1d1e20'); sg.addColorStop(1, '#0c0c0d');
  g.fillStyle = sg; g.fillRect(-M.l, H, W + M.l + M.r, M.b);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-M.l, H, W + M.l + M.r, 1.5);
  // side walls and ceiling
  const side = (x0, w, dir) => {
    const s = g.createLinearGradient(x0, 0, x0 + w, 0);
    s.addColorStop(dir > 0 ? 1 : 0, '#2b2d2f'); s.addColorStop(dir > 0 ? 0 : 1, '#151617');
    g.fillStyle = s; g.fillRect(x0, -M.t, w, H + M.t);
    noiseFill(g, x0, -M.t, w, H + M.t, 900, 90, 40);
  };
  side(-M.l, M.l, 1); side(W, M.r, -1);
  const cg = g.createLinearGradient(0, -M.t, 0, 0); cg.addColorStop(0, '#101112'); cg.addColorStop(1, '#2a2c2e');
  g.fillStyle = cg; g.fillRect(-M.l, -M.t, W + M.l + M.r, M.t);
  // light fixtures
  for (let i = 0; i < 4; i++) {
    const x = W * (i + .5) / 4;
    g.fillStyle = '#1b1c1d'; g.fillRect(x - 90, -12, 180, 12);
    g.fillStyle = '#eef3f2'; g.fillRect(x - 80, -4, 160, 5);
    g.fillStyle = 'rgba(230,245,240,.5)'; g.fillRect(x - 84, 1, 168, 3);
  }
  // light pools on the wall: drawn later as an overlay
  light = document.createElement('canvas'); light.width = room.width; light.height = room.height;
  const l = light.getContext('2d'); l.translate(M.l, M.t);
  for (let i = 0; i < 4; i++) {
    const x = W * (i + .5) / 4, lg = l.createRadialGradient(x, 0, 10, x, 260, 620);
    lg.addColorStop(0, 'rgba(255,252,236,.16)'); lg.addColorStop(.45, 'rgba(255,252,236,.05)'); lg.addColorStop(1, 'rgba(255,252,236,0)');
    l.fillStyle = lg; l.fillRect(x - 700, 0, 1400, H);
  }
  const vg = l.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .55, W * .7);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
  l.fillStyle = vg; l.fillRect(-M.l, -M.t, light.width, light.height);
};
B.drawRoom = ctx => ctx.drawImage(room, -M.l, -M.t);
B.drawLight = ctx => ctx.drawImage(light, -M.l, -M.t);
B.drawFront = ctx => {
  // the side walls and ceiling edge sit in front of everything
  ctx.drawImage(room, 0, 0, M.l, room.height, -M.l, -M.t, M.l, room.height);
  ctx.drawImage(room, W + M.l, 0, M.r, room.height, W, -M.t, M.r, room.height);
  ctx.drawImage(room, 0, 0, room.width, M.t, -M.l, -M.t, room.width, M.t);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-3, 0, 3, H); ctx.fillRect(W, 0, 3, H);
};

// ---------- shape helpers ----------
const prof = (k, u) => { const n = k.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, x | 0); return lerp(k[i], k[i + 1], x - i); };
// a body part outline around a centreline: fw = widths on the front side, bw = widths on the back side
function tube(pts, fw, bw, f, capA = true, capB = true) {
  const n = pts.length, Lp = [], Rp = [];
  let dx0 = 0, dy0 = 0, dx1 = 0, dy1 = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q.x - o.x, dy = q.y - o.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    if (i === 0) { dx0 = dx; dy0 = dy; } if (i === n - 1) { dx1 = dx; dy1 = dy; }
    const fx = f * dy, fy = -f * dx;
    Lp.push(p.x + fx * fw[i], p.y + fy * fw[i]); Rp.push(p.x - fx * bw[i], p.y - fy * bw[i]);
  }
  const P = new Path2D();
  P.moveTo(Lp[0], Lp[1]);
  for (let i = 1; i < n - 1; i++) P.quadraticCurveTo(Lp[i * 2], Lp[i * 2 + 1], (Lp[i * 2] + Lp[i * 2 + 2]) / 2, (Lp[i * 2 + 1] + Lp[i * 2 + 3]) / 2);
  P.lineTo(Lp[(n - 1) * 2], Lp[(n - 1) * 2 + 1]);
  const e = pts[n - 1], ew = (fw[n - 1] + bw[n - 1]) * (capB ? .62 : .1);
  P.bezierCurveTo(Lp[(n - 1) * 2] + dx1 * ew, Lp[(n - 1) * 2 + 1] + dy1 * ew, Rp[(n - 1) * 2] + dx1 * ew, Rp[(n - 1) * 2 + 1] + dy1 * ew, Rp[(n - 1) * 2], Rp[(n - 1) * 2 + 1]);
  for (let i = n - 2; i > 0; i--) P.quadraticCurveTo(Rp[i * 2], Rp[i * 2 + 1], (Rp[i * 2] + Rp[i * 2 - 2]) / 2, (Rp[i * 2 + 1] + Rp[i * 2 - 1]) / 2);
  P.lineTo(Rp[0], Rp[1]);
  const sw = (fw[0] + bw[0]) * (capA ? .62 : .1);
  P.bezierCurveTo(Rp[0] - dx0 * sw, Rp[1] - dy0 * sw, Lp[0] - dx0 * sw, Lp[1] - dy0 * sw, Lp[0], Lp[1]);
  P.closePath();
  return P;
}
function line(a, b, n, ext0 = 0, ext1 = 0) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, out = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), d = -ext0 + (L + ext0 + ext1) * t; out.push({ x: a.x + ux * d, y: a.y + uy * d }); }
  return out;
}
// shading across a limb so it reads as round
function shadeFill(ctx, path, base, a, b, f, w, dark = 1) {
  ctx.fillStyle = base; ctx.fill(path);
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, fx = f * dy / L, fy = -f * dx / L, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const g = ctx.createLinearGradient(cx - fx * w, cy - fy * w, cx + fx * w, cy + fy * w);
  g.addColorStop(0, `rgba(0,0,0,${.34 * dark})`); g.addColorStop(.35, 'rgba(0,0,0,.04)'); g.addColorStop(.62, 'rgba(255,255,255,.09)'); g.addColorStop(.86, 'rgba(0,0,0,.02)'); g.addColorStop(1, `rgba(0,0,0,${.3 * dark})`);
  ctx.fillStyle = g; ctx.fill(path);
}

// ---------- people ----------
const sides = b => b.f > 0 ? ['B', 'F'] : ['B', 'F'];   // B is always the far side
const ON = (b, n) => !b.s[n].gone;

// stable pseudo-random numbers from a seed, so torn edges don't flicker frame to frame
const rr = (seed, i) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
const RAW = '#7e1210', RAW2 = '#a8302a', DEEP = '#2a0101', FAT = '#d8c38c', BONE = '#ebe3cf';
function ragged(ctx, x, y, rx, ry, seed, n = 9, jag = .35) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * 6.283, k = 1 - jag + rr(seed, i % n) * jag * 2; const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.closePath();
}
// a trickle of blood running down from (x, y) in world space
function run(ctx, x, y, len, wd, seed, col = 'rgba(92,2,2,.9)') {
  if (len < 1) return;
  const wob = (rr(seed, 3) - .5) * len * .25, ex = x + wob, ey = y + len;
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x - wd * .5, y); ctx.quadraticCurveTo(x - wd * .45 + wob * .5, y + len * .55, ex - wd * .28, ey);
  ctx.arc(ex, ey, wd * .42, Math.PI, 0, true);
  ctx.quadraticCurveTo(x + wd * .45 + wob * .5, y + len * .55, x + wd * .5, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,170,.14)'; ctx.fillRect(x - wd * .25, y + 1, wd * .16, len * .7);
}
function drawWounds(ctx, b, seg, clip, skin) {
  const spats = seg.spats && seg.spats.length;
  if (!seg.wounds.length && !spats && seg.dmg < 90 && !seg.char) return;
  const sc = b.sc;
  ctx.save(); ctx.clip(clip);
  // scorched skin and clothes
  if (seg.char) { ctx.fillStyle = `rgba(30,15,8,${Math.min(.82, seg.char * .9)})`; ctx.fill(clip); }
  // blood sprayed onto skin and clothes
  if (spats) for (const q of seg.spats) {
    const p = B.woundPos(seg, q), r = q.r * sc;
    ctx.fillStyle = `rgba(${q.age > 20 ? 62 : 92},${q.age > 20 ? 6 : 2},2,${q.a})`; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = rr(q.seed, i) * 6.28, d = r * rr(q.seed, i + 9), cx = p.x + Math.cos(a) * d, cy = p.y + Math.sin(a) * d, rad = r * (.25 + rr(q.seed, i + 4) * .45); ctx.moveTo(cx + rad, cy); ctx.arc(cx, cy, rad, 0, 6.283); }
    ctx.fill();
  }
  // badly mangled: the skin is gone in places and the meat shows
  if (seg.dmg > 90) {
    const a = seg.a, c = seg.b, k = clamp((seg.dmg - 90) / 120, 0, 1), sd = seg.seedM || (seg.seedM = Math.random() * 999);
    for (let i = 0; i < 2 + k * 3; i++) {
      const t = .15 + rr(sd, i) * .7, x = lerp(a.x, c.x, t), y = lerp(a.y, c.y, t), r = (seg.ra + seg.rb) * .5;
      ctx.fillStyle = RAW; ragged(ctx, x, y, r * (.5 + rr(sd, i + 5) * .5), r * (.4 + rr(sd, i + 7) * .4), sd + i, 10, .4); ctx.fill();
      ctx.fillStyle = 'rgba(70,0,0,.6)'; ragged(ctx, x, y, r * .3, r * .2, sd + i + 3, 7, .4); ctx.fill();
      ctx.fillStyle = 'rgba(230,120,110,.35)'; ctx.beginPath(); ctx.ellipse(x - r * .15, y - r * .15, r * .18, r * .1, rr(sd, i), 0, 7); ctx.fill();
    }
  }
  for (const w of seg.wounds) {
    const p = B.woundPos(seg, w), s = w.size * sc, sd = w.seed;
    // blood soaking out into the cloth around it
    if (w.soak > .02) {
      const r = (2.5 + w.soak * 20) * sc, k = Math.min(1, w.soak * 2.2), g = ctx.createRadialGradient(p.x, p.y + r * .4, 0, p.x, p.y + r * .4, r);
      g.addColorStop(0, `rgba(58,0,2,${.8 * k})`); g.addColorStop(.55, `rgba(66,0,4,${.55 * k})`); g.addColorStop(.85, `rgba(70,0,4,${.2 * k})`); g.addColorStop(1, 'rgba(70,0,4,0)');
      ctx.fillStyle = g; ctx.save(); ctx.translate(p.x, p.y + r * .4); ctx.scale(.85, 1.15); ctx.translate(-p.x, -p.y - r * .4); ctx.fillRect(p.x - r, p.y - r * .7, r * 2, r * 2.2); ctx.restore();
    }
    // trickles running down
    if (w.type !== 'bruise' && w.type !== 'burn' && w.bleed0 > 2) {
      const len = Math.min(26 + w.bleed0 * .5, w.age * (4 + w.bleed0 * .35)) * sc;
      const n = 1 + (rr(sd, 1) * 2.4 | 0);
      for (let i = 0; i < n; i++) run(ctx, p.x + (rr(sd, i + 20) - .5) * s * 1.2, p.y + s * .3, len * (.45 + rr(sd, i + 30) * .6), Math.max(.7, Math.min(1.8, s * (.4 + rr(sd, i + 40) * .35)) * sc), sd + i);
    }
    if (w.type === 'hole') {
      ctx.fillStyle = 'rgba(120,45,35,.55)'; ctx.beginPath(); ctx.arc(p.x, p.y, s * 1.55, 0, 7); ctx.fill();      // scraped ring
      ctx.fillStyle = '#6a0707'; ragged(ctx, p.x, p.y, s * 1.02, s * 1.02, sd, 8, .15); ctx.fill();
      ctx.fillStyle = '#140000'; ctx.beginPath(); ctx.arc(p.x, p.y, s * .55, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,160,150,.25)'; ctx.beginPath(); ctx.arc(p.x - s * .3, p.y - s * .35, s * .22, 0, 7); ctx.fill();
    } else if (w.type === 'stab') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + (w.ang || 0));
      ctx.fillStyle = '#5a0505'; ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * .55, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#120000'; ctx.beginPath(); ctx.ellipse(0, 0, s * 1.3, s * .22, 0, 0, 7); ctx.fill();
      ctx.restore();
    } else if (w.type === 'exit' || w.type === 'gash') {
      const ex = w.type === 'exit';
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + (w.ang || 0));
      const rx = s * (ex ? 1.35 : 1.7), ry = s * (ex ? 1.2 : .7);
      ctx.fillStyle = 'rgba(60,0,0,.75)'; ragged(ctx, 0, 0, rx * 1.25, ry * 1.25, sd + 1, 11, .3); ctx.fill();      // torn edge
      ctx.fillStyle = RAW; ragged(ctx, 0, 0, rx, ry, sd, 11, .4); ctx.fill();
      ctx.fillStyle = DEEP; ragged(ctx, -rx * .08, ry * .05, rx * .55, ry * .5, sd + 2, 8, .35); ctx.fill();
      ctx.fillStyle = RAW2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse((rr(sd, i + 50) - .5) * rx * 1.1, (rr(sd, i + 60) - .5) * ry, rx * .22, ry * .16, rr(sd, i), 0, 7); ctx.fill(); }
      ctx.fillStyle = FAT; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc((rr(sd, i + 70) - .5) * rx * 1.5, (rr(sd, i + 80) > .5 ? 1 : -1) * ry * .8, s * .14, 0, 7); ctx.fill(); }
      if (ex && w.size > 2.6) { ctx.fillStyle = BONE; ctx.beginPath(); ctx.moveTo(rx * .2, -ry * .1); ctx.lineTo(rx * .55, -ry * .3); ctx.lineTo(rx * .5, ry * .05); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,190,180,.22)'; ctx.beginPath(); ctx.ellipse(-rx * .3, -ry * .35, rx * .25, ry * .12, 0, 0, 7); ctx.fill();
      ctx.restore();
    } else if (w.type === 'cut') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + w.ang);
      const gape = (w.deep ? .55 : .25) * s * .35 + 0.4;
      ctx.fillStyle = '#3d0000'; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -gape * 2.2, s, 0); ctx.quadraticCurveTo(0, gape * 2.2, -s, 0); ctx.fill();
      if (w.deep) {
        ctx.fillStyle = FAT; ctx.beginPath(); ctx.moveTo(-s * .9, 0); ctx.quadraticCurveTo(0, -gape * 1.8, s * .9, 0); ctx.quadraticCurveTo(0, -gape * 1.1, -s * .9, 0); ctx.fill();
        ctx.fillStyle = RAW; ctx.beginPath(); ctx.moveTo(-s * .8, 0); ctx.quadraticCurveTo(0, -gape * 1.1, s * .8, 0); ctx.quadraticCurveTo(0, gape * 1.4, -s * .8, 0); ctx.fill();
        ctx.fillStyle = DEEP; ctx.beginPath(); ctx.ellipse(0, gape * .2, s * .5, gape * .35, 0, 0, 7); ctx.fill();
      } else { ctx.strokeStyle = '#b02a24'; ctx.lineWidth = .7 * sc; ctx.beginPath(); ctx.moveTo(-s * .8, 0); ctx.quadraticCurveTo(0, gape * .3, s * .8, 0); ctx.stroke(); }
      ctx.restore();
    } else if (w.type === 'bruise') {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.5), old = clamp(w.age / 40, 0, 1);
      g.addColorStop(0, `rgba(${70 + old * 40 | 0},${25 + old * 40 | 0},${85 - old * 40 | 0},.5)`); g.addColorStop(.6, 'rgba(90,40,70,.22)'); g.addColorStop(1, 'rgba(90,40,60,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - s * 1.6, p.y - s * 1.6, s * 3.2, s * 3.2);
    } else if (w.type === 'burn') {
      ctx.fillStyle = 'rgba(30,14,8,.82)'; ragged(ctx, p.x, p.y, s * 1.5, s * 1.2, sd, 10, .45); ctx.fill();
      ctx.fillStyle = 'rgba(150,40,25,.6)'; ragged(ctx, p.x + s * .2, p.y, s * .7, s * .5, sd + 4, 8, .4); ctx.fill();
      ctx.fillStyle = 'rgba(10,6,4,.6)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(p.x + (rr(sd, i) - .5) * s * 2.6, p.y + (rr(sd, i + 9) - .5) * s * 2, s * .3, 0, 7); ctx.fill(); }
    }
  }
  ctx.restore();
  // a broken bone pushed out through the skin
  for (const w of seg.wounds) if (w.type === 'bone') {
    const p = B.woundPos(seg, w), r = (seg.ra + seg.rb) * .5, sd = w.seed, len = r * (1 + rr(sd, 1) * .7);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.ny, p.nx) + (rr(sd, 2) - .5) * .8);
    ctx.fillStyle = RAW; ragged(ctx, 0, 0, r * .55, r * .45, sd, 8, .35); ctx.fill();
    ctx.fillStyle = BONE; ctx.beginPath(); ctx.moveTo(-r * .2, -r * .22); ctx.lineTo(len * .85, -r * .18); ctx.lineTo(len, r * .02); ctx.lineTo(len * .78, r * .08); ctx.lineTo(len * .9, r * .2); ctx.lineTo(-r * .2, r * .22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-r * .2, r * .06, len * .8, r * .14);
    ctx.fillStyle = 'rgba(120,0,0,.7)'; ctx.fillRect(-r * .2, -r * .22, len * .35, r * .44);
    ctx.restore();
  }
}
// a torn-off end: skin rim, fat, muscle, bone, and strands of tissue hanging under their own weight
function stumpCap(ctx, b, st, x, y, ang, r, kind) {
  const sd = st ? (st.seed || (st.seed = Math.random() * 999)) : 1, skin = skinOf(b);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const dx = Math.sin(ang), dy = Math.cos(ang);    // world down, in this frame
  // hanging strands
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const oy = (rr(sd, i) - .5) * r * 1.4, L = r * (.6 + rr(sd, i + 3) * 1.4), w = r * (.12 + rr(sd, i + 6) * .14);
    ctx.strokeStyle = i ? '#7d1210' : '#a8302b'; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(r * .2, oy); ctx.quadraticCurveTo(r * .45 + dx * L * .3, oy + dy * L * .3, r * .3 + dx * L, oy + dy * L); ctx.stroke();
  }
  // torn skin flaps around the rim
  ctx.fillStyle = rgb(skin, .85);
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r * .1, sg * r * .95); ctx.lineTo(r * (.35 + rr(sd, sg + 11) * .3), sg * r * (.7 + rr(sd, sg + 12) * .25)); ctx.lineTo(r * .1, sg * r * .55); ctx.fill(); }
  // meat
  ctx.fillStyle = '#6e0a0a'; ragged(ctx, 0, 0, r * .62, r * .98, sd, 12, .2); ctx.fill();
  ctx.fillStyle = FAT; ctx.beginPath(); ctx.ellipse(r * .06, 0, r * .4, r * .86, 0, 0, 7); ctx.fill();
  ctx.fillStyle = RAW; ragged(ctx, r * .1, 0, r * .38, r * .74, sd + 1, 10, .25); ctx.fill();
  ctx.strokeStyle = 'rgba(60,0,0,.5)'; ctx.lineWidth = r * .06;
  for (let i = 0; i < 4; i++) { const yy = (rr(sd, i + 20) - .5) * r * 1.2; ctx.beginPath(); ctx.moveTo(r * .02, yy); ctx.lineTo(r * .36, yy + (rr(sd, i + 25) - .5) * r * .3); ctx.stroke(); }
  if (kind === 'neck' || kind === 'waist') {
    // spine: a stack of vertebrae, and the windpipe in front for a neck
    const by = kind === 'neck' ? -r * .25 : -r * .45 * (st && st.f || 1);
    ctx.fillStyle = BONE; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(r * (.1 + i * .32), by - r * .22, r * .26, r * .44, r * .06) : ctx.rect(r * (.1 + i * .32), by - r * .22, r * .26, r * .44); ctx.fill(); }
    ctx.fillStyle = '#a33'; ctx.beginPath(); ctx.arc(r * .2, by, r * .08, 0, 7); ctx.fill();
    if (kind === 'neck') { ctx.strokeStyle = '#d9a3a0'; ctx.lineWidth = r * .14; ctx.beginPath(); ctx.ellipse(r * .32, r * .45, r * .14, r * .2, 0, 0, 7); ctx.stroke(); ctx.fillStyle = '#2a0000'; ctx.beginPath(); ctx.ellipse(r * .32, r * .45, r * .08, r * .13, 0, 0, 7); ctx.fill(); }
    if (kind === 'waist') { // guts spilling out and hanging
      ctx.strokeStyle = '#c9776f'; ctx.lineWidth = r * .22;
      for (let i = 0; i < 3; i++) {
        const oy = (rr(sd, i + 40) - .2) * r * .9, L = r * (1 + rr(sd, i + 44) * 2.2);
        ctx.beginPath(); ctx.moveTo(r * .2, oy); ctx.bezierCurveTo(r * .9 + dx * L * .2, oy + r * .6, r * .2 + dx * L * .7, oy + dy * L * .7, r * .5 + dx * L, oy + dy * L); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(120,40,40,.5)'; ctx.lineWidth = r * .05; ctx.stroke();
    }
    if (kind === 'neck' && b.headless) { // what's left of a skull
      ctx.fillStyle = BONE;
      for (let i = 0; i < 3; i++) { const a = -1 + i * .9, R = r * (1.1 + rr(sd, i + 60) * .5); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * .6, Math.sin(a) * r * .9); ctx.lineTo(Math.cos(a) * R + r * .5, Math.sin(a) * R); ctx.lineTo(Math.cos(a + .35) * r * .8 + r * .3, Math.sin(a + .35) * r); ctx.fill(); }
      ctx.fillStyle = '#d59a96'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(r * (.5 + rr(sd, i + 70) * .6), (rr(sd, i + 75) - .5) * r * 1.4, r * .2, 0, 7); ctx.fill(); }
    }
  } else {
    // bone sticking out of a limb
    const L = r * (.5 + rr(sd, 30) * .6), bw = r * .34;
    ctx.fillStyle = BONE; ctx.beginPath(); ctx.moveTo(0, -bw); ctx.lineTo(L, -bw * .9); ctx.lineTo(L + r * .12, -bw * .2); ctx.lineTo(L - r * .05, bw * .1); ctx.lineTo(L + r * .08, bw * .8); ctx.lineTo(0, bw); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a1a14'; ctx.beginPath(); ctx.ellipse(L - r * .02, 0, r * .06, bw * .5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(0, bw * .35, L, bw * .5);
  }
  ctx.fillStyle = 'rgba(255,200,190,.25)'; ctx.beginPath(); ctx.ellipse(r * .2, -r * .4, r * .12, r * .25, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function drawLimb(ctx, b, n, dark) {
  const sg = b.s[n]; if (sg.gone) return;
  const L = b.L, o = L.o, f = b.f, sc = b.sc, k = dark ? .74 : 1;
  const skin = skinOf(b), skinC = rgb(skin, k);
  const a = sg.a, c = sg.b, kind = n.replace(/[BF]$/, '');
  const w = L.build, cap0 = !sg.stumpA;
  let pts, fw, bw, path;
  const draw = (pts, fk, bk, col, cA = true, cB = true, u0 = 0, u1 = 1, grow = 0) => {
    const N = pts.length, F = [], Bk = [];
    for (let i = 0; i < N; i++) { const u = lerp(u0, u1, i / (N - 1)); F.push(prof(fk, u) * sc * w + grow); Bk.push(prof(bk, u) * sc * w + grow); }
    const P = tube(pts, F, Bk, f, cA, cB); shadeFill(ctx, P, col, pts[0], pts[N - 1], f, (F[N >> 1] + Bk[N >> 1]), dark ? 1.3 : 1); return P;
  };
  const sub = (pts, u0, u1) => { const out = [], N = pts.length; for (let i = 0; i < 6; i++) { const u = lerp(u0, u1, i / 5) * (N - 1), j = Math.min(N - 2, u | 0); out.push({ x: lerp(pts[j].x, pts[j + 1].x, u - j), y: lerp(pts[j].y, pts[j + 1].y, u - j) }); } return out; };
  if (kind === 'uarm') {
    pts = line(a, c, 6, 3 * sc, 1 * sc);
    fw = [4.6, 5.4, 5.6, 4.9, 4.3]; bw = [5.6, 5.4, 5, 4.5, 4.3];
    path = draw(pts, fw, bw, skinC, cap0);
    const sl = o.sleeve === 2 ? 1 : o.sleeve === 1 ? .48 : 0;
    const top = o.coat ? hx(o.coat) : hx(o.top === 'vest' ? o.topC2 : o.topC);
    if (sl) {
      const sp = sub(pts, 0, sl), p2 = draw(sp, fw, bw, rgb(top, k), cap0, true, 0, sl, .7);
      if (!o.coat) sleeveDeco(ctx, b, p2, sp, n, k, sl);
    }
  } else if (kind === 'farm') {
    pts = line(a, c, 6, 1 * sc, 0);
    fw = [4.1, 4.5, 4.1, 3.4, 3]; bw = [4.2, 4.6, 3.9, 3.2, 2.9];
    path = draw(pts, fw, bw, skinC, cap0);
    hand(ctx, b, c, a, o.glove ? hx(o.glove) : skin, k);
    if (o.sleeve === 2) {
      const top = o.coat ? hx(o.coat) : hx(o.top === 'vest' ? o.topC2 : o.topC);
      const sp = sub(pts, 0, .93), p2 = draw(sp, fw, bw, rgb(top, k), cap0, true, 0, .93, .7);
      if (!o.coat) sleeveDeco(ctx, b, p2, sp, n, k, 1);
      if (o.top === 'turnout') band(ctx, p2, sp, .62, 3.4 * sc);
      if (o.top === 'suit') { ctx.fillStyle = rgb(hx(o.topC2), k); const e = sub(pts, .9, 1); ctx.beginPath(); ctx.arc(e[0].x, e[0].y, 3.2 * sc, 0, 7); ctx.fill(); }
    }
  } else if (kind === 'thigh') {
    pts = line(a, c, 6, 4 * sc, 2 * sc);
    fw = [8.4, 8.6, 7.6, 6.4, 5.6]; bw = [9.4, 8.2, 6.8, 5.8, 5.4];
    path = draw(pts, fw, bw, skinC, cap0);
    const bot = o.bot, len = bot === 'shorts' ? .7 : bot === 'skirt' ? 0 : 1;
    if (len) {
      const sp = sub(pts, 0, len), p2 = draw(sp, fw, bw, rgb(hx(o.botC), k), cap0, true, 0, len, .8);
      legDeco(ctx, b, p2, sp, n, k, 'thigh');
      if (o.ripped) { // a torn knee
        const q = pointAt(sp, along(sp), along(sp).at(-1) * .86), fr = 6.5 * sc * w, x = q.x + f * q.dy * fr * .55, y = q.y - f * q.dx * fr * .55;
        ctx.save(); ctx.clip(p2); ctx.fillStyle = rgb(skin, k); ctx.beginPath(); ctx.ellipse(x, y, 3.2 * sc, 2 * sc, Math.atan2(q.dy, q.dx) + Math.PI / 2, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(235,235,228,.8)'; ctx.lineWidth = .5; ctx.beginPath(); for (const t of [-1.2, 0, 1.2]) { ctx.moveTo(x - q.dy * 4 + q.dx * t, y + q.dx * 4 + q.dy * t); ctx.lineTo(x + q.dy * 4 + q.dx * t, y - q.dx * 4 + q.dy * t); } ctx.stroke(); ctx.restore();
      }
    }
    if (o.apron) draw(sub(pts, 0, .72), fw, fw.map(v => -v * .25), rgb(hx(o.apron), k), false, true, 0, .72, 1.4);
  } else if (kind === 'shin') {
    pts = line(a, c, 6, 2 * sc, 1 * sc);
    fw = [5.2, 4.8, 4.3, 3.8, 3.4]; bw = [5.6, 6.6, 5.6, 4.2, 3.4];
    path = draw(pts, fw, bw, skinC, cap0);
    const bot = o.bot;
    if (!['shorts', 'skirt'].includes(bot)) {
      const lw = bot === 'leggings' ? 0.2 : bot === 'joggers' ? 1.2 : .9;
      const sp = sub(pts, 0, bot === 'joggers' ? .92 : 1);
      const p2 = draw(sp, bot === 'leggings' ? fw : fw.map(v => Math.max(v, 4.6)), bot === 'leggings' ? bw : bw.map(v => Math.max(v, 4.6)), rgb(hx(o.botC), k), cap0, true, 0, 1, lw);
      legDeco(ctx, b, p2, sp, n, k, 'shin');
      if (o.top === 'turnout') band(ctx, p2, sp, .6, 3.6 * sc);
    }
  } else if (kind === 'foot') {
    path = shoe(ctx, b, a, c, k);
  }
  if (path) drawWounds(ctx, b, sg, path, skin);
  if (sg.stumpA) { const ang = Math.atan2(a.y - c.y, a.x - c.x); stumpCap(ctx, b, sg.stumpA, a.x, a.y, ang, sg.ra, 'limb'); }
  // severed off below this part: torn end
  for (const st of b.stumps) if (st.seg === sg) { const ang = Math.atan2(sg.b.y - sg.a.y, sg.b.x - sg.a.x) + st.rel; stumpCap(ctx, b, st, st.p.x, st.p.y, ang, st.r, 'limb'); }
}
// seeded random, so a print stays put on the cloth from frame to frame
const srand = seed => { seed = (Math.abs(seed | 0) % 2147483646) + 1; return () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646; };
const seedOf = (b, n) => b.id * 977 + [...n].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7);
function along(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)); return cum; }
function pointAt(pts, cum, t) {
  let j = 0; while (j < pts.length - 2 && cum[j + 1] < t) j++;
  const a = pts[j], c = pts[j + 1], L = (cum[j + 1] - cum[j]) || 1, u = clamp((t - cum[j]) / L, 0, 1), dx = (c.x - a.x) / L, dy = (c.y - a.y) / L;
  return { x: a.x + (c.x - a.x) * u, y: a.y + (c.y - a.y) * u, dx, dy };
}
// camo blotches, a floral print, a kitchen check, or work grime, laid along a piece of clothing's centre line
function pattern(ctx, P, pts, kind, cols, wd, seed, k = 1) {
  if (!kind || !P) return;
  if (kind === 'plaid') { plaid(ctx, P, cols[0]); return; }
  ctx.save(); ctx.clip(P);
  const cum = along(pts), L = cum[cum.length - 1], r = srand(seed);
  if (kind === 'check') {
    const a = pts[0], e = pts[pts.length - 1], ang = Math.atan2(e.y - a.y, e.x - a.x), c = 2.4;
    ctx.translate(a.x, a.y); ctx.rotate(ang); ctx.fillStyle = 'rgba(20,20,22,.8)';
    for (let i = -2; i * c < L + c * 2; i++) for (let j = Math.floor(-wd * 1.5 / c); j * c < wd * 1.5; j++) if ((i + j) & 1) ctx.fillRect(i * c, j * c, c + .05, c + .05);
  } else {
    const N = Math.min(70, Math.ceil(L * wd * 2 / (kind === 'camo' ? 26 : kind === 'grime' ? 90 : 40)));
    for (let i = 0; i < N; i++) {
      const q = pointAt(pts, cum, r() * L), v = (r() * 2 - 1) * wd * 1.15, x = q.x + q.dy * v, y = q.y - q.dx * v, ang = Math.atan2(q.dy, q.dx);
      if (kind === 'camo') {
        const rr = wd * .34 * (.7 + r() * .7);
        ctx.fillStyle = rgb(hx(cols[1 + i % (cols.length - 1)]), k);
        ctx.beginPath(); ctx.ellipse(x, y, rr * (1.3 + r() * .8), rr * (.55 + r() * .4), ang + r() * .8 - .4, 0, 7); ctx.fill();
      } else if (kind === 'grime') {
        ctx.fillStyle = `rgba(35,26,16,${.12 + r() * .16})`; ctx.beginPath(); ctx.ellipse(x, y, 1.5 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); ctx.fill();
      } else { // floral
        const pr = Math.max(1.1, wd * .16) * (.8 + r() * .5), col = rgb(hx(cols[i % cols.length]), k), a0 = r() * 6;
        if (i % 3 === 2) { ctx.fillStyle = rgb([40, 110, 60], k, .85); ctx.beginPath(); ctx.ellipse(x, y, pr * 1.9, pr * .7, a0, 0, 7); ctx.fill(); continue; }
        ctx.fillStyle = col;
        for (let p = 0; p < 5; p++) { const a = a0 + p * 1.2566; ctx.beginPath(); ctx.arc(x + Math.cos(a) * pr * .7, y + Math.sin(a) * pr * .7, pr * .55, 0, 7); ctx.fill(); }
        ctx.fillStyle = rgb(hx(cols[(i + 1) % cols.length]), k * .9); ctx.beginPath(); ctx.arc(x, y, pr * .35, 0, 7); ctx.fill();
      }
    }
  }
  ctx.restore();
}
// a line straight down the side seam (track suits, sports kit)
function seam(ctx, P, pts, col, lw) {
  ctx.save(); ctx.clip(P); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); ctx.restore();
}
// a band right round a sleeve or leg (reflective tape)
function band(ctx, P, pts, u, lw) {
  const cum = along(pts), q = pointAt(pts, cum, u * cum[cum.length - 1]);
  ctx.save(); ctx.clip(P); ctx.lineCap = 'butt';
  for (const [c, w] of [['rgba(232,226,90,.95)', lw], ['rgba(222,226,228,.95)', lw * .38]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(q.x + q.dy * 30, q.y - q.dx * 30); ctx.lineTo(q.x - q.dy * 30, q.y + q.dx * 30); ctx.stroke(); }
  ctx.restore();
}
function sleeveDeco(ctx, b, P, sp, n, k, len) {
  const o = b.L.o, sc = b.sc;
  if (o.top === 'flannel') plaid(ctx, P, o.topC2);
  else if (o.pat) pattern(ctx, P, sp, o.pat, o.patC, 5.5 * sc, seedOf(b, n), k);
  if (o.stripe) seam(ctx, P, sp, rgb(hx(o.stripe), k), 1.6 * sc);
  if (o.grime) pattern(ctx, P, sp, 'grime', null, 5 * sc, seedOf(b, n) + 3, k);
}
function legDeco(ctx, b, P, sp, n, k, part) {
  const o = b.L.o, sc = b.sc;
  if (o.botPat) pattern(ctx, P, sp, o.botPat, o.botPat === 'camo' ? o.patC : null, (part === 'thigh' ? 8 : 5.5) * sc, seedOf(b, n), k);
  if (o.stripe && o.bot !== 'skirt') seam(ctx, P, sp, rgb(hx(o.stripe), k), 1.8 * sc);
  if (o.grime) pattern(ctx, P, sp, 'grime', null, 6 * sc, seedOf(b, n) + 5, k);
}
// badges, buttons, name patches, numbers and tape on the front of a top
function torsoMarks(ctx, b, o, sc, fp, onPc, at) {
  const m = o.marks;
  if (o.top === 'leather' && onPc(.3)) { // open jacket over a T-shirt, with the zip edge
    ctx.fillStyle = rgb(hx(o.topC2)); ctx.beginPath();
    const us = [0, .12, .24, .36, .48, .6, .72].filter(onPc);
    if (us.length > 1) {
      us.forEach((u, i) => { const p = fp(u, -3); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
      us.slice().reverse().forEach(u => { const p = fp(u, (5.5 - u * 5) * sc); ctx.lineTo(p.x, p.y); }); ctx.fill();
      ctx.strokeStyle = 'rgba(190,190,195,.7)'; ctx.lineWidth = .7; ctx.beginPath(); us.forEach((u, i) => { const p = fp(u, (5.5 - u * 5) * sc); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
    }
  }
  if (o.top === 'track' && onPc(.3)) { ctx.strokeStyle = 'rgba(220,220,220,.6)'; ctx.lineWidth = .7; ctx.beginPath(); for (let u = 0; u <= .72; u += .08) { if (!onPc(u)) continue; const p = fp(u, 1.2); ctx.lineTo(p.x, p.y); } ctx.stroke(); }
  if (m === 'badge' && onPc(.2)) {
    const p = fp(.2, 4.5 * sc), r = 2.3 * sc; ctx.fillStyle = '#d8b24a'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = p.ang + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); } ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .4; ctx.stroke();
  }
  if (m === 'buttons2') for (const u of [.08, .18, .28, .4, .52]) if (onPc(u)) for (const d of [2.4, 7.2]) {
    const p = fp(u, d * sc); ctx.fillStyle = rgb(hx(o.topC2), 1, .8); ctx.beginPath(); ctx.arc(p.x, p.y, .95 * sc, 0, 7); ctx.fill();
  }
  if (m === 'patch' && onPc(.2)) {
    const p = fp(.2, 5.5 * sc); ctx.fillStyle = '#f2f0ea'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.9 * sc, 3.4 * sc, p.ang, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b02a2a'; ctx.lineWidth = .5 * sc; ctx.beginPath(); ctx.moveTo(p.x - p.ux * 2 * sc, p.y - p.uy * 2 * sc); ctx.lineTo(p.x + p.ux * 2 * sc, p.y + p.uy * 2 * sc); ctx.stroke();
  }
  if (m === 'reflect') for (const u of [.42, .9]) if (onPc(u)) {
    const q = fp(u, 0); for (const [c, lw] of [['rgba(232,226,90,.95)', 3.6], ['rgba(222,226,228,.95)', 1.4]]) { ctx.strokeStyle = c; ctx.lineWidth = lw * sc; ctx.beginPath(); ctx.moveTo(q.x + q.nx * 6, q.y + q.ny * 6); ctx.lineTo(q.x - q.nx * 40, q.y - q.ny * 40); ctx.stroke(); }
  }
  if (m === 'number' && onPc(.36) && o.num) {
    const q = at(.36), p = fp(.36, 0), big = o.top !== 'jumpsuit';
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(p.ang - Math.PI / 2);
    ctx.font = `800 ${(big ? 9 : 4.2) * sc}px "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!big) { ctx.fillStyle = 'rgba(240,238,230,.9)'; ctx.fillRect(-7 * sc, -2.8 * sc, 14 * sc, 5.6 * sc); }
    ctx.fillStyle = big ? rgb(hx(o.topC2)) : '#1a1a1a'; ctx.fillText(o.num, 0, .3 * sc); ctx.restore();
  }
}
function plaid(ctx, path, c2) {
  ctx.save(); ctx.clip(path); ctx.globalAlpha = .28; ctx.strokeStyle = c2; ctx.lineWidth = 1.4;
  const bb = path; ctx.beginPath();
  for (let i = -400; i < 400; i += 5) { ctx.moveTo(i, -400); ctx.lineTo(i + 800, 400); }
  ctx.stroke(); ctx.restore();
}
function hand(ctx, b, wr, el, skin, k) {
  const f = b.f, sc = b.sc, dx = wr.x - el.x, dy = wr.y - el.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  ctx.save(); ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([ux, uy, f * uy * -1 * -1, -f * ux, wr.x, wr.y])));
  // local x along the forearm, y toward the front (thumb side)
  const s = sc;
  const P = new Path2D();
  P.moveTo(-1 * s, -2.8 * s); P.quadraticCurveTo(4 * s, -3.6 * s, 7.5 * s, -2.9 * s); P.quadraticCurveTo(10.5 * s, -2.2 * s, 10.2 * s, -.4 * s);
  P.quadraticCurveTo(9.8 * s, 1.6 * s, 7 * s, 1.8 * s); P.quadraticCurveTo(6 * s, 3.8 * s, 3.6 * s, 3.4 * s); P.quadraticCurveTo(1.5 * s, 3 * s, -1 * s, 2.6 * s); P.closePath();
  ctx.fillStyle = rgb(skin, k * .98); ctx.fill(P);
  const g = ctx.createLinearGradient(0, -3 * s, 0, 3 * s); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.2)');
  ctx.fillStyle = g; ctx.fill(P);
  ctx.strokeStyle = rgb(skin, k * .72); ctx.lineWidth = .5 * s; ctx.beginPath();
  for (const yy of [-1.6, -.4, .8]) { ctx.moveTo(6 * s, yy * s); ctx.lineTo(9.6 * s, yy * s + .2 * s); }
  ctx.stroke();
  ctx.restore();
}
function shoe(ctx, b, an, to, k) {
  const f = b.f, sc = b.sc, o = b.L.o, dx = to.x - an.x, dy = to.y - an.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  // local: x along the foot, y up (toward the shin)
  const m = new DOMMatrix([ux, uy, f * uy, -f * ux, an.x, an.y]);
  const tf = (x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const s = sc, Lf = L, boot = o.shoe === 'boot';
  const pts = [[-4.6, boot ? 9 : 3.6], [-5.6, 0], [-5, -3.6], [Lf + 2.5, -3.6], [Lf + 4.6, -1.6], [Lf + 3.2, 1.2], [Lf - 6, 3.2], [2.4, boot ? 7.5 : 4.6], [-2.4, boot ? 9.4 : 4.8]];
  const P = new Path2D(); const q = pts.map(([x, y]) => tf(x * (x > 0 ? 1 : s), y * s));
  P.moveTo(q[0].x, q[0].y); for (let i = 1; i < q.length; i++) { const nx = q[(i + 1) % q.length]; P.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + nx.x) / 2, (q[i].y + nx.y) / 2); } P.closePath();
  const sandal = o.shoe === 'sandal', col = sandal ? skinOf(b) : hx(o.shoeC);
  ctx.fillStyle = rgb(col, k); ctx.fill(P);
  const g = ctx.createLinearGradient(tf(0, 5 * s).x, tf(0, 5 * s).y, tf(0, -4 * s).x, tf(0, -4 * s).y);
  g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); ctx.fillStyle = g; ctx.fill(P);
  // sole
  const a1 = tf(-5.2, -2.2 * s), a2 = tf(Lf + 3.6, -2.2 * s), a3 = tf(Lf + 2.5, -3.6 * s), a4 = tf(-5, -3.6 * s);
  ctx.fillStyle = sandal ? rgb(hx(o.shoeC), k) : o.shoe === 'sneaker' ? rgb([235, 235, 230], k) : rgb([25, 22, 20], k);
  ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.lineTo(a3.x, a3.y); ctx.lineTo(a4.x, a4.y); ctx.closePath(); ctx.fill();
  if (sandal) { // straps over bare toes
    ctx.save(); ctx.clip(P); ctx.strokeStyle = rgb(hx(o.shoeC), k); ctx.lineWidth = 1.7 * s;
    for (const x of [Lf * .3, Lf * .72]) { const p1 = tf(x, -3 * s), p2 = tf(x + 1.5, 6 * s); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
    ctx.restore();
  }
  if (o.shoe === 'sneaker') { ctx.strokeStyle = rgb([255, 255, 255], k * .9, .7); ctx.lineWidth = .7 * s; const l1 = tf(2, 3.5 * s), l2 = tf(Lf - 5, 2.6 * s); ctx.beginPath(); ctx.moveTo(l1.x, l1.y); ctx.lineTo(l2.x, l2.y); ctx.stroke(); }
  return P;
}

function drawTorso(ctx, b) {
  const s = b.s, p = b.p, L = b.L, o = L.o, f = b.f, sc = b.sc, w = L.build;
  const skin = skinOf(b), fem = L.fem, bel = L.belly;
  const joined = ON(b, 'chest') && ON(b, 'abdomen') && s.chest.group === s.abdomen.group && s.abdomen.a === p.mid;
  const br = 1 + (b.breath || 0) * .025;
  // front/back widths from neck (u=0) to crotch (u=1.12)
  const FW = fem ? [7.5, 11 * br, 13.6 * br, 11.5, 9.6 + bel * 2.5, 10 + bel * 3, 10, 8.4, 6] : [8, 12 * br, 12.8 * br, 11.4, 10.6 + bel * 3, 10.6 + bel * 4, 9.8, 8.2, 6];
  const BW = fem ? [8.5, 10.5, 10, 8.6, 8, 9.6, 12.4, 12, 8] : [9, 11.2, 10.8, 9.4, 8.6, 9.4, 11.4, 10.8, 7.5];
  const U = [0, .1, .25, .42, .55, .68, .82, .95, 1.1];
  const pw = (arr, u) => { if (u <= U[0]) return arr[0]; for (let i = 1; i < U.length; i++) if (u <= U[i]) return lerp(arr[i - 1], arr[i], (u - U[i - 1]) / (U[i] - U[i - 1])); return arr[arr.length - 1]; };
  const centre = (u, A, Mm, C) => {
    if (u <= 1) { const t = u, mx = 2 * Mm.x - (A.x + C.x) / 2, my = 2 * Mm.y - (A.y + C.y) / 2; return { x: (1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * C.x, y: (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * C.y }; }
    const dx = C.x - Mm.x, dy = C.y - Mm.y, d = Math.hypot(dx, dy) || 1, e = (u - 1) * (b.torH);
    return { x: C.x + dx / d * e, y: C.y + dy / d * e };
  };
  const pieces = [];
  if (joined) pieces.push({ u0: -.04, u1: 1.1, A: p.sh, Mm: p.mid, C: p.pel, cA: true, cB: true });
  else {
    if (ON(b, 'chest')) pieces.push({ u0: -.04, u1: .52, A: s.chest.a, Mm: null, C: s.chest.b, cA: true, cB: false, seg: s.chest });
    if (ON(b, 'abdomen')) pieces.push({ u0: .48, u1: 1.1, A: s.abdomen.a, Mm: null, C: s.abdomen.b, cA: false, cB: true, seg: s.abdomen });
  }
  for (const pc of pieces) {
    const pts = [], F = [], Bk = [], N = 12;
    for (let i = 0; i < N; i++) {
      const u = lerp(pc.u0, pc.u1, i / (N - 1));
      let q;
      if (pc.Mm) q = centre(u, pc.A, pc.Mm, pc.C);
      else { // a half: straight between its own two points
        const t = pc.seg === s.chest ? u / .5 : (u - .5) / .5, dx = pc.C.x - pc.A.x, dy = pc.C.y - pc.A.y;
        q = { x: pc.A.x + dx * t, y: pc.A.y + dy * t };
      }
      pts.push(q); F.push(pw(FW, u) * sc * w); Bk.push(pw(BW, u) * sc * w);
    }
    const path = tube(pts, F, Bk, f, pc.cA, pc.cB);
    shadeFill(ctx, path, rgb(skin), pts[0], pts[N - 1], f, 14 * sc * w);
    // clothes
    const clothes = (u0, u1, col, grow, cA, cB, inner = null) => {
      const a0 = Math.max(u0, pc.u0), a1 = Math.min(u1, pc.u1); if (a1 <= a0) return null;
      const q = [], F2 = [], B2 = [];
      for (let i = 0; i < N; i++) {
        const u = lerp(a0, a1, i / (N - 1));
        let c; if (pc.Mm) c = centre(u, pc.A, pc.Mm, pc.C); else { const t = pc.seg === s.chest ? u / .5 : (u - .5) / .5; c = { x: lerp(pc.A.x, pc.C.x, t), y: lerp(pc.A.y, pc.C.y, t) }; }
        q.push(c); F2.push(pw(FW, u) * sc * w + grow); B2.push(inner == null ? pw(BW, u) * sc * w + grow : -pw(FW, u) * sc * w * inner);
      }
      const P = tube(q, F2, B2, f, cA, cB); shadeFill(ctx, P, col, q[0], q[N - 1], f, 14 * sc * w); return { P, q, F2, B2 };
    };
    // trousers / skirt
    const bot = o.bot;
    if (bot === 'skirt') {
      const r = clothes(.66, 1.1, rgb(hx(o.botC)), 1, true, true);
      if (r) { // flare over the thighs
        const e = r.q[r.q.length - 1], dx = e.x - r.q[0].x, dy = e.y - r.q[0].y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, fx = f * uy, fy = -f * ux;
        const len = (o.skirtL || 30) * sc, wd = (o.skirtL ? 13 + o.skirtL * .12 : 15) * sc;
        ctx.fillStyle = rgb(hx(o.botC)); ctx.beginPath(); ctx.moveTo(e.x + fx * 10 * sc - ux * 10, e.y + fy * 10 * sc - uy * 10); ctx.lineTo(e.x + fx * wd + ux * len, e.y + fy * wd + uy * len); ctx.lineTo(e.x - fx * (wd + 2) + ux * len, e.y - fy * (wd + 2) + uy * len); ctx.lineTo(e.x - fx * 12 * sc - ux * 10, e.y - fy * 12 * sc - uy * 10); ctx.fill();
      }
    } else {
      const r = clothes(.68, 1.1, rgb(hx(o.botC)), .8, false, true);
      if (r && o.botPat) pattern(ctx, r.P, r.q, o.botPat, o.patC, 12 * sc * w, seedOf(b, 'hips'));
      if (r && !['scrubs', 'joggers', 'leggings', 'jumpsuit', 'turnout'].includes(bot) && !o.bib) { // belt
        const q = centre(.74, pc.A, pc.Mm || pc.C, pc.C);
        if (pc.Mm || pc.seg === s.abdomen) { ctx.save(); ctx.clip(r.P); ctx.strokeStyle = o.duty ? '#111' : bot === 'jeans' ? '#2a1d14' : '#151515'; ctx.lineWidth = (o.duty ? 5 : 3.2) * sc; const dx = pc.C.x - pc.A.x, dy = pc.C.y - pc.A.y, d = Math.hypot(dx, dy) || 1; const nx = -dy / d * 30, ny = dx / d * 30; const qq = pc.Mm ? centre(.71, pc.A, pc.Mm, pc.C) : { x: lerp(pc.A.x, pc.C.x, .42), y: lerp(pc.A.y, pc.C.y, .42) }; ctx.beginPath(); ctx.moveTo(qq.x - nx, qq.y - ny); ctx.lineTo(qq.x + nx, qq.y + ny); ctx.stroke(); ctx.restore(); }
      }
    }
    // shirt
    const topEnd = o.top === 'jumpsuit' ? 1.1 : o.top === 'turnout' || o.coat ? 1.04 : o.top === 'suit' ? .84 : o.top === 'hoodie' || o.top === 'leather' || o.top === 'chef' ? .8 : o.top === 'dress' ? .72 : .74;
    const topC = o.top === 'vest' ? hx(o.topC2) : hx(o.topC);
    const shirt = clothes(-.04, topEnd, rgb(topC), .9, true, true);
    if (shirt) {
      ctx.save(); ctx.clip(shirt.P);
      const qn = pc.Mm ? centre(0, pc.A, pc.Mm, pc.C) : pc.A;
      if (o.top === 'flannel') plaid(ctx, shirt.P, o.topC2);
      else if (o.pat) pattern(ctx, shirt.P, shirt.q, o.pat, o.patC, 13 * sc * w, seedOf(b, 'torso' + (pc.seg ? pc.seg.name : '')));
      if (o.grime) pattern(ctx, shirt.P, shirt.q, 'grime', null, 12 * sc * w, seedOf(b, 'torso'));
      // where things sit on the front of the torso: u down the body, d in from the front surface
      const at = u => pc.Mm ? centre(u, pc.A, pc.Mm, pc.C) : pc.seg === s.chest ? { x: lerp(pc.A.x, pc.C.x, u / .5), y: lerp(pc.A.y, pc.C.y, u / .5) } : { x: lerp(pc.A.x, pc.C.x, (u - .5) / .5), y: lerp(pc.A.y, pc.C.y, (u - .5) / .5) };
      const onPc = u => u >= pc.u0 && u <= Math.min(pc.u1, topEnd);
      const fp = (u, d) => { const a = at(u - .03), c = at(u + .03), dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, q = at(u), F = pw(FW, u) * sc * w, nx = f * dy / L, ny = -f * dx / L; return { x: q.x + nx * (F - d), y: q.y + ny * (F - d), nx, ny, ux: dx / L, uy: dy / L, ang: Math.atan2(dy, dx) }; };
      torsoMarks(ctx, b, o, sc, fp, onPc, at);
      if (o.top === 'vest') { // hi-vis vest over a shirt
        const v = clothes(.05, .76, rgb(hx(o.topC)), 1.4, true, true);
        if (v) { ctx.strokeStyle = 'rgba(230,230,225,.85)'; ctx.lineWidth = 3 * sc; for (const u of [.32, .6]) { const c = pc.Mm ? centre(u, pc.A, pc.Mm, pc.C) : centre(Math.min(u, .5), pc.A, pc.A, pc.C); const dx = pc.C.x - pc.A.x, dy = pc.C.y - pc.A.y, d = Math.hypot(dx, dy) || 1; ctx.save(); ctx.clip(v.P); ctx.beginPath(); ctx.moveTo(c.x + dy / d * 30, c.y - dx / d * 30); ctx.lineTo(c.x - dy / d * 30, c.y + dx / d * 30); ctx.stroke(); ctx.restore(); } }
      }
      if (o.top === 'suit' || (o.tie && pc.u0 < .1)) {
        // shirt front, tie and lapel
        const c0 = qn, c1 = pc.Mm ? centre(.5, pc.A, pc.Mm, pc.C) : pc.C, dx = c1.x - c0.x, dy = c1.y - c0.y, d = Math.hypot(dx, dy) || 1, fx = f * dy / d, fy = -f * dx / d;
        const fr = pw(FW, .2) * sc * w;
        if (o.top === 'suit') { ctx.fillStyle = rgb(hx(o.topC2)); ctx.beginPath(); ctx.moveTo(c0.x + fx * (fr - 6 * sc), c0.y + fy * (fr - 6 * sc)); ctx.lineTo(c0.x + fx * (fr + 4), c0.y + fy * (fr + 4)); ctx.lineTo(c1.x + fx * (fr + 4) - dx * .45, c1.y + fy * (fr + 4) - dy * .45); ctx.fill(); }
        ctx.fillStyle = o.tie; ctx.beginPath(); ctx.moveTo(c0.x + fx * (fr - 1), c0.y + fy * (fr - 1) + dy * .04); ctx.lineTo(c0.x + fx * (fr + 2), c0.y + fy * (fr + 2) + dy * .05); ctx.lineTo(c1.x + fx * (fr + 2) - dx * .35, c1.y + fy * (fr + 2) - dy * .35); ctx.lineTo(c1.x + fx * (fr - 2) - dx * .4, c1.y + fy * (fr - 2) - dy * .4); ctx.fill();
        if (o.top === 'suit') { ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c0.x + fx * (fr - 8 * sc), c0.y + fy * (fr - 8 * sc)); ctx.lineTo(c1.x + fx * (fr - 3) - dx * .35, c1.y + fy * (fr - 3) - dy * .35); ctx.stroke(); }
      }
      if (o.top === 'hoodie' && o.topC2) { const c = centre(.12, pc.A, pc.Mm || pc.C, pc.C), dx = pc.C.x - pc.A.x, dy = pc.C.y - pc.A.y, d = Math.hypot(dx, dy) || 1, fx = f * dy / d, fy = -f * dx / d, fr = 11 * sc * w; ctx.strokeStyle = o.topC2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c.x + fx * fr, c.y + fy * fr); ctx.lineTo(c.x + fx * fr + dx * .25, c.y + fy * fr + dy * .25); ctx.stroke(); }
      if (o.coat) { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.2; const c0 = qn, c1 = pc.C, dx = c1.x - c0.x, dy = c1.y - c0.y, d = Math.hypot(dx, dy) || 1, fx = f * dy / d, fy = -f * dx / d, fr = 9 * sc; ctx.beginPath(); ctx.moveTo(c0.x + fx * fr, c0.y + fy * fr); ctx.lineTo(c1.x + fx * fr + dx * .1, c1.y + fy * fr + dy * .1); ctx.stroke(); }
      if (['polo', 'suit', 'cardigan', 'uniform', 'chef', 'hawaiian', 'jumpsuit', 'fatigues', 'leather', 'turnout'].includes(o.top)) { // collar
        const c = qn; ctx.fillStyle = rgb(o.top === 'suit' ? hx(o.topC2) : topC, .92); ctx.beginPath(); ctx.ellipse(c.x, c.y + 2 * sc, 7 * sc, 3.2 * sc, 0, 0, 7); ctx.fill();
      }
      // fabric folds
      ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1;
      for (const u of [.36, .5, .62]) { const c = pc.Mm ? centre(u, pc.A, pc.Mm, pc.C) : null; if (!c) continue; ctx.beginPath(); ctx.moveTo(c.x - 4 * f, c.y - 2); ctx.quadraticCurveTo(c.x + 2 * f, c.y + 2, c.x + 9 * f, c.y); ctx.stroke(); }
      ctx.restore();
    }
    if (o.bib || o.apron) { // overalls bib with straps, or a cook's apron
      const col = o.bib ? o.botC : o.apron, top = o.bib ? .26 : .36, r = clothes(top, o.bib ? .76 : 1.1, rgb(hx(col)), o.bib ? 1.3 : 1.7, true, !o.bib, .3);
      if (r) {
        const q0 = r.q[0], q1 = r.q[1], dx = q1.x - q0.x, dy = q1.y - q0.y, d = Math.hypot(dx, dy) || 1, nx = f * dy / d, ny = -f * dx / d, F = pw(FW, top) * sc * w;
        const p1 = { x: q0.x + nx * (F - 1), y: q0.y + ny * (F - 1) }, sh = pc.Mm ? centre(.02, pc.A, pc.Mm, pc.C) : pc.A, bk = pw(BW, 0) * sc * w * (o.bib ? .75 : -.2);
        ctx.strokeStyle = rgb(hx(col), .92); ctx.lineWidth = (o.bib ? 2.6 : 1.3) * sc; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.quadraticCurveTo(sh.x + nx * 2, sh.y + ny * 2 - 3, sh.x - nx * bk, sh.y - ny * bk); ctx.stroke();
        if (o.bib) { ctx.fillStyle = '#c9a54a'; ctx.beginPath(); ctx.arc(p1.x - nx * 1.5, p1.y - ny * 1.5, 1.3 * sc, 0, 7); ctx.fill(); }
      }
    }
    if (o.top === 'hoodie' && shirt) { // hood lump at the back of the neck
      const c = pc.A, dx = pc.C.x - pc.A.x, dy = pc.C.y - pc.A.y, d = Math.hypot(dx, dy) || 1, fx = f * dy / d, fy = -f * dx / d;
      ctx.fillStyle = rgb(topC, .85); ctx.beginPath(); ctx.ellipse(c.x - fx * 8 * sc + dx / d * 2, c.y - fy * 8 * sc + dy / d * 2, 6 * sc, 5 * sc, 0, 0, 7); ctx.fill();
    }
    if (pc.seg || pc.Mm) { drawWounds(ctx, b, s.chest, path, skin); drawWounds(ctx, b, s.abdomen, path, skin); }
    // cut through the middle
    if (!joined) {
      if (pc.seg === s.chest) stumpCap(ctx, b, b.waistA || (b.waistA = { f }), pc.C.x, pc.C.y, Math.atan2(pc.C.y - pc.A.y, pc.C.x - pc.A.x), 12 * sc * w, 'waist');
      if (pc.seg === s.abdomen) stumpCap(ctx, b, b.waistB || (b.waistB = { f: -f }), pc.A.x, pc.A.y, Math.atan2(pc.A.y - pc.C.y, pc.A.x - pc.C.x), 12 * sc * w, 'waist');
    }
  }
  // torn sockets where a head, arm or leg came off the torso
  for (const st of b.stumps) if ((st.seg === s.chest || st.seg === s.abdomen) && st.name !== 'abdomen' && !st.seg.gone) {
    const sg = st.seg, ang = Math.atan2(sg.b.y - sg.a.y, sg.b.x - sg.a.x) + st.rel;
    stumpCap(ctx, b, st, st.p.x, st.p.y, ang, st.name === 'head' ? 6 * sc : st.r, st.name === 'head' ? 'neck' : 'limb');
  }
}

function headPath(s) {
  const pts = [[-1, -11.6], [5.5, -10], [8.8, -5], [9.7, -1.4], [9, .4], [12.2, 4.2], [9.7, 5.6], [10.1, 7.1], [9.3, 8.3], [9.9, 9.4], [9, 10.6], [9.6, 12.6], [7.2, 14.1], [2.5, 12.8], [-2.2, 9.6], [-6.6, 8.2], [-10, 3.2], [-10.8, -3.5], [-7.4, -9.6]];
  return spline(pts.map(([x, y]) => [x * s, y * s]), true);
}
function spline(pts, closed) {
  const P = new Path2D(), n = pts.length;
  const g = i => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  P.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    P.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
B.spline = spline;
function hairBack(ctx, b, s) {
  const L = b.L; if (!['long', 'bob', 'pony'].includes(L.hair)) return;
  ctx.fillStyle = L.hairC;
  if (L.hair === 'long') ctx.fill(spline([[-2, -12.5], [-10.5, -7], [-12.4, 2], [-12, 13], [-10, 22], [-3, 20], [-4, 10], [-1, 2]].map(([x, y]) => [x * s, y * s]), true));
  if (L.hair === 'bob') ctx.fill(spline([[-2, -12.5], [-10.8, -7], [-12, 2], [-11, 10], [-6, 11.5], [-2, 8], [0, 0]].map(([x, y]) => [x * s, y * s]), true));
  if (L.hair === 'pony') ctx.fill(spline([[-9, -5], [-13.5, -3.5], [-15.5, 4], [-14.5, 14], [-12.5, 17], [-12, 8], [-11, 0]].map(([x, y]) => [x * s, y * s]), true));
}
function hairTop(ctx, b, s) {
  const L = b.L, st = L.hair; if (st === 'bald') {
    if (L.age > 55) { ctx.fillStyle = L.hairC; ctx.globalAlpha = .8; ctx.fill(spline([[-10.4, -3], [-10.6, 3], [-7.6, 7], [-4.5, 4], [-7, -.5]].map(([x, y]) => [x * s, y * s]), true)); ctx.globalAlpha = 1; }
    return;
  }
  if (st === 'mohawk') {   // shaved sides, a dyed crest
    ctx.fillStyle = L.hairC; ctx.globalAlpha = .35;
    ctx.fill(spline([[7.2, -8.2], [2, -12], [-5, -11.6], [-10.6, -6], [-11.1, 1], [-8.5, 5.5], [-6.2, 3], [-3.5, -3], [1.5, -6.6], [5, -7.2]].map(([x, y]) => [x * s, y * s]), true)); ctx.globalAlpha = 1;
    // a fan of spikes standing up along the top of the skull, front to back
    const P = new Path2D(), cx = -1.4, cy = -1.6, N = 11;
    for (let i = 0; i <= N; i++) { const t = -.78 - i * (2.05 / N), r = i % 2 ? 16.8 : 21.6 - Math.abs(i - N * .45) * .5; const x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r; i ? P.lineTo(x * s, y * s) : P.moveTo(x * s, y * s); }
    for (let i = N; i >= 0; i--) { const t = -.78 - i * (2.05 / N), r = 11.6; P.lineTo((cx + Math.cos(t) * r) * s, (cy + Math.sin(t) * r) * s); }
    P.closePath();
    ctx.fillStyle = L.dye || L.hairC; ctx.fill(P);
    const g = ctx.createLinearGradient(0, -23 * s, 0, -9 * s); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); ctx.fillStyle = g; ctx.fill(P);
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .5 * s; ctx.beginPath(); for (const [x0, y0, x1, y1] of [[5, -11, 5.6, -17], [0, -12.6, -.6, -21], [-5.6, -12.4, -6.8, -20], [-10, -10, -11.6, -16]]) { ctx.moveTo(x0 * s, y0 * s); ctx.lineTo(x1 * s, y1 * s); } ctx.stroke();
    return;
  }
  if (st === 'afro') {
    const P = spline([[9.2, -5.4], [9.6, -12.4], [4.6, -19.4], [-4, -21.2], [-12.4, -17.6], [-16.8, -9], [-16.4, .6], [-12, 6.4], [-7.4, 3.6], [-4, -2.6], [2, -6.6], [6.6, -5.6]].map(([x, y]) => [x * s, y * s]), true);
    ctx.fillStyle = L.hairC; ctx.fill(P);
    for (let i = 0; i < 14; i++) { const a = -.4 - i * .24, r = 13.4; ctx.beginPath(); ctx.arc((-3.6 + Math.cos(a) * r) * s, (-7.6 + Math.sin(a) * r) * s, 2.6 * s, 0, 7); ctx.fill(); }
    const g = ctx.createRadialGradient(-2 * s, -14 * s, 2 * s, -3 * s, -8 * s, 16 * s); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); ctx.fillStyle = g; ctx.fill(P);
    return;
  }
  let pts;
  if (st === 'buzz') pts = [[7.2, -8.2], [2, -12], [-5, -11.6], [-10.6, -6], [-11.1, 1], [-8.5, 5.5], [-6.2, 3], [-3.5, -3], [1.5, -6.6], [5, -7.2]];
  else if (st === 'curly') pts = [[8.6, -6], [7, -11], [1, -14.5], [-6.5, -13.5], [-12.4, -7.5], [-12.6, 1], [-9.6, 6.5], [-6.4, 3.5], [-3.6, -3], [2, -6.2], [6, -5]];
  else if (st === 'side') pts = [[10.2, -5.6], [8, -10.8], [1.5, -13.4], [-6.5, -12.4], [-11.4, -6.5], [-11.4, 1.4], [-8.7, 6], [-6.2, 3], [-3.5, -2.8], [2, -6.4], [6.4, -6.8]];
  else if (st === 'short') pts = [[8.4, -7], [5, -11.8], [-1.5, -13.1], [-7.5, -11.6], [-11.4, -6], [-11.4, 1.5], [-8.7, 6], [-6.2, 3], [-3.5, -2.8], [2, -6.4], [6, -6.6]];
  else pts = [[9.2, -5.4], [7.6, -10.8], [1, -13.4], [-7, -12.2], [-11.6, -6], [-12, 2], [-10.5, 8], [-6.2, 5], [-2.6, -2], [2.5, -6.4], [7, -5]]; // long / bob / pony / bun
  ctx.fillStyle = L.hairC; if (st === 'buzz') ctx.globalAlpha = .7;
  const P = spline(pts.map(([x, y]) => [x * s, y * s]), true); ctx.fill(P); ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(-4 * s, -14 * s, 2 * s, -2 * s); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = g; ctx.fill(P);
  if (st === 'curly') { ctx.fillStyle = L.hairC; for (let i = 0; i < 9; i++) { const a = -Math.PI * (.1 + i * .1); ctx.beginPath(); ctx.arc(Math.cos(a) * 12 * s - 1.5 * s, Math.sin(a) * 12 * s - 1 * s, 2.6 * s, 0, 7); ctx.fill(); } }
  if (st === 'bun') { ctx.fillStyle = L.hairC; ctx.beginPath(); ctx.arc(-9 * s, -10 * s, 4 * s, 0, 7); ctx.fill(); }
}
function glasses(ctx, L, s) {
  const g = L.o.glasses; if (!g) return;
  const sh = g === 'shades';
  ctx.strokeStyle = sh ? '#121212' : '#2b2622'; ctx.lineWidth = .65 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(5.4 * s, -.2 * s); ctx.lineTo(-1 * s, -.9 * s); ctx.stroke();   // arm back to the ear
  ctx.beginPath(); ctx.ellipse(7.5 * s, 1 * s, 2.15 * s, sh ? 1.75 * s : 1.65 * s, .05, 0, 7);
  if (sh) { ctx.fillStyle = 'rgba(12,12,16,.94)'; ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(8.2 * s, .2 * s, .7 * s, .35 * s, -.4, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = 'rgba(210,228,240,.16)'; ctx.fill(); ctx.stroke(); }
}
// hats, in head space: x toward the face, y down, the crown of the skull near y = -13
function hat(ctx, L, s) {
  const o = L.o, t = o.hat; if (!t) return;
  const c = hx(o.hatC || '#333333');
  const S = pts => spline(pts.map(([x, y]) => [x * s, y * s]), true);
  const shade = (P, y0, y1) => { const g = ctx.createLinearGradient(0, y0 * s, 0, y1 * s); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = g; ctx.fill(P); };
  const fill = (P, col) => { ctx.fillStyle = col; ctx.fill(P); };
  if (t === 'hardhat') {
    ctx.fillStyle = o.hatC; ctx.beginPath(); ctx.ellipse(-.5 * s, -7.5 * s, 12.2 * s, 7.6 * s, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-12.5 * s, -8 * s, 27 * s, 2 * s);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(1 * s, -11 * s, 5 * s, 2 * s, -.2, 0, 7); ctx.fill();
  } else if (t === 'cap') {
    const P = S([[9.6, -6.4], [8.6, -11.6], [2, -14.8], [-6, -14.2], [-11.8, -9], [-12.4, -5.4], [-2, -6.4]]); fill(P, rgb(c)); shade(P, -15, -5);
    fill(S([[7.6, -7.6], [13, -8.4], [18, -6.6], [17.4, -5.4], [12.6, -5.8], [7.8, -5.4]]), rgb(c, .78));
    ctx.fillStyle = rgb(c, .7); ctx.beginPath(); ctx.ellipse(-1.6 * s, -14.6 * s, 1.6 * s, .8 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .5 * s; ctx.beginPath(); ctx.moveTo(-1.6 * s, -14.4 * s); ctx.quadraticCurveTo(5 * s, -12.4 * s, 8.8 * s, -6.8 * s); ctx.stroke();
  } else if (t === 'police') {
    const P = S([[10.6, -9.6], [13.6, -14.2], [9, -17], [-9.6, -16.8], [-14, -14], [-12, -9.6]]); fill(P, rgb(c)); shade(P, -17, -9);
    ctx.fillStyle = '#121212'; ctx.fillRect(-11.8 * s, -9.8 * s, 22.4 * s, 3.6 * s);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-11.8 * s, -9.8 * s, 22.4 * s, .45 * s);
    fill(S([[8, -6.8], [12.6, -6.8], [16.8, -4.8], [16.2, -3.8], [11.6, -4.6], [8.2, -5]]), '#0f0f0f');
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(10 * s, -6.2 * s, 4 * s, .4 * s);
    ctx.fillStyle = '#d8b24a'; ctx.beginPath(); ctx.arc(10 * s, -12.6 * s, 1.7 * s, 0, 7); ctx.fill();
  } else if (t === 'helmet') {
    const P = S([[11.6, -4], [10.6, -10.6], [4.2, -16], [-4.4, -16.4], [-11.4, -12.4], [-14.4, -5], [-13.8, -2.8], [-2, -4.4]]); fill(P, rgb(c)); shade(P, -16, -3);
    ctx.save(); ctx.clip(P); ctx.fillStyle = rgb(c, .72); for (const [x, y, r] of [[-6, -12, 3], [3, -13.5, 2.4], [-11, -6, 2.6], [6, -7, 2.2]]) { ctx.beginPath(); ctx.ellipse(x * s, y * s, r * s * 1.4, r * s * .8, .3, 0, 7); ctx.fill(); } ctx.restore();
    ctx.strokeStyle = rgb(c, .55); ctx.lineWidth = 1 * s; ctx.beginPath(); ctx.moveTo(-14 * s, -3.6 * s); ctx.quadraticCurveTo(-2 * s, -5.4 * s, 11.6 * s, -4.2 * s); ctx.stroke();
    ctx.strokeStyle = '#2a2a22'; ctx.lineWidth = .9 * s; ctx.beginPath(); ctx.moveTo(-1.5 * s, -4.2 * s); ctx.quadraticCurveTo(1 * s, 6 * s, 6.5 * s, 13.4 * s); ctx.stroke();
  } else if (t === 'fire') {
    fill(S([[10.6, -6.6], [13.6, -5.2], [6, -4.4], [-8, -4.6], [-19.6, -1.6], [-20.4, -3.4], [-12.4, -7]]), rgb(c, .82));
    const P = S([[10.6, -6.4], [9.8, -12.2], [3, -17.6], [-5.2, -17.6], [-11.6, -12.8], [-12.8, -6.4]]); fill(P, rgb(c)); shade(P, -18, -5);
    ctx.strokeStyle = rgb(c, .7); ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(8 * s, -12.6 * s); ctx.quadraticCurveTo(1 * s, -19.4 * s, -10 * s, -13.8 * s); ctx.stroke();
    ctx.save(); ctx.translate(9.4 * s, -11.6 * s); ctx.rotate(-.45); ctx.fillStyle = '#f2efe4'; ctx.fillRect(-1.3 * s, -2.4 * s, 2.6 * s, 4.8 * s); ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-.5 * s, -1 * s, 1 * s, 2 * s); ctx.restore();
  } else if (t === 'toque') {
    ctx.fillStyle = rgb(c);
    for (const [x, y, r] of [[-10, -16, 5.2], [-6, -21, 7.6], [1, -23, 8.6], [7, -18.6, 6.4]]) { ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, 7); ctx.fill(); }
    const g = ctx.createLinearGradient(0, -31 * s, 0, -12 * s); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.14)');
    ctx.fillStyle = g; for (const [x, y, r] of [[-10, -16, 5.2], [-6, -21, 7.6], [1, -23, 8.6], [7, -18.6, 6.4]]) { ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, 7); ctx.fill(); }
    const P = S([[10.2, -7.2], [10, -13.6], [-11.4, -14.2], [-12.2, -7.8]]); fill(P, rgb(c, .97)); shade(P, -14, -7);
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = .6 * s; ctx.beginPath(); for (let x = -9; x < 9; x += 3) { ctx.moveTo(x * s, -13.4 * s); ctx.lineTo(x * s, -8 * s); } ctx.stroke();
  } else if (t === 'straw') {
    const P = S([[8.4, -8], [7.8, -15.6], [1, -18.2], [-7.6, -17.6], [-9.8, -14.8], [-10.6, -8]]); fill(P, rgb(c)); shade(P, -18, -8);
    ctx.save(); ctx.clip(P); ctx.strokeStyle = 'rgba(110,76,30,.35)'; ctx.lineWidth = .4 * s; ctx.beginPath(); for (let y = -18; y < -8; y += 1.2) { ctx.moveTo(-12 * s, y * s); ctx.lineTo(10 * s, (y + .6) * s); } ctx.stroke();
    ctx.fillStyle = '#5a3320'; ctx.fillRect(-11 * s, -11.2 * s, 20 * s, 2.3 * s); ctx.restore();
    ctx.fillStyle = rgb(c, .9); ctx.beginPath(); ctx.ellipse(-1 * s, -8.2 * s, 21 * s, 2.7 * s, -.03, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(110,76,30,.4)'; ctx.lineWidth = .4 * s; ctx.beginPath(); ctx.ellipse(-1 * s, -8.2 * s, 18 * s, 1.8 * s, -.03, 0, 7); ctx.stroke();
  } else if (t === 'flat') {
    const P = S([[13.4, -7.2], [10.2, -11.8], [2, -14], [-7, -13.2], [-12, -9.4], [-12.4, -6.6], [2, -7.4]]); fill(P, rgb(c)); shade(P, -14, -6);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = .6 * s; ctx.beginPath(); ctx.moveTo(6 * s, -9 * s); ctx.quadraticCurveTo(10 * s, -8.4 * s, 13.2 * s, -7.4 * s); ctx.stroke();
  } else if (t === 'beanie') {
    const P = S([[10.4, -5.2], [9.4, -11.2], [2.6, -16], [-6.2, -15.6], [-12.4, -9.8], [-13, -4.6], [-1, -5.4]]); fill(P, rgb(c)); shade(P, -16, -4);
    const R = S([[10.6, -4.9], [10.2, -8.6], [-12.6, -9], [-13.1, -4.4]]); fill(R, rgb(c, .84));
    ctx.save(); ctx.clip(R); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = .5 * s; ctx.beginPath(); for (let x = -13; x < 11; x += 1.4) { ctx.moveTo(x * s, -9 * s); ctx.lineTo(x * s, -4 * s); } ctx.stroke(); ctx.restore();
  } else if (t === 'headband') {
    ctx.strokeStyle = rgb(c); ctx.lineWidth = 2.8 * s; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-12 * s, -5.2 * s); ctx.quadraticCurveTo(-1 * s, -10 * s, 9.6 * s, -7.6 * s); ctx.stroke();
  } else if (t === 'sunhat') {
    fill(S([[9.6, -8.2], [15.6, -3.6], [14.2, -2.6], [3, -6.4], [-8, -6.2], [-16.2, -2.6], [-17, -3.8], [-11.6, -8.4]]), rgb(c, .88));
    const P = S([[8.8, -7.4], [8, -13.8], [1, -16.2], [-7.6, -15.6], [-11, -12.8], [-11.6, -7.4]]); fill(P, rgb(c)); shade(P, -16, -7);
    ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = .45 * s; ctx.beginPath(); for (const y of [-9, -11]) { ctx.moveTo(-11 * s, y * s); ctx.lineTo(8.6 * s, y * s); } ctx.stroke();
  }
}
function beard(ctx, b, s) {
  const L = b.L; if (!L.beard) return;
  ctx.fillStyle = L.hairC;
  if (L.beard === 'stubble') { ctx.globalAlpha = .32; ctx.fill(spline([[-1.5, 4.5], [-2.4, 9.6], [2.6, 13], [7.2, 14.2], [9.8, 12.4], [9.4, 9.6], [10.2, 6.1], [8.4, 6], [6.5, 8.5], [2, 7]].map(([x, y]) => [x * s, y * s]), true)); ctx.globalAlpha = 1; }
  else if (L.beard === 'full') ctx.fill(spline([[-1.6, 4], [-2.6, 9.8], [2.4, 14.4], [7.6, 15.6], [10.4, 13], [9.6, 9.8], [10.5, 6.2], [8.6, 6], [7.6, 8.4], [2, 7.2]].map(([x, y]) => [x * s, y * s]), true));
  else if (L.beard === 'goatee') ctx.fill(spline([[7.4, 9.8], [9.6, 9.7], [10.2, 12.6], [7.6, 14.6], [6.4, 12]].map(([x, y]) => [x * s, y * s]), true));
  if (L.beard === 'mustache' || L.beard === 'goatee' || L.beard === 'full') ctx.fill(spline([[7.6, 6.6], [10.4, 5.9], [10.6, 6.9], [8.6, 7.4]].map(([x, y]) => [x * s, y * s]), true));
}
function drawHead(ctx, b) {
  const sg = b.s.head; if (sg.gone) return;
  const L = b.L, f = b.f, s = b.sc, skin = skinOf(b);
  const O = sg.b, N = sg.a;
  let ux = O.x - N.x, uy = O.y - N.y; const d = Math.hypot(ux, uy) || 1; ux /= d; uy /= d;   // up the neck
  const fwx = -uy * f, fwy = ux * f;
  // neck
  const base = { x: O.x - ux * 9 * s - fwx * 1 * s, y: O.y - uy * 9 * s - fwy * 1 * s };
  const nb = { x: N.x + ux * 1, y: N.y + uy * 1 };
  const neck = tube([nb, { x: (nb.x + base.x) / 2, y: (nb.y + base.y) / 2 }, base], [5.4 * s, 4.8 * s, 4.6 * s], [5.6 * s, 5 * s, 5 * s], f, !sg.stumpA, true);
  shadeFill(ctx, neck, rgb(skin, .93), nb, base, f, 6 * s);
  if (L.o.top === 'hoodie' || L.o.top === 'sweater') { ctx.fillStyle = rgb(hx(L.o.topC), .9); ctx.beginPath(); ctx.ellipse(nb.x + ux * 2, nb.y + uy * 2, 6.5 * s, 3 * s, Math.atan2(uy, ux) + Math.PI / 2, 0, 7); ctx.fill(); }
  drawWounds(ctx, b, sg, neck, skin);
  if (sg.stumpA) stumpCap(ctx, b, sg.stumpA, N.x, N.y, Math.atan2(-uy, -ux), 5.5 * s, 'neck');
  // head frame: x forward, y down
  ctx.save();
  ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([fwx, fwy, -ux, -uy, O.x, O.y])));
  hairBack(ctx, b, s);
  const P = headPath(s);
  ctx.fillStyle = rgb(skin); ctx.fill(P);
  const g = ctx.createRadialGradient(4 * s, -3 * s, 2 * s, 0, 0, 15 * s);
  g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.32)');
  ctx.fillStyle = g; ctx.fill(P);
  // jaw shadow and cheek
  ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.beginPath(); ctx.ellipse(2 * s, 10.5 * s, 6 * s, 2.5 * s, .3, 0, 7); ctx.fill();
  ctx.fillStyle = `rgba(200,70,60,${.08 * (1 - b.pale)})`; ctx.beginPath(); ctx.arc(5.5 * s, 4.5 * s, 3.2 * s, 0, 7); ctx.fill();
  // ear
  ctx.fillStyle = rgb(skin, .9); ctx.beginPath(); ctx.ellipse(-1.6 * s, 1.4 * s, 2.5 * s, 3.9 * s, -.15, 0, 7); ctx.fill();
  ctx.strokeStyle = rgb(skin, .68); ctx.lineWidth = .7 * s; ctx.beginPath(); ctx.arc(-1.4 * s, 1.2 * s, 1.5 * s, -2, 1.8); ctx.stroke();
  // face
  const alive = b.alive, con = b.conscious, pain = alive && con ? clamp(b.pain / 70 + b.ex * .5, 0, 1) : 0;
  const ex = 6.9 * s, ey = .9 * s;
  if (alive && con && b.blink > 0) {
    const open = 1 - pain * .5;
    ctx.fillStyle = '#f3eee8'; ctx.beginPath(); ctx.moveTo(5.5 * s, ey - .2 * s); ctx.quadraticCurveTo(7.4 * s, ey - 1.3 * s * open, 8.6 * s, ey + .1 * s); ctx.quadraticCurveTo(7.2 * s, ey + 1.3 * s * open, 5.6 * s, ey + .3 * s); ctx.fill();
    ctx.fillStyle = L.eye; ctx.beginPath(); ctx.ellipse(7.7 * s, ey + .05 * s, .55 * s, .95 * s * open, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.ellipse(7.9 * s, ey + .05 * s, .3 * s, .5 * s * open, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = rgb(skin, .45); ctx.lineWidth = .9 * s; ctx.beginPath(); ctx.moveTo(5.3 * s, ey - .3 * s); ctx.quadraticCurveTo(7.3 * s, ey - 1.5 * s * open, 8.9 * s, ey - .1 * s); ctx.stroke();
  } else if (!alive && b.cause !== 'closed' && (b.eyesOpen ?? (b.eyesOpen = Math.random() < .6))) {
    ctx.fillStyle = '#e6e1d8'; ctx.beginPath(); ctx.moveTo(5.6 * s, ey); ctx.quadraticCurveTo(7.4 * s, ey - .5 * s, 8.6 * s, ey + .1 * s); ctx.quadraticCurveTo(7.2 * s, ey + 1.1 * s, 5.6 * s, ey + .3 * s); ctx.fill();
    ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.ellipse(7.8 * s, ey + .25 * s, .55 * s, .5 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = rgb(skin, .5); ctx.lineWidth = 1.1 * s; ctx.beginPath(); ctx.moveTo(5.3 * s, ey); ctx.quadraticCurveTo(7.3 * s, ey - .6 * s, 8.9 * s, ey); ctx.stroke();
  } else {
    ctx.strokeStyle = rgb(skin, .5); ctx.lineWidth = .9 * s; ctx.beginPath(); ctx.moveTo(5.5 * s, ey + .2 * s); ctx.quadraticCurveTo(7.2 * s, ey + .9 * s, 8.7 * s, ey + .2 * s); ctx.stroke();
  }
  // brow
  ctx.strokeStyle = L.hairC; ctx.lineWidth = L.brow * s; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(5.2 * s, -1.9 * s + pain * .6 * s); ctx.quadraticCurveTo(7.4 * s, -2.9 * s + pain * 1.2 * s, 9.4 * s, -1.6 * s + pain * .2 * s); ctx.stroke();
  // nose shading and nostril
  ctx.strokeStyle = rgb(skin, .72); ctx.lineWidth = .6 * s; ctx.beginPath(); ctx.moveTo(9.6 * s, 4.9 * s); ctx.quadraticCurveTo(10.3 * s, 5.4 * s, 10.9 * s, 5 * s); ctx.stroke();
  // mouth
  const open = !alive ? .5 : !con ? .2 : pain;
  ctx.fillStyle = rgb(mix(skin, [160, 70, 70], .35)); ctx.beginPath(); ctx.ellipse(9.65 * s, 7.3 * s, .55 * s, .5 * s, 0, 0, 7); ctx.ellipse(9.7 * s, 9.1 * s, .6 * s, .55 * s, 0, 0, 7); ctx.fill();
  if (open > .12) {
    ctx.fillStyle = '#2a0b0b'; ctx.beginPath(); ctx.ellipse(9.1 * s, 8.3 * s, (.6 + open * .6) * s, (.35 + open * 1.3) * s, 0, 0, 7); ctx.fill();
    if (open > .45) { ctx.fillStyle = '#ece6da'; ctx.fillRect(8.8 * s, 7.4 * s, .9 * s, .5 * s); }
  } else { ctx.strokeStyle = rgb(skin, .55); ctx.lineWidth = .6 * s; ctx.beginPath(); ctx.moveTo(9.8 * s, 8.25 * s); ctx.lineTo(8.1 * s, 8.15 * s); ctx.stroke(); }
  beard(ctx, b, s);
  hairTop(ctx, b, s);
  glasses(ctx, L, s);
  hat(ctx, L, s);
  // wounds on the head, drawn in world space but clipped to the head
  ctx.restore();
  const Pw = new Path2D(); Pw.addPath(headPath(s), new DOMMatrix([fwx, fwy, -ux, -uy, O.x, O.y]));
  drawWounds(ctx, b, sg, Pw, skin);
  if (sg.dmg > 28) {
    // head trauma: blood out of the nose, mouth and ear, running down the face
    const tf = (x, y) => ({ x: O.x + fwx * x * s - ux * y * s, y: O.y + fwy * x * s - uy * y * s });
    const k = clamp((sg.dmg - 28) / 70, 0, 1), len = Math.min(16, 3 + (b.t - (sg.traumaT ?? (sg.traumaT = b.t))) * 3) * s * (.5 + k);
    ctx.save(); ctx.clip(Pw);
    for (const [x, y, w] of [[10.4, 5.6, 1.1], [9.4, 8.4, 1.3], [-1.4, 2.5, .9]]) { const q = tf(x, y); run(ctx, q.x, q.y, len * (w > 1 ? 1 : .7), w * s * (.6 + k * .6), sg.seedM || 3); }
    if (sg.dmg > 60) { const g = ctx.createRadialGradient(O.x - fwx * 3 * s, O.y - fwy * 3 * s, 0, O.x, O.y, 12 * s); g.addColorStop(0, 'rgba(90,0,0,.7)'); g.addColorStop(1, 'rgba(90,0,0,0)'); ctx.fillStyle = g; ctx.fill(Pw); }
    ctx.restore();
  }
}

B.drawHuman = (ctx, b) => {
  const [far, near] = sides(b);
  drawLimb(ctx, b, 'uarm' + far, true); drawLimb(ctx, b, 'farm' + far, true);
  drawLimb(ctx, b, 'thigh' + far, true); drawLimb(ctx, b, 'shin' + far, true); drawLimb(ctx, b, 'foot' + far, true);
  drawTorso(ctx, b);
  drawLimb(ctx, b, 'thigh' + near); drawLimb(ctx, b, 'shin' + near); drawLimb(ctx, b, 'foot' + near);
  drawHead(ctx, b);
  drawLimb(ctx, b, 'uarm' + near); drawLimb(ctx, b, 'farm' + near);
  for (const p of b.parts) if (p.pin) drawPin(ctx, p);
};
function drawPin(ctx, p) {
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(p.x - .8, p.y - .8, 1.6, 0, 7); ctx.fill();
}
B.drawPin = drawPin;

// ---------- props ----------
function frame(ctx, a, c, flip) {
  // local x along a→c; local y "down" kept toward the floor so guns don't draw upside down
  const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const sgn = flip ? (ux >= 0 ? 1 : -1) : 1;
  ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([ux, uy, -uy * sgn, ux * sgn, a.x, a.y])));
  return L;
}
B.drawProp = (ctx, b) => {
  const t = b.prop;
  ctx.save();
  if (b.corners) {
    const [p0, p1, p2, p3] = b.corners;
    const L = frame(ctx, p0, p1, false), w = b.w, h = b.h;
    if (t === 'crate') {
      ctx.fillStyle = '#9a6d3c'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5a3c1e'; ctx.lineWidth = 1.2; for (let y = h / 4; y < h; y += h / 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.fillStyle = '#7a5229'; ctx.fillRect(0, 0, w, 7); ctx.fillRect(0, h - 7, w, 7); ctx.fillRect(0, 0, 7, h); ctx.fillRect(w - 7, 0, 7, h);
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(Math.atan2(h, w)); ctx.fillRect(-w * .7, -3.5, w * 1.4, 7); ctx.restore();
      ctx.fillStyle = '#2a2a2a'; for (const [x, y] of [[3.5, 3.5], [w - 3.5, 3.5], [3.5, h - 3.5], [w - 3.5, h - 3.5]]) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, 7); ctx.fill(); }
    } else if (t === 'anvil') {
      ctx.fillStyle = '#2d2f33'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-6, 10, 10, 10); ctx.lineTo(w - 4, 10); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(18, 10, w - 36, h - 22); ctx.fillRect(8, h - 12, w - 16, 12);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-6, 0, w + 4, 2);
    } else if (t === 'block') {
      ctx.fillStyle = '#8a8a86'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 120; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      ctx.fillStyle = '#5e5e5b'; ctx.fillRect(w * .18, h * .25, w * .22, h * .5); ctx.fillRect(w * .6, h * .25, w * .22, h * .5);
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.strokeRect(0, 0, w, h);
    } else if (t === 'barrel') {
      const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#6e1010'); g.addColorStop(.4, '#c22a20'); g.addColorStop(1, '#5a0c0c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; for (const y of [3, h / 3, h * 2 / 3, h - 5]) ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = '#f0c419'; ctx.beginPath(); ctx.moveTo(w / 2, h * .36); ctx.lineTo(w / 2 + 10, h * .58); ctx.lineTo(w / 2 - 10, h * .58); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.fillText('!', w / 2, h * .56);
      if (b.boom > 0) { ctx.fillStyle = 'rgba(255,200,80,.5)'; ctx.fillRect(0, 0, w, h); }
    } else if (t === 'spikes') {
      ctx.fillStyle = '#3a3c40'; ctx.fillRect(0, h * .3, w, h * .7);
      ctx.fillStyle = '#b8bcc2'; for (let x = 6; x < w; x += 12) { ctx.beginPath(); ctx.moveTo(x - 4, h * .32); ctx.lineTo(x, -14); ctx.lineTo(x + 4, h * .32); ctx.fill(); }
    }
  } else if (t === 'ball') {
    const p = b.parts[0], r = 17;
    const g = ctx.createRadialGradient(p.x - 6, p.y - 6, 2, p.x, p.y, r); g.addColorStop(0, '#dfe3e6'); g.addColorStop(.4, '#7f8589'); g.addColorStop(1, '#2b2e30');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(p.x, p.y, r * .7, b.roll, b.roll + 1.4); ctx.stroke();
  } else if (t === 'grenade') {
    const p = b.parts[0];
    ctx.fillStyle = '#3d4a2c'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 5.5, 6.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(p.x - 5, p.y); ctx.lineTo(p.x + 5, p.y); ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x, p.y + 6); ctx.stroke();
    ctx.fillStyle = '#777'; ctx.fillRect(p.x - 2, p.y - 9.5, 4, 3.5);
    if (b.fuse > 0 && (b.fuse * 6 | 0) % 2) { ctx.fillStyle = 'rgba(255,40,30,.9)'; ctx.beginPath(); ctx.arc(p.x, p.y - 10, 2, 0, 7); ctx.fill(); }
  } else if (t === 'rocket') {
    const p = b.parts[0], R = b.rocket;
    ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(R.dy, R.dx));
    const fl = 14 + Math.random() * 10, fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, 'rgba(255,250,210,.95)'); fg.addColorStop(.4, 'rgba(255,150,40,.8)'); fg.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-12 - fl, 0); ctx.lineTo(-12, 3); ctx.fill();
    ctx.fillStyle = '#3a4020'; ctx.beginPath(); ctx.moveTo(-12, -2.6); ctx.lineTo(-16, -6); ctx.lineTo(-8, -2.6); ctx.moveTo(-12, 2.6); ctx.lineTo(-16, 6); ctx.lineTo(-8, 2.6); ctx.fill();
    ctx.fillStyle = '#4e5a2a'; ctx.fillRect(-12, -2.6, 12, 5.2);
    ctx.beginPath(); ctx.moveTo(0, -4.6); ctx.quadraticCurveTo(12, -4, 15, 0); ctx.quadraticCurveTo(12, 4, 0, 4.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-12, -2.4, 24, 1);
  } else {
    const s = b.segs[0], L = frame(ctx, s.a, s.b, true);
    if (t === 'pistol') {
      ctx.fillStyle = '#1d1e20'; ctx.fillRect(-2, -4, L + 2, 5.5); ctx.fillStyle = '#2a2b2e'; ctx.fillRect(-1, 1.5, L - 2, 2.2);
      ctx.fillStyle = '#121214'; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(7, 2); ctx.lineTo(5, 15); ctx.lineTo(-3, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#121214'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(10, 4.5, 3, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, -4, L, 1);
    } else if (t === 'rifle') {
      ctx.fillStyle = '#1c1d1f'; ctx.fillRect(-14, -3, 22, 7); ctx.beginPath(); ctx.moveTo(-14, -3); ctx.lineTo(-20, -2); ctx.lineTo(-20, 7); ctx.lineTo(-10, 4); ctx.fill();
      ctx.fillStyle = '#25272a'; ctx.fillRect(4, -5, 38, 9); ctx.fillRect(42, -2.5, L - 40, 4); ctx.fillRect(40, -4, 18, 7);
      ctx.fillStyle = '#151618'; ctx.beginPath(); ctx.moveTo(22, 4); ctx.lineTo(30, 4); ctx.lineTo(33, 19); ctx.lineTo(26, 20); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(14, 4); ctx.lineTo(12, 15); ctx.lineTo(6, 14); ctx.fill();
      ctx.fillRect(14, -9, 16, 4); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(4, -5, L - 4, 1);
    } else if (t === 'shotgun') {
      ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(18, -3); ctx.lineTo(18, 5); ctx.lineTo(4, 5); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#26282b'; ctx.fillRect(16, -4, 18, 8); ctx.fillRect(32, -3.5, L - 32, 3.5); ctx.fillStyle = '#5a3a1e'; ctx.fillRect(42, .5, 24, 4);
      ctx.fillStyle = '#26282b'; ctx.fillRect(34, .2, L - 36, 2.5);
    } else if (t === 'hunting') {
      ctx.fillStyle = '#6b4626'; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(30, -2); ctx.lineTo(60, 1); ctx.lineTo(60, 4); ctx.lineTo(22, 4); ctx.lineTo(12, 7); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222428'; ctx.fillRect(26, -4.5, L - 26, 3.5); ctx.fillRect(28, -11, 30, 5); ctx.fillRect(34, -6.5, 3, 3); ctx.fillRect(50, -6.5, 3, 3);
      ctx.fillStyle = 'rgba(150,200,255,.25)'; ctx.fillRect(55, -10.5, 3, 4);
    } else if (t === 'katana') {
      ctx.fillStyle = '#1a1a1c'; ctx.fillRect(0, -1.8, 25, 3.6); ctx.fillStyle = '#7a1a1a'; for (let x = 2; x < 24; x += 5) ctx.fillRect(x, -1.8, 2.5, 3.6);
      ctx.fillStyle = '#b8a060'; ctx.fillRect(25, -4, 2.4, 8);
      const g = ctx.createLinearGradient(0, -2, 0, 2); g.addColorStop(0, '#f4f6f8'); g.addColorStop(.5, '#aeb4ba'); g.addColorStop(1, '#6f767c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(27.4, -1.6); ctx.quadraticCurveTo(70, -2.6, L + 2, -2.6); ctx.lineTo(L - 3, 1.4); ctx.quadraticCurveTo(70, 1.2, 27.4, 1.6); ctx.fill();
    } else if (t === 'knife') {
      ctx.fillStyle = '#2a1d14'; ctx.fillRect(-1, -1.8, 12, 3.6); ctx.fillStyle = '#c5c9cd'; ctx.beginPath(); ctx.moveTo(11, -1.6); ctx.lineTo(L + 2, -.2); ctx.lineTo(L - 4, 2.2); ctx.lineTo(11, 2.2); ctx.fill();
    } else if (t === 'axe') {
      ctx.fillStyle = '#7a4f28'; ctx.fillRect(-2, -2.2, L, 4.4);
      ctx.fillStyle = '#b81e1e'; ctx.beginPath(); ctx.moveTo(L - 12, -3); ctx.lineTo(L + 4, -3); ctx.lineTo(L + 4, 3); ctx.lineTo(L - 12, 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(L - 10, -3); ctx.quadraticCurveTo(L - 6, -12, L - 1, -18); ctx.lineTo(L + 4, -16); ctx.lineTo(L + 2, -3); ctx.fill();
      ctx.fillStyle = '#d8dde0'; ctx.beginPath(); ctx.moveTo(L - 1, -18); ctx.lineTo(L + 4, -16); ctx.lineTo(L + 3, -10); ctx.lineTo(L - 3, -12); ctx.fill();
      ctx.fillStyle = '#b81e1e'; ctx.beginPath(); ctx.moveTo(L - 8, 3); ctx.lineTo(L - 4, 9); ctx.lineTo(L, 3); ctx.fill();
    } else if (t === 'bat') {
      const g = ctx.createLinearGradient(0, -4, 0, 4); g.addColorStop(0, '#d9b27a'); g.addColorStop(1, '#8f6a3c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-2, -1.6); ctx.lineTo(28, -1.8); ctx.quadraticCurveTo(50, -4.4, L + 2, -4.4); ctx.quadraticCurveTo(L + 5, 0, L + 2, 4.4); ctx.quadraticCurveTo(50, 4.4, 28, 1.8); ctx.lineTo(-2, 1.6); ctx.fill();
      ctx.fillStyle = '#222'; ctx.fillRect(-4, -2.6, 3, 5.2); ctx.fillRect(0, -1.9, 18, 3.8);
    } else if (t === 'sledge') {
      ctx.fillStyle = '#c99a4a'; ctx.fillRect(-2, -2, L - 4, 4); ctx.fillStyle = '#222'; ctx.fillRect(-2, -2.4, 18, 4.8);
      ctx.fillStyle = '#3a3d42'; ctx.fillRect(L - 10, -7, 20, 14); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(L - 10, -7, 20, 2);
    } else if (t === 'revolver') {
      // wooden grip, fluted cylinder, long barrel with a top rib
      ctx.fillStyle = '#5b3a20'; ctx.beginPath(); ctx.moveTo(1, -1); ctx.lineTo(7, -1); ctx.quadraticCurveTo(6, 8, 3.5, 13.5); ctx.lineTo(-4.5, 12.5); ctx.quadraticCurveTo(-3, 5, 1, -1); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = .5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-1.5 + i * 1.6, 3); ctx.lineTo(-2.5 + i * 1.6, 11); ctx.stroke(); }
      ctx.fillStyle = '#2c2e31'; ctx.fillRect(1, -5.5, 10, 6); ctx.beginPath(); ctx.moveTo(1, -5.5); ctx.lineTo(-1.5, -8); ctx.lineTo(.5, -8.5); ctx.lineTo(3, -5.5); ctx.fill();
      const cg = ctx.createLinearGradient(0, -6, 0, 2); cg.addColorStop(0, '#6c7076'); cg.addColorStop(.5, '#3b3e43'); cg.addColorStop(1, '#232527');
      ctx.fillStyle = cg; ctx.fillRect(9, -6.2, 9, 8); ctx.fillStyle = 'rgba(0,0,0,.45)'; for (const y of [-4.4, -1.6, .8]) ctx.fillRect(9.8, y, 7.4, .8);
      ctx.fillStyle = '#2f3135'; ctx.fillRect(17.5, -5.2, L - 16, 3.8); ctx.fillRect(17.5, -6.3, L - 16, 1.3); ctx.fillRect(L - 1.5, -7.6, 1.4, 1.4);
      ctx.strokeStyle = '#1b1c1e'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(10.5, 3, 2.8, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(17.5, -6.3, L - 16, .6);
    } else if (t === 'smg') {
      // compact body, folding wire stock, long straight magazine
      ctx.strokeStyle = '#26282b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(-13, -2); ctx.lineTo(-13, 5); ctx.lineTo(0, 3); ctx.stroke();
      ctx.fillStyle = '#202224'; ctx.fillRect(0, -4.5, 34, 8.5); ctx.fillRect(34, -2.2, L - 34, 3.2); ctx.fillRect(L - 3, -3, 3, 4.6);
      ctx.fillStyle = '#2d3034'; ctx.fillRect(2, -6.5, 26, 2); for (let x = 3; x < 27; x += 2.5) ctx.fillRect(x, -7.3, 1.2, .8);
      ctx.fillStyle = '#17181a'; ctx.beginPath(); ctx.moveTo(4, 3.5); ctx.lineTo(10, 3.5); ctx.lineTo(9, 14); ctx.lineTo(3, 13); ctx.fill();
      ctx.beginPath(); ctx.moveTo(16, 3.5); ctx.lineTo(21, 3.5); ctx.lineTo(22.5, 21); ctx.lineTo(17.5, 21.5); ctx.fill();
      ctx.strokeStyle = '#17181a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(12.5, 5, 2.6, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(0, -4.5, 34, 1);
    } else if (t === 'minigun') {
      const g = b.gun, rot = g.rot || 0;
      // ammo box and the belt feeding the housing
      ctx.fillStyle = '#4a5228'; ctx.fillRect(-8, 9, 24, 17); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-8, 9, 24, 3); ctx.fillStyle = '#d8d0b0'; ctx.font = 'bold 4px Arial'; ctx.fillText('7.62', -4, 21);
      ctx.fillStyle = '#b8903a'; for (let i = 0; i < 6; i++) { const u = (i + (rot * .6) % 1) / 6; ctx.fillRect(14 + u * 10, 9 - u * 4 - 1.2, 1.4, 4); }
      // barrels: six round a spindle, three seen at a time, front ones lighter
      const bars = [];
      for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; bars.push({ y: Math.sin(a) * 4.2, z: Math.cos(a) }); }
      bars.sort((p, q) => p.z - q.z);
      for (const br of bars) { const l = 36 + br.z * 14 | 0; ctx.fillStyle = `rgb(${l},${l + 2},${l + 5})`; ctx.fillRect(34, br.y - 1.5, L - 32, 3); }
      ctx.fillStyle = '#2a2c30'; for (const x of [58, 92, L - 6]) ctx.fillRect(x, -6.5, 5, 13);
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.beginPath(); ctx.arc(L + 2, 0, 2.2, 0, 7); ctx.fill();
      // motor housing, carry handle, spade grip
      const hg = ctx.createLinearGradient(0, -10, 0, 10); hg.addColorStop(0, '#4a4e54'); hg.addColorStop(.5, '#2b2e32'); hg.addColorStop(1, '#1a1b1e');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, -10, 36, 19, 4) : ctx.rect(0, -10, 36, 19); ctx.fill();
      ctx.strokeStyle = '#1f2124'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(8, -10); ctx.quadraticCurveTo(18, -21, 30, -10); ctx.stroke();
      ctx.fillStyle = '#17181b'; ctx.fillRect(23, 8, 5, 9); ctx.fillRect(-7, -6, 7, 3); ctx.fillRect(-9, -7, 3, 13);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(2, -9, 32, 1.2);
      if ((g.spinv || 0) > .05) { ctx.fillStyle = `rgba(255,255,255,${.06 * g.spinv})`; ctx.fillRect(34, -5, L - 32, 10); }
    } else if (t === 'rpg') {
      const tg = ctx.createLinearGradient(0, -5.5, 0, 5.5); tg.addColorStop(0, '#6a7338'); tg.addColorStop(.5, '#4b5320'); tg.addColorStop(1, '#30361a');
      ctx.fillStyle = tg; ctx.fillRect(0, -5.5, L, 11);
      ctx.fillStyle = '#2b2f18'; ctx.fillRect(-4, -6.8, 7, 13.6); ctx.fillRect(L - 5, -6.3, 6, 12.6); ctx.fillRect(28, -6, 4, 12);
      ctx.fillStyle = '#1b1c1e'; ctx.fillRect(50, -12, 10, 6); ctx.fillRect(54, -6, 2, 1); ctx.fillStyle = 'rgba(150,200,255,.3)'; ctx.fillRect(58, -11, 2, 4);
      ctx.fillStyle = '#1b1c1e'; ctx.beginPath(); ctx.moveTo(40, 5); ctx.lineTo(45, 5); ctx.lineTo(46, 17); ctx.lineTo(40, 16); ctx.fill(); ctx.fillRect(62, 5, 4, 8);
      if (b.gun.cd <= 0) {
        // a rocket sitting in the tube
        ctx.fillStyle = '#4e5a2a'; ctx.beginPath(); ctx.moveTo(L, -4.5); ctx.lineTo(L + 9, -6.5); ctx.quadraticCurveTo(L + 22, -5, L + 25, 0); ctx.quadraticCurveTo(L + 22, 5, L + 9, 6.5); ctx.lineTo(L, 4.5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.ellipse(L + 14, -3, 6, 1.2, -.1, 0, 7); ctx.fill();
        ctx.fillStyle = '#8a8f93'; ctx.fillRect(L + 23, -1, 4, 2);
      } else { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(L + .5, 0, 1.5, 4.8, 0, 0, 7); ctx.fill(); }
    } else if (t === 'flamer') {
      // fuel tank slung under, a long wand, and a pilot light that is always lit
      ctx.fillStyle = '#9d2a1c'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(4, 4, 32, 12, 6) : ctx.rect(4, 4, 32, 12); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(9, 5.5, 22, 1.6); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(34, 7, 4, 6);
      ctx.strokeStyle = '#1e1f21'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(36, 10); ctx.quadraticCurveTo(46, 14, 50, 3); ctx.stroke();
      const wg = ctx.createLinearGradient(0, -3.5, 0, 3.5); wg.addColorStop(0, '#9a9fa6'); wg.addColorStop(.5, '#5c6066'); wg.addColorStop(1, '#3a3d42');
      ctx.fillStyle = wg; ctx.fillRect(-4, -3.2, L - 8, 6.4); ctx.fillStyle = '#2a2c30'; ctx.fillRect(L - 12, -4.2, 12, 8.4); ctx.fillRect(-6, -4, 5, 8);
      ctx.fillStyle = '#17181a'; ctx.beginPath(); ctx.moveTo(17, 3); ctx.lineTo(23, 3); ctx.lineTo(22, 15); ctx.lineTo(16.5, 14); ctx.fill(); ctx.fillRect(50, 3, 4, 10);
      const fl = .8 + Math.sin(B.world.time * 37) * .2; const pg = ctx.createRadialGradient(L + 2, 2, 0, L + 2, 2, 4 * fl);
      pg.addColorStop(0, 'rgba(200,225,255,.95)'); pg.addColorStop(.5, 'rgba(80,140,255,.7)'); pg.addColorStop(1, 'rgba(60,100,255,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(L + 2, 2, 4 * fl, 0, 7); ctx.fill();
    } else if (t === 'chainsaw') {
      const w = b.saw, ph = w.ph % 4, on = w.run > 0;
      // bar and chain
      ctx.fillStyle = '#aeb3b9'; ctx.beginPath(); ctx.moveTo(22, -5); ctx.lineTo(L - 2, -4); ctx.arc(L - 2, 0, 4, -Math.PI / 2, Math.PI / 2); ctx.lineTo(22, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(26, -1, L - 30, 2);
      ctx.fillStyle = '#3a3c40'; for (let x = 22 + ph; x < L - 2; x += 4) { ctx.fillRect(x, -6.4, 2.2, 1.8); ctx.fillRect(x + 1.5, 4.6, 2.2, 1.8); }
      ctx.beginPath(); ctx.arc(L - 2, 0, 5.6, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 1.6; ctx.strokeStyle = '#3a3c40'; ctx.stroke();
      // engine body, top handle, rear handle
      const eg = ctx.createLinearGradient(0, -10, 0, 10); eg.addColorStop(0, '#f08a2c'); eg.addColorStop(.6, '#d0611a'); eg.addColorStop(1, '#9a4310');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-6, -9, 30, 18, 5) : ctx.rect(-6, -9, 30, 18); ctx.fill();
      ctx.fillStyle = '#2b2c2f'; ctx.fillRect(-4, -9, 20, 5); ctx.fillRect(18, -7, 4, 14);
      ctx.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 4; i++) ctx.fillRect(2 + i * 4, 1, 2, 6);
      ctx.strokeStyle = '#232427'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(4, -9); ctx.quadraticCurveTo(8, -17, 18, -15); ctx.lineTo(22, -9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-15, -4); ctx.lineTo(-15, 5); ctx.lineTo(-6, 5); ctx.stroke();
      if (on) { ctx.fillStyle = 'rgba(70,70,70,.25)'; ctx.beginPath(); ctx.arc(-8, -10, 3 + Math.random() * 2, 0, 7); ctx.fill(); }
    } else if (t === 'machete') {
      ctx.fillStyle = '#1c1c1d'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-1, -2.2, 16, 4.4, 1.6) : ctx.rect(-1, -2.2, 16, 4.4); ctx.fill();
      ctx.fillStyle = '#b7b9bb'; for (const x of [3, 8.5]) { ctx.beginPath(); ctx.arc(x, 0, .8, 0, 7); ctx.fill(); }
      const g = ctx.createLinearGradient(0, -3, 0, 6); g.addColorStop(0, '#5f6468'); g.addColorStop(.6, '#9aa0a5'); g.addColorStop(1, '#e5e8ea');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(14.5, -2.6); ctx.lineTo(L - 6, -3.2); ctx.quadraticCurveTo(L + 3, -2.8, L + 1, 1.8); ctx.quadraticCurveTo(L - 18, 7, 14.5, 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(16, 2.4); ctx.quadraticCurveTo(L - 18, 6.2, L + .5, 1.6); ctx.stroke();
      ctx.fillStyle = 'rgba(60,40,20,.25)'; ctx.beginPath(); ctx.ellipse(30, 0, 6, 1.5, 0, 0, 7); ctx.fill();
    } else if (t === 'crowbar') {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const path = () => { ctx.beginPath(); ctx.moveTo(-5, -5); ctx.quadraticCurveTo(-1, 0, 5, 0); ctx.lineTo(L - 8, 0); ctx.quadraticCurveTo(L + 5, 0, L + 5, -7); ctx.quadraticCurveTo(L + 5, -13, L - 1, -13.5); };
      ctx.strokeStyle = '#8e1f15'; ctx.lineWidth = 4.2; path(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.save(); ctx.translate(0, -1.2); path(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = '#6b6f74'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-7, -7.5); ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (t === 'plank') {
      ctx.fillStyle = '#a77b47'; ctx.fillRect(-4, -4, L + 8, 8); ctx.strokeStyle = 'rgba(80,50,20,.4)'; ctx.lineWidth = .8; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-4, -2 + i * 1.5); ctx.lineTo(L + 4, -2.5 + i * 1.6); } ctx.stroke();
    }
  }
  ctx.restore();
  for (const p of b.parts) if (p.pin) drawPin(ctx, p);
};
})();

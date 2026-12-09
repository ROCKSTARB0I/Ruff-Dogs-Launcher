// Every surface texture is painted here at load time on canvases. No image files.
import * as THREE from 'three';

let seed = 1337;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const reseed = (s) => { seed = s; };

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
function noiseFill(ctx, w, h, base, amt, size = 1) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
    const n = (rnd() - 0.5) * amt;
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
      const i = ((y + yy) * w + (x + xx)) * 4;
      d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
// smooth value-noise blobs for puddles/stains
function blobs(ctx, w, h, n, rMin, rMax, color, alpha) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin);
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, `rgba(${color},${alpha})`); g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, r, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, 7); ctx.fill();
    }
  }
}

// Wet asphalt: albedo, roughness (puddles are glossy), normal-ish bump
export function asphalt() {
  const S = 1024;
  const [c, x] = canvas(S, S);
  noiseFill(x, S, S, [40, 41, 44], 26, 2);
  blobs(x, S, S, 60, 20, 90, '20,20,22', 0.35);
  // aggregate speckle
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${150 + rnd() * 60},${150 + rnd() * 60},${150 + rnd() * 60},${rnd() * 0.25})`; x.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); }
  // cracks + tar seams
  x.strokeStyle = 'rgba(10,10,10,0.7)';
  for (let i = 0; i < 14; i++) {
    x.lineWidth = 1 + rnd() * 2; x.beginPath(); let px = rnd() * S, py = rnd() * S; x.moveTo(px, py);
    for (let k = 0; k < 12; k++) { px += (rnd() - 0.5) * 60; py += (rnd() - 0.5) * 60; x.lineTo(px, py); } x.stroke();
  }
  const [rc, r] = canvas(S, S);
  noiseFill(r, S, S, [200, 200, 200], 40, 4);
  blobs(r, S, S, 34, 30, 130, '25,25,25', 0.95); // puddles: very low roughness
  return { map: tex(c), roughnessMap: tex(rc, { srgb: false }) };
}

export function concrete(tint = [118, 116, 110], scale = 1) {
  const S = 512;
  const [c, x] = canvas(S, S);
  noiseFill(x, S, S, tint, 22, 2);
  blobs(x, S, S, 25, 10, 60, '40,38,34', 0.18);
  // slab seams
  x.strokeStyle = 'rgba(30,30,30,0.55)'; x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * S / 4, 0); x.lineTo(i * S / 4, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.stroke(); }
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 1 + rnd() * 2); }
  const [rc, r] = canvas(S, S); noiseFill(r, S, S, [190, 190, 190], 50, 4); blobs(r, S, S, 12, 20, 70, '40,40,40', 0.8);
  return { map: tex(c), roughnessMap: tex(rc, { srgb: false }) };
}

export function brick(base = [120, 52, 40]) {
  const S = 512; const [c, x] = canvas(S, S);
  x.fillStyle = 'rgb(70,64,58)'; x.fillRect(0, 0, S, S);
  const bw = 64, bh = 22;
  for (let row = 0; row * bh < S; row++) {
    const off = (row % 2) * bw / 2;
    for (let col = -1; col * bw < S + bw; col++) {
      const v = (rnd() - 0.5) * 40;
      x.fillStyle = `rgb(${base[0] + v},${base[1] + v * 0.6},${base[2] + v * 0.5})`;
      x.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
      if (rnd() < 0.2) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4); }
    }
  }
  // grime streaks
  for (let i = 0; i < 40; i++) { const gx = rnd() * S; const g = x.createLinearGradient(gx, 0, gx, S); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fillRect(gx, rnd() * S * 0.5, 4 + rnd() * 10, S); }
  return tex(c);
}

// Facade atlas: cols x rows window bays. Returns albedo + emissive (lit windows) + roughness.
// style: 'office' (glass bands), 'brick', 'concrete', 'hotel', 'warehouse'
export function facade(style, cols = 8, rows = 8) {
  const BW = 64, BH = 80; const W = cols * BW, H = rows * BH;
  const [c, x] = canvas(W, H), [ec, e] = canvas(W, H), [rc, r] = canvas(W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(210,210,210)'; r.fillRect(0, 0, W, H);
  const wallCol = { office: [52, 58, 66], brick: [112, 54, 42], concrete: [108, 106, 100], hotel: [150, 128, 104], warehouse: [84, 88, 86], tech: [34, 40, 48] }[style];
  noiseFill(x, W, H, wallCol, 18, 2);
  if (style === 'brick') { const b = brick(wallCol); x.save(); x.globalAlpha = 0.9; const pat = x.createPattern(b.image, 'repeat'); x.fillStyle = pat; x.fillRect(0, 0, W, H); x.restore(); }
  if (style === 'warehouse') { for (let i = 0; i < W; i += 8) { x.fillStyle = i % 16 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)'; x.fillRect(i, 0, 3, H); } }
  const warm = ['255,206,140', '255,220,170', '255,190,120', '230,235,255', '180,210,255', '255,240,200'];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const bx = col * BW, by = row * BH;
    let wx = bx + 12, wy = by + 16, ww = BW - 24, wh = BH - 30;
    if (style === 'office' || style === 'tech') { wx = bx + 3; ww = BW - 6; wy = by + 10; wh = BH - 22; }
    if (style === 'warehouse') { if (row % 3 !== 0) continue; wy = by + 30; wh = 22; }
    // frame / sill
    x.fillStyle = style === 'hotel' ? 'rgb(200,184,160)' : 'rgba(20,20,22,0.9)';
    x.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(wx - 4, wy + wh + 3, ww + 8, 4);
    const lit = rnd() < (style === 'warehouse' ? 0.25 : style === 'tech' ? 0.6 : 0.38);
    const glassG = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
    glassG.addColorStop(0, 'rgb(28,34,44)'); glassG.addColorStop(1, 'rgb(12,14,20)');
    x.fillStyle = glassG; x.fillRect(wx, wy, ww, wh);
    r.fillStyle = 'rgb(28,28,28)'; r.fillRect(wx, wy, ww, wh);
    if (lit) {
      const wc = warm[Math.floor(rnd() * warm.length)];
      const k = 0.45 + rnd() * 0.55;
      const g = e.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, `rgba(${wc},${k * 0.75})`); g.addColorStop(1, `rgba(${wc},${k})`);
      e.fillStyle = g; e.fillRect(wx, wy, ww, wh);
      x.fillStyle = `rgba(${wc},0.5)`; x.fillRect(wx, wy, ww, wh);
      // blinds / silhouettes
      if (rnd() < 0.5) { e.fillStyle = 'rgba(0,0,0,0.45)'; for (let b = 0; b < wh; b += 5) e.fillRect(wx, wy + b, ww, 2); }
      if (rnd() < 0.15) { e.fillStyle = 'rgba(0,0,0,0.85)'; e.beginPath(); e.ellipse(wx + ww * (0.3 + rnd() * 0.4), wy + wh * 0.45, 6, 9, 0, 0, 7); e.fill(); e.fillRect(wx + ww * 0.3, wy + wh * 0.55, 14, wh); }
    }
    // mullions
    x.fillStyle = 'rgba(10,10,12,0.9)'; e.fillStyle = '#000';
    if (style !== 'warehouse') { x.fillRect(wx + ww / 2 - 1, wy, 2, wh); e.fillRect(wx + ww / 2 - 1, wy, 2, wh); }
    if (style === 'hotel') { x.fillStyle = 'rgba(60,20,20,0.6)'; x.fillRect(wx - 2, wy - 8, ww + 4, 5); }
  }
  // floor bands for office towers
  if (style === 'office' || style === 'tech') for (let row = 0; row < rows; row++) { x.fillStyle = style === 'tech' ? 'rgba(80,180,255,0.08)' : 'rgba(90,96,104,1)'; x.fillRect(0, row * BH, W, 8); }
  // vertical grime
  for (let i = 0; i < 30; i++) { const gx = rnd() * W; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)'); x.fillStyle = g; x.fillRect(gx, 0, 3 + rnd() * 8, H); }
  return { map: tex(c), emissiveMap: tex(ec), roughnessMap: tex(rc, { srgb: false }), bayW: 3.2, bayH: 3.6, cols, rows };
}

// Ground-floor shopfront band
export function storefront(kind = 0) {
  const W = 1024, H = 128; const [c, x] = canvas(W, H), [ec, e] = canvas(W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  x.fillStyle = 'rgb(26,26,30)'; x.fillRect(0, 0, W, H);
  const shops = 4; const sw = W / shops;
  const hues = ['255,196,120', '255,120,160', '120,220,255', '200,255,150', '255,240,200'];
  for (let i = 0; i < shops; i++) {
    const sx = i * sw;
    const open = rnd() < 0.7;
    // shutter or glass
    if (open) {
      const hc = hues[Math.floor(rnd() * hues.length)];
      const g = e.createLinearGradient(0, 30, 0, H); g.addColorStop(0, `rgba(${hc},0.9)`); g.addColorStop(1, `rgba(${hc},0.4)`);
      e.fillStyle = g; e.fillRect(sx + 18, 34, sw - 70, H - 40);
      x.fillStyle = `rgba(${hc},0.35)`; x.fillRect(sx + 18, 34, sw - 70, H - 40);
      e.fillStyle = 'rgba(0,0,0,0.6)'; for (let k = 0; k < 4; k++) e.fillRect(sx + 26 + k * 40, 70 + (k % 2) * 10, 18, H); // shelves / people
    } else {
      x.fillStyle = 'rgb(70,72,76)'; x.fillRect(sx + 18, 34, sw - 70, H - 40);
      for (let k = 34; k < H; k += 5) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(sx + 18, k, sw - 70, 2); }
      // graffiti
      x.strokeStyle = `hsl(${rnd() * 360},80%,60%)`; x.lineWidth = 4; x.beginPath();
      for (let k = 0; k < 6; k++) x.lineTo(sx + 30 + rnd() * (sw - 100), 50 + rnd() * 60); x.stroke();
    }
    // door
    x.fillStyle = 'rgb(14,14,16)'; x.fillRect(sx + sw - 46, 30, 30, H - 30);
    e.fillStyle = 'rgba(255,220,170,0.25)'; e.fillRect(sx + sw - 42, 36, 22, 30);
    // awning
    const ac = `hsl(${Math.floor(rnd() * 360)},45%,${25 + rnd() * 15}%)`;
    x.fillStyle = ac; x.fillRect(sx + 10, 0, sw - 20, 26);
    for (let k = 0; k < sw - 20; k += 24) { x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(sx + 10 + k, 0, 12, 26); }
  }
  return { map: tex(c), emissiveMap: tex(ec) };
}

// Neon sign: glowing text on transparent background (used as emissive + alpha)
export function neonSign(text, color = '#ff3cac', { font = '900 120px "Avenir Next Condensed", Impact, sans-serif', w = 1024, h = 256, script = false, frame = true } = {}) {
  const [c, x] = canvas(w, h);
  x.clearRect(0, 0, w, h);
  x.font = script ? `italic 800 ${h * 0.55}px "Snell Roundhand", "Brush Script MT", cursive` : font.replace('120px', `${Math.floor(h * 0.55)}px`);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  // fit
  let size = Math.floor(h * 0.55);
  while (x.measureText(text).width > w * 0.9 && size > 10) { size -= 4; x.font = x.font.replace(/\d+px/, size + 'px'); }
  for (const [blur, a] of [[40, 0.7], [18, 0.9], [6, 1]]) {
    x.shadowColor = color; x.shadowBlur = blur; x.fillStyle = color; x.globalAlpha = a; x.fillText(text, w / 2, h / 2);
  }
  x.shadowBlur = 0; x.globalAlpha = 1; x.fillStyle = '#ffffff'; x.globalAlpha = 0.85; x.fillText(text, w / 2, h / 2);
  if (frame) { x.globalAlpha = 1; x.strokeStyle = color; x.lineWidth = 6; x.shadowColor = color; x.shadowBlur = 20; x.strokeRect(14, 14, w - 28, h - 28); }
  return tex(c, { repeat: false });
}

export function roofTex() {
  const S = 256; const [c, x] = canvas(S, S);
  noiseFill(x, S, S, [48, 48, 50], 20, 2);
  x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 2;
  for (let i = 0; i < S; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); }
  blobs(x, S, S, 10, 10, 40, '20,20,20', 0.4);
  return tex(c);
}

export function grassTex() {
  const S = 512; const [c, x] = canvas(S, S);
  noiseFill(x, S, S, [34, 52, 28], 26, 2);
  for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(${40 + rnd() * 40},${70 + rnd() * 50},${30 + rnd() * 20},0.6)`; x.fillRect(rnd() * S, rnd() * S, 1, 3); }
  blobs(x, S, S, 20, 20, 60, '20,24,12', 0.3);
  return tex(c);
}

// Soft radial light pool (additive ground decal)
export function glowTex(inner = 'rgba(255,255,255,1)') {
  const S = 256; const [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(0.6, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return tex(c, { repeat: false });
}

// Blood splat decal (alpha), varied per call
export function bloodTex(kind = 0) {
  const S = 256; const [c, x] = canvas(S, S);
  x.clearRect(0, 0, S, S);
  const red = (a) => `rgba(${90 + rnd() * 40},${4 + rnd() * 8},${6 + rnd() * 8},${a})`;
  if (kind === 0) { // pool: one opaque, irregular body of blood with lobes, thicker dark centre
    x.fillStyle = 'rgb(120,8,12)';
    const lobes = 9 + Math.floor(rnd() * 6);
    x.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = i / 120 * Math.PI * 2;
      let r = 0.6;
      for (let k = 1; k <= 4; k++) r += Math.sin(a * (k * 2 + 1) + k * 1.7 + lobes) * 0.06 / k;
      const px = S / 2 + Math.cos(a) * r * S * 0.42, py = S / 2 + Math.sin(a) * r * S * 0.42;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.fill();
    for (let i = 0; i < lobes; i++) { const a = rnd() * 6.28, d = S * (0.2 + rnd() * 0.12); x.beginPath(); x.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 10 + rnd() * 24, 8 + rnd() * 16, a, 0, 7); x.fill(); }
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.3); g.addColorStop(0, 'rgba(60,0,3,0.7)'); g.addColorStop(1, 'rgba(60,0,3,0)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'source-over';
  } else { // spatter
    for (let i = 0; i < 70; i++) { const a = rnd() * 6.28, d = Math.pow(rnd(), 1.8) * S * 0.45; x.fillStyle = red(0.5 + rnd() * 0.5); x.beginPath(); x.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 2 + rnd() * 9 * (1 - d / S), 2 + rnd() * 5, a, 0, 7); x.fill(); }
    x.fillStyle = red(0.9); x.beginPath(); x.ellipse(S / 2, S / 2, 28, 22, 0, 0, 7); x.fill();
  }
  return tex(c, { repeat: false });
}

// Night sky dome gradient + city glow
export function skyTex() {
  const [c, x] = canvas(16, 512);
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#02030a'); g.addColorStop(0.55, '#0b1024'); g.addColorStop(0.8, '#2a1e33'); g.addColorStop(1, '#5a3a3a');
  x.fillStyle = g; x.fillRect(0, 0, 16, 512);
  const t = tex(c, { repeat: false }); return t;
}

/* Billy Bobby, drawn from scratch.
   Everything here is procedural: no photos, no pasted faces.
   Cute Billy is cached. Horror Billy is re-rolled every single time he is drawn,
   so he never looks the same twice. */
window.BillyArt = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l] };
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function makeNoise(R) {
    const P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = R();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const i0 = ((yi & 255) << 8), i1 = (((yi + 1) & 255) << 8), a = P[i0 | (xi & 255)], b = P[i0 | ((xi + 1) & 255)], c = P[i1 | (xi & 255)], d = P[i1 | ((xi + 1) & 255)];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  function fbm(n, x, y, o) { let s = 0, a = .5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * n(x * f + i * 17.3, y * f - i * 9.1); t += a; a *= .5; f *= 2.03 } return s / t }

  const SKIN0 = [255, 214, 172], SKIN1 = [196, 182, 132], SKIN2 = [146, 138, 126];
  const skinOf = rot => rot < .5 ? mix(SKIN0, SKIN1, rot * 2) : mix(SKIN1, SKIN2, (rot - .5) * 2);

  /* ---------- the skin: per-pixel lit, bumpy, blotched, wet ---------- */
  function skinCanvas(px, rot, R, wet) {
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
    const im = g.createImageData(px, px), D = im.data;
    const n1 = makeNoise(R), n2 = makeNoise(R), n3 = makeNoise(R), r = px / 2, s1 = px * .26, s2 = px * .055, s3 = px * .012;
    const base = skinOf(rot), green = [98, 112, 48], bruise = [84, 38, 64], raw = [88, 10, 16], yellow = [196, 170, 70];
    const L = norm3(-.45, -.62, .64), H = norm3(L[0], L[1], L[2] + 1);
    const bump = .15 + rot * rot * 4.5, fine = rot * 1.6, d = 1.5, amb = .66 - rot * .32, aoK = .16 + rot * .14;
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      const dx = (x + .5 - r) / r, dy = (y + .5 - r) / r, d2 = dx * dx + dy * dy;
      if (d2 >= 1.03) continue;
      const a = clamp((1 - Math.sqrt(d2)) * r + .5, 0, 1), nz0 = Math.sqrt(Math.max(0, 1 - d2));
      const h = fbm(n1, x / s1, y / s1, 4);
      const q = fbm(n2, x / s2, y / s2, 3), qx = fbm(n2, (x + d) / s2, y / s2, 3) - q, qy = fbm(n2, x / s2, (y + d) / s2, 3) - q;
      let fx = 0, fy = 0, f = 0;
      if (rot > .2) { f = n3(x / s3, y / s3); fx = n3((x + d) / s3, y / s3) - f; fy = n3(x / s3, (y + d) / s3) - f }
      let nx = dx - qx * bump - fx * fine, ny = dy - qy * bump - fy * fine, nz = nz0 + .06; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const hd = Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), sp = rot < .3 ? Math.pow(hd, 10) * (.16 - rot * .4) : Math.pow(hd, 40) * (.05 + wet * .35) + Math.pow(hd, 6) * .04;
      let col = base;
      if (rot > 0) {
        col = mix(col, green, sm((h - .5) / .14) * rot * .85);
        col = mix(col, bruise, sm((.45 - h) / .12) * rot * .9);
        col = mix(col, yellow, sm((q - .58) / .05) * sm((h - .45) / .1) * rot * .5);
        col = mix(col, raw, sm((q - .64) / .07) * rot * rot);
        if (rot > .5 && f > .8) col = mix(col, [30, 20, 18], (f - .8) * 3 * rot);
      }
      const sh = (amb + (1.08 - amb) * dif) * (1 - aoK + aoK * nz0), i = (y * px + x) * 4;
      D[i] = clamp(col[0] * sh + sp * 255, 0, 255); D[i + 1] = clamp(col[1] * sh + sp * 248, 0, 255); D[i + 2] = clamp(col[2] * sh + sp * 236, 0, 255); D[i + 3] = a * 255;
    }
    g.putImageData(im, 0, 0); return c;
  }

  /* ---------- little drawing helpers ---------- */
  const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU) };
  const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.abs(r), 0, TAU) };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s * 1.2, x, y - s * .35); g.bezierCurveTo(x + s * .8, y - s * 1.2, x + s * 1.5, y - s * .1, x, y + s * .9); g.fill() }
  function drip(g, x, y, len, w, col, R) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, y);
    const wob = (R() - .5) * w * .6;
    g.bezierCurveTo(x - w * .45 + wob, y + len * .4, x - w * .3, y + len * .8, x - w * .35, y + len);
    g.arc(x, y + len, w * .62, Math.PI, 0, true);
    g.bezierCurveTo(x + w * .3, y + len * .8, x + w * .45 + wob, y + len * .4, x + w / 2, y); g.closePath(); g.fill();
    g.save(); g.globalAlpha = .35; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.25)'; ell(g, x - w * .15, y + len - w * .1, w * .12, w * .25); g.fill();
  }
  function vein(g, R, x, y, ang, len, w, depth) {
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < len; s += 3) {
      ang += (R() - .5) * .8; x += Math.cos(ang) * 3; y += Math.sin(ang) * 3; g.lineTo(x, y);
      if (depth < 3 && R() < .08) { g.stroke(); vein(g, R, x, y, ang + (R() < .5 ? -1 : 1) * (.4 + R()), len * .55, w * .6, depth + 1); g.lineWidth = w; g.beginPath(); g.moveTo(x, y) }
    }
    g.stroke();
  }
  function blood(g, R, x, y, r, wet = 1) {
    const gr = g.createRadialGradient(x - r * .2, y - r * .2, r * .1, x, y, r * 1.1);
    gr.addColorStop(0, '#8e0a0e'); gr.addColorStop(.7, '#6a0308'); gr.addColorStop(1, 'rgba(60,0,4,.85)'); g.fillStyle = gr;
    g.beginPath(); const n = 14; for (let k = 0; k <= n; k++) { const a = k / n * TAU, rr2 = r * (.75 + R() * .45); k ? g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2) : g.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2) } g.closePath(); g.fill();
    for (let k = 0; k < 6; k++) { const a = R() * TAU, d = r * (1.1 + R() * 1.2); g.fillStyle = '#7a050a'; circ(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.05 + R() * .12)); g.fill() }
    if (wet) { g.fillStyle = 'rgba(255,200,200,.3)'; ell(g, x - r * .3, y - r * .35, r * .25, r * .1, -.5); g.fill() }
  }

  /* ---------- eyes ---------- */
  function eye(g, x, y, kind, R, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    const outline = '#3a2630';
    if (kind === 'cute') {
      g.fillStyle = '#fff'; circ(g, 0, 0, 30); g.fill(); g.lineWidth = 3; g.strokeStyle = outline; g.stroke();
      const ir = g.createRadialGradient(-4, -6, 2, 0, 2, 21); ir.addColorStop(0, '#9be0ff'); ir.addColorStop(.55, '#2f8bd0'); ir.addColorStop(1, '#173f6a');
      g.fillStyle = ir; circ(g, 0, 3, 20); g.fill(); g.fillStyle = '#1a1020'; heart(g, 0, 4, 9);
      g.fillStyle = '#fff'; circ(g, -8, -6, 6.5); g.fill(); circ(g, 8, 10, 3); g.fill();
    } else if (kind === 'happy') {
      g.strokeStyle = outline; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 6); g.quadraticCurveTo(0, -22, 22, 6); g.stroke();
    } else if (kind === 'sleep') {
      g.strokeStyle = outline; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, 14, 20, 0); g.stroke();
      for (const a of [-.9, -.5, -.1]) { g.beginPath(); g.moveTo(Math.cos(a + Math.PI / 2) * 18 * (a < -.4 ? 1 : -1), 6); g.lineTo(Math.cos(a + Math.PI / 2) * 22 * (a < -.4 ? 1 : -1), 14); }
    } else if (kind === 'stare') {
      g.fillStyle = '#fbfbf6'; circ(g, 0, 0, 33); g.fill(); g.lineWidth = 2; g.strokeStyle = outline; g.stroke();
      g.fillStyle = '#2a6fa8'; circ(g, 0, 0, 9); g.fill(); g.fillStyle = '#000'; circ(g, 0, 0, 4); g.fill();
    } else if (kind === 'blood' || kind === 'white') {
      const sc = g.createRadialGradient(-6, -6, 4, 0, 0, 33); sc.addColorStop(0, '#f4ead0'); sc.addColorStop(.7, '#e2c49a'); sc.addColorStop(1, '#a8603e');
      g.fillStyle = sc; circ(g, 0, 0, 32); g.fill();
      g.save(); circ(g, 0, 0, 32); g.clip(); g.strokeStyle = 'rgba(170,10,20,.75)';
      for (let k = 0; k < 14; k++) { const a = R() * TAU; vein(g, R, Math.cos(a) * 33, Math.sin(a) * 33, a + Math.PI + (R() - .5) * .6, 10 + R() * 18, 1.2, 2) }
      if (kind === 'white') { g.fillStyle = 'rgba(60,80,90,.6)'; ell(g, (R() - .5) * 10, -36, 16, 9); g.fill() }
      g.restore();
      if (kind === 'blood') {
        const ir = 10 + R() * 8, pr = R() < .5 ? 1.8 + R() * 2 : ir * .85;
        const ig = g.createRadialGradient(0, 0, 1, 0, 0, ir); ig.addColorStop(0, '#6a8a8a'); ig.addColorStop(1, '#22302e');
        const ox = (R() - .5) * 12, oy = (R() - .5) * 10;
        g.fillStyle = ig; circ(g, ox, oy, ir); g.fill(); g.fillStyle = '#050303'; circ(g, ox, oy, pr); g.fill();
      }
      g.lineWidth = 3; g.strokeStyle = '#4a0a10'; circ(g, 0, 0, 32); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.8)'; ell(g, -10, -12, 6, 3.5, -.6); g.fill();
      if (R() < .6) drip(g, (R() - .5) * 20, 26, 20 + R() * 60, 5 + R() * 4, '#6e0208', R);
    } else if (kind === 'hollow') {
      const sk = g.createRadialGradient(0, 4, 2, 0, 0, 36); sk.addColorStop(0, '#000'); sk.addColorStop(.6, '#120203'); sk.addColorStop(.85, '#3a060a'); sk.addColorStop(1, 'rgba(90,20,24,0)');
      g.fillStyle = sk; ell(g, 0, 0, 30 + R() * 6, 34 + R() * 6, (R() - .5) * .4); g.fill();
      g.strokeStyle = 'rgba(255,220,210,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 30, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
      if (R() < .55) { g.fillStyle = '#fff'; circ(g, (R() - .5) * 6, 4, 1.4); g.fill() }
      drip(g, (R() - .5) * 16, 24, 30 + R() * 70, 6 + R() * 5, R() < .5 ? '#0a0303' : '#5a0206', R);
    } else if (kind === 'sewn') {
      g.fillStyle = 'rgba(70,40,40,.35)'; ell(g, 0, 0, 30, 22); g.fill();
      g.strokeStyle = '#1c0f0f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(0, 8, 28, 0); g.stroke();
      for (let k = -22; k <= 22; k += 11) { g.lineWidth = 2.2; g.beginPath(); g.moveTo(k - 4, -8); g.lineTo(k + 4, 10); g.moveTo(k + 4, -8); g.lineTo(k - 4, 10); g.stroke(); g.fillStyle = '#7a0a10'; circ(g, k, 12, 2.2); g.fill() }
      drip(g, 4, 10, 15 + R() * 30, 4, '#6e0208', R);
    }
    g.restore();
  }
  const H_EYES = ['blood', 'hollow', 'white', 'stare', 'sewn', 'blood', 'hollow', 'blood'];

  /* ---------- mouths ---------- */
  function teethRow(g, R, pts, up) {
    for (let k = 0; k < pts.length; k++) {
      if (R() < .12) continue; // missing
      const [x, y, ang] = pts[k], w = 6 + R() * 6, h = 9 + R() * 16, sharp = R() < .35;
      const tone = [[236, 226, 188], [214, 198, 140], [180, 160, 100], [120, 98, 60], [70, 52, 32]][Math.floor(R() * R() * 5)];
      g.save(); g.translate(x, y); g.rotate(ang + (R() - .5) * .3); if (!up) g.scale(1, -1);
      const tg = g.createLinearGradient(0, 0, 0, h); tg.addColorStop(0, rgb(tone)); tg.addColorStop(1, rgb(mix(tone, [60, 40, 20], .5)));
      g.fillStyle = tg; g.beginPath(); g.moveTo(-w / 2, -2);
      if (sharp) { g.lineTo(0, h * 1.2); } else { g.lineTo(-w / 2 + 1, h - 3); g.quadraticCurveTo(0, h + 2, w / 2 - 1, h - 3) }
      g.lineTo(w / 2, -2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(40,20,10,.6)'; g.lineWidth = 1; g.stroke();
      g.restore();
    }
  }
  const qpt = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  let MROT = 0;
  function mouth(g, kind, R) {
    const lip = '#3a1218';
    if (kind === 'smile' || kind === 'grin') {
      const big = kind === 'grin';
      const mp = new Path2D(); mp.moveTo(big ? -36 : -22, big ? 44 : 50); mp.quadraticCurveTo(0, big ? 108 : 80, big ? 36 : 22, big ? 44 : 50); mp.quadraticCurveTo(0, big ? 54 : 58, big ? -36 : -22, big ? 44 : 50); mp.closePath();
      g.fillStyle = '#7a2235'; g.fill(mp); g.save(); g.clip(mp);
      g.fillStyle = '#ff8aa5'; ell(g, 0, big ? 84 : 68, big ? 20 : 11, big ? 13 : 7); g.fill();
      if (big) { g.fillStyle = '#fff'; g.fillRect(-30, 44, 60, 9) }
      g.restore(); g.lineWidth = 3; g.strokeStyle = lip; g.lineJoin = 'round'; g.stroke(mp);
    } else if (kind === 'flat') {
      g.strokeStyle = lip; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 58); g.lineTo(20, 58); g.stroke();
    } else if (kind === 'frown') {
      g.strokeStyle = lip; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 64); g.quadraticCurveTo(0, 50, 20, 64); g.stroke();
    } else if (kind === 'teeth') {
      const wd = 62 + R() * 22, dep = 100 + R() * 30, top = 26 + R() * 10;
      const A = [-wd, top], B = [wd, top], C1 = [0, dep], C2 = [0, top + 36];
      g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...C1, ...B); g.quadraticCurveTo(...C2, ...A); g.closePath();
      const gg = g.createLinearGradient(0, top, 0, dep); gg.addColorStop(0, '#2a0206'); gg.addColorStop(1, '#0a0002'); g.fillStyle = gg; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#8a1a26'; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...C2, ...B); g.lineTo(B[0], B[1] + 6); g.quadraticCurveTo(C2[0], C2[1] + 10, A[0], A[1] + 6); g.fill();
      const up = [], dn = []; const n = 14 + Math.floor(R() * 8);
      for (let k = 1; k < n; k++) { const t = k / n, p = qpt(A, C2, B, t), p2 = qpt(A, C2, B, t + .01); up.push([p[0], p[1] + 3, Math.atan2(p2[1] - p[1], p2[0] - p[0])]); const q = qpt(A, C1, B, t), q2 = qpt(A, C1, B, t + .01); dn.push([q[0], q[1] - 3, Math.atan2(q2[1] - q[1], q2[0] - q[0])]) }
      teethRow(g, R, up, true); teethRow(g, R, dn, false);
      g.restore();
      g.lineWidth = 3; g.strokeStyle = '#2a0a0e'; g.stroke();
      g.strokeStyle = 'rgba(255,220,220,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(A[0] + 10, A[1] + 4); g.quadraticCurveTo(0, dep - 8, B[0] - 10, B[1] + 4); g.stroke();
      g.strokeStyle = 'rgba(60,0,6,.7)'; g.lineWidth = 1.5; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * wd, top); g.lineTo(sx * (wd + 8 + R() * 14), top - 4 - R() * 10); g.stroke() }
      if (R() < .6) drip(g, (R() - .5) * 60, dep - 14, 20 + R() * 50, 4 + R() * 3, R() < .5 ? 'rgba(220,230,190,.55)' : '#5a0206', R);
    } else if (kind === 'scream' || kind === 'jaw') {
      // a mouth stretched past where a mouth should go: torn corners, wet gums, a dropped jaw
      const jaw = kind === 'jaw', wd = (jaw ? 52 : 46) + R() * 14, top = 30 + R() * 8, dep = jaw ? 128 + R() * 26 : 100 + R() * 20, sk = (R() - .5) * (jaw ? 46 : 16), N = 36;
      const U = [], L = [];
      for (let i = 0; i <= N; i++) { const t = i / N, x = -wd + 2 * wd * t; U.push([x, top - Math.sin(Math.PI * t) * (5 + R() * 2) + (R() - .5) * 3]); L.push([x + sk * Math.sin(Math.PI * t), top + Math.pow(Math.sin(Math.PI * t), .75) * (dep - top) + (R() - .5) * 6]) }
      const path = () => { g.beginPath(); g.moveTo(...U[0]); for (const p of U) g.lineTo(...p); for (let i = N; i >= 0; i--) g.lineTo(...L[i]); g.closePath() };
      // torn cheeks first, so the mouth sits on top of them
      for (const sx of [-1, 1]) {
        const x0 = sx * wd, y0 = top + 2; let x = x0, y = y0; const seg = [[x, y]];
        for (let k = 0; k < 6; k++) { x += sx * (6 + R() * 7); y -= 3 + R() * 6; seg.push([x, y + (R() - .5) * 4]) }
        const wd2 = (k, w) => seg.map(([px, py], i) => [px, py + (k * w * (1 - i / seg.length)) + (R() - .5) * 2]);
        const T0 = wd2(-1, 3.5), T1 = wd2(1, 3.5).reverse();
        g.beginPath(); [...T0, ...T1].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath();
        const fg = g.createLinearGradient(x0, y0, x, y); fg.addColorStop(0, '#2a0206'); fg.addColorStop(.5, '#6a1018'); fg.addColorStop(1, '#8a3038'); g.fillStyle = fg; g.fill();
        g.strokeStyle = 'rgba(40,0,6,.7)'; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = 'rgba(255,200,200,.3)'; g.lineWidth = 1; g.beginPath(); T0.forEach((p, i) => i ? g.lineTo(p[0], p[1] - 1) : g.moveTo(p[0], p[1] - 1)); g.stroke();
        for (let q = 0; q < 3; q++) { const p = seg[1 + Math.floor(R() * (seg.length - 2))]; drip(g, p[0], p[1] + 4, 8 + R() * 22, 2.5 + R() * 2, '#5a0206', R) }
        g.strokeStyle = 'rgba(70,20,24,.3)'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x0 + sx * 4, y0 + k * 8); g.quadraticCurveTo(x0 + sx * (18 + k * 3), y0 + k * 10 + 6, x0 + sx * (10 + k * 5), y0 + k * 16 + 14); g.stroke() }
      }
      // raw rim + lips
      const skc = skinOf(MROT);
      g.save(); g.filter = 'blur(4px)'; path(); g.strokeStyle = rgb(mix(skc, [70, 40, 40], .35)); g.lineWidth = 30; g.lineJoin = 'round'; g.stroke(); g.restore();
      g.save(); g.filter = 'blur(2.5px)'; path(); g.strokeStyle = 'rgba(110,24,34,.95)'; g.lineWidth = 12; g.stroke(); g.restore();
      path(); g.strokeStyle = 'rgba(50,6,12,.55)'; g.lineWidth = 2; g.stroke();
      // inside
      const ig = g.createRadialGradient(sk * .3, (top + dep) * .55, 4, 0, (top + dep) * .5, (dep - top) * .7); ig.addColorStop(0, '#000'); ig.addColorStop(.55, '#120103'); ig.addColorStop(1, '#3a060c');
      path(); g.fillStyle = ig; g.fill(); g.save(); path(); g.clip();
      g.strokeStyle = '#8a2430'; g.lineWidth = 26; path(); g.stroke(); g.strokeStyle = 'rgba(255,150,160,.25)'; g.lineWidth = 2; g.beginPath(); U.forEach((p, k) => k ? g.lineTo(p[0], p[1] + 9) : g.moveTo(p[0], p[1] + 9)); g.stroke();
      // tongue
      const tx = sk * .7, ty = dep - (dep - top) * .2, tg = g.createRadialGradient(tx - 6, ty - 8, 2, tx, ty, 34); tg.addColorStop(0, '#9a3040'); tg.addColorStop(.6, '#5a0e1a'); tg.addColorStop(1, '#220206');
      g.fillStyle = tg; g.beginPath(); g.ellipse(tx, ty, 30 + R() * 8, 16 + R() * 6, (R() - .5) * .5, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,0,4,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(tx, ty - 12); g.lineTo(tx + (R() - .5) * 6, ty + 10); g.stroke();
      g.fillStyle = 'rgba(255,220,220,.35)'; g.beginPath(); g.ellipse(tx - 10, ty - 8, 7, 3, -.3, 0, 7); g.fill();
      // teeth: crooked, gappy, both jaws
      const row = (P, up, n) => { const out = []; for (let k = 1; k < n; k++) { const i = Math.round(k / n * N), a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)]; out.push([P[i][0], P[i][1] + (up ? 4 : -4), Math.atan2(b[1] - a[1], b[0] - a[0])]) } teethRow(g, R, out, up) };
      row(U, true, 12 + Math.floor(R() * 5)); row(L, false, 9 + Math.floor(R() * 5));
      // spit strings
      for (let k = 0; k < 3 + R() * 4; k++) { const i = 4 + Math.floor(R() * (N - 8)), a = U[i], b = L[Math.min(N, i + Math.floor((R() - .5) * 6))]; g.strokeStyle = `rgba(225,230,205,${.3 + R() * .3})`; g.lineWidth = .7 + R() * 1.6; g.beginPath(); g.moveTo(a[0], a[1] + 8); g.quadraticCurveTo((a[0] + b[0]) / 2 + (R() - .5) * 14, (a[1] + b[1]) / 2 + 10 + R() * 20, b[0], b[1] - 8); g.stroke() }
      g.restore();
      // wet lip shine
      g.strokeStyle = 'rgba(255,225,225,.4)'; g.lineWidth = 1.6; g.beginPath(); for (let i = 3; i < N - 3; i++) { const p = U[i]; i === 3 ? g.moveTo(p[0], p[1] - 4) : g.lineTo(p[0], p[1] - 4) } g.stroke();
      g.beginPath(); for (let i = 6; i < N - 6; i++) { const p = L[i]; i === 6 ? g.moveTo(p[0], p[1] + 5) : g.lineTo(p[0], p[1] + 5) } g.strokeStyle = 'rgba(255,200,200,.22)'; g.stroke();
      drip(g, sk * .5 + (R() - .5) * 20, dep + 2, 24 + R() * 60, 5 + R() * 3, R() < .5 ? 'rgba(210,225,180,.55)' : '#5a0206', R);
      if (jaw) drip(g, (R() - .5) * 40, dep, 40 + R() * 60, 4, '#5a0206', R);
    } else if (kind === 'stitched') {
      g.strokeStyle = '#1c0f0f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-46, 56); g.quadraticCurveTo(0, 66, 46, 56); g.stroke();
      for (let k = -40; k <= 40; k += 10) { g.lineWidth = 2; g.beginPath(); g.moveTo(k - 3, 50); g.lineTo(k + 3, 70); g.stroke(); g.fillStyle = '#6a0208'; circ(g, k + 3, 70, 1.8 + R() * 1.5); g.fill() }
      drip(g, (R() - .5) * 40, 66, 20 + R() * 40, 4, '#6e0208', R);
    }
  }

  /* ---------- body ---------- */
  function hand(g, x, y, rot, R, ang = Math.PI / 2, sz = 13) {
    const sk = rgb(skinOf(rot));
    if (rot > .45) {
      g.strokeStyle = sk; g.lineCap = 'round';
      for (let k = -1.5; k <= 1.5; k++) {
        const a = ang + k * .28 + (R() - .5) * .15, L = 12 + rot * 26 + R() * 8, bend = (R() - .5) * .6;
        g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, y); const mx = x + Math.cos(a) * L * .55, my = y + Math.sin(a) * L * .55, ex = mx + Math.cos(a + bend) * L * .5, ey = my + Math.sin(a + bend) * L * .5;
        g.lineTo(mx, my); g.lineTo(ex, ey); g.stroke(); g.fillStyle = '#2a1a14'; circ(g, ex, ey, 2.2); g.fill();
      }
    }
    g.fillStyle = sk; circ(g, x, y, sz); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.5; g.stroke();
  }
  function stains(g, R, rot, n, area) {
    for (let k = 0; k < n; k++) {
      const x = area[0] + R() * area[2], y = area[1] + R() * area[3], r = 5 + R() * 16 * rot;
      if (R() < .35) { g.fillStyle = 'rgba(90,70,40,.25)'; ell(g, x, y, r * 1.4, r, R()); g.fill(); continue }
      blood(g, R, x, y, r, 0); if (R() < .7) drip(g, x + (R() - .5) * r, y, 10 + R() * 40, 3 + R() * 3, '#6a0308', R);
    }
  }
  function body(g, o, R) {
    const rot = o.rot, tall = o.pose === 'tall', sk = rgb(skinOf(rot));
    const shirt = rot < .3 ? '#ffffff' : rot < .7 ? '#e2dac4' : '#c4b998', pants = rot < .5 ? '#3a4f8c' : '#262a3c', shoe = rot < .5 ? '#6b4430' : '#241812';
    g.fillStyle = 'rgba(0,0,0,.18)'; ell(g, 150, tall ? 548 : 388, 80, 10); g.fill();
    if (!tall) {
      g.fillStyle = pants; rr(g, 110, 300, 36, 80, 14); g.fill(); rr(g, 154, 300, 36, 80, 14); g.fill();
      g.fillStyle = shoe; ell(g, 126, 382, 24, 11); g.fill(); ell(g, 174, 382, 24, 11); g.fill();
      const sh = new Path2D('M92 252 Q98 226 130 224 L170 224 Q202 226 208 252 L214 322 Q150 336 86 322 Z');
      const up = o.arms === 'up', dangle = rot > .55;
      const arms = up ? [[100, 248, 60, 192], [200, 248, 240, 192]] : dangle ? [[100, 250, 84, 338], [200, 250, 216, 338]] : [[100, 250, 80, 298], [200, 250, 220, 298]];
      g.strokeStyle = sk; g.lineCap = 'round'; g.lineWidth = 17; for (const [a, b, c, d] of arms) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke() }
      g.fillStyle = shirt; g.fill(sh); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.stroke(sh);
      g.fillStyle = shirt; for (const [a, b] of arms) { circ(g, a, b + 4, 21); g.fill(); g.stroke() }
      if (rot < .3) { g.fillStyle = rot ? 'rgba(224,85,154,.45)' : '#ff7fae'; heart(g, 150, 272, 13) }
      if (rot > .25) { g.save(); g.clip(sh); stains(g, R, rot, Math.floor(rot * 9), [92, 226, 120, 100]); g.restore() }
      for (const [, , c, d] of arms) hand(g, c, d, rot, R, up ? -Math.PI / 2 : Math.PI / 2);
    } else {
      g.fillStyle = pants; rr(g, 122, 400, 24, 140, 10); g.fill(); rr(g, 154, 400, 24, 140, 10); g.fill();
      g.fillStyle = shoe; ell(g, 134, 542, 18, 8); g.fill(); ell(g, 166, 542, 18, 8); g.fill();
      g.fillStyle = sk; g.fillRect(140, 160, 20, 100);
      g.strokeStyle = 'rgba(60,20,50,.4)'; for (let k = 0; k < 4; k++) vein(g, R, 142 + R() * 16, 170 + R() * 60, Math.PI / 2 + (R() - .5), 30 + R() * 30, 1.4, 1);
      g.strokeStyle = sk; g.lineCap = 'round'; g.lineWidth = 10; g.beginPath(); g.moveTo(116, 262); g.quadraticCurveTo(90, 400, 74, 500); g.stroke(); g.beginPath(); g.moveTo(184, 262); g.quadraticCurveTo(212, 400, 226, 500); g.stroke();
      const sh = new Path2D('M110 268 Q114 248 140 246 L160 246 Q186 248 190 268 L194 412 Q150 422 106 412 Z');
      g.fillStyle = shirt; g.fill(sh); g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; g.stroke(sh);
      g.save(); g.clip(sh); stains(g, R, rot, 10, [106, 250, 90, 170]); g.restore();
      hand(g, 74, 500, rot, R, Math.PI / 2, 10); hand(g, 226, 500, rot, R, Math.PI / 2, 10);
    }
  }

  /* ---------- the face and all the wrong things on it ---------- */
  const rp = (R, m = 80) => { const a = R() * TAU, d = Math.sqrt(R()) * m; return [Math.cos(a) * d, Math.sin(a) * d] };
  function skinMuts(g, o, R) {
    const has = m => o.muts.includes(m);
    if (has('veins')) { g.strokeStyle = 'rgba(58,18,70,.55)'; g.shadowColor = 'rgba(90,30,110,.6)'; g.shadowBlur = 3; for (let k = 0; k < 4 + R() * 5; k++) { const a = R() * TAU; vein(g, R, Math.cos(a) * 100, Math.sin(a) * 100, a + Math.PI + (R() - .5), 40 + R() * 60, 2.6, 0) } g.shadowBlur = 0 }
    if (has('mold')) for (let c = 0; c < 2 + R() * 2; c++) { const [cx, cy] = rp(R, 85); for (let k = 0; k < 40; k++) { const [dx, dy] = rp(R, 16); g.fillStyle = ['rgba(214,228,182,.8)', 'rgba(150,170,100,.85)', 'rgba(60,82,36,.85)', 'rgba(240,240,220,.7)'][Math.floor(R() * 4)]; g.shadowColor = 'rgba(200,220,160,.6)'; g.shadowBlur = 3; circ(g, cx + dx, cy + dy, .8 + R() * 3.2); g.fill() } g.shadowBlur = 0 }
    if (has('peel')) {
      const [cx, cy] = rp(R, 60), r = 18 + R() * 16; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU, d = r * (.6 + R() * .5); k ? g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d) : g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d) } g.closePath();
      const mg = g.createRadialGradient(cx, cy, 2, cx, cy, r); mg.addColorStop(0, '#5a050c'); mg.addColorStop(1, '#a8202a'); g.fillStyle = mg; g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(40,0,4,.55)'; g.lineWidth = 1; const ang = R() * TAU; for (let k = -r; k < r; k += 3) { g.beginPath(); g.moveTo(cx + Math.cos(ang) * -r + Math.cos(ang + 1.57) * k, cy + Math.sin(ang) * -r + Math.sin(ang + 1.57) * k); g.lineTo(cx + Math.cos(ang) * r + Math.cos(ang + 1.57) * k, cy + Math.sin(ang) * r + Math.sin(ang + 1.57) * k); g.stroke() }
      g.fillStyle = 'rgba(255,230,230,.35)'; ell(g, cx - r * .3, cy - r * .3, r * .3, r * .12, -.6); g.fill(); g.restore();
      g.strokeStyle = 'rgba(240,220,190,.7)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
    }
    if (has('sores') || has('maggots')) for (let k = 0; k < 2 + R() * 5; k++) {
      const [x, y] = rp(R, 88), r = 4 + R() * 9; const sg = g.createRadialGradient(x, y, 0, x, y, r * 1.5);
      sg.addColorStop(0, '#2a0204'); sg.addColorStop(.4, '#9a1018'); sg.addColorStop(.75, 'rgba(214,188,80,.9)'); sg.addColorStop(1, 'rgba(214,188,80,0)'); g.fillStyle = sg; circ(g, x, y, r * 1.5); g.fill();
      g.fillStyle = 'rgba(255,255,240,.8)'; circ(g, x - r * .3, y - r * .35, r * .18); g.fill();
      if (has('maggots') && R() < .7) for (let m = 0; m < 1 + R() * 3; m++) { const a = R() * TAU; g.save(); g.translate(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5); g.rotate(a); g.fillStyle = '#efe6c8'; ell(g, 0, 0, 5, 2.2); g.fill(); g.strokeStyle = 'rgba(120,100,60,.6)'; g.lineWidth = .6; for (let s = -3; s <= 3; s += 1.5) { g.beginPath(); g.moveTo(s, -2); g.lineTo(s, 2); g.stroke() } g.restore() }
    }
    if (has('cracks')) for (let k = 0; k < 2 + R() * 3; k++) {
      const a = R() * TAU; let x = Math.cos(a) * 100, y = Math.sin(a) * 100, ang = a + Math.PI + (R() - .5); const pts = [[x, y]];
      for (let s = 0; s < 6 + R() * 8; s++) { ang += (R() - .5) * 1.2; x += Math.cos(ang) * 8; y += Math.sin(ang) * 8; pts.push([x, y]) }
      for (const [col, w] of [['#140606', 3.5], ['#6e0a12', 1.2]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke() }
    }
    if (has('scar')) {
      const a = R() * Math.PI, x0 = Math.cos(a) * 90, y0 = Math.sin(a) * 90 - 20;
      g.strokeStyle = '#5a1a20'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(-x0 * .6, -y0 + 20); g.stroke();
      g.strokeStyle = '#1a0e0e'; g.lineWidth = 1.8; const n = 7; for (let k = 1; k < n; k++) { const t = k / n, x = x0 + (-x0 * .6 - x0) * t, y = y0 + (-y0 + 20 - y0) * t, nx = -(-y0 + 20 - y0), ny = -x0 * .6 - x0, l = Math.hypot(nx, ny) / 8; g.beginPath(); g.moveTo(x - nx / l, y - ny / l); g.lineTo(x + nx / l, y + ny / l); g.stroke() }
    }
    if (has('hole')) {
      const a = R() * TAU, x = Math.cos(a) * 70, y = Math.sin(a) * 70, r = 12 + R() * 10;
      const hg = g.createRadialGradient(x, y, 0, x, y, r * 1.3); hg.addColorStop(0, '#000'); hg.addColorStop(.7, '#1a0306'); hg.addColorStop(1, 'rgba(110,10,20,0)'); g.fillStyle = hg; circ(g, x, y, r * 1.3); g.fill();
      for (let m = 0; m < 4; m++) { const b = R() * TAU; g.save(); g.translate(x + Math.cos(b) * r * .4, y + Math.sin(b) * r * .4); g.rotate(b); g.fillStyle = '#efe6c8'; ell(g, 0, 0, 5, 2); g.fill(); g.restore() }
    }
    if (has('splatter')) for (let k = 0; k < 4 + R() * 4; k++) { const [x, y] = rp(R, 90); blood(g, R, x, y, 6 + R() * 18) }
  }
  function overMuts(g, o, R, eyes) {
    const has = m => o.muts.includes(m);
    if (has('extraEyes')) for (let k = 0; k < 1 + R() * 4; k++) {
      let p; for (let t = 0; t < 12; t++) { p = rp(R, 78); if (Math.hypot(p[0] - eyes[0][0], p[1] - eyes[0][1]) > 40 && Math.hypot(p[0] - eyes[1][0], p[1] - eyes[1][1]) > 40 && Math.abs(p[1] - 60) > 20) break }
      const s = .25 + R() * .3; g.fillStyle = 'rgba(70,20,30,.5)'; ell(g, p[0], p[1], 36 * s, 30 * s, R()); g.fill(); eye(g, p[0], p[1], R() < .6 ? 'blood' : 'stare', R, s);
    }
    if (has('nosebleed')) { drip(g, -9, 26, 30 + R() * 40, 5, '#7a0308', R); drip(g, 9, 26, 20 + R() * 50, 5, '#7a0308', R) }
    if (has('ooze')) for (const [x, y] of eyes) if (R() < .8) drip(g, x + (R() - .5) * 14, y + 24, 40 + R() * 80, 5 + R() * 4, R() < .5 ? '#0b0404' : '#2a3a10', R);
    if (has('hair')) {
      g.lineCap = 'round';
      for (let k = 0; k < 30 + R() * 40; k++) {
        const a = -Math.PI / 2 + (R() - .5) * 1.6 + (k % 3) * .02, x0 = Math.cos(a) * 98, y0 = Math.sin(a) * 98, len = 60 + R() * 150, sx = x0 * (.2 + R() * .5);
        g.strokeStyle = `rgba(${R() < .5 ? '18,12,9' : '36,26,18'},${.45 + R() * .45})`; g.lineWidth = .5 + R() * 1.2; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + (R() - .5) * 30, y0 + len * .3, sx + (R() - .5) * 50, y0 + len * .7, sx + (R() - .5) * 40, y0 + len); g.stroke();
        if (R() < .3) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = .6; g.stroke() }
      }
    }
    if (has('flies')) for (let k = 0; k < 3 + R() * 7; k++) {
      const a = R() * TAU, d = 104 + R() * 50, x = Math.cos(a) * d, y = Math.sin(a) * d, r = R() * TAU;
      g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(210,215,235,.45)'; ell(g, -2, -4, 4, 2.2, -.6); g.fill(); ell(g, 2, -4, 4, 2.2, .6); g.fill(); g.fillStyle = '#0c0c0c'; ell(g, 0, 0, 2.4, 3.6); g.fill(); g.fillStyle = '#5a0a0a'; circ(g, 0, -3, 1.2); g.fill(); g.restore();
    }
  }
  function face(g, o, R) {
    const rot = o.rot, eyes = [[-42, -12], [42, -12]];
    if (o.mismatch) { eyes[0][1] += (R() - .5) * 14; eyes[1][0] += (R() - .5) * 10 }
    if (rot < .35) { g.strokeStyle = rgb(mix([196, 135, 78], [120, 110, 90], rot * 2)); g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -98); g.bezierCurveTo(-6, -126, 24, -130, 16, -108); g.stroke() }
    g.save(); circ(g, 0, 0, 100); g.clip();
    if (rot > .3) for (const [x, y] of eyes) { const sg = g.createRadialGradient(x, y + 4, 20, x, y + 4, 54); sg.addColorStop(0, `rgba(40,8,30,${.6 * rot})`); sg.addColorStop(1, 'rgba(40,8,30,0)'); g.fillStyle = sg; circ(g, x, y + 4, 54); g.fill() }
    skinMuts(g, o, R);
    if (o.blush) for (const sx of [-1, 1]) { const bg = g.createRadialGradient(sx * 64, 30, 2, sx * 64, 30, 22); bg.addColorStop(0, 'rgba(255,110,140,.55)'); bg.addColorStop(1, 'rgba(255,110,140,0)'); g.fillStyle = bg; ell(g, sx * 64, 30, 24, 15); g.fill() }
    g.restore();
    if (rot > .85 && R() < .4) { g.fillStyle = '#0a0202'; g.beginPath(); g.moveTo(0, 12); g.lineTo(-10, 32); g.lineTo(10, 32); g.closePath(); g.fill() }
    else { g.fillStyle = rot > .6 ? '#241010' : '#6a3a28'; ell(g, -9, 24, 3.4, 4.4); g.fill(); ell(g, 9, 24, 3.4, 4.4); g.fill() }
    const ss = o.eyeScale || [1, 1];
    eye(g, eyes[0][0], eyes[0][1], o.eyes[0], R, ss[0]); eye(g, eyes[1][0], eyes[1][1], o.eyes[1], R, ss[1]);
    if (o.brows === 'angry' || o.brows === 'sad') { const s = o.brows === 'angry' ? 1 : -1; g.strokeStyle = rot > .5 ? '#140808' : '#4a2a1e'; g.lineWidth = 7; g.lineCap = 'round'; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 70, -52 - s * 10); g.lineTo(sx * 18, -42 + s * 6); g.stroke() } }
    MROT = o.rot; mouth(g, o.mouth, R);
    overMuts(g, o, R, eyes);
  }
  function peekHand(g, o, R) {
    const sk = rgb(skinOf(o.rot)); g.fillStyle = sk; ell(g, 34, 300, 16, 24, .3); g.fill();
    g.strokeStyle = sk; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const y = 280 + k * 12, L = 40 + R() * 30; g.lineWidth = 6; g.beginPath(); g.moveTo(34, y); g.quadraticCurveTo(34 + L * .7, y - 14, 34 + L, y + 4 + R() * 6); g.stroke(); g.fillStyle = '#2a1a14'; circ(g, 34 + L, y + 4, 2.6); g.fill() }
  }

  /* ---------- presents he wears (they get dirtier as he does) ---------- */
  function accessories(g, o, R) {
    const A = o.acc || [], dirty = o.rot > .35;
    const grime = (x, y, r) => { if (dirty) for (let k = 0; k < 3; k++) blood(g, R, x + (R() - .5) * r, y + (R() - .5) * r * .5, 3 + R() * 5 * o.rot, 0) };
    if (A.includes('scarf')) {
      g.fillStyle = dirty ? '#a04848' : '#ff6f7a'; g.beginPath(); g.moveTo(-70, 78); g.quadraticCurveTo(0, 112, 70, 78); g.lineTo(66, 98); g.quadraticCurveTo(0, 130, -66, 98); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(30, 100); g.lineTo(44, 150); g.lineTo(62, 146); g.lineTo(52, 96); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; for (const x of [-40, -10, 20]) { g.beginPath(); g.moveTo(x, 92); g.lineTo(x + 6, 104); g.stroke() } grime(0, 100, 60);
    }
    if (A.includes('hat')) {
      g.fillStyle = dirty ? '#3a3f6a' : '#5a6bd8'; ell(g, 0, -86, 78, 13); g.fill();
      g.fillStyle = dirty ? '#4a5080' : '#7a8bf0'; g.beginPath(); g.moveTo(-44, -88); g.bezierCurveTo(-44, -146, 44, -146, 44, -88); g.closePath(); g.fill();
      g.fillStyle = dirty ? '#7a3a50' : '#ff7fae'; g.fillRect(-44, -104, 88, 14); grime(0, -110, 60);
    } else if (A.includes('crown')) {
      g.fillStyle = dirty ? '#a89040' : '#ffd84d'; g.beginPath(); g.moveTo(-46, -84); g.lineTo(-52, -124); g.lineTo(-24, -104); g.lineTo(0, -134); g.lineTo(24, -104); g.lineTo(52, -124); g.lineTo(46, -84); g.closePath(); g.fill();
      g.strokeStyle = '#a0781a'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#ff7fae'; circ(g, 0, -96, 7); g.fill(); g.fillStyle = '#8fd3ff'; circ(g, -30, -94, 5); g.fill(); circ(g, 30, -98, 5); g.fill(); grime(0, -110, 50);
    }
    if (A.includes('bow')) {
      g.save(); g.translate(58, -78); g.rotate(.4); g.fillStyle = dirty ? '#9a3050' : '#ff5d8f';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -18); g.lineTo(-26, 18); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, 0); g.lineTo(26, -18); g.lineTo(26, 18); g.closePath(); g.fill();
      g.fillStyle = dirty ? '#b04060' : '#ff8fb0'; circ(g, 0, 0, 8); g.fill(); g.restore(); grime(58, -78, 30);
    }
  }

  /* ---------- presets ---------- */
  const POOL = ['veins', 'cracks', 'sores', 'mold', 'peel', 'scar', 'extraEyes', 'hair', 'nosebleed', 'ooze', 'flies', 'hole', 'maggots', 'mismatch'];
  function preset(name, day, seed) {
    const R = mulberry(seed ^ 0x2545F491), pick = a => a[Math.floor(R() * a.length)];
    const o = { w: 300, h: 400, k: 1.5, pose: 'stand', rot: 0, eyes: ['cute', 'cute'], mouth: 'smile', brows: 'none', blush: true, arms: 'down', muts: [], seed };
    const rot = (r, n) => { o.rot = r; o.blush = false; const p = POOL.slice().sort(() => R() - .5); o.muts = p.slice(0, n); if (o.muts.includes('mismatch')) { o.mismatch = true; o.eyeScale = [.75 + R() * .3, 1 + R() * .35] } };
    const he = () => { const e = pick(H_EYES); o.eyes = [e, R() < .3 ? pick(H_EYES) : e] };
    switch (name) {
      case 'billy': if (day === 3) { o.rot = .14; o.blush = false } else if (day >= 4) { rot(.45 + R() * .25, 2 + Math.floor(R() * 3)); he(); o.mouth = pick(['teeth', 'flat', 'stitched', 'smile', 'frown']) } break;
      case 'billy-happy': o.eyes = ['happy', 'happy']; o.mouth = 'grin'; o.arms = 'up'; if (day === 3) { o.rot = .14; o.blush = false } if (day >= 4) { rot(.5, 2); o.mouth = 'teeth'; o.arms = 'down' } break;
      case 'sleep': o.eyes = ['sleep', 'sleep']; o.mouth = 'smile'; break;
      case 'billy-sad': o.mouth = 'frown'; o.brows = 'sad'; if (day === 3) { o.rot = .14; o.blush = false } if (day >= 4) { rot(.5, 2); he(); o.brows = 'sad' } break;
      case 'billy-sick': o.rot = .2; o.blush = false; o.eyes = ['sleep', 'sleep']; o.mouth = 'flat'; o.brows = 'sad'; break;
      case 'billy-eyes': o.eyes = ['stare', 'stare']; o.mouth = 'flat'; o.blush = false; o.rot = .22; if (day >= 4) { rot(.6, 3); o.eyes = ['blood', 'blood']; o.mouth = pick(['flat', 'teeth']) } break;
      case 'billy-angry': rot(.6 + R() * .15, 3); o.brows = 'angry'; o.eyes = R() < .5 ? ['blood', 'blood'] : ['stare', 'stare']; o.mouth = pick(['teeth', 'scream']); break;
      case 'billy-scary': rot(.8 + R() * .15, 4 + Math.floor(R() * 3)); he(); o.mouth = pick(['teeth', 'scream', 'jaw', 'teeth']); o.brows = pick(['angry', 'none']); break;
      case 'billy-bloody': rot(1, 5); o.muts.push('splatter', 'nosebleed'); o.eyes = pick([['hollow', 'hollow'], ['hollow', 'blood'], ['white', 'white']]); o.mouth = pick(['jaw', 'teeth']); break;
      case 'billy-tall': o.w = 300; o.h = 560; o.k = 1.2; o.pose = 'tall'; rot(.8, 4); he(); o.mouth = pick(['teeth', 'jaw', 'stitched']); break;
      case 'billy-peek': o.pose = 'peek'; rot(.75, 3); o.eyes = pick([['stare', 'stare'], ['blood', 'blood'], ['hollow', 'hollow']]); o.mouth = 'teeth'; break;
      case 'face': o.w = o.h = 220; o.k = 1; o.pose = 'close'; rot(.9, 4); he(); o.mouth = pick(['teeth', 'scream']); break;
      case 'billy-jumpscare': o.w = o.h = 600; o.k = 1; o.pose = 'close'; rot(1, 5 + Math.floor(R() * 3)); he(); o.mouth = pick(['scream', 'jaw', 'teeth']); o.brows = pick(['angry', 'none']); o.muts.push('splatter'); break;
    }
    return o;
  }
  function render(o) {
    const R = mulberry(o.seed), W = o.w, Hh = o.h, k = o.k;
    const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(Hh * k); const g = c.getContext('2d'); g.scale(k, k);
    let head;
    if (o.pose === 'close') head = { x: W / 2, y: Hh / 2 - W * .04, r: W * .4, tilt: (R() - .5) * .35 };
    else if (o.pose === 'tall') head = { x: 150, y: 100, r: 70, tilt: (R() - .5) * .6 };
    else if (o.pose === 'peek') head = { x: 170, y: 170, r: 118, tilt: -.45 };
    else head = { x: 150, y: 140, r: 100, tilt: o.rot > .4 ? (R() - .5) * .4 : 0 };
    if (o.pose === 'stand' || o.pose === 'tall') body(g, o, R);
    if (o.pose === 'peek') peekHand(g, o, R);
    g.save(); g.translate(head.x, head.y); g.rotate(head.tilt); g.scale(head.r / 100, head.r / 100);
    g.drawImage(skinCanvas(Math.round(head.r * 2 * k), o.rot, R, o.rot), -100, -100, 200, 200);
    face(g, o, R);
    accessories(g, o, R);
    g.restore();
    return c;
  }
  const cache = {};
  function url(name, day = 0, acc = []) {
    const key = name + ':' + Math.min(day, 3) + ':' + acc.join(',');
    const o = preset(name, day, (Math.random() * 2 ** 31) | 0); o.acc = acc;
    if (o.rot < .3) { if (!cache[key]) { o.seed = 12345; cache[key] = render(o).toDataURL() } return cache[key] }
    return render(o).toDataURL();
  }
  return { url, render, preset };
})();

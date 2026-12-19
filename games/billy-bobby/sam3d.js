/* Sam, the way the flash found him. A real 3D render: his body is built from signed distance fields and
   raymarched on the graphics card, lit only by an on-camera flash, with skin that light sinks into,
   death colouring, cloudy eyes, wet blood and a concrete floor. story.js puts it through a cheap-camera pass.
   renderSam3D(w, h) returns a canvas, or null if this computer can't do WebGL (then the old drawing is used). */
(() => {
  const FS = `
precision highp float;
uniform vec2 uRes;
uniform vec4 uBand;
uniform vec3 uRo, uTa, uUp;
uniform float uFoc, uExp;
const float ROLL = 0.62;
const vec3 HEAD = vec3(0.0, 0.112, 0.0);
const float HS = 0.115;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.07 + vec3(4.1, 1.3, 7.7); a *= 0.5; } return s; }

float sdE(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdCapT(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float segD(vec3 p, vec3 a, vec3 b) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// world -> head space (face units: 1 = 11.5 cm; y to the top of the head, z out of the face)
vec3 toHead(vec3 w) { vec3 q = w - HEAD; vec3 l = vec3(q.x, -q.z, q.y); l.xz = rot(ROLL) * l.xz; return l / HS; }

const vec3 EYE = vec3(0.27, 0.04, 0.55);
float faceD(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz);
  float d = sdE(p - vec3(0, 0.32, -0.12), vec3(0.66, 0.74, 0.88));
  d = smin(d, sdE(p - vec3(0, -0.1, 0.1), vec3(0.5, 0.66, 0.64)), 0.2);
  d = smin(d, sdE(p - vec3(0, -0.57, 0.18), vec3(0.32, 0.29, 0.45)), 0.16);
  d = smin(d, sdE(p - vec3(0, -0.78, 0.44), vec3(0.14, 0.1, 0.12)), 0.11);
  d = smin(d, sdE(q - vec3(0.32, -0.58, -0.04), vec3(0.08, 0.12, 0.17)), 0.1);
  d = smin(d, sdE(q - vec3(0.4, -0.08, 0.44), vec3(0.17, 0.12, 0.16)), 0.12);
  d = smax(d, -sdE(q - vec3(0.38, -0.42, 0.5), vec3(0.12, 0.13, 0.08)), 0.14);
  d = smin(d, sdE(p - vec3(0, 0.2, 0.6), vec3(0.47, 0.09, 0.12)), 0.12);
  d = smax(d, -sdE(q - vec3(0.27, 0.05, 0.67), vec3(0.16, 0.1, 0.13)), 0.07);
  d = smax(d, -sdE(q - vec3(0.57, 0.22, 0.27), vec3(0.1, 0.16, 0.12)), 0.1);
  d = smin(d, sdCap(p, vec3(0, 0.06, 0.68), vec3(0, -0.29, 0.87), 0.045), 0.06);
  d = smin(d, sdE(p - vec3(0, -0.315, 0.835), vec3(0.058, 0.055, 0.055)), 0.06);
  d = smin(d, sdE(q - vec3(0.06, -0.355, 0.775), vec3(0.042, 0.034, 0.04)), 0.045);
  d = smax(d, -sdE(q - vec3(0.042, -0.395, 0.78), vec3(0.022, 0.013, 0.03)), 0.01);
  d = smax(d, -sdCap(p, vec3(0, -0.41, 0.82), vec3(0, -0.5, 0.79), 0.012), 0.012);
  d = smin(d, sdE(p - vec3(0, -0.525, 0.715), vec3(0.135, 0.034, 0.06)), 0.05);
  d = smin(d, sdE(p - vec3(0, -0.598, 0.69), vec3(0.12, 0.04, 0.06)), 0.05);
  d = smax(d, -sdE(p - vec3(0.01, -0.556, 0.77), vec3(0.1, 0.02, 0.09)), 0.012);
  d = smin(d, sdE(q - vec3(0.66, 0.02, -0.08), vec3(0.07, 0.2, 0.13)), 0.05);
  float up = max(length(q - EYE) - 0.133, -((p.y - EYE.y) + 0.014));
  float lo = max(length(q - EYE) - 0.131, (p.y - EYE.y) + 0.052);
  d = smin(d, min(up, lo), 0.022);
  d = smax(d, -sdCap(p, vec3(0.6, 0.45, 0.1), vec3(0.5, 0.65, -0.08), 0.04), 0.02);
  d = smax(d, -0.916 * (p.y + 0.84) - 0.4 * (p.z - 0.45), 0.07);
  return d;
}
float teethD(vec3 p) { return sdE(p - vec3(0, -0.553, 0.7), vec3(0.1, 0.03, 0.04)); }
float eyeD(vec3 p) { vec3 q = vec3(abs(p.x), p.yz); return length(q - EYE) - 0.12; }
float hairD(vec3 p) {
  float shell = sdE(p - vec3(0, 0.34, -0.13), vec3(0.71, 0.8, 0.93)) + (fbm3(p * 9.0) - 0.5) * 0.06;
  float hy = mix(0.5, -0.35, smoothstep(0.45, -0.45, p.z)) - abs(p.x) * 0.15;
  return smax(shell, hy - p.y, 0.08);
}

// hands: palm up, fingers curled. local frame: x across the palm, y = palm normal, z = toward the fingers
float handD(vec3 p) {
  float d = sdE(p - vec3(0, 0, 0.035), vec3(0.042, 0.015, 0.048));
  for (int i = 0; i < 4; i++) {
    float fx = -0.027 + float(i) * 0.018, L = (i == 1 || i == 2) ? 1.0 : 0.86, c = 0.8 + float(i) * 0.12;
    vec3 a = vec3(fx, 0.002, 0.075), b = a + vec3(0, 0.012 * c, 0.03 * L), e = b + vec3(0, 0.024 * c, 0.016 * L), f = e + vec3(0, 0.014 * c, -0.012 * L);
    d = smin(d, sdCap(p, a, b, 0.0088), 0.008); d = smin(d, sdCap(p, b, e, 0.008), 0.004); d = smin(d, sdCap(p, e, f, 0.0072), 0.004);
  }
  d = smin(d, sdCap(p, vec3(0.04, 0.0, 0.02), vec3(0.062, 0.016, 0.05), 0.011), 0.012);
  d = smin(d, sdCap(p, vec3(0.062, 0.016, 0.05), vec3(0.06, 0.03, 0.072), 0.0095), 0.005);
  return d;
}
vec3 toHand(vec3 w, vec3 wrist, vec2 dir) { vec3 q = w - wrist; vec2 z = normalize(dir); return vec3(dot(q.xz, vec2(z.y, -z.x)), q.y, dot(q.xz, z)); }

const vec3 RS = vec3(0.18, 0.08, 0.24), RE = vec3(0.37, 0.058, 0.04), RW = vec3(0.285, 0.048, -0.19);
const vec3 LS = vec3(-0.18, 0.08, 0.24), LE = vec3(-0.31, 0.055, 0.47), LW = vec3(-0.47, 0.046, 0.6);

// materials: 1 skin  2 eye  3 hoodie  4 jeans  5 shoes  6 floor  7 hair
vec2 body(vec3 p) {
  // hoodie
  float h = sdE(p - vec3(0, 0.095, 0.34), vec3(0.17, 0.095, 0.17));
  h = smin(h, sdE(p - vec3(0, 0.083, 0.54), vec3(0.165, 0.083, 0.16)), 0.1);
  h = smin(h, sdE(vec3(abs(p.x), p.yz) - vec3(0.15, 0.082, 0.25), vec3(0.075, 0.068, 0.085)), 0.06);
  h = smin(h, sdE(p - vec3(0.02, 0.05, 0.1), vec3(0.17, 0.05, 0.11)) + (fbm3(p * 30.0) - 0.5) * 0.035, 0.05);
  h = smin(h, sdCapT(p, RS, RE, 0.05, 0.043), 0.05); h = smin(h, sdCapT(p, RE, RW, 0.043, 0.037), 0.03);
  h = smin(h, sdCapT(p, LS, LE, 0.05, 0.043), 0.05); h = smin(h, sdCapT(p, LE, LW, 0.043, 0.037), 0.02);
  h = smin(h, sdE(p - vec3(0, 0.085, 0.7), vec3(0.175, 0.078, 0.1)), 0.08);
  h += (fbm3(p * vec3(7.0, 5.0, 11.0)) - 0.5) * 0.03 + (fbm3(p * vec3(16.0, 9.0, 34.0)) - 0.5) * 0.012 - (1.0 - abs(noise(p * vec3(9.0, 6.0, 24.0)) * 2.0 - 1.0)) * 0.006;
  h = min(h, sdCap(p, vec3(-0.03, 0.195, 0.19), vec3(-0.05, 0.188, 0.36), 0.003));
  h = min(h, sdCap(p, vec3(0.03, 0.195, 0.19), vec3(0.06, 0.188, 0.33), 0.003));
  vec2 r = vec2(h, 3.0);
  // jeans
  float j = sdE(p - vec3(0, 0.085, 0.77), vec3(0.17, 0.08, 0.1));
  j = smin(j, sdCapT(p, vec3(-0.09, 0.08, 0.77), vec3(-0.13, 0.068, 1.15), 0.075, 0.055), 0.05);
  j = smin(j, sdCapT(p, vec3(-0.13, 0.068, 1.15), vec3(-0.11, 0.05, 1.55), 0.055, 0.045), 0.03);
  j = smin(j, sdCapT(p, vec3(0.09, 0.08, 0.77), vec3(0.27, 0.1, 1.1), 0.075, 0.055), 0.05);
  j = smin(j, sdCapT(p, vec3(0.27, 0.1, 1.1), vec3(0.33, 0.05, 1.5), 0.055, 0.045), 0.03);
  j += (fbm3(p * vec3(14.0, 6.0, 40.0)) - 0.5) * 0.01;
  if (j < r.x) r = vec2(j, 4.0);
  float s = min(sdE(p - vec3(-0.12, 0.055, 1.64), vec3(0.05, 0.05, 0.13)), sdE(p - vec3(0.36, 0.055, 1.6), vec3(0.05, 0.05, 0.13)));
  if (s < r.x) r = vec2(s, 5.0);
  // skin: neck, hands
  float nk = sdCap(p, HEAD + vec3(0, -0.035, 0.07), vec3(0, 0.075, 0.18), 0.05);
  float k = handD(toHand(p, RW, (RW - RE).xz));
  k = min(k, handD(toHand(p, LW, (LW - LE).xz)));
  if (k < r.x) r = vec2(k, 1.0);
  // head
  if (length(p - HEAD) < 0.3) {
    vec3 l = toHead(p);
    float f = smin(faceD(l) * HS, nk, 0.03); if (f < r.x) r = vec2(f, 1.0);
    float e = eyeD(l) * HS; if (e < r.x) r = vec2(e, 2.0);
    float te = teethD(l) * HS; if (te < r.x) r = vec2(te, 8.0);
    float hr = hairD(l) * HS; if (hr < r.x) r = vec2(hr, 7.0);
  } else { if (nk < r.x) r = vec2(nk, 1.0); r.x = min(r.x, length(p - HEAD) - 0.25); }
  return r;
}
vec2 map(vec3 p) { vec2 b = body(p); if (p.y < b.x) return vec2(p.y, 6.0); return b; }
vec3 nrm(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * 0.0006;
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
float shadow(vec3 ro, vec3 rd, float maxt) {
  float res = 1.0, t = 0.004;
  for (int i = 0; i < 48; i++) { float h = map(ro + rd * t).x; res = min(res, 22.0 * h / t); t += clamp(h, 0.003, 0.05); if (res < 0.002 || t > maxt) break; }
  return clamp(res, 0.0, 1.0);
}
float ao(vec3 p, vec3 n) { float o = 0.0, s = 1.0; for (int i = 1; i <= 5; i++) { float h = 0.012 * float(i); o += (h - map(p + n * h).x) * s; s *= 0.7; } return clamp(1.0 - 3.5 * o, 0.0, 1.0); }

// blood on the head (in head space): from the nose, the mouth and the wound, running toward the floor
float headBlood(vec3 l) {
  float n = fbm3(l * 9.0);
  float d = segD(l, vec3(0.045, -0.39, 0.78), vec3(0.18, -0.46, 0.64));
  d = min(d, segD(l, vec3(0.18, -0.46, 0.64), vec3(0.45, -0.6, 0.32)));
  d = min(d, segD(l, vec3(0.45, -0.6, 0.32), vec3(0.62, -0.72, -0.05)));
  float m = smoothstep(0.05 + n * 0.04, 0.015, d);
  // the nose bleed: measured flat on the face (x,y) so it sticks to the skin wherever the surface is
  vec3 f = vec3(l.xy, 0.0); float front = smoothstep(0.4, 0.55, l.z);
  float nb = min(segD(f, vec3(0.045, -0.39, 0.0), vec3(0.055, -0.5, 0.0)), segD(f, vec3(-0.045, -0.39, 0.0), vec3(-0.03, -0.5, 0.0)));
  nb = min(nb, segD(f, vec3(-0.06, -0.5, 0.0), vec3(0.16, -0.52, 0.0)));
  nb = min(nb, segD(f, vec3(0.16, -0.52, 0.0), vec3(0.34, -0.5, 0.0)));
  float nm = smoothstep(0.06 + n * 0.04, 0.025, nb);
  nm = max(nm, smoothstep(0.1, 0.05, length((l.xy - vec2(0.0, -0.42)) * vec2(0.7, 1.5))));
  m = max(m, nm * front);
  float d2 = min(segD(l, vec3(0.13, -0.57, 0.66), vec3(0.38, -0.7, 0.38)), segD(l, vec3(0.38, -0.7, 0.38), vec3(0.58, -0.82, 0.05)));
  m = max(m, smoothstep(0.04 + n * 0.04, 0.012, d2));
  float d3 = segD(l, vec3(0.6, 0.45, 0.1), vec3(0.5, 0.65, -0.08));
  m = max(m, smoothstep(0.2 + n * 0.12, 0.03, d3));
  m = max(m, smoothstep(0.1 + n * 0.08, 0.0, segD(l, vec3(0.62, 0.45, 0.1), vec3(0.85, 0.0, -0.2))));
  return m;
}
float poolMask(vec3 p) {
  vec2 c = p.xz - vec2(0.18, 0.02) + vec2(fbm3(vec3(p.xz * 2.5, 7.0)), fbm3(vec3(p.xz * 2.5, 11.0))) * 0.16 - 0.08;
  float r = length(c * vec2(0.8, 1.0)) + (fbm3(vec3(p.xz * 3.5, 1.0)) - 0.5) * 0.2;
  float m = smoothstep(0.34, 0.33, r);
  float sat = smoothstep(0.035, 0.03, length(p.xz - vec2(0.48, -0.2)) + (noise(vec3(p.xz * 40.0, 2.0)) - 0.5) * 0.02);
  sat = max(sat, smoothstep(0.022, 0.018, length(p.xz - vec2(-0.05, -0.33))));
  sat = max(sat, smoothstep(0.05, 0.045, length(p.xz - vec2(-0.5, 0.66)) + (noise(vec3(p.xz * 30.0, 5.0)) - 0.5) * 0.03));
  return max(m, sat);
}

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  if (frag.y < uBand.x || frag.y >= uBand.y) discard;
  vec2 uv = (2.0 * frag - uRes) / uRes.y;
  vec3 ta = uTa, ro = uRo;
  vec3 ww = normalize(ta - ro), uu = normalize(cross(ww, normalize(uUp))), vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + uFoc * ww);
  vec3 F = ro + uu * 0.06 + vv * 0.1;

  float t = 0.5; vec2 h = vec2(0.0);
  for (int i = 0; i < 220; i++) { h = map(ro + rd * t); if (abs(h.x) < 0.00025 * t || t > 6.0) break; t += h.x * 0.85; }
  vec3 col = vec3(0.0);
  if (t < 6.0) {
    vec3 p = ro + rd * t, n = nrm(p), v = -rd;
    float m = h.y;
    vec3 alb = vec3(0.5); float spec = 0.03, gloss = 30.0, sss = 0.0, wet = 0.0, specK = 1.0;
    vec3 l = toHead(p);
    if (m == 1.0) {
      // dead skin: grey-yellow pallor, blotches, blood settled purple underneath, blue lips, dark sockets
      float mot = fbm(p * 60.0);
      alb = mix(vec3(0.24, 0.205, 0.18), vec3(0.19, 0.19, 0.2), smoothstep(0.35, 0.7, mot));
      alb = mix(alb, vec3(0.62, 0.58, 0.42), smoothstep(0.55, 0.8, fbm(p * 23.0 + 3.0)) * 0.5);
      float liv = smoothstep(0.075, 0.025, p.y) * smoothstep(0.35, -0.3, n.y);
      alb = mix(alb, vec3(0.42, 0.17, 0.26), liv * 0.85);
      if (length(p - HEAD) < 0.3) {
        vec3 q = vec3(abs(l.x), l.yz);
        float lip = smoothstep(0.06, 0.015, abs(sdE(l - vec3(0, -0.56, 0.7), vec3(0.19, 0.09, 0.1))));
        alb = mix(alb, vec3(0.3, 0.24, 0.28), lip * 0.8);
        float sock = smoothstep(0.22, 0.06, length((q - vec3(0.27, -0.01, 0.6)) * vec3(0.8, 1.3, 1.0)));
        alb = mix(alb, vec3(0.3, 0.19, 0.22), sock * 0.75);
        alb = mix(alb, vec3(0.45, 0.28, 0.34), smoothstep(0.12, 0.0, length(l - vec3(0, -0.32, 0.88))) * 0.5);
        vec2 bq = vec2(q.x - 0.27, l.y - (0.2 + 0.05 * (1.0 - pow((q.x - 0.3) / 0.2, 2.0))));
        float brow = smoothstep(0.035, 0.012, abs(bq.y)) * smoothstep(0.19, 0.12, abs(bq.x)) * step(0.4, l.z);
        brow *= 0.55 + 0.6 * noise(vec3(q.x * 90.0 + l.y * 40.0, l.y * 20.0, 1.0));
        alb = mix(alb, vec3(0.03, 0.02, 0.013), clamp(brow, 0.0, 1.0) * 0.9);
        float hy = mix(0.5, -0.35, smoothstep(0.45, -0.45, l.z)) - abs(l.x) * 0.15;
        float fringe = smoothstep(0.1, -0.02, hy - l.y + (noise(vec3(l.x * 50.0, l.z * 50.0, 3.0)) - 0.5) * 0.12);
        alb = mix(alb, vec3(0.04, 0.026, 0.016), fringe * 0.85);
        alb = mix(alb, vec3(0.34, 0.2, 0.2), smoothstep(0.3, 0.0, length((q - vec3(0.12, -0.2, 0.75)) * vec3(1.0, 1.5, 1.0))) * 0.35);
        alb = mix(alb, vec3(0.22, 0.22, 0.27), smoothstep(0.22, 0.05, length((l - vec3(0, -0.6, 0.65)) * vec3(0.8, 1.2, 1.0))) * 0.4);
        specK = 0.6 + 0.9 * smoothstep(0.4, 0.7, fbm3(l * 6.0));
        float lash = smoothstep(0.012, 0.0, abs(length(q - EYE) - 0.134)) * (smoothstep(0.03, 0.0, abs(l.y - EYE.y + 0.014)) + smoothstep(0.03, 0.0, abs(l.y - EYE.y + 0.052)) * 0.5);
        alb = mix(alb, vec3(0.03, 0.02, 0.015), clamp(lash, 0.0, 1.0) * 0.8);
        alb = mix(alb, vec3(0.38, 0.22, 0.3), smoothstep(0.2, 0.0, abs(q.x - 0.7)) * 0.6);
        float vein = smoothstep(0.03, 0.0, abs(fbm3(l * 4.0 + 7.0) - 0.5)) * smoothstep(0.25, 0.5, q.x) * smoothstep(-0.1, 0.25, l.y);
        alb = mix(alb, vec3(0.32, 0.36, 0.48), vein * 0.35);
        float bl = headBlood(l);
        alb = mix(alb, mix(vec3(0.05, 0.004, 0.003), vec3(0.035, 0.012, 0.007), smoothstep(0.4, 0.9, fbm3(l * 20.0))), bl);
        wet = bl;
      } else {
        // hands: purple fingertips, a smear of blood
        alb = mix(alb, vec3(0.4, 0.2, 0.28), smoothstep(0.06, 0.1, p.y) * 0.35);
        float hb = smoothstep(0.55, 0.75, fbm3(p * 40.0)) * smoothstep(0.3, 0.0, length(p - RW));
        alb = mix(alb, vec3(0.08, 0.006, 0.005), hb); wet = hb;
      }
      spec = 0.07 * specK; gloss = 45.0; sss = 1.0;
      // pores and fine creases
      float e = 0.0005; vec3 pp = p * 900.0;
      vec3 g = vec3(noise(pp + vec3(e * 900.0, 0, 0)) - noise(pp - vec3(e * 900.0, 0, 0)), noise(pp + vec3(0, e * 900.0, 0)) - noise(pp - vec3(0, e * 900.0, 0)), noise(pp + vec3(0, 0, e * 900.0)) - noise(pp - vec3(0, 0, e * 900.0)));
      n = normalize(n - g * 0.22 * (1.0 - wet));
    } else if (m == 2.0) {
      vec3 q = vec3(abs(l.x), l.yz), e = normalize(q - EYE);
      float ir = smoothstep(0.62, 0.5, length(e.xy));
      alb = mix(vec3(0.36, 0.35, 0.32), vec3(0.2, 0.18, 0.16), ir); alb = mix(alb, vec3(0.42, 0.44, 0.46), 0.35);
      spec = 0.25; gloss = 120.0;
    } else if (m == 3.0) {
      alb = vec3(0.028, 0.042, 0.09) * (0.75 + 0.5 * fbm3(p * 260.0)) * (0.85 + 0.3 * fbm3(p * 30.0));
      float soak = smoothstep(0.2, 0.08, length((p - vec3(0.1, 0.07, 0.17)) * vec3(1.0, 1.6, 1.25)) + (fbm(p * 16.0) - 0.5) * 0.22);
      soak = max(soak, smoothstep(0.05, 0.0, p.y - 0.035) * smoothstep(0.3, 0.1, length(p.xz - vec2(0.18, 0.2))));
      soak = max(soak, smoothstep(0.62, 0.72, fbm(p * 22.0 + 4.0)) * smoothstep(0.42, 0.15, length(p.xz - vec2(0.05, 0.25))) * 0.8);
      alb = mix(alb, vec3(0.016, 0.007, 0.006), soak * 0.95); wet = soak * 0.05;
      spec = 0.02; gloss = 12.0;
      float rib = smoothstep(0.03, 0.0, abs(length(p.xz - RW.xz) - 0.045)) + smoothstep(0.03, 0.0, abs(length(p.xz - LW.xz) - 0.045));
      alb *= 1.0 - rib * 0.25;
    } else if (m == 4.0) {
      float tw = noise(vec3((p.x + p.z) * 900.0, p.y * 200.0, 0.0));
      alb = vec3(0.035, 0.045, 0.075) * (0.85 + 0.25 * tw) * (0.8 + 0.4 * fbm3(p * 25.0)); spec = 0.015; gloss = 10.0;
    } else if (m == 5.0) {
      alb = vec3(0.5, 0.48, 0.45) * (0.7 + 0.3 * fbm3(p * 30.0)); spec = 0.05; gloss = 20.0;
    } else if (m == 8.0) {
      alb = vec3(0.45, 0.4, 0.3); spec = 0.2; gloss = 80.0;
    } else if (m == 7.0) {
      float str = noise(vec3(l.x * 140.0, l.y * 9.0, l.z * 140.0)) * 0.6 + noise(vec3(l.x * 40.0, l.y * 4.0, l.z * 40.0)) * 0.4;
      alb = vec3(0.035, 0.022, 0.013) * (0.45 + 1.0 * str);
      float bl = headBlood(l); alb = mix(alb, vec3(0.1, 0.008, 0.006), bl * 0.8);
      spec = 0.12 * str; gloss = 40.0; wet = bl * 0.6;
    } else {
      // concrete, dark stains, his hair spread out, the pool
      float c = fbm(p * 18.0), c2 = fbm3(p * 160.0);
      alb = vec3(0.09, 0.083, 0.072) * (0.55 + 0.6 * c) * (0.85 + 0.3 * c2);
      alb *= 1.0 - smoothstep(0.55, 0.75, fbm(p * 4.0 + 9.0)) * 0.5;
      vec2 hd = p.xz - HEAD.xz; float hr = length(hd);
      float strands = noise(vec3(atan(hd.y, hd.x) * 40.0, hr * 3.0, 1.0));
      float hairFloor = smoothstep(0.19, 0.12, hr + (fbm3(vec3(p.xz * 12.0, 3.0)) - 0.5) * 0.12) * step(0.0, -hd.y + 0.05);
      alb = mix(alb, vec3(0.035, 0.022, 0.014) * (0.5 + strands), hairFloor * smoothstep(0.3, 0.6, strands + 0.2));
      float pm = poolMask(p);
      float rim = pm * smoothstep(0.8, 1.0, 1.0 - pm) ;
      alb = mix(alb, vec3(0.026, 0.003, 0.002), pm);
      float edge = smoothstep(0.02, 0.0, abs(pm - 0.5) - 0.0);
      alb = mix(alb, vec3(0.05, 0.022, 0.01), clamp(edge * 0.7 + rim, 0.0, 1.0));
      wet = pm; spec = 0.02; gloss = 8.0;
      n = normalize(n + vec3(fbm3(p * 120.0) - 0.5, 0.0, fbm3(p * 120.0 + 5.0) - 0.5) * 0.15 * (1.0 - pm) + vec3(fbm3(p * 14.0) - 0.5, 0.0, fbm3(p * 14.0 + 3.0) - 0.5) * 0.25 * pm);
    }
    spec = mix(spec, 1.2, wet); gloss = mix(gloss, 260.0, wet);
    vec3 L = F - p; float dist = length(L); L /= dist;
    float sh = shadow(p + n * 0.002, L, dist);
    float occ = ao(p, n);
    float ndl = dot(n, L);
    vec3 w = vec3(0.4, 0.2, 0.14) * sss;
    vec3 dif = clamp((vec3(ndl) + w) / (1.0 + w), 0.0, 1.0);
    dif *= mix(vec3(1.0), vec3(1.0, 0.72, 0.65), sss * smoothstep(0.5, 0.0, ndl) * 0.6);
    vec3 H = normalize(L + v);
    float fr = 0.04 + 0.96 * pow(1.0 - clamp(dot(H, v), 0.0, 1.0), 5.0);
    float sp = pow(clamp(dot(n, H), 0.0, 1.0), gloss) * (gloss + 8.0) / 25.0 * spec * fr * 6.0;
    vec3 fdir = normalize(uTa - F); float cone = pow(clamp(dot(-L, fdir), 0.0, 1.0), 26.0);
    float fall = 1.6 / (dist * dist) * (0.15 + 0.85 * cone);
    col = (alb * dif + vec3(sp)) * fall * sh;
    col += alb * vec3(0.012, 0.014, 0.02) * occ;
    col *= mix(0.3, 1.0, occ);
  }
  col = aces(col * uExp);
  col = pow(col, vec3(1.0 / 2.2));
  gl_FragColor = vec4(col, 1.0);
}`;
  const VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

  const CAM = { ro: [-0.52, 1.34, 0.98], ta: [0.05, 0.05, 0.22], up: [-0.55, 1, -0.7], foc: 2.35, exp: 2.6 };
  window.SAM_CAM = CAM;
  window.renderSam3D = (W = 720, H = 720, cam = CAM) => {
    try {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
      if (!gl) return null;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(gl.getUniformLocation(pr, 'uRes'), W, H);
      const U = n => gl.getUniformLocation(pr, n); gl.uniform3fv(U('uRo'), cam.ro); gl.uniform3fv(U('uTa'), cam.ta); gl.uniform3fv(U('uUp'), cam.up); gl.uniform1f(U('uFoc'), cam.foc); gl.uniform1f(U('uExp'), cam.exp);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const band = gl.getUniformLocation(pr, 'uBand'), N = 8;
      for (let i = 0; i < N; i++) { gl.uniform4f(band, H * i / N, H * (i + 1) / N, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish() }
      if (gl.isContextLost()) return null;
      const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(cv, 0, 0);
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      return out;
    } catch (e) { console.warn('sam3d', e); return null }
  };
})();

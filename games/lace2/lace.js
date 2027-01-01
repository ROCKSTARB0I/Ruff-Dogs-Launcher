// Runs lace.wasm in the browser: WebGL 2 for the picture, an audio worklet for the sound, keyboard, mouse and gamepad for the hands.
const canvas = document.getElementById('c'), loadEl = document.getElementById('load'), bar = document.querySelector('#bar i'), msg = document.getElementById('msg');
const fail = (t) => { loadEl.style.display = 'flex'; msg.textContent = t; };
let X, mem; const text = new TextDecoder();
let U8 = new Uint8Array(0), I32, U32, F32;
const views = () => { if (U8.buffer !== mem.buffer) { const b = mem.buffer; U8 = new Uint8Array(b); I32 = new Int32Array(b); U32 = new Uint32Array(b); F32 = new Float32Array(b); } };
const str = (p, n) => { views(); if (n === undefined) { n = 0; while (U8[p + n]) n++; } return text.decode(U8.slice(p, p + n)); };
const put = (s, p, max) => { views(); const b = new TextEncoder().encode(s).subarray(0, max - 1); U8.set(b, p); U8[p + b.length] = 0; return b.length; };

// ---- WebGL 2 behind the OpenGL calls the engine makes ----
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
function glImports() {
  const obj = [null], add = (o) => { obj.push(o); return obj.length - 1; }, locs = [null], G = {};
  const gen = (f) => (n, p) => { views(); for (let i = 0; i < n; i++) U32[(p >> 2) + i] = add(f()); };
  const del = (f) => (n, p) => { views(); for (let i = 0; i < n; i++) { const k = U32[(p >> 2) + i]; if (obj[k]) { f(obj[k]); obj[k] = null; } } };
  const px = (type, p) => { if (!p) return null; views(); return U8; };
  for (const n of ['activeTexture', 'blendFunc', 'blendFuncSeparate', 'clear', 'clearColor', 'cullFace', 'depthFunc', 'disable', 'drawArrays', 'drawArraysInstanced', 'enable', 'enableVertexAttribArray', 'finish', 'frontFace', 'generateMipmap', 'getError', 'pixelStorei', 'polygonOffset', 'readBuffer', 'vertexAttribDivisor', 'viewport', 'checkFramebufferStatus']) G['gl' + n[0].toUpperCase() + n.slice(1)] = gl[n].bind(gl);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  Object.assign(G, {
    glTexParameteri: (t, k, v) => gl.texParameteri(t, k, v), glTexParameterf: (t, k, v) => { if (k !== 0x84FE || aniso) gl.texParameterf(t, k, v); },
    glDepthMask: (f) => gl.depthMask(!!f), glDrawBuffer: (b) => gl.drawBuffers([b]), glDrawBuffers: (n, p) => { views(); gl.drawBuffers([...U32.subarray(p >> 2, (p >> 2) + n)]); },
    glGenTextures: gen(() => gl.createTexture()), glGenBuffers: gen(() => gl.createBuffer()), glGenVertexArrays: gen(() => gl.createVertexArray()), glGenFramebuffers: gen(() => gl.createFramebuffer()),
    glDeleteTextures: del((o) => gl.deleteTexture(o)), glDeleteBuffers: del((o) => gl.deleteBuffer(o)), glDeleteVertexArrays: del((o) => gl.deleteVertexArray(o)), glDeleteFramebuffers: del((o) => gl.deleteFramebuffer(o)),
    glBindTexture: (t, o) => gl.bindTexture(t, obj[o]), glBindBuffer: (t, o) => gl.bindBuffer(t, obj[o]), glBindVertexArray: (o) => gl.bindVertexArray(obj[o]), glBindFramebuffer: (t, o) => gl.bindFramebuffer(t, obj[o]),
    glFramebufferTexture2D: (t, a, tt, o, l) => gl.framebufferTexture2D(t, a, tt, obj[o], l),
    glBufferData: (t, n, p, u) => { if (!p) return gl.bufferData(t, n, u); views(); gl.bufferData(t, U8, u, p, n); },
    glCreateShader: (k) => add(gl.createShader(k)), glCreateProgram: () => add(gl.createProgram()), glDeleteShader: (o) => gl.deleteShader(obj[o]), glAttachShader: (p, s) => gl.attachShader(obj[p], obj[s]), glCompileShader: (s) => gl.compileShader(obj[s]), glLinkProgram: (p) => gl.linkProgram(obj[p]), glUseProgram: (p) => gl.useProgram(obj[p]),
    glShaderSource: (s, n, pp) => { views(); let t = ''; for (let i = 0; i < n; i++) t += str(U32[(pp >> 2) + i]); gl.shaderSource(obj[s], t); },
    glGetShaderiv: (s, k, p) => { const v = gl.getShaderParameter(obj[s], k); views(); I32[p >> 2] = v ? 1 : 0; }, glGetProgramiv: (s, k, p) => { const v = gl.getProgramParameter(obj[s], k); views(); I32[p >> 2] = v ? 1 : 0; },
    glGetShaderInfoLog: (s, n, l, p) => { put(gl.getShaderInfoLog(obj[s]) || '', p, n); }, glGetProgramInfoLog: (s, n, l, p) => { put(gl.getProgramInfoLog(obj[s]) || '', p, n); },
    glGetUniformLocation: (p, n) => { const l = gl.getUniformLocation(obj[p], str(n)); if (!l) return -1; locs.push(l); return locs.length - 1; },
    glUniform1f: (l, v) => { if (l > 0) gl.uniform1f(locs[l], v); }, glUniform1i: (l, v) => { if (l > 0) gl.uniform1i(locs[l], v); }, glUniform1ui: (l, v) => { if (l > 0) gl.uniform1ui(locs[l], v >>> 0); },
    glUniform1iv: (l, n, p) => { if (l > 0) { views(); gl.uniform1iv(locs[l], I32, p >> 2, n); } }, glUniform2fv: (l, n, p) => { if (l > 0) { views(); gl.uniform2fv(locs[l], F32, p >> 2, n * 2); } }, glUniform3fv: (l, n, p) => { if (l > 0) { views(); gl.uniform3fv(locs[l], F32, p >> 2, n * 3); } }, glUniform4fv: (l, n, p) => { if (l > 0) { views(); gl.uniform4fv(locs[l], F32, p >> 2, n * 4); } }, glUniformMatrix4fv: (l, n, t, p) => { if (l > 0) { views(); gl.uniformMatrix4fv(locs[l], false, F32, p >> 2, n * 16); } },
    glTexImage2D: (t, l, f, w, h, b, fmt, type, p) => { const v = px(type, p); if (v) gl.texImage2D(t, l, f, w, h, b, fmt, type, v, p); else gl.texImage2D(t, l, f, w, h, b, fmt, type, null); },
    glTexImage3D: (t, l, f, w, h, d, b, fmt, type, p) => { const v = px(type, p); if (v) gl.texImage3D(t, l, f, w, h, d, b, fmt, type, v, p); else gl.texImage3D(t, l, f, w, h, d, b, fmt, type, null); },
    glTexSubImage2D: (t, l, x, y, w, h, fmt, type, p) => { views(); gl.texSubImage2D(t, l, x, y, w, h, fmt, type, U8, p); },
    glCompressedTexImage2D: (t, l, f, w, h, b, n, p) => { views(); gl.compressedTexImage2D(t, l, f, w, h, b, U8, p, n); },
    glVertexAttribPointer: (i, n, t, norm, s, o) => gl.vertexAttribPointer(i, n, t, !!norm, s, o), glVertexAttribIPointer: (i, n, t, s, o) => gl.vertexAttribIPointer(i, n, t, s, o),
    glDrawElements: (m, n, t, o) => gl.drawElements(m, n, t, o), glDrawElementsInstanced: (m, n, t, o, k) => gl.drawElementsInstanced(m, n, t, o, k), glReadPixels: () => {},
  });
  return G;
}

// ---- hands: action numbers follow enum Act in src/platform/window.h ----
const A = { Fwd: 0, Back: 1, Left: 2, Right: 3, Jump: 4, Dash: 5, Slide: 6, Fire: 7, Alt: 8, Use: 9, Reload: 10, Skill: 11, W1: 12, Hook: 23, Scope: 24, Next: 25, Prev: 26, Pause: 27, Enter: 28, Up: 29, Down: 30 };
const KEYS = { KeyW: [A.Fwd, A.Up], KeyS: [A.Back, A.Down], KeyA: [A.Left], KeyD: [A.Right], Space: [A.Jump, A.Enter], ShiftLeft: [A.Dash], KeyC: [A.Slide], ControlLeft: [A.Slide], KeyE: [A.Use], KeyF: [A.Hook], KeyR: [A.Reload], KeyQ: [A.Skill], KeyV: [A.Alt], Digit1: [12], Digit2: [13], Digit3: [14], Digit4: [15], Digit5: [16], Digit6: [17], Digit7: [18], Digit8: [19], Digit9: [20], Digit0: [21], Minus: [22], Escape: [A.Pause], KeyP: [A.Pause], Enter: [A.Enter], ArrowUp: [A.Up], ArrowDown: [A.Down] };
const held = new Map();      // action -> how many keys or buttons hold it
const act = (a, on) => { const n = Math.max(0, (held.get(a) || 0) + (on ? 1 : -1)); held.set(a, n); X.lace_act(a, n > 0 ? 1 : 0); };
const down = new Set(); const release = () => { turning = 0; down.clear(); held.clear(); for (let a = 0; a < 25; a++) X.lace_act(a, 0); };
let wantLock = false, unlockedAt = 0; const locked = () => document.pointerLockElement === canvas;
// Some hosts refuse to hold the mouse, or never answer. Then `loose` is on: clicks still attack and the free (hidden) cursor still aims, but only while it moves: nothing ever turns by itself. At the edge of the window it works like lifting a mouse off the desk: pulling back does not turn until you are well inside again, so you can always push on. Every click and key asks again, and the left and right arrows turn too.
// The launcher's own window (Windows) claims to hold the mouse and then reports no movement, or the distance from the middle over and over, so it is never asked there: the cursor's position is read instead.
const hosted = () => !!window.ruffDogs?.launcher; let loose = false, asked = 0, turning = 0, was = null; const show = () => { canvas.style.cursor = wantLock ? 'none' : ''; };
const lock = (click) => {
  if (!wantLock || locked()) return; if (hosted()) { loose = true; return; } const me = ++asked, no = () => { if (click && me === asked && wantLock && !locked()) loose = true; };
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(no); } catch { no(); } if (click) setTimeout(no, 350);
};
const lift = [0, 0], free = (i, at, d) => { if (at < .015) lift[i] = -1; else if (at > .985) lift[i] = 1; else if (lift[i] && at > .42 && at < .58) { lift[i] = 0; return 0; } return lift[i] && d * lift[i] < 0 ? 0 : d; };      // the way the cursor was pushed when it ran out of room
const arrows = () => { if (turning && wantLock) X.lace_look(turning * 14, 0); };
function hands() {
  addEventListener('keydown', (e) => { wake(); if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { turning = e.code === 'ArrowLeft' ? -1 : 1; e.preventDefault(); return; } const k = KEYS[e.code]; if (!k || e.metaKey) return; if (loose && e.code !== 'Escape' && !e.repeat) lock(); e.preventDefault(); if (e.repeat || down.has(e.code)) return; down.add(e.code); k.forEach((a) => act(a, true)); });
  addEventListener('keyup', (e) => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') turning = 0; const k = KEYS[e.code]; if (!k || !down.delete(e.code)) return; k.forEach((a) => act(a, false)); });
  const button = (b) => b === 0 ? A.Fire : b === 2 ? A.Scope : b === 1 ? A.Hook : -1;
  canvas.addEventListener('mousedown', (e) => { wake(); if (e.button === 1) e.preventDefault(); canvas.focus(); const a = button(e.button); if (wantLock && !locked()) { lock(true); if (!loose) return; } if (a >= 0 && !down.has('m' + a)) { down.add('m' + a); act(a, true); } });
  addEventListener('mouseup', (e) => { const a = button(e.button); if (a >= 0 && down.delete('m' + a)) act(a, false); });
  addEventListener('mousemove', (e) => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (locked()) X.lace_look(e.movementX, e.movementY); else if (loose && wantLock && was) X.lace_look(free(0, x, e.clientX - was[0]), free(1, y, e.clientY - was[1])); was = [e.clientX, e.clientY, x, y]; X.lace_cursor(x, y); });
  document.documentElement.addEventListener('mouseleave', () => { if (was) for (const i of [0, 1]) { const at = was[2 + i]; if (at < .15) lift[i] = -1; else if (at > .85) lift[i] = 1; } was = null; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { X.lace_tap(e.deltaY > 0 ? A.Next : A.Prev); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { if (locked()) loose = false; else if (wantLock) { unlockedAt = performance.now(); X.lace_tap(A.Pause); } });      // the browser keeps Esc for itself, so losing the mouse is the pause key
  addEventListener('blur', () => { release(); X.lace_focus(0); }); addEventListener('focus', () => X.lace_focus(1));
}
const padWas = new Map();
function pad() {
  const p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.mapping === 'standard'); if (!p) return; const b = (i) => p.buttons[i]?.pressed, x = p.axes;
  const now = [[A.Fwd, x[1] < -.35], [A.Back, x[1] > .35], [A.Left, x[0] < -.35], [A.Right, x[0] > .35], [A.Jump, b(0)], [A.Enter, b(0)], [A.Dash, b(1)], [A.Slide, b(11)], [A.Fire, b(7)], [A.Scope, b(6)], [A.Alt, b(12)], [A.Use, b(2)], [A.Reload, b(10)], [A.Skill, b(3)], [A.Next, b(5)], [A.Hook, b(4)], [A.Pause, b(9)], [A.Up, b(12)], [A.Down, b(13)]];
  for (const [a, on] of now) if (!!on !== !!padWas.get(a)) { padWas.set(a, !!on); act(a, !!on); } X.lace_stick(x[2] || 0, x[3] || 0);
}

// ---- sound: the game mixes about a tenth of a second ahead and a worklet plays it ----
let ctx, node, sent = 0, played = 0;
const WORKLET = `registerProcessor('lace', class extends AudioWorkletProcessor { constructor(){ super(); this.q=[]; this.at=0; this.n=0; this.port.onmessage=(e)=>this.q.push(e.data); }
 process(_, [o]){ const L=o[0],R=o[1]||o[0]; for(let i=0;i<L.length;i++){ const b=this.q[0]; if(!b) break; L[i]=b[this.at*2]; R[i]=b[this.at*2+1]; this.n++; if(++this.at*2>=b.length){ this.q.shift(); this.at=0; } } this.port.postMessage(this.n); return true; } });`;
async function sound() {
  try { ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))); node = new AudioWorkletNode(ctx, 'lace', { numberOfInputs: 0, outputChannelCount: [2] }); node.port.onmessage = (e) => { played = e.data; }; node.connect(ctx.destination); } catch (e) { console.warn('no sound', e); node = null; }
}
const wake = () => { if (ctx && ctx.state === 'suspended') ctx.resume(); };
let silent = 0;
function mix() {
  if (!node || ctx.state !== 'running') { const t = performance.now(), n = Math.min(2400, Math.floor((t - (silent || t)) * 48)); silent = t; if (n > 0) X.lace_sound(n); return; }      // nobody can hear it yet, but the beat still has to move
  silent = 0; let need = 4800 - (sent - played); while (need > 0) { const n = Math.min(need, 1024), p = X.lace_sound(n); views(); const b = F32.slice(p >> 2, (p >> 2) + n * 2); node.port.postMessage(b, [b.buffer]); sent += n; need -= n; }
}

// ---- start ----
const STORE = 'lace2.';
const host = {
  now: () => performance.now() / 1000, capture: (on) => { wantLock = !!on; show(); if (on) lock(); else { release(); if (locked()) document.exitPointerLock(); } }, fullscreen: (on) => { if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); },
  save: (k, p, n) => { try { localStorage.setItem(STORE + str(k), str(p, n)); } catch {} }, load: (k, p, max) => { let s = ''; try { s = localStorage.getItem(STORE + str(k)) || ''; } catch {} return put(s, p, max); },
};
const wasi = new Proxy({
  fd_write: (fd, iov, n, out) => { views(); let s = '', t = 0; for (let i = 0; i < n; i++) { const p = U32[(iov >> 2) + i * 2], l = U32[(iov >> 2) + i * 2 + 1]; s += str(p, l); t += l; } U32[out >> 2] = t; if (s.trim()) (fd === 2 ? console.error : console.log)(s.trimEnd()); return 0; },
  clock_time_get: (id, prec, p) => { views(); new DataView(mem.buffer).setBigUint64(p, BigInt(Math.round((id === 0 ? Date.now() : performance.now()) * 1e6)), true); return 0; },
  random_get: (p, n) => { views(); crypto.getRandomValues(U8.subarray(p, p + n)); return 0; }, environ_sizes_get: (a, b) => { views(); U32[a >> 2] = U32[b >> 2] = 0; return 0; }, environ_get: () => 0, proc_exit: (c) => { throw new Error('LACE stopped: ' + c); },
}, { get: (t, k) => t[k] || (() => 8) });
async function fetchBytes(url, share, base) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' is missing'); const total = +r.headers.get('content-length') || 0, parts = []; let n = 0; const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (total) bar.style.width = (base + share * n / total) * 100 + '%'; }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
const PARTS = 6;             // the build script fills in how many pieces people.pak was cut into
async function fetchCast() {
  const parts = []; for (let i = 0; i < PARTS; i++) parts.push(await fetchBytes('assets/people.' + i, .7 / PARTS, .24 + .7 * i / PARTS)); const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
const fit = () => {      // fill the page; a tall or narrow one gets black bars instead of a cropped picture
  let cw = innerWidth, ch = innerHeight; if (cw / ch < 1.5) ch = Math.round(cw / 1.5); const k = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, Math.round(cw * k)), h = Math.max(1, Math.round(ch * k));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; } X.lace_size(w, h);
};
async function main() {
  if (!gl) return fail('LACE 2 needs WebGL 2. Try the newest Chrome, Edge or Safari.');
  if (!gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('WEBGL_compressed_texture_s3tc')) return fail("This device's graphics can't run LACE 2.");
  const code = await fetchBytes('lace.wasm', .03, 0), voices = await fetchBytes('assets/voices.pak', .09, .03), music = await fetchBytes('assets/music.pak', .12, .12), pak = await fetchCast();
  const module = await WebAssembly.compile(code), imports = { gl: glImports(), host, wasi_snapshot_preview1: {} }; for (const i of WebAssembly.Module.imports(module)) if (i.module === 'wasi_snapshot_preview1') imports.wasi_snapshot_preview1[i.name] = wasi[i.name];
  X = (await WebAssembly.instantiate(module, imports)).exports; mem = X.memory; X._initialize?.(); const p = X.lace_pak(pak.length); views(); U8.set(pak, p); const q = X.lace_voices(voices.length); views(); U8.set(voices, q); const w = X.lace_music(music.length); views(); U8.set(music, w); msg.textContent = 'GETTING READY'; bar.style.width = '96%'; fit();
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30))); const t0 = performance.now(); if (!X.lace_start()) return fail('LACE 2 could not start its graphics.'); console.log('ready in ' + Math.round(performance.now() - t0) + ' ms');
  hands(); await sound(); loadEl.style.display = 'none'; canvas.focus(); X.lace_focus(1); const demo = +new URLSearchParams(location.search).get('demo'); if (demo) X.lace_demo(demo); window.lace = X;
  canvas.addEventListener('webglcontextlost', () => fail('The graphics stopped. Reload the page.'));
  const frame = () => { fit(); pad(); arrows(); mix(); if (X.lace_frame()) requestAnimationFrame(frame); else { if (locked()) document.exitPointerLock(); window.close(); fail('THANKS FOR PLAYING.  RELOAD TO GO AGAIN.'); ctx?.close(); } }; requestAnimationFrame(frame);
}
main().catch((e) => { console.error(e); fail('LACE 2 could not load: ' + e.message); });

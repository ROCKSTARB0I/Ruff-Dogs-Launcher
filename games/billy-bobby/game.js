/* Billy Bobby ♥ Best Friends Forever : engine (save, sound, screens, speech, HUD, slots, endings).
   The story lives in story.js. Everything stays on this computer, except one IP-to-town lookup. */
'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage');
const fitStage = () => { const k = Math.min(innerWidth / 960, innerHeight / 540); stage.style.transform = `translate(-50%,-50%) scale(${k})` };
addEventListener('resize', fitStage); fitStage();
document.addEventListener('dragstart', e => e.preventDefault());
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const esc = s => String(s ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

/* ================= save (this computer only) ================= */
let save = {};
try { save = JSON.parse(localStorage.getItem('bff') || '{}') } catch (e) {}
const fresh = () => ({ day: 0, stats: null, tasks: {}, flags: {}, coins: 15, inv: { cookie: 4, apple: 1, milk: 1 }, owned: [], wearing: [], shelf: [], trust: 50, lies: 0, color: '', pages: [] });
save = Object.assign({ endings: [], ng: 0, muted: false, lastSeen: 0, maxDay: 0, plays: 0 }, fresh(), save);
if (!save.inv) Object.assign(save, fresh(), { day: 0 });
save.plays = (save.plays || 0) + 1;
let noStore = false;
const store = () => { if (noStore) return; save.lastSeen = Date.now(); try { localStorage.setItem('bff', JSON.stringify(save)) } catch (e) {} };
const awayMs = save.lastSeen ? Date.now() - save.lastSeen : 0;
function awayText() {
  const s = Math.max(1, Math.round(awayMs / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  if (d) return d + (d === 1 ? ' day' : ' days'); if (h) return h + (h === 1 ? ' hour' : ' hours'); if (m) return m + (m === 1 ? ' minute' : ' minutes'); return s + ' seconds';
}
const clockText = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/* ================= what Billy knows about this computer ================= */
const KNOW = (() => {
  const h = new URLSearchParams(location.hash.slice(1));
  const real = (h.get('u') || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 20);
  const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
  const K = { real, city: '', region: '', tzCity: tz.includes('/') ? tz.split('/').pop().replace(/_/g, ' ') : '', w: window.screen.width, h: window.screen.height, bat: null, charging: null };
  try { const c = JSON.parse(localStorage.getItem('bff_loc') || 'null'); if (c && Date.now() - c.t < 864e5 * 3) { K.city = c.city; K.region = c.region } } catch (e) {}
  if (!K.city) {
    // one lookup: your IP address -> your town. nothing about you is sent, it only reads the address the request comes from.
    const get = u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject());
    get('https://get.geojs.io/v1/ip/geo.json').then(j => ({ city: j.city, region: j.region }))
      .catch(() => get('https://ipapi.co/json/').then(j => ({ city: j.city, region: j.region })))
      .then(l => { if (l && l.city) { K.city = l.city; K.region = l.region || ''; localStorage.setItem('bff_loc', JSON.stringify({ ...l, t: Date.now() })) } }).catch(() => {});
  }
  try { navigator.getBattery && navigator.getBattery().then(b => { const u = () => { K.bat = Math.round(b.level * 100); K.charging = b.charging }; u(); b.onlevelchange = u; b.onchargingchange = u }).catch(() => {}) } catch (e) {}
  return K;
})();
const town = () => KNOW.city || KNOW.tzCity;
const nm = () => (save.flags.real && KNOW.real) ? KNOW.real : (save.name || 'friend');
function sub(s) {
  return String(s).replace(/\{name\}/g, nm()).replace(/\{NAME\}/g, nm().toUpperCase()).replace(/\{away\}/g, awayText()).replace(/\{clock\}/g, clockText())
    .replace(/\{color\}/g, save.color || 'pink').replace(/\{real\}/g, KNOW.real).replace(/\{city\}/g, town()).replace(/\{region\}/g, KNOW.region || town())
    .replace(/\{bat\}/g, KNOW.bat).replace(/\{w\}/g, KNOW.w).replace(/\{plays\}/g, save.plays || 1).replace(/\{past\}/g, save.pastName || 'you').replace(/\{coins\}/g, save.coins);
}
const canSay = t => !(/\{bat\}/.test(t) && KNOW.bat == null) && !(/\{city\}/.test(t) && !town()) && !(/\{region\}/.test(t) && !KNOW.region) && !(/\{real\}/.test(t) && !KNOW.real) && !(/\{w\}/.test(t) && !KNOW.w);

/* ================= sound ================= */
let RING = null, RINGi = 0;
// recorded sounds (sounds.js), decoded once the audio starts
const REAL = {};
function loadReal() { for (const [k, u] of Object.entries(window.BFF_SOUNDS || {})) { try { const bin = atob(u.split(',')[1]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); AC.decodeAudioData(a.buffer).then(b => REAL[k] = b, () => {}) } catch (e) {} } }
let AC = null, master = null, sfxBus = null, musBus = null, muted = !!save.muted, NOISE = null;
// only one copy of the game makes sound at a time
const chan = 'BroadcastChannel' in window ? new BroadcastChannel('bff-audio') : null;
const me = Math.random().toString(36).slice(2);
if (chan) chan.onmessage = e => { if (e.data && e.data.claim && e.data.claim !== me && AC) { Music.stop(); AC.suspend() } };
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); chan && chan.postMessage({ claim: me }); return }
  AC = new (window.AudioContext || window.webkitAudioContext)();
  master = AC.createGain(); master.gain.value = muted ? 0 : .9; master.connect(AC.destination);
  sfxBus = AC.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  musBus = AC.createGain(); musBus.gain.value = .75; musBus.connect(master);
  Music.init(AC, musBus);
  loadReal();
  RING = new Float32Array(Math.floor(AC.sampleRate * .5)); RINGi = 0;
  const tap = AC.createScriptProcessor(2048, 1, 1), z = AC.createGain(); z.gain.value = 0; master.connect(tap); tap.connect(z).connect(AC.destination);
  tap.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) { RING[RINGi] = d[i]; RINGi = (RINGi + 1) % RING.length } };
  NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  chan && chan.postMessage({ claim: me });
}
function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel) }
function tone(f, dur, type = 'sine', vol = .2, f2 = null, delay = 0, det = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det;
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, .008, vol, dur * .45, dur * .55); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + dur + .05);
}
function hiss(dur, freq, q, vol, f2 = null, delay = 0, type = 'bandpass', pan = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = NOISE; s.loop = true; const f = AC.createBiquadFilter(), g = AC.createGain(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, .01, vol, dur * .4, dur * .6); let n = s.connect(f).connect(g);
  if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; n = n.connect(p) } n.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + .1);
}
const SFX = {
  blip: () => { const d = save.day; tone(d >= 6 ? rand(120, 170) : rand(600, 700), .04, d >= 6 ? 'sawtooth' : 'triangle', d >= 6 ? .04 : .05) },
  pop: () => tone(500, .12, 'sine', .18, 1100),
  sparkle: () => [1047, 1319, 1568, 2093].forEach((f, k) => tone(f, .2, 'sine', .07, null, k * .06)),
  coin: () => { tone(988, .08, 'square', .04); tone(1319, .25, 'square', .04, null, .08) },
  munch: () => { for (let k = 0; k < 3; k++) hiss(.08, rand(800, 1300), 2, .3, null, k * .16) },
  squeak: () => tone(rand(900, 1300), .1, 'sine', .1, rand(1400, 1800)),
  splash: () => hiss(.4, 1500, .8, .3, 400),
  wrong: () => { tone(330, .14, 'triangle', .08); tone(262, .2, 'triangle', .08, null, .12) },
  yay: () => [784, 988, 1175, 1568].forEach((f, k) => tone(f, .16, 'triangle', .07, null, k * .08)),
  creak: () => { hiss(.7, 300, 9, .5, 1100); tone(90, .6, 'sawtooth', .04, 70) },
  whisper: () => { for (let k = 0; k < 7; k++) hiss(.16, rand(2500, 5200), 6, .12, null, k * .13, 'bandpass', rand(-.8, .8)) },
  thump: () => { tone(60, .2, 'sine', .7, 34); tone(55, .2, 'sine', .5, 30, .24) },
  breath: () => { hiss(1, 500, 1.2, .3, 900, 0, 'lowpass'); hiss(1.1, 700, 1.4, .26, 380, 1.15, 'lowpass') },
  step: (pan = 0) => { hiss(.09, 180, 1, .5, 90, 0, 'lowpass', pan); tone(70, .08, 'sine', .25, 45) },
  rustle: (pan = 0) => { for (let k = 0; k < 5; k++) hiss(.07, rand(2500, 5000), 1.5, .16, null, k * .05 + rand(0, .03), 'bandpass', pan) },
  giggle: (pan = 0) => { for (let k = 0; k < 5; k++) { if (!AC) return; const t = AC.currentTime + k * .11, o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(rand(520, 700), t); o.frequency.exponentialRampToValueAtTime(rand(380, 480), t + .09); env(g, t, .01, .07, .03, .06); let n = o.connect(g); if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; n = n.connect(p) } n.connect(sfxBus); o.start(t); o.stop(t + .15) } },
  cough: () => { for (let k = 0; k < 2; k++) { hiss(.14, 600, 1, .5, 300, k * .25, 'lowpass'); tone(180, .1, 'sawtooth', .04, 120, k * .25) } },
  sting: () => { for (const f of [311, 330, 466, 494]) tone(f, 1.4, 'sawtooth', .05, f * .5); hiss(1.2, 3000, .7, .25, 400) },
  splat: () => { hiss(.25, 400, 1, .7, 150); tone(70, .25, 'sine', .4, 30) },
  shutter: () => { hiss(.05, 4000, 1, .5); hiss(.08, 2000, 1, .4, null, .07) },
  // a real-sounding sheet of paper being unfolded: lots of tiny crackles in uneven clusters
  paper: () => {
    if (!AC) return; const t0 = AC.currentTime;
    if (REAL.paper) { const b = AC.createBufferSource(); b.buffer = REAL.paper; b.playbackRate.value = rand(.94, 1.04); const g = AC.createGain(); g.gain.value = .9; b.connect(g).connect(sfxBus); b.start(t0); return }
    for (let k = 0; k < 70; k++) {
      const t = t0 + Math.pow(Math.random(), .8) * 1.5 + (k % 9 === 0 ? .05 : 0), s = AC.createBufferSource(); s.buffer = NOISE;
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(1800, 7500); f.Q.value = rand(.8, 3);
      const h = AC.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 900; const g = AC.createGain(), d = rand(.006, .05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rand(.05, .32), t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(f).connect(h).connect(g).connect(sfxBus); s.start(t, Math.random() * 1.5); s.stop(t + d + .02);
    }
    hiss(1.3, 3200, .6, .05, 2200, 0, 'bandpass');
  },
  // the error buzz: a mid, ugly, steady electrical buzz
  // a real crash sound: the audio freezes and the last few milliseconds that played loop forever.
  // if nothing was playing, a harsh chunk of noise and tones gets stuck instead. it cuts, never fades.
  buzz: (dur = 2.2) => {
    if (!AC) return; const t = AC.currentTime, sr = AC.sampleRate, n = Math.floor(sr * (.019 + Math.random() * .01));
    const b = AC.createBuffer(2, n, sr), L = b.getChannelData(0), Rr = b.getChannelData(1);
    let rms = 0;
    if (RING) for (let i = 0; i < n; i++) { const v = RING[(RINGi - n - 256 + i + RING.length * 2) % RING.length]; L[i] = v; rms += v * v }
    rms = Math.sqrt(rms / n);
    if (rms < .02) {
      const fs = [311, 466, 698, 932].map(f => f * (1 + (Math.random() - .5) * .05));
      for (let i = 0; i < n; i++) { let x = 0; fs.forEach((f, k) => x += Math.sign(Math.sin(2 * Math.PI * f * i / sr)) * (.3 - k * .05)); x += (Math.random() * 2 - 1) * (i < n * .35 ? .45 : .15); L[i] = x }
    }
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i])); for (let i = 0; i < n; i++) { L[i] = L[i] / (pk || 1) * .95; Rr[i] = L[(i + 3) % n] }
    const src = AC.createBufferSource(); src.buffer = b; src.loop = true;
    const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const sh = AC.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 256 - 1) * 1.8); sh.curve = c;
    const g = AC.createGain(); g.gain.setValueAtTime(.55, t); g.gain.setValueAtTime(.55, t + dur - .003); g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(hp).connect(sh).connect(g).connect(master); src.start(t); src.stop(t + dur + .01);
  },
  // a high human-like scream: voiced source through moving vocal formants, breath noise, wild vibrato
  // a real-sounding high scream: raw glottal voice, pitch that strains and cracks, throat roughness,
  // "AAH" vowel resonances, breath, an overloaded mic, a small room. it does not fade: it cuts.
  scream: (dur = 2.4) => {
    if (!AC) return; const t = AC.currentTime, end = t + dur, sr = AC.sampleRate;
    const cut = AC.createGain(); cut.gain.setValueAtTime(0, t); cut.gain.linearRampToValueAtTime(1, t + .025); cut.gain.setValueAtTime(1, end - .004); cut.gain.linearRampToValueAtTime(0, end);
    const clip = AC.createWaveShaper(), cc = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cc[i] = Math.tanh(x * 2.6) * .95 } clip.curve = cc; clip.oversample = '4x';
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .08;
    const pres = AC.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 1.1; pres.gain.value = 6;
    const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160;
    cut.connect(clip).connect(pres).connect(hp).connect(comp).connect(master);
    const room = AC.createConvolver(), L = Math.floor(sr * .35), ir = AC.createBuffer(2, L, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 4) * (i < sr * .012 ? .2 : .5) } room.buffer = ir;
    const wet = AC.createGain(); wet.gain.value = .18; const wcut = AC.createGain(); wcut.gain.setValueAtTime(1, end - .004); wcut.gain.linearRampToValueAtTime(0, end);
    hp.connect(room).connect(wet).connect(wcut).connect(comp);
    // the voice itself: two slightly different "vocal folds" so it's never a clean tone
    const N = 48, re = new Float32Array(N), im = new Float32Array(N); for (let n = 1; n < N; n++) im[n] = Math.pow(n, -1.05) * (n % 2 ? 1 : .8);
    const wave = AC.createPeriodicWave(re, im);
    const voice = AC.createGain(); voice.gain.value = .5;
    const rough = AC.createGain(); rough.gain.value = .62; voice.connect(rough);
    const am = AC.createOscillator(), amg = AC.createGain(); am.frequency.value = 72; amg.gain.value = .38; am.connect(amg).connect(rough.gain); am.start(t); am.stop(end + .05);
    const jitter = AC.createBufferSource(); jitter.buffer = NOISE; jitter.loop = true; const jl = AC.createBiquadFilter(); jl.type = 'lowpass'; jl.frequency.value = 45; jitter.connect(jl); jitter.start(t); jitter.stop(end + .05);
    const oscs = [0, 1].map(k => { const o = AC.createOscillator(); o.setPeriodicWave(wave); const jg = AC.createGain(); jg.gain.value = 55 + k * 20; jl.connect(jg).connect(o.frequency); const g = AC.createGain(); g.gain.value = k ? .55 : 1; o.connect(g).connect(voice); o.start(t); o.stop(end + .05); return o });
    // pitch: a gasp-like scoop up, then straining, wandering, cracking upward
    let f = 1080 + Math.random() * 120;
    oscs.forEach((o, k) => { const m = k ? 1.012 : 1; o.frequency.setValueAtTime(560 * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + .16) });
    for (let tt = t + .2; tt < end - .05; tt += .045) {
      f = clamp(f * (1 + (Math.random() - .45) * .07), 960, 1480);
      const crack = Math.random() < .07, pos = (tt - t) / dur;
      oscs.forEach((o, k) => { const m = k ? 1.012 + Math.random() * .01 : 1, ff = f * m * (1 + pos * .12); if (crack) { o.frequency.setValueAtTime(ff * 1.32, tt); o.frequency.setTargetAtTime(ff, tt + .07, .02) } else o.frequency.setTargetAtTime(ff, tt, .025) });
      am.frequency.setTargetAtTime(55 + Math.random() * 60, tt, .05);
    }
    // vowel: open "AAH" drifting toward "EEH" as it strains
    for (const [F1, F2, Q, v] of [[1050, 1200, 5, 1], [1700, 2300, 8, .7], [2900, 3100, 10, .45], [3900, 4100, 12, .25]]) {
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = Q; bp.frequency.setValueAtTime(F1 * .9, t); bp.frequency.linearRampToValueAtTime(F1, t + .2); bp.frequency.linearRampToValueAtTime(F2, end);
      const g = AC.createGain(); g.gain.value = v * 2.2; rough.connect(bp).connect(g).connect(cut);
    }
    const direct = AC.createGain(); direct.gain.value = .12; rough.connect(direct).connect(cut);
    // breath and rasp riding on top
    const br = AC.createBufferSource(); br.buffer = NOISE; br.loop = true; const bf = AC.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 2600; bf.Q.value = .9; const bg = AC.createGain(); bg.gain.value = .22;
    br.connect(bf).connect(bg).connect(cut); br.start(t); br.stop(end + .05);
  },
  scare: () => {
    if (!AC) return; const t = AC.currentTime;
    const s = AC.createBufferSource(); s.buffer = NOISE; const g = AC.createGain(); env(g, t, .005, .9, .9, .5); s.connect(g).connect(master); s.start(t); s.stop(t + 1.5);
    const sh = AC.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 7); sh.curve = c;
    for (const [f, f2, ty] of [[880, 200, 'sawtooth'], [1240, 290, 'square'], [70, 40, 'square']]) {
      const o = AC.createOscillator(), og = AC.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + 1.3);
      env(og, t, .005, .45, .8, .5); o.connect(sh); sh.connect(og).connect(master); o.start(t); o.stop(t + 1.5);
    }
  },
};
function setMute(m) { muted = m; save.muted = m; store(); $('mute').innerHTML = ic(m ? 'mute' : 'note') + (m ? ' sound off' : ' sound on'); if (master) master.gain.value = m ? 0 : .9 }
$('mute').onclick = () => setMute(!muted); setMute(muted);
// music: the same cute songs, a little more wrong each day
const CORR = [0, 0, 0, 0, .1, .5, .74, .92];
const corruption = () => CORR[clamp(save.day, 0, 7)] || 0;
const playMusic = (name, c = corruption()) => { if (AC) Music.play(name, c) };
const stopMusic = () => Music.stop();

/* ================= pictures ================= */
const ARTDAY = [0, 0, 0, 0, 0, 3, 4, 5];
const artDay = () => ARTDAY[clamp(save.day || 0, 0, 7)];
const WEARS = ['billy', 'billy-happy', 'sleep', 'billy-sad', 'billy-sick', 'billy-eyes', 'billy-angry', 'billy-tall', 'billy-bloody'];
const IMG = (n, d = artDay()) => BillyArt.url(n, d, WEARS.includes(n) ? (save.wearing || []) : []);
let SCARE = null; const prepScare = () => setTimeout(() => { if (!SCARE) SCARE = BillyArt.url('billy-jumpscare', 5) }, 400);
const billy = $('billy');
function face(n) { billy.src = IMG(n); billy.style.height = n === 'billy-tall' ? '470px' : '' }
function hearts(icon = 'heart', n = 3, x = 480, y = 260) { for (let k = 0; k < n; k++) setTimeout(() => { const s = document.createElement('div'); s.className = 'fx'; s.innerHTML = ic(icon); s.style.left = x + rand(-60, 60) + 'px'; s.style.top = y + rand(-20, 20) + 'px'; $('game').append(s); setTimeout(() => s.remove(), 1500) }, k * 120) }
function hop() { billy.classList.remove('hop'); void billy.offsetWidth; billy.classList.add('hop') }
$('fav').href = BillyArt.url('billy-happy', 0);

/* ================= screens ================= */
let cur = 'boot';
function show(id) { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); cur = id }
let booting = false;
function pixelPal(name, d) { const c = BillyArt.render(BillyArt.preset(name, d, 77)); const t = document.createElement('canvas'); t.width = 36; t.height = 48; const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 36, 48); g.drawImage(c, 0, 0, 36, 48); return t.toDataURL() }
const PAL_OK = pixelPal('billy-happy', 0);
$('lcdPal').src = PAL_OK;
const haunted = () => (save.maxDay || 0) >= 6 || save.flags.forever;
if (save.flags.forever) $('boot').classList.add('dk');
async function boot() {
  if (booting || cur !== 'boot') return; booting = true; audio();
  $('press').style.visibility = 'hidden'; const L = $('lcd'), T = $('lcdTxt'), F = $('lcdFill');
  SFX.pop(); L.classList.remove('off');
  T.textContent = save.flags.forever ? 'YOU CAME BACK' : 'LOADING FRIENDSHIP';
  const end = haunted() ? 101 : 100;
  for (let p = 0; p <= end; p += 4) {
    F.style.width = Math.min(100, p) + '%'; if (p % 12 === 0) tone(520 + p * 4, .05, 'triangle', .04);
    if (haunted() && p === 52) { $('lcdPal').src = pixelPal('billy-scary', 5); await wait(90); $('lcdPal').src = PAL_OK }
    await wait(save.flags.forever ? 70 : 28);
  }
  T.textContent = save.flags.forever ? 'FOREVER' : haunted() ? 'FRIENDSHIP ∞%' : 'FRIENDSHIP 100%';
  [784, 988, 1175, 1568].forEach((f, k) => tone(f, .16, 'triangle', .06, null, k * .09));
  await wait(900); booting = false; title();
}
$('boot').addEventListener('click', boot);
addEventListener('keydown', e => { if (cur === 'boot' && e.key !== 'm' && e.key !== 'M') boot() });

const ENDS = { letgo: 'LET GO', goodbye: 'GOODBYE', forever: 'FOREVER', erased: 'ERASED', forgot: 'FORGOTTEN' };
function addEnding(k) { if (!save.endings.includes(k)) save.endings.push(k); store() }
function title() {
  show('title'); stopAll();
  const T = $('title'); T.className = 'scr on';
  $('tName').textContent = 'Billy Bobby'; $('tSub').innerHTML = '♥ <span id="tBff">BEST FRIENDS</span> FOREVER ♥';
  $('tPal').style.display = ''; $('tPal').src = BillyArt.url('billy-happy', 0, save.day ? save.wearing : []); $('tEgg').style.display = 'none';
  $('playBtn').innerHTML = save.day ? 'CONTINUE ' + ic('heart') : 'NEW GAME';
  $('forgetBtn').style.display = save.day || save.ng || save.endings.length ? '' : 'none';
  $('forgetBtn').textContent = 'forget everything'; forgetClicks = 0;
  $('loadBtn').style.display = SLOTS.some(Boolean) || (save.maxDay || 0) >= 3 ? '' : 'none';
  $('loadBtn').innerHTML = ic('folder') + ' load';
  if (save.flags.forever) {
    T.classList.add('forever'); $('tName').textContent = 'FOREVER'; $('tSub').textContent = `${save.name}, you promised.`;
    $('tPal').src = BillyArt.url('billy-tall', 5); $('playBtn').textContent = 'PLAY WITH BILLY'; playMusic('title', .95);
  } else if (save.flags.letgo) {
    T.classList.add('letgo'); $('tPal').style.display = 'none'; $('tEgg').style.display = 'block'; $('tSub').textContent = '♥ sleep well, Billy ♥'; $('playBtn').textContent = 'NEW GAME'; playMusic('lullaby', 0);
  } else if (save.flags.gone) {
    $('tPal').style.display = 'none'; $('playBtn').textContent = 'NEW GAME'; playMusic('title', .55);
  } else if (save.day >= 6) {
    T.classList.add('dark'); $('tPal').src = BillyArt.url('billy-eyes', 4); $('tBff').classList.add('strike'); playMusic('title', .74);
  } else playMusic('title', save.day >= 5 ? .5 : 0);
  $('tEnds').textContent = save.endings.length ? `endings found: ${save.endings.map(e => ENDS[e]).join(' · ')}  (${save.endings.length}/5)` : '';
}
let forgetClicks = 0;
$('forgetBtn').onclick = async () => {
  forgetClicks++;
  if (save.flags.forever && forgetClicks < 4) {
    $('forgetBtn').textContent = ['no.', 'NO.', "...fine. but I'll remember you."][forgetClicks - 1]; SFX.thump(); if (forgetClicks < 3) return;
    await wait(1500);
  } else if (forgetClicks === 1) { $('forgetBtn').textContent = 'are you sure? (click again)'; return }
  if (save.day >= 4 && !save.flags.gone && !save.flags.letgo && !save.flags.forever) return erased();
  wipeKeep(); title();
};
function wipeKeep() {
  const keep = { endings: save.endings, ng: save.ng + 1, muted: save.muted, pastName: save.name || save.pastName, maxDay: save.maxDay, plays: save.plays };
  save = Object.assign({ lastSeen: 0 }, fresh(), keep); store();
}
$('loadBtn').onclick = () => { audio(); openSlots('load') };
$('playBtn').onclick = () => {
  audio(); if (save.flags.forever) return foreverLoop();
  if (save.flags.gone || save.flags.letgo) { wipeKeep() }
  if (!save.day) hatch(); else beginDay(save.day, true);
};

/* ================= speech ================= */
let advance = null, busy = 0, paused = false;
function corrupt(s, amt) { if (!amt) return s; const G = 'abcdefghijklmnopqrstuvwxyz'; return [...s].map(ch => /[a-z]/i.test(ch) && Math.random() < amt ? pick([...G]).toUpperCase() : ch).join('') }
async function say(text, o = {}) {
  text = sub(text);
  if (o.face) face(o.face);
  const B = $('bubble'); B.className = 'on' + (o.narr ? ' narr' : '') + (o.scary ? ' scary' : '') + (o.quiet ? ' quiet' : '');
  $('bopts').innerHTML = ''; $('bnext').style.visibility = 'hidden';
  const el = $('btext'); el.textContent = '';
  const shown = o.glitch ? corrupt(text, o.glitch) : text;
  let skip = false; advance = () => { skip = true };
  const sp = o.speed ?? (save.day >= 6 ? 40 : 24);
  for (const ch of shown) { if (skip) { el.textContent = shown; break } el.textContent += ch; if (ch.trim() && !o.silent && !o.narr) SFX.blip(); await wait(ch === '.' || ch === '?' || ch === '!' ? sp * 4 : ch === ',' ? sp * 2 : sp) }
  if (o.glitch) { await wait(250); el.textContent = text }
  advance = null;
  if (o.keep) return;
  if (o.auto != null) { await wait(o.auto); return }
  $('bnext').style.visibility = 'visible';
  await new Promise(r => { advance = r }); advance = null; SFX.pop();
}
const narr = (t, o = {}) => say(t, { narr: true, ...o });
function hush() { $('bubble').className = ''; advance = null }
async function ask(text, opts, o = {}) {
  await say(text, { ...o, keep: true });
  return new Promise(res => {
    const box = $('bopts'); box.innerHTML = '';
    opts.forEach((op, k) => {
      const b = document.createElement('button'); b.className = 'pill'; b.innerHTML = (op.icon ? ic(op.icon) : '') + esc(sub(typeof op === 'string' ? op : op.t));
      b.onclick = e => { e.stopPropagation(); SFX.pop(); box.innerHTML = ''; res(k) };
      box.append(b);
    });
  });
}
async function askText(text, ph = 'type here') {
  await say(text, { keep: true });
  return new Promise(res => {
    const box = $('bopts'); box.innerHTML = `<input id="txtIn" maxlength="14" placeholder="${esc(ph)}" autocomplete="off"><button class="pill" id="txtOk">OK!</button>`;
    const inp = $('txtIn'); setTimeout(() => inp.focus(), 50);
    const ok = () => { const v = inp.value.trim().replace(/[<>]/g, ''); if (!v) { inp.placeholder = 'pleeease?'; return } box.innerHTML = ''; res(v) };
    $('txtOk').onclick = e => { e.stopPropagation(); ok() }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok() };
  });
}
$('game').addEventListener('pointerdown', e => { if (advance && !e.target.closest('button,input,.spot,.item')) advance() });
addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && advance && cur === 'game' && e.target.tagName !== 'INPUT') { e.preventDefault(); advance() }
  if ((e.key === 'm' || e.key === 'M') && e.target.tagName !== 'INPUT') setMute(!muted);
});

/* ================= stats, coins, trust, HUD ================= */
const STATS = ['hunger', 'happy', 'clean', 'energy'];
const SEL = { hunger: 'sHunger', happy: 'sHappy', clean: 'sClean', energy: 'sEnergy', love: 'sLove' };
const LAB = {
  cute: { hunger: ['cookie', 'tummy'], happy: ['star', 'happy'], clean: ['bubble', 'clean'], energy: ['moon', 'sleepy'], love: ['heart', 'friendship'] },
  dark: { hunger: ['organ', 'HUNGRY'], happy: ['eye', 'happy?'], clean: ['drop', 'clean'], energy: ['eye', 'awake'], love: ['heart', 'LOVE ME'] },
};
let S = null;
function initStats(keep) { S = keep && save.stats ? save.stats : { hunger: 70, happy: 70, clean: 70, energy: 80 } }
function renderHUD() {
  if (!S) return;
  const L = save.day >= 6 ? LAB.dark : LAB.cute;
  for (const k of [...STATS, 'love']) {
    const el = $(SEL[k]), v = k === 'love' ? save.trust : S[k];
    el.querySelector('.lb').innerHTML = ic(L[k][0]) + L[k][1];
    el.querySelector('i').style.width = v + '%'; el.classList.toggle('low', v < 25);
  }
  $('sLove').classList.toggle('hidden', save.day < 2);
  $('wallet').innerHTML = ic('coin') + save.coins; $('wallet').style.display = save.day >= 6 ? 'none' : '';
}
function bump(k, v) { if (k === 'love') return trust(v); S[k] = clamp(S[k] + v, 0, 100); renderHUD() }
function trust(v) { save.trust = clamp((save.trust ?? 50) + v, 0, 100); renderHUD(); store() }
function coins(v) { save.coins = Math.max(0, save.coins + v); if (v > 0) SFX.coin(); renderHUD(); store() }

/* ---------- to-do list + action bar (story.js fills these per day) ---------- */
let TODO = [];
function renderTodo() {
  const t = save.tasks, d = save.day;
  let h = `<b>${d >= 6 ? 'today. again.' : d === 5 ? 'today (the rules)' : "today's list " + ic('heart')}</b><br>`;
  for (const x of TODO) h += `<span class="${t[x.id] ? 'ok' : ''}">${t[x.id] ? '✔' : '♡'} ${esc(x.label)}</span><br>`;
  $('todo').innerHTML = h;
}
function done(k) { save.tasks[k] = true; renderTodo(); store() }
function setActs(on) { $('acts').classList.toggle('off', !on) }
function buildActs(list) {
  $('acts').innerHTML = '';
  for (const a of list) {
    const b = document.createElement('button'); b.className = 'pill' + (a.need ? ' need' : ''); b.innerHTML = ic(a.icon) + esc(a.label); b.dataset.a = a.id;
    if (a.off) b.disabled = true;
    b.onclick = e => { e.stopPropagation(); act(a.id) };
    $('acts').append(b);
  }
}

/* ---------- jolts: a split second of something wrong (scripted moments only) ---------- */
function jolt(kind = 'billy') {
  if (cur !== 'game') return;
  const ms = 60 + Math.random() * 70;
  if (kind === 'face') { const f = $('flashFace'); f.style.backgroundImage = `url("${BillyArt.url('face', 5)}")`; f.style.backgroundColor = '#000'; f.style.opacity = 1; SFX.thump(); setTimeout(() => { f.style.opacity = 0; f.style.backgroundColor = '' }, ms) }
  else if (kind === 'billy') { const was = billy.src; billy.src = BillyArt.url(pick(['billy-scary', 'billy-bloody', 'billy-angry']), 5); setTimeout(() => { billy.src = was }, ms + 40) }
  else if (kind === 'room') { stage.style.filter = 'invert(1) contrast(2) hue-rotate(160deg)'; setTimeout(() => stage.style.filter = '', ms) }
}

/* ---------- the room slowly goes wrong (day 6+, never the same mix) ---------- */
let creepUsed = new Set();
function setShelf() { const s = [...document.querySelectorAll('.shelf span')]; const toys = save.shelf.length ? save.shelf : ['book', 'sprout']; s.forEach((el, i) => el.innerHTML = toys[i] ? ic(toys[i]) : '') }
function clearCreep() { $('creep').innerHTML = ''; creepUsed.clear(); setShelf() }
function crayon(names = [nm()]) {
  const c = document.createElement('canvas'); c.width = 150; c.height = 110; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 150, 110); g.lineCap = 'round'; g.lineWidth = 3;
  const stick = (x, col) => { g.strokeStyle = col; g.beginPath(); g.arc(x, 34, 9, 0, 7); g.moveTo(x, 43); g.lineTo(x, 70); g.moveTo(x - 12, 52); g.lineTo(x + 12, 52); g.moveTo(x, 70); g.lineTo(x - 9, 90); g.moveTo(x, 70); g.lineTo(x + 9, 90); g.stroke() };
  for (let k = 0; k < 3; k++) { const x = 18 + k * 26; stick(x, '#334'); g.strokeStyle = '#c00'; g.beginPath(); g.moveTo(x - 12, 24); g.lineTo(x + 12, 90); g.moveTo(x + 12, 24); g.lineTo(x - 12, 90); g.stroke(); g.fillStyle = '#334'; g.font = '10px Comic Sans MS'; g.fillText(['SAM', 'RILEY', 'JO'][k], x - 10, 104) }
  stick(124, '#e0559a'); g.fillStyle = '#e0559a'; g.font = '13px Comic Sans MS'; g.fillText(names[0].slice(0, 8), 100, 106);
  g.fillStyle = '#c00'; g.fillText('next', 4, 14);
  return c;
}
const CREEPS = {
  scrawl() { const d = document.createElement('div'); d.className = 'scrawl'; d.textContent = sub(pick(['{NAME}', 'STAY', 'SAM', 'NO BUTTON', 'FOREVER', "DON'T LEAVE", 'I SEE YOU', 'RILEY', 'JORDAN', '{name} {name} {name}', 'it is dark in the egg'])); d.style.left = rand(200, 320) + 'px'; d.style.top = rand(250, 370) + 'px'; d.style.transform = `rotate(${rand(-14, 14)}deg)`; d.style.fontSize = rand(22, 40) + 'px'; $('creep').append(d); setTimeout(() => d.style.opacity = .75, 50) },
  window() { const i = document.createElement('img'); i.style.cssText = 'position:absolute;left:255px;top:70px;width:110px;opacity:.85'; i.src = BillyArt.url('face', 5); $('creep').append(i); SFX.creak(); setTimeout(() => i.remove(), 900 + Math.random() * 500) },
  hands() { for (let k = 0; k < 2 + Math.random() * 3; k++) { const h = document.createElement('div'); h.className = 'hand'; h.innerHTML = ic('hand'); h.style.left = rand(225, 370) + 'px'; h.style.top = rand(56, 180) + 'px'; h.style.transform = `rotate(${rand(-30, 30)}deg)`; $('creep').append(h) } SFX.thump() },
  toy() { const s = [...document.querySelectorAll('.shelf span')]; pick(s).innerHTML = ic(pick(['bone', 'eye', 'tooth', 'skull', 'spider', 'rat', 'organ', 'grave'])) },
  flicker() { const r = $('room'); let k = 0; tone(60, 1.2, 'sawtooth', .03); const iv = setInterval(() => { r.style.opacity = k % 2 ? 1 : .15; if (++k > 7) { clearInterval(iv); r.style.opacity = 1 } }, 90 + Math.random() * 90) },
  poster() { $('poster').textContent = sub(pick(['SAM ♥', 'HELP ME', 'NEXT: {name}', 'RILEY ♥', "don't look", 'B̶F̶F̶'])) },
  stare() { if (busy) return; const was = billy.src; face('billy-eyes'); SFX.breath(); setTimeout(() => { if (!busy) billy.src = was }, 2200) },
  whisper() { SFX.whisper(); const c = document.createElement('div'); c.className = 'cap'; c.textContent = pick([KNOW.real ? `(someone whispers "${KNOW.real}")` : '(someone whispers your name)', '(something is breathing under the floor)', '(a child is counting, very slowly)', '(scratching inside the walls)']); $('creep').append(c); setTimeout(() => c.remove(), 3500) },
  drawing() { const c = crayon(); c.style.cssText = `position:absolute;left:${rand(700, 780)}px;top:${rand(200, 220)}px;transform:rotate(${rand(-6, 6)}deg);box-shadow:0 3px 6px rgba(0,0,0,.3)`; $('creep').append(c) },
};
function creep() {
  if (cur !== 'game' || paused) return;
  const again = ['window', 'stare', 'whisper', 'flicker', 'scrawl', 'toy'];
  const k = pick(Object.keys(CREEPS).filter(k => !creepUsed.has(k) || again.includes(k)));
  creepUsed.add(k); CREEPS[k]();
}
document.addEventListener('visibilitychange', () => {
  if (save.day < 5 || cur !== 'game') return;
  if (document.hidden) { document.title = sub(save.day >= 6 ? 'come back, {name}' : 'where are you going?'); save.flags.left = (save.flags.left || 0) + 1; store() }
  else { document.title = 'Best Friends Forever ♥'; if (!busy) idleSay(save.day >= 6 ? "don't do that again." : 'where did you go?') }
});
async function idleSay(t) { if (busy || !t || !canSay(t)) return; busy++; try { await say(t, { auto: 1900 }); hush() } finally { busy = Math.max(0, busy - 1) } }

/* ================= minigame overlay ================= */
const mini = $('mini');
function openMini(html) { mini.innerHTML = html; mini.className = 'ov on' }
function closeMini() { mini.className = 'ov'; mini.innerHTML = ''; mini.onpointermove = mini.onpointerdown = mini.onpointerup = null }

/* ================= endings ================= */
async function jumpscare(img) {
  const im = $('scareImg'); im.src = img || SCARE || BillyArt.url('billy-jumpscare', 5); SCARE = null; prepScare();
  show('scare'); SFX.scare();
  const fl = $('scareFlash'); im.style.transition = 'none'; im.style.transform = 'scale(.2)'; void im.offsetWidth;
  im.style.transition = 'transform .14s cubic-bezier(.2,1.6,.4,1)'; im.style.transform = 'scale(1.5)';
  let k = 0;
  const sh = setInterval(() => { k++; im.style.transform = `scale(${1.5 + Math.random() * .15}) translate(${rand(-18, 18)}px,${rand(-18, 18)}px) rotate(${rand(-4, 4)}deg)`; im.style.filter = k % 3 === 0 ? 'invert(1) hue-rotate(180deg)' : k % 5 === 0 ? 'contrast(3) saturate(3)' : ''; fl.style.background = k % 4 === 0 ? '#f00' : 'transparent' }, 40);
  await wait(1250); clearInterval(sh); im.style.filter = ''; fl.style.background = 'transparent';
}
let endMode = 'title';
async function endScreen(h, p, mode = 'title', blood = true, soft = false) {
  show('end'); endMode = mode; $('end').className = 'scr on' + (soft ? ' soft' : '');
  $('endTxt').classList.remove('on'); $('endH').textContent = sub(h); $('endP').textContent = sub(p);
  $('endBtn').textContent = mode === 'retry' ? 'try again' : 'title'; $('endBilly').style.opacity = 0;
  $('blood').getContext('2d').clearRect(0, 0, 960, 540);
  if (blood) { splatter(); $('endBilly').src = BillyArt.url('billy-bloody', 5); setTimeout(() => $('endBilly').style.opacity = mode === 'retry' ? .9 : 0, 300) }
  await wait(1600); $('endTxt').classList.add('on');
}
$('endBtn').onclick = () => { if (endMode === 'retry') { save.stats = null; save.tasks = {}; save.flags.dead = false; store(); beginDay(save.day) } else title() };
let bloodRaf = 0;
function splatter() {
  const c = $('blood'), g = c.getContext('2d'); g.clearRect(0, 0, 960, 540);
  const drips = [];
  const blob = (x, y, r) => {
    const n = 22, pts = [];
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, rr = r * rand(.72, 1.18); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]) }
    const gr = g.createRadialGradient(x - r * .2, y - r * .2, r * .1, x, y, r * 1.2); gr.addColorStop(0, '#9e0a0a'); gr.addColorStop(.7, '#7a0303'); gr.addColorStop(1, '#4d0000');
    g.fillStyle = gr; g.beginPath(); pts.forEach((p, k) => { const q = pts[(k + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; k ? g.quadraticCurveTo(p[0], p[1], m[0], m[1]) : g.moveTo(m[0], m[1]) }); g.closePath(); g.fill();
    for (let k = 0; k < 18; k++) { const a = rand(0, 7), d = r * rand(1, 2.6), s = r * rand(.04, .16); g.strokeStyle = '#7a0303'; g.lineWidth = s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7); g.lineTo(x + Math.cos(a) * d * .8, y + Math.sin(a) * d * .8); g.stroke(); g.fillStyle = '#860606'; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.2, 0, 7); g.fill() }
    g.fillStyle = 'rgba(255,120,120,.18)'; g.beginPath(); g.ellipse(x - r * .3, y - r * .35, r * .25, r * .12, -.5, 0, 7); g.fill();
    for (let k = 0; k < 2 + Math.floor(r / 25); k++) drips.push({ x: x + rand(-r * .7, r * .7), y: y + r * rand(.5, .85), len: 0, max: rand(60, 300), w: rand(4, 10), v: rand(18, 60) });
  };
  const splats = [[480, 250, 120], [rand(80, 260), rand(60, 200), rand(50, 90)], [rand(700, 900), rand(80, 220), rand(50, 90)], [rand(150, 350), rand(330, 460), rand(35, 65)], [rand(620, 860), rand(340, 470), rand(35, 70)], [rand(380, 600), rand(40, 110), rand(25, 45)]];
  let k = 0; const next = () => { if (k < splats.length && cur === 'end') { blob(...splats[k]); SFX.splat(); k++; setTimeout(next, k === 1 ? 260 : 140) } }; next();
  cancelAnimationFrame(bloodRaf); let lt = performance.now(); const t0 = lt;
  const run = now => { const dt = (now - lt) / 1000; lt = now; for (const d of drips) { if (d.len >= d.max) continue; const nl = Math.min(d.max, d.len + d.v * dt); d.v *= .995; g.fillStyle = '#760303'; g.fillRect(d.x - d.w / 2, d.y + d.len, d.w, nl - d.len + 1); g.beginPath(); g.arc(d.x, d.y + nl, d.w * .62, 0, 7); g.fill(); d.len = nl } if (now - t0 < 9000 && cur === 'end') bloodRaf = requestAnimationFrame(run) };
  bloodRaf = requestAnimationFrame(run);
}

/* ---------- the very end: error buzz, blue screen, "crash", then the last scare, then nothing ---------- */
async function finalCrash() {
  goFull();
  SFX.buzz(2.4); stopAll(); stopMusic(); paused = true;
  const C = document.createElement('div'); C.id = 'crash'; C.style.cssText = 'position:fixed;inset:0;z-index:100;background:#000;cursor:none';
  document.body.append(C); document.body.style.cursor = 'none';
  // freeze: the last frame jitters, then the buzz
  stage.style.filter = 'contrast(1.4) saturate(.6)'; C.style.background = 'transparent';
  for (let k = 0; k < 10; k++) { stage.style.transform += ` translate(${rand(-6, 6)}px,${rand(-3, 3)}px)`; await wait(70) } fitStage();
  await wait(1400);
  // blue screen
  await blueScreen(C, 'FRIENDSHIP_NOT_FOUND', 'BILLY.SYS');
  // crash: blackness, then one small window
  stage.style.filter = ''; C.style.background = '#000'; C.textContent = ''; C.style.padding = '0'; await wait(1300);
  if (!(await nativeCall('alert', { title: IS_WIN ? 'bff.exe - Application Error' : 'bff quit unexpectedly.', text: 'its over.' }))) await crashBox(C, 'bff quit unexpectedly.', 'its over.');
  // the last one. no relaunch.
  C.innerHTML = ''; C.style.cursor = 'none'; C.style.background = '#000'; await wait(rand(1600, 2600));
  const im = document.createElement('img'); im.style.cssText = 'position:absolute;left:50%;top:50%;height:120vh;transform:translate(-50%,-50%)'; C.append(im);
  const frames = [0, 1, 2, 3].map(() => BillyArt.url('billy-jumpscare', 5));
  SFX.scream(2.5);
  const t0 = performance.now(); let k = 0;
  while (performance.now() - t0 < 2500) {
    k++; im.src = frames[k % frames.length];
    im.style.transform = `translate(calc(-50% + ${rand(-40, 40)}px),calc(-50% + ${rand(-40, 40)}px)) scale(${rand(1, 1.25)}) rotate(${rand(-6, 6)}deg)`;
    im.style.filter = k % 3 === 0 ? 'invert(1)' : k % 4 === 0 ? 'contrast(3) saturate(4) hue-rotate(-20deg)' : '';
    C.style.background = k % 2 ? '#000' : k % 5 === 0 ? '#fff' : '#300';
    im.style.opacity = k % 7 === 0 ? 0 : 1;
    await wait(rand(28, 55));
  }
  // then it stops. no fade. it just quits.
  im.remove(); C.style.background = '#000';
  quitNow(() => { C.remove(); document.body.style.cursor = ''; paused = false; if (AC) AC.resume(); title() });
}
// close the game window for real, straight back to the desktop. if the browser won't allow it, it stays black.
function quitNow(fallback) {
  if (AC) AC.suspend();
  nativeCall('quit');   // the launcher kills the window; closing it ourselves is the backup
  setTimeout(() => { try { window.close() } catch (e) {} }, NATIVE || RD ? 400 : 0);
  if (fallback) setTimeout(() => { if (!window.closed) setTimeout(fallback, 5000) }, 300);
}

/* ================= saying no breaks the install. it stays broken until it's reinstalled. ================= */
// in the Ruff Dogs Launcher every install gets its own time (an update keeps it), so uninstall + install is a reinstall
const INSTALL = (window.ruffDogs && window.ruffDogs.installedAt) ? 'rd-' + window.ruffDogs.installedAt : (window.BFF_INSTALL || 'dev');
const isBroken = () => { try { return localStorage.getItem('bff_broken') === INSTALL } catch (e) { return false } };
function crashOverlay() { let C = $('crash'); if (!C) { C = document.createElement('div'); C.id = 'crash'; document.body.append(C) } C.style.cssText = 'position:fixed;inset:0;z-index:100;background:#000;cursor:none'; C.innerHTML = ''; document.body.style.cursor = 'none'; return C }
const IS_WIN = /win/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '') || /[&#]os=win/.test(location.hash);
// running from the launcher (Mac or Windows)? then the crash is real: it kills the window and shows a real system error box.
// - the Ruff Dogs Launcher (window.ruffDogs): POST /_rd/crash|alert|quit. only a launcher that says crash:true really
//   does crash and alert: older ones answer every /_rd/ call with 200 and do nothing, so there it's the in-game box.
// - the standalone Mac/Windows launchers (#native=1): POST /__bff/crash|alert|quit to their localhost helper.
const RD = window.ruffDogs && window.ruffDogs.launcher ? window.ruffDogs : null;
const RD_CRASH = !!(RD && RD.crash);
const NATIVE = !RD && /[&#]native=1/.test(location.hash) && location.protocol.startsWith('http');
if (RD && RD.user && !KNOW.real) KNOW.real = String(RD.user).replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 20);   // no #u=: the Windows account's first name
const postOk = (url, data) => fetch(url, { method: 'POST', body: JSON.stringify(data || {}), keepalive: true }).then(r => r.ok, () => false);
// the crash takes the whole screen. the Ruff Dogs window does it itself (_rd/fs1, no click needed);
// a browser needs a recent click, so if it refuses, the next click or key does it
function goFull() {
  if (RD) { postOk('/_rd/fs1'); return }
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
    const f = () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', f, true); goFull() };
    addEventListener('pointerdown', f, true); addEventListener('keydown', f, true);
  });
}
async function nativeCall(path, data) {
  if (RD) {
    if (path === 'quit') return postOk('/_rd/quit');
    if (!RD_CRASH) return false;   // an older launcher: the caller draws the box in the game
    if (data && data.title) data = { ...data, title: data.title.replace('bff.exe', 'Billy Bobby Best Friends Forever.exe') };   // the .exe the launcher made
    if (path === 'alert') {   // the real box over the open window; the launcher calls __rdAlertDone when OK is clicked
      const done = new Promise(r => { window.__rdAlertDone = r });
      if (!(await postOk('/_rd/alert', data))) return false;
      await done; return true;
    }
    return postOk('/_rd/' + path, data);
  }
  if (!NATIVE) return false; try { const r = await fetch('/__bff/' + path, { method: 'POST', body: JSON.stringify(data || {}), keepalive: true }); return r.ok } catch (e) { return false }
}
const winErr = msg => `The instruction at 0x00007FF6${hex(8)} referenced memory at 0x0000000000000000. The memory could not be read.\n\n${msg}\n\nClick on OK to terminate the program.`;
const hex = (n = 8) => Math.floor(Math.random() * 16 ** Math.min(n, 12)).toString(16).toUpperCase().padStart(n, '0');
function crashBox(C, title, body, wait9 = 9000) {
  C.style.background = '#000';
  if (IS_WIN) {
    C.innerHTML = `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,94vw);background:#fff;border:1px solid #888;box-shadow:0 10px 40px rgba(0,0,0,.6);font:12px 'Segoe UI',Tahoma,Arial,sans-serif;color:#000">
      <div style="height:31px;display:flex;align-items:center;padding-left:12px;font-size:12px">bff.exe - Application Error<span style="margin-left:auto;width:46px;height:31px;display:grid;place-items:center;font-size:15px">&#x2715;</span></div>
      <div style="padding:14px 22px 24px;display:flex;gap:14px;align-items:flex-start"><svg viewBox="0 0 32 32" width="34" height="34" style="flex:none"><circle cx="16" cy="16" r="15" fill="#e81123"/><path d="M10.5 10.5l11 11M21.5 10.5l-11 11" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>
      <div style="line-height:1.45">The instruction at 0x00007FF6${hex(8)} referenced memory at 0x0000000000000000. The memory could not be read.<br><br>${body}<br><br>Click on OK to terminate the program.</div></div>
      <div style="background:#f0f0f0;border-top:1px solid #dfdfdf;padding:11px 12px;text-align:right"><button id="crashOk" style="font:12px 'Segoe UI',Tahoma,sans-serif;min-width:88px;height:24px;background:#e1e1e1;border:1px solid #0078d7;outline:1px solid #0078d7;outline-offset:-2px">OK</button></div></div>`;
    tone(392, .12, 'triangle', .07); tone(262, .3, 'triangle', .07, null, .1);
  } else {
    C.innerHTML = `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,92vw);background:#e9e9e9;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6);font:14px -apple-system,Helvetica,Arial,sans-serif;color:#222;overflow:hidden"><div style="height:26px;background:#d4d4d4;display:flex;align-items:center;gap:7px;padding:0 10px"><i style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></i><i style="width:12px;height:12px;border-radius:50%;background:#bbb"></i><i style="width:12px;height:12px;border-radius:50%;background:#bbb"></i></div><div style="padding:22px 24px 18px;display:flex;gap:16px;align-items:flex-start"><svg viewBox="0 0 32 32" width="44" height="44" style="flex:none"><path d="M16 3l14 25H2z" fill="#f5c400" stroke="#8a6a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 12v8" stroke="#222" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="24" r="1.8" fill="#222"/></svg><div><b style="display:block;font-size:15px;margin-bottom:6px">${esc(title)}</b>${body}</div></div><div style="padding:0 24px 18px;text-align:right"><button id="crashOk" style="font:14px -apple-system,Helvetica,sans-serif;padding:5px 22px;border-radius:6px;border:0;background:#2a7cf6;color:#fff">ok</button></div></div>`;
    tone(880, .15, 'sine', .08);
  }
  C.style.cursor = 'default'; document.body.style.cursor = '';
  return new Promise(r => { $('crashOk').onclick = r; if (wait9) setTimeout(r, wait9) });
}
// Windows: the modern ":(" screen. elsewhere: the old blue text dump.
async function blueScreen(C, stop, what, quick = false) {
  C.innerHTML = ''; C.style.padding = '0'; C.style.whiteSpace = 'normal';
  if (IS_WIN) {
    C.style.background = '#0078d7'; C.style.color = '#fff';
    C.innerHTML = `<div style="position:absolute;left:11%;top:16%;right:11%;font:300 22px 'Segoe UI',Arial,sans-serif;line-height:1.35"><div style="font-size:150px;line-height:1;margin-bottom:34px">:(</div>
      <div style="max-width:780px">Your PC ran into a problem and needs to restart. We're just collecting some error info, and then we'll restart for you.</div>
      <div style="margin:30px 0 40px"><span id="bsP">0</span>% complete</div>
      <div style="display:flex;gap:22px;align-items:flex-start;font-size:13px;line-height:1.5"><svg width="96" height="96" viewBox="0 0 21 21" shape-rendering="crispEdges" style="background:#fff;padding:5px">${[...Array(441)].map((_, i) => { const x = i % 21, y = i / 21 | 0, fin = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13); const on = fin ? ((x % 14 === 0 || x % 14 === 6 || y % 14 === 0 || y % 14 === 6) || (x % 14 > 1 && x % 14 < 5 && y % 14 > 1 && y % 14 < 5)) : Math.random() < .5; return on ? `<rect x="${x}" y="${y}" width="1" height="1" fill="#0078d7"/>` : '' }).join('')}</svg>
      <div>For more information about this issue and possible fixes, visit https://www.windows.com/stopcode<br><br>If you call a support person, give them this info:<br>Stop code: ${stop}<br>What failed: ${what}</div></div></div>`;
    await wait(quick ? 1800 : 2400);
    let p = 0; while (p < 100) { p = Math.min(100, p + Math.ceil(rand(quick ? 4 : 1, quick ? 14 : 8))); $('bsP').textContent = p; await wait(rand(quick ? 120 : 160, quick ? 320 : 520) + (Math.random() < .12 ? rand(600, 1400) : 0)) }
    await wait(quick ? 1600 : 2000);
  } else {
    // Mac: the kernel panic. the screen freezes, a dark curtain drops over it, and the restart message
    // appears in four languages. (it's drawn in the game: nothing real happens to the Mac)
    C.style.background = 'transparent'; C.style.padding = '0';
    const cur = document.createElement('div');
    cur.style.cssText = 'position:absolute;left:0;right:0;top:0;height:0;background:rgba(28,28,30,.86);box-shadow:0 6px 18px rgba(0,0,0,.6);transition:height ' + (quick ? .5 : 1.4) + 's linear';
    C.append(cur); void cur.offsetWidth; cur.style.height = '100%';
    await wait(quick ? 550 : 1450);
    const box = document.createElement('div');
    box.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,86vw);padding:26px 34px 24px;background:rgba(0,0,0,.55);border-radius:14px;color:#fff;text-align:center;font:15px -apple-system,'Helvetica Neue',Helvetica,Arial,sans-serif;line-height:1.45;opacity:0;transition:opacity .25s";
    box.innerHTML = `<svg viewBox="0 0 64 64" width="62" height="62" style="display:block;margin:0 auto 16px"><path d="M21 15a22 22 0 1 0 22 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M32 7v24" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>
      <p style="margin:0 0 12px">You need to restart your computer. Hold down the Power button for several seconds or press the Restart button.</p>
      <p style="margin:0 0 12px">Veuillez redémarrer votre ordinateur. Maintenez la touche de démarrage enfoncée pendant plusieurs secondes ou bien appuyez sur le bouton de réinitialisation.</p>
      <p style="margin:0 0 12px">Sie müssen Ihren Computer neu starten. Halten Sie dazu die Einschalttaste einige Sekunden gedrückt oder drücken Sie die Neustart-Taste.</p>
      <p style="margin:0">コンピュータを再起動する必要があります。パワーボタンを数秒間押し続けるか、リセットボタンを押してください。</p>`;
    C.append(box); void box.offsetWidth; box.style.opacity = 1;
    tone(1200, .01, 'square', .01);
    await wait(quick ? 5500 : 9000);
  }
  C.textContent = ''; C.style.background = '#000';
}
async function scareFrames(C, ms, scream = true) {
  C.style.cursor = 'none'; document.body.style.cursor = 'none';
  const im = document.createElement('img'); im.style.cssText = 'position:absolute;left:50%;top:50%;height:120vh;transform:translate(-50%,-50%)'; C.append(im);
  const frames = [0, 1, 2, 3, 4].map(k => BillyArt.url(k % 2 ? 'billy-jumpscare' : 'billy-bloody', 5));
  if (scream) SFX.scream(ms / 1000);
  const t0 = performance.now(); let k = 0;
  while (performance.now() - t0 < ms) {
    k++; im.src = frames[k % frames.length];
    im.style.transform = `translate(calc(-50% + ${rand(-50, 50)}px),calc(-50% + ${rand(-50, 50)}px)) scale(${rand(1, 1.35)}) rotate(${rand(-8, 8)}deg)`;
    im.style.filter = k % 3 === 0 ? 'invert(1)' : k % 4 === 0 ? 'contrast(3) saturate(4) hue-rotate(-20deg)' : '';
    C.style.background = k % 2 ? '#000' : k % 5 === 0 ? '#fff' : '#300';
    im.style.opacity = k % 7 === 0 ? 0 : 1;
    await wait(rand(26, 50));
  }
  im.remove(); C.style.background = '#000';
}
// the moment you say no
async function noCrash() {
  goFull();
  busy++; stopMusic();
  face('billy-eyes'); await say('no?', { scary: true, speed: 140, auto: 700 });
  document.body.classList.add('dkc'); stage.style.transition = 'filter .9s'; stage.style.filter = 'brightness(.45) saturate(.35) contrast(1.3)';
  SFX.thump(); face('billy-angry'); playMusic('lullaby', 1);
  await say('no.', { scary: true, speed: 160, auto: 500 });
  face('billy-scary'); await say('you said no.', { scary: true, speed: 70, auto: 300 });
  for (let k = 0; k < 6; k++) { jolt(k % 2 ? 'room' : 'billy'); stage.style.transform += ` translate(${rand(-8, 8)}px,${rand(-4, 4)}px)`; await wait(rand(60, 140)) } fitStage();
  hush(); stopMusic();
  try { localStorage.setItem('bff_broken', INSTALL) } catch (e) {}
  save.day = 0; save.flags.saidNoBroke = true; store();
  const C = crashOverlay(); await scareFrames(C, 2800);
  SFX.buzz(1.6); await wait(1700);
  stage.style.filter = ''; document.body.classList.remove('dkc');
  await brokenScreen(C, true);
}
// every launch after that: it opens, it breaks, it closes
async function brokenBoot() {
  goFull();
  audio(); const C = crashOverlay(); C.style.background = '#000';
  await wait(rand(500, 900));
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  SFX.buzz(1.1); await blueScreen(C, 'FRIENDSHIP_REFUSED', 'EGG.DLL', true);
  await wait(rand(300, 900)); await scareFrames(C, rand(700, 1100));
  await brokenScreen(C, false);
}
async function brokenScreen(C, first) {
  if (NATIVE || RD_CRASH) {   // the launcher kills this window right now and shows the real Windows error box
    const msg = (first ? 'you said no.' : "bff is damaged and can't be opened.") + '\n\nreinstall the application to continue.';
    const sent = nativeCall('crash', IS_WIN ? { title: 'bff.exe - Application Error', text: winErr(msg) } : { title: 'bff quit unexpectedly.', text: msg });
    if (RD_CRASH && await sent) return new Promise(() => {});   // the window is already gone; the launcher closes the program after OK
    await wait(2500);   // if the launcher didn't answer, fall back to the in-game box
  }
  await wait(900);
  await crashBox(C, 'bff quit unexpectedly.', `${first ? 'you said no.' : 'bff is damaged and can\'t be opened.'}<br><span style="color:#777;font-size:12px;line-height:1.6;display:block;margin-top:6px">reinstall the application to continue.</span>`, 0);
  C.innerHTML = ''; C.style.cursor = 'none'; document.body.style.cursor = 'none';
  quitNow();   // straight to the real desktop. reopening it crashes again until it's reinstalled.
}

/* ================= save slots (dating-sim style). they don't stay nice. ================= */
let SLOTS = []; try { SLOTS = JSON.parse(localStorage.getItem('bff_slots') || '[]') } catch (e) {}
const storeSlots = () => { try { localStorage.setItem('bff_slots', JSON.stringify(SLOTS)) } catch (e) {} };
let slotMode = 'save', armed = -1, remember = false, SAMTHUMB = null;
const DAYICON = ['', 'sun', 'bag', 'flower', 'medicine', 'rules', 'eye', 'heart'];
function thumb(name, day) {
  const c = BillyArt.render(Object.assign(BillyArt.preset(name, day, (Math.random() * 2 ** 31) | 0), { acc: save.wearing || [] })); const t = document.createElement('canvas'); t.width = 81; t.height = 108;
  const g = t.getContext('2d'); g.fillStyle = day >= 4 ? '#1a0a10' : '#ffe3ef'; g.fillRect(0, 0, 81, 108); g.drawImage(c, 0, 0, 81, 108); return t.toDataURL('image/jpeg', .8);
}
const fmtWhen = ms => new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const SAM = () => (save.maxDay || 0) >= 3 && !SLOTS[5];
function openSlots(mode) {
  slotMode = mode; armed = -1; $('pmenu').className = 'ov'; paused = true;
  $('slots').className = 'ov on' + ((save.day >= 6 || save.flags.forever) ? ' dk' : '');
  $('slTitle').innerHTML = mode === 'save' ? (save.day >= 6 ? 'save. if you think it helps.' : ic('save') + ' save your game') : (save.day >= 6 ? 'go back? you can try.' : ic('folder') + ' load a game');
  $('slMsg').textContent = ''; drawSlots();
}
function drawSlots() {
  const G = $('slGrid'); G.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const s = SLOTS[i], b = document.createElement('button'); b.className = 'slot';
    if (save.flags.forever) { b.classList.add('bad'); b.innerHTML = `<img src="${thumb('billy-scary', 5)}" alt=""><span><b>forever</b>forever forever forever</span>` }
    else if (s && s.bad) { b.classList.add('bad'); b.innerHTML = `<img src="${s.thumb}" alt=""><span><b>${esc(sub(s.bad))}</b>Day ? · ${esc(s.name)}</span>` }
    else if (s) b.innerHTML = `<img src="${s.thumb}" alt=""><span><b>${ic(DAYICON[s.day] || 'heart')} Day ${s.day} · ${esc(s.name)}</b>${fmtWhen(s.when)}${armed === i ? '<br><i>click again to overwrite</i>' : ''}</span>`;
    else if (i === 5 && SAM()) { b.classList.add('bad'); b.innerHTML = `<img src="${SAMTHUMB || (SAMTHUMB = thumb('billy-bloody', 5))}" alt=""><span><b>Day 7 · Sam</b>${fmtWhen(Date.now() - 1000 * 60 * 60 * 24 * 400)}</span>` }
    else { b.classList.add('empty'); b.textContent = '— empty —' }
    b.onclick = e => { e.stopPropagation(); slotClick(i) };
    G.append(b);
  }
}
function closeSlots() { $('slots').className = 'ov'; if (cur === 'game') paused = false }
$('slBack').onclick = e => { e.stopPropagation(); closeSlots(); if (cur === 'game') { paused = true; $('pmenu').className = 'ov on' } };
const SNAP = () => ({ day: save.day, name: save.name, color: save.color, stats: { ...S }, tasks: { ...save.tasks }, flags: { ...save.flags }, coins: save.coins, inv: { ...save.inv }, owned: [...save.owned], wearing: [...save.wearing], shelf: [...save.shelf], trust: save.trust, lies: save.lies, pages: [...(save.pages || [])] });
async function slotClick(i) {
  const s = SLOTS[i];
  if (save.flags.forever) { SFX.thump(); $('slMsg').textContent = 'there is only one save now.'; await wait(1200); closeSlots(); return foreverLoop() }
  if (slotMode === 'save') {
    if (cur !== 'game' || !save.day || save.day > 6) return;
    if (i === 5 && SAM()) { SFX.wrong(); $('slMsg').textContent = "that's Sam's. don't touch Sam's things."; return }
    if (s && armed !== i) { armed = i; drawSlots(); return }
    SLOTS[i] = { when: Date.now(), ...SNAP(), thumb: thumb(save.day >= 6 ? 'billy' : 'billy-happy', artDay()) };
    let note = save.day >= 5 ? pick(['why are you saving?', 'are you going somewhere?', 'you think you can go back?']) : 'saved! ♥';
    if (save.day >= 6) { const others = SLOTS.map((x, j) => x && j !== i && !x.bad ? j : -1).filter(j => j >= 0); if (others.length) { const j = pick(others); SLOTS[j].bad = pick(['{NAME} {NAME} {NAME}', "don't load this", 'SAM WAS HERE', 'NO GOING BACK', 'I ate this one']); SLOTS[j].thumb = thumb('billy-scary', 5); note = 'oops. :)' } }
    storeSlots(); armed = -1; SFX.sparkle(); drawSlots(); $('slMsg').textContent = note; if (save.day >= 6) jolt('billy');
    return;
  }
  if (i === 5 && SAM() && !s) return samSlot();
  if (!s) return;
  if (s.bad) { const f = $('flashFace'); f.style.backgroundImage = `url("${BillyArt.url('face', 5)}")`; f.style.backgroundColor = '#000'; f.style.opacity = 1; SFX.thump(); await wait(140); f.style.opacity = 0; f.style.backgroundColor = ''; $('slMsg').textContent = "that one's broken. I broke it. :)"; return }
  closeSlots();
  remember = (save.maxDay || 0) >= 6 && s.day < 6;
  Object.assign(save, JSON.parse(JSON.stringify({ ...s, thumb: undefined, when: undefined, bad: undefined }))); store();
  beginDay(s.day, true, true);
}
async function samSlot() {
  const M = $('slMsg'); $('slGrid').style.visibility = 'hidden'; stopMusic(); SFX.creak();
  for (const line of ["this isn't your save.", "it's Sam's.", 'Sam saved here on Day 7.', 'Sam never loaded it.', 'Sam is still in there.']) { M.textContent = ''; for (const ch of line) { M.textContent += ch; SFX.blip(); await wait(55) } await wait(900) }
  const f = $('flashFace'); f.style.backgroundImage = `url("${BillyArt.url('billy-jumpscare', 5)}")`; f.style.backgroundColor = '#000'; f.style.opacity = 1; SFX.scare(); await wait(380); f.style.opacity = 0; f.style.backgroundColor = '';
  $('slGrid').style.visibility = ''; M.textContent = "stay out of Sam's things, " + nm() + '.';
  if (cur === 'game') playMusic(DAYS[save.day] ? DAYS[save.day].music : 'title'); else playMusic('title', .5);
}

/* ================= pause menu ================= */
let quitTries = 0;
$('menuBtn').innerHTML = ic('menu') + 'menu';
$('pmSave').innerHTML = ic('save') + ' save'; $('pmLoad').innerHTML = ic('folder') + ' load';
$('menuBtn').onclick = async e => {
  e.stopPropagation(); if (busy && !advance) return;
  if (save.day >= 6 && quitTries === 0) { quitTries++; if (!busy) { busy++; face('billy-eyes'); await say('where are you going?', { scary: true, auto: 1600 }); hush(); face('billy'); busy = Math.max(0, busy - 1) } return }
  paused = true; $('pmenu').className = 'ov on';
  if (save.day === 4 && !save.flags.sawButton) { save.flags.sawButton = 'pending' }
};
$('pmResume').onclick = () => { paused = false; $('pmenu').className = 'ov'; if (save.flags.sawButton === 'pending') buttonTalk() };
$('pmSave').onclick = () => openSlots('save');
$('pmLoad').onclick = () => openSlots('load');
let pmForgetN = 0;
$('pmForget').onclick = async () => {
  pmForgetN++;
  if (pmForgetN === 1) { $('pmForget').textContent = save.day >= 4 ? 'he will know. (click again)' : 'are you sure? (click again)'; return }
  pmForgetN = 0; $('pmForget').textContent = 'forget everything'; $('pmenu').className = 'ov'; paused = false;
  if (save.day >= 4) return erased();
  busy++; face('billy-sad'); await say('oh. okay. bye, {name}...', { speed: 60 }); busy = Math.max(0, busy - 1); wipeKeep(); title();
};
$('pmQuit').onclick = () => { paused = false; $('pmenu').className = 'ov'; quitTries = 0; if (S) save.stats = S; store(); title() };

/* ================= tick ================= */
let tickIv = null, idleT = 12, warned = {};
const DECAY = [0, .1, .11, .12, .14, .26, .4, 0];
function tick() {
  if (cur !== 'game' || paused || !S || save.day < 1 || save.day > 6) return;
  const d = DECAY[save.day] * (busy ? .3 : 1);
  S.hunger -= d * 1; S.happy -= d * .8; S.clean -= d * .6; S.energy -= d * .45;
  for (const k of STATS) { if (save.day <= 4) S[k] = Math.max(15, S[k]); S[k] = clamp(S[k], 0, 100) }
  renderHUD(); save.stats = S; store();
  if (save.day >= 5 && !save.flags.dead) for (const k of STATS) if (S[k] <= 0) return forgotten(k);
  if (!busy) {
    const low = STATS.find(k => S[k] < 22);
    if (low && !warned[low]) { warned[low] = 1; idleSay(LOWLINES[low][save.day >= 5 ? 1 : 0]) }
    if (low === undefined) warned = {};
    idleT -= 1; if (idleT <= 0) { idleT = rand(16, 28); idleSay(pick((IDLE[save.day] || IDLE[1]).filter(canSay))) }
  }
}
const LOWLINES = { hunger: ["I'm hungry!!", 'feed me. you have to feed me. that is RULE 3.'], happy: ['can we play?', "you're forgetting about me."], clean: ['I feel yucky...', "it won't come off."], energy: ['*yawn*', "I'm not tired. I'm never tired."] };

function stopAll() {
  clearInterval(tickIv); clearInterval(window.byeIv); closeMini(); hush(); $('night').className = 'ov'; $('pmenu').className = 'ov'; $('slots').className = 'ov'; $('words').innerHTML = ''; $('fade').style.opacity = 0;
  paused = false; busy = 0; document.title = 'Best Friends Forever ♥'; document.body.classList.remove('dkc');
  $('room').style.filter = ''; $('room').style.opacity = 1; billy.classList.remove('shake', 'cough'); clearCreep();
  $('billyWrap').style.transition = ''; $('billyWrap').style.transform = '';
}
setInterval(() => { if (cur === 'game' && save.day) store() }, 5000);

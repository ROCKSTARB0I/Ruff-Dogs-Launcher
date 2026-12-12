// All sound is synthesised with WebAudio: no samples.
export class Audio {
  constructor() {
    this.ctx = null; this.master = null; this.musicVol = 0.5; this.vol = 0.8;
  }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.gain.value = this.vol;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(C.destination);
    this.sfx = C.createGain(); this.sfx.connect(this.master);
    this.music = C.createGain(); this.music.gain.value = this.musicVol * 0.55;
    this.musicFilter = C.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 20000; this.musicFilter.Q.value = 4;
    this.music.connect(this.musicFilter); this.musicFilter.connect(this.master);
    // shared reverb (city street slap + tail)
    this.verb = C.createConvolver(); this.verb.buffer = this._impulse(2.4, 2.6);
    this.verbSend = C.createGain(); this.verbSend.gain.value = 0.35; this.verbSend.connect(this.verb); this.verb.connect(this.master);
    this.noiseBuf = this._noise(2);
    this._ambience();
  }
  setVolumes(master, music) {
    this.vol = master; this.musicVol = music;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(master, this.ctx.currentTime, 0.05);
    this.music.gain.setTargetAtTime(music * 0.55, this.ctx.currentTime, 0.05);
  }
  _noise(sec) {
    const C = this.ctx, b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
  }
  _impulse(sec, decay) {
    const C = this.ctx, len = C.sampleRate * sec, b = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // early reflections off building faces
        const er = (i % Math.floor(C.sampleRate * (0.031 + ch * 0.007)) < 30 && t < 0.15) ? 0.6 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, decay) + er * (Math.random() - 0.5)) * 0.6;
      }
    }
    return b;
  }
  // positional helper: pan + distance attenuation relative to listener
  _out(x, z, gain = 1, send = 0.3) {
    const C = this.ctx;
    const g = C.createGain();
    let att = 1, pan = 0;
    if (x !== undefined && this.listener) {
      const dx = x - this.listener.x, dz = z - this.listener.z, d = Math.hypot(dx, dz);
      att = 1 / (1 + d * d * 0.004); pan = Math.max(-1, Math.min(1, dx / 18));
    }
    g.gain.value = gain * att;
    const p = C.createStereoPanner(); p.pan.value = pan;
    g.connect(p); p.connect(this.sfx);
    const s = C.createGain(); s.gain.value = send * (0.5 + (1 - att) * 0.8); g.connect(s); s.connect(this.verbSend);
    return g;
  }
  _noiseSrc(t0, dur) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(t0, Math.random()); s.stop(t0 + dur); return s; }
  _env(g, t0, a, peak, d, sustain = 0) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t0 + a + d); }

  // ---------------------------------------------------------------- weapons
  gun(kind, x, z) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime;
    const spec = {
      pistol: { crack: 1.0, body: 160, bodyG: 0.9, tail: 0.35, hp: 900, len: 0.18 },
      smg: { crack: 0.7, body: 190, bodyG: 0.6, tail: 0.25, hp: 1200, len: 0.12 },
      rifle: { crack: 1.2, body: 120, bodyG: 1.0, tail: 0.5, hp: 700, len: 0.22 },
      shotgun: { crack: 1.4, body: 80, bodyG: 1.4, tail: 0.7, hp: 400, len: 0.35 },
      sniper: { crack: 1.6, body: 70, bodyG: 1.3, tail: 0.9, hp: 500, len: 0.5 },
      minigun: { crack: 0.6, body: 150, bodyG: 0.5, tail: 0.2, hp: 1400, len: 0.08 },
    }[kind] || { crack: 1, body: 150, bodyG: 1, tail: 0.4, hp: 800, len: 0.2 };
    const out = this._out(x, z, 0.9, 0.55);
    // supersonic crack
    const n = this._noiseSrc(t, spec.len + 0.05);
    const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = spec.hp;
    const ng = C.createGain(); this._env(ng, t, 0.001, spec.crack, spec.len);
    n.connect(hp); hp.connect(ng); ng.connect(out);
    // muzzle blast body
    const o = C.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(spec.body * 2.2, t); o.frequency.exponentialRampToValueAtTime(spec.body * 0.4, t + 0.12);
    const og = C.createGain(); this._env(og, t, 0.002, spec.bodyG, 0.16);
    o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.25);
    // low thump through lowpassed noise
    const n2 = this._noiseSrc(t, 0.3); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g2 = C.createGain(); this._env(g2, t, 0.003, spec.bodyG * 1.4, 0.2);
    n2.connect(lp); lp.connect(g2); g2.connect(out);
    // mechanical clack
    const n3 = this._noiseSrc(t + 0.03, 0.04); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 3;
    const g3 = C.createGain(); this._env(g3, t + 0.03, 0.001, 0.25, 0.03); n3.connect(bp); bp.connect(g3); g3.connect(out);
    if (kind === 'shotgun') this.later(0.32, () => this.click(2200, 0.25));
    // distant slap tail
    const tail = C.createGain(); tail.gain.value = spec.tail; ng.connect(tail); tail.connect(this.verbSend);
  }
  boom(x, z, size = 1) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 1.4 * size, 0.8);
    const n = this._noiseSrc(t, 2.5); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1.8);
    const g = C.createGain(); this._env(g, t, 0.005, 1.6, 2.2); n.connect(lp); lp.connect(g); g.connect(out);
    const o = C.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.8);
    const og = C.createGain(); this._env(og, t, 0.004, 1.8, 0.9); o.connect(og); og.connect(out); o.start(t); o.stop(t + 1);
    // debris patter
    for (let i = 0; i < 14; i++) this.later(0.25 + Math.random() * 1.2, () => this.click(800 + Math.random() * 2500, 0.08 + Math.random() * 0.1, x, z));
  }
  click(freq = 2500, g = 0.2, x, z) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, g, 0.2);
    const n = this._noiseSrc(t, 0.05); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 6;
    const e = C.createGain(); this._env(e, t, 0.001, 1, 0.035); n.connect(bp); bp.connect(e); e.connect(out);
  }
  reload() { this.click(1800, 0.3); this.later(0.25, () => this.click(1100, 0.35)); this.later(0.55, () => this.click(2400, 0.4)); }
  shell(x, z) { this.later(0.25 + Math.random() * 0.2, () => { this.click(5200, 0.06, x, z); this.later(0.07, () => this.click(4600, 0.04, x, z)); }); }
  dry() { this.click(3000, 0.25); }

  // ---------------------------------------------------------------- bodies
  punch(x, z, hard = 1) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.9 * hard, 0.15);
    const n = this._noiseSrc(t, 0.12); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = C.createGain(); this._env(g, t, 0.002, 1.2, 0.09); n.connect(lp); lp.connect(g); g.connect(out);
    const o = C.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    const og = C.createGain(); this._env(og, t, 0.002, 1.0, 0.1); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.15);
    if (hard > 1) { const n2 = this._noiseSrc(t + 0.01, 0.03); const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; const g2 = C.createGain(); this._env(g2, t + 0.01, 0.001, 0.5, 0.02); n2.connect(hp); hp.connect(g2); g2.connect(out); }
  }
  whoosh(x, z) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.35, 0.05);
    const n = this._noiseSrc(t, 0.25); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 0.12); bp.frequency.exponentialRampToValueAtTime(600, t + 0.22);
    const g = C.createGain(); this._env(g, t, 0.06, 1, 0.16); n.connect(bp); bp.connect(g); g.connect(out);
  }
  squelch(x, z) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.5, 0.1);
    const n = this._noiseSrc(t, 0.2); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5;
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(180, t + 0.15);
    const g = C.createGain(); this._env(g, t, 0.004, 1, 0.15); n.connect(bp); bp.connect(g); g.connect(out);
  }
  // wet bullet impact into flesh: a meaty thud with a slap
  flesh(x, z, big = 1) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.7 * big, 0.12);
    const o = C.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    const og = C.createGain(); this._env(og, t, 0.002, 0.8, 0.1); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.15);
    const n = this._noiseSrc(t, 0.12); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.5; bp.frequency.setValueAtTime(1400, t); bp.frequency.exponentialRampToValueAtTime(300, t + 0.1);
    const g = C.createGain(); this._env(g, t, 0.001, 0.9, 0.09); n.connect(bp); bp.connect(g); g.connect(out);
    this.squelch(x, z);
  }
  // bone breaking: a dry crack plus splintering clicks
  crunch(x, z, big = 1) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 1.1 * big, 0.25);
    for (let i = 0; i < 7; i++) {
      const tt = t + i * (0.006 + Math.random() * 0.014);
      const n = this._noiseSrc(tt, 0.03); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.value = 1200 + Math.random() * 2800;
      const g = C.createGain(); this._env(g, tt, 0.0005, (i ? 0.5 : 1) * (0.6 + Math.random() * 0.4), 0.025); n.connect(bp); bp.connect(g); g.connect(out);
    }
    const o = C.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    const og = C.createGain(); this._env(og, t, 0.002, 0.9, 0.15); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.2);
    this.squelch(x, z);
  }
  // choking on blood: bubbling, wet, fading
  gurgle(x, z, female = false, len = 1.6) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.5, 0.25);
    const n = this._noiseSrc(t, len + 0.1); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 9; bp.frequency.value = female ? 700 : 480;
    const lfo = C.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 7 + Math.random() * 5; const lg = C.createGain(); lg.gain.value = female ? 380 : 260; lfo.connect(lg); lg.connect(bp.frequency);
    const am = C.createOscillator(); am.frequency.value = 3.3; const ag = C.createGain(); ag.gain.value = 0.35; am.connect(ag);
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + len); ag.connect(g.gain);
    const buzz = C.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.setValueAtTime(female ? 210 : 105, t); buzz.frequency.linearRampToValueAtTime(female ? 150 : 70, t + len);
    const bg = C.createGain(); bg.gain.value = 0.12; buzz.connect(bg); bg.connect(bp);
    n.connect(bp); bp.connect(g); g.connect(out);
    lfo.start(t); am.start(t); buzz.start(t); lfo.stop(t + len + 0.1); am.stop(t + len + 0.1); buzz.stop(t + len + 0.1);
  }
  // procedural voice: a formant-filtered buzz shaped like a scream or grunt
  voice(type = 'pain', x, z, female = false) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    const base = (female ? 300 : 150) * (0.9 + Math.random() * 0.25);
    const len = type === 'death' ? 1.1 : type === 'grunt' ? 0.18 : 0.45;
    const out = this._out(x, z, type === 'grunt' ? 0.35 : 0.55, 0.4);
    const o = C.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * (type === 'grunt' ? 0.8 : 1.4), t);
    if (type === 'death') { o.frequency.linearRampToValueAtTime(base * 1.7, t + 0.15); o.frequency.exponentialRampToValueAtTime(base * 0.6, t + len); }
    else o.frequency.exponentialRampToValueAtTime(base * 0.75, t + len);
    const vib = C.createOscillator(); vib.frequency.value = 7 + Math.random() * 3; const vg = C.createGain(); vg.gain.value = base * 0.06; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + len);
    const mix = C.createGain(); mix.gain.value = 0;
    for (const [f, q, g] of [[female ? 950 : 750, 8, 1], [female ? 1600 : 1250, 10, 0.6], [2700, 12, 0.3]]) {
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (type === 'death' ? 1.1 : 1); bp.Q.value = q;
      const gg = C.createGain(); gg.gain.value = g; o.connect(bp); bp.connect(gg); gg.connect(mix);
    }
    const br = this._noiseSrc(t, len); const bpn = C.createBiquadFilter(); bpn.type = 'bandpass'; bpn.frequency.value = 2000; const bg = C.createGain(); bg.gain.value = 0.25; br.connect(bpn); bpn.connect(bg); bg.connect(mix);
    const env = C.createGain(); this._env(env, t, 0.03, 1.3, len); mix.gain.value = 1;
    mix.connect(env); env.connect(out); o.start(t); o.stop(t + len + 0.05);
  }
  step(x, z, wet = true, hard = 1) {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const out = this._out(x, z, 0.16 * hard, 0.05);
    const n = this._noiseSrc(t, 0.08); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 400; bp.Q.value = 1.2;
    const g = C.createGain(); this._env(g, t, 0.002, 1, 0.05); n.connect(bp); bp.connect(g); g.connect(out);
    if (wet) { const n2 = this._noiseSrc(t + 0.01, 0.1); const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500; const g2 = C.createGain(); this._env(g2, t + 0.01, 0.004, 0.45, 0.07); n2.connect(hp); hp.connect(g2); g2.connect(out); }
  }
  cash() {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    [1318, 1760, 2637].forEach((f, i) => { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = C.createGain(); this._env(g, t + i * 0.06, 0.003, 0.18, 0.3); o.connect(g); g.connect(this.sfx); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.4); });
    this.click(6000, 0.15);
  }
  heal() {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => { const o = C.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = C.createGain(); this._env(g, t + i * 0.05, 0.01, 0.12, 0.5); o.connect(g); g.connect(this.sfx); g.connect(this.verbSend); o.start(t + i * 0.05); o.stop(t + 0.8); });
  }
  ui(f = 900) { if (!this.ctx) return; const C = this.ctx, t = C.currentTime; const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = C.createGain(); this._env(g, t, 0.002, 0.12, 0.08); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.12); }
  gulp() { for (let i = 0; i < 3; i++) this.later(i * 0.28, () => { const C = this.ctx, t = C.currentTime; const o = C.createOscillator(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12); const g = C.createGain(); this._env(g, t, 0.01, 0.3, 0.12); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.2); }); }
  trip() {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    for (let i = 0; i < 4; i++) { const o = C.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(200 + i * 110, t); o.frequency.exponentialRampToValueAtTime(1600 - i * 200, t + 2.5); const lfo = C.createOscillator(); lfo.frequency.value = 3 + i; const lg = C.createGain(); lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency); const g = C.createGain(); this._env(g, t, 0.4, 0.07, 2.4); o.connect(g); g.connect(this.sfx); g.connect(this.verbSend); o.start(t); lfo.start(t); o.stop(t + 3); lfo.stop(t + 3); }
  }
  passed() { // mission passed sting: brass-ish stab + rising fifth
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    [[57, 0], [64, 0], [69, 0], [72, 0.0], [76, 0.32], [81, 0.32]].forEach(([m, d]) => { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t + d); lp.frequency.exponentialRampToValueAtTime(3200, t + d + 0.08); lp.frequency.exponentialRampToValueAtTime(900, t + d + 1.2); const g = C.createGain(); this._env(g, t + d, 0.02, 0.05, d ? 1.6 : 0.3); o.connect(lp); lp.connect(g); g.connect(this.sfx); g.connect(this.verbSend); o.start(t + d); o.stop(t + d + 1.8); });
  }
  door() { if (!this.ctx) return; const C = this.ctx, t = C.currentTime, n = this._noiseSrc(t, 0.4); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = C.createGain(); this._env(g, t, 0.01, 0.3, 0.35); n.connect(lp); lp.connect(g); g.connect(this.sfx); const o = C.createOscillator(); o.frequency.setValueAtTime(90, t + 0.25); o.frequency.exponentialRampToValueAtTime(45, t + 0.4); const og = C.createGain(); this._env(og, t + 0.25, 0.003, 0.4, 0.2); o.connect(og); og.connect(this.sfx); o.start(t + 0.25); o.stop(t + 0.5); }
  cheer(x, z, big = 1) { // crowd roar
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime, n = this._noiseSrc(t, 1.8);
    const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    const g = C.createGain(); this._env(g, t, 0.15, 0.22 * big, 1.5); n.connect(bp); bp.connect(g); g.connect(this.sfx); g.connect(this.verbSend);
    for (let i = 0; i < 5; i++) { const o = C.createOscillator(); o.type = 'sawtooth'; const f = 180 + Math.random() * 160; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.4, t + 0.4); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; const og = C.createGain(); this._env(og, t + Math.random() * 0.2, 0.08, 0.02 * big, 1.0); o.connect(lp); lp.connect(og); og.connect(this.sfx); o.start(t); o.stop(t + 1.6); }
  }
  setRain(k) { this.rainK = k; if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.09 * k, this.ctx.currentTime, 0.5); }
  // trip soundscape: detuned drone pad, music warble, heartbeat on powder
  setTrip(kind) {
    if (!this.ctx) return;
    this.tripKind = kind;
    if (kind && !this._drone) {
      const C = this.ctx, g = C.createGain(); g.gain.value = 0; g.connect(this.master); g.connect(this.verbSend);
      const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 6; lp.connect(g);
      const oscs = [55, 82.4, 110.3, 164.8, 220.6].map((f, i) => { const o = C.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 30; o.connect(lp); o.start(); return o; });
      const lfo = C.createOscillator(); lfo.frequency.value = 0.13; const lg = C.createGain(); lg.gain.value = 600; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      this._drone = { g, oscs: [...oscs, lfo] };
    }
    if (!kind && this._drone) { const d = this._drone; d.g.gain.setTargetAtTime(0, this.ctx.currentTime, 1.5); setTimeout(() => d.oscs.forEach((o) => o.stop()), 6000); this._drone = null; }
  }
  tripLevel(k, time) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this._drone) this._drone.g.gain.setTargetAtTime(0.05 * Math.min(1, k), t, 0.3);
    const f = k > 0.02 ? 20000 * Math.pow(0.07, k * (0.55 + 0.45 * Math.sin(time * 0.9))) : 20000;
    this.musicFilter.frequency.setTargetAtTime(Math.max(300, f), t, 0.1);
    if (this.tripKind === 'powder' && k > 0.1) {
      this._hbT = this._hbT || 0;
      if (t > this._hbT) { this._hbT = t + 60 / 150; for (const [dt, v] of [[0, 1], [0.14, 0.7]]) { const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(70, t + dt); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.1); const g = this.ctx.createGain(); this._env(g, t + dt, 0.004, 0.55 * v * k, 0.14); o.connect(g); g.connect(this.master); o.start(t + dt); o.stop(t + dt + 0.2); } }
    }
  }
  siren(on) {
    if (!this.ctx) return;
    if (on && !this._siren) {
      const C = this.ctx; const o = C.createOscillator(); o.type = 'square'; const lfo = C.createOscillator(); lfo.frequency.value = 0.45; const lg = C.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(o.frequency); o.frequency.value = 900;
      const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600; const g = C.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.05, C.currentTime, 0.5);
      o.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.verbSend); o.start(); lfo.start(); this._siren = { o, lfo, g };
    } else if (!on && this._siren) { const s = this._siren; s.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6); setTimeout(() => { s.o.stop(); s.lfo.stop(); }, 3000); this._siren = null; }
  }
  // the death monitor: two last beeps, slower each time, then the long flat tone
  flatline() {
    if (!this.ctx) return; const C = this.ctx, t = C.currentTime;
    const beep = (at, len, vol) => { const o = C.createOscillator(); o.type = 'sine'; o.frequency.value = 988; const g = C.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.012); g.gain.setValueAtTime(vol, t + at + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g); g.connect(this.sfx); o.start(t + at); o.stop(t + at + len + 0.02); };
    beep(0.15, 0.11, 0.07); beep(0.95, 0.11, 0.06); beep(1.95, 2.6, 0.05);
  }
  later(sec, fn) { setTimeout(fn, sec * 1000); }

  // ---------------------------------------------------------------- ambience
  _ambience() {
    const C = this.ctx;
    // rain: pink-ish noise shaped
    const rain = C.createBufferSource(); rain.buffer = this._noise(4); rain.loop = true;
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    const rg = this.rainGain = C.createGain(); rg.gain.value = 0;
    rain.connect(hp); hp.connect(lp); lp.connect(rg); rg.connect(this.master); rain.start();
    // distant traffic rumble
    const rum = C.createBufferSource(); rum.buffer = this._noise(4); rum.loop = true;
    const rl = C.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 180;
    const rgg = C.createGain(); rgg.gain.value = 0.12;
    const lfo = C.createOscillator(); lfo.frequency.value = 0.07; const lg = C.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(rgg.gain); lfo.start();
    rum.connect(rl); rl.connect(rgg); rgg.connect(this.master); rum.start();
    // drips + far horns, randomly
    const tick = () => {
      if (Math.random() < 0.5 * (this.rainK || 0)) this.click(3000 + Math.random() * 3000, 0.04 + Math.random() * 0.05);
      if (Math.random() < 0.04) this._horn();
      setTimeout(tick, 200 + Math.random() * 700);
    };
    tick();
  }
  _horn() {
    const C = this.ctx, t = C.currentTime;
    const g = C.createGain(); this._env(g, t, 0.02, 0.02, 0.5);
    for (const f of [392, 494]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; o.connect(lp); lp.connect(g); o.start(t); o.stop(t + 0.6); }
    g.connect(this.verbSend);
  }

  // ---------------------------------------------------------------- music: e-piano city theme / tense combat pulse
  startMusic(mode = 'city') {
    if (!this.ctx) return;
    if (mode === 'combat') mode = 'rock';
    if (this._mus && this._mus.mode === mode) return;
    if (mode === 'rock') return this._rock();
    this.stopMusic();
    const C = this.ctx; const bus = C.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(1, C.currentTime, 1.2); bus.connect(this.music);
    const verbS = C.createGain(); verbS.gain.value = 0.6; bus.connect(verbS); verbS.connect(this.verbSend);
    const state = { mode, bus, alive: true, step: 0 };
    this._mus = state;
    const club = mode === 'club';
    const bpm = club ? 124 : 78;
    const beat = 60 / bpm;
    // Dm9 - G13 - Cmaj9 - A7b9 jazz loop (city); Am drone for combat
    const chords = club ? [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]] : mode === 'city'
      ? [[50, 57, 60, 64, 65], [43, 53, 57, 59, 64], [48, 55, 59, 62, 64], [45, 55, 58, 61, 64]]
      : [[45, 52, 57, 60], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]];
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
    let next = C.currentTime + 0.1;
    const ep = (m, t, dur, vel) => { // FM electric piano voice
      const car = C.createOscillator(), mod = C.createOscillator(), mg = C.createGain(), g = C.createGain();
      car.frequency.value = midi(m); mod.frequency.value = midi(m) * 14; mg.gain.setValueAtTime(midi(m) * 2.2 * vel, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.5);
      mod.connect(mg); mg.connect(car.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * vel, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const trem = C.createOscillator(); trem.frequency.value = 4.5; const tg = C.createGain(); tg.gain.value = 0.02 * vel; trem.connect(tg); tg.connect(g.gain);
      car.connect(g); g.connect(bus); car.start(t); mod.start(t); trem.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05); trem.stop(t + dur + 0.05);
    };
    const bass = (m, t, dur) => { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(m); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05); };
    const hat = (t, v) => { const n = this._noiseSrc(t, 0.05); const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = C.createGain(); this._env(g, t, 0.001, v, 0.04); n.connect(hp); hp.connect(g); g.connect(bus); };
    const kick = (t, v) => { const o = C.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); const g = C.createGain(); this._env(g, t, 0.002, v, 0.25); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3); };
    const snare = (t, v) => { const n = this._noiseSrc(t, 0.2); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.7; const g = C.createGain(); this._env(g, t, 0.002, v, 0.16); n.connect(bp); bp.connect(g); g.connect(bus); };
    const sched = () => {
      if (!state.alive) return;
      while (next < C.currentTime + 0.6) {
        const s = state.step; const bar = Math.floor(s / 8) % 4; const sub = s % 8; const ch = chords[bar];
        const swing = (sub % 2) && !club ? beat * 0.12 : 0;
        const t = next + swing;
        if (club) { // four-on-the-floor house: pumping pad, offbeat bass, open hats, claps
          if (sub % 2 === 0) kick(t, 0.5);
          if (sub % 2 === 1) { bass(ch[0] - 12 + (sub === 7 ? 12 : 0), t, beat * 0.4); hat(t, 0.11); }
          if (sub === 2 || sub === 6) snare(t, 0.09);
          if (sub % 2 === 1) ch.slice(1).forEach((m) => { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(m); o.detune.value = (Math.random() - 0.5) * 18; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600 + 1800 * (0.5 + 0.5 * Math.sin(state.step * 0.05)), t); const g = C.createGain(); this._env(g, t, 0.02, 0.022, beat * 0.42); o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + beat * 0.5); });
          if (sub === 0 && bar % 2 === 0 && Math.random() < 0.7) ep(ch[3] + 24, t + beat * 0.75, beat, 0.4);
        }
        if (mode === 'city') {
          if (sub === 0) { ch.slice(1).forEach((m, i) => ep(m + 12, t + i * 0.012, beat * 3.5, 0.55 + Math.random() * 0.2)); bass(ch[0] - 12, t, beat * 1.6); }
          if (sub === 3) bass(ch[0] - 12 + 7, t, beat * 0.9);
          if (sub === 5 && Math.random() < 0.6) ep(ch[2 + Math.floor(Math.random() * 3)] + 24, t, beat * 1.2, 0.35);
          if (sub === 6) { ch.slice(2).forEach((m) => ep(m + 12, t, beat * 1.5, 0.3)); bass(ch[0] - 12 + 12, t, beat * 0.8); }
          hat(t, sub % 2 ? 0.05 : 0.08);
          if (sub === 4) snare(t, 0.06);
          if (sub === 0) kick(t, 0.25);
        }
        state.step++; next += beat / 2;
      }
      state.timer = setTimeout(sched, 120);
    };
    sched();
  }

  // City calm <-> action. Called every frame by the game with whether there's heat.
  setAction(on) {
    if (!this.ctx || !this._mus) return;
    const now = this.ctx.currentTime;
    if (on) { this._calmSince = null; if (this._mus.mode === 'city') this.startMusic('rock'); }
    else if (this._mus.mode === 'rock') {
      if (this._calmSince == null) this._calmSince = now;
      if (now - this._calmSince > 7) { this._calmSince = null; this._rockOut(); }
    }
  }

  _rock() {
    const C = this.ctx;
    this.stopMusic(0.5);
    const bus = C.createGain(); bus.gain.value = 1; bus.connect(this.music);
    const verbS = C.createGain(); verbS.gain.value = 0.25; bus.connect(verbS); verbS.connect(this.verbSend);
    const state = { mode: 'rock', bus, alive: true, step: 0 };
    this._mus = state;
    const bpm = 148, e8 = 60 / bpm / 2;
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
    // guitar amp chain: drive -> waveshaper -> cab
    const amp = C.createGain(); amp.gain.value = 2.4;
    const ws = C.createWaveShaper(); const cv = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; cv[i] = Math.tanh(x * 28) * 0.9 + Math.tanh(x * 6) * 0.1; }
    ws.curve = cv; ws.oversample = '4x';
    const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95;
    const mid = C.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1500; mid.gain.value = 4; mid.Q.value = 0.8;
    const sc = C.createBiquadFilter(); sc.type = 'peaking'; sc.frequency.value = 500; sc.gain.value = -4; sc.Q.value = 1;
    const cab = C.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 4300; cab.Q.value = 0.9;
    const gOut = C.createGain(); gOut.gain.value = 0.085;
    amp.connect(ws); ws.connect(hp); hp.connect(mid); mid.connect(sc); sc.connect(cab); cab.connect(gOut);
    // double-tracked: slight delay panned wide
    const pL = C.createStereoPanner(), pR = C.createStereoPanner(), dl = C.createDelay(); pL.pan.value = -0.55; pR.pan.value = 0.55; dl.delayTime.value = 0.017;
    gOut.connect(pL); gOut.connect(dl); dl.connect(pR); pL.connect(bus); pR.connect(bus);
    state.nodes = [amp];
    const chord = (root, t, dur, mute, vel = 1) => {
      const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mute ? 700 : 5200;
      const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * vel, t + 0.004);
      g.gain.setTargetAtTime(mute ? 0.05 * vel : 0.32 * vel, t + 0.01, mute ? 0.04 : 0.6); g.gain.setTargetAtTime(0.0001, t + dur, 0.03);
      lp.connect(g); g.connect(amp);
      for (const iv of [0, 7, 12]) for (const dt of [-7, 6]) {
        const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(root + iv); o.detune.value = dt + (Math.random() - 0.5) * 4;
        o.connect(lp); o.start(t); o.stop(t + dur + 0.2);
      }
    };
    const lead = (m, t, dur) => {
      const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(midi(m - 1), t); o.frequency.exponentialRampToValueAtTime(midi(m), t + 0.03);
      const vib = C.createOscillator(); vib.frequency.value = 5.6; const vg = C.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(midi(m) * 0.012, t + dur * 0.8); vib.connect(vg); vg.connect(o.frequency);
      const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.setTargetAtTime(0.0001, t + dur, 0.05);
      o.connect(g); g.connect(amp); o.start(t); vib.start(t); o.stop(t + dur + 0.3); vib.stop(t + dur + 0.3);
    };
    const bassN = (m, t, dur) => { const o = C.createOscillator(); o.type = 'square'; o.frequency.value = midi(m); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.006); g.gain.setTargetAtTime(0.0001, t + dur * 0.85, 0.03); o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.2); };
    const kick = (t, v) => { const o = C.createOscillator(); o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.09); const g = C.createGain(); this._env(g, t, 0.001, v, 0.3); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35);
      const n = this._noiseSrc(t, 0.012); const ng = C.createGain(); ng.gain.value = v * 0.3; n.connect(ng); ng.connect(bus); };
    const snare = (t, v) => { const n = this._noiseSrc(t, 0.25); const bp = C.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 1200; const g = C.createGain(); this._env(g, t, 0.001, v, 0.2); n.connect(bp); bp.connect(g); g.connect(bus); g.connect(this.verbSend);
      const o = C.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08); const og = C.createGain(); this._env(og, t, 0.001, v * 0.7, 0.1); o.connect(og); og.connect(bus); o.start(t); o.stop(t + 0.2); };
    const hat = (t, v, open) => { const n = this._noiseSrc(t, open ? 0.3 : 0.05); const h = C.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 8000; const g = C.createGain(); this._env(g, t, 0.001, v, open ? 0.25 : 0.035); n.connect(h); h.connect(g); g.connect(bus); };
    const crash = (t, v) => { const n = this._noiseSrc(t, 2.2); const h = C.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 4500; const g = C.createGain(); this._env(g, t, 0.002, v, 1.8); n.connect(h); h.connect(g); g.connect(bus); g.connect(this.verbSend); };
    const tom = (t, f, v) => { const o = C.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.25); const g = C.createGain(); this._env(g, t, 0.002, v, 0.3); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35); };
    state.end = (t) => { chord(40, t, 2.6, false, 1.1); crash(t, 0.5); kick(t, 0.9); bassN(28, t, 2.4); };
    // riff: [root, muted] per eighth; two bars each
    const M = 1, O = 0;
    const A = [[40, M], [40, M], [40, M], [43, O], [40, M], [40, M], [45, O], [40, M], [40, M], [40, M], [40, M], [43, O], [40, M], [46, O], [45, O], [43, O]];
    const B = [[36, O], [36, M], [36, M], [36, O], [38, O], [38, M], [38, M], [38, O], [40, O], [40, M], [40, M], [40, M], [43, O], [43, M], [45, O], [47, O]];
    const song = [A, A, A, B];
    const lick = [76, 74, 76, 79, 76, 74, 71, 74, 71, 69, 67, 69, 64, 67, 69, 71];
    let next = C.currentTime + 0.05;
    // kick-up: one bar of tom fill + pick slide, landing on a crash
    { const t0 = next; const pickN = this._noiseSrc(t0, e8 * 8); const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6; bp.frequency.setValueAtTime(600, t0); bp.frequency.exponentialRampToValueAtTime(5000, t0 + e8 * 8); const pg = C.createGain(); pg.gain.setValueAtTime(0.0001, t0); pg.gain.exponentialRampToValueAtTime(0.25, t0 + e8 * 7.5); pg.gain.linearRampToValueAtTime(0, t0 + e8 * 8); pickN.connect(bp); bp.connect(pg); pg.connect(amp);
      for (let i = 0; i < 8; i++) { const t = t0 + i * e8; if (i < 4) snare(t, 0.15 + i * 0.06); else tom(t, [220, 180, 140, 110][i - 4], 0.5); if (i >= 6) tom(t + e8 / 2, [130, 100][i - 6], 0.5); }
      next += e8 * 8; }
    const sched = () => {
      if (!state.alive) return;
      while (next < C.currentTime + 0.5) {
        const s = state.step, sub = s % 16, part = Math.floor(s / 16) % 4, riff = song[part], [root, mute] = riff[sub], t = next;
        const half = sub % 8;
        chord(root, t, mute ? e8 * 0.9 : e8 * 1.9, mute, mute ? 0.8 : 1);
        bassN(root - 12, t, e8 * 0.95);
        if (half === 0 || half === 3 || half === 5) kick(t, 0.8);
        if (half === 2 || half === 6) snare(t, 0.45);
        hat(t, sub % 2 ? 0.05 : 0.09, half === 7 && part === 3);
        if (sub === 0 && (part === 0 || part === 2)) crash(t, 0.35);
        if (part === 3 && state.leadOn) lead(lick[sub], t, e8 * 0.95);
        if (part === 3 && sub === 15) state.leadOn = Math.random() < 0.6;
        if (part === 3 && sub >= 12) { tom(t, [200, 160, 130, 100][sub - 12], 0.35); }
        state.step++; next += e8;
      }
      state.timer = setTimeout(sched, 100);
    };
    state.leadOn = false;
    sched();
  }

  _rockOut() {
    const m = this._mus; if (!m || m.mode !== 'rock') return;
    m.alive = false; clearTimeout(m.timer); this._mus = null;
    const t = this.ctx.currentTime + 0.05;
    m.end(t);
    m.bus.gain.setTargetAtTime(0, t + 2.4, 0.5); setTimeout(() => m.bus.disconnect(), 6000);
    setTimeout(() => { if (!this._mus) this.startMusic('city'); }, 2200);
  }

  stopMusic(fade = 0.4) {
    if (!this._mus) return; const m = this._mus; m.alive = false; clearTimeout(m.timer);
    m.bus.gain.setTargetAtTime(0, this.ctx.currentTime, fade); setTimeout(() => m.bus.disconnect(), 2500); this._mus = null;
  }
}

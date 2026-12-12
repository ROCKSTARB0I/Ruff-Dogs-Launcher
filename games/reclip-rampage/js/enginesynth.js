// Engine and tyre sound for the street race, synthesised sample by sample in an AudioWorklet.
// Each cylinder firing is a short pressure pulse that rings down the car's exhaust pipes (one per bank),
// then through a muffler. Throttle opens the sound up, lifting off pops on the overrun, the turbo car
// whistles and dumps its blow-off valve, and the tyres squeal from slip. No samples, no oscillator buzz.

const PROC = `
const TAU = Math.PI * 2;
class SVF { // Simper's trapezoidal state-variable filter
  constructor() { this.a = 0; this.b = 0; this.set(1000, 0.7); }
  set(fc, q) { const g = Math.tan(Math.PI * Math.min(fc, sampleRate * 0.45) / sampleRate), k = 1 / q; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1; return v2; }
}
class Pipe { // exhaust pipe: a delay line with a damped, inverted reflection off the open end
  constructor(len) { this.buf = new Float32Array(4096); this.i = 0; this.L = Math.max(8, Math.round(2 * len / 343 * sampleRate)); this.lp = 0; }
  run(x, fb, damp) { const j = (this.i - this.L + 4096) & 4095; this.lp += (this.buf[j] - this.lp) * damp; const y = x - fb * this.lp; this.buf[this.i] = y; this.i = (this.i + 1) & 4095; return y; }
}
class EngineProc extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const c = o.processorOptions || {};
    this.cyl = c.fire || [0, 0.5, 1, 1.5]; // firing points within the 2-revolution cycle
    this.bank = c.bank || this.cyl.map(() => 0);
    this.pipes = (c.pipes || [1.5]).map((l) => new Pipe(l));
    this.fb = c.fb ?? 0.55; this.rasp = c.rasp ?? 0.3; this.turbo = !!c.turbo; this.tone = c.tone ?? 1; this.drive = c.drive ?? 0.28;
    this.amp = this.cyl.map(() => 0.9 + Math.random() * 0.2);   // no two cylinders burn quite the same
    this.age = this.cyl.map(() => 1); this.pk = this.cyl.map(() => 0);
    this.ph = 0; this.rpm = 900; this.load = 0; this.slip = 0; this.speed = 0;
    this.t = { rpm: 900, load: 0, slip: 0, speed: 0 };
    this.muff = new SVF(); this.intake = new SVF(); this.squeal = new SVF(); this.roar = new SVF(); this.bov = new SVF(); this.rasp2 = new SVF();
    this.squeal.set(1200, 9); this.roar.set(260, 0.6); this.bov.set(2600, 0.9); this.intake.set(1100, 1.3);
    this.dcx = 0; this.dcy = 0; this.sqf = 1200; this.sqv = 0; this.sqG = 0; this.boost = 0; this.bovE = 0; this.wph = 0; this.lastLoad = 0; this.pop = 0;
    this.port.onmessage = (e) => Object.assign(this.t, e.data);
    if (c.init) { Object.assign(this.t, c.init); Object.assign(this, c.init); }
  }
  process(_, outputs) {
    const out = outputs[0][0]; if (!out) return true;
    const sr = sampleRate, n = out.length, T = this.t;
    // ease controls toward their targets once per block (about 3 ms)
    this.rpm += (T.rpm - this.rpm) * 0.35; this.load += (T.load - this.load) * 0.3; this.slip += (T.slip - this.slip) * 0.25; this.speed += (T.speed - this.speed) * 0.2;
    const rpm = this.rpm, load = this.load;
    this.muff.set((170 + load * 1500 + rpm * 0.16) * this.tone, 0.85 + load * 0.4);
    this.rasp2.set(900 + rpm * 0.25, 1.1);
    // turbo spools with load and revs, dumps through the blow-off valve when you lift
    if (this.turbo) {
      const want = load * Math.min(1, Math.max(0, (rpm - 2400) / 3200));
      this.boost += (want - this.boost) * (want > this.boost ? 0.012 : 0.06);
      if (this.lastLoad > 0.55 && load < 0.2 && this.boost > 0.35) { this.bovE = this.boost; this.boost *= 0.2; }
    }
    if (this.lastLoad > 0.4 && load < 0.1 && rpm > 3800) this.pop = 0.9; // overrun: pops and crackles for a moment
    this.lastLoad = load;
    const sqTarget = Math.min(0.34, Math.max(0, (this.slip - 2.2) * 0.05));
    const cycle = rpm / 60 / 2 / sr; // fraction of the 2-rev cycle per sample
    const interval = 2 / this.cyl.length * 60 / Math.max(300, rpm); // seconds between firings
    const w = Math.min(interval * 0.3, 0.0013) * sr; // pulse width in samples
    const limiter = rpm > 7250 && load > 0.5;
    for (let s = 0; s < n; s++) {
      const p0 = this.ph; this.ph += cycle; if (this.ph >= 1) this.ph -= 1;
      let ex0 = 0, ex1 = 0, envSum = 0;
      for (let c = 0; c < this.cyl.length; c++) {
        const f = this.cyl[c] / 2;
        const crossed = p0 <= this.ph ? (f > p0 && f <= this.ph) : (f > p0 || f <= this.ph);
        if (crossed) {
          let a = (0.4 + load * 0.6) * this.amp[c] * (0.94 + Math.random() * 0.12);
          if (limiter && Math.random() < 0.55) a = 0.05;                      // rev limiter cuts fuel
          if (this.pop > 0.05 && load < 0.1 && Math.random() < 0.12) a = 1.6 + Math.random(); // unburnt fuel goes bang
          this.pk[c] = a; this.age[c] = 0;
        }
        const t = this.age[c];
        if (t < w * 6) {
          const pulse = t < w ? Math.sin(Math.PI * t / w) : 0;
          const tail = Math.exp(-t / (w * 0.9)) * (Math.random() * 2 - 1) * (0.25 + load * 0.35);
          const v = this.pk[c] * (pulse + tail);
          if (this.bank[c]) ex1 += v; else ex0 += v;
          envSum += this.pk[c] * Math.exp(-t / w);
          this.age[c] = t + 1;
        }
      }
      let y = this.pipes[0].run(ex0, this.fb, 0.35);
      if (this.pipes[1]) y += this.pipes[1].run(ex1, this.fb, 0.3); else y += ex1;
      let eng = this.muff.run(y) * 0.9;
      this.rasp2.run(y); eng += this.rasp2.bp * this.rasp * (0.3 + load * 0.7);
      const nz = Math.random() * 2 - 1;
      this.intake.run(nz * envSum); eng += this.intake.bp * (0.04 + load * 0.16);
      if (this.turbo) {
        this.wph += (2600 + this.boost * 5200) / sr; if (this.wph > 1) this.wph -= 1;
        eng += Math.sin(this.wph * TAU) * this.boost * this.boost * 0.035;
        if (this.bovE > 0.002) { this.bov.run(nz); eng += this.bov.bp * this.bovE * 0.5; this.bovE *= 0.99985; }
      }
      // DC blocker, then a soft clip so pops can't spike
      const dc = eng - this.dcx + 0.996 * this.dcy; this.dcx = eng; this.dcy = dc;
      let o = Math.tanh(dc * this.drive) * 0.75;
      // tyres: a narrow screech that wanders in pitch, and road roar that grows with speed
      this.sqG += (sqTarget - this.sqG) * 0.0012;
      if ((s & 31) === 0) { this.sqv += (Math.random() - 0.5) * 40 - (this.sqf - 1150) * 0.02; this.sqf += this.sqv * 0.1; this.sqf = Math.max(800, Math.min(1700, this.sqf)); this.squeal.set(this.sqf, 9); }
      if (this.sqG > 0.0005) { this.squeal.run(nz); o += this.squeal.bp * this.sqG * (0.8 + 0.2 * Math.sin(this.ph * 40)); }
      this.roar.run(nz); o += this.roar.lp * Math.min(0.09, this.speed * 0.0022);
      out[s] = o;
    }
    this.pop *= 0.985; this.bovE = this.bovE < 0.002 ? 0 : this.bovE;
    for (let ch = 1; ch < outputs[0].length; ch++) outputs[0][ch].set(out);
    return true;
  }
}
registerProcessor('reclip-engine', EngineProc);
`;

const loaded = new WeakMap();
export function loadEngineWorklet(ctx) {
  if (!loaded.has(ctx)) {
    const url = URL.createObjectURL(new Blob([PROC], { type: 'application/javascript' }));
    loaded.set(ctx, ctx.audioWorklet.addModule(url).then(() => true, (e) => { console.warn('engine worklet', e); return false; }));
  }
  return loaded.get(ctx);
}

// engine layouts. fire = firing points across the 2-rev cycle (0..2); bank = which exhaust pipe.
export const ENGINES = {
  i4turbo: { fire: [0, 0.5, 1, 1.5], bank: [0, 0, 0, 0], pipes: [1.9], fb: 0.5, rasp: 0.42, turbo: true, tone: 1.1 },
  // cross-plane V8, firing order 1-8-4-3-6-5-7-2: the uneven beat per bank is the burble
  v8: { fire: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75], bank: [0, 1, 1, 0, 1, 0, 0, 1], pipes: [1.6, 1.85], fb: 0.6, rasp: 0.22, tone: 0.8 },
  i6: { fire: [0, 1 / 3, 2 / 3, 1, 4 / 3, 5 / 3], bank: [0, 0, 0, 1, 1, 1], pipes: [1.4, 1.45], fb: 0.45, rasp: 0.5, tone: 1.25 },
  v6: { fire: [0, 0.33, 0.67, 1.0, 1.33, 1.67].map((f, i) => f + (i % 2 ? 0.04 : 0)), bank: [0, 1, 0, 1, 0, 1], pipes: [1.5, 1.7], fb: 0.55, rasp: 0.35, tone: 1.0 },
};

// one car's voice: worklet -> distance lowpass -> pan -> volume -> sfx (+ a send into the car-park reverb)
export class EngineVoice {
  constructor(audio, layout, base = 0.5) {
    this.a = audio; this.base = base; this.ok = !!audio?.ctx; this.node = null; this.dead = false;
    if (!this.ok) return;
    const C = audio.ctx;
    this.air = C.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 9000; this.air.Q.value = 0.5;
    this.pan = C.createStereoPanner(); this.out = C.createGain(); this.out.gain.value = 0;
    this.air.connect(this.pan); this.pan.connect(this.out); this.out.connect(audio.sfx);
    const send = C.createGain(); send.gain.value = 0.22; this.out.connect(send); send.connect(audio.verbSend);
    loadEngineWorklet(C).then((ok) => {
      if (!ok || this.dead) return;
      this.node = new AudioWorkletNode(C, 'reclip-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: ENGINES[layout] || ENGINES.i4turbo });
      this.node.connect(this.air);
    });
  }
  set(rpm, load, slip, speed, x, z, listener) {
    if (!this.ok) return; const t = this.a.ctx.currentTime;
    this.node?.port.postMessage({ rpm, load, slip, speed });
    let att = 1, pan = 0, cut = 9000;
    if (listener) { const dx = x - listener.x, dz = z - listener.z, d = Math.hypot(dx, dz); att = 1 / (1 + d * d * 0.005); pan = Math.max(-1, Math.min(1, dx / 22)) * 0.8; cut = 9000 / (1 + d * 0.06); }
    this.pan.pan.setTargetAtTime(pan, t, 0.05); this.out.gain.setTargetAtTime(att * this.base, t, 0.05); this.air.frequency.setTargetAtTime(Math.max(700, cut), t, 0.08);
  }
  stop() {
    this.dead = true; if (!this.ok) return; const t = this.a.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.1);
    setTimeout(() => { try { this.node?.disconnect(); this.out.disconnect(); } catch (e) {} }, 500);
  }
}

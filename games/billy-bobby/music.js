/* Billy Bobby music: little arranged songs (melody, chords, bass, arps, soft drums),
   played on synthesized music box / kalimba / e-piano / flute. All original.
   The same songs come back later in the week... not quite right. */
(() => {
  let AC = null, out = null, lp = null, NOISE = null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) };
  const QUAL = [['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['7', [0, 4, 7, 10]], ['m', [0, 3, 7]], ['', [0, 4, 7]]];
  function chord(sym) {
    const m = /^([A-G][#b]?)(.*)$/.exec(sym), r = (NOTE[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0) + 12) % 12;
    const iv = QUAL.find(([q]) => q === m[2])[1];
    return { root: r, tones: iv.map(i => r + i), iv };
  }
  // voice a chord into the warm middle of the keyboard
  const voice = (ch, lo = 55) => ch.tones.map(p => { let n = lo + ((p - lo) % 12 + 12) % 12; return n }).sort((a, b) => a - b);

  /* ---------- instruments ---------- */
  function env(g, t, a, peak, dec, hold = 0) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); if (hold) g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + dec) }
  function osc(type, f, t, end, det = 0) { const o = AC.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(t); o.stop(end); return o }
  function partials(f, t, v, det, list, dec) {
    for (const [r, a, d] of list) { const g = AC.createGain(); env(g, t, .003, v * a, dec * d); osc('sine', f * r, t, t + dec * d + .1, det).connect(g).connect(out) }
  }
  function noise(t, dur, type, freq, q, v) {
    const s = AC.createBufferSource(); s.buffer = NOISE; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = AC.createGain(); env(g, t, .002, v, dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  const INST = {
    musicbox: (f, t, v, det) => partials(f, t, v, det, [[1, 1, 1], [2, .28, .6], [4.2, .12, .25], [6.8, .05, .12]], 2.2),
    glock: (f, t, v, det) => partials(f, t, v, det, [[1, 1, 1], [2.76, .35, .5], [5.4, .12, .25]], 1.3),
    kalimba: (f, t, v, det) => { partials(f, t, v, det, [[1, 1, 1], [5.9, .18, .12], [2, .1, .4]], .9) },
    epiano: (f, t, v, det, dur) => {
      const c = osc('sine', f, t, t + 2, det), m = osc('sine', f, t, t + 2, det), mg = AC.createGain();
      mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + .5); m.connect(mg).connect(c.frequency);
      const g = AC.createGain(); env(g, t, .006, v, 1.6, Math.min(dur, .3)); c.connect(g).connect(out);
    },
    pad: (f, t, v, det, dur) => {
      const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1500; const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .35); g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + .7);
      for (const d of [-8, 7]) osc('triangle', f, t, t + dur + .8, det + d).connect(fl); fl.connect(g).connect(out);
    },
    flute: (f, t, v, det, dur) => {
      const o = osc('sine', f, t, t + dur + .3, det), o2 = osc('triangle', f * 2, t, t + dur + .3, det), g2 = AC.createGain(); g2.gain.value = .12; o2.connect(g2);
      const lfo = osc('sine', 5.2, t, t + dur + .3), lg = AC.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + .25); lfo.connect(lg).connect(o.frequency);
      const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v * .85, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + .15);
      o.connect(g); g2.connect(g); g.connect(out); noise(t, .06, 'bandpass', 3000, 1, v * .25);
    },
    pluck: (f, t, v, det) => {
      const o = osc('triangle', f, t, t + .5, det), fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 8, t); fl.frequency.exponentialRampToValueAtTime(f * 1.2, t + .2);
      const g = AC.createGain(); env(g, t, .003, v, .32); o.connect(fl).connect(g).connect(out);
    },
    bass: (f, t, v, det, dur) => {
      const o = osc('sine', f, t, t + dur + .3, det), o2 = osc('triangle', f, t, t + dur + .3, det), g2 = AC.createGain(); g2.gain.value = .35; o2.connect(g2);
      const g = AC.createGain(); env(g, t, .008, v, Math.max(.2, dur * .9), .05); o.connect(g); g2.connect(g); g.connect(out);
    },
    kick: (t, v) => { const o = osc('sine', 120, t, t + .3); o.frequency.exponentialRampToValueAtTime(42, t + .14); const g = AC.createGain(); env(g, t, .003, v, .22); o.connect(g).connect(out) },
    heart: (t, v) => { INST.kick(t, v); INST.kick(t + .16, v * .7) },
    snare: (t, v) => noise(t, .14, 'bandpass', 2400, .8, v),
    hat: (t, v) => noise(t, .035, 'highpass', 7500, .7, v),
    shaker: (t, v) => noise(t, .06, 'bandpass', 6200, 1.2, v),
  };

  /* ---------- the songs ---------- */
  // melody bars: tokens are notes, '-' holds, '.' rests. chords: one per bar.
  const T = {
    title: { bpm: 90, beats: 4, key: 5, lead: 'musicbox', lv: .1,
      A: { ch: 'F Dm Bb C F Am Bb C', mel: ['A5 - - - C6 - A5 -', 'F5 - - - A5 - F5 -', 'D5 - F5 - Bb5 - A5 G5', 'G5 - - - - - . .', 'A5 - - - C6 - F6 -', 'E6 - - D6 C6 - A5 -', 'Bb5 - A5 - G5 - F5 -', 'G5 - - - E5 - - -'] },
      B: { ch: 'Bb C Am Dm Gm C F F', mel: ['F5 - - - D6 - C6 -', 'C6 - Bb5 - A5 - G5 -', 'A5 - - - E6 - C6 -', 'D6 - - - - - . .', 'Bb5 - - A5 G5 - D5 -', 'E5 - G5 - Bb5 - A5 G5', 'F5 - - - - - - -', '. . . . . . . .'] },
      pad: true, bass: 'R.......F.......', arp: { inst: 'glock', p: '0...2...1...3...', v: .035, from: 1 }, drums: null },
    friends: { bpm: 116, beats: 4, key: 0, lead: 'kalimba', lv: .13,
      A: { ch: 'C Am F G C Am Dm7 G7', mel: ['E5 - G5 - C6 - B5 A5', 'G5 - E5 - . . C5 D5', 'E5 - F5 - A5 - G5 F5', 'E5 - D5 - - - . .', 'E5 - G5 - C6 - D6 C6', 'B5 - A5 - . A5 G5 E5', 'F5 - A5 - G5 - F5 D5', 'B4 - C5 - D5 - G4 .'] },
      B: { ch: 'F G Em Am Dm G C C', mel: ['A5 - - C6 A5 - G5 -', 'G5 - - B5 G5 - D5 -', 'E5 - G5 - B5 - G5 -', 'A5 - - - . . G5 A5', 'F5 - E5 - D5 - F5 -', 'E5 - D5 - B4 - D5 -', 'C5 - - - - - . .', '. . . . G4 A4 B4 D5'] },
      comp: { inst: 'epiano', p: '..x...x...x...x.', v: .035 }, bass: 'R.....R.F...R...', arp: { inst: 'glock', p: '0.1.2.1.3.2.1.2.', v: .028, from: 1, sec: 'B' },
      drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.' } },
    shopping: { bpm: 108, beats: 4, key: 7, swing: .22, lead: 'flute', lv: .085,
      A: { ch: 'Gmaj7 Em7 Am7 D7 Gmaj7 Em7 Am7 D7', mel: ['B5 - D6 - . B5 A5 G5', 'E5 - G5 - B5 - . .', 'C6 - B5 - A5 - G5 E5', 'F#5 - - - D5 - . .', 'B5 - D6 - . G6 F#6 E6', 'D6 - B5 - G5 - E5 -', 'A5 - C6 - B5 - A5 F#5', 'G5 - - - . . . .'] },
      B: { ch: 'Cmaj7 Bm7 Am7 D7 Cmaj7 Bm7 A7 D7', mel: ['E6 - - D6 C6 - B5 -', 'D6 - - C6 B5 - A5 -', 'C6 - - B5 A5 - G5 -', 'F#5 - A5 - D6 - - -', 'E6 - G6 - E6 - C6 -', 'D6 - F#6 - D6 - B5 -', 'G5 - B5 - E6 - D6 C#6', 'D6 - - - . . . .'] },
      comp: { inst: 'epiano', p: 'x.....x...x.....', v: .04 }, bass: 'R.....F.R...O.F.', drums: { kick: 'x.......x.......', shaker: 'x.xxx.xxx.xxx.xx', snare: '.......x......x.' } },
    garden: { bpm: 100, beats: 3, key: 2, lead: 'kalimba', lv: .13,
      A: { ch: 'D D G A Bm G Em A', mel: ['F#5 - A5 - D6 -', 'C#6 - B5 - A5 -', 'B5 - - - G5 -', 'A5 - - - - -', 'F#5 - B5 - D6 -', 'D6 - C#6 - B5 -', 'G5 - B5 - E5 -', 'E5 - - - . .'] },
      B: { ch: 'G A F#m Bm G A D D', mel: ['B5 - - - D6 -', 'C#6 - - - E6 -', 'A5 - - - C#6 -', 'D6 - - - B5 -', 'G5 - B5 - D6 -', 'E6 - D6 - C#6 -', 'D6 - - - - -', '. . . . . .'] },
      pad: true, bass: 'R.......F...', arp: { inst: 'musicbox', p: '0.1.2.3.2.1.', v: .03 }, drums: { shaker: '..x...x...x.', kick: 'x...........' } },
    lullaby: { bpm: 72, beats: 3, key: 9, lead: 'musicbox', lv: .1,
      A: { ch: 'A F#m D E A C#m D E', mel: ['E5 - C#5 - E5 -', 'F#5 - - - E5 -', 'D5 - F#5 - A5 -', 'G#5 - - - E5 -', 'E5 - A5 - C#6 -', 'B5 - G#5 - E5 -', 'F#5 - E5 - D5 -', 'E5 - - - - -'] },
      B: { ch: 'D E C#m F#m D E A A', mel: ['A5 - - - F#5 -', 'G#5 - - - E5 -', 'E5 - G#5 - B5 -', 'A5 - - - - -', 'F#5 - A5 - D6 -', 'C#6 - B5 - G#5 -', 'A5 - - - - -', '. . . . . .'] },
      pad: true, bass: 'R...........', arp: { inst: 'glock', p: '....1...2...', v: .02 }, drums: null },
    rules: { bpm: 96, beats: 3, key: 4, minor: true, lead: 'musicbox', lv: .1,
      A: { ch: 'Em Am D G C Am B7 Em', mel: ['B5 - - - E5 -', 'C6 - - - A5 -', 'F#5 - A5 - D6 -', 'B5 - - - G5 -', 'E5 - G5 - C6 -', 'B5 - A5 - E5 -', 'D#5 - F#5 - B5 -', 'E5 - - - - -'] },
      B: { ch: 'C D Bm Em Am D B7 B7', mel: ['G5 - - - E5 -', 'F#5 - - - D5 -', 'D5 - F#5 - B5 -', 'G5 - - - - -', 'A5 - C6 - E6 -', 'D6 - C6 - A5 -', 'F#5 - D#5 - F#5 -', 'B5 - - - - -'] },
      pad: true, bass: 'R...F...F...', comp: { inst: 'pluck', p: '....x...x...', v: .045 }, drums: null },
    seek: { bpm: 136, beats: 4, key: 2, lead: 'pluck', lv: .12,
      A: { ch: 'D Bm G A D Bm G A', mel: ['D5 . F#5 . A5 . F#5 .', 'B5 . . A5 F#5 . D5 .', 'B4 . D5 . G5 . B5 .', 'A5 . G5 . F#5 . E5 .', 'D5 . F#5 . A5 . D6 .', 'C#6 . B5 . . F#5 B5 .', 'G5 . B5 . E6 . D6 .', 'A5 . . . . . . .'] },
      B: { ch: 'G A F#m Bm Em A D D', mel: ['B5 B5 . A5 G5 . B5 .', 'C#6 C#6 . B5 A5 . C#6 .', 'A5 . C#6 . F#6 . E6 .', 'D6 . . . B5 . . .', 'G5 . B5 . E6 . D6 .', 'C#6 . A5 . E5 . G5 .', 'F#5 . A5 . D6 . A5 .', 'D5 . . . . . . .'] },
      bass: 'R...F...R...F...', arp: { inst: 'glock', p: '0.......2.......', v: .03 }, drums: { kick: 'x...x...x...x...', hat: '..x...x...x...x.' } },
  };
  // pre-parse
  for (const tr of Object.values(T)) for (const s of ['A', 'B']) {
    const sec = tr[s]; sec.chords = sec.ch.split(' ').map(chord);
    sec.notes = sec.mel.map(bar => { const tk = bar.trim().split(/\s+/), L = tr.beats * 4 / tk.length, ev = [];
      tk.forEach((x, i) => { if (x === '-' && ev.length && ev[ev.length - 1].open) ev[ev.length - 1].len += L; else if (x === '.' || x === '-') { if (ev.length) ev[ev.length - 1].open = false } else ev.push({ at: i * L, len: L, m: midi(x), open: true }) });
      return ev; });
  }

  /* ---------- player ---------- */
  const P = { tr: null, name: '', c: 0, bar: 0, tick: 0, next: 0, iv: null, pass: 0, sec: 'A', silent: 0 };
  const FORM = ['A', 'A', 'B', 'A', 'B', 'B'];
  function minorize(m, key) { const d = ((m - key) % 12 + 12) % 12; return d === 4 || d === 9 || d === 11 ? m - 1 : m }
  function play(name, c = 0) {
    if (!AC) return;
    if (P.name === name && P.iv) return setC(c);
    stop(); P.tr = T[name]; if (!P.tr) return; P.name = name; P.bar = 0; P.tick = 0; P.pass = 0; P.next = AC.currentTime + .1; P.silent = 0; setC(c);
    P.iv = setInterval(sched, 25);
  }
  function setC(c) { P.c = c; if (lp) lp.frequency.setTargetAtTime(c < .45 ? 14000 : 9000 - c * 7800, AC.currentTime, .6) }
  function stop() { clearInterval(P.iv); P.iv = null; P.name = '' }
  function sched() {
    const tr = P.tr, c = P.c, tpb = tr.beats * 4;
    while (P.next < AC.currentTime + .14) {
      const bi = P.bar % 8;
      const sec = tr[FORM[(P.bar >> 3) % FORM.length]], ch = sec.chords[bi], tk = P.tick;
      let dur = 60 / tr.bpm / 4 * (1 + (c > .45 ? c * .45 + Math.sin(P.bar * 1.7 + tk) * c * .08 : 0));
      let t = P.next; if (tr.swing && tk % 4 === 2) t += dur * tr.swing;
      const wrong = c >= .45, det = () => wrong ? (Math.random() - .5) * c * 60 : 0;
      const fix = m => wrong && !tr.minor ? minorize(m, tr.key) : m;
      const first = P.bar < 8;
      if (P.silent > 0) P.silent--;
      else {
        if (wrong && tk === 0 && Math.random() < (c - .4) * .5) P.silent = tpb * (1 + (Math.random() * 2 | 0));
        // melody
        for (const n of sec.notes[bi]) if (n.at === tk && !(wrong && Math.random() < c * .2)) {
          let m = fix(n.m); if (c > .85) m -= 12; if (wrong && Math.random() < c * .12) m += [1, -1, 6][Math.random() * 3 | 0];
          INST[tr.lead](hz(m), t, tr.lv * (1 - c * .3), det(), n.len * dur);
          if (c > .7 && Math.random() < .4) INST.pad(hz(m - 13), t, .02, 0, n.len * dur);
        }
        const tones = voice(ch).map(fix);
        // pad: whole bar
        if (tr.pad && tk === 0) for (const m of tones.slice(0, 3)) INST.pad(hz(m), t, .022, det(), tpb * dur * .95);
        // comp
        if (tr.comp && tr.comp.p[tk] === 'x' && c < .9) for (const m of tones) INST[tr.comp.inst](hz(m), t, tr.comp.v, det(), dur * 2);
        // arp (comes in after the first time through)
        const A = tr.arp; if (A && !first && (!A.sec || sec === tr[A.sec]) && /\d/.test(A.p[tk])) { const m = tones[+A.p[tk] % tones.length] + 12; INST[A.inst](hz(m), t, A.v, det(), dur * 2) }
        // bass
        const b = tr.bass && tr.bass[tk]; if (b && b !== '.' && c < .95) { const r = 36 + ((ch.root - 36) % 12 + 12) % 12 + (ch.root < 4 ? 12 : 0); const m = fix(b === 'R' ? r : b === 'F' ? r + 7 : r + 12); INST.bass(hz(m), t, .1 * (1 - c * .3), det(), dur * 3) }
        // drums (not on the first pass, gone when things go wrong)
        const D = tr.drums; if (D && !first && c < .45) { if (D.kick && D.kick[tk] === 'x') INST.kick(t, .32); if (D.snare && D.snare[tk] === 'x') INST.snare(t, .07); if (D.hat && D.hat[tk] === 'x') INST.hat(t, .035); if (D.shaker && D.shaker[tk] === 'x') INST.shaker(t, .03) }
        if (c >= .6 && tk === 0 && P.bar % 2 === 0) INST.heart(t, .3);
      }
      P.next += dur; P.tick++;
      if (P.tick >= tpb) { P.tick = 0; P.bar++ }
    }
  }
  function init(ac, dest) {
    AC = ac; lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 14000;
    out = AC.createGain(); out.gain.value = .9; out.connect(lp); lp.connect(dest);
    NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function duck(v, s = .4) { if (out) out.gain.setTargetAtTime(v, AC.currentTime, s) }
  window.Music = { init, play, stop, setC, duck, get name() { return P.name }, get c() { return P.c }, tracks: Object.keys(T), INST };
})();

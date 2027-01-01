// Voice for calls: microphone -> Opus -> the Ruff Dogs server -> your friends. Nothing is recorded.
// Sound goes through the server instead of straight between players, so it works on every home internet connection
// and nobody's IP address is shown to anyone.
'use strict';
const Voice = (() => {
  const RATE = 48000, V = { on: false, muted: false, send: null, onLevel: () => {} };
  let ctx, stream, src, mic, enc, run = 0, ts = 0, quietFor = 99;
  const ears = {};                       // lowercase name -> { dec, node, gain, ts }
  const volumes = () => store.get('rd_voice_vol', {});
  const loud = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); };

  async function openMic() {
    const id = store.get('rd_mic', '');
    const want = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    try { return await navigator.mediaDevices.getUserMedia({ audio: id ? { ...want, deviceId: { exact: id } } : want }); }
    catch (e) { if (!id) throw e; store.del('rd_mic'); return navigator.mediaDevices.getUserMedia({ audio: want }); }   // that mic was unplugged
  }
  function plugMic(s) {
    if (src) src.disconnect();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = s; src = ctx.createMediaStreamSource(s); src.connect(mic);
  }
  function onPiece(x) {
    if (!enc || enc.state !== 'configured') return;
    const l = V.muted ? 0 : loud(x);
    quietFor = l > 0.006 ? 0 : quietFor + 1;
    V.onLevel('', l);
    if (V.muted || quietFor > 20) return;                         // nothing is sent while you're muted or silent
    const d = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: x.length, numberOfChannels: 1, timestamp: ts, data: x });
    ts += 20000; enc.encode(d); d.close();
  }
  function ear(name) {
    const k = name.toLowerCase(); if (ears[k]) return ears[k];
    const e = ears[k] = { ts: 0 };
    e.node = new AudioWorkletNode(ctx, 'rd-ear', { numberOfInputs: 0, outputChannelCount: [1] });
    e.gain = ctx.createGain(); e.gain.gain.value = volumes()[k] ?? 1;
    e.node.connect(e.gain).connect(ctx.destination);
    e.open = () => {
      e.dec = new AudioDecoder({
        output: (a) => { const x = new Float32Array(a.numberOfFrames); a.copyTo(x, { planeIndex: 0, format: 'f32-planar' }); a.close(); V.onLevel(k, loud(x)); e.node.port.postMessage(x, [x.buffer]); },
        error: () => { if (ears[k] === e) e.open(); },            // one damaged packet shouldn't end somebody's sound
      });
      e.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
    };
    e.open(); return e;
  }
  function drop(k) {
    const e = ears[k]; if (!e) return; delete ears[k];
    e.node.port.postMessage('stop'); e.node.disconnect(); e.gain.disconnect();
    if (e.dec.state !== 'closed') e.dec.close();
  }
  return Object.assign(V, {
    supported: () => !!(navigator.mediaDevices && window.AudioEncoder && window.AudioDecoder && window.AudioWorkletNode),
    async start(send) {
      if (V.on) return;
      if (!V.supported()) throw new Error("This launcher can't do voice chat. Update it and try again.");
      const mine = ++run; V.on = true; V.muted = false; V.send = send; quietFor = 99;
      try {
        ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' });
        const c = ctx; await c.audioWorklet.addModule('voice-worklet.js'); c.resume();
        if (mine !== run) return;
        // you can hear friends even if the microphone turns out to be missing or blocked
        enc = new AudioEncoder({ output: (p) => { const b = new Uint8Array(p.byteLength); p.copyTo(b); if (V.on && V.send) V.send(b); }, error: (e) => console.warn('voice', e) });
        enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 24000, opus: { application: 'voip', frameDuration: 20000 } });
        mic = new AudioWorkletNode(ctx, 'rd-mic', { numberOfOutputs: 0 }); mic.port.onmessage = (e) => onPiece(e.data);
        V.ready = true;
      } catch (e) { if (mine === run) V.stop(); throw e; }
      let s;
      try { s = await openMic(); }
      catch (e) { throw Object.assign(new Error(e.name === 'NotFoundError' ? 'No microphone found. You can still listen.' : 'Your microphone is blocked. You can still listen. Check Windows Settings, Privacy, Microphone.'), { listening: true }); }
      if (mine !== run) { s.getTracks().forEach((t) => t.stop()); return; }   // hung up while the microphone was opening
      plugMic(s);
    },
    stop() {
      run++; V.on = V.ready = false; V.send = null;
      Object.keys(ears).forEach(drop);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (enc && enc.state !== 'closed') enc.close();
      if (ctx) ctx.close().catch(() => {});
      ctx = stream = src = mic = enc = null;
    },
    hear(packet) {                                                  // [name length][name][Opus sound]
      if (!V.ready) return;
      const n = packet[0], e = ear(new TextDecoder().decode(packet.subarray(1, 1 + n)));
      if (e.dec.decodeQueueSize > 20) return;
      try { e.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: e.ts, data: packet.subarray(1 + n) })); e.ts += 20000; } catch { if (e.dec.state === 'closed') e.open(); }
    },
    keep(names) { const k = names.map((n) => n.toLowerCase()); Object.keys(ears).forEach((x) => k.includes(x) || drop(x)); },
    volume(name, v) {
      const k = name.toLowerCase(), all = volumes();
      if (v === undefined) return all[k] ?? 1;
      all[k] = v; store.set('rd_voice_vol', all); if (ears[k]) ears[k].gain.gain.value = v;
    },
    mics: async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications'),
    async useMic(id) { const mine = run; if (id) store.set('rd_mic', id); else store.del('rd_mic'); if (!V.ready) return; const s = await openMic(); if (mine === run) plugMic(s); else s.getTracks().forEach((t) => t.stop()); },
    // little sounds: ringing, messages, joining
    beep(notes, vol = 0.07) {
      try {
        const a = V.fx || (V.fx = new AudioContext()); a.resume();
        notes.forEach(([f, at, len]) => {
          const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
          o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
          o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.02);
        });
      } catch {}
    },
  });
})();

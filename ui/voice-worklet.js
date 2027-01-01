// Runs on the audio thread. "rd-mic" cuts the microphone into 20 ms pieces; "rd-ear" plays one friend's voice and
// keeps a small cushion of sound so a bumpy connection doesn't crackle.
registerProcessor('rd-mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(960); this.n = 0; }
  process(inputs) {
    const x = inputs[0][0];
    if (x) for (let i = 0; i < x.length; i++) {
      this.buf[this.n++] = x[i];
      if (this.n === 960) { this.port.postMessage(this.buf, [this.buf.buffer]); this.buf = new Float32Array(960); this.n = 0; }
    }
    return true;
  }
});
registerProcessor('rd-ear', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.q = []; this.have = 0; this.at = 0; this.going = false; this.stop = false; this.wait = 0;
    this.port.onmessage = (e) => {
      if (e.data === 'stop') { this.stop = true; return; }
      this.q.push(e.data); this.have += e.data.length;
      while (this.have > 19200) { this.have -= this.q[0].length - this.at; this.q.shift(); this.at = 0; }   // over 0.4 s behind: catch up
    };
  }
  process(_, outputs) {
    const out = outputs[0][0];
    // start once 80 ms is waiting, or when a very short sound has been waiting that long
    if (!this.going && this.have) { this.wait += out.length; if (this.have >= 3840 || this.wait >= 3840) this.going = true; }
    if (this.going) for (let i = 0; i < out.length; i++) {
      if (!this.q.length) { this.going = false; this.wait = 0; break; }
      out[i] = this.q[0][this.at++]; this.have--;
      if (this.at >= this.q[0].length) { this.q.shift(); this.at = 0; }
    }
    return !this.stop;
  }
});

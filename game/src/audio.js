// All sound is synthesised with WebAudio — no files, no network.
// The engine is a detuned saw pair through a low-pass; wind is filtered noise.

export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two saws a few cents apart + a sub sine for the putter.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscB.detune.value = 9;
    const gB = ctx.createGain(); gB.gain.value = 0.35;
    this.oscA.connect(lp); this.oscB.connect(gB); gB.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // Wind: looping noise through a band-pass that opens with speed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    this.noiseBuf = buf;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    src.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master); src.start();
  }

  /** Called every frame with the flight state. */
  update(s) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const flying = s.mode === 'flying' || s.mode === 'ready';
    const rpm = 46 + s.throttle * 74 + s.speed * 0.12;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.05 + s.throttle * 0.075, t, 0.1);
    this.windFilter.frequency.setTargetAtTime(320 + s.speed * 9, t, 0.15);
    this.windGain.gain.setTargetAtTime(this.muted || !flying ? 0 : Math.min(0.16, s.speed * 0.0016), t, 0.15);
  }

  blip(freq, dur = 0.16, type = 'sine', vol = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  noiseBurst(dur, freq, vol) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  play(event) {
    switch (event) {
      case 'ring': this.blip(880, 0.18); this.blip(1318, 0.26, 'sine', 0.14, 0.09); break;
      case 'success': [660, 880, 1108].forEach((f, i) => this.blip(f, 0.22, 'triangle', 0.16, i * 0.1)); break;
      case 'fanfare': [523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.4, 'triangle', 0.18, i * 0.14)); break;
      case 'drop': this.noiseBurst(0.5, 900, 0.12); break;
      case 'splash': this.noiseBurst(0.7, 1400, 0.2); break;
      case 'douse': this.noiseBurst(1.1, 1800, 0.24); this.blip(784, 0.3, 'triangle', 0.15, 0.15); break;
      case 'scoop': this.noiseBurst(0.25, 1100, 0.1); break;
      case 'stall': this.blip(196, 0.14, 'square', 0.07); break;
      case 'thud': this.noiseBurst(0.3, 220, 0.3); break;
      case 'crash': this.noiseBurst(1.2, 320, 0.42); this.blip(82, 0.9, 'sawtooth', 0.2); break;
      default: break;
    }
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }
}

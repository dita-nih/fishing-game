// Procedural WebAudio sounds for Tideledger: no audio files, every cue is
// synthesised. All entry points are safe before the first user gesture.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambienceOn = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    return true;
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.1, freq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  cast() { this.noise(0.25, 0.06, 2400); this.tone(520, 0.18, 'sine', 0.05, 180); }
  splash() { this.noise(0.3, 0.14, 700); this.tone(220, 0.2, 'sine', 0.06, 90); }
  bite() { this.tone(880, 0.09, 'square', 0.07); this.tone(1175, 0.12, 'square', 0.07, null, 0.09); }
  hook() { this.tone(330, 0.12, 'triangle', 0.12, 660); }
  reelTick() { this.tone(1400, 0.03, 'square', 0.025); }
  snap() { this.noise(0.12, 0.16, 3200); this.tone(180, 0.25, 'sawtooth', 0.08, 60); }
  escape() { this.tone(392, 0.2, 'sine', 0.08, 196); }
  catchJingle(rare) {
    const base = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784];
    base.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.1, null, i * 0.09));
  }
  coin() { this.tone(1568, 0.08, 'square', 0.06); this.tone(2093, 0.14, 'square', 0.06, null, 0.07); }
  buy() { this.coin(); this.tone(784, 0.16, 'triangle', 0.09, null, 0.12); }
  denied() { this.tone(160, 0.18, 'square', 0.07, 110); }
  click() { this.tone(700, 0.05, 'triangle', 0.05); }
  dayEnd() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.08, null, i * 0.13)); }

  startAmbience() {
    if (this.ambienceOn || !this.ensure()) return;
    this.ambienceOn = true;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.sin(i * 78.233) * 0.5;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.4;
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = this.muted ? 0 : 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(); lfo.start();
    this.ambGain = g;
  }

  syncMute() { if (this.ambGain) this.ambGain.gain.value = this.muted ? 0 : 0.05; }
}

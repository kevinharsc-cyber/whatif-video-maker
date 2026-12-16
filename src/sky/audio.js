// SKY CLIMB – Töne werden live erzeugt (keine Audiodateien): Schritte, Sprung, Landung, Wind, Gipfel-Fanfare.
export class Sfx {
  constructor() { this.ctx = null; this.on = true; this.wind = null; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.on ? 0.8 : 0;
    this.master.connect(this.ctx.destination);
    // Rauschen als Grundlage für Wind/Schritte
    const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6;
    const g = this.ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    this.wind = { f, g };
  }

  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? 0.8 : 0; }

  burst({ freq = 800, q = 1, dur = 0.12, vol = 0.3, type = 'bandpass', sweep = 1 }) {
    const c = this.ctx; if (!c || !this.on) return;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), c.currentTime + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(c.currentTime, Math.random()); s.stop(c.currentTime + dur + 0.02);
  }
  tone(freq, dur, vol = 0.2, type = 'sine', at = 0, slide = 1) {
    const c = this.ctx; if (!c || !this.on) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  step(surface) { this.burst({ freq: surface === 'metal' ? 2400 : 900, q: 1.4, dur: 0.06, vol: 0.09 }); }
  jump() { this.burst({ freq: 600, q: 0.8, dur: 0.22, vol: 0.14, sweep: 2.6 }); this.tone(220, 0.12, 0.05, 'triangle', 0, 1.6); }
  land(i) { this.tone(110, 0.16 + i * 0.1, 0.1 + i * 0.25, 'sine', 0, 0.5); this.burst({ freq: 350, q: 0.7, dur: 0.12 + i * 0.15, vol: 0.12 + i * 0.3, type: 'lowpass' }); }
  fall() { this.burst({ freq: 1200, q: 0.5, dur: 1.2, vol: 0.25, sweep: 0.2 }); }
  zone() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.35, 0.1, 'triangle', i * 0.09)); }
  summit() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.45, 0.14, 'triangle', i * 0.13)); }
  record() { this.tone(880, 0.18, 0.08, 'sine'); this.tone(1320, 0.25, 0.08, 'sine', 0.08); }

  // Wind wird lauter, je höher man ist und je schneller man fällt
  updateWind(height, speed) {
    if (!this.wind) return;
    const t = this.ctx.currentTime;
    const v = Math.min(0.32, 0.02 + height / 900 + Math.max(0, speed - 8) / 90);
    this.wind.g.gain.setTargetAtTime(this.on ? v : 0, t, 0.3);
    this.wind.f.frequency.setTargetAtTime(300 + height * 1.2 + speed * 30, t, 0.3);
  }
}

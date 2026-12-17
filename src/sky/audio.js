// SKY CLIMB – Töne werden live erzeugt (keine Audiodateien): Schritte, Sprung, Landung, Wind, Gipfel-Fanfare.
export class Sfx {
  constructor() { this.ctx = null; this.on = true; this.wind = null; }

  unlock() {
    // iPhone: Web-Audio wäre sonst bei eingeschaltetem Lautlos-Schalter stumm – als „Medien-Wiedergabe“ anmelden
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* älteres iOS */ }
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    if (this.ctx.state !== 'running') this.ctx.resume();
    // kurzer stiller Ton, damit iOS den Ton-Kanal wirklich öffnet
    const o = this.ctx.createOscillator(), g0 = this.ctx.createGain(); g0.gain.value = 0.0001; o.connect(g0).connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.05);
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
  grab() { this.burst({ freq: 1800, q: 2, dur: 0.07, vol: 0.12 }); this.tone(140, 0.1, 0.08, 'sine', 0, 0.7); }
  climb() { this.burst({ freq: 700, q: 0.8, dur: 0.25, vol: 0.08, sweep: 1.6 }); }
  bounce() { this.tone(180, 0.35, 0.18, 'sine', 0, 3.2); this.burst({ freq: 500, q: 0.6, dur: 0.3, vol: 0.12, sweep: 3 }); }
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

// ---------------------------------------------------------------- Hintergrundmusik
// Wird live erzeugt (Akkorde, Bass, Arpeggio, Melodie, Beat). Je höher man kommt, desto mehr Spuren spielen mit.
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [ // a-Moll – F – C – G
  { bass: 45, tones: [57, 60, 64] },
  { bass: 41, tones: [57, 60, 65] },
  { bass: 48, tones: [55, 60, 64] },
  { bass: 43, tones: [55, 59, 62] },
];
const _ = null;
const MELODY = [ // 8 Takte à 16 Sechzehntel (a-Moll-Pentatonik)
  [76, _, _, _, 74, _, 72, _, 69, _, _, _, 72, _, 74, _],
  [72, _, _, _, _, _, 69, _, 67, _, 69, _, _, _, _, _],
  [67, _, _, _, 69, _, 72, _, 76, _, _, _, 79, _, 76, _],
  [74, _, _, _, _, _, _, _, 71, _, 72, _, 74, _, _, _],
  [76, _, 79, _, 81, _, _, _, 79, _, 76, _, 74, _, 76, _],
  [72, _, _, _, 69, _, _, _, 72, _, 74, _, 72, _, _, _],
  [67, _, 69, _, 72, _, _, _, 74, _, 76, _, 79, _, _, _],
  [81, _, _, _, 79, _, _, _, 74, _, _, _, _, _, _, _],
];
const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0];

export class Music {
  constructor(sfx) { this.sfx = sfx; this.on = true; this.level = 0; this.shift = 0; this.step = 0; this.next = 0; this.bus = null; this.vol = 0.55; }

  init() {
    const c = this.sfx.ctx; if (!c || this.bus) return;
    this.bus = c.createGain(); this.bus.gain.value = 0;
    this.bus.connect(this.sfx.master);
    // Echo für Melodie und Arpeggio
    this.delay = c.createDelay(1); this.delay.delayTime.value = (60 / 100) * 0.75;
    const fb = c.createGain(); fb.gain.value = 0.32;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
    this.delay.connect(lp).connect(fb).connect(this.delay);
    lp.connect(this.bus);
    this.next = c.currentTime + 0.1;
  }

  setOn(v) { this.on = v; }
  // ziel: 0 = aus, 1 = normal, 0.35 = leise (Pause)
  target(v) { if (this.bus) this.bus.gain.setTargetAtTime(this.on ? v * this.vol : 0, this.sfx.ctx.currentTime, 0.4); }

  // jedes Bild aufrufen: plant die nächsten Noten im Voraus
  tick() {
    const c = this.sfx.ctx; if (!c || !this.bus) return;
    const dur16 = 60 / 100 / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05; // nach Pause/Hintergrund nicht nachholen
    while (this.next < c.currentTime + 0.2) { this.play(this.step, this.next, dur16); this.step++; this.next += dur16; }
  }

  osc(type, f, t, dur, vol, { attack = 0.01, to = this.bus, cutoff = 0, echo = 0 } = {}) {
    const c = this.sfx.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o;
    if (cutoff) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; n = o.connect(lp); }
    n.connect(g).connect(to);
    if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e).connect(this.delay); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(t, dur, vol, type, freq) {
    const c = this.sfx.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.sfx.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  play(step, t, d) {
    const sh = this.shift, N = (m) => NOTE(m + sh); // Tonart je Ebene
    const s16 = step % 16, bar = Math.floor(step / 16), ch = CHORDS[bar % 4], L = this.level;
    if (s16 === 0) for (const m of ch.tones) for (const det of [-6, 6]) { // weicher Flächenklang
      const c = this.sfx.ctx, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = N(m); o.detune.value = det;
      lp.type = 'lowpass'; lp.frequency.value = 700 + L * 250;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022, t + 0.5); g.gain.setValueAtTime(0.022, t + d * 13); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 16 + 0.3);
      o.connect(lp).connect(g).connect(this.bus); o.start(t); o.stop(t + d * 16 + 0.4);
    }
    if (BASS[s16]) { this.osc('triangle', N(ch.bass), t, d * 2.2, 0.16); this.osc('sine', N(ch.bass - 12), t, d * 2, 0.12); }
    if (s16 % 4 === 0) { // Bassdrum
      const c = this.sfx.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(L >= 1 ? 0.32 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.3);
    }
    if (L >= 1 && s16 % 2 === 0) this.noise(t, 0.035, s16 % 4 === 2 ? 0.05 : 0.025, 'highpass', 7500);
    if (L >= 1) { // Arpeggio
      const m = ch.tones[[0, 1, 2, 1][s16 % 4]] + 12 + (s16 >= 8 && L >= 3 ? 12 : 0);
      this.osc('square', N(m), t, d * 0.9, 0.022, { cutoff: 2200, echo: 0.5 });
    }
    if (L >= 2) { const m = MELODY[bar % 8][s16]; if (m) this.osc('triangle', N(m), t, d * 3.5, 0.085, { attack: 0.02, echo: 0.6 }); }
    if (L >= 3 && (s16 === 4 || s16 === 12)) this.noise(t, 0.14, 0.12, 'bandpass', 1900);
  }
}

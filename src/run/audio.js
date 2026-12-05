// Soundeffekte – alle live mit WebAudio erzeugt (keine Dateien, keine fremden Sounds)
let ctx = null, out = null, enabled = true;
export function setSound(on) { enabled = on; }
export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.6; out.connect(ctx.destination); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const audioCtx = () => ctx;
function tone(f0, f1, len, type = 'sine', vol = 0.15, delay = 0) {
  if (!enabled || !unlockAudio()) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
let nb = null;
function noise(len, freq, vol = 0.1, delay = 0, type = 'bandpass', q = 1) {
  if (!enabled || !unlockAudio()) return;
  if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = nb; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
}
const rnd = (a, b) => a + Math.random() * (b - a);
export const SFX = {
  click: () => tone(900, 700, 0.05, 'triangle', 0.08),
  // Axt trifft Holz: dumpfer Schlag + Holz-Knacken
  chop: () => { const p = rnd(0.9, 1.1); tone(260 * p, 90, 0.12, 'triangle', 0.32); noise(0.09, 1800 * p, 0.22, 0, 'bandpass', 1.5); noise(0.05, 4200, 0.06, 0.01); },
  clink: () => { tone(1900, 1700, 0.18, 'square', 0.04); tone(2600, 2500, 0.12, 'sine', 0.05); noise(0.05, 5000, 0.05); },
  // Baum knarzt und fällt
  creak: () => { const o = !enabled || !unlockAudio() ? null : ctx.createOscillator(); if (!o) return; const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(55, t + 0.6); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 4; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.75); noise(0.6, 900, 0.05, 0.1, 'bandpass', 3); },
  thud: () => { tone(110, 40, 0.45, 'sine', 0.45); noise(0.4, 300, 0.25, 0, 'lowpass'); noise(0.5, 2500, 0.05, 0.05); },
  pop: (i = 0) => tone(520 + (i % 8) * 70, 900 + (i % 8) * 70, 0.07, 'triangle', 0.09),
  coin: () => { tone(1320, 1320, 0.05, 'square', 0.045); tone(1980, 1980, 0.14, 'square', 0.045, 0.05); },
  crystal: () => [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, f, 0.25, 'sine', 0.07, i * 0.05)),
  sell: (i = 0) => { tone(1046 + (i % 5) * 130, 1046 + (i % 5) * 130, 0.05, 'square', 0.035); noise(0.03, 3000, 0.03); },
  cash: () => { for (let i = 0; i < 5; i++) tone(1300 + i * 180, 1300 + i * 180, 0.07, 'square', 0.04, i * 0.05); noise(0.2, 6000, 0.05, 0.25); },
  buy: () => { tone(660, 990, 0.12, 'triangle', 0.12); tone(990, 1320, 0.16, 'triangle', 0.1, 0.1); tone(1320, 1760, 0.25, 'triangle', 0.08, 0.2); },
  error: () => { tone(220, 180, 0.15, 'square', 0.05); tone(180, 150, 0.2, 'square', 0.05, 0.12); },
  hurt: () => { tone(400, 120, 0.3, 'sawtooth', 0.08); noise(0.25, 1200, 0.15); },
  full: () => { tone(500, 500, 0.08, 'square', 0.05); tone(380, 380, 0.15, 'square', 0.05, 0.1); },
  step: () => noise(0.05, rnd(500, 900), 0.025, 0, 'bandpass', 2),
  whoosh: () => noise(0.5, 900, 0.08, 0, 'bandpass', 0.7),
  tick: () => tone(1500, 1500, 0.03, 'square', 0.04),
  start: () => [392, 523, 659].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.12, i * 0.1)),
  level: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.09)),
  fail: () => [523, 440, 349, 262].forEach((f, i) => tone(f, f * 0.98, 0.3, 'triangle', 0.1, i * 0.16)),
  growl: () => { tone(110, 80, 0.6, 'sawtooth', 0.06); noise(0.6, 300, 0.12, 0, 'bandpass', 2); },
  roar: () => { tone(160, 70, 0.9, 'sawtooth', 0.1); tone(240, 90, 0.8, 'square', 0.04); noise(0.9, 500, 0.2, 0, 'bandpass', 1); },
  snort: () => { noise(0.12, 900, 0.15, 0, 'bandpass', 2); noise(0.12, 800, 0.15, 0.18, 'bandpass', 2); },
  yip: () => { tone(900, 1400, 0.08, 'triangle', 0.08); tone(1000, 1500, 0.08, 'triangle', 0.08, 0.12); },
  flap: () => { for (let i = 0; i < 4; i++) noise(0.05, 1500, 0.05, i * 0.07, 'bandpass', 1); },
  steal: () => { [1200, 900, 600].forEach((f, i) => tone(f, f * 0.9, 0.1, 'square', 0.05, i * 0.08)); },
  jump: () => tone(300, 700, 0.15, 'triangle', 0.1),
  land: () => noise(0.08, 400, 0.12, 0, 'lowpass'),
  mine: () => { const p = rnd(0.9, 1.15); tone(700 * p, 300, 0.1, 'square', 0.06); noise(0.08, 3500 * p, 0.15, 0, 'bandpass', 2); },
  splash: () => { noise(0.5, 1200, 0.2, 0, 'bandpass', 0.7); noise(0.3, 4000, 0.06, 0.05); },
  crumble: () => { noise(0.6, 250, 0.25, 0, 'lowpass'); noise(0.4, 1200, 0.08, 0.1, 'bandpass', 2); },
  zap: () => { tone(1800, 200, 0.2, 'sawtooth', 0.05); noise(0.15, 6000, 0.05); },
  spikes: () => { tone(1600, 2400, 0.06, 'square', 0.04); noise(0.06, 5000, 0.08); },
  rumble: () => { tone(60, 40, 1.2, 'sine', 0.2); noise(1.0, 150, 0.2, 0, 'lowpass'); },
  heart: () => [660, 880, 1100].forEach((f, i) => tone(f, f, 0.15, 'sine', 0.1, i * 0.07)),
  bossHit: () => { tone(200, 60, 0.4, 'square', 0.12); noise(0.3, 900, 0.25); [784, 988].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.08, 0.1 + i * 0.08)); },
  throw: () => noise(0.2, 2000, 0.05, 0, 'bandpass', 1),
  splat: () => { noise(0.15, 600, 0.2, 0, 'lowpass'); tone(200, 80, 0.15, 'sine', 0.15); },
  reel: () => { for (let i = 0; i < 6; i++) tone(1200 + i * 50, 1200 + i * 50, 0.02, 'square', 0.02, i * 0.03); },
  // Update 3.0: eigene, kurze und leise Sounds für wichtige Momente
  upgrade: () => { tone(784, 784, 0.07, 'triangle', 0.07); tone(1175, 1175, 0.12, 'triangle', 0.07, 0.07); }, // Kauf bestätigt
  goal: () => [659, 880, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.09, i * 0.08)), // Levelziel erreicht
  built: () => { [0, 0.16, 0.32].forEach((d) => { noise(0.06, 2200, 0.08, d, 'bandpass', 3); tone(330, 220, 0.08, 'square', 0.03, d); }); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.3, 'sine', 0.07, 0.5 + i * 0.07)); }, // Hämmern + Glöckchen
  bossWin: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.1, i * 0.1)); [1046, 1319, 1568].forEach((f) => tone(f, f, 0.9, 'triangle', 0.07, 0.45)); noise(0.6, 6000, 0.03, 0.45); },
  unlock: () => { [523, 659, 784, 1046, 1319].forEach((f, i) => tone(f, f * 1.01, 0.35, 'sine', 0.08, i * 0.09)); [2093, 2637, 3136].forEach((f, i) => tone(f, f, 0.5, 'sine', 0.035, 0.5 + i * 0.06)); },
  bite: () => { tone(500, 900, 0.1, 'sine', 0.1); noise(0.15, 1500, 0.08, 0.05, 'bandpass', 1); },
};

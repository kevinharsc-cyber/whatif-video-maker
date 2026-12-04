// Eigene Abenteuer-Musik (WebAudio, selbst komponiert, Endlosschleife)
// Basis: ruhig – Klavier-Arpeggios, gezupfte Gitarre, Flöten-Melodie, leiser Shaker.
// Run: treibend – gleiche Harmonien, schneller, mit Schlagzeug, pulsierendem Bass und Bläser-Akzenten.
let ctx = null, bus = null, timer = null, step = 0, nextT = 0, on = false, vol = 0.45;
let mode = 'base', pending = null;
const BPM = { base: 84, run: 118 };
const spb = () => 60 / BPM[mode] / 2; // Achtel
// G – D/F# – Em – C | G – Bm – C – D  (Bass-MIDI, Akkordtöne)
const PROG = [
  [43, [55, 59, 62, 67]], [42, [54, 57, 62, 66]], [40, [55, 59, 64, 67]], [36, [55, 60, 64, 67]],
  [43, [55, 59, 62, 67]], [47, [54, 59, 62, 66]], [36, [55, 60, 64, 67]], [38, [54, 57, 62, 66]],
];
// Melodie (Takt -> [Achtel, MIDI, Länge])
const MEL = {
  0: [[0, 74, 3], [3, 76, 1], [4, 79, 4]],
  1: [[0, 78, 2], [2, 76, 2], [4, 74, 4]],
  2: [[0, 71, 3], [3, 74, 1], [4, 76, 3], [7, 74, 1]],
  3: [[0, 72, 6]],
  4: [[0, 74, 2], [2, 79, 2], [4, 83, 3], [7, 81, 1]],
  5: [[0, 79, 2], [2, 78, 2], [4, 74, 4]],
  6: [[0, 76, 2], [2, 79, 2], [4, 81, 2], [6, 83, 2]],
  7: [[0, 81, 6]],
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function ensure(c) {
  if (bus) return;
  ctx = c;
  bus = ctx.createGain(); bus.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  const dl = ctx.createDelay(2); dl.delayTime.value = 0.36; const fb = ctx.createGain(); fb.gain.value = 0.25; const wet = ctx.createGain(); wet.gain.value = 0.18;
  bus.connect(comp); comp.connect(ctx.destination); bus.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(ctx.destination);
}
function env(g, at, a, v, len) { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + len); }
function osc(type, f, at, len, v, a = 0.01, filt = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; env(g, at, a, v, len);
  if (filt) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(filt, at); lp.frequency.exponentialRampToValueAtTime(Math.max(200, filt * 0.3), at + len); o.connect(lp).connect(g); } else o.connect(g);
  g.connect(bus); o.start(at); o.stop(at + len + 0.05);
}
function piano(f, at, len, v) { osc('triangle', f, at, len, v, 0.005); osc('sine', f * 2, at, len * 0.5, v * 0.3, 0.005); }
function pluck(f, at, v) { osc('sawtooth', f, at, 0.35, v, 0.004, 2400); }
function flute(f, at, len, v) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.08); g.gain.setValueAtTime(v, at + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(bus); o.start(at); lfo.start(at); o.stop(at + len + 0.05); lfo.stop(at + len + 0.05);
}
let noiseBuf = null;
function hit(at, freq, v, len, type = 'highpass') {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(bus); s.start(at); s.stop(at + len + 0.02);
}
function kick(at, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.15); env(g, at, 0.003, v, 0.3); o.connect(g).connect(bus); o.start(at); o.stop(at + 0.35); }

function schedule(at) {
  const bar = Math.floor(step / 8) % PROG.length, k = step % 8, run = mode === 'run';
  const [bass, ch] = PROG[bar];
  const S = spb();
  if (!run) {
    // Klavier-Arpeggio (auf und ab)
    const pat = [0, 1, 2, 3, 2, 1, 2, 3];
    piano(hz(ch[pat[k]] + 12), at, S * 3, k === 0 ? 0.07 : 0.045);
    if (k === 0) { osc('triangle', hz(bass), at, S * 7, 0.14, 0.02); }
    if (k === 4) pluck(hz(bass + 12), at, 0.035);
    if (k % 2 === 1) hit(at, 7000, 0.012, 0.05);
    if (bar % 2 === 0 || step % 64 >= 32) for (const [s, n, l] of MEL[bar]) if (s === k) flute(hz(n), at, S * l * 1.1, 0.05);
  } else {
    // treibender Bass in Achteln
    pluck(hz(bass + (k === 7 ? 7 : 0)), at, 0.07); osc('triangle', hz(bass), at, S * 0.9, 0.1, 0.005);
    // Gitarren-Akkord-Stabs
    if (k === 0 || k === 3 || k === 6) ch.forEach((n, i) => pluck(hz(n + 12), at + i * 0.008, 0.022));
    // Schlagzeug
    if (k === 0 || k === 4 || (k === 7 && bar % 2)) kick(at, 0.45);
    if (k === 2 || k === 6) hit(at, 1800, 0.12, 0.16, 'bandpass');
    hit(at, 8000, k % 2 ? 0.04 : 0.022, 0.04);
    // Melodie (Bläser-artig)
    for (const [s, n, l] of MEL[bar]) if (s === k) { osc('sawtooth', hz(n), at, S * l * 0.95, 0.03, 0.02, 2600); osc('square', hz(n - 12), at, S * l * 0.9, 0.012, 0.02, 1400); }
    if (k === 0 && bar === 0) hit(at, 5000, 0.08, 0.9); // Becken
  }
}
function tick() {
  if (!ctx) return;
  while (nextT < ctx.currentTime + 0.25) {
    if (pending && step % 8 === 0) { mode = pending; pending = null; step = 0; }
    schedule(nextT); nextT += spb(); step++;
  }
}
export const Music = {
  start(c) {
    if (!c) return; ensure(c);
    if (on) return; on = true;
    nextT = Math.max(nextT, ctx.currentTime + 0.1);
    bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
    if (!timer) timer = setInterval(tick, 50);
  },
  stop() {
    if (!on) return; on = false;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => { if (!on && timer) { clearInterval(timer); timer = null; } }, 1200);
  },
  setMode(m) { if (m !== mode) pending = m; },
  get playing() { return on; },
};

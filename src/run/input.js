// Steuerung: virtueller Joystick (Standard unten links, in den Einstellungen frei verschiebbar).
// Berührung in der Bildschirmhälfte des Joysticks = Joystick (er springt unter den Finger).
// Kurzes Antippen irgendwo = "Tap" (z. B. Gebäude anklicken). Sprung-Knopf (Standard rechts unten, ebenfalls verschiebbar).
// Am PC: WASD / Pfeiltasten, Leertaste = Springen, Klick = Tap.
const R0 = 52; // Joystick-Radius in Pixeln (bei Größe 1)

export class Input {
  constructor(el, joyEl, knobEl) {
    this.el = el; this.joyEl = joyEl; this.knobEl = knobEl;
    this.keys = new Set(); this.showJoy = false; this.onFirst = null; this.onTap = null;
    this.joyId = null; this.cx = 0; this.cy = 0; this.ox = 0; this.oy = 0; this.taps = new Map(); this.jumpQ = false; this.R = R0; this.lay = {};
    this.home();
    const start = (e) => {
      if (e.target.closest && e.target.closest('button, .sheet, .modal, .panel')) return;
      this.onFirst && this.onFirst();
      this.taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
      if (this.showJoy && this.joyId === null && this.inJoyZone(e.clientX, e.clientY)) {
        this.joyId = e.pointerId; this.ox = this.cx = e.clientX; this.oy = this.cy = e.clientY;
        this.placeJoy(this.ox, this.oy); this.joyEl.classList.add('on'); this.knobEl.style.transform = '';
      }
      e.preventDefault();
    };
    const move = (e) => {
      const tp = this.taps.get(e.pointerId); if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 12) tp.moved = true;
      if (e.pointerId !== this.joyId) return;
      this.cx = e.clientX; this.cy = e.clientY;
      // der Joystick wandert mit, wenn der Finger weit über den Rand zieht
      const dx = this.cx - this.ox, dy = this.cy - this.oy, d = Math.hypot(dx, dy);
      const R = this.R; if (d > R * 1.25) { const k = (d - R * 1.25) / d; this.ox += dx * k; this.oy += dy * k; this.placeJoy(this.ox, this.oy); }
      const v = this.stick(); this.knobEl.style.transform = `translate(${v.x * R0}px, ${-v.y * R0}px)`;
      e.preventDefault();
    };
    const end = (e) => {
      const tp = this.taps.get(e.pointerId); this.taps.delete(e.pointerId);
      if (tp && !tp.moved && performance.now() - tp.t < 350 && this.onTap) this.onTap(e.clientX, e.clientY);
      if (e.pointerId !== this.joyId) return;
      this.joyId = null; this.joyEl.classList.remove('on'); this.knobEl.style.transform = ''; this.home();
    };
    el.addEventListener('pointerdown', start, { passive: false });
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === ' ' && !this.keys.has(' ')) this.jumpQ = true; this.keys.add(k); this.onFirst && this.onFirst(); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.joyId = null; this.joyEl.classList.remove('on'); this.home(); });
    window.addEventListener('resize', () => { if (this.joyId === null) this.home(); });
  }
  // Layout aus den Einstellungen: { joy: {x, y} (Anteil der Bildschirmbreite/-höhe) | null, size: 0.8 … 1.3 }
  setLayout(c) { this.lay = c || {}; const sz = this.lay.size || 1; this.R = R0 * sz; if (this.joyEl) this.joyEl.style.transform = sz === 1 ? '' : `scale(${sz})`; if (this.joyId === null) this.home(); }
  joyHome() { const c = this.lay.joy; if (c) return { x: c.x * innerWidth, y: c.y * innerHeight }; return { x: 26 + R0 + 12, y: innerHeight - (26 + R0 + 12) - 8 }; }
  // Fingerbereich für den Joystick = die Bildschirmseite, auf der er liegt
  inJoyZone(x, y) {
    const h = this.joyHome(), W = innerWidth, H = innerHeight;
    const xs = h.x < W / 2 ? x < W * 0.62 : x > W * 0.38;
    const ys = h.y > H * 0.5 ? y > H * 0.38 : y < H * 0.62 && y > H * 0.1;
    return xs && ys;
  }
  placeJoy(x, y) { this.joyEl.style.left = `${x}px`; this.joyEl.style.top = `${y}px`; }
  home() { if (!this.joyEl) return; const h = this.joyHome(); this.placeJoy(h.x, h.y); }
  set visibleJoy(v) { this.joyEl.classList.toggle('rest', v); }
  key(...k) { return k.some((x) => this.keys.has(x)); }
  stick() {
    if (this.joyId === null) return { x: 0, y: 0 };
    const dx = this.cx - this.ox, dy = this.cy - this.oy, d = Math.hypot(dx, dy);
    if (d < 7) return { x: 0, y: 0 };
    const k = Math.min(1, (d - 7) / (this.R - 7)); return { x: (dx / d) * k, y: (-dy / d) * k };
  }
  // Joystick-Vektor (x = rechts, y = hoch/vorn), Länge 0..1
  joy() {
    let { x, y } = this.stick();
    if (this.key('w', 'arrowup')) y = 1; if (this.key('s', 'arrowdown')) y = -1; if (this.key('a', 'arrowleft')) x = -1; if (this.key('d', 'arrowright')) x = 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y, m: Math.min(1, l) };
  }
  active() { return this.joyId !== null || this.key('w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'); }
  holding() { return this.joy().m > 0.15; }
  jump() { const j = this.jumpQ; this.jumpQ = false; return j; }
  pressJump() { this.jumpQ = true; }
  reset() { this.jumpQ = false; }
}

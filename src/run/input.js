// Ein-Finger-Steuerung: gedrückt halten = laufen, seitlich wischen = lenken.
// In der Basis wirkt derselbe Finger wie ein schwebender Joystick. Am PC: Pfeiltasten / WASD oder Maus.
export class Input {
  constructor(el, joyEl, knobEl) {
    this.down = false; this.sx = 0; this.sy = 0; this.cx = 0; this.cy = 0; this.dx = 0; this.id = null;
    this.keys = new Set(); this.joyEl = joyEl; this.knobEl = knobEl; this.showJoy = false; this.sens = 1;
    this.onFirst = null;
    const start = (e) => {
      if (e.target.closest && e.target.closest('button, .sheet, .modal, .panel')) return;
      if (this.id !== null) return;
      this.id = e.pointerId; this.down = true; this.sx = this.cx = e.clientX; this.sy = this.cy = e.clientY; this.lastX = e.clientX;
      if (this.showJoy) { this.joyEl.style.left = `${this.sx}px`; this.joyEl.style.top = `${this.sy}px`; this.joyEl.classList.add('on'); this.knobEl.style.transform = ''; }
      this.onFirst && this.onFirst();
      e.preventDefault();
    };
    const move = (e) => {
      if (e.pointerId !== this.id) return;
      this.dx += e.clientX - this.lastX; this.lastX = e.clientX; this.cx = e.clientX; this.cy = e.clientY;
      if (this.showJoy) { const v = this.joy(); this.knobEl.style.transform = `translate(${v.x * 46}px, ${-v.y * 46}px)`; }
      e.preventDefault();
    };
    const end = (e) => { if (e.pointerId !== this.id) return; this.id = null; this.down = false; this.joyEl.classList.remove('on'); };
    el.addEventListener('pointerdown', start, { passive: false });
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', (e) => this.keys.add(e.key.toLowerCase()));
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.down = false; this.id = null; });
  }
  key(...k) { return k.some((x) => this.keys.has(x)); }
  // Run: hält der Spieler gedrückt?
  holding() { return this.down || this.key('w', 'arrowup', ' '); }
  // Run: seitliche Wischbewegung seit dem letzten Bild (Pixel, + = rechts)
  takeDX(dt) {
    let d = this.dx * this.sens; this.dx = 0;
    if (this.key('a', 'arrowleft')) d -= 420 * dt; if (this.key('d', 'arrowright')) d += 420 * dt;
    return d;
  }
  // Basis: Joystick-Vektor (x = rechts, y = hoch/vorn), Länge 0..1
  joy() {
    let x = 0, y = 0;
    if (this.down) { const dx = this.cx - this.sx, dy = this.cy - this.sy, d = Math.hypot(dx, dy), R = 46; if (d > 6) { const k = Math.min(1, d / R); x = (dx / d) * k; y = (-dy / d) * k; } }
    if (this.key('w', 'arrowup')) y = 1; if (this.key('s', 'arrowdown')) y = -1; if (this.key('a', 'arrowleft')) x = -1; if (this.key('d', 'arrowright')) x = 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
  reset() { this.dx = 0; }
}

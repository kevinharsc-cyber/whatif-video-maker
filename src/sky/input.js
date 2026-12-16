// SKY CLIMB – Touch-Steuerung: Joystick links, Sprungtaste rechts, Kamera per Wischen rechts.
// Mehrere Finger gleichzeitig werden über pointerId getrennt. Tastatur/Maus nur zum Testen am Computer.
export class Input {
  constructor({ zone, base, knob, jumpBtn }) {
    this.zone = zone; this.base = base; this.knob = knob; this.jumpBtn = jumpBtn;
    this.move = { x: 0, y: 0 };
    this.jumpEdge = false; this.jumpHeld = false;
    this.camDX = 0; this.camDY = 0;
    this.sens = 1;
    this.enabled = true;
    this.joy = null; // { id, cx, cy }
    this.cams = new Map();
    this.keys = new Set();
    this.R = 62;

    zone.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.moveEv(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!this.enabled) return;
      this.jumpEdge = true; this.jumpHeld = true; this.jumpId = e.pointerId;
      jumpBtn.classList.add('on');
    });
    const rel = (e) => { if (e.pointerId === this.jumpId) { this.jumpHeld = false; this.jumpId = null; jumpBtn.classList.remove('on'); } };
    jumpBtn.addEventListener('pointerup', rel);
    jumpBtn.addEventListener('pointercancel', rel);
    jumpBtn.addEventListener('pointerleave', rel);
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') { this.jumpEdge = true; this.jumpHeld = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space') this.jumpHeld = false; });
    window.addEventListener('blur', () => this.reset());
    this.restJoy();
  }

  restJoy() {
    this.base.classList.remove('on');
    this.base.style.left = '';
    this.base.style.top = '';
    this.knob.style.transform = 'translate(-50%, -50%)';
  }

  down(e) {
    if (!this.enabled) return;
    e.preventDefault();
    const left = e.clientX < window.innerWidth * 0.45;
    if (left && !this.joy) {
      this.joy = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
      this.base.classList.add('on');
      this.base.style.left = `${e.clientX}px`;
      this.base.style.top = `${e.clientY}px`;
      this.setKnob(0, 0);
    } else {
      this.cams.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  }

  moveEv(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      e.preventDefault();
      let dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
      const d = Math.hypot(dx, dy);
      // Joystick wandert mit, wenn man weit zieht
      if (d > this.R) {
        const over = d - this.R;
        this.joy.cx += (dx / d) * over; this.joy.cy += (dy / d) * over;
        this.base.style.left = `${this.joy.cx}px`; this.base.style.top = `${this.joy.cy}px`;
        dx = (dx / d) * this.R; dy = (dy / d) * this.R;
      }
      this.setKnob(dx, dy);
      return;
    }
    const c = this.cams.get(e.pointerId);
    if (c) {
      e.preventDefault();
      this.camDX += (e.clientX - c.x) * 0.0062 * this.sens;
      this.camDY += (e.clientY - c.y) * 0.0048 * this.sens;
      c.x = e.clientX; c.y = e.clientY;
    }
  }

  setKnob(dx, dy) {
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    let x = dx / this.R, y = -dy / this.R;
    const m = Math.hypot(x, y);
    // Totzone + weiche Kurve für feines Balancieren
    if (m < 0.12) { x = 0; y = 0; } else { const s = Math.min(1, (m - 0.12) / 0.88) ** 1.25 / m; x *= s; y *= s; }
    this.move.x = x; this.move.y = y;
  }

  up(e) {
    if (this.joy && e.pointerId === this.joy.id) { this.joy = null; this.move.x = 0; this.move.y = 0; this.restJoy(); }
    this.cams.delete(e.pointerId);
  }

  reset() {
    this.joy = null; this.cams.clear(); this.move.x = this.move.y = 0;
    this.jumpHeld = false; this.jumpEdge = false; this.restJoy();
    this.jumpBtn.classList.remove('on');
  }

  // pro Bild einmal abholen
  read() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.size) {
      const kx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const ky = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      if (kx || ky) { const m = Math.hypot(kx, ky); x = kx / m; y = ky / m; }
    }
    const out = { x, y, jumpEdge: this.jumpEdge, jumpHeld: this.jumpHeld, camDX: this.camDX, camDY: this.camDY };
    this.jumpEdge = false; this.camDX = 0; this.camDY = 0;
    return out;
  }
}

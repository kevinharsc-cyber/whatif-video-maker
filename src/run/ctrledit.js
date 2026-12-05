// Steuerung anpassen: Joystick und Sprung-Knopf mit dem Finger an jede Stelle ziehen, Seiten tauschen, Größe ändern.
// Gespeichert wird die Position als Anteil der Bildschirmbreite/-höhe → passt auch nach dem Drehen des Handys.
import { $ } from './ui.js';
import { SFX } from './audio.js';

const SIZES = [0.8, 1, 1.2, 1.35], SIZE_NAME = { 0.8: 'KLEIN', 1: 'NORMAL', 1.2: 'GROSS', 1.35: 'SEHR GROSS' };
const JOY = 110, JUMP = 84; // Grundgröße in Pixeln

export class CtrlEditor {
  constructor(game) {
    this.g = game; this.drag = null;
    for (const id of ['ceJoy', 'ceJump']) {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); this.drag = { id: id === 'ceJoy' ? 'joy' : 'jump', dx: e.clientX - this.pos[id === 'ceJoy' ? 'joy' : 'jump'].x, dy: e.clientY - this.pos[id === 'ceJoy' ? 'joy' : 'jump'].y }; el.classList.add('drag'); });
      el.addEventListener('pointermove', (e) => { if (!this.drag) return; e.preventDefault(); this.pos[this.drag.id] = this.clamp(this.drag.id, e.clientX - this.drag.dx, e.clientY - this.drag.dy); this.draw(); });
      const up = () => { if (!this.drag) return; this.drag = null; el.classList.remove('drag'); SFX.click(); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    const on = (id, fn) => ($(id).onclick = (e) => { e.stopPropagation(); SFX.click(); fn(); });
    on('ceSwap', () => { const W = innerWidth; this.pos.joy.x = W - this.pos.joy.x; this.pos.jump.x = W - this.pos.jump.x; this.draw(); });
    on('ceSize', () => { this.size = SIZES[(SIZES.indexOf(this.size) + 1) % SIZES.length]; this.pos.joy = this.clamp('joy', this.pos.joy.x, this.pos.joy.y); this.pos.jump = this.clamp('jump', this.pos.jump.x, this.pos.jump.y); this.draw(); });
    on('ceReset', () => { this.size = 1; this.pos = this.defaults(); this.draw(); });
    on('ceDone', () => this.close(true));
    on('ceCancel', () => this.close(false));
    window.addEventListener('resize', () => { if (this.isOpen) { this.pos.joy = this.clamp('joy', this.pos.joy.x, this.pos.joy.y); this.pos.jump = this.clamp('jump', this.pos.jump.x, this.pos.jump.y); this.draw(); } });
  }
  defaults() { const W = innerWidth, H = innerHeight; return { joy: { x: 90, y: H - 98 }, jump: { x: W - 22 - JUMP / 2, y: H - 26 - JUMP / 2 } }; }
  clamp(id, x, y) { const r = ((id === 'joy' ? JOY : JUMP) * this.size) / 2 + 6; return { x: Math.max(r, Math.min(innerWidth - r, x)), y: Math.max(r + 40, Math.min(innerHeight - r, y)) }; }
  open() {
    const c = this.g.settings.ctrl || {}, W = innerWidth, H = innerHeight, d = this.defaults();
    this.size = SIZES.includes(c.size) ? c.size : 1;
    this.pos = { joy: c.joy ? { x: c.joy.x * W, y: c.joy.y * H } : d.joy, jump: c.jump ? { x: c.jump.x * W, y: c.jump.y * H } : d.jump };
    this.isOpen = true; $('ctrlEdit').classList.remove('hidden'); $('joy').style.visibility = $('btnJump').style.visibility = 'hidden'; this.draw();
  }
  draw() {
    const s = this.size, j = $('ceJoy').style, b = $('ceJump').style;
    j.width = j.height = `${JOY * s}px`; j.left = `${this.pos.joy.x}px`; j.top = `${this.pos.joy.y}px`;
    b.width = b.height = `${JUMP * s}px`; b.left = `${this.pos.jump.x}px`; b.top = `${this.pos.jump.y}px`; b.fontSize = `${34 * s}px`;
    $('ceSize').textContent = `GRÖSSE: ${SIZE_NAME[s]}`;
  }
  close(save) {
    this.isOpen = false; $('ctrlEdit').classList.add('hidden'); $('joy').style.visibility = $('btnJump').style.visibility = '';
    if (save) {
      const W = innerWidth, H = innerHeight, d = this.defaults(), same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 3;
      this.g.settings.ctrl = {
        joy: same(this.pos.joy, d.joy) ? null : { x: +(this.pos.joy.x / W).toFixed(4), y: +(this.pos.joy.y / H).toFixed(4) },
        jump: same(this.pos.jump, d.jump) ? null : { x: +(this.pos.jump.x / W).toFixed(4), y: +(this.pos.jump.y / H).toFixed(4) },
        size: this.size,
      };
      this.g.applySettings(); this.g.ui.toast('🎮 Steuerung gespeichert');
    }
    this.g.ui.show('settings');
  }
}

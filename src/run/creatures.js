// Tiere: Bär (Honigbaum), Wildschwein, Fuchs (Münzdieb) + Deko-Tiere (Hase, Vogel)
// Alle Angriffe werden vorher angekündigt (Ausrufezeichen, Aufrichten, Scharren, rote Bodenmarkierung).
import * as THREE from 'three';
import * as M from './models.js';
import { SFX } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------------------------------------------------------------- Modelle
function quad(o) {
  const root = new THREE.Group(), pivot = new THREE.Group(); pivot.position.y = o.legLen; root.add(pivot);
  const cm = M.mat(o.col, { roughness: 0.85 }), bm = M.mat(o.belly || o.col, { roughness: 0.85 }), dm = M.mat(o.dark || '#2a1a10');
  const add = (geo, m, x, y, z, p = pivot) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; p.add(me); return me; };
  const body = add(new THREE.SphereGeometry(0.5, 16, 12), cm, 0, o.h * 0.5, o.len * 0.5); body.scale.set(o.w, o.h, o.len);
  if (o.belly) add(new THREE.SphereGeometry(0.5, 12, 10), bm, 0, o.h * 0.38, o.len * 0.55).scale.set(o.w * 0.8, o.h * 0.7, o.len * 0.75);
  const head = new THREE.Group(); head.position.set(0, o.h * 0.75, o.len * 0.98); pivot.add(head);
  add(new THREE.SphereGeometry(o.headR, 14, 12), cm, 0, 0, 0, head).scale.set(1, 0.95, 1.05);
  const sn = add(new THREE.SphereGeometry(o.headR * 0.55, 10, 8), o.snoutCol ? M.mat(o.snoutCol) : bm, 0, -o.headR * 0.25, o.headR * (o.snoutLen || 0.9), head); sn.scale.set(1, 0.8, o.snoutLen ? o.snoutLen * 1.3 : 1.2);
  add(new THREE.SphereGeometry(o.headR * 0.16, 8, 6), dm, 0, -o.headR * 0.12, o.headR * (o.snoutLen ? 0.9 + o.snoutLen * 0.75 : 1.5), head);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(o.headR * 0.13, 8, 6), M.mat('#111', { roughness: 0.3 }), o.headR * 0.42 * s, o.headR * 0.25, o.headR * 0.8, head);
    const ear = o.ears === 'pointy' ? add(new THREE.ConeGeometry(o.headR * 0.32, o.headR * 0.8, 6), cm, o.headR * 0.5 * s, o.headR * 0.85, -o.headR * 0.1, head)
      : add(new THREE.SphereGeometry(o.headR * 0.32, 8, 6), cm, o.headR * 0.62 * s, o.headR * 0.7, -o.headR * 0.1, head);
    ear.rotation.z = -0.3 * s;
    if (o.tusks) { const t = add(new THREE.ConeGeometry(0.05, 0.22, 6), M.mat('#fff6e0'), o.headR * 0.38 * s, -o.headR * 0.3, o.headR * 1.4, head); t.rotation.x = -0.6; }
  }
  const legs = [];
  const leg = (x, z, front) => { const p = new THREE.Group(); p.position.set(x, front ? 0 : o.legLen, z); (front ? pivot : root).add(p); add(new THREE.CylinderGeometry(o.legR, o.legR * 0.85, o.legLen, 8), cm, 0, -o.legLen / 2, 0, p); add(new THREE.SphereGeometry(o.legR * 1.1, 8, 6), dm, 0, -o.legLen, 0.02, p).scale.set(1, 0.6, 1.2); legs.push(p); };
  leg(o.w * 0.28, o.len * 0.82, true); leg(-o.w * 0.28, o.len * 0.82, true); leg(o.w * 0.28, o.len * 0.18, false); leg(-o.w * 0.28, o.len * 0.18, false);
  let tail = null;
  if (o.tail === 'bushy') { tail = new THREE.Group(); tail.position.set(0, o.h * 0.55, 0.02); pivot.add(tail); add(new THREE.SphereGeometry(0.22, 10, 8), cm, 0, 0.05, -0.32, tail).scale.set(0.9, 0.9, 2.2); add(new THREE.SphereGeometry(0.15, 8, 6), M.mat('#fffaf0'), 0, 0.08, -0.72, tail); }
  else { tail = add(new THREE.SphereGeometry(o.headR * 0.25, 8, 6), cm, 0, o.h * 0.65, 0.02); }
  if (o.mane) for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.07, 0.22, 5), dm, 0, o.h * 0.98, o.len * (0.3 + i * 0.13));
  return { root, pivot, body, head, legs, tail };
}
export const SPECS = {
  bear: { col: '#7a4a2a', belly: '#a8784c', len: 1.5, h: 1.0, w: 1.0, headR: 0.36, legLen: 0.5, legR: 0.13, ears: 'round', snoutCol: '#c49a6c' },
  boar: { col: '#5a3a26', belly: '#7a5236', dark: '#2a1a10', len: 1.15, h: 0.72, w: 0.7, headR: 0.27, legLen: 0.34, legR: 0.07, ears: 'pointy', tusks: true, mane: true, snoutLen: 0.9, snoutCol: '#d08a7a' },
  fox: { col: '#e8742a', belly: '#fff2e0', len: 0.8, h: 0.42, w: 0.42, headR: 0.2, legLen: 0.32, legR: 0.045, ears: 'pointy', tail: 'bushy', snoutLen: 0.8, snoutCol: '#fff2e0' },
  squirrel: { col: '#b8612a', belly: '#f2d8b0', len: 0.8, h: 0.5, w: 0.48, headR: 0.24, legLen: 0.28, legR: 0.05, ears: 'pointy', tail: 'bushy', snoutLen: 0.6, snoutCol: '#f2d8b0' },
  rabbit: { col: '#b9a48e', belly: '#f4ece0', len: 0.42, h: 0.36, w: 0.34, headR: 0.15, legLen: 0.1, legR: 0.04, ears: 'pointy' },
};
export function makeAnimalModel(kind) {
  if (kind === 'bird') {
    const root = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.mat('#5a8adf')); b.scale.set(0.9, 0.9, 1.3); b.position.y = 0.14; root.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), M.mat('#5a8adf')); h.position.set(0, 0.24, 0.1); root.add(h);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), M.mat('#ffb020')); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.23, 0.2); root.add(bk);
    const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 4), M.mat('#3f6fc0')); w.scale.set(1.4, 0.2, 0.8); w.position.set(0.1 * s, 0.16, 0); root.add(w); return w; });
    return { root, wings, pivot: root, legs: [], head: h };
  }
  const q = quad(SPECS[kind]);
  if (kind === 'rabbit') { for (const e of q.head.children) if (e.geometry?.type === 'ConeGeometry') e.scale.set(0.6, 1.6, 0.6); }
  return q;
}
// schwebendes Symbol (Ausrufezeichen / Sterne)
function iconSprite(txt, color = '#ff4a3a') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = '100px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.strokeStyle = '#2a1a10'; x.strokeText(txt, 64, 70); x.fillStyle = color; x.fillText(txt, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(0.8, 0.8, 1); s.renderOrder = 20; s.visible = false; return s;
}
// rote Warn-Linie am Boden (zeigt die Angriffsrichtung)
export function warnStrip(len = 10, width = 1.3) {
  const g = new THREE.PlaneGeometry(width, len); g.rotateX(-Math.PI / 2); g.translate(0, 0.05, len / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
  m.visible = false; m.renderOrder = 3; return m;
}

// ---------------------------------------------------------------- Verhalten
export class Animal {
  constructor(L, kind, x, z, opt = {}) {
    this.L = L; this.kind = kind; this.m = makeAnimalModel(kind); this.root = this.m.root; this.pos = this.root.position; this.pos.set(x, 0, z);
    this.home = V(x, 0, z); this.yaw = opt.yaw ?? Math.PI; this.root.rotation.y = this.yaw; this.state = 'idle'; this.t = 0; this.phase = Math.random() * 6; this.speed = 0;
    this.dir = V(0, 0, 1); this.cool = 0; this.seen = false; this.alive = true; this.R = L.R;
    L.g.add(this.root);
    if (kind === 'bear' || kind === 'boar') { this.warn = warnStrip(kind === 'bear' ? 12 : 14, kind === 'bear' ? 1.6 : 1.2); L.g.add(this.warn); }
    if (kind !== 'bird') { this.mark = iconSprite('!'); this.mark.position.y = kind === 'bear' ? 2.3 : 1.4; this.root.add(this.mark); this.stars = iconSprite('✦', '#ffe27a'); this.stars.position.y = kind === 'bear' ? 2.0 : 1.2; this.root.add(this.stars); }
    if (kind === 'fox') { this.stolen = 0; this.side = Math.random() < 0.5 ? -1 : 1; this.state = 'hide'; }
    if (kind === 'bird') { this.state = 'peck'; }
  }
  set(state) { this.state = state; this.t = 0; }
  face(tx, tz, k) { const want = Math.atan2(tx - this.pos.x, tz - this.pos.z); this.yaw += wrap(want - this.yaw) * Math.min(1, k); this.root.rotation.y = this.yaw; }
  moveDir(sp, dt) { this.pos.x += this.dir.x * sp * dt; this.pos.z += this.dir.z * sp * dt; this.speed = sp; }
  walkAnim(dt, rate) {
    this.phase += dt * rate; const s = Math.sin(this.phase), a = Math.min(1, this.speed / 3) * 0.7;
    const L = this.m.legs; if (L.length && this.state !== 'scrape' && this.state !== 'rear') { L[0].rotation.x = s * a; L[1].rotation.x = -s * a; L[2].rotation.x = -s * a; L[3].rotation.x = s * a; }
    if (this.kind !== 'bird') this.m.pivot.position.y = (SPECS[this.kind]?.legLen || 0) + Math.abs(s) * 0.04 * a;
  }
  update(dt, t, hero) {
    if (!this.alive) return;
    this.t += dt; this.cool = Math.max(0, this.cool - dt);
    const hx = hero.pos.x - this.pos.x, hz = hero.pos.z - this.pos.z, d = Math.hypot(hx, hz);
    if (!this.seen && d < 13) { this.seen = true; this.L.discover(this.kind); }
    this[this.kind](dt, t, hero, d);
    this.walkAnim(dt, 6 + this.speed * 2.2);
  }
  // ----- Bär: bewacht den Honigbaum, kündigt an (! → aufrichten + Brüllen) → stürmt
  bear(dt, t, hero, d) {
    const L = this.L, P = this.m.pivot;
    if (this.state !== 'charge' && this.state !== 'return') this.speed = 0;
    if (this.state === 'idle') { P.rotation.x += (0 - P.rotation.x) * Math.min(1, dt * 4); this.m.head.rotation.x = Math.sin(t * 1.5) * 0.1; if (d < 8.5 && this.cool <= 0 && !hero.down) { this.set('alert'); this.mark.visible = true; SFX.growl(); } }
    else if (this.state === 'alert') { this.face(hero.pos.x, hero.pos.z, dt * 6); this.mark.position.y = 2.3 + Math.abs(Math.sin(this.t * 10)) * 0.2; if (this.t > 0.7) { this.set('rear'); this.mark.visible = false; SFX.roar(); L.game.shake(0.2); } }
    else if (this.state === 'rear') {
      const k = Math.min(1, this.t / 0.35); P.rotation.x = -1.0 * k; this.m.head.rotation.x = 0.5 * k;
      this.m.legs[0].rotation.x = -1.2 * k; this.m.legs[1].rotation.x = -1.0 * k;
      if (this.t < 0.75) { this.face(hero.pos.x, hero.pos.z, dt * 5); this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
      this.showWarn(this.t > 0.15, Math.sin(this.t * 18) > 0);
      if (this.t > 1.1) { this.set('charge'); P.rotation.x = 0; this.m.head.rotation.x = 0; this.showWarn(false); }
    } else if (this.state === 'charge') {
      this.moveDir(8.5, dt); this.dust(dt);
      if (d < 1.15) L.damage(this, 1.6);
      const hit = L.blocked(this.pos, 0.6);
      if (this.t > 1.5 || hit || Math.abs(this.pos.x) > L.HALF + 1) { this.set('recover'); if (hit) { SFX.thud(); L.game.shake(0.25); this.stars.visible = true; } }
    } else if (this.state === 'recover') { this.speed = 0; this.stars.material.rotation += dt * 4; if (this.t > 1.6) { this.stars.visible = false; this.set('return'); } }
    else if (this.state === 'return') { this.face(this.home.x, this.home.z, dt * 5); this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.moveDir(2.2, dt); if (Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) < 0.4 || this.t > 6) { this.set('idle'); this.cool = 1.2; } }
  }
  // ----- Wildschwein: scharrt (rote Linie zeigt die Richtung) → stürmt geradeaus → kracht es gegen ein Hindernis, ist es betäubt
  boar(dt, t, hero, d) {
    const L = this.L;
    if (this.state === 'idle') {
      if (!this.wt || this.wt < 0) { this.wt = 1.5 + this.R() * 2; this.wander = V(this.home.x + (this.R() - 0.5) * 4, 0, this.home.z + (this.R() - 0.5) * 4); }
      this.wt -= dt; const dd = Math.hypot(this.wander.x - this.pos.x, this.wander.z - this.pos.z);
      if (dd > 0.3) { this.face(this.wander.x, this.wander.z, dt * 4); this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.moveDir(1.2, dt); L.pushOut(this.pos, 0.4); } else this.speed = 0;
      if (d < 10 && this.cool <= 0 && !hero.down) { this.set('scrape'); this.mark.visible = true; this.face(hero.pos.x, hero.pos.z, 1); this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); SFX.snort(); }
    } else if (this.state === 'scrape') {
      this.speed = 0; this.m.legs[0].rotation.x = Math.sin(this.t * 22) * 0.8; // Huf scharrt
      if (Math.random() < dt * 14) L.game.fx.dustPuff(this.pos.clone(), 1, 0.6, '#b89a6a');
      this.mark.position.y = 1.4 + Math.abs(Math.sin(this.t * 10)) * 0.15; this.showWarn(true, Math.sin(this.t * 16) > 0);
      if (this.t > 1.05) { this.set('charge'); this.mark.visible = false; this.showWarn(false); SFX.whoosh(); }
    } else if (this.state === 'charge') {
      this.moveDir(11, dt); this.dust(dt);
      if (d < 0.95) L.damage(this, 1.8);
      const hit = L.blocked(this.pos, 0.45);
      if (hit || this.t > 2.0 || Math.abs(this.pos.x) > L.HALF + 0.5) {
        if (hit) { this.set('stunned'); this.stars.visible = true; SFX.thud(); L.game.shake(0.2); L.game.fx.dustPuff(this.pos.clone(), 10, 1.4); this.pos.addScaledVector(this.dir, -0.4); }
        else { this.pos.x = Math.max(-L.HALF - 0.5, Math.min(L.HALF + 0.5, this.pos.x)); this.set('cool'); }
      }
    } else if (this.state === 'stunned') { this.speed = 0; this.stars.material.rotation += dt * 4; this.m.pivot.rotation.z = Math.sin(this.t * 6) * 0.15; if (this.t > 1.8) { this.stars.visible = false; this.m.pivot.rotation.z = 0; this.set('cool'); } }
    else if (this.state === 'cool') { this.speed = 0; if (this.t > 1.6) { this.set('idle'); this.cool = 1.5; this.home.copy(this.pos); } }
  }
  // ----- Fuchs: läuft neben dir her, klaut Münzen, flieht – fang ihn, dann bekommst du sie zurück
  fox(dt, t, hero, d) {
    const L = this.L, hs = Math.max(hero.speed, 2);
    if (this.state === 'hide') { this.root.visible = d < 24; if (Math.abs(hero.pos.z - this.pos.z) < 6 && !hero.down) { this.set('approach'); SFX.yip(); } }
    else if (this.state === 'approach' || this.state === 'alongside') {
      const tx = hero.pos.x + this.side * 1.3, tz = hero.pos.z + 0.3; const dd = Math.hypot(tx - this.pos.x, tz - this.pos.z);
      this.face(tx, tz, dt * 8); this.dir.set(tx - this.pos.x, 0, tz - this.pos.z).normalize(); this.moveDir(Math.min(dd * 4, hs + 3), dt);
      if (dd < 0.6) { if (this.state === 'approach') this.set('alongside'); this.yaw += wrap(hero.yaw - this.yaw) * Math.min(1, dt * 6); this.root.rotation.y = this.yaw; }
      if (this.state === 'approach' && this.t > 6) this.set('leave');
      if (this.state === 'alongside' && this.t > 1.6) {
        if (L.coinsPicked - L.coinsLost > 0) {
          const n = Math.min(10, L.coinsPicked - L.coinsLost); this.stolen = n; L.foxSteal(n, this); this.set('flee');
          this.dir.set(-this.side * 0.4, 0, 1).normalize();
        } else { this.set('leave'); }
      }
    } else if (this.state === 'flee') {
      const sp = Math.max(3.6, (L.heroMax || 5.2) * 0.78);
      this.turnT = (this.turnT || 0) - dt; if (this.turnT <= 0) { this.turnT = 1.2; const a = (this.R() - 0.5) * 1.2; this.dir.set(Math.sin(a) - Math.sign(this.pos.x) * 0.3, 0, Math.cos(a)).normalize(); }
      this.moveDir(sp, dt); this.pos.x = Math.max(-L.HALF, Math.min(L.HALF, this.pos.x)); this.yaw = Math.atan2(this.dir.x, this.dir.z); this.root.rotation.y = this.yaw; L.pushOut(this.pos, 0.3);
      this.m.tail.rotation.y = Math.sin(t * 14) * 0.4;
      if (d < 1.0) { L.foxCaught(this.stolen, this); this.stolen = 0; this.set('dazed'); this.stars.visible = true; }
      else if (this.t > 9 || (L.L && this.pos.z > L.L - 2)) { L.foxEscaped(this.stolen); this.set('leave'); }
    } else if (this.state === 'dazed') { this.speed = 0; this.stars.material.rotation += dt * 5; if (this.t > 1.2) { this.stars.visible = false; this.set('leave'); } }
    else if (this.state === 'leave') { this.dir.set(Math.sign(this.pos.x || 1), 0, 0.3).normalize(); this.yaw = Math.atan2(this.dir.x, this.dir.z); this.root.rotation.y = this.yaw; this.moveDir(6, dt); if (Math.abs(this.pos.x) > L.HALF + 4) { this.alive = false; this.root.visible = false; } }
  }
  // ----- Deko: Hase hoppelt weg, Vogel fliegt auf
  rabbit(dt, t, hero, d) {
    if (d < 4 && this.state !== 'flee') { this.set('flee'); this.dir.set(-(hero.pos.x - this.pos.x), 0, -(hero.pos.z - this.pos.z)).normalize(); }
    if (this.state === 'flee') { this.moveDir(5, dt); this.yaw = Math.atan2(this.dir.x, this.dir.z); this.root.rotation.y = this.yaw; this.pos.y = Math.abs(Math.sin(this.t * 12)) * 0.25; this.L.pushOut(this.pos, 0.2); if (this.t > 1.4) { this.set('idle'); this.pos.y = 0; } }
    else { this.speed = 0; this.m.head.rotation.x = Math.sin(t * 3 + this.phase) * 0.2; }
  }
  bird(dt, t, hero, d) {
    const w = this.m.wings;
    if (this.state === 'peck') { this.speed = 0; this.m.head.position.y = 0.24 - Math.max(0, Math.sin(t * 5 + this.phase)) * 0.08; if (d < 5) { this.set('fly'); this.dir.set(this.R() - 0.5, 0, this.R() - 0.5).normalize(); SFX.flap(); } }
    else { this.pos.y += dt * 3.5; this.pos.x += this.dir.x * dt * 4; this.pos.z += this.dir.z * dt * 4; this.yaw = Math.atan2(this.dir.x, this.dir.z); this.root.rotation.y = this.yaw; w[0].rotation.z = Math.sin(t * 30) * 0.9; w[1].rotation.z = -Math.sin(t * 30) * 0.9; if (this.t > 3) { this.alive = false; this.root.visible = false; } }
  }
  showWarn(on, blink = true) {
    if (!this.warn) return; this.warn.visible = on; if (!on) return;
    this.warn.position.copy(this.pos); this.warn.rotation.y = Math.atan2(this.dir.x, this.dir.z); this.warn.material.opacity = blink ? 0.45 : 0.25;
  }
  dust(dt) { if (Math.random() < dt * 16) this.L.game.fx.dustPuff(this.pos.clone(), 1, 0.8, '#c8b088'); }
}

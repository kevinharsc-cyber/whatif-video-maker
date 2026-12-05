// Gefahren der Abschnitte Riverlands & Ancient Forest
// Schlamm, Fluss mit Strömung + Treibholz, Abgründe (einstürzende Brücken/Plattformen, Sprung-Lücken),
// rollende Felsen, gleitende Mauern, Stachelfallen, Energiefelder. Alles wird vorher angekündigt.
import * as THREE from 'three';
import * as M from './models.js';
import { SFX } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RED = new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false });
const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; o.receiveShadow = true; return o; };
let waterTex = null;
const water = () => waterTex || (waterTex = M.waterTexture());

class Hazard {
  constructor(L) { this.L = L; this.g = new THREE.Group(); L.g.add(this.g); }
  update() {} affect() {} collide() {}
}
// ---------------------------------------------------------------- Schlamm: bremst
export class Mud extends Hazard {
  constructor(L, x, z, r) {
    super(L); this.x = x; this.z = z; this.r = r; this.z0 = z - r; this.z1 = z + r;
    const g = new THREE.CircleGeometry(r, 24); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); const k = 1 + 0.12 * Math.sin(a * 5 + x); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
    g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, M.mat('#5a3d22', { roughness: 0.25, metalness: 0.1 })); m.position.set(x, 0.04, z); m.receiveShadow = true; this.g.add(m);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12 + Math.random() * 0.1, 8, 6), M.mat('#6b4a2a', { roughness: 0.3 })); const a = Math.random() * 6.28, rr = Math.random() * r * 0.8; b.position.set(x + Math.cos(a) * rr, 0.02, z + Math.sin(a) * rr); b.scale.y = 0.4; this.g.add(b); }
  }
  affect(p, mv, hero) { if (!hero.airborne && Math.hypot(p.x - this.x, p.z - this.z) < this.r) { mv.slow *= 0.48; mv.mud = true; } }
}
// ---------------------------------------------------------------- Fluss: Strömung schiebt seitlich, Baumstämme treiben quer
export class Stream extends Hazard {
  constructor(L, z, width, dir) {
    super(L); this.z0 = z - width / 2; this.z1 = z + width / 2; this.dir = dir; this.logs = []; this.spawnT = 0.5; this.z = z; this.width = width;
    const tex = water().clone(); tex.needsUpdate = true; tex.repeat.set(6, width / 3); this.tex = tex;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(60, width), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }));
    w.rotation.x = -Math.PI / 2; w.position.set(0, 0.12, z); this.g.add(w);
    for (const s of [-1, 1]) { const bank = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.5), M.mat('#8a6a42')); bank.rotation.x = -Math.PI / 2; bank.position.set(0, 0.02, z + s * width / 2); this.g.add(bank); }
    // Pfeile zeigen die Strömung
    for (let i = -2; i <= 2; i++) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 3), new THREE.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.5 })); a.rotation.set(-Math.PI / 2, 0, -dir * Math.PI / 2); a.position.set(i * 3, 0.14, z); this.g.add(a); }
  }
  spawnLog() {
    const len = 2.4 + this.L.R() * 1.2; const m = new THREE.Mesh(M.logObstacleGeo(len, Math.floor(this.L.R() * 9)), M.VC); m.castShadow = true;
    const lz = this.z + (this.L.R() - 0.5) * (this.width - 1.4); m.position.set(-this.dir * (this.L.HALF + 5), 0.02, lz); this.g.add(m);
    this.logs.push({ m, len, sp: 2.6 + this.L.R() * 1.6 });
  }
  update(dt, t, hero) {
    this.tex.offset.x -= this.dir * dt * 0.25;
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 2.6 + this.L.R() * 1.6; this.spawnLog(); }
    for (let i = this.logs.length - 1; i >= 0; i--) {
      const l = this.logs[i]; l.m.position.x += this.dir * l.sp * dt; l.m.position.y = 0.02 + Math.sin(t * 2 + i) * 0.04; l.m.rotation.y = Math.sin(t + i) * 0.04;
      const p = hero.pos; if (!hero.airborne && Math.abs(p.z - l.m.position.z) < 0.5 + hero.radius && Math.abs(p.x - l.m.position.x) < l.len / 2 + hero.radius) this.L.damage({ pos: l.m.position, dir: V(this.dir, 0, 0) }, 1.4);
      if (Math.abs(l.m.position.x) > this.L.HALF + 7) { this.g.remove(l.m); l.m.geometry.dispose(); this.logs.splice(i, 1); }
    }
  }
  affect(p, mv, hero) {
    if (hero.airborne || p.z < this.z0 || p.z > this.z1) return;
    mv.slow *= 0.68; mv.pushX += this.dir * 2.3; mv.water = true;
  }
}
// ---------------------------------------------------------------- Abgrund mit einstürzender Brücke / Plattformen / Sprung-Lücke
export class Chasm extends Hazard {
  constructor(L, z, kind, look) {
    super(L); this.kind = kind; this.look = look;
    const len = kind === 'gap' ? 2.3 : kind === 'platforms' ? 6.6 : 5.2; this.z0 = z; this.z1 = z + len; this.supports = [];
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(60, len), look === 'river' ? new THREE.MeshStandardMaterial({ map: water(), color: '#4a7aa8', roughness: 0.2 }) : new THREE.MeshBasicMaterial({ color: '#06090c' }));
    deep.rotation.x = -Math.PI / 2; deep.position.set(0, look === 'river' ? -1.6 : -3.4, z + len / 2); this.g.add(deep);
    for (const s of [0, 1]) { const edge = box(60, 0.2, 0.3, M.mat(look === 'river' ? '#7a5a3a' : '#5b5f66')); edge.position.set(0, -0.08, s ? this.z1 : this.z0); this.g.add(edge); }
    const H = L.HALF;
    if (kind === 'bridge') {
      const bx = (L.R() - 0.5) * (H * 1.1), w = 2.5, segs = Math.ceil((len + 0.6) / 0.9);
      for (let i = 0; i < segs; i++) {
        const z0 = this.z0 - 0.3 + i * 0.9, z1 = z0 + 0.9, pl = box(w, 0.14, 0.84, M.mat(i % 2 ? '#a8743f' : '#93622f', { roughness: 0.9 }));
        pl.position.set(bx, -0.04, (z0 + z1) / 2); pl.rotation.y = (L.R() - 0.5) * 0.05; this.g.add(pl);
        this.supports.push({ x0: bx - w / 2, x1: bx + w / 2, z0, z1, m: pl, collapse: i > 0 && i < segs - 1, t: 0, state: 'ok', y0: -0.04 });
      }
      for (const s of [-1, 1]) for (const zz of [this.z0 - 0.3, this.z1 + 0.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1), M.mat('#6b4426')); p.position.set(bx + s * (w / 2 + 0.05), 0.5, zz); p.castShadow = true; this.g.add(p); }
      for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len + 0.6), M.mat('#d9b071')); rope.rotation.x = Math.PI / 2; rope.position.set(bx + s * (w / 2 + 0.05), 0.85, (this.z0 + this.z1) / 2); this.g.add(rope); }
    } else if (kind === 'platforms') {
      const xs = [(L.R() - 0.5) * 3, 0, 0], n = 3, step = len / n; xs[1] = xs[0] + (L.R() < 0.5 ? -1 : 1) * 1.2; xs[2] = xs[1] + (xs[1] > xs[0] ? -1 : 1) * 1.1;
      for (let i = 0; i < n; i++) {
        const z0 = this.z0 + i * step + 0.1, z1 = z0 + step - 0.2, x = Math.max(-H + 1.6, Math.min(H - 1.6, xs[i]));
        const pl = new THREE.Group(); const top = box(2.6, 0.3, z1 - z0, M.mat('#8f8a80', { roughness: 0.95 })); top.position.y = -0.15; pl.add(top);
        const col = box(1.6, 3, (z1 - z0) * 0.6, M.mat('#6f6a62')); col.position.y = -1.8; pl.add(col);
        const runes = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.2), new THREE.MeshBasicMaterial({ color: '#7dffd0', transparent: true, opacity: 0.6 })); runes.rotation.x = -Math.PI / 2; runes.position.y = 0.01; pl.add(runes);
        pl.position.set(x, 0, (z0 + z1) / 2); this.g.add(pl);
        this.supports.push({ x0: x - 1.3, x1: x + 1.3, z0: z0 - 0.1 - (i === 0 ? 0.3 : 0), z1: z1 + 0.1 + (i === n - 1 ? 0.3 : 0), m: pl, collapse: true, t: 0, state: 'ok', y0: 0 }); // lückenlos
      }
    } else if (kind === 'gap') { // Sprung-Lücke: Kanten mit Leuchtstreifen
      for (const s of [0, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 0.25), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.7 })); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.03, s ? this.z1 + 0.25 : this.z0 - 0.25); this.g.add(r); }
    }
  }
  onSupport(p) { for (const s of this.supports) if (s.state !== 'gone' && s.state !== 'fall' && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) return s; return null; }
  update(dt, t, hero) {
    const on = !hero.airborne && hero.sink <= 0 ? this.onSupport(hero.pos) : null;
    for (const s of this.supports) {
      if (!s.collapse) continue;
      if (s.state === 'ok' && on === s) { s.state = 'shake'; s.t = 0; SFX.creak(); }
      if (s.state === 'shake') { s.t += dt; s.m.position.y = s.y0 + Math.sin(s.t * 60) * 0.03; s.m.rotation.z = Math.sin(s.t * 40) * 0.03; if (s.t > (this.kind === 'bridge' ? 0.45 : 1.0)) { s.state = 'fall'; s.t = 0; SFX.crumble(); } }
      if (s.state === 'fall') { s.t += dt; s.m.position.y = s.y0 - s.t * s.t * 9; s.m.rotation.x += dt * 1.5; if (s.t > 0.8) { s.state = 'gone'; s.m.visible = false; s.t = 0; } }
      if (s.state === 'gone') { s.t += dt; if (s.t > 4 && !(hero.pos.z > s.z0 - 1 && hero.pos.z < s.z1 + 1)) { s.state = 'ok'; s.m.visible = true; s.m.position.y = s.y0; s.m.rotation.set(0, 0, 0); } }
    }
  }
  affect(p, mv, hero) {
    if (hero.airborne || p.z < this.z0 || p.z > this.z1) return;
    if (!this.onSupport(p)) mv.pit = this;
  }
}
// ---------------------------------------------------------------- Kaputte Brücke: mit Holz aus dem Rucksack reparieren
// Vor der Schlucht liegt ein Reparatur-Platz. Wer dort mit genug Holz steht, baut die Brücke Brett für Brett.
export class BrokenBridge extends Chasm {
  constructor(L, z, look, need) {
    super(L, z, 'broken', look); this.need = need; this.fixed = false; this.buildT = -1; this.planks = [];
    const w = 2.8, len = this.z1 - this.z0, bx = 0; this.bx = bx;
    const wood = M.mat('#93622f', { roughness: 0.9 }), dark = M.mat('#6b4426');
    for (const s of [-1, 1]) for (const zz of [this.z0 - 0.3, this.z1 + 0.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2), dark); p.position.set(bx + s * (w / 2 + 0.05), 0.5, zz); p.castShadow = true; this.g.add(p); }
    // zwei abgebrochene Bretter hängen herab
    for (const [zz, rx] of [[this.z0 + 0.3, 0.9], [this.z1 - 0.3, -0.9]]) { const pl = box(w, 0.12, 0.8, wood); pl.position.set(bx, -0.5, zz); pl.rotation.x = rx; this.g.add(pl); }
    // neue Bretter (erst unsichtbar)
    const segs = Math.ceil((len + 0.6) / 0.9);
    for (let i = 0; i < segs; i++) { const z0 = this.z0 - 0.3 + i * 0.9, pl = box(w, 0.14, 0.84, M.mat(i % 2 ? '#c8945a' : '#b8844a', { roughness: 0.9 })); pl.position.set(bx, -0.04, z0 + 0.45); pl.visible = false; this.g.add(pl); this.planks.push({ m: pl, z0, z1: z0 + 0.9 }); }
    // Reparatur-Platz mit Schild
    this.pad = { x: bx + 2.6, z: this.z0 - 2.0, r: 1.3 };
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 32), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(this.pad.x, 0.05, this.pad.z); this.g.add(ring); this.ring = ring;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.18, toneMapped: false, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(this.pad.x, 0.04, this.pad.z); this.g.add(disc);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), new THREE.MeshStandardMaterial({ map: M.labelTexture([[`🌉 ${need} 🪵`, 110, '#ffe08a']], { w: 512, h: 214, bg: '#4a2d16' }), transparent: true, side: THREE.DoubleSide }));
    sign.position.set(this.pad.x + 1.6, 1.6, this.pad.z + 0.2); sign.rotation.y = Math.PI + 0.3; this.g.add(sign); this.sign = sign;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.6, 6), dark); post.position.set(this.pad.x + 1.6, 0.8, this.pad.z + 0.25); post.castShadow = true; this.g.add(post);
    for (let i = 0; i < 3; i++) { const p = box(1.1, 0.1, 0.24, wood); p.position.set(this.pad.x - 1.6, 0.06 + i * 0.1, this.pad.z + (i % 2) * 0.06); this.g.add(p); }
  }
  update(dt, t, hero) {
    const L = this.L;
    if (!this.fixed) {
      this.ring.material.opacity = 0.5 + 0.4 * Math.sin(t * 5);
      const on = Math.hypot(hero.pos.x - this.pad.x, hero.pos.z - this.pad.z) < this.pad.r && !hero.airborne;
      if (on && this.buildT < 0 && L.started && !L.ended) {
        const st = L.game.state, have = st.bag.wood || 0;
        if (have >= this.need) { st.bag.wood -= this.need; L.game.onWood(); this.buildT = 0; SFX.upgrade(); L.game.ui.toast('🔨 Die Brücke wird repariert!', true); }
        else if (!this.warned || performance.now() - this.warned > 3000) { this.warned = performance.now(); SFX.error(); L.game.ui.toast(`🌉 Du brauchst ${this.need} Holz im Rucksack (du hast ${have})`); }
      }
    }
    if (this.buildT >= 0 && !this.fixed) {
      this.buildT += dt; const n = Math.min(this.planks.length, Math.floor(this.buildT / 0.12));
      this.planks.forEach((p, i) => { if (i < n && !p.m.visible) { p.m.visible = true; p.m.position.y = 0.6; SFX.pop(2 + (i % 3)); L.game.fx.dustPuff(new THREE.Vector3(this.bx, 0.2, p.m.position.z), 3, 0.8, '#c8a878'); } if (p.m.visible) p.m.position.y += (-0.04 - p.m.position.y) * Math.min(1, dt * 14); });
      if (n >= this.planks.length) { this.fixed = true; this.ring.visible = false; for (const p of this.planks) this.supports.push({ x0: this.bx - 1.4, x1: this.bx + 1.4, z0: p.z0, z1: p.z1, m: p.m, collapse: false, state: 'ok', y0: -0.04 }); L.repaired = true; SFX.built(); L.game.ui.toast('🌉 Brücke repariert – weiter geht’s!', true); L.game.ui.runHud(); }
    }
  }
}
// ---------------------------------------------------------------- Rollender Felsen: rote Linie + Grollen, dann rollt er quer über den Weg
export class Boulder extends Hazard {
  constructor(L, z) {
    super(L); this.z = z; this.z0 = z - 1.2; this.z1 = z + 1.2; this.state = 'wait'; this.t = 0; this.side = L.R() < 0.5 ? -1 : 1; this.cool = 0;
    this.band = new THREE.Mesh(new THREE.PlaneGeometry(L.HALF * 2 + 2, 2), RED.clone()); this.band.rotation.x = -Math.PI / 2; this.band.position.set(0, 0.05, z); this.band.visible = false; this.g.add(this.band);
    this.rock = new THREE.Mesh(M.rockGeo(77), M.VC); this.rock.scale.setScalar(1.1); this.rock.castShadow = true; this.rock.visible = false; this.g.add(this.rock);
  }
  update(dt, t, hero) {
    this.t += dt; this.cool -= dt; const L = this.L, near = hero.pos.z > this.z - 15 && hero.pos.z < this.z + 1.5;
    if (this.state === 'wait' && near && this.cool <= 0) { this.state = 'warn'; this.t = 0; this.band.visible = true; SFX.rumble(); }
    if (this.state === 'warn') { this.band.material.opacity = 0.2 + 0.25 * (Math.sin(this.t * 16) > 0 ? 1 : 0); L.game.shake(0.05); if (this.t > 1.3) { this.state = 'roll'; this.t = 0; this.rock.visible = true; this.rock.position.set(this.side * (L.HALF + 4), 0.9, this.z); } }
    if (this.state === 'roll') {
      this.rock.position.x -= this.side * 8.5 * dt; this.rock.rotation.z += this.side * 8.5 * dt;
      if (Math.random() < dt * 10) L.game.fx.dustPuff(this.rock.position.clone().setY(0.1), 1, 1);
      const p = hero.pos; if (Math.hypot(p.x - this.rock.position.x, p.z - this.z) < 1.0 + hero.radius && p.y < 1.4) L.damage({ pos: this.rock.position, dir: V(-this.side, 0, 0.3) }, 2);
      if (Math.abs(this.rock.position.x) > L.HALF + 5) { this.state = 'wait'; this.rock.visible = false; this.band.visible = false; this.cool = 3.2; this.side *= -1; }
    }
  }
}
// ---------------------------------------------------------------- Gleitende Steinmauer
export class Wall extends Hazard {
  constructor(L, z) {
    super(L); this.z = z; this.z0 = z - 0.8; this.z1 = z + 0.8; this.ph = L.R() * 6; this.w = 0.8 + L.R() * 0.5; this.A = L.HALF - 1.6; this.x = 0; this.vx = 0;
    this.m = new THREE.Group(); const b = box(3.0, 1.9, 1.1, M.mat('#8a857a', { roughness: 0.95 })); b.position.y = 0.95; this.m.add(b);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: '#7dffd0', transparent: true, opacity: 0.75 })); r.position.set(-0.9 + i * 0.9, 1.1, -0.56); r.rotation.y = Math.PI; this.m.add(r); }
    const rail = box(L.HALF * 2, 0.08, 0.4, M.mat('#5b5f66')); rail.position.set(0, 0.04, z); this.g.add(rail); this.g.add(this.m);
  }
  update(dt, t) { const nx = Math.sin(t * this.w + this.ph) * this.A; this.vx = (nx - this.x) / Math.max(dt, 1e-4); this.x = nx; this.m.position.set(nx, 0, this.z); }
  collide(p, r) {
    const hx = 1.5 + r, hz = 0.55 + r, dx = p.x - this.x, dz = p.z - this.z;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz && p.y < 1.9) {
      const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
      if (ox < oz) { p.x = this.x + Math.sign(dx || 1) * hx; if (Math.sign(this.vx) === Math.sign(dx) && Math.abs(this.vx) > 1.2) this.L.damage({ pos: V(this.x, 0, this.z), dir: V(Math.sign(dx), 0, 0) }, 1.5); }
      else p.z = this.z + Math.sign(dz || -1) * hz;
    }
  }
  blocks(pos, r) { return Math.abs(pos.x - this.x) < 1.5 + r && Math.abs(pos.z - this.z) < 0.55 + r; }
}
// ---------------------------------------------------------------- Stachelfalle (leuchtet rot, bevor sie zusticht)
const SPIKE = new THREE.ConeGeometry(0.09, 0.55, 6);
export class Trap extends Hazard {
  constructor(L, x, z) {
    super(L); this.x = x; this.z = z; this.z0 = z - 1; this.z1 = z + 1; this.off = L.R() * 2.6; this.T = 2.6; this.state = 'down';
    const plate = box(1.8, 0.06, 1.8, M.mat('#6f6a62', { roughness: 0.9 })); plate.position.set(x, 0.03, z); this.g.add(plate);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), RED.clone()); this.glow.rotation.x = -Math.PI / 2; this.glow.position.set(x, 0.07, z); this.glow.visible = false; this.g.add(this.glow);
    this.sp = new THREE.Group(); this.sp.position.set(x, -0.5, z); this.g.add(this.sp);
    const sm = M.mat('#d8dde2', { metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(SPIKE, sm); c.position.set((i - 1) * 0.55, 0.27, (j - 1) * 0.55); c.castShadow = true; this.sp.add(c); }
  }
  update(dt, t, hero) {
    const p = (t + this.off) % this.T; const st = p < 1.4 ? 'down' : p < 2.0 ? 'warn' : 'up';
    if (st !== this.state) { this.state = st; if (st === 'up' && Math.abs(hero.pos.z - this.z) < 12) SFX.spikes(); }
    this.glow.visible = st !== 'down'; this.glow.material.opacity = st === 'warn' ? (Math.sin(t * 30) > 0 ? 0.5 : 0.2) : 0.3;
    const ty = st === 'up' ? 0 : st === 'warn' ? -0.42 : -0.5; this.sp.position.y += (ty - this.sp.position.y) * Math.min(1, dt * (st === 'up' ? 30 : 8));
    if (st === 'up' && Math.abs(hero.pos.x - this.x) < 0.9 + hero.radius * 0.5 && Math.abs(hero.pos.z - this.z) < 0.9 + hero.radius * 0.5 && hero.pos.y < 0.5) this.L.damage({ pos: V(this.x, 0, this.z) }, 1.3);
  }
}
// ---------------------------------------------------------------- Energiefeld (flackert kurz vor dem Einschalten)
export class Energy extends Hazard {
  constructor(L, z) {
    super(L); this.z = z; this.z0 = z - 0.8; this.z1 = z + 0.8; this.off = L.R() * 3.2; this.T = 3.2;
    const H = L.HALF + 0.3;
    for (const s of [-1, 1]) { const p = box(0.5, 2.4, 0.5, M.mat('#5b5f66')); p.position.set(s * H, 1.2, z); this.g.add(p); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: '#c58bff' })); orb.position.set(s * H, 2.6, z); this.g.add(orb); }
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 2.2), new THREE.MeshBasicMaterial({ color: '#b46bff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.beam.position.set(0, 1.1, z); this.g.add(this.beam);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 0.3), new THREE.MeshBasicMaterial({ color: '#7d3bd0', transparent: true, opacity: 0.6 })); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.04, z); this.g.add(line);
  }
  update(dt, t, hero) {
    const p = (t + this.off) % this.T; this.on = p < 1.5; const warn = p > 2.6;
    this.beam.visible = this.on || (warn && Math.sin(t * 40) > 0.3); this.beam.material.opacity = this.on ? 0.42 + Math.sin(t * 25) * 0.1 : 0.15;
    if (this.on && Math.abs(hero.pos.z - this.z) < 0.3 + hero.radius && hero.pos.y < 2) {
      const back = hero.pos.z < this.z ? -1 : 1; hero.pos.z = this.z + back * (0.32 + hero.radius); SFX.zap();
      this.L.damage({ pos: V(hero.pos.x, 0, this.z), dir: V(0, 0, back) }, 1.6);
    }
  }
}

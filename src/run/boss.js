// Bosse: Eichhörnchen-König (Level 10), Keilerkönig (Level 20), Waldwächter (Level 30)
// Jeder Boss braucht 3 Axt-Treffer – aber nur in seinem verwundbaren Moment.
import * as THREE from 'three';
import * as M from './models.js';
import { SFX } from './audio.js';
import { makeAnimalModel, warnStrip } from './creatures.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const redMat = () => new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false });
function marker(r) { const g = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 28), redMat()); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r, 32), new THREE.MeshBasicMaterial({ color: '#ff5a3a', toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; g.add(disc, ring); g.userData.disc = disc; g.r = r; return g; }
function stars() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '90px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💫', 64, 64); const t = new THREE.CanvasTexture(c); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(1.2, 1.2, 1); s.visible = false; s.renderOrder = 20; return s; }
function glowSwap(root, on, t) { root.traverse((c) => { if (c.isMesh && c.material && c.material.emissive) { if (!c.userData.m0) c.userData.m0 = c.material; if (on) { if (!c.userData.mg) { c.userData.mg = c.userData.m0.clone(); c.userData.mg.emissive = new THREE.Color('#ffe060'); } c.material = c.userData.mg; c.material.emissiveIntensity = 0.25 + 0.25 * Math.sin(t * 12); } else c.material = c.userData.m0; } }); }

class Boss {
  constructor(L, name) { this.L = L; this.name = name; this.hp = 3; this.maxHp = 3; this.state = 'intro'; this.t = 0; this.g = new THREE.Group(); L.g.add(this.g); this.vuln = false; this.dead = false; this.flashT = 0; this.markers = []; }
  set(s) { this.state = s; this.t = 0; }
  hit() {
    if (!this.vuln || this.dead) return false;
    this.hp--; this.vuln = false; this.flashT = 0.5; SFX.bossHit(); this.L.game.shake(0.4); this.L.game.vibrate(80);
    this.L.game.fx.sparkle(this.hitPos().clone(), 24, '#ffe27a', 4); this.L.game.ui.bossBar(this);
    if (this.hp <= 0) { this.dead = true; this.clearMarkers(); this.set('defeat'); SFX.bossWin(); } else this.onHit();
    return true;
  }
  flash(root, dt) { if (this.flashT > 0) { this.flashT -= dt; root.visible = Math.floor(this.flashT * 20) % 2 === 0; } else root.visible = true; }
  clearMarkers() { for (const m of this.markers) this.g.remove(m); this.markers.length = 0; }
}

// ================================================================ 1) Eichhörnchen-König
// Er sitzt auf dem Baumstumpf vor dem Ausgang und versperrt ihn. Angriffe: Eichel-Salven (rote Kreise) und rollende Riesenzapfen (rote Bahn).
// Treffen kann man ihn nur am Boden: goldene Eichel aufheben → zur Blaskanone tragen → Schuss holt ihn vom Stumpf → Axt! (3 Treffer)
const CANNON = { x: -7.2, z: 1.6 }, GROUND = V(0, 0, 4.9);
export class Squirrel extends Boss {
  constructor(L) {
    super(L, 'Eichhörnchen-König');
    this.home = V(0, 3.2, 7.5); this.exitGate = true; this.exitOpen = false;
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 3.2, 16), M.mat('#7a4f2c', { roughness: 0.9 })); stump.position.set(0, 1.6, 7.5); stump.castShadow = true; stump.receiveShadow = true; this.g.add(stump);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.52, 0.1, 16), M.mat('#e8c088')); top.position.set(0, 3.22, 7.5); this.g.add(top);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.25 + i * 0.25, 0.02, 4, 24), M.mat('#c49a62')); r.rotation.x = Math.PI / 2; r.position.set(0, 3.28, 7.5); this.g.add(r); }
    L.addCollider(0, 7.5, 1.8);
    for (let i = 0; i < 10; i++) { const a = this.acorn(); a.position.set(2.6 + (Math.random() - 0.5) * 0.9, 0.12 + (i > 6 ? 0.15 : 0), 5.6 + (Math.random() - 0.5) * 0.9); this.g.add(a); }
    // Ausgangstor hinter dem Stumpf
    const wood = M.mat('#7a4f2c'), dark = M.mat('#5a3a1e');
    const gate = new THREE.Group(); gate.position.set(0, 0, 12.4); this.g.add(gate);
    for (const sx of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.4, 8), dark); p.position.set(sx, 1.7, 0); p.castShadow = true; gate.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 0.4), dark); beam.position.y = 3.3; beam.castShadow = true; gate.add(beam);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: M.labelTexture([['AUSGANG', 100, '#ffe08a']], { w: 512, h: 128, bg: '#4a2d16' }), transparent: true, side: THREE.DoubleSide })); lbl.position.set(0, 3.3, -0.22); lbl.rotation.y = Math.PI; gate.add(lbl);
    this.doors = [-1, 1].map((sd) => { const piv = new THREE.Group(); piv.position.set(sd * 1.55, 0, 0); gate.add(piv); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.6, 0.12), wood); b.position.set(-sd * (0.2 + i * 0.38), 1.35, 0); b.castShadow = true; piv.add(b); } const x = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.14), dark); x.position.set(-sd * 0.75, 1.4, -0.08); x.rotation.z = sd * 0.9; piv.add(x); piv.userData.sd = sd; return piv; });
    // Blaskanone
    const cn = new THREE.Group(); cn.position.set(CANNON.x, 0, CANNON.z); cn.rotation.y = Math.atan2(0 - CANNON.x, 7.5 - CANNON.z); this.g.add(cn); this.cannon = cn;
    const cart = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 1.4), wood); cart.position.y = 0.45; cart.castShadow = true; cn.add(cart);
    for (const sx of [-0.62, 0.62]) for (const sz of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.32, sz); w.castShadow = true; cn.add(w); }
    const barrel = new THREE.Group(); barrel.position.set(0, 0.85, 0); barrel.rotation.x = -0.55; cn.add(barrel); this.barrel = barrel;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.8, 14), M.mat('#c9a35a', { metalness: 0.6, roughness: 0.35 })); tube.rotation.x = Math.PI / 2; tube.position.z = 0.5; tube.castShadow = true; barrel.add(tube);
    const bell = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.08, 6, 16), M.mat('#8a6a2a', { metalness: 0.6 })); bell.position.z = 1.38; barrel.add(bell);
    const bellows = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), M.mat('#a83a2a', { roughness: 0.8 })); bellows.scale.set(1, 0.8, 1); bellows.position.z = -0.55; barrel.add(bellows); this.bellows = bellows;
    this.cRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 32), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); this.cRing.rotation.x = -Math.PI / 2; this.cRing.position.set(CANNON.x, 0.05, CANNON.z); this.g.add(this.cRing);
    L.addCollider(CANNON.x, CANNON.z, 0.9);
    // Riesenzapfen + Warnbahn
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 10), M.mat('#7a4a22', { roughness: 0.9, flatShading: true })); this.cone.rotation.z = Math.PI / 2; this.cone.visible = false; this.cone.castShadow = true; this.g.add(this.cone);
    this.coneWarn = warnStrip(26, 2.0); this.coneWarn.visible = false; this.g.add(this.coneWarn);
    // das Eichhörnchen
    const m = makeAnimalModel('squirrel'); this.m = m; this.root = m.root; this.root.scale.setScalar(1.9);
    m.tail.scale.set(1.6, 2.2, 1.1); m.tail.rotation.x = -1.1; m.tail.position.y += 0.15;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 6, 1, true), M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })); crown.position.set(0, 0.22, 0); m.head.add(crown);
    this.root.position.copy(this.home); this.root.rotation.y = Math.PI; this.g.add(this.root); this.stars = stars(); this.stars.position.y = 1.3; this.root.add(this.stars);
    this.flying = []; this.volley = 0; this.round = 0; this.goldT = 3; this.shot = null; this.cHint = 0;
  }
  acorn() { const g = new THREE.Group(); const n = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), M.mat('#a8642a')); n.scale.set(1, 1.2, 1); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.mat('#6b4426')); cap.position.y = 0.06; g.add(n, cap); g.children.forEach((c) => (c.castShadow = true)); return g; }
  goldAcorn() {
    const g = new THREE.Group(), a = this.acorn(); a.scale.setScalar(2.1); a.position.y = 0.45; a.children[0].material = M.mat('#ffcf3a', { metalness: 0.7, roughness: 0.25, emissive: '#7a5000', emissiveIntensity: 0.5 }); g.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 6, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending })); b.position.y = 3; g.add(b); g.userData.beacon = b; return g;
  }
  hitPos() { return this.root.position.clone().add(V(0, 0.8, 0)); }
  canHit(hero) { return this.vuln && Math.hypot(hero.pos.x - this.root.position.x, hero.pos.z - this.root.position.z) < 2.0; }
  onHit() { this.set('hurt'); this.round++; }
  onStump() { return ['intro', 'aim', 'throw', 'cone'].includes(this.state); }
  update(dt, t, hero) {
    this.t += dt; const L = this.L, r = this.root, P = this.m.pivot, G = L.game;
    const face = (x, z, k = 6) => { const want = Math.atan2(x - r.position.x, z - r.position.z); r.rotation.y += wrap(want - r.rotation.y) * Math.min(1, dt * k); };
    P.rotation.x = ['down', 'fall', 'climb', 'hurt', 'defeat'].includes(this.state) ? 0 : -0.9; // sitzt aufrecht
    this.m.tail.rotation.y = Math.sin(t * 3) * 0.2;
    // ---- goldene Eichel taucht auf
    const goldLive = L.items.some((i) => i.kind === 'gold' && i.live) || L.carrying?.kind === 'gold' || this.shot;
    if (!this.dead && !goldLive && this.onStump()) { this.goldT -= dt; if (this.goldT <= 0) { this.goldT = 5; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, rr = 5 + Math.random() * 4; L.addItem('gold', Math.cos(a) * rr * 1.2, Math.max(-10, Math.sin(a) * rr), { mesh: this.goldAcorn() }); SFX.pop(6); if (!this.goldHint) { this.goldHint = 1; G.ui.toast('🌰 Eine goldene Eichel! Bring sie zur Blaskanone!', true); } } }
    // ---- Blaskanone
    const carryGold = L.carrying?.kind === 'gold', nearC = Math.hypot(hero.pos.x - CANNON.x, hero.pos.z - CANNON.z) < 2.0;
    this.cRing.material.opacity = carryGold ? 0.5 + 0.35 * Math.sin(t * 8) : 0;
    if (carryGold && nearC) {
      if (this.onStump()) {
        L.useCarry(); this.bellows.scale.set(1.3, 0.5, 1.3);
        const from = this.barrel.localToWorld(V(0, 0, 1.4)); const sh = this.acorn(); sh.scale.setScalar(2); sh.position.copy(from); this.g.add(sh);
        this.shot = { m: sh, from, t: 0 }; SFX.whoosh(); SFX.thud(); G.shake(0.25); G.fx.dustPuff(from.clone(), 10, 1.5, '#fff0c0'); this.barrel.position.z = -0.3;
      } else if (performance.now() - this.cHint > 2500) { this.cHint = performance.now(); G.ui.toast('Warte, bis er wieder oben sitzt!'); }
    }
    this.bellows.scale.lerp(V(1, 0.8, 1), Math.min(1, dt * 4)); this.barrel.position.z += (0 - this.barrel.position.z) * Math.min(1, dt * 5);
    if (this.shot) {
      const S = this.shot; S.t += dt; const k = Math.min(1, S.t / 0.6), to = this.root.position.clone().add(V(0, 0.8, 0));
      S.m.position.lerpVectors(S.from, to, k); S.m.position.y += Math.sin(k * Math.PI) * 2; S.m.rotation.x += dt * 14;
      if (k >= 1) { this.g.remove(S.m); this.shot = null; SFX.bossHit(); G.fx.sparkle(to, 24, '#ffe27a', 4); G.shake(0.4); if (this.onStump()) { this.clearMarkers(); this.coneWarn.visible = false; this.set('fall'); } }
    }
    // ---- Angriffe
    if (this.state === 'intro') { face(hero.pos.x, hero.pos.z); if (this.t > 1.2) this.set('aim'); }
    else if (this.state === 'aim') {
      face(hero.pos.x, hero.pos.z);
      if (!this.markers.length) {
        const n = 2 + this.round, lead = hero.vel ? hero.vel.clone().multiplyScalar(0.9) : V();
        for (let i = 0; i < n; i++) {
          const p = i === 0 ? hero.pos.clone().add(lead) : hero.pos.clone().add(V((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6));
          const d = Math.hypot(p.x, p.z); if (d > 11.5) p.multiplyScalar(11.5 / d);
          const mk = marker(1.0); mk.position.set(p.x, 0, p.z); this.g.add(mk); this.markers.push(mk);
        }
      }
      this.m.legs[0].rotation.x = -2.2; // Arm mit Eichel hoch
      for (const mk of this.markers) { mk.scale.setScalar(0.6 + 0.4 * Math.min(1, this.t / 0.8)); mk.userData.disc.material.opacity = 0.25 + 0.2 * Math.sin(this.t * 20); }
      if (this.t > 0.95 - this.round * 0.1) {
        for (const mk of this.markers) { const a = this.acorn(); a.position.copy(r.position).add(V(0, 1.4, 0)); this.g.add(a); this.flying.push({ a, from: a.position.clone(), to: mk.position.clone(), mk, t: 0, dur: 1.0 + Math.random() * 0.25 }); }
        this.markers.length = 0; SFX.throw(); this.volley++; this.set('throw');
      }
    } else if (this.state === 'throw') { this.m.legs[0].rotation.x = 0.8; if (this.t > 0.8) { if (this.volley >= 2) { this.volley = 0; this.set('cone'); this.coneZ = Math.max(-10, Math.min(3.5, hero.pos.z)); this.coneDir = Math.random() < 0.5 ? 1 : -1; } else this.set('aim'); } }
    else if (this.state === 'cone') { // Riesenzapfen: rote Bahn blinkt, dann rollt er quer durch die Arena (ausweichen oder drüberspringen)
      face(this.coneDir * -10, this.coneZ);
      if (this.t < 1.2) { this.coneWarn.visible = true; this.coneWarn.position.set(-this.coneDir * 13, 0.05, this.coneZ); this.coneWarn.rotation.y = this.coneDir * Math.PI / 2; this.coneWarn.material.opacity = Math.sin(this.t * 16) > 0 ? 0.45 : 0.2; if (!this.coneSnd) { this.coneSnd = 1; SFX.rumble(); } }
      else {
        this.coneWarn.visible = false; const sp = 12 + this.round * 2.5, x = -this.coneDir * 13 + this.coneDir * (this.t - 1.2) * sp;
        this.cone.visible = true; this.cone.position.set(x, 0.75, this.coneZ); this.cone.rotation.x += dt * sp * 1.2 * this.coneDir;
        if (Math.random() < dt * 14) G.fx.dustPuff(this.cone.position.clone().setY(0.1), 1, 1, '#c8a878');
        if (Math.abs(hero.pos.z - this.coneZ) < 0.95 && Math.abs(hero.pos.x - x) < 1.0 && hero.pos.y < 0.7) L.damage({ pos: this.cone.position, dir: V(this.coneDir, 0, 0) }, 1.8);
        if (Math.abs(x) > 13.5) { this.cone.visible = false; this.coneSnd = 0; this.set('aim'); }
      }
    } else if (this.state === 'fall') { // von der Kanone getroffen: fällt vom Stumpf
      const k = Math.min(1, this.t / 0.6); r.position.lerpVectors(this.home, GROUND, k); r.position.y = this.home.y * (1 - k) + Math.sin(k * Math.PI) * 1.2; r.rotation.z = k * 0.6; this.cone.visible = false;
      if (k >= 1) { SFX.thud(); G.fx.dustPuff(GROUND.clone(), 14, 2); r.rotation.z = 0; this.set('down'); this.vuln = true; this.stars.visible = true; G.ui.toast('Er liegt am Boden – JETZT zuschlagen! 🪓', true); }
    } else if (this.state === 'down') { face(hero.pos.x, hero.pos.z, 2); glowSwap(this.root, true, t); this.stars.material.rotation += dt * 5; if (this.t > 4.2 - this.round * 0.5) { this.vuln = false; glowSwap(this.root, false); this.stars.visible = false; this.set('climb'); } }
    else if (this.state === 'hurt') { glowSwap(this.root, false); this.stars.visible = true; this.stars.material.rotation += dt * 5; if (this.t > 0.8) { this.stars.visible = false; this.set('climb'); } }
    else if (this.state === 'climb') { this.m.head.rotation.x = 0; const k = Math.min(1, this.t / 0.8); r.position.lerpVectors(GROUND, this.home, k); r.position.y += Math.sin(k * Math.PI) * 1.5; if (k >= 1) { this.volley = 0; this.set('aim'); } }
    else if (this.state === 'defeat') {
      glowSwap(this.root, false); r.rotation.z = Math.min(1.5, this.t * 3); this.stars.visible = true; this.stars.material.rotation += dt * 5; this.coneWarn.visible = false; this.cone.visible = false;
      if (this.t > 0.8 && !this.exitOpen) { this.exitOpen = true; SFX.unlock(); G.ui.toast('🚪 Das Tor ist offen – lauf zum AUSGANG!', true); }
      if (this.exitOpen) for (const d of this.doors) d.rotation.y += (d.userData.sd * 1.7 - d.rotation.y) * Math.min(1, dt * 3);
    }
    // fliegende Eicheln
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i]; f.t += dt; const k = Math.min(1, f.t / f.dur);
      f.a.position.lerpVectors(f.from, f.to, k); f.a.position.y = f.from.y * (1 - k) + Math.sin(k * Math.PI) * 4 + 0.15; f.a.rotation.x += dt * 10;
      f.mk.userData.disc.material.opacity = 0.3 + 0.3 * k;
      if (k >= 1) {
        SFX.splat(); G.fx.chipBurst(f.to.clone().setY(0.2), 8); G.fx.dustPuff(f.to.clone(), 4, 1, '#c8a878');
        if (!this.dead && Math.hypot(hero.pos.x - f.to.x, hero.pos.z - f.to.z) < f.mk.r + hero.radius * 0.6 && hero.pos.y < 0.8) L.damage({ pos: f.to, dir: null }, 1.2);
        this.g.remove(f.a); this.g.remove(f.mk); this.flying.splice(i, 1);
      }
    }
    this.flash(this.root, dt);
  }
}

// ================================================================ 2) Keilerkönig
export class BoarKing extends Boss {
  constructor(L) {
    super(L, 'Keilerkönig');
    const m = makeAnimalModel('boar'); this.m = m; this.root = m.root; this.root.scale.setScalar(2.3); this.root.position.set(0, 0, 6); this.root.rotation.y = Math.PI; this.g.add(this.root);
    const crown = new THREE.Group(); const cm = M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3, emissive: '#7a5000', emissiveIntensity: 0.3 });
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.1, 10, 1, true), cm));
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), cm); const a = (i / 5) * 6.28; s.position.set(Math.cos(a) * 0.17, 0.1, Math.sin(a) * 0.17); crown.add(s); }
    crown.position.set(0, 0.25, -0.02); m.head.add(crown);
    this.stars = stars(); this.stars.position.y = 1.4; this.root.add(this.stars);
    this.warn = warnStrip(24, 2.6); this.g.add(this.warn);
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false })); this.wave.rotation.x = -Math.PI / 2; this.wave.position.y = 0.15; this.wave.visible = false; this.g.add(this.wave);
    this.waveWarn = marker(3.0); this.waveWarn.visible = false; this.g.add(this.waveWarn);
    this.rocks = []; this.spawnRocks(); this.dir = V(0, 0, -1); this.n = 0;
  }
  spawnRocks() {
    if (this.rocks.some((r) => r.alive)) return; // nur wenn alle weg sind
    this.rocks.forEach((r) => this.g.remove(r.m)); this.rocks = [];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 7.2, z = Math.sin(a) * 7.2; const m = new THREE.Mesh(M.rockGeo(60 + i), M.VC); m.scale.setScalar(1.6); m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true; this.g.add(m); this.rocks.push({ m, x, z, r: 1.2, alive: true }); }
  }
  hitPos() { return this.root.position.clone().add(V(0, 1.2, 0)); }
  canHit(hero) { return this.vuln && Math.hypot(hero.pos.x - this.root.position.x, hero.pos.z - this.root.position.z) < 2.6; }
  onHit() { this.set('recover'); this.stars.visible = false; }
  collide(p, r) { for (const k of this.rocks) if (k.alive) { const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz), m = k.r + r; if (d < m && d > 1e-4) { p.x = k.x + (dx / d) * m; p.z = k.z + (dz / d) * m; } } }
  update(dt, t, hero) {
    this.t += dt; const L = this.L, r = this.root, P = this.m.pivot, rage = 3 - this.hp;
    const face = (x, z, k = 5) => { const want = Math.atan2(x - r.position.x, z - r.position.z); r.rotation.y += wrap(want - r.rotation.y) * Math.min(1, dt * k); };
    let walk = 0;
    if (this.state === 'intro') { face(hero.pos.x, hero.pos.z); if (this.t > 1.3) this.set('pick'); }
    else if (this.state === 'pick') { face(hero.pos.x, hero.pos.z); if (this.t > 0.5) { this.n++; if (this.n % 2 === 1) { this.set('stomp'); this.waveWarn.visible = true; this.waveWarn.position.set(r.position.x, 0, r.position.z); } else { this.set('scrape'); this.dir.set(Math.sin(r.rotation.y), 0, Math.cos(r.rotation.y)); SFX.snort(); } } }
    else if (this.state === 'stomp') { // aufbäumen → Stampfen → Druckwelle (drüberspringen!)
      P.rotation.x = -0.7 * Math.sin(Math.min(1, this.t / 0.8) * Math.PI / 2); this.waveWarn.userData.disc.material.opacity = 0.2 + 0.25 * (Math.sin(this.t * 18) > 0 ? 1 : 0);
      if (this.t > 0.85 - rage * 0.1) { P.rotation.x = 0; this.waveWarn.visible = false; SFX.thud(); SFX.rumble(); L.game.shake(0.5); L.game.fx.dustPuff(r.position.clone(), 18, 3); this.wave.visible = true; this.waveR = 1; this.wave.position.set(r.position.x, 0.15, r.position.z); this.set('wave'); L.game.ui.toast('SPRING über die Welle! ⤴️'); }
    } else if (this.state === 'wave') {
      this.waveR += dt * (7 + rage); this.wave.scale.set(this.waveR, this.waveR, 1); this.wave.material.opacity = 0.85 * (1 - this.waveR / 16);
      const d = Math.hypot(hero.pos.x - this.wave.position.x, hero.pos.z - this.wave.position.z);
      if (Math.abs(d - this.waveR) < 0.45 && hero.pos.y < 0.35) L.damage({ pos: this.wave.position, dir: null }, 1.5);
      if (this.waveR > 16) { this.wave.visible = false; this.set('pick'); }
    } else if (this.state === 'scrape') {
      this.m.legs[0].rotation.x = Math.sin(this.t * 22) * 0.8; if (Math.random() < dt * 10) L.game.fx.dustPuff(r.position.clone(), 1, 1);
      if (this.t < 0.6) { face(hero.pos.x, hero.pos.z, 8); this.dir.set(Math.sin(r.rotation.y), 0, Math.cos(r.rotation.y)); }
      this.warn.visible = true; this.warn.position.copy(r.position); this.warn.rotation.y = Math.atan2(this.dir.x, this.dir.z); this.warn.material.opacity = Math.sin(this.t * 16) > 0 ? 0.45 : 0.2;
      if (this.t > 1.1 - rage * 0.12) { this.warn.visible = false; this.set('charge'); SFX.whoosh(); }
    } else if (this.state === 'charge') {
      r.position.addScaledVector(this.dir, (12 + rage * 1.5) * dt); walk = 1; if (Math.random() < dt * 20) L.game.fx.dustPuff(r.position.clone(), 1, 1.2);
      if (Math.hypot(hero.pos.x - r.position.x, hero.pos.z - r.position.z) < 1.5) L.damage({ pos: r.position, dir: this.dir }, 2.2);
      for (const k of this.rocks) if (k.alive && Math.hypot(r.position.x - k.x, r.position.z - k.z) < k.r + 1.0) {
        k.alive = false; k.m.visible = false; SFX.crumble(); SFX.thud(); L.game.shake(0.6); L.game.fx.dustPuff(V(k.x, 0.3, k.z), 22, 3, '#a8a8a8'); L.game.fx.chipBurst(V(k.x, 0.8, k.z), 14);
        this.set('stunned'); this.vuln = true; this.stars.visible = true; L.game.ui.toast('Betäubt! Schlag zu! 🪓', true); break;
      }
      if (this.state === 'charge' && (Math.hypot(r.position.x, r.position.z) > 11.5 || this.t > 2.4)) { const d = Math.hypot(r.position.x, r.position.z); if (d > 11.5) r.position.multiplyScalar(11.5 / d); SFX.thud(); this.set('dazed'); }
    } else if (this.state === 'stunned') { this.stars.material.rotation += dt * 5; P.rotation.z = Math.sin(this.t * 5) * 0.12; if (this.t > 3.2 - rage * 0.3) { this.vuln = false; this.stars.visible = false; P.rotation.z = 0; this.set('recover'); } }
    else if (this.state === 'dazed') { if (this.t > 0.9) this.set('pick'); }
    else if (this.state === 'recover') { P.rotation.z = 0; if (this.t > 0.8) { this.spawnRocks(); this.set('pick'); } }
    else if (this.state === 'defeat') { this.warn.visible = false; this.wave.visible = false; r.rotation.z = Math.min(1.5, this.t * 2.5); this.stars.visible = true; this.stars.material.rotation += dt * 5; }
    const s = Math.sin(t * 18) * 0.7 * walk; const Lg = this.m.legs; if (this.state !== 'scrape') { Lg[0].rotation.x = s; Lg[1].rotation.x = -s; } Lg[2].rotation.x = -s; Lg[3].rotation.x = s;
    this.flash(this.root, dt);
  }
}

// ================================================================ 3) Waldwächter
export class Guardian extends Boss {
  constructor(L) {
    super(L, 'Waldwächter');
    const g = new THREE.Group(); this.root = g; g.position.set(0, 0, 8.5); g.rotation.y = Math.PI; this.g.add(g);
    const bark = M.mat('#5a3d24', { roughness: 0.95 }), moss = M.mat('#4f8a3a', { roughness: 0.9 }), dark = M.mat('#3a2616');
    const add = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    this.body = new THREE.Group(); g.add(this.body);
    add(new THREE.CylinderGeometry(1.3, 1.7, 3.2, 10), bark, 0, 1.6, 0, this.body);
    add(new THREE.CylinderGeometry(1.25, 1.3, 1.6, 10), bark, 0, 3.9, 0, this.body).scale.set(1, 1, 0.9);
    add(new THREE.IcosahedronGeometry(1.8, 1), moss, 0, 5.4, -0.2, this.body).scale.set(1.2, 0.8, 1);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#9fffd0' }), 0.45 * s, 4.25, 1.1, this.body).scale.set(1.3, 0.7, 0.5);
    this.coreMat = new THREE.MeshStandardMaterial({ color: '#7dffd0', emissive: '#2fd1a0', emissiveIntensity: 0.3, roughness: 0.1, flatShading: true });
    this.core = add(M.gemGeo(0.35, 0.5, 0.35, 6), this.coreMat, 0, 2.7, 1.32, this.body); this.core.rotation.x = Math.PI / 2;
    this.arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(1.55 * s, 3.9, 0); this.body.add(p); add(new THREE.CylinderGeometry(0.4, 0.32, 2.6, 8), bark, 0, -1.2, 0, p); add(new THREE.DodecahedronGeometry(0.75, 0), dark, 0, -2.6, 0.1, p); return p; });
    for (let i = 0; i < 6; i++) { const r = add(new THREE.CylinderGeometry(0.12, 0.3, 1.6, 6), bark, Math.cos(i) * 1.6, 0.2, Math.sin(i) * 1.6); r.rotation.z = Math.cos(i) * 1.1; r.rotation.x = Math.sin(i) * 1.1; }
    L.addCollider(0, 8.5, 2.0);
    this.stars = stars(); this.stars.position.y = 6.2; g.add(this.stars);
    this.roots = []; this.n = 0; this.slamSide = 0;
  }
  hitPos() { return this.core.getWorldPosition(V()); }
  canHit(hero) { return this.vuln && Math.hypot(hero.pos.x - this.root.position.x, hero.pos.z - this.root.position.z) < 3.4; }
  onHit() { this.set('recover'); }
  update(dt, t, hero) {
    this.t += dt; const L = this.L, rage = 3 - this.hp, arm = this.arms[this.slamSide];
    this.body.rotation.y = Math.sin(t * 0.8) * 0.05; this.coreMat.emissiveIntensity = this.vuln ? 1.6 + Math.sin(t * 14) * 0.8 : 0.3;
    if (this.state === 'intro') { if (this.t > 1.5) this.set('pick'); }
    else if (this.state === 'pick') { this.body.rotation.x += (0 - this.body.rotation.x) * Math.min(1, dt * 4); if (this.t > 0.6 - rage * 0.15) { this.n++; if (this.n % 3 === 0) this.startRoots(hero); else this.startSlam(hero); } }
    else if (this.state === 'slam') { // Faust heben, Kreise blinken
      this.arms[this.slamSide].rotation.x = -2.4 * Math.min(1, this.t / 0.6);
      for (const mk of this.markers) mk.userData.disc.material.opacity = 0.2 + 0.3 * (Math.sin(this.t * 18) > 0 ? 1 : 0);
      if (this.t > 1.15 - rage * 0.12) {
        arm.rotation.x = -0.9; SFX.thud(); SFX.rumble(); L.game.shake(0.6);
        for (const mk of this.markers) { L.game.fx.dustPuff(mk.position.clone(), 12, 2.5, '#8a7a5a'); if (Math.hypot(hero.pos.x - mk.position.x, hero.pos.z - mk.position.z) < mk.r + 0.2) L.damage({ pos: mk.position, dir: null }, 1.8); }
        this.clearMarkers(); this.set('stuck'); this.vuln = true; L.game.ui.toast('Die Faust steckt fest – triff den leuchtenden Kristall! 💚', true);
      }
    } else if (this.state === 'stuck') { this.body.rotation.x = 0.28; arm.rotation.x = -0.9 + Math.sin(this.t * 20) * 0.04; if (this.t > 2.8 - rage * 0.3) { this.vuln = false; this.set('pick'); arm.rotation.x = 0; } }
    else if (this.state === 'roots') {
      for (const rt of this.roots) {
        rt.t += dt; const k = rt.t - rt.delay;
        rt.crack.material.opacity = k < 0 ? 0.25 + 0.3 * (Math.sin(this.t * 18) > 0 ? 1 : 0) : 0;
        rt.m.position.y = k < 0 ? -1.4 : Math.min(0, -1.4 + k * 9); if (k > 1.2) rt.m.position.y = -Math.min(1.4, (k - 1.2) * 4);
        if (k > 0 && k < 1.2 && Math.hypot(hero.pos.x - rt.x, hero.pos.z - rt.z) < 0.85) L.damage({ pos: V(rt.x, 0, rt.z), dir: null }, 1.6);
        if (k > 0 && !rt.snd) { rt.snd = 1; if (rt.i % 3 === 0) SFX.crumble(); L.game.fx.dustPuff(V(rt.x, 0.1, rt.z), 3, 1, '#6a5a3a'); }
      }
      if (this.t > 3.2) { this.clearRoots(); this.set('pick'); }
    } else if (this.state === 'recover') { this.vuln = false; this.body.rotation.x += (0 - this.body.rotation.x) * Math.min(1, dt * 4); this.arms.forEach((a) => (a.rotation.x = 0)); if (this.t > 1) this.set('pick'); }
    else if (this.state === 'defeat') { this.vuln = false; this.clearRoots(); this.body.rotation.x = Math.min(1.4, this.t * 0.8); this.coreMat.emissiveIntensity = 3; this.stars.visible = true; }
    this.flash(this.body, dt);
  }
  clearRoots() { this.roots.forEach((r) => { this.g.remove(r.m); this.g.remove(r.crack); }); this.roots = []; }
  startSlam(hero) {
    this.slamSide = hero.pos.x > this.root.position.x ? 0 : 1; const rage = 3 - this.hp;
    const pts = [hero.pos.clone()]; for (let i = 0; i < rage; i++) pts.push(hero.pos.clone().add(V((Math.random() - 0.5) * 7, 0, (Math.random() - 0.5) * 5)));
    for (const p of pts) { const d = Math.hypot(p.x, p.z); if (d > 11) p.multiplyScalar(11 / d); if (p.z > 6) p.z = 6; const mk = marker(1.7); mk.position.set(p.x, 0, p.z); this.g.add(mk); this.markers.push(mk); }
    this.set('slam');
  }
  startRoots(hero) {
    const from = V(this.root.position.x, 0, this.root.position.z - 2), dir = V(hero.pos.x - from.x, 0, hero.pos.z - from.z).normalize(); const n = 14;
    for (const side of [0, ...(this.hp < 3 ? [-0.45, 0.45] : [])]) {
      const dd = dir.clone().applyAxisAngle(V(0, 1, 0), side);
      for (let i = 0; i < n; i++) {
        const x = from.x + dd.x * (i * 1.0 + 0.5), z = from.z + dd.z * (i * 1.0 + 0.5); if (Math.hypot(x, z) > 12) break;
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.5, 6), M.mat('#5a3d24')); m.position.set(x, -1.4, z); m.rotation.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4); m.castShadow = true; this.g.add(m);
        const crack = new THREE.Mesh(new THREE.CircleGeometry(0.45, 10), redMat()); crack.rotation.x = -Math.PI / 2; crack.position.set(x, 0.06, z); this.g.add(crack);
        this.roots.push({ m, crack, x, z, t: 0, delay: 0.9 + i * 0.07, i });
      }
    }
    this.set('roots'); SFX.rumble();
  }
}
export const BOSSES = { squirrel: Squirrel, boarking: BoarKing, guardian: Guardian };

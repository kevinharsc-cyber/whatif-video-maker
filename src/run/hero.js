// Der Entdecker: Modell + Animationen (Laufen, Fällen, Stolpern, Jubeln) + sichtbare Upgrades
import * as THREE from 'three';
import { makeHero } from './models.js';
import { UPGRADES, axeTier } from './data.js';

const lerpA = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

export class Hero {
  constructor(scene) {
    this.m = makeHero(); this.root = this.m.root; scene.add(this.root);
    this.pos = this.root.position; this.yaw = 0; this.targetYaw = 0;
    this.phase = 0; this.speed = 0; this.swing = -1; this.swingDur = 0.36; this.onImpact = null; this.impacted = false;
    this.stun = 0; this.cheer = 0; this.flash = 0; this.stepT = 0; this.onStep = null;
    this.radius = 0.4;
  }
  place(x, z, yaw = 0) { this.pos.set(x, 0, z); this.yaw = this.targetYaw = yaw; this.root.rotation.y = yaw; this.speed = 0; this.swing = -1; this.stun = 0; }
  setUpgrades(up) {
    const t = axeTier(up.axe); this.m.axeHeadM.color.set(t.head); this.m.axeHeadM.emissive.set(t.glow ? t.head : '#000'); this.m.axeHeadM.emissiveIntensity = t.glow;
    const ps = 1 + 0.07 * (up.pack - 1); this.m.pack.scale.set(ps, ps, ps);
    const r = UPGRADES.magnet.value(up.magnet); this.m.ring.scale.set(r, r, 1);
    this.magnet = r;
  }
  setWood(n, cap) {
    const show = n <= 0 ? 0 : Math.max(1, Math.round((n / cap) * 12));
    this.m.stackLogs.forEach((l, i) => { const was = l.visible; l.visible = i < show; if (l.visible && !was) l.userData.pop = 0.25; });
  }
  showRing(on) { this.m.ring.visible = on; }
  packWorld(out = new THREE.Vector3()) { return this.m.stack.getWorldPosition(out).add(new THREE.Vector3(0, 0.15, 0)); }
  handWorld(out = new THREE.Vector3()) { return this.m.axe.localToWorld(out.set(0, 0.44, 0.1)); }
  startSwing(onImpact, rate = 1) { if (this.swing >= 0 || this.stun > 0) return false; this.swing = 0; this.swingDur = 0.36 / rate; this.onImpact = onImpact; this.impacted = false; return true; }
  hurt() { this.stun = 0.6; this.flash = 1.2; }
  update(dt, t) {
    const m = this.m;
    this.yaw = lerpA(this.yaw, this.targetYaw, Math.min(1, dt * 12)); this.root.rotation.y = this.yaw;
    const amt = Math.min(1, this.speed / 5);
    this.phase += dt * (4 + this.speed * 1.6) * (amt > 0.05 ? 1 : 0);
    const s = Math.sin(this.phase);
    // Beine & Arme
    m.legL.rotation.x = s * 0.85 * amt; m.legR.rotation.x = -s * 0.85 * amt;
    m.armL.rotation.x = -s * 0.75 * amt; m.armL.rotation.z = 0.12;
    m.body.position.y = Math.abs(Math.sin(this.phase)) * 0.07 * amt + Math.sin(t * 2.2) * 0.008 * (1 - amt);
    m.torso.rotation.x = 0.14 * amt; m.torso.rotation.y = 0;
    m.torso.scale.set(1, 1 + Math.sin(t * 2.2) * 0.012 * (1 - amt), 1);
    m.head.rotation.x = -0.08 * amt;
    // Schritt-Geräusch
    if (amt > 0.3) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = Math.PI / (4 + this.speed * 1.6); this.onStep && this.onStep(); } }
    // Axt-Schwung
    if (this.swing >= 0) {
      this.swing += dt / this.swingDur; const k = this.swing;
      let a;
      if (k < 0.45) a = -0.2 - (k / 0.45) * 2.5; else if (k < 0.62) a = -2.7 + ((k - 0.45) / 0.17) * 2.1; else a = -0.6 + ((k - 0.62) / 0.38) * 0.4;
      m.armR.rotation.x = a; m.armR.rotation.z = -0.2;
      m.torso.rotation.y = k < 0.45 ? -0.25 * (k / 0.45) : -0.25 + 0.45 * Math.min(1, (k - 0.45) / 0.2);
      m.torso.rotation.x += k > 0.5 && k < 0.8 ? 0.12 : 0;
      if (!this.impacted && k >= 0.6) { this.impacted = true; this.onImpact && this.onImpact(); }
      if (k >= 1) { this.swing = -1; }
    } else { m.armR.rotation.x = s * 0.75 * amt - 0.25 * (1 - amt); m.armR.rotation.z = -0.12; }
    // Stolpern
    if (this.stun > 0) { this.stun -= dt; m.body.rotation.x = -Math.sin(Math.min(1, this.stun / 0.6) * Math.PI) * 0.5; } else m.body.rotation.x = 0;
    if (this.flash > 0) { this.flash -= dt; m.body.visible = this.flash <= 0 || Math.floor(this.flash * 14) % 2 === 0; } else m.body.visible = true;
    // Jubeln
    if (this.cheer > 0) { this.cheer -= dt; const j = Math.abs(Math.sin(this.cheer * 9)); m.body.position.y += j * 0.25; m.armL.rotation.x = -2.8; m.armR.rotation.x = -2.8; m.armL.rotation.z = 0.4; m.armR.rotation.z = -0.4; }
    // Holzstapel ploppt
    for (const l of m.stackLogs) { if (l.userData.pop > 0) { l.userData.pop -= dt; const k = 1 - l.userData.pop / 0.25; l.scale.setScalar(0.75 * (k < 0.6 ? k / 0.6 * 1.3 : 1.3 - (k - 0.6) / 0.4 * 0.3)); } }
    m.ring.rotation.z += dt * 0.6; m.ring.material.opacity = 0.18 + Math.sin(t * 3) * 0.06;
  }
}

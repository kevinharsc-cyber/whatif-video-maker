// Der Entdecker: Modell + Animationen + sichtbare Upgrades
// Animationen: Stehen, Laufen, Sprinten, Drehen (Neigung in die Kurve), Abbremsen, Einsammeln, Fällen, Springen, Treffer, Hinfallen
import * as THREE from 'three';
import { makeHero } from './models.js';
import { UPGRADES, axeTier } from './data.js';

const wrap = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const GRAV = 22;

export class Hero {
  constructor(scene) {
    this.m = makeHero(); this.root = this.m.root; scene.add(this.root);
    this.pos = this.root.position; this.yaw = 0; this.targetYaw = 0; this.yawRate = 0; this.lean = 0;
    this.phase = 0; this.speed = 0; this.swing = -1; this.swingDur = 0.36; this.onImpact = null; this.impacted = false;
    this.stun = 0; this.cheer = 0; this.flash = 0; this.stepT = 0; this.onStep = null; this.onLand = null;
    this.vy = 0; this.air = false; this.sprint = false; this.stopT = 0; this.grabT = 0; this.down = 0; this.sink = 0; this.landT = 0;
    this.radius = 0.4;
  }
  place(x, z, yaw = 0) { this.pos.set(x, 0, z); this.yaw = this.targetYaw = yaw; this.root.rotation.set(0, yaw, 0); this.speed = 0; this.swing = -1; this.stun = 0; this.vy = 0; this.air = false; this.down = 0; this.sink = 0; this.m.body.rotation.set(0, 0, 0); this.m.body.position.set(0, 0, 0); }
  setUpgrades(up) {
    const t = axeTier(up.axe); this.m.axeHeadM.color.set(t.head); this.m.axeHeadM.emissive.set(t.glow ? t.head : '#000'); this.m.axeHeadM.emissiveIntensity = t.glow;
    const ps = 1 + 0.07 * (up.pack - 1); this.m.pack.scale.set(ps, ps, ps);
    const r = UPGRADES.magnet.value(up.magnet) + (this.magnetBonus || 0); this.m.ring.scale.set(r, r, 1);
    this.magnet = r;
  }
  setWood(n, cap) {
    const show = n <= 0 ? 0 : Math.max(1, Math.round((n / cap) * 12));
    this.m.stackLogs.forEach((l, i) => { const was = l.visible; l.visible = i < show; if (l.visible && !was) l.userData.pop = 0.25; });
  }
  // Outfit wechseln: explorer | elf | santa
  setSkin(id) {
    const m = this.m, C = { explorer: ['#2fa39a', '#c9a36a', '#6b3e1f'], elf: ['#2e9a4a', '#d42a2a', '#6b3e1f'], santa: ['#d42a2a', '#d42a2a', '#222222'] }[id] || null;
    if (!C) return this.setSkin('explorer');
    m.mats.shirt.color.set(C[0]); m.mats.pants.color.set(C[1]); m.mats.band.color.set(C[2]);
    m.hat.visible = id === 'explorer'; m.santaHat.visible = m.beard.visible = id === 'santa'; m.elfHat.visible = id === 'elf'; this.skin = id;
  }
  showRing(on) { this.m.ring.visible = on; }
  packWorld(out = new THREE.Vector3()) { return this.m.stack.getWorldPosition(out).add(new THREE.Vector3(0, 0.15, 0)); }
  handWorld(out = new THREE.Vector3()) { return this.m.axe.localToWorld(out.set(0, 0.44, 0.1)); }
  startSwing(onImpact, rate = 1) { if (this.swing >= 0 || this.stun > 0 || this.down > 0) return false; this.swing = 0; this.swingDur = 0.36 / rate; this.onImpact = onImpact; this.impacted = false; return true; }
  hurt(inv = 1.2) { this.stun = 0.45; this.flash = inv; this.swing = -1; }
  jump() { if (this.air || this.down > 0 || this.stun > 0.2) return false; this.vy = 7.2; this.air = true; this.swing = -1; return true; }
  grab() { this.grabT = 0.28; }
  fall() { this.down = 0.001; this.swing = -1; } // Zusammenbrechen (0 Herzen)
  dropIn() { this.sink = 0.001; } // in einen Abgrund / ins Wasser fallen
  get airborne() { return this.air; }
  update(dt, t) {
    const m = this.m;
    // ---- Drehen: begrenzte Drehgeschwindigkeit → natürliches Umdrehen statt Moonwalk
    const d = wrap(this.targetYaw - this.yaw), maxTurn = 13 * dt;
    const step = Math.abs(d) < maxTurn ? d : Math.sign(d) * maxTurn;
    this.yaw = wrap(this.yaw + step);
    this.yawRate += ((dt > 0 ? step / dt : 0) - this.yawRate) * Math.min(1, dt * 10);
    this.root.rotation.y = this.yaw;
    const amt = Math.min(1, this.speed / 5), spr = this.sprint && amt > 0.8 ? 1 : 0;
    // Kurven-Neigung (Seite) – stärker bei Tempo
    this.lean += (Math.max(-0.35, Math.min(0.35, -this.yawRate * 0.05 * amt)) - this.lean) * Math.min(1, dt * 10);
    // ---- Sprung / Schwerkraft
    if (this.air) {
      this.vy -= GRAV * dt; this.pos.y += this.vy * dt;
      if (this.pos.y <= 0) { this.pos.y = 0; this.vy = 0; this.air = false; this.landT = 0.18; this.onLand && this.onLand(); }
    }
    // ---- Laufzyklus
    this.phase += dt * (4 + this.speed * 1.6) * (amt > 0.05 && !this.air ? 1 : 0);
    const s = Math.sin(this.phase);
    const legA = 0.85 + spr * 0.25;
    m.legL.rotation.x = s * legA * amt; m.legR.rotation.x = -s * legA * amt;
    m.armL.rotation.x = -s * (0.75 + spr * 0.4) * amt; m.armL.rotation.z = 0.12;
    m.body.position.y = Math.abs(Math.sin(this.phase)) * (0.07 + spr * 0.03) * amt + Math.sin(t * 2.2) * 0.008 * (1 - amt);
    m.torso.rotation.x = (0.14 + spr * 0.16) * amt; m.torso.rotation.y = 0;
    m.torso.scale.set(1, 1 + Math.sin(t * 2.2) * 0.012 * (1 - amt), 1);
    m.head.rotation.x = -0.08 * amt - spr * 0.1;
    m.body.rotation.z = this.lean;
    // Abbremsen: kurz nach hinten lehnen
    if (this.stopT > 0) { this.stopT -= dt; const q = Math.sin((Math.max(0, this.stopT) / 0.3) * Math.PI); m.torso.rotation.x = -0.28 * q; m.legL.rotation.x = -0.5 * q; m.legR.rotation.x = 0.25 * q; }
    // Sprung-Pose
    if (this.air) { m.legL.rotation.x = -0.9; m.legR.rotation.x = 0.4; m.armL.rotation.x = -2.2; m.torso.rotation.x = 0.1; }
    if (this.landT > 0) { this.landT -= dt; m.body.position.y -= Math.sin((Math.max(0, this.landT) / 0.18) * Math.PI) * 0.08; }
    // Schritt-Geräusch
    if (amt > 0.3 && !this.air) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = Math.PI / (4 + this.speed * 1.6); this.onStep && this.onStep(); } }
    // ---- Axt-Schwung
    if (this.swing >= 0) {
      this.swing += dt / this.swingDur; const q = this.swing;
      let a;
      if (q < 0.45) a = -0.2 - (q / 0.45) * 2.5; else if (q < 0.62) a = -2.7 + ((q - 0.45) / 0.17) * 2.1; else a = -0.6 + ((q - 0.62) / 0.38) * 0.4;
      m.armR.rotation.x = a; m.armR.rotation.z = -0.2;
      m.torso.rotation.y = q < 0.45 ? -0.25 * (q / 0.45) : -0.25 + 0.45 * Math.min(1, (q - 0.45) / 0.2);
      m.torso.rotation.x += q > 0.5 && q < 0.8 ? 0.12 : 0;
      if (!this.impacted && q >= 0.6) { this.impacted = true; this.onImpact && this.onImpact(); }
      if (q >= 1) this.swing = -1;
    } else if (this.air) { m.armR.rotation.x = -2.2; m.armR.rotation.z = -0.3; }
    else { m.armR.rotation.x = s * (0.75 + spr * 0.4) * amt - 0.25 * (1 - amt); m.armR.rotation.z = -0.12; }
    // Einsammeln: linke Hand greift kurz zu
    if (this.grabT > 0) { this.grabT -= dt; const q = Math.sin((Math.max(0, this.grabT) / 0.28) * Math.PI); m.armL.rotation.x = -1.4 * q; m.armL.rotation.z = 0.12 + 0.3 * q; }
    // ---- Treffer (stolpern) + Blinken während Unverwundbarkeit
    if (this.stun > 0) { this.stun -= dt; m.body.rotation.x = -Math.sin(Math.min(1, Math.max(0, this.stun) / 0.45) * Math.PI) * 0.5; } else if (!this.down) m.body.rotation.x = 0;
    if (this.flash > 0) { this.flash -= dt; m.body.visible = this.flash <= 0 || Math.floor(this.flash * 14) % 2 === 0; } else m.body.visible = true;
    // ---- Hinfallen (keine Herzen mehr)
    if (this.down > 0) { this.down += dt; const q = Math.min(1, this.down / 0.6); m.body.rotation.x = -1.45 * (q * q * (3 - 2 * q)); m.body.position.y = 0.12 * q; m.armL.rotation.x = -2.6 * q; m.armR.rotation.x = -2.4 * q; m.legL.rotation.x = 0.3 * q; m.legR.rotation.x = -0.2 * q; m.body.visible = true; }
    // ---- In den Abgrund fallen
    if (this.sink > 0) { this.sink += dt; this.pos.y = -Math.min(3, this.sink * this.sink * 9); }
    // ---- Jubeln
    if (this.cheer > 0) { this.cheer -= dt; const j = Math.abs(Math.sin(this.cheer * 9)); m.body.position.y += j * 0.25; m.armL.rotation.x = -2.8; m.armR.rotation.x = -2.8; m.armL.rotation.z = 0.4; m.armR.rotation.z = -0.4; }
    // Holzstapel ploppt
    for (const l of m.stackLogs) { if (l.userData.pop > 0) { l.userData.pop -= dt; const q = 1 - l.userData.pop / 0.25; l.scale.setScalar(0.75 * (q < 0.6 ? (q / 0.6) * 1.3 : 1.3 - ((q - 0.6) / 0.4) * 0.3)); } }
    m.ring.rotation.z += dt * 0.6; m.ring.material.opacity = 0.18 + Math.sin(t * 3) * 0.06;
    m.ring.position.y = 0.04 - this.pos.y; // Ring bleibt am Boden
  }
}

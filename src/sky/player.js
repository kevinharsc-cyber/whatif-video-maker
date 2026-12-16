// SKY CLIMB – Bewegung und Physik der Figur (Rapier-Charakter-Controller) + Verfolgerkamera
import * as THREE from 'three';

export const TUNE = {
  speed: 6.8,      // m/s Laufen
  accel: 38, decel: 46, airAccel: 15,
  jump: 9.3,       // Absprung-Geschwindigkeit
  gravity: 26,
  holdGravity: 0.45, holdTime: 0.24, // gedrückt halten = etwas höher
  coyote: 0.12, buffer: 0.14,
  maxFall: 42,
};
const HALF = 0.5, RADIUS = 0.33, OFFSET = 0.03;
export const FOOT = HALF + RADIUS + OFFSET; // Abstand Mitte → Fußsohle

export class Player {
  constructor(RAPIER, world, spawn) {
    this.R = RAPIER;
    this.world = world;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + FOOT, spawn.z));
    this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS), this.body);
    const c = (this.ctrl = world.createCharacterController(OFFSET));
    c.enableAutostep(0.38, 0.2, false);
    c.enableSnapToGround(0.25);
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    c.setMinSlopeSlideAngle((60 * Math.PI) / 180);
    c.setSlideEnabled(true);
    this.vel = new THREE.Vector3();
    this.pos = new THREE.Vector3().copy(spawn);
    this.yaw = 0;
    this.grounded = false;
    this.coyote = 0; this.buffer = 0; this.holdT = 0; this.jumping = false;
    this.airT = 0; this.landI = 0; this.landT = 9; this.stun = 0;
    this.events = [];
    this.ground = null; // Sonderverhalten des Untergrunds (Kissen, Brett, Plattform)
    this.lookup = null; // Collider-Handle → Sonderverhalten (setzt main)
    this.down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  }

  teleport(p, yaw = 0) {
    this.body.setTranslation({ x: p.x, y: p.y + FOOT, z: p.z }, true);
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + FOOT, z: p.z });
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.grounded = false; this.jumping = false; this.airT = 0; this.landT = 9; this.stun = 0; this.ground = null;
  }

  // move: Weltrichtung (x,z) mit Länge 0..1; jumpEdge: gerade gedrückt; jumpHeld: gehalten
  step(dt, move, jumpEdge, jumpHeld) {
    const T = TUNE, v = this.vel;
    if (jumpEdge) this.buffer = T.buffer; else this.buffer -= dt;
    this.coyote = this.grounded ? T.coyote : this.coyote - dt;
    this.stun = Math.max(0, this.stun - dt);

    // waagerecht beschleunigen
    const maxS = T.speed * (this.stun > 0 ? 0.3 : 1);
    const tx = move.x * maxS, tz = move.z * maxS;
    const a = this.grounded ? (move.lengthSq() > 0.001 ? T.accel : T.decel) : T.airAccel;
    const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz), stepA = a * dt;
    if (dl <= stepA) { v.x = tx; v.z = tz; } else { v.x += (dx / dl) * stepA; v.z += (dz / dl) * stepA; }

    // Springen (nur vom Boden – mit kurzer Kulanz nach dem Verlassen einer Kante)
    if (this.buffer > 0 && this.coyote > 0 && this.stun < 0.2) {
      v.y = T.jump; this.jumping = true; this.holdT = 0; this.buffer = 0; this.coyote = 0; this.grounded = false;
      // von einer fahrenden Plattform nimmt man ihren Schwung mit
      const mv0 = this.ground?.mover;
      if (mv0) { v.x += mv0.vel.x; v.z += mv0.vel.z; v.y += Math.max(0, mv0.vel.y); }
      this.ground = null;
      this.events.push({ type: 'jump' });
    }
    let g = T.gravity;
    if (this.jumping && jumpHeld && v.y > 0 && this.holdT < T.holdTime) { g *= T.holdGravity; this.holdT += dt; }
    v.y = Math.max(v.y - g * dt, -T.maxFall);

    const want = { x: v.x * dt, y: v.y * dt, z: v.z * dt };
    this.ctrl.computeColliderMovement(this.collider, want);
    const mv = this.ctrl.computedMovement();
    const wasGround = this.grounded;
    this.grounded = this.ctrl.computedGrounded();
    if (v.y > 0 && mv.y < want.y * 0.4) v.y = 0; // Kopf gestoßen
    // an Wänden nicht weiter „drücken“
    if (dt > 0) { if (Math.abs(mv.x) < Math.abs(want.x) * 0.5) v.x *= 0.6; if (Math.abs(mv.z) < Math.abs(want.z) * 0.5) v.z *= 0.6; }

    if (this.grounded && v.y <= 0) {
      if (!wasGround && this.airT > 0.12) {
        const impact = -v.y;
        this.landI = Math.min(1, Math.max(0.2, (impact - 3) / 16));
        this.landT = 0;
        if (impact > 21) this.stun = 0.35;
        this.events.push({ type: 'land', impact });
      }
      v.y = -1.5;
      this.jumping = false;
      this.airT = 0;
    } else if (!this.grounded) this.airT += dt;
    this.landT += dt;

    const t = this.body.translation();
    // steht man auf einer fahrenden Plattform, fährt man mit (sie bewegt sich im selben Schritt)
    const ride = this.grounded && this.ground?.mover ? this.ground.mover.delta : null;
    const nx = t.x + mv.x, ny = t.y + mv.y, nz = t.z + mv.z;
    this.body.setNextKinematicTranslation(ride ? { x: nx + ride.x, y: ny + ride.y, z: nz + ride.z } : { x: nx, y: ny, z: nz });

    // was ist unter den Füßen?
    this.ground = null;
    if (this.grounded && this.lookup) {
      for (const [ox, oz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) {
        this.down.origin = { x: nx + ox, y: ny - HALF, z: nz + oz };
        const hit = this.world.castRay(this.down, RADIUS + OFFSET + 0.25, true, undefined, undefined, this.collider);
        const g = hit && this.lookup(hit.collider.handle);
        if (g) { this.ground = g; break; }
      }
    }
    // Sprungkissen: schleudert nach oben
    if (this.ground?.bounce && v.y <= 0) {
      v.y = this.ground.bounce; this.jumping = false; this.grounded = false; this.coyote = 0; this.airT = 0.13;
      this.events.push({ type: 'bounce' });
    }

    // Blickrichtung = Laufrichtung
    const hs = Math.hypot(v.x, v.z);
    if (hs > 0.6 && move.lengthSq() > 0.01) {
      const target = Math.atan2(v.x, v.z);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * (1 - Math.exp(-14 * dt));
    }
  }

  // nach world.step(): Position übernehmen
  sync() {
    const t = this.body.translation();
    this.pos.set(t.x, t.y - FOOT, t.z);
  }

  get anim() {
    return { speed: Math.min(1, Math.hypot(this.vel.x, this.vel.z) / TUNE.speed), grounded: this.grounded || this.airT < 0.08, vy: this.vel.y, landI: this.landI, landT: this.landT, airT: this.airT };
  }
}

// Kamera hinter und etwas über der Figur, mit Wisch-Steuerung und ohne durch Wände zu schauen
export class CamRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = Math.PI; // schaut zunächst in Laufrichtung (+z)
    this.pitch = 0.32;
    this.dist = 6.2;
    this.curDist = 6.2;
    this.target = new THREE.Vector3();
    this.idle = 0;
  }
  rotate(dx, dy) {
    this.yaw -= dx;
    this.pitch = Math.max(-0.35, Math.min(1.25, this.pitch + dy));
    this.idle = 0;
  }
  update(dt, player, RAPIER, world, moving) {
    const want = new THREE.Vector3(player.pos.x, player.pos.y + 1.45, player.pos.z);
    const k = 1 - Math.exp(-12 * dt);
    this.target.x += (want.x - this.target.x) * k;
    this.target.z += (want.z - this.target.z) * k;
    this.target.y += (want.y - this.target.y) * (1 - Math.exp(-(player.grounded ? 8 : 5) * dt));
    // läuft man eine Weile ohne zu wischen, dreht sich die Kamera sanft hinter die Figur
    this.idle += dt;
    if (moving && this.idle > 1.2) {
      const behind = player.yaw + Math.PI;
      let d = behind - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) this.yaw += d * (1 - Math.exp(-0.9 * dt));
    }
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    // Kollision: Strahl von der Figur zur Kamera
    let dist = this.dist * (1 + Math.max(0, this.pitch - 0.6) * 0.25);
    const ray = new RAPIER.Ray(this.target, dir);
    const hit = world.castRay(ray, dist + 0.3, true, undefined, undefined, player.collider);
    if (hit) dist = Math.max(1.1, hit.timeOfImpact - 0.35);
    this.curDist += (dist - this.curDist) * (dist < this.curDist ? 1 - Math.exp(-25 * dt) : 1 - Math.exp(-3 * dt));
    this.cam.position.copy(this.target).addScaledVector(dir, this.curDist);
    this.cam.lookAt(this.target);
  }
  // Richtung „nach vorne“ für den Joystick (vom Kamerablick aus)
  basis() {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    return { f, r };
  }
}

// Effekte: Partikel (Holzspäne, Blätter, Staub, Funkeln) und fliegende Gegenstände
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

class Particles {
  constructor(scene, geo, material, max) {
    this.mesh = new THREE.InstancedMesh(geo, material, max); this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.max = max; this.list = []; this.mesh.count = 0; scene.add(this.mesh);
  }
  emit(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ life: 1, rot: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), spin: (Math.random() - 0.5) * 12, g: 9, drag: 0.5, ...o, t: 0 }); }
  update(dt) {
    const L = this.list; let n = 0; const col = new THREE.Color();
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; if (p.t >= p.life) L.splice(i, 1); }
    for (const p of L) {
      p.v.y -= p.g * dt; p.v.multiplyScalar(1 - p.drag * dt); p.pos.addScaledVector(p.v, dt);
      if (p.floor !== undefined && p.pos.y < p.floor) { p.pos.y = p.floor; p.v.y *= -0.3; p.v.x *= 0.6; p.v.z *= 0.6; p.spin *= 0.5; }
      p.rot.x += p.spin * dt; p.rot.z += p.spin * 0.7 * dt;
      const k = p.t / p.life, sc = p.size * (p.grow ? 0.4 + k * 1.2 : 1) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      _e.set(p.rot.x, p.rot.y, p.rot.z); _q.setFromEuler(_e); _s.set(sc, sc, sc);
      _m.compose(p.pos, _q, _s); this.mesh.setMatrixAt(n, _m); col.set(p.color); this.mesh.setColorAt(n, col); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.mesh.count = 0; }
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.chips = new Particles(scene, new THREE.BoxGeometry(1, 0.4, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 220);
    this.leaves = new Particles(scene, (() => { const g = new THREE.CircleGeometry(1, 5); g.scale(1, 0.6, 1); return g; })(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), 220);
    this.dust = new Particles(scene, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), 200);
    this.spark = new Particles(scene, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 200);
    this.flyers = [];
    // Aufblitzen beim Einsammeln (additive Sprites)
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.flashTex = new THREE.CanvasTexture(c); this.flashes = [];
  }
  flash(pos, color = '#ffffff', size = 1) {
    let f = this.flashes.find((q) => q.t >= q.life);
    if (!f) { if (this.flashes.length > 12) return; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); this.scene.add(s); f = { s, t: 0, life: 0.28 }; this.flashes.push(f); }
    f.t = 0; f.size = size; f.s.position.copy(pos); f.s.material.color.set(color); f.s.visible = true;
  }
  chipBurst(pos, n = 8, dir = null) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4); if (dir) v.addScaledVector(dir, 2.5);
      this.chips.emit({ pos: pos.clone(), v, size: 0.05 + Math.random() * 0.05, life: 0.9 + Math.random() * 0.5, color: Math.random() < 0.5 ? '#f2cf96' : '#8a5a32', floor: 0.02, g: 14 });
    }
  }
  leafBurst(pos, n = 10, colors = ['#4f9a36', '#8fd04f', '#c7e35a']) {
    for (let i = 0; i < n; i++) this.leaves.emit({ pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2)), v: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2), size: 0.08 + Math.random() * 0.07, life: 1.6 + Math.random() * 1.2, color: colors[i % colors.length], g: 1.2, drag: 1.8, spin: (Math.random() - 0.5) * 8, floor: 0.02 });
  }
  dustPuff(pos, n = 10, spread = 1.5, color = '#d8c39a') {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.dust.emit({ pos: pos.clone().add(new THREE.Vector3(Math.cos(a) * spread * 0.3, 0.1, Math.sin(a) * spread * 0.3)), v: new THREE.Vector3(Math.cos(a) * spread, 0.6 + Math.random(), Math.sin(a) * spread), size: 0.18 + Math.random() * 0.2, life: 0.7 + Math.random() * 0.5, color, g: -0.4, drag: 2.5, grow: true }); }
  }
  sparkle(pos, n = 10, color = '#fff3a0', speed = 2.5) {
    for (let i = 0; i < n; i++) this.spark.emit({ pos: pos.clone(), v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed), size: 0.04 + Math.random() * 0.05, life: 0.5 + Math.random() * 0.4, color, g: 2, drag: 2 });
  }
  ring(pos, color = '#9fffb0', n = 24, r = 1) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; this.spark.emit({ pos: pos.clone().add(new THREE.Vector3(Math.cos(a) * 0.3 * r, 0.1, Math.sin(a) * 0.3 * r)), v: new THREE.Vector3(Math.cos(a) * 3 * r, 1.5 + Math.random(), Math.sin(a) * 3 * r), size: 0.06, life: 0.8, color, g: 1, drag: 2.5 }); }
  }
  // Gegenstand fliegt im Bogen zu einem (beweglichen) Ziel
  fly(obj, from, toFn, { dur = 0.45, arc = 1.2, delay = 0, onDone, spin = true, endScale = 0.6 } = {}) {
    obj.position.copy(from); obj.visible = delay <= 0; this.scene.add(obj);
    this.flyers.push({ obj, from: from.clone(), toFn, dur, arc, t: -delay, onDone, spin, s0: obj.scale.x, endScale });
  }
  update(dt) {
    this.chips.update(dt); this.leaves.update(dt); this.dust.update(dt); this.spark.update(dt);
    for (const f of this.flashes) { if (f.t >= f.life) { f.s.visible = false; continue; } f.t += dt; const k = f.t / f.life; f.s.scale.setScalar(f.size * (0.3 + k * 1.4)); f.s.material.opacity = 1 - k; }
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i]; f.t += dt; if (f.t < 0) continue; f.obj.visible = true;
      const k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k), to = f.toFn();
      _p.lerpVectors(f.from, to, e); _p.y += Math.sin(k * Math.PI) * f.arc; f.obj.position.copy(_p);
      if (f.spin) { f.obj.rotation.x += dt * 9; f.obj.rotation.y += dt * 6; }
      f.obj.scale.setScalar(f.s0 * (1 + (f.endScale - 1) * e));
      if (k >= 1) { this.scene.remove(f.obj); this.flyers.splice(i, 1); f.onDone && f.onDone(); }
    }
  }
  clear() { for (const f of this.flyers) this.scene.remove(f.obj); this.flyers.length = 0; this.chips.clear(); this.leaves.clear(); this.dust.clear(); this.spark.clear(); }
}

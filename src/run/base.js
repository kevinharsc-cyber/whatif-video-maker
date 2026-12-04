// Die Heimatbasis (Stufe 1 – das kleine Lager): Zelt, Lagerfeuer, Holz-Ankauf, Werkstatt, Tor zum Wald
import * as THREE from 'three';
import * as M from './models.js';

export const ZONES = {
  sell: { x: 3.7, z: 1.9, r: 1.7 },
  upgrade: { x: -3.7, z: 1.9, r: 1.7 },
  run: { x: 0, z: 6.6, r: 1.9 },
};
export const SPAWN = { x: 0, z: -2.2 };

export class Base {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.colliders = []; // { x, z, r }
    this.build();
  }
  add(o, x = 0, y = 0, z = 0, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.g.add(o); o.traverse((c) => { if (c.isMesh && c.castShadow !== false) { c.castShadow = c.castShadow || false; c.receiveShadow = true; } }); return o; }
  build() {
    const g = this.g;
    // Wasser
    const wt = M.waterTexture(); wt.repeat.set(10, 10);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.05 }));
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -0.9; g.add(this.water); this.wt = wt;
    // Insel (Klippe + Gras) – leicht unregelmäßige Ellipse
    const shape = new THREE.Shape(); const N = 64;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; const r = 1 + 0.04 * Math.sin(a * 5) + 0.03 * Math.sin(a * 9 + 1); const x = Math.cos(a) * 13.5 * r, z = Math.sin(a) * 12 * r; i ? shape.lineTo(x, z) : shape.moveTo(x, z); }
    const cliff = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.3, bevelSegments: 2, curveSegments: 4 });
    cliff.rotateX(Math.PI / 2); cliff.translate(0, -0.36, 0);
    const cl = new THREE.Mesh(cliff, [M.mat('#6dbb46', { roughness: 0.95 }), M.mat('#8a5a34', { roughness: 0.95 })]); cl.receiveShadow = true; g.add(cl);
    // Grasboden mit sandigem Platz (Vertex-Farben)
    const ground = new THREE.CircleGeometry(1, 96, 0, Math.PI * 2); ground.scale(13.4, 11.9, 1); ground.rotateX(-Math.PI / 2);
    const p = ground.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), grass = new THREE.Color('#79c64e'), grass2 = new THREE.Color('#5fae3e'), sand = new THREE.Color('#ead28c');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const plaza = Math.max(0, 1 - Math.hypot(x / 8.6, (z - 1.5) / 7.2)); const path = Math.max(0, 1 - Math.abs(x) / 1.8) * (z > 4 ? 1 : 0);
      const k = Math.min(1, Math.max(plaza * 3.2, path * 2)) + 0.08 * M.n3(x * 0.8, 0, z * 0.8);
      c.copy(grass2).lerp(grass, 0.5 + 0.5 * M.n3(x * 0.5, 1, z * 0.5)).lerp(sand, Math.max(0, Math.min(1, k)));
      col.set([c.r, c.g, c.b], i * 3);
    }
    ground.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); gm.position.y = 0.01; gm.receiveShadow = true; g.add(gm);
    // Bodenfelder
    this.pads = {
      sell: this.add(M.makePad([['VERKAUFEN', 92, '#fff4d6']], 'rgba(226,128,52,0.55)', 3.4), ZONES.sell.x, 0, ZONES.sell.z),
      upgrade: this.add(M.makePad([['UPGRADES', 96, '#f3e6ff']], 'rgba(140,86,200,0.5)', 3.4), ZONES.upgrade.x, 0, ZONES.upgrade.z),
      run: this.add(M.makePad([['IN DEN', 84, '#eaffd6'], ['WALD', 110, '#eaffd6']], 'rgba(80,170,70,0.55)', 3.4), ZONES.run.x, 0, ZONES.run.z),
    };
    for (const k in this.pads) this.pads[k].position.y = 0.04;
    // Holz-Ankauf + Lager
    this.stand = this.add(M.makeSellStand(), ZONES.sell.x + 0.6, 0, 4.4, Math.PI); this.colliders.push({ x: ZONES.sell.x + 0.6, z: 4.4, r: 0.9 }, { x: ZONES.sell.x - 0.2, z: 4.4, r: 0.8 }, { x: ZONES.sell.x + 1.4, z: 4.4, r: 0.8 });
    this.pile = new THREE.Group(); this.add(this.pile, 7.2, 0, 3.0, 0.3); this.colliders.push({ x: 7.2, z: 3.0, r: 1.4 });
    this.pileLogs = [];
    for (let i = 0; i < 60; i++) { const l = M.makeLog(); l.scale.set(1.4, 2.6, 1.4); const row = Math.floor(i / 10), k = i % 10; const inRow = 10 - row; void inRow; l.rotation.x = Math.PI / 2; l.position.set((k % 5 - 2) * 0.32 + (row % 2) * 0.16, 0.16 + row * 0.28, Math.floor(k / 5) * 0.75 - 0.37); l.visible = false; this.pile.add(l); this.pileLogs.push(l); }
    const pileBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.9), M.mat('#7a5232')); pileBase.position.y = 0.05; this.pile.add(pileBase);
    // Werkstatt
    this.bench = this.add(M.makeWorkbench(), ZONES.upgrade.x - 0.6, 0, 4.4, Math.PI); this.colliders.push({ x: ZONES.upgrade.x - 0.6, z: 4.4, r: 0.8 }, { x: ZONES.upgrade.x - 1.2, z: 4.4, r: 0.7 }, { x: ZONES.upgrade.x, z: 4.4, r: 0.7 });
    // Zelt + Lagerfeuer
    this.add(M.makeTent(), -6.2, 0, -4.6, 0.5); this.colliders.push({ x: -6.2, z: -4.6, r: 1.7 });
    this.fire = this.add(M.makeCampfire(), -2.6, 0, -5.2); this.colliders.push({ x: -2.6, z: -5.2, r: 0.6 });
    for (const [x, z, ry] of [[-3.6, -5.6, 0.4], [-1.6, -6.1, -0.3]]) { const l = M.makeLog(); l.scale.set(2.2, 2.4, 2.2); l.rotation.z = Math.PI / 2; const s = new THREE.Group(); s.add(l); l.position.y = 0.28; this.add(s, x, 0, z, ry); }
    // Tor zum Wald + Brücke
    this.gate = this.add(M.makeGate('ZUM WALD'), 0, 0, 9.6); this.colliders.push({ x: -2.1, z: 9.6, r: 0.4 }, { x: 2.1, z: 9.6, r: 0.4 });
    const bridge = new THREE.Group();
    for (let i = 0; i < 9; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.5), M.mat(i % 2 ? '#a8743f' : '#9a6a38')); pl.position.set((Math.random() - 0.5) * 0.1, 0.07, i * 0.58); pl.castShadow = true; pl.receiveShadow = true; bridge.add(pl); }
    this.add(bridge, 0, 0, 10.6);
    // Wald im Hintergrund (Instanzen)
    this.addForest();
    // Zäune vorne
    this.add(M.makeFence(7), -4.5, 0, -9.6, 0.05); this.add(M.makeFence(7), 4.5, 0, -9.6, -0.05);
    // Dekor: Gras, Blumen, Büsche, Steine
    this.addDecor();
    // Tutorial-Pfeil
    const arrow = new THREE.Group();
    const am = new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#2fd12a', emissiveIntensity: 0.6, roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.7, 4), am); head.rotation.x = Math.PI; head.position.y = 0.35;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), am); shaft.position.y = 1.05; arrow.add(head, shaft); arrow.visible = false; g.add(arrow); this.arrow = arrow;
  }
  addForest() {
    const R = M.rng(42);
    const pine = new THREE.InstancedMesh(M.pineTreeGeo(1), M.VC, 70), round = new THREE.InstancedMesh(M.smallTreeGeo(2), M.VC, 50);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let np = 0, nr = 0;
    const place = (x, z, big) => { const sc = (big ? 1.1 : 0.9) + R() * 0.45; q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); s.set(sc, sc, sc); p.set(x, 0, z); mtx.compose(p, q, s); if (R() < 0.6 && np < 70) pine.setMatrixAt(np++, mtx); else if (nr < 50) round.setMatrixAt(nr++, mtx); };
    // dichter Wald hinter dem Tor (auf einer zweiten Insel)
    for (let i = 0; i < 70; i++) { const x = (R() - 0.5) * 30, z = 15 + R() * 12; if (Math.abs(x) < 2.2 && z < 20) continue; place(x, z, true); }
    // Bäume am Inselrand
    for (let i = 0; i < 40; i++) { const a = R() * Math.PI * 2; if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.3) continue; if (Math.sin(a) < -0.6 && Math.abs(Math.cos(a)) < 0.5) continue; const r = 0.83 + R() * 0.12; place(Math.cos(a) * 13.2 * r, Math.sin(a) * 11.6 * r, false); }
    pine.count = np; round.count = nr; pine.castShadow = round.castShadow = true; pine.receiveShadow = round.receiveShadow = true;
    this.g.add(pine, round);
    // zweite Insel (Waldboden hinter der Brücke)
    const f = new THREE.Mesh(new THREE.CylinderGeometry(17, 16, 2.2, 40), [M.mat('#8a5a34'), M.mat('#5aa83d'), M.mat('#8a5a34')]); f.scale.set(1, 1, 0.5); f.position.set(0, -1.1, 21); f.receiveShadow = true; this.g.add(f);
  }
  addDecor() {
    const R = M.rng(9);
    const tuft = new THREE.InstancedMesh(M.grassTuftGeo(), M.VC, 420), fl = new THREE.InstancedMesh(M.flowerGeo(), M.VC, 120);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let nt = 0, nf = 0;
    for (let i = 0; i < 2000 && (nt < 420 || nf < 120); i++) {
      const x = (R() - 0.5) * 26, z = (R() - 0.5) * 23;
      if ((x / 13) ** 2 + (z / 11.6) ** 2 > 0.92) continue;
      if (Math.hypot(x / 8.6, (z - 1.5) / 7.2) < 1.05) continue; if (Math.abs(x) < 2.2 && z > 4) continue;
      q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 0.7 + R() * 0.8; s.set(sc, sc, sc); p.set(x, 0, z); mtx.compose(p, q, s);
      if (R() < 0.8 && nt < 420) { tuft.setMatrixAt(nt, mtx); c.setHSL(0.27 + R() * 0.05, 0.6, 0.45 + R() * 0.15); tuft.setColorAt(nt++, c); }
      else if (nf < 120) { fl.setMatrixAt(nf, mtx); c.set(['#ffffff', '#ffd1e8', '#fff3a0', '#c9b6ff'][Math.floor(R() * 4)]); fl.setColorAt(nf++, c); }
    }
    tuft.count = nt; fl.count = nf; this.g.add(tuft, fl);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + R(); const b = new THREE.Mesh(M.bushGeo(i + 3), M.VC); b.castShadow = true; const r = 0.78; const x = Math.cos(a) * 12.5 * r, z = Math.sin(a) * 11 * r; if (z > 7 && Math.abs(x) < 4) continue; b.position.set(x, 0, z); b.scale.setScalar(0.9 + R() * 0.5); this.g.add(b); this.colliders.push({ x, z, r: 0.7 }); }
    for (let i = 0; i < 5; i++) { const rk = new THREE.Mesh(M.rockGeo(i + 20), M.VC); rk.castShadow = true; rk.receiveShadow = true; const a = R() * 6.28; const x = Math.cos(a) * 10.5, z = Math.sin(a) * 9; if (z > 7 && Math.abs(x) < 4) continue; rk.position.set(x, 0, z); rk.scale.setScalar(0.5 + R() * 0.4); this.g.add(rk); this.colliders.push({ x, z, r: 0.5 }); }
  }
  setPile(stored) { const n = Math.min(this.pileLogs.length, Math.floor(stored / 8)); this.pileLogs.forEach((l, i) => (l.visible = i < n)); }
  pileTop(out = new THREE.Vector3()) { return out.set(7.2, 0.6 + Math.min(5, Math.floor(this.pileLogs.filter((l) => l.visible).length / 10)) * 0.28, 3.0); }
  standDrop(out = new THREE.Vector3()) { return out.set(ZONES.sell.x + 1.1, 1.1, 4.3); }
  pointArrow(zone) { if (!zone) { this.arrow.visible = false; return; } this.arrow.visible = true; this.arrowZone = ZONES[zone]; }
  // innerhalb der Insel halten + Kollision
  constrain(pos, r) {
    const ex = 12.2, ez = 10.6; let k = (pos.x / ex) ** 2 + (pos.z / ez) ** 2;
    const onBridge = Math.abs(pos.x) < 1.6 && pos.z > 8;
    if (k > 1 && !onBridge) { const s = 1 / Math.sqrt(k); pos.x *= s; pos.z *= s; }
    if (pos.z > 10.2) pos.z = 10.2;
    for (const c of this.colliders) { const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; } }
  }
  update(dt, t) {
    this.wt.offset.x = Math.sin(t * 0.1) * 0.02; this.wt.offset.y = t * 0.004;
    const [f1, f2] = this.fire.userData.flames; const fl = 1 + Math.sin(t * 17) * 0.08 + Math.sin(t * 23) * 0.06; f1.scale.set(1, fl, 1); f2.scale.set(1, 2 - fl, 1);
    this.bench.userData.gear.rotation.z += dt * 0.8;
    if (this.arrow.visible) { const z = this.arrowZone; this.arrow.position.set(z.x, 1.3 + Math.abs(Math.sin(t * 3.2)) * 0.6, z.z); this.arrow.rotation.y += dt * 2; }
  }
  set visible(v) { this.g.visible = v; }
}

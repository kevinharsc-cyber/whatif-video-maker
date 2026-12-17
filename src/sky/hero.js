// SKY CLIMB – die Spielfigur: ein Kletterer mit Gesicht, Gelenken und weichen Bewegungen.
// Alle Bewegungen (Stehen, Laufen, Springen, Fallen, Landen) werden aus Gelenkwinkeln berechnet und weich überblendet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const M = {
  skin: new THREE.MeshPhysicalMaterial({ color: 0xe6b08c, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0xffd0b0) }),
  jacket: new THREE.MeshPhysicalMaterial({ color: 0xff6a2a, roughness: 0.78, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc6a0) }),
  jacketDark: new THREE.MeshStandardMaterial({ color: 0xc94a18, roughness: 0.8 }),
  pants: new THREE.MeshPhysicalMaterial({ color: 0x2c3a55, roughness: 0.92, sheen: 0.4, sheenColor: new THREE.Color(0x8aa0c8) }),
  shoe: new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.6 }),
  sole: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.85 }),
  eyeW: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }),
  iris: new THREE.MeshStandardMaterial({ color: 0x4a6e3a, roughness: 0.3 }),
  pupil: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.1 }),
  lip: new THREE.MeshStandardMaterial({ color: 0x9a4a42, roughness: 0.5 }),
  bag: new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.85 }),
  strap: new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.9 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};

function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}
// Gliedmaße: Kapsel, die am Gelenk (oben) beginnt und nach unten zeigt
function limb(r, len, mat, parent, rb = r) {
  const g = new THREE.CapsuleGeometry(Math.max(r, rb), len - 2 * Math.max(r, rb), 6, 16);
  // leicht verjüngen
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + len / 2) / len; // 0 unten, 1 oben
    const s = (rb + (r - rb) * t) / Math.max(r, rb);
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  g.translate(0, -len / 2, 0);
  return mesh(g, mat, 0, 0, 0, parent);
}
const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };

export class Hero {
  constructor() {
    this.root = new THREE.Group();
    this.body = joint(this.root, 0, 0, 0);
    const hips = (this.hips = joint(this.body, 0, 0.95, 0));

    // Hose / Becken
    const pelvis = new THREE.SphereGeometry(0.16, 20, 14);
    pelvis.scale(1, 0.62, 0.72);
    mesh(pelvis, M.pants, 0, -0.02, 0, hips);

    // Oberkörper (Jacke) als gedrehtes Profil
    this.spine = joint(hips, 0, 0.04, 0);
    this.chest = joint(this.spine, 0, 0.12, 0);
    const prof = [[0, -0.17], [0.15, -0.16], [0.165, -0.05], [0.158, 0.08], [0.172, 0.22], [0.188, 0.3], [0.17, 0.37], [0.1, 0.42], [0.055, 0.44], [0, 0.445]].map(([r, y]) => new THREE.Vector2(r, y));
    const torso = new THREE.LatheGeometry(prof, 28);
    torso.scale(1, 1, 0.64);
    mesh(torso, M.jacket, 0, 0, 0, this.chest);
    mesh(new THREE.BoxGeometry(0.012, 0.5, 0.01), M.jacketDark, 0, 0.12, 0.112, this.chest); // Reißverschluss
    const hood = new THREE.TorusGeometry(0.1, 0.045, 10, 24, Math.PI * 1.3);
    const hm = mesh(hood, M.jacket, 0, 0.42, -0.02, this.chest);
    hm.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 1.15);
    const pocket = new RoundedBoxGeometry(0.22, 0.09, 0.04, 2, 0.02);
    mesh(pocket, M.jacketDark, 0, -0.05, 0.1, this.chest);

    // Rucksack mit Trägern
    mesh(new RoundedBoxGeometry(0.26, 0.32, 0.13, 3, 0.04), M.bag, 0, 0.17, -0.155, this.chest);
    mesh(new RoundedBoxGeometry(0.2, 0.12, 0.06, 2, 0.025), M.strap, 0, 0.08, -0.235, this.chest);
    for (const x of [-0.08, 0.08]) mesh(new THREE.BoxGeometry(0.03, 0.34, 0.012), M.strap, x, 0.2, 0.108, this.chest).rotation.x = -0.12;

    // Hals + Kopf
    this.neck = joint(this.chest, 0, 0.43, 0);
    limb(0.045, 0.12, M.skin, this.neck).rotation.x = Math.PI; // nach oben
    this.head = joint(this.neck, 0, 0.17, 0.005);
    this.buildHead(this.head);

    // Arme
    this.arm = {};
    for (const s of [-1, 1]) {
      const sh = joint(this.chest, 0.2 * s, 0.36, 0);
      mesh(new THREE.SphereGeometry(0.068, 14, 10), M.jacket, 0, -0.01, 0, sh);
      limb(0.062, 0.29, M.jacket, sh, 0.052);
      const el = joint(sh, 0, -0.28, 0);
      limb(0.05, 0.26, M.jacket, el, 0.042);
      mesh(new THREE.TorusGeometry(0.042, 0.012, 6, 14), M.jacketDark, 0, -0.24, 0, el).rotation.x = Math.PI / 2; // Bündchen
      const hand = new THREE.SphereGeometry(0.046, 14, 10);
      hand.scale(0.8, 1.15, 0.65);
      mesh(hand, M.skin, 0, -0.3, 0.005, el);
      const th = new THREE.CapsuleGeometry(0.016, 0.03, 4, 8);
      mesh(th, M.skin, -0.035 * s, -0.285, 0.025, el).rotation.z = 0.5 * s;
      this.arm[s] = { sh, el };
    }

    // Beine
    this.leg = {};
    for (const s of [-1, 1]) {
      const hp = joint(hips, 0.095 * s, -0.04, 0);
      limb(0.088, 0.45, M.pants, hp, 0.066);
      const kn = joint(hp, 0, -0.43, 0);
      limb(0.066, 0.44, M.pants, kn, 0.05);
      const an = joint(kn, 0, -0.43, 0);
      const shoe = new THREE.SphereGeometry(0.07, 16, 10);
      shoe.scale(0.85, 0.62, 1.75);
      mesh(shoe, M.shoe, 0, -0.045, 0.045, an);
      const sole = new RoundedBoxGeometry(0.12, 0.03, 0.25, 2, 0.012);
      mesh(sole, M.sole, 0, -0.078, 0.045, an);
      this.leg[s] = { hp, kn, an };
    }

    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.phase = 0;
    this.blinkT = 2;
    this.cur = new Map();
    this.time = 0;
  }

  buildHead(h) {
    // Kopf: ein Ei-förmiger Schädel, unten zum Kinn hin schmaler
    const skull = new THREE.SphereGeometry(0.112, 40, 30);
    const sp = skull.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i), f = y < 0 ? 1 - Math.min(1, -y / 0.112) * 0.22 : 1;
      sp.setX(i, sp.getX(i) * 0.9 * f);
      sp.setZ(i, sp.getZ(i) * (y < 0 ? 1 - Math.min(1, -y / 0.112) * 0.08 : 1));
      sp.setY(i, y * (y < 0 ? 1.18 : 1.04));
    }
    skull.computeVertexNormals();
    mesh(skull, M.skin, 0, 0, 0, h);
    // Augen (blinzeln über Skalierung)
    this.eyes = [];
    for (const s of [-1, 1]) {
      const e = joint(h, 0.039 * s, 0.012, 0.088);
      const w = new THREE.SphereGeometry(0.019, 16, 12);
      w.scale(1, 0.85, 0.6);
      mesh(w, M.eyeW, 0, 0, 0, e);
      mesh(new THREE.SphereGeometry(0.0105, 12, 8), M.iris, 0, 0, 0.0085, e).scale.z = 0.5;
      mesh(new THREE.SphereGeometry(0.0055, 10, 6), M.pupil, 0, 0, 0.0125, e).scale.z = 0.5;
      mesh(new THREE.SphereGeometry(0.0022, 6, 4), M.shine, 0.004, 0.004, 0.0145, e);
      // Augenbraue
      const b = mesh(new RoundedBoxGeometry(0.036, 0.008, 0.01, 2, 0.003), M.hair, 0.04 * s, 0.045, 0.094, h);
      b.rotation.z = -0.12 * s;
      this.eyes.push(e);
    }
    // Nase
    const nose = new THREE.SphereGeometry(0.016, 12, 10);
    nose.scale(0.8, 1.1, 1.1);
    mesh(nose, M.skin, 0, -0.018, 0.108, h);
    const bridge = new THREE.CapsuleGeometry(0.009, 0.03, 4, 8);
    mesh(bridge, M.skin, 0, 0.005, 0.104, h).rotation.x = -0.35;
    // Mund (lächelnd)
    const mouth = new THREE.TorusGeometry(0.022, 0.0045, 6, 18, Math.PI * 0.75);
    const mm = mesh(mouth, M.lip, 0, -0.05, 0.096, h);
    mm.rotation.z = Math.PI + Math.PI * 0.125;
    mm.rotation.x = -0.15;
    // Ohren
    for (const s of [-1, 1]) {
      const ear = new THREE.SphereGeometry(0.024, 10, 8);
      ear.scale(0.45, 1, 0.75);
      mesh(ear, M.skin, 0.101 * s, 0, -0.005, h);
    }
    // Haare: Kappe + Pony
    const cap = new THREE.SphereGeometry(0.12, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52);
    cap.scale(0.93, 1.05, 1.04);
    const c = mesh(cap, M.hair, 0, 0.012, -0.008, h);
    c.rotation.x = -0.32;
    // Pony: flache Strähnen entlang des Haaransatzes
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.32;
      const tuft = new THREE.SphereGeometry(0.03, 10, 8);
      tuft.scale(1.1, 0.38, 1.3);
      const tm = mesh(tuft, M.hair, Math.sin(a) * 0.095, 0.083 - Math.abs(i - 3) * 0.008, Math.cos(a) * 0.075, h);
      tm.rotation.set(-0.35, a, 0);
    }
  }

  // Setzt Gelenkwinkel weich (k = Geschwindigkeit der Überblendung)
  set(obj, prop, axis, v, k) {
    const key = obj.uuid + prop + axis;
    const c = this.cur.has(key) ? this.cur.get(key) : obj[prop][axis];
    const n = c + (v - c) * k;
    this.cur.set(key, n);
    obj[prop][axis] = n;
  }

  // st: { speed (0..1), grounded, vy, landI (0..1), landT (s), airT (s) }
  update(dt, st) {
    this.time += dt;
    const k = 1 - Math.exp(-16 * dt);
    const s = st.grounded ? st.speed : 0;
    this.phase += dt * (6 + 7.5 * st.speed) * (st.grounded ? 1 : 0.3);
    const ph = this.phase, sin = Math.sin(ph), cos = Math.cos(ph);
    const breath = Math.sin(this.time * 2.1);

    // Luft-Anteil
    const air = st.grounded ? 0 : 1;
    const rise = air * Math.max(0, Math.min(1, st.vy / 6));
    const fall = air * (1 - rise);
    const flail = Math.min(1, Math.max(0, (-st.vy - 4) / 14)) * fall;
    const ft = this.time * (8 + 6 * flail);

    // Landen (in die Knie gehen)
    const crouch = st.landI * Math.max(0, 1 - st.landT / 0.32) ** 1.5;

    // Körper
    this.set(this.body, 'position', 'y', s * (Math.abs(cos) * 0.06 - 0.035) - crouch * 0.3 + air * 0.02, k);
    this.set(this.spine, 'rotation', 'x', 0.02 + s * 0.2 + rise * 0.05 + fall * 0.12 + crouch * 0.45 + (1 - s) * (1 - air) * breath * 0.01, k);
    this.set(this.chest, 'rotation', 'y', s * sin * 0.16, k);
    this.set(this.hips, 'rotation', 'y', -s * sin * 0.1, k);
    this.set(this.neck, 'rotation', 'x', -s * 0.1 + fall * 0.25 - crouch * 0.3, k);
    this.set(this.neck, 'rotation', 'y', (1 - s) * (1 - air) * Math.sin(this.time * 0.5) * 0.15, k);

    for (const side of [-1, 1]) {
      const L = this.leg[side], A = this.arm[side];
      const sv = side < 0 ? sin : -sin, cv = side < 0 ? cos : -cos;
      // Beine
      const runThigh = -sv * 0.95, runKnee = 0.12 + Math.max(0, cv) * 1.35 + 0.25;
      const riseThigh = side < 0 ? -1.15 : 0.2, riseKnee = side < 0 ? 1.35 : 0.55;
      const fallThigh = -0.35 + Math.sin(ft + side) * 0.35 * flail, fallKnee = 0.55 + Math.cos(ft + side) * 0.35 * flail;
      this.set(L.hp, 'rotation', 'x', (1 - air) * (s * runThigh) + rise * riseThigh + fall * fallThigh - crouch * 1.05, k);
      this.set(L.hp, 'rotation', 'z', side * (0.03 + fall * 0.12), k);
      this.set(L.kn, 'rotation', 'x', (1 - air) * (0.04 + s * runKnee) + rise * riseKnee + fall * fallKnee + crouch * 2.0, k);
      this.set(L.an, 'rotation', 'x', -crouch * 0.9 + s * (Math.max(0, -cv) * 0.3 - 0.1), k);
      // Arme
      const runSh = sv * 0.85, idleZ = side * 0.1 + side * breath * 0.01;
      this.set(A.sh, 'rotation', 'x', (1 - air) * s * runSh + rise * -2.3 + fall * (-0.7 + Math.sin(ft * 1.3 + side * 2) * 0.5 * flail) - crouch * 0.7, k);
      this.set(A.sh, 'rotation', 'z', (1 - air) * (idleZ + side * s * 0.12) + rise * side * 0.35 + fall * side * (1.25 + Math.cos(ft + side) * 0.25 * flail) + crouch * side * 0.3, k);
      this.set(A.el, 'rotation', 'x', -((1 - air) * (0.18 + s * 1.05) + rise * 0.35 + fall * 0.5 + crouch * 0.4), k);
    }

    // An der Kante hängen / hochziehen (überschreibt die anderen Posen)
    if (st.hang || st.climb >= 0) {
      const c = Math.max(0, st.climb), kk = 1 - Math.exp(-22 * dt);
      this.set(this.body, 'position', 'y', 0, kk);
      this.set(this.spine, 'rotation', 'x', 0.05 + c * 0.55, kk);
      this.set(this.neck, 'rotation', 'x', -0.35 + c * 0.2, kk);
      for (const side of [-1, 1]) {
        const L = this.leg[side], A = this.arm[side], lead = side < 0 ? 1 : 0;
        this.set(A.sh, 'rotation', 'x', -2.85 + c * 2.1, kk);
        this.set(A.sh, 'rotation', 'z', side * (0.28 - c * 0.1), kk);
        this.set(A.el, 'rotation', 'x', -(0.15 + Math.sin(c * Math.PI) * 1.2), kk);
        this.set(L.hp, 'rotation', 'x', 0.12 + Math.sin(this.time * 2 + side) * 0.06 * (1 - c) - c * (lead ? 1.5 : 0.4), kk);
        this.set(L.kn, 'rotation', 'x', 0.35 + c * (lead ? 1.7 : 0.6), kk);
        this.set(L.hp, 'rotation', 'z', side * 0.05, kk);
      }
    }

    // Blinzeln
    this.blinkT -= dt;
    const bl = this.blinkT < 0 ? Math.max(0.08, Math.abs(this.blinkT + 0.06) / 0.06) : 1;
    if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 3.5;
    this.eyes.forEach((e) => (e.scale.y = Math.min(1, bl)));
  }
}

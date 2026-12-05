// Die Heimatbasis: Insel mit Holz-Ankauf, Werkstatt, Handelsposten, Sägewerk, Angelplatz, Auftragsbrett, Sammelbuch (Zelt),
// Lager, Baustellen-Brett und 6 Bauprojekten. Jedes Gebäude ist einzeln anklickbar (userData.click).
import * as THREE from 'three';
import * as M from './models.js';
import { PROJECT_ORDER } from './data.js';
import { makeXmasTree } from './xmas.js';
import { nameTag, badge, makeSite, makeTradePost, makeSawmill, makeDock, makeQuestBoard, makeProject, makeBuildBoard } from './buildings.js';

const EX = 17.5, EZ = 14.5; // Halbachsen der Insel
export const ZONES = {
  sell: { x: 3.7, z: 1.9, r: 1.7 },
  upgrade: { x: -3.7, z: 1.9, r: 1.7 },
  run: { x: 0, z: 9.8, r: 1.9 },
};
export const SPAWN = { x: 0, z: -2.2 };
export const SPOTS = {
  trade: { x: -11.5, z: 1.5, ry: Math.PI - 0.5, tag: 'Handelsposten', y: 4.2 },
  saw: { x: 11.2, z: -3.4, ry: Math.PI + 0.45, tag: 'Sägewerk', y: 4.4 },
  dock: { x: -3.5, z: -12.4, ry: 0, tag: 'Angelplatz', y: 2.2 },
  quests: { x: 3.2, z: -5.6, ry: Math.PI, tag: 'Aufträge', y: 3.1 },
  book: { x: -6.2, z: -4.6, ry: 0.5, tag: 'Sammelbuch', y: 2.9 },
  store: { x: 7.2, z: 3.0, ry: 0.3, tag: 'Lager', y: 2.6 },
  build: { x: 7.5, z: -8.6, ry: Math.PI - 0.3, tag: 'Bauprojekte', y: 2.6 },
};
export const PROJ_POS = {
  bridge: { x: 16.6, z: -6, ry: Math.PI / 2 },
  tower: { x: -14, z: -4.8, ry: 0, col: 1.4 },
  market: { x: -7, z: 9.4, ry: Math.PI + 0.3, col: 2.6 },
  warehouse: { x: 12.4, z: 7.2, ry: Math.PI - 0.6, col: 2.3 },
  harbor: { x: 7, z: -12.6, ry: 0 },
  research: { x: -12.6, z: 8.4, ry: Math.PI - 0.7, col: 1.7 },
};
const ISLET = { x: 26.2, z: -6, r: 3.6 };
export const XMAS_POS = { x: 6.0, z: 8.4 }; // Weihnachtsbaum (nur während des Events)

export class Base {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.colliders = []; // { x, z, r, on? }
    this.clickables = []; this.tags = {}; this.badges = {}; this.projects = {}; this.sites = {};
    this.build();
  }
  add(o, x = 0, y = 0, z = 0, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.g.add(o); o.traverse((c) => { if (c.isMesh) c.receiveShadow = true; }); return o; }
  clickable(o, id) { o.userData.click = id; this.clickables.push(o); return o; }
  tag(id, text, x, y, z) { const t = nameTag(text); t.position.set(x, y, z); this.g.add(t); this.tags[id] = t; const b = badge(); b.position.set(x + 1.2, y + 0.35, z); this.g.add(b); this.badges[id] = b; return t; }
  build() {
    const g = this.g;
    // Wasser
    const wt = M.waterTexture(); wt.repeat.set(14, 14);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.05 }));
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -0.9; g.add(this.water); this.wt = wt;
    // Insel (Klippe + Gras) – leicht unregelmäßige Ellipse
    const shape = new THREE.Shape(); const N = 80;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; const r = 1 + 0.035 * Math.sin(a * 5) + 0.025 * Math.sin(a * 9 + 1); const x = Math.cos(a) * EX * r, z = Math.sin(a) * EZ * r; i ? shape.lineTo(x, z) : shape.moveTo(x, z); }
    const cliff = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.3, bevelSegments: 2, curveSegments: 4 });
    cliff.rotateX(Math.PI / 2); cliff.translate(0, -0.36, 0);
    const cl = new THREE.Mesh(cliff, [M.mat('#6dbb46', { roughness: 0.95 }), M.mat('#8a5a34', { roughness: 0.95 })]); cl.receiveShadow = true; g.add(cl);
    // Grasboden mit sandigem Platz und Wegen zu den Gebäuden
    const ground = new THREE.CircleGeometry(1, 128, 0, Math.PI * 2); ground.scale(EX - 0.1, EZ - 0.1, 1); ground.rotateX(-Math.PI / 2);
    const p = ground.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), grass = new THREE.Color('#79c64e'), grass2 = new THREE.Color('#5fae3e'), sand = new THREE.Color('#ead28c');
    const segDist = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); return Math.hypot(x - ax - vx * t, z - az - vz * t); };
    const paths = Object.values(SPOTS).map((s) => [0, 1, s.x, s.z]);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const plaza = Math.max(0, 1 - Math.hypot(x / 8.6, (z - 1.5) / 7.2)); const path = Math.max(0, 1 - Math.abs(x) / 1.8) * (z > 4 ? 1 : 0);
      let side = 0; for (const q of paths) side = Math.max(side, 1 - segDist(x, z, ...q) / 1.1);
      const k = Math.min(1, Math.max(plaza * 3.2, path * 2, side * 1.6)) + 0.08 * M.n3(x * 0.8, 0, z * 0.8);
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
    // Holz-Ankauf
    this.stand = this.clickable(this.add(M.makeSellStand(), ZONES.sell.x + 0.6, 0, 4.4, Math.PI), 'sell'); this.colliders.push({ x: ZONES.sell.x + 0.6, z: 4.4, r: 0.9 }, { x: ZONES.sell.x - 0.2, z: 4.4, r: 0.8 }, { x: ZONES.sell.x + 1.4, z: 4.4, r: 0.8 });
    // Lager (Holzstapel)
    const S = SPOTS;
    this.pile = this.clickable(new THREE.Group(), 'store'); this.add(this.pile, S.store.x, 0, S.store.z, S.store.ry); this.colliders.push({ x: S.store.x, z: S.store.z, r: 1.4 });
    this.pileLogs = [];
    for (let i = 0; i < 60; i++) { const l = M.makeLog(); l.scale.set(1.4, 2.6, 1.4); const row = Math.floor(i / 10), k = i % 10; l.rotation.x = Math.PI / 2; l.position.set((k % 5 - 2) * 0.32 + (row % 2) * 0.16, 0.16 + row * 0.28, Math.floor(k / 5) * 0.75 - 0.37); l.visible = false; this.pile.add(l); this.pileLogs.push(l); }
    const pileBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.9), M.mat('#7a5232')); pileBase.position.y = 0.05; this.pile.add(pileBase);
    // Werkstatt
    this.bench = this.clickable(this.add(M.makeWorkbench(), ZONES.upgrade.x - 0.6, 0, 4.4, Math.PI), 'upgrade'); this.colliders.push({ x: ZONES.upgrade.x - 0.6, z: 4.4, r: 0.8 }, { x: ZONES.upgrade.x - 1.2, z: 4.4, r: 0.7 }, { x: ZONES.upgrade.x, z: 4.4, r: 0.7 });
    // Zelt (= Sammelbuch) + Lagerfeuer
    this.tent = this.clickable(this.add(M.makeTent(), S.book.x, 0, S.book.z, S.book.ry), 'book'); this.colliders.push({ x: S.book.x, z: S.book.z, r: 1.7 });
    this.fire = this.add(M.makeCampfire(), -2.6, 0, -5.2); this.colliders.push({ x: -2.6, z: -5.2, r: 0.6 });
    for (const [x, z, ry] of [[-3.6, -5.6, 0.4], [-1.6, -6.1, -0.3]]) { const l = M.makeLog(); l.scale.set(2.2, 2.4, 2.2); l.rotation.z = Math.PI / 2; const s = new THREE.Group(); s.add(l); l.position.y = 0.28; this.add(s, x, 0, z, ry); }
    // Gebäude
    this.buildings();
    // Tor zum Wald + Brücke
    this.gate = this.add(M.makeGate('ZUM WALD'), 0, 0, EZ - 1.6); this.colliders.push({ x: -2.1, z: EZ - 1.6, r: 0.4 }, { x: 2.1, z: EZ - 1.6, r: 0.4 });
    const bridge = new THREE.Group();
    for (let i = 0; i < 14; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.5), M.mat(i % 2 ? '#a8743f' : '#9a6a38')); pl.position.set(0, 0.07, i * 0.58); pl.castShadow = true; pl.receiveShadow = true; bridge.add(pl); }
    this.add(bridge, 0, 0, EZ - 0.6);
    this.addForest();
    this.addDecor();
    // Tutorial-Pfeil
    const arrow = new THREE.Group();
    const am = new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#2fd12a', emissiveIntensity: 0.6, roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.7, 4), am); head.rotation.x = Math.PI; head.position.y = 0.35;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), am); shaft.position.y = 1.05; arrow.add(head, shaft); arrow.visible = false; g.add(arrow); this.arrow = arrow;
  }
  buildings() {
    const S = SPOTS;
    this.trade = this.clickable(this.add(makeTradePost(), S.trade.x, 0, S.trade.z, S.trade.ry), 'trade'); this.colliders.push({ x: S.trade.x, z: S.trade.z, r: 2.0 });
    this.saw = this.clickable(this.add(makeSawmill(), S.saw.x, 0, S.saw.z, S.saw.ry), 'saw'); this.colliders.push({ x: S.saw.x, z: S.saw.z, r: 2.1 });
    this.dock = this.clickable(this.add(makeDock(false), S.dock.x, 0, S.dock.z, S.dock.ry), 'dock');
    this.board = this.clickable(this.add(makeQuestBoard(), S.quests.x, 0, S.quests.z, S.quests.ry), 'quests'); this.colliders.push({ x: S.quests.x, z: S.quests.z, r: 1.1 });
    this.buildBoard = this.clickable(this.add(makeBuildBoard(), S.build.x, 0, S.build.z, S.build.ry), 'build'); this.colliders.push({ x: S.build.x, z: S.build.z, r: 0.9 });
    for (const id in S) this.tag(id, S[id].tag, S[id].x, S[id].y, S[id].z);
    for (const id of PROJECT_ORDER) {
      const P = PROJ_POS[id];
      const site = makeSite(id === 'bridge' ? 2.4 : id === 'harbor' ? 3.6 : 3, id === 'harbor' ? 2.4 : 3); this.sites[id] = this.clickable(this.add(site, P.x - (id === 'bridge' ? 1.2 : 0), 0, P.z + (id === 'harbor' ? 1.4 : 0), P.ry), 'build');
      const m = this.clickable(this.add(makeProject(id), P.x, 0, P.z, P.ry), 'build'); m.visible = false; this.projects[id] = m;
      if (P.col) this.colliders.push({ x: P.x, z: P.z, r: P.col, on: false, proj: id });
    }
    // Weihnachtsbaum mit Adventskalender (sichtbar vom 1.12. bis 6.1.)
    this.xtree = this.clickable(this.add(makeXmasTree(), XMAS_POS.x, 0, XMAS_POS.z, 0), 'xmas'); this.xtree.visible = false;
    this.xcol = { x: XMAS_POS.x, z: XMAS_POS.z, r: 1.45, on: false }; this.colliders.push(this.xcol);
    this.tag('xmas', 'Adventskalender', XMAS_POS.x, 4.6, XMAS_POS.z); this.tags.xmas.visible = false;
    // Nachbarinsel (wird mit der Brücke erreichbar)
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(ISLET.r + 0.6, ISLET.r, 2.2, 28), [M.mat('#8a5a34'), M.mat('#6dbb46'), M.mat('#8a5a34')]); isl.position.set(ISLET.x, -1.08, ISLET.z); isl.receiveShadow = true; this.g.add(isl);
    for (let i = 0; i < 5; i++) { const a = i * 1.3, t = new THREE.Mesh(M.pineTreeGeo(i + 3), M.VC); t.position.set(ISLET.x + Math.cos(a) * 2.4, 0, ISLET.z + Math.sin(a) * 2.4); t.castShadow = true; this.g.add(t); this.colliders.push({ x: t.position.x, z: t.position.z, r: 0.5 }); }
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), M.mat('#ffcf3a', { metalness: 0.6, roughness: 0.35 })); chest.position.set(ISLET.x + 0.6, 0.25, ISLET.z); chest.castShadow = true; this.g.add(chest);
  }
  nearBuilding(x, z, m = 3.4) {
    for (const s of Object.values(SPOTS)) if (Math.hypot(x - s.x, z - s.z) < m) return true;
    for (const s of Object.values(PROJ_POS)) if (Math.hypot(x - s.x, z - s.z) < m) return true;
    if (Math.abs(x - SPOTS.dock.x) < 1.6 && z < -9) return true;
    if (Math.hypot(x - XMAS_POS.x, z - XMAS_POS.z) < m) return true;
    return false;
  }
  addForest() {
    const R = M.rng(42);
    const pine = new THREE.InstancedMesh(M.pineTreeGeo(1), M.VC, 90), round = new THREE.InstancedMesh(M.smallTreeGeo(2), M.VC, 60);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let np = 0, nr = 0;
    const place = (x, z, big) => { const sc = (big ? 1.1 : 0.9) + R() * 0.45; q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); s.set(sc, sc, sc); p.set(x, 0, z); mtx.compose(p, q, s); if (R() < 0.6 && np < 90) pine.setMatrixAt(np++, mtx); else if (nr < 60) round.setMatrixAt(nr++, mtx); };
    for (let i = 0; i < 80; i++) { const x = (R() - 0.5) * 36, z = EZ + 7 + R() * 13; if (Math.abs(x) < 2.4 && z < EZ + 12) continue; place(x, z, true); }
    for (let i = 0; i < 60; i++) { const a = R() * Math.PI * 2; const r = 0.86 + R() * 0.1, x = Math.cos(a) * EX * r, z = Math.sin(a) * EZ * r; if (Math.abs(x) < 3.5 && z > 0) continue; if (z < -2) continue; if (this.nearBuilding(x, z, 3.8)) continue; place(x, z, false); this.colliders.push({ x, z, r: 0.45 }); }
    pine.count = np; round.count = nr; pine.castShadow = round.castShadow = true; pine.receiveShadow = round.receiveShadow = true;
    this.g.add(pine, round);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(19, 18, 2.2, 40), [M.mat('#8a5a34'), M.mat('#5aa83d'), M.mat('#8a5a34')]); f.scale.set(1, 1, 0.5); f.position.set(0, -1.1, EZ + 13); f.receiveShadow = true; this.g.add(f);
  }
  addDecor() {
    const R = M.rng(9);
    const tuft = new THREE.InstancedMesh(M.grassTuftGeo(), M.VC, 700), fl = new THREE.InstancedMesh(M.flowerGeo(), M.VC, 200);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let nt = 0, nf = 0;
    for (let i = 0; i < 4000 && (nt < 700 || nf < 200); i++) {
      const x = (R() - 0.5) * EX * 2, z = (R() - 0.5) * EZ * 2;
      if ((x / (EX - 0.4)) ** 2 + (z / (EZ - 0.4)) ** 2 > 0.92) continue;
      if (Math.hypot(x / 8.6, (z - 1.5) / 7.2) < 1.05) continue; if (Math.abs(x) < 2.2 && z > 4) continue; if (this.nearBuilding(x, z, 2.6)) continue;
      q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 0.7 + R() * 0.8; s.set(sc, sc, sc); p.set(x, 0, z); mtx.compose(p, q, s);
      if (R() < 0.8 && nt < 700) { tuft.setMatrixAt(nt, mtx); c.setHSL(0.27 + R() * 0.05, 0.6, 0.45 + R() * 0.15); tuft.setColorAt(nt++, c); }
      else if (nf < 200) { fl.setMatrixAt(nf, mtx); c.set(['#ffffff', '#ffd1e8', '#fff3a0', '#c9b6ff'][Math.floor(R() * 4)]); fl.setColorAt(nf++, c); }
    }
    tuft.count = nt; fl.count = nf; this.g.add(tuft, fl);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28 + R(); const r = 0.8; const x = Math.cos(a) * EX * r, z = Math.sin(a) * EZ * r; if ((z > 7 && Math.abs(x) < 4) || z < -8 || this.nearBuilding(x, z)) continue; const b = new THREE.Mesh(M.bushGeo(i + 3), M.VC); b.castShadow = true; b.position.set(x, 0, z); b.scale.setScalar(0.9 + R() * 0.5); this.g.add(b); this.colliders.push({ x, z, r: 0.7 }); }
    for (let i = 0; i < 7; i++) { const a = R() * 6.28; const x = Math.cos(a) * EX * 0.7, z = Math.sin(a) * EZ * 0.7; if ((z > 7 && Math.abs(x) < 4) || this.nearBuilding(x, z)) continue; const rk = new THREE.Mesh(M.rockGeo(i + 20), M.VC); rk.castShadow = true; rk.receiveShadow = true; rk.position.set(x, 0, z); rk.scale.setScalar(0.5 + R() * 0.4); this.g.add(rk); this.colliders.push({ x, z, r: 0.5 }); }
  }
  // Optik an den Spielstand anpassen
  sync(st) {
    this.trade.userData.setLevel(st.trade.lvl);
    this.saw.userData.setLevel(st.saw.lvl);
    this.dock.userData.setBuilt(!!st.dock.built); this.dockBuilt = !!st.dock.built;
    for (const id of PROJECT_ORDER) { const b = !!st.projects[id]; this.projects[id].visible = b; this.sites[id].visible = !b; }
    for (const c of this.colliders) if (c.proj) c.on = !!st.projects[c.proj];
    this.bridgeBuilt = !!st.projects.bridge;
    const stored = Object.values(st.store || {}).reduce((a, b) => a + b, 0);
    this.setPile(stored * 2);
    const sd = this.saw.userData, planks = st.store.planks || 0;
    sd.planks.forEach((p, i) => (p.visible = st.saw.lvl > 0 && planks > i * 4));
    sd.running = st.saw.lvl > 0 && (st.store.wood || 0) > 0;
  }
  setBadges(quests, trade, xmas = 0) { this.badges.quests.visible = quests > 0; this.badges.trade.visible = trade; this.badges.xmas.visible = this.xmasOn && xmas > 0; }
  setXmas(on) { this.xmasOn = on; this.xtree.visible = on; this.tags.xmas.visible = on; this.xcol.on = on; if (!on) this.badges.xmas.visible = false; }
  setPile(stored) { const n = Math.min(this.pileLogs.length, Math.floor(stored / 8)); this.pileLogs.forEach((l, i) => (l.visible = i < n)); }
  pileTop(out = new THREE.Vector3()) { return out.set(SPOTS.store.x, 0.6 + Math.min(5, Math.floor(this.pileLogs.filter((l) => l.visible).length / 10)) * 0.28, SPOTS.store.z); }
  standDrop(out = new THREE.Vector3()) { return out.set(ZONES.sell.x + 1.1, 1.1, 4.3); }
  pointArrow(zone) { if (!zone) { this.arrow.visible = false; return; } const z = ZONES[zone] || SPOTS[zone]; if (!z) return; this.arrow.visible = true; this.arrowZone = z; }
  // innerhalb der Insel halten + Kollision
  constrain(pos, r) {
    const ex = EX - 1.6, ez = EZ - 1.6; const k = (pos.x / ex) ** 2 + (pos.z / ez) ** 2;
    const onBridge = Math.abs(pos.x) < 1.6 && pos.z > ez - 2;
    const onDock = this.dockBuilt && Math.abs(pos.x - SPOTS.dock.x) < 0.75 && pos.z < -ez + 2 && pos.z > SPOTS.dock.z - 5.0;
    const onProjBridge = this.bridgeBuilt && Math.abs(pos.z - PROJ_POS.bridge.z) < 0.9 && pos.x > ex - 2 && pos.x < ISLET.x;
    const onIslet = this.bridgeBuilt && Math.hypot(pos.x - ISLET.x, pos.z - ISLET.z) < ISLET.r - 0.4;
    if (k > 1 && !onBridge && !onDock && !onProjBridge && !onIslet) { const s = 1 / Math.sqrt(k); pos.x *= s; pos.z *= s; }
    if (onIslet) { const dx = pos.x - ISLET.x, dz = pos.z - ISLET.z, d = Math.hypot(dx, dz), m = ISLET.r - 0.5; if (d > m && !(Math.abs(pos.z - PROJ_POS.bridge.z) < 0.9 && pos.x < ISLET.x)) { pos.x = ISLET.x + (dx / d) * m; pos.z = ISLET.z + (dz / d) * m; } }
    if (pos.z > EZ - 1.0) pos.z = EZ - 1.0;
    for (const c of this.colliders) { if (c.on === false) continue; const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; } }
  }
  update(dt, t) {
    this.wt.offset.x = Math.sin(t * 0.1) * 0.02; this.wt.offset.y = t * 0.004;
    const [f1, f2] = this.fire.userData.flames; const fl = 1 + Math.sin(t * 17) * 0.08 + Math.sin(t * 23) * 0.06; f1.scale.set(1, fl, 1); f2.scale.set(1, 2 - fl, 1);
    this.bench.userData.gear.rotation.z += dt * 0.8;
    const coin = this.trade.userData.coin; coin.rotation.y = t * 2; coin.position.y += Math.sin(t * 3) * 0.002;
    const sd = this.saw.userData;
    if (sd.running) {
      sd.saw.rotation.y += dt * 18; sd.mill.userData.beltTex.offset.x -= dt * 0.6;
      for (const l of sd.logs) { l.position.x += dt * 0.7; if (l.position.x > 2.2) l.position.x = -2.2; l.visible = Math.abs(l.position.x - 0.2) > 0.25 || l.position.x < 0.2; }
    }
    this.dock.userData.bob.position.y = -0.8 + Math.sin(t * 2.4) * 0.04;
    const P = this.projects;
    if (P.tower.userData.flag) P.tower.userData.flag.rotation.y = Math.sin(t * 3) * 0.4;
    if (P.harbor.userData.boat) { P.harbor.userData.boat.position.y = -0.55 + Math.sin(t * 1.3) * 0.06; P.harbor.userData.boat.rotation.z = Math.sin(t * 1.1) * 0.05; }
    if (P.research.userData.spin) { P.research.userData.spin.rotation.y = t * 1.5; P.research.userData.scope.rotation.z = Math.sin(t * 0.3) * 0.3; }
    if (this.xmasOn) { const L = this.xtree.userData; L.lights.forEach((m, i) => (m.emissiveIntensity = 0.35 + 0.65 * (Math.sin(t * 3 + i * 1.7) > 0 ? 1 : 0.2))); L.star.rotation.y = t * 0.8; }
    for (const id in this.badges) { const b = this.badges[id]; if (b.visible) b.scale.setScalar(0.7 + Math.abs(Math.sin(t * 4)) * 0.12); }
    if (this.arrow.visible) { const z = this.arrowZone; this.arrow.position.set(z.x, 1.3 + Math.abs(Math.sin(t * 3.2)) * 0.6 + (z.r ? 0 : 1.5), z.z); this.arrow.rotation.y += dt * 2; }
  }
  set visible(v) { this.g.visible = v; }
}

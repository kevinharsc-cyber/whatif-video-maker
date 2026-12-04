// Gebäude der Basis: Handelsposten, Sägewerk (mit Förderband), Angelplatz, Auftragsbrett, Baustellen-Brett, 6 Bauprojekte
// Alle Modelle schauen mit ihrer Vorderseite nach +z (die Basis dreht sie zur Inselmitte).
import * as THREE from 'three';
import * as M from './models.js';

const box = (w, h, d, m, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p && p.add(o); return o; };
const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, p, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p && p.add(o); return o; };
const WOOD = () => M.mat('#a0683a'), DARK = () => M.mat('#6b4426'), ROOF = (c = '#c0503a') => M.mat(c, { roughness: 0.7 });
function roof(w, d, h, m, y, p) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; p.add(o); return o; }
function sign(text, w, h, color = '#ffe08a', bg = '#4a2d16') { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: M.labelTexture([[text, 96, color]], { w: 640, h: Math.round(640 * h / w), bg }), transparent: true })); return m; }

// schwebendes Namensschild (immer zur Kamera gedreht)
export function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.font = '64px "Lilita One", "Arial Black", sans-serif'; const w = Math.min(500, x.measureText(text).width + 60);
  x.fillStyle = 'rgba(40,24,12,0.78)'; x.beginPath(); x.roundRect((512 - w) / 2, 18, w, 92, 40); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff4d6'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(2.6, 0.65, 1); s.renderOrder = 5; return s;
}
// rotes Ausrufezeichen (z. B. Auftrag fertig / Münzen abholbereit)
export function badge() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ff3a3a'; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill(); x.lineWidth = 10; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = '#fff'; x.font = '90px "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); s.scale.set(0.7, 0.7, 1); s.renderOrder = 21; s.visible = false; return s;
}
// Baustelle (noch nicht gebaut): Pfähle, Absperrband, Bretterstapel
export function makeSite(w = 3, d = 3) {
  const g = new THREE.Group(), tape = M.mat('#ffcc2a', { emissive: '#4a3a00', emissiveIntensity: 0.3 });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.mat('#c9a874', { roughness: 1 })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.02; pad.receiveShadow = true; g.add(pad);
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) cyl(0.06, 0.07, 0.9, DARK(), x, 0.45, z, g, 6);
  for (const [x, z, l, ry] of [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, Math.PI / 2], [w / 2, 0, d, Math.PI / 2]]) { const t = box(l, 0.08, 0.02, tape, x, 0.7, z, g); t.rotation.y = ry; }
  for (let i = 0; i < 4; i++) box(1.2, 0.08, 0.22, WOOD(), 0.2, 0.06 + i * 0.09, -0.2 + (i % 2) * 0.05, g);
  return g;
}

// ---------------------------------------------------------------- Handelsposten (Stufe 0 = Baustelle, 1–5 wird größer)
export function makeTradePost() {
  const g = new THREE.Group(), site = makeSite(3.4, 3); g.add(site);
  const house = new THREE.Group(); g.add(house);
  const parts = [];
  // Stufe 1: Marktstand
  const s1 = new THREE.Group(); house.add(s1); parts.push(s1);
  box(2.6, 0.9, 1.0, WOOD(), 0, 0.45, 0.6, s1); for (const x of [-1.2, 1.2]) cyl(0.07, 0.07, 2.4, DARK(), x, 1.2, 0.1, s1, 6);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const cx = c.getContext('2d'); for (let i = 0; i < 8; i++) { cx.fillStyle = i % 2 ? '#fff4e0' : '#2f7fd0'; cx.fillRect(i * 32, 0, 32, 64); }
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.3), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide })); awn.position.set(0, 2.3, 0.6); awn.rotation.x = -1.1; awn.castShadow = true; s1.add(awn);
  for (let i = 0; i < 3; i++) box(0.4, 0.3, 0.3, M.mat(['#c98a4a', '#e8c088', '#7a4a2a'][i]), -0.8 + i * 0.8, 1.05, 0.6, s1);
  // Stufe 2: Hütte dahinter
  const s2 = new THREE.Group(); house.add(s2); parts.push(s2);
  box(3.0, 1.8, 1.8, M.mat('#d8b483'), 0, 0.9, -1.0, s2); roof(3.4, 2.2, 1.0, ROOF('#2f6fb0'), 1.8, s2).position.z = -1.0;
  // Stufe 3: Fässer + Kisten
  const s3 = new THREE.Group(); house.add(s3); parts.push(s3);
  for (let i = 0; i < 3; i++) cyl(0.3, 0.3, 0.7, M.mat('#8a5a32'), 1.8, 0.35, -0.8 + i * 0.7, s3, 10);
  box(0.6, 0.6, 0.6, WOOD(), -1.9, 0.3, 0.2, s3); box(0.5, 0.5, 0.5, WOOD(), -1.9, 0.85, 0.2, s3);
  // Stufe 4: zweites Stockwerk
  const s4 = new THREE.Group(); house.add(s4); parts.push(s4);
  box(2.6, 1.2, 1.6, M.mat('#e8cfa2'), 0, 2.9, -1.0, s4); roof(3.0, 2.0, 0.9, ROOF('#2f6fb0'), 3.5, s4).position.z = -1.0;
  // Stufe 5: goldene Kuppel + Fahnen
  const s5 = new THREE.Group(); house.add(s5); parts.push(s5);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3 })); dome.position.set(0, 4.4, -1.0); s5.add(dome);
  for (const x of [-1.4, 1.4]) { cyl(0.04, 0.04, 1.6, DARK(), x, 3.9, -1.0, s5, 5); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), M.mat('#ffcf3a', { side: THREE.DoubleSide })); f.position.set(x + 0.3, 4.5, -1.0); s5.add(f); }
  // drehende Münze über dem Dach
  const coin = M.makeCoin(); coin.scale.setScalar(1.6); coin.position.set(0, 3.4, 0.4); g.add(coin);
  g.userData.coin = coin; g.userData.parts = parts;
  g.userData.setLevel = (n) => { site.visible = n === 0; house.visible = n > 0; parts.forEach((p, i) => (p.visible = n > i)); coin.visible = n > 0; coin.position.y = n >= 4 ? 5.4 : n >= 2 ? 3.6 : 3.0; };
  g.userData.setLevel(0);
  return g;
}

// ---------------------------------------------------------------- Sägewerk: Holz läuft über das Förderband, Säge dreht sich, Bretter stapeln sich
export function makeSawmill() {
  const g = new THREE.Group(), site = makeSite(4, 3); g.add(site);
  const mill = new THREE.Group(); g.add(mill);
  box(3.6, 0.3, 2.4, DARK(), 0, 0.15, -0.6, mill);
  for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 0.5], [1.7, 0.5]]) cyl(0.1, 0.1, 2.6, WOOD(), x, 1.45, z, mill, 6);
  roof(4.2, 3.0, 1.1, ROOF('#8a3a2a'), 2.75, mill).position.z = -0.6;
  // Förderband
  const belt = box(4.4, 0.12, 0.8, M.mat('#3a3a3a', { roughness: 0.6 }), 0, 0.75, 0.8, mill);
  for (const x of [-2, 0, 2]) box(0.12, 0.7, 0.7, M.mat('#5d6670'), x, 0.35, 0.8, mill);
  const tex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#333'; x.fillRect(0, 0, 64, 16); x.fillStyle = '#555'; for (let i = 0; i < 4; i++) x.fillRect(i * 16, 0, 6, 16); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); return t; })();
  belt.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }); mill.userData.beltTex = tex;
  // Kreissäge
  const saw = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 24), M.mat('#d8dde2', { metalness: 0.8, roughness: 0.25 })); saw.rotation.x = Math.PI / 2; saw.position.set(0.2, 1.1, 0.8); mill.add(saw);
  for (let i = 0; i < 12; i++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 3), M.mat('#c9d1d8', { metalness: 0.8 })); const a = (i / 12) * Math.PI * 2; tth.position.set(Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58); tth.rotation.z = -a; saw.add(tth); }
  // Stämme auf dem Band (laufen von links nach rechts)
  const logs = []; for (let i = 0; i < 3; i++) { const l = M.makeLog(); l.scale.set(1.6, 1.8, 1.6); l.rotation.z = Math.PI / 2; l.position.set(-2 + i * 1.4, 0.95, 0.8); mill.add(l); logs.push(l); }
  // Bretterstapel
  const planks = []; for (let i = 0; i < 10; i++) { const p = box(1.4, 0.08, 0.3, M.mat('#e8c088'), 2.9, 0.05 + Math.floor(i / 2) * 0.09, -0.2 + (i % 2) * 0.34, mill); p.visible = false; planks.push(p); }
  const tag = sign('SÄGEWERK', 2.4, 0.6); tag.position.set(0, 2.5, 0.92); mill.add(tag);
  g.userData = { saw, logs, planks, running: false, mill, site };
  g.userData.setLevel = (n) => { site.visible = n === 0; mill.visible = n > 0; };
  g.userData.setLevel(0);
  return g;
}

// ---------------------------------------------------------------- Angelplatz (Steg ins Wasser)
export function makeDock(built) {
  const g = new THREE.Group(), site = makeSite(2.4, 2.4); g.add(site);
  const dock = new THREE.Group(); g.add(dock);
  for (let i = 0; i < 10; i++) box(1.8, 0.12, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 0, 0.06, -i * 0.55, dock);
  for (const x of [-0.85, 0.85]) for (const z of [0, -2.5, -5]) cyl(0.09, 0.09, 1.6, DARK(), x, -0.5, z, dock, 6);
  // Angel + Eimer
  const rod = cyl(0.025, 0.035, 2.4, M.mat('#5e3a20'), 0.6, 1.0, -4.6, dock, 5); rod.rotation.x = -0.7;
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); line.position.set(0.6, 1.1, -6.0); dock.add(line);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.mat('#ff3a3a')); bob.position.set(0.6, -0.8, -6.3); dock.add(bob);
  cyl(0.22, 0.18, 0.4, M.mat('#7d8794', { metalness: 0.5 }), -0.5, 0.32, -4.4, dock, 10);
  const tag = sign('ANGELPLATZ', 1.8, 0.45, '#bff0ff', '#1f4a6a'); tag.position.set(0, 1.1, 0.3); tag.rotation.y = Math.PI; dock.add(tag);
  for (const x of [-0.6, 0.6]) cyl(0.05, 0.05, 1.3, DARK(), x, 0.65, 0.3, dock, 5);
  g.userData.bob = bob;
  g.userData.setBuilt = (b) => { site.visible = !b; dock.visible = b; };
  g.userData.setBuilt(built);
  return g;
}

// ---------------------------------------------------------------- Auftragsbrett
export function makeQuestBoard() {
  const g = new THREE.Group();
  for (const x of [-0.9, 0.9]) cyl(0.08, 0.1, 2.2, DARK(), x, 1.1, 0, g, 6);
  box(2.1, 1.3, 0.12, WOOD(), 0, 1.4, 0, g);
  roof(2.5, 0.6, 0.35, ROOF('#5a3a22'), 2.1, g);
  const cols = ['#fff4d6', '#ffe0a0', '#d8f0ff', '#ffd8e8'];
  for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), M.mat(cols[i % 4])); n.position.set(-0.7 + i * 0.35, 1.45 + (i % 2) * 0.12 - 0.06, 0.07); n.rotation.z = (i % 3 - 1) * 0.12; g.add(n); }
  const t = sign('AUFTRÄGE', 1.6, 0.4); t.position.set(0, 2.35, 0.32); g.add(t);
  return g;
}
// Brett für Bauprojekte
export function makeBuildBoard() {
  const g = new THREE.Group();
  for (const x of [-0.7, 0.7]) cyl(0.07, 0.09, 1.8, DARK(), x, 0.9, 0, g, 6);
  box(1.7, 1.0, 0.1, M.mat('#c9a874'), 0, 1.2, 0, g);
  const t = sign('BAUPROJEKTE', 1.5, 0.4); t.position.set(0, 1.2, 0.06); g.add(t);
  // Werkzeug davor
  const ham = new THREE.Group(); cyl(0.03, 0.03, 0.6, DARK(), 0, 0.3, 0, ham, 5); box(0.25, 0.1, 0.1, M.mat('#7d8794', { metalness: 0.6 }), 0, 0.6, 0, ham); ham.position.set(0.5, 0, 0.4); ham.rotation.z = 0.3; g.add(ham);
  return g;
}

// ---------------------------------------------------------------- Bauprojekte
export function makeProject(id) {
  const g = new THREE.Group(), ud = g.userData;
  if (id === 'bridge') { // Brücke zur Nachbarinsel (zeigt nach +z → Basis dreht sie)
    for (let i = 0; i < 12; i++) box(2.2, 0.14, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 0, 0.07, i * 0.55, g);
    for (const x of [-1.05, 1.05]) { for (const z of [0, 3, 6]) cyl(0.08, 0.08, 1.2, DARK(), x, 0.3, z, g, 6); const r = cyl(0.03, 0.03, 6.3, M.mat('#d9b071'), x, 0.85, 3.1, g, 5); r.rotation.x = Math.PI / 2; }
  } else if (id === 'tower') {
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) { const l = cyl(0.1, 0.13, 5, WOOD(), x, 2.5, z, g, 6); l.rotation.set(z * 0.05, 0, -x * 0.05); }
    box(2.2, 0.15, 2.2, DARK(), 0, 5, 0, g); for (const [x, z, ry] of [[0, 1.05, 0], [0, -1.05, 0], [1.05, 0, Math.PI / 2], [-1.05, 0, Math.PI / 2]]) box(2.2, 0.5, 0.06, WOOD(), x, 5.3, z, g).rotation.y = ry;
    const r = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.2, 4), ROOF('#c0503a')); r.position.y = 6.3; r.rotation.y = Math.PI / 4; r.castShadow = true; g.add(r);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), M.mat('#ffcf3a', { side: THREE.DoubleSide })); flag.position.set(0.35, 7.3, 0); g.add(flag); cyl(0.03, 0.03, 1.2, DARK(), 0, 7.2, 0, g, 5); ud.flag = flag;
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.6, 8), M.mat('#c7a25a', { metalness: 0.8, roughness: 0.3 })); scope.rotation.z = Math.PI / 2.4; scope.position.set(0.5, 5.7, 0.5); g.add(scope);
  } else if (id === 'market') {
    const cols = ['#e0493b', '#2f7fd0', '#3aa84a'];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Group(); s.position.set((i - 1) * 2.0, 0, (i % 2) * 0.6); g.add(s);
      box(1.6, 0.8, 0.8, WOOD(), 0, 0.4, 0, s); for (const x of [-0.75, 0.75]) cyl(0.05, 0.05, 2, DARK(), x, 1, -0.3, s, 5);
      const a = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1), M.mat(cols[i], { side: THREE.DoubleSide })); a.position.set(0, 2, 0.1); a.rotation.x = -1.1; a.castShadow = true; s.add(a);
      for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), M.mat(['#ff9a3a', '#ffe23a', '#7dcf4a'][k])); f.position.set(-0.45 + k * 0.45, 0.92, 0.1); s.add(f); }
    }
  } else if (id === 'warehouse') {
    box(4.2, 2.4, 3, M.mat('#b8835a'), 0, 1.2, 0, g); roof(4.6, 3.4, 1.4, ROOF('#6a4a3a'), 2.4, g);
    box(1.6, 1.8, 0.1, DARK(), 0, 0.9, 1.52, g);
    for (let i = 0; i < 3; i++) box(0.7, 0.7, 0.7, WOOD(), -1.6 + i * 0.3, 0.35 + (i === 1 ? 0.7 : 0), 2.0, g);
  } else if (id === 'harbor') {
    for (let i = 0; i < 8; i++) box(4, 0.14, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 0, 0.07, -i * 0.52, g);
    for (const x of [-1.9, 1.9]) for (const z of [0, -3.5]) cyl(0.1, 0.1, 1.6, DARK(), x, -0.5, z, g, 6);
    const boat = new THREE.Group(); boat.position.set(0, -0.55, -5.4); g.add(boat); ud.boat = boat;
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 3.4, 10, 1, false, 0, Math.PI), M.mat('#8a5a32')); hull.rotation.set(Math.PI / 2, 0, Math.PI / 2); hull.rotation.order = 'ZXY'; hull.position.y = 0.5; hull.scale.set(1, 1, 0.6); hull.castShadow = true; boat.add(hull);
    cyl(0.05, 0.05, 2.6, DARK(), 0, 1.6, 0, boat, 5);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.8), M.mat('#fff4e0', { side: THREE.DoubleSide })); sail.position.set(0, 1.9, 0.3); sail.rotation.y = Math.PI / 2; boat.add(sail);
    for (let i = 0; i < 3; i++) box(0.5, 0.5, 0.5, WOOD(), -1.4 + i * 0.6, 0.39, -0.4, g);
  } else if (id === 'research') {
    cyl(1.4, 1.6, 2.4, M.mat('#c9c2b0'), 0, 1.2, 0, g, 12);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.mat('#6a7fa8', { metalness: 0.4, roughness: 0.4 })); dome.position.y = 2.4; dome.castShadow = true; g.add(dome);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.8, 10), M.mat('#c7a25a', { metalness: 0.8, roughness: 0.3 })); scope.position.set(0, 3.5, 0.4); scope.rotation.x = 0.7; g.add(scope); ud.scope = scope;
    box(0.9, 1.4, 0.1, DARK(), 0, 0.7, 1.55, g);
    const gem = new THREE.Mesh(M.gemGeo(0.2, 0.4, 0.25, 6), M.CRYSTAL_MAT); gem.position.set(0, 4.3, 0); g.add(gem); ud.spin = gem;
  }
  return g;
}

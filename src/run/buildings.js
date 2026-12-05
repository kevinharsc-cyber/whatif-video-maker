// Gebäude der Heimatinsel: Marktplatz (5 Stufen), Sägewerk, Hafen, Werkstatt, Lagerhaus, Bootswerft, Auftragsbrett, Baustelle mit Arbeiter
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
  // Ausbaustufen: 2 Holzplatz mit Holzfäller-Stapel · 3 zweites Band + Holzwaren · 4 Wasserrad · 5 Großsägewerk
  const s2 = new THREE.Group(); g.add(s2); for (let i = 0; i < 9; i++) { const l = M.makeLog(); l.scale.set(1.8, 2.2, 1.8); l.rotation.x = Math.PI / 2; l.position.set(-3.0 + (i % 3) * 0.36 + (Math.floor(i / 3) % 2) * 0.18, 0.2 + Math.floor(i / 3) * 0.32, -0.6); s2.add(l); }
  const axeP = cyl(0.03, 0.03, 0.7, DARK(), -3.0, 0.9, 0.5, s2, 4); axeP.rotation.z = 0.4; box(0.2, 0.14, 0.04, M.mat('#c9d1d8', { metalness: 0.7 }), -2.88, 1.2, 0.5, s2);
  const s3 = new THREE.Group(); g.add(s3); box(2.4, 0.12, 0.6, M.mat('#3a3a3a'), -0.6, 0.75, -2.3, s3); for (let i = 0; i < 4; i++) box(0.5, 0.5, 0.5, M.mat('#c98a4a'), 2.6 + (i % 2) * 0.55, 0.25 + Math.floor(i / 2) * 0.5, -1.6, s3);
  const s4 = new THREE.Group(); g.add(s4); const wheel = new THREE.Group(); wheel.position.set(2.15, 1.3, -1.2); s4.add(wheel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 18), WOOD()); rim.rotation.y = Math.PI / 2; wheel.add(rim);
  for (let i = 0; i < 8; i++) { const sp = box(0.06, 0.12, 2.0, WOOD(), 0, 0, 0, wheel); sp.rotation.x = (i / 8) * Math.PI; box(0.3, 0.06, 0.32, DARK(), 0, Math.cos((i / 8) * Math.PI * 2) * 1.0, Math.sin((i / 8) * Math.PI * 2) * 1.0, wheel); }
  const s5 = new THREE.Group(); g.add(s5); box(3.6, 1.2, 2.2, M.mat('#d8b483'), 0, 3.4, -0.9, s5); roof(4.0, 2.6, 0.9, ROOF('#8a3a2a'), 4.0, s5).position.z = -0.9; flag('#ffcf3a', -1.6, 4.2, -0.9, s5); flag('#ffcf3a', 1.6, 4.2, -0.9, s5);
  g.userData = { saw, logs, planks, running: false, mill, site, wheel };
  g.userData.setLevel = (n) => { site.visible = n === 0; mill.visible = n > 0; s2.visible = n >= 2; s3.visible = n >= 3; s4.visible = n >= 4; s5.visible = n >= 5; g.userData.lvl = n; };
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
  // Stufe 2: Kai mit Kran + Boot · Stufe 4: Leuchtturm · Stufe 5: zweiter Pier + großes Boot
  const s2 = new THREE.Group(); g.add(s2);
  for (let i = 0; i < 7; i++) box(4.2, 0.14, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 3.0, 0.07, -0.6 - i * 0.52, s2);
  for (const x of [1.1, 4.9]) for (const z of [-0.8, -3.6]) cyl(0.1, 0.1, 1.6, DARK(), x, -0.5, z, s2, 6);
  for (let i = 0; i < 3; i++) box(0.5, 0.5, 0.5, WOOD(), 2.0 + i * 0.6, 0.39, -1.0, s2);
  const boat = new THREE.Group(); boat.position.set(3.0, -0.55, -5.0); s2.add(boat);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.5, 3.0, 10, 1, false, 0, Math.PI), M.mat('#8a5a32')); hull.rotation.set(Math.PI / 2, 0, Math.PI / 2); hull.rotation.order = 'ZXY'; hull.position.y = 0.5; hull.castShadow = true; boat.add(hull);
  cyl(0.05, 0.05, 2.4, DARK(), 0, 1.6, 0, boat, 5); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), M.mat('#fff4e0', { side: THREE.DoubleSide })); sail.position.set(0, 1.9, 0.25); sail.rotation.y = Math.PI / 2; boat.add(sail);
  const s4 = new THREE.Group(); g.add(s4); const lh = new THREE.Group(); lh.position.set(-2.4, 0, -1.0); s4.add(lh);
  for (let i = 0; i < 4; i++) cyl(0.55 - i * 0.07, 0.6 - i * 0.07, 1.0, M.mat(i % 2 ? '#ffffff' : '#d84a3a'), 0, 0.5 + i, 0, lh, 12);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff6c0', emissive: '#ffd860', emissiveIntensity: 1.6 })); lamp.position.y = 4.3; lh.add(lamp); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.5, 12), ROOF('#2a2a2a')); cap.position.y = 4.75; lh.add(cap);
  const s5 = new THREE.Group(); g.add(s5); for (let i = 0; i < 6; i++) box(1.6, 0.12, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 6.2, 0.06, -1.0 - i * 0.55, s5);
  const big = boat.clone(); big.scale.setScalar(1.35); big.position.set(6.2, -0.55, -5.6); s5.add(big);
  g.userData.boat = boat; g.userData.boat2 = big; g.userData.lamp = lamp;
  g.userData.setLevel = (n) => { site.visible = n === 0; dock.visible = n > 0; s2.visible = n >= 2; s4.visible = n >= 4; s5.visible = n >= 5; g.userData.lvl = n; };
  g.userData.setLevel(built ? 1 : 0);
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
// ---------------------------------------------------------------- Brücke zur Nachbarinsel (Hafen Stufe 3)
export function makeIsletBridge() {
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) box(2.2, 0.14, 0.5, M.mat(i % 2 ? '#a8743f' : '#93622f'), 0, 0.07, i * 0.55, g);
  for (const x of [-1.05, 1.05]) { for (const z of [0, 3, 6]) cyl(0.08, 0.08, 1.2, DARK(), x, 0.3, z, g, 6); const r = cyl(0.03, 0.03, 6.3, M.mat('#d9b071'), x, 0.85, 3.1, g, 5); r.rotation.x = Math.PI / 2; }
  return g;
}

// ================================================================ Gebäude mit Ausbaustufen (setLevel(n): 0 = Bauplatz)
// Hilfe: Teile pro Stufe sichtbar schalten
function staged(g, site, stages, extra) {
  g.userData.setLevel = (n) => { site.visible = n === 0; stages.forEach((p, i) => (p.visible = n > i)); extra && extra(n); g.userData.lvl = n; };
  g.userData.setLevel(0); return g;
}
const STONE = () => M.mat('#9a9890', { roughness: 0.9 }), METAL = () => M.mat('#7d8794', { metalness: 0.6, roughness: 0.4 }), GOLD = () => M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3 });
function flag(col, x, y, z, p) { cyl(0.035, 0.035, 1.3, DARK(), x, y, z, p, 5); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), M.mat(col, { side: THREE.DoubleSide })); f.position.set(x + 0.28, y + 0.45, z); p.add(f); return f; }

// ---------------------------------------------------------------- Werkstatt: Werkbank → Dach → Hütte → Schmiede → Meisterschmiede
export function makeWorkshop() {
  const g = new THREE.Group(), site = makeSite(3.4, 3); g.add(site);
  const st = []; const S = () => { const o = new THREE.Group(); g.add(o); st.push(o); return o; };
  const s1 = S(); const bench = M.makeWorkbench(); bench.position.set(0, 0, 0.5); s1.add(bench); g.userData.gear = bench.children.find((c) => c.geometry && c.geometry.type === 'TorusGeometry');
  const s2 = S(); for (const [x, z] of [[-1.5, -0.6], [1.5, -0.6], [-1.5, 1.3], [1.5, 1.3]]) cyl(0.08, 0.09, 2.6, WOOD(), x, 1.3, z, s2, 6);
  roof(3.6, 2.4, 0.8, ROOF('#3a6aa8'), 2.6, s2).position.z = 0.35;
  box(2.6, 1.4, 0.08, M.mat('#c9a874'), 0, 1.4, -0.75, s2); // Werkzeugwand
  for (let i = 0; i < 5; i++) { const t = box(0.06, 0.5, 0.04, i % 2 ? METAL() : DARK(), -0.9 + i * 0.45, 1.5, -0.68, s2); t.rotation.z = (i % 3 - 1) * 0.3; }
  const s3 = S(); box(0.12, 2.4, 2.0, M.mat('#b8835a'), -1.55, 1.2, 0.35, s3); box(0.12, 2.4, 2.0, M.mat('#b8835a'), 1.55, 1.2, 0.35, s3); box(3.2, 2.4, 0.12, M.mat('#b8835a'), 0, 1.2, -0.75, s3);
  box(0.8, 0.6, 0.06, M.mat('#bfe6ff', { emissive: '#3a5a7a', emissiveIntensity: 0.3 }), -1.6, 1.5, 0.35, s3).rotation.y = Math.PI / 2;
  const s4 = S(); box(1.0, 0.9, 0.9, STONE(), 2.3, 0.45, 0.4, s4); const fire = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff5a00', emissiveIntensity: 1.4 })); fire.position.set(2.3, 0.95, 0.4); s4.add(fire); g.userData.fire = fire;
  cyl(0.22, 0.26, 2.8, STONE(), 2.3, 2.3, 0.1, s4, 8);
  const anv = new THREE.Group(); anv.position.set(1.0, 0, 1.6); s4.add(anv); box(0.3, 0.5, 0.3, DARK(), 0, 0.25, 0, anv); box(0.6, 0.18, 0.3, METAL(), 0, 0.58, 0, anv);
  const s5 = S(); box(3.3, 0.2, 2.3, DARK(), 0, 2.55, 0.35, s5); box(2.4, 1.0, 1.6, M.mat('#e8cfa2'), 0, 3.15, 0.2, s5); roof(2.9, 2.0, 0.8, ROOF('#3a6aa8'), 3.65, s5).position.z = 0.2;
  const sg = sign('MEISTERSCHMIEDE', 2.2, 0.42, '#ffe27a'); sg.position.set(0, 2.25, 1.42); s5.add(sg); flag('#ffcf3a', 1.2, 3.9, 0.2, s5);
  return staged(g, site, st);
}
// ---------------------------------------------------------------- Lagerhaus: Stapel → Unterstand → Halle → Kran → zweite Halle
export function makeWarehouse() {
  const g = new THREE.Group(), site = makeSite(3.4, 3); g.add(site);
  const st = []; const S = () => { const o = new THREE.Group(); g.add(o); st.push(o); return o; };
  const s1 = S(); box(2.2, 0.12, 2.0, DARK(), 0, 0.06, 0.4, s1);
  const s2 = S(); for (const [x, z] of [[-1.3, -0.6], [1.3, -0.6], [-1.3, 1.4], [1.3, 1.4]]) cyl(0.08, 0.09, 2.3, WOOD(), x, 1.15, z, s2, 6); roof(3.0, 2.4, 0.7, ROOF('#8a5a3a'), 2.3, s2).position.z = 0.4;
  const s3 = S(); box(4.2, 2.6, 2.6, M.mat('#b8835a'), 0, 1.3, -2.2, s3); roof(4.6, 3.0, 1.3, ROOF('#6a4a3a'), 2.6, s3).position.z = -2.2; box(1.6, 1.9, 0.1, DARK(), 0, 0.95, -0.88, s3);
  const s4 = S(); const crane = new THREE.Group(); crane.position.set(-2.6, 0, 0.6); s4.add(crane); cyl(0.12, 0.15, 3.6, WOOD(), 0, 1.8, 0, crane, 6);
  const arm = new THREE.Group(); arm.position.y = 3.5; crane.add(arm); box(2.6, 0.14, 0.14, WOOD(), 1.0, 0, 0, arm); const hook = cyl(0.01, 0.01, 1.4, M.mat('#333'), 2.1, -0.7, 0, arm, 4); void hook; box(0.4, 0.3, 0.4, WOOD(), 2.1, -1.5, 0, arm); g.userData.crane = arm;
  const s5 = S(); box(3.2, 2.2, 2.4, M.mat('#c99a6a'), 3.6, 1.1, -2.0, s5); roof(3.5, 2.8, 1.1, ROOF('#6a4a3a'), 2.2, s5).position.set(3.6, 0, -2.0); flag('#2f7fd0', 3.6, 3.4, -2.0, s5);
  return staged(g, site, st);
}
// ---------------------------------------------------------------- Bootswerft (auf der Nachbarinsel): Helling → Schuppen → große Halle
export function makeShipyard() {
  const g = new THREE.Group(), site = makeSite(3, 3); g.add(site);
  const st = []; const S = () => { const o = new THREE.Group(); g.add(o); st.push(o); return o; };
  const s1 = S(); for (let i = 0; i < 6; i++) box(0.2, 0.12, 3.4, DARK(), -0.8 + i * 0.32, 0.06, 0.3, s1);
  const ribs = new THREE.Group(); ribs.position.set(0, 0.5, 0.3); s1.add(ribs); box(0.14, 0.14, 3.0, WOOD(), 0, -0.25, 0, ribs);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 5, 12, Math.PI), WOOD()); r.rotation.set(0, Math.PI / 2, Math.PI); r.position.set(0, 0.35, -1.2 + i * 0.48); r.castShadow = true; ribs.add(r); }
  const s2 = S(); for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 2.0], [1.4, 2.0]]) cyl(0.08, 0.09, 2.6, WOOD(), x, 1.3, z, s2, 6); roof(3.2, 3.8, 0.9, ROOF('#2f6fb0'), 2.6, s2).position.z = 0.3;
  const s3 = S(); const boat = new THREE.Group(); boat.position.set(2.6, 0.1, 0.3); s3.add(boat);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.45, 2.6, 10, 1, false, 0, Math.PI), M.mat('#8a5a32')); hull.rotation.set(Math.PI / 2, 0, Math.PI); hull.position.y = 0.5; hull.castShadow = true; boat.add(hull);
  cyl(0.04, 0.04, 2.2, DARK(), 0, 1.5, 0, boat, 5); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), M.mat('#fff4e0', { side: THREE.DoubleSide })); sail.position.set(0, 1.7, 0.2); sail.rotation.y = Math.PI / 2; boat.add(sail);
  const sg = sign('WERFT', 1.4, 0.4); sg.position.set(0, 2.2, 2.05); s2.add(sg);
  return staged(g, site, st, (n) => { ribs.visible = n < 2; });
}

// ---------------------------------------------------------------- Baustelle: Gerüst, Arbeiter mit Hammer, Countdown-Schild
export function makeScaffold(w = 3.4, d = 3, h = 2.6) {
  const g = new THREE.Group(), pole = M.mat('#c9a874'), plank = M.mat('#a8743f');
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) cyl(0.05, 0.05, h, pole, x, h / 2, z, g, 5);
  for (const y of [h * 0.45, h * 0.95]) { box(w, 0.06, 0.35, plank, 0, y, d / 2, g); box(0.35, 0.06, d, plank, -w / 2, y, 0, g); }
  const tape = M.mat('#ffcc2a', { emissive: '#4a3a00', emissiveIntensity: 0.3 }); box(w, 0.07, 0.02, tape, 0, 0.6, d / 2 + 0.25, g);
  // Arbeiter
  const wk = new THREE.Group(); wk.position.set(w / 2 - 0.5, 0, d / 2 + 0.55); g.add(wk);
  const vest = M.mat('#ff8a2a'), skin = M.mat('#f3c39a');
  cyl(0.09, 0.09, 0.5, M.mat('#3a4a6a'), -0.08, 0.25, 0, wk, 6); cyl(0.09, 0.09, 0.5, M.mat('#3a4a6a'), 0.08, 0.25, 0, wk, 6);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 4, 8), vest); body.position.y = 0.75; body.castShadow = true; wk.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skin); head.position.y = 1.15; wk.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.mat('#ffd23a')); helm.position.y = 1.2; wk.add(helm);
  const arm = new THREE.Group(); arm.position.set(0.2, 0.95, 0); wk.add(arm); cyl(0.05, 0.05, 0.35, vest, 0, -0.15, 0, arm, 5);
  cyl(0.02, 0.02, 0.35, DARK(), 0, -0.3, 0.15, arm, 4).rotation.x = Math.PI / 2; box(0.08, 0.08, 0.16, METAL(), 0, -0.3, 0.32, arm);
  wk.rotation.y = Math.PI * 0.85;
  // Countdown-Schild
  const c = document.createElement('canvas'); c.width = 384; c.height = 128; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true })); tag.scale.set(2.1, 0.7, 1); tag.position.y = h + 1.3; tag.renderOrder = 6; g.add(tag);
  g.userData = { arm, worker: wk, tag, setText: (txt, prog) => {
    const x = c.getContext('2d'); x.clearRect(0, 0, 384, 128);
    x.fillStyle = 'rgba(30,20,10,0.82)'; x.beginPath(); x.roundRect(8, 8, 368, 112, 30); x.fill();
    x.font = '52px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff4d6'; x.fillText(txt, 192, 54);
    x.fillStyle = 'rgba(255,255,255,0.2)'; x.beginPath(); x.roundRect(40, 90, 304, 14, 7); x.fill(); x.fillStyle = '#7ddc4a'; x.beginPath(); x.roundRect(40, 90, Math.max(14, 304 * prog), 14, 7); x.fill();
    tex.needsUpdate = true;
  } };
  return g;
}

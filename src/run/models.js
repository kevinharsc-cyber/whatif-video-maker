// Stilisierte 3D-Modelle (prozedural): Bäume, Felsen, Dornen, Münzen, Kristalle, Held, Basis-Gebäude
// Viele Teile werden zu EINER Geometrie mit Vertex-Farben zusammengeführt → wenige Draw-Calls, läuft flüssig auf dem iPhone.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const C = (c) => new THREE.Color(c);
export const VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
const matCache = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }));
  return matCache.get(k);
}
// Einfache, glatte Pseudo-Rauschfunktion
export function n3(x, y, z) {
  return (Math.sin(x * 1.7 + y * 2.3 + 1.1) * Math.sin(y * 1.9 + z * 2.9 + 0.3) * Math.sin(z * 2.1 + x * 1.3 + 2.2) +
    0.5 * Math.sin(x * 4.1 + z * 3.7) * Math.sin(y * 3.3 + x * 2.9)) * 0.67;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Geometrie vorbereiten: Farben setzen, UV weg, nicht-indiziert (zum Zusammenführen)
function finish(g, colorFn) {
  g.deleteAttribute('uv');
  if (!g.index) g = mergeVertices(g);
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { colorFn(c, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g.toNonIndexed();
}
// Weicher Klumpen (Baumkrone, Fels, Busch)
function blob(r, amp, seed, sy = 1, detail = 3) {
  let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const d = v.clone().normalize();
    const k = 1 + amp * n3(d.x * 2.2 + seed, d.y * 2.2 + seed * 0.7, d.z * 2.2 - seed);
    v.multiplyScalar(k); v.y *= sy; p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const grad = (a, b) => { const A = C(a), B = C(b); return (c, k) => c.copy(A).lerp(B, Math.max(0, Math.min(1, k))); };
function placed(g, x, y, z, rx = 0, ry = 0, rz = 0) { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; }

// ---------------------------------------------------------------- Bäume
function trunk(h, rb, rt, seed, dark = '#5a3a22', light = '#8a5f3a', moss = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, 12, 6, true); g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const bend = Math.sin(y * 0.9 + seed) * 0.06 * y; p.setX(i, p.getX(i) + bend); p.setX(i, p.getX(i) * (1 + 0.06 * n3(p.getX(i) * 6, y * 2, p.getZ(i) * 6))); }
  const D = C(dark), L = C(light), M = C('#4f7a2c');
  return finish(g, (c, x, y, z) => { const a = Math.atan2(z, x); const s = 0.5 + 0.5 * Math.sin(a * 7 + n3(x * 3, y * 4, z * 3) * 3); c.copy(D).lerp(L, s * 0.8); if (moss && y < h * 0.35) c.lerp(M, moss * (1 - y / (h * 0.35)) * (0.5 + 0.5 * Math.sin(a * 3))); });
}
function crownBlob(r, x, y, z, seed, bot, top) {
  const g = blob(r, 0.16, seed, 0.92); g.translate(x, y, z);
  const f = grad(bot, top), lo = y - r, hi = y + r;
  return finish(g, (c, px, py, pz, nx, ny) => { f(c, ((py - lo) / (hi - lo)) * 0.75 + ny * 0.3); c.offsetHSL(0.01 * n3(px * 3, py * 3, pz * 3), 0, 0.03 * n3(px * 5, pz * 5, py)); });
}
const FOLIAGE = [['#2c7a34', '#a8de5c'], ['#2f7d2e', '#c3e05a'], ['#357f3c', '#8fd468'], ['#3d7a2a', '#d9d34e']];
export function smallTreeGeo(seed) {
  const R = rng(seed * 31 + 7), [bot, top] = FOLIAGE[seed % FOLIAGE.length];
  const parts = [trunk(2.3, 0.3, 0.17, seed)];
  // zwei kleine Äste
  for (let i = 0; i < 2; i++) { const a = R() * 6.28; const b = new THREE.CylinderGeometry(0.05, 0.08, 0.8, 6); b.deleteAttribute('uv'); placed(b, Math.cos(a) * 0.25, 1.9, Math.sin(a) * 0.25, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); parts.push(finish(b, (c) => c.set('#6a4528'))); }
  parts.push(crownBlob(1.2, 0, 2.95, 0, seed, bot, top));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + R(); const rr = 0.65 + R() * 0.3; parts.push(crownBlob(rr, Math.cos(a) * 0.85, 2.6 + R() * 0.7, Math.sin(a) * 0.85, seed + i * 3, bot, top)); }
  parts.push(crownBlob(0.75, 0, 3.85, 0, seed + 9, bot, top));
  return mergeGeometries(parts);
}
export function pineTreeGeo(seed) {
  const R = rng(seed * 17 + 3);
  const parts = [trunk(3.6, 0.34, 0.12, seed, '#4a2f1c', '#7a5232')];
  const tiers = [[1.65, 1.7, 1.0], [1.35, 1.5, 1.85], [1.02, 1.3, 2.6], [0.66, 1.15, 3.3], [0.32, 0.8, 3.95]];
  const bot = C('#1d5532'), top = C('#6dbb5b');
  tiers.forEach(([r, h, y], i) => {
    const g = new THREE.ConeGeometry(r, h, 14, 3); g.deleteAttribute('uv');
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), yy = p.getY(j); const a = Math.atan2(z, x); const k = 1 + 0.12 * Math.sin(a * 7 + seed + i) * (0.5 - yy / h); p.setXYZ(j, x * k, yy + (yy < -h * 0.4 ? -0.08 * Math.sin(a * 7 + i) : 0), z * k); }
    g.translate(0, y + h / 2 - 0.3, 0); g.rotateY(R() * 6);
    const lo = y - 0.3, hi = y + h - 0.3;
    parts.push(finish(g, (c, x, yy, z, nx, ny) => { const k = (yy - lo) / (hi - lo); c.copy(bot).lerp(top, Math.min(1, 0.15 + k * 0.6 + i * 0.09 + ny * 0.15)); }));
  });
  return mergeGeometries(parts);
}
export function giantTreeGeo(seed) {
  const R = rng(seed * 13 + 5);
  const parts = [trunk(5.2, 1.15, 0.6, seed, '#4c3220', '#7f5a3a', 1)];
  for (let i = 0; i < 6; i++) { // Wurzeln
    const a = (i / 6) * 6.28 + R() * 0.4; const g = blob(0.45, 0.1, seed + i, 1, 2); g.scale(1.9, 0.55, 0.8); g.rotateY(-a); g.translate(Math.cos(a) * 1.0, 0.12, Math.sin(a) * 1.0);
    parts.push(finish(g, (c, x, y) => c.set('#5a3a24').lerp(C('#4f7a2c'), Math.max(0, 0.4 - y))));
  }
  for (let i = 0; i < 3; i++) { const a = R() * 6.28; const b = new THREE.CylinderGeometry(0.14, 0.3, 2.2, 8); b.deleteAttribute('uv'); placed(b, Math.cos(a) * 0.7, 4.6, Math.sin(a) * 0.7, Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0); parts.push(finish(b, (c) => c.set('#5c3d26'))); }
  const bot = '#245e2c', top = '#9fd65e';
  parts.push(crownBlob(2.7, 0, 6.6, 0, seed, bot, top));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + R(); parts.push(crownBlob(1.5 + R() * 0.5, Math.cos(a) * 2.2, 5.9 + R() * 1.2, Math.sin(a) * 2.2, seed + i * 5, bot, top)); }
  parts.push(crownBlob(1.6, 0, 8.4, 0, seed + 3, bot, top));
  return mergeGeometries(parts);
}
export function stumpGeo(r) {
  const g = new THREE.CylinderGeometry(r * 0.92, r * 1.12, 0.38, 14, 1); g.translate(0, 0.19, 0);
  const B = C('#6a4428'), T = C('#eac58c'), ring = C('#c99a5c');
  return finish(g, (c, x, y, z, nx, ny) => { if (ny > 0.7) { const d = Math.hypot(x, z) / r; c.copy(T).lerp(ring, d > 0.85 ? 0.8 : 0); } else c.copy(B); });
}

// ---------------------------------------------------------------- Hindernisse & Deko
export function rockGeo(seed) {
  const g = blob(0.9, 0.22, seed, 0.7, 3); g.translate(0, 0.35, 0);
  const A = C('#6f737c'), B = C('#c1c5cc'), M = C('#5e8f3a');
  return finish(g, (c, x, y, z, nx, ny) => { c.copy(A).lerp(B, 0.35 + y * 0.35 + nx * 0.1); if (ny > 0.75) c.lerp(M, 0.55); });
}
export function thornGeo(seed) {
  const R = rng(seed + 99);
  const parts = [];
  const base = blob(0.72, 0.2, seed, 0.75, 3); base.translate(0, 0.5, 0);
  parts.push(finish(base, (c, x, y, z, nx, ny) => c.set('#233f22').lerp(C('#4d6e2a'), 0.2 + ny * 0.3 + y * 0.2)));
  for (let i = 0; i < 18; i++) {
    const d = new THREE.Vector3(R() - 0.5, R() * 0.8 + 0.05, R() - 0.5).normalize();
    const s = new THREE.ConeGeometry(0.05, 0.34, 5); s.deleteAttribute('uv'); s.translate(0, 0.17, 0);
    s.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); s.translate(d.x * 0.62, 0.5 + d.y * 0.48, d.z * 0.62);
    parts.push(finish(s, (c, x, y) => c.set('#f1e2b8')));
  }
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Vector3(R() - 0.5, R() * 0.7 + 0.1, R() - 0.5).normalize();
    const b = new THREE.SphereGeometry(0.075, 8, 6); b.deleteAttribute('uv'); b.translate(d.x * 0.7, 0.5 + d.y * 0.5, d.z * 0.7);
    parts.push(finish(b, (c, x, y, z, nx, ny) => c.set('#c41f3a').lerp(C('#ff7a8a'), ny * 0.5)));
  }
  return mergeGeometries(parts);
}
export function logObstacleGeo(len, seed) {
  const g = new THREE.CylinderGeometry(0.45, 0.48, len, 14, 6, false); g.rotateZ(Math.PI / 2); g.translate(0, 0.42, 0);
  const B = C('#5b3b23'), L = C('#8b603a'), M = C('#5e8f3a'), T = C('#e7c08a');
  const out = finish(g, (c, x, y, z, nx, ny) => { if (Math.abs(nx) > 0.8) { c.copy(T); return; } const s = 0.5 + 0.5 * Math.sin(x * 6 + n3(x, y * 4, z * 4) * 3); c.copy(B).lerp(L, s * 0.7); if (ny > 0.6 && n3(x * 2 + seed, y, z * 2) > -0.2) c.lerp(M, 0.75); });
  return out;
}
export function grassTuftGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28; const g = new THREE.ConeGeometry(0.045, 0.42 + (i % 2) * 0.15, 4, 1); g.deleteAttribute('uv'); g.translate(0, 0.22, 0);
    g.rotateZ(Math.cos(a) * 0.35); g.rotateX(Math.sin(a) * 0.35); g.translate(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06);
    parts.push(finish(g, (c, x, y) => c.set('#3f8f2f').lerp(C('#b6e36a'), y * 1.8)));
  }
  return mergeGeometries(parts);
}
export function flowerGeo() {
  const st = new THREE.CylinderGeometry(0.012, 0.015, 0.3, 4); st.deleteAttribute('uv'); st.translate(0, 0.15, 0);
  const parts = [finish(st, (c) => c.set('#3f8a30'))];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; const p = new THREE.SphereGeometry(0.05, 6, 4); p.deleteAttribute('uv'); p.scale(1, 0.4, 1); p.translate(Math.cos(a) * 0.055, 0.31, Math.sin(a) * 0.055); parts.push(finish(p, (c) => c.set('#ffffff'))); }
  const m = new THREE.SphereGeometry(0.035, 6, 4); m.deleteAttribute('uv'); m.translate(0, 0.32, 0); parts.push(finish(m, (c) => c.set('#ffd23a')));
  return mergeGeometries(parts);
}
export function bushGeo(seed) {
  const parts = [], R = rng(seed);
  for (let i = 0; i < 4; i++) { const g = blob(0.5 + R() * 0.25, 0.15, seed + i, 0.85, 2); g.translate((R() - 0.5) * 0.9, 0.38, (R() - 0.5) * 0.6); parts.push(finish(g, (c, x, y, z, nx, ny) => c.set('#2c6e2c').lerp(C('#86c94f'), 0.25 + ny * 0.35 + y * 0.3))); }
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- Gegenstände
const bark = new THREE.MeshStandardMaterial({ color: '#7a4f2c', roughness: 0.9 });
const cut = new THREE.MeshStandardMaterial({ color: '#f0cd92', roughness: 0.8 });
export const LOG_GEO = new THREE.CylinderGeometry(0.12, 0.13, 0.55, 8);
export const LOG_MATS = [bark, cut, cut];
export function makeLog() { const m = new THREE.Mesh(LOG_GEO, LOG_MATS); m.castShadow = true; return m; }
// Münze: dicke Goldmünze mit großem "M" auf beiden Seiten, glänzend (Textur wird erst beim ersten Gebrauch gemalt → Schrift ist dann geladen)
let coinMats = null;
function coinFaceTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const g = x.createRadialGradient(S * 0.38, S * 0.32, 10, S / 2, S / 2, S / 2); g.addColorStop(0, '#fff6b8'); g.addColorStop(0.45, '#ffd23f'); g.addColorStop(1, '#c98a0a');
  x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, 7); x.fill();
  x.strokeStyle = '#a86a04'; x.lineWidth = 14; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 22, 0, 7); x.stroke();
  x.strokeStyle = 'rgba(255,250,210,0.8)'; x.lineWidth = 4; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 32, 0, 7); x.stroke();
  x.font = '150px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#9a5c02'; x.fillText('M', S / 2 + 4, S / 2 + 14);
  const tg = x.createLinearGradient(0, S * 0.25, 0, S * 0.75); tg.addColorStop(0, '#fffbe0'); tg.addColorStop(1, '#ffcf3a');
  x.fillStyle = tg; x.fillText('M', S / 2, S / 2 + 8);
  x.lineWidth = 5; x.strokeStyle = '#8a5200'; x.strokeText('M', S / 2, S / 2 + 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function coinMaterials() {
  if (!coinMats) {
    const tex = coinFaceTexture();
    const face = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.65, roughness: 0.22, emissive: '#ffb020', emissiveMap: tex, emissiveIntensity: 0.28 });
    const rim = new THREE.MeshStandardMaterial({ color: '#f2b62a', metalness: 0.85, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.35 });
    coinMats = [rim, face, face];
  }
  return coinMats;
}
export const COIN_MAT = new THREE.MeshStandardMaterial({ color: '#ffc93a', metalness: 0.75, roughness: 0.28, emissive: '#8a5a00', emissiveIntensity: 0.35 });
const COIN_GEO = (() => { const g = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 32, 1); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); return g; })();
export function makeCoin() { const g = new THREE.Group(); const a = new THREE.Mesh(COIN_GEO, coinMaterials()); a.castShadow = true; g.add(a); return g; }
// Kristall: facettierter Doppel-Pyramiden-Kristall, leicht durchsichtig, leuchtend, mit hellem Kern
export const CRYSTAL_MAT = new THREE.MeshPhysicalMaterial({ color: '#7ff0ff', emissive: '#1aa8e0', emissiveIntensity: 0.55, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.82, flatShading: true });
const CORE_MAT = new THREE.MeshBasicMaterial({ color: '#e8ffff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
export function gemGeo(r = 0.2, h = 0.3, top = 0.34, seg = 6) {
  const mid = new THREE.CylinderGeometry(r, r * 0.92, h, seg, 1); const a = new THREE.ConeGeometry(r, top, seg); a.translate(0, h / 2 + top / 2, 0);
  const b = new THREE.ConeGeometry(r * 0.92, top * 0.8, seg); b.rotateX(Math.PI); b.translate(0, -h / 2 - top * 0.4, 0);
  [mid, a, b].forEach((g) => g.deleteAttribute('uv'));
  const g = mergeGeometries([mid.toNonIndexed(), a.toNonIndexed(), b.toNonIndexed()]); g.computeVertexNormals(); return g;
}
const GEM_GEO = gemGeo();
export function makeCrystal(mat = CRYSTAL_MAT) {
  const g = new THREE.Group();
  [[0, 0.5, 0, 0, 1], [0.2, 0.34, 0.06, 0.55, 0.62], [-0.19, 0.32, -0.05, -0.5, 0.56]].forEach(([x, y, z, rz, s], i) => {
    const m = new THREE.Mesh(GEM_GEO, mat); m.position.set(x, y, z); m.rotation.set(0, i, rz); m.scale.setScalar(s); m.castShadow = true; g.add(m);
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), CORE_MAT.clone()); core.position.y = 0.5; core.scale.set(1, 1.8, 1); g.add(core); g.userData.core = core;
  return g;
}
// Text auf Canvas (für Schilder & Bodenfelder)
export function labelTexture(lines, opt = {}) {
  const w = opt.w || 512, h = opt.h || 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (opt.bg) { x.fillStyle = opt.bg; roundRect(x, 14, 14, w - 28, h - 28, 46); x.fill(); }
  if (opt.dash) { x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 18; x.setLineDash([46, 30]); roundRect(x, 18, 18, w - 36, h - 36, 46); x.stroke(); x.setLineDash([]); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach(([txt, size, color], i) => {
    x.font = `${size}px "Lilita One", "Arial Black", sans-serif`; const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.05;
    x.lineWidth = size * 0.16; x.strokeStyle = opt.stroke || 'rgba(40,30,20,0.85)'; x.strokeText(txt, w / 2, y); x.fillStyle = color || '#fff'; x.fillText(txt, w / 2, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
// flaches Bodenfeld mit gestricheltem Rand (wie SELL / UPGRADE)
export function makePad(lines, bg, size = 4) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: labelTexture(lines, { bg, dash: true }), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.set(-Math.PI / 2, 0, Math.PI); m.position.y = 0.03; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- Held
export function makeHero() {
  const skin = mat('#f3c39a', { roughness: 0.6 }), shirt = mat('#2fa39a', { roughness: 0.8 }).clone(), pants = mat('#c9a36a', { roughness: 0.85 }).clone(), boot = mat('#5a3a22', { roughness: 0.7 });
  const hatM = mat('#d9b071', { roughness: 0.8 }), band = mat('#6b3e1f').clone(), hair = mat('#6b3a1e', { roughness: 0.7 }), packM = mat('#d9772f', { roughness: 0.75 }), strap = mat('#7a4a22');
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (geo, m, x, y, z, parent = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // Beine
  const leg = (s) => { const p = new THREE.Group(); p.position.set(0.11 * s, 0.6, 0); body.add(p); add(new THREE.CapsuleGeometry(0.085, 0.3, 4, 10), pants, 0, -0.24, 0, p); const b = add(new RoundedBoxGeometry(0.17, 0.13, 0.27, 2, 0.05), boot, 0, -0.53, 0.04, p); b.scale.set(1, 1, 1); return p; };
  const legL = leg(1), legR = leg(-1);
  // Oberkörper
  const torso = new THREE.Group(); torso.position.y = 0.66; body.add(torso);
  add(new THREE.CapsuleGeometry(0.2, 0.26, 6, 14), shirt, 0, 0.27, 0, torso).scale.set(1, 1, 0.82);
  add(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 16), band, 0, 0.07, 0, torso);
  add(new THREE.BoxGeometry(0.07, 0.06, 0.03), mat('#e8c24a', { metalness: 0.6, roughness: 0.3 }), 0, 0.07, 0.175, torso);
  // Kopf
  const head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
  add(new THREE.SphereGeometry(0.245, 22, 18), skin, 0, 0, 0, head).scale.set(1, 1.02, 0.95);
  add(new THREE.SphereGeometry(0.05, 10, 8), mat('#eaa983'), 0, -0.03, 0.235, head);
  const eye = (s) => { const e = add(new THREE.SphereGeometry(0.042, 12, 10), mat('#241a14', { roughness: 0.3 }), 0.085 * s, 0.035, 0.205, head); e.scale.set(0.85, 1.15, 0.6); add(new THREE.SphereGeometry(0.013, 6, 6), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), 0.093 * s, 0.055, 0.232, head); const br = add(new THREE.BoxGeometry(0.075, 0.018, 0.02), hair, 0.088 * s, 0.11, 0.215, head); br.rotation.z = -0.15 * s; return e; };
  const eyeL = eye(1), eyeR = eye(-1);
  const smile = add(new THREE.TorusGeometry(0.045, 0.011, 6, 12, Math.PI), mat('#8a3a2a'), 0, -0.095, 0.215, head); smile.rotation.z = Math.PI;
  add(new THREE.SphereGeometry(0.04, 8, 6), mat('#f0a88a'), 0.15, -0.05, 0.17, head).scale.set(1, 0.6, 0.4);
  add(new THREE.SphereGeometry(0.04, 8, 6), mat('#f0a88a'), -0.15, -0.05, 0.17, head).scale.set(1, 0.6, 0.4);
  const ear = (s) => add(new THREE.SphereGeometry(0.05, 8, 6), skin, 0.24 * s, -0.01, 0, head).scale.set(0.5, 1, 0.8); ear(1); ear(-1);
  const hr = add(new THREE.SphereGeometry(0.255, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.01, -0.02, head); hr.scale.set(1.02, 1, 1.02); hr.rotation.x = -0.25;
  // Entdecker-Hut
  const hat = new THREE.Group(); hat.position.set(0, 0.15, -0.01); hat.rotation.x = -0.12; head.add(hat);
  add(new THREE.CylinderGeometry(0.4, 0.42, 0.035, 26), hatM, 0, 0, 0, hat);
  add(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 22), hatM, 0, 0.11, 0, hat);
  add(new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 0.2, 0, hat).scale.set(1, 0.35, 1);
  add(new THREE.CylinderGeometry(0.243, 0.243, 0.06, 22), band, 0, 0.04, 0, hat);
  // Weihnachts-Outfits (nur sichtbar, wenn ausgewählt)
  const santaHat = new THREE.Group(); santaHat.position.set(0, 0.17, -0.02); santaHat.rotation.x = -0.18; santaHat.visible = false; head.add(santaHat);
  const red = mat('#d42a2a', { roughness: 0.75 }), white = mat('#f6f6f2', { roughness: 0.95 });
  const sc = add(new THREE.ConeGeometry(0.235, 0.46, 20), red, 0, 0.24, 0, santaHat); sc.rotation.x = -0.35; sc.position.z = -0.05;
  add(new THREE.TorusGeometry(0.235, 0.06, 8, 22), white, 0, 0.02, 0, santaHat).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.075, 10, 8), white, 0, 0.42, -0.17, santaHat);
  const beard = new THREE.Group(); beard.visible = false; head.add(beard);
  add(new THREE.SphereGeometry(0.2, 14, 10), white, 0, -0.16, 0.1, beard).scale.set(1.05, 0.95, 0.65);
  add(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), white, 0.05, -0.065, 0.225, beard).rotation.z = 1.25;
  add(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), white, -0.05, -0.065, 0.225, beard).rotation.z = -1.25;
  const elfHat = new THREE.Group(); elfHat.position.set(0, 0.17, -0.02); elfHat.rotation.x = -0.25; elfHat.visible = false; head.add(elfHat);
  const ec = add(new THREE.ConeGeometry(0.235, 0.62, 20), mat('#2e9a4a', { roughness: 0.8 }), 0, 0.31, -0.06, elfHat); ec.rotation.x = -0.45;
  add(new THREE.TorusGeometry(0.235, 0.05, 8, 22), red, 0, 0.02, 0, elfHat).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.06, 10, 8), mat('#ffd23a', { metalness: 0.7, roughness: 0.3 }), 0, 0.55, -0.32, elfHat);
  // Arme
  const arm = (s) => { const p = new THREE.Group(); p.position.set(0.27 * s, 0.45, 0); torso.add(p); add(new THREE.SphereGeometry(0.085, 10, 8), shirt, 0, 0, 0, p); add(new THREE.CapsuleGeometry(0.066, 0.26, 4, 10), skin, 0, -0.2, 0, p); add(new THREE.SphereGeometry(0.075, 10, 8), skin, 0, -0.39, 0, p); return p; };
  const armL = arm(1), armR = arm(-1);
  // Axt in der rechten Hand
  const axe = new THREE.Group(); axe.position.set(0, -0.4, 0.02); axe.rotation.x = Math.PI / 2; armR.add(axe);
  add(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 8), mat('#8a5a32'), 0, 0.2, 0, axe);
  const axeHeadM = new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.4, metalness: 0.6 });
  const ahG = new THREE.BoxGeometry(0.05, 0.16, 0.2); const ah = add(ahG, axeHeadM, 0, 0.44, 0.08, axe);
  const edge = add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12, 1, false, 0, Math.PI), axeHeadM, 0, 0.44, 0.17, axe); edge.rotation.z = Math.PI / 2; edge.rotation.y = Math.PI / 2;
  void ah;
  // Rucksack
  const pack = new THREE.Group(); pack.position.set(0, 0.32, -0.24); torso.add(pack);
  add(new RoundedBoxGeometry(0.42, 0.46, 0.22, 3, 0.07), packM, 0, 0, -0.02, pack);
  add(new RoundedBoxGeometry(0.3, 0.18, 0.07, 2, 0.03), mat('#b85e22'), 0, -0.08, -0.15, pack);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 12), mat('#4f7a4a'), 0, 0.28, -0.02, pack).rotation.z = Math.PI / 2;
  for (const s of [1, -1]) add(new THREE.BoxGeometry(0.05, 0.42, 0.03), strap, 0.13 * s, 0.02, 0.1, pack);
  // Holzstapel auf dem Rucksack
  const stack = new THREE.Group(); stack.position.set(0, 0.34, -0.02); pack.add(stack);
  const stackLogs = [];
  for (let i = 0; i < 12; i++) { const l = makeLog(); l.scale.setScalar(0.75); const row = Math.floor(i / 3), col = i % 3; l.rotation.z = Math.PI / 2; l.position.set(0, 0.02 + row * 0.17, (col - 1) * 0.18 + (row % 2) * 0.06 - 0.03); l.visible = false; stack.add(l); stackLogs.push(l); }
  // Magnet-Ring am Boden
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48), new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.28, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; root.add(ring);
  // Schatten-Kreis (weich, immer sichtbar)
  return { root, body, torso, head, armL, armR, legL, legR, axe, axeHeadM, pack, stack, stackLogs, ring, hat, eyes: [eyeL, eyeR], mats: { shirt, pants, band }, santaHat, elfHat, beard };
}

// ---------------------------------------------------------------- Basis-Gebäude
export function makeTent() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#e88a3a', roughness: 0.85, side: THREE.DoubleSide });
  const shape = new THREE.Shape(); shape.moveTo(-1.5, 0); shape.lineTo(0, 1.9); shape.lineTo(1.5, 0); shape.lineTo(-1.5, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.6, bevelEnabled: false }); geo.translate(0, 0, -1.3);
  const m = new THREE.Mesh(geo, cloth); m.castShadow = true; m.receiveShadow = true; g.add(m);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.62, 3), mat('#3a2416')); door.position.set(0, 0.42, 1.31); door.rotation.z = Math.PI / 2; door.scale.set(1.1, 1, 1); g.add(door);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 2.7), mat('#f6e2b8')); stripe.position.set(0, 0.95, 0); stripe.rotation.z = 0; stripe.scale.set(1, 0.02, 1); g.add(stripe);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1), mat('#6b4426')); p.position.set(0, 1.0, 1.32 * s); g.add(p); }
  return g;
}
export function makeCampfire() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), mat('#8b8f96')); const a = (i / 7) * 6.28; s.position.set(Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45); s.castShadow = true; g.add(s); }
  for (let i = 0; i < 4; i++) { const l = makeLog(); l.scale.set(0.9, 1.3, 0.9); l.rotation.z = Math.PI / 2 - 0.35; l.rotation.y = (i / 4) * Math.PI; l.position.y = 0.16; g.add(l); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 10), new THREE.MeshBasicMaterial({ color: '#ffb03a' })); flame.position.y = 0.45; g.add(flame);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 8), new THREE.MeshBasicMaterial({ color: '#fff2a0' })); inner.position.y = 0.38; g.add(inner);
  g.userData.flames = [flame, inner];
  return g;
}
export function makeSellStand() {
  const g = new THREE.Group(), wood = mat('#a0683a'), dark = mat('#6b4426');
  const counter = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.95, 0.9, 2, 0.06), wood); counter.position.y = 0.48; counter.castShadow = true; counter.receiveShadow = true; g.add(counter);
  for (const x of [-1.1, 1.1]) for (const z of [-0.35]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4), dark); p.position.set(x, 1.2, z); p.castShadow = true; g.add(p); }
  // gestreifte Markise
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff4e0' : '#e0493b'; x.fillRect(i * 32, 0, 32, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const aw = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.3), [mat('#e0493b'), mat('#e0493b'), new THREE.MeshStandardMaterial({ map: t }), new THREE.MeshStandardMaterial({ map: t }), mat('#e0493b'), mat('#e0493b')]);
  aw.position.set(0, 2.35, 0.15); aw.rotation.x = 0.28; aw.castShadow = true; g.add(aw);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshStandardMaterial({ map: labelTexture([['HOLZ-ANKAUF', 70, '#ffe08a']], { w: 512, h: 170, bg: '#5a3418' }), transparent: true }));
  sign.position.set(0, 1.85, 0.5); sign.rotation.y = 0; g.add(sign);
  // Münz-Schale
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.14, 16), mat('#c99a3a', { metalness: 0.5, roughness: 0.4 })); bowl.position.set(0.7, 1.02, 0.1); g.add(bowl);
  for (let i = 0; i < 5; i++) { const co = makeCoin(); co.scale.setScalar(0.5); co.rotation.x = Math.PI / 2; co.position.set(0.7 + (i % 3 - 1) * 0.1, 1.1 + Math.floor(i / 3) * 0.03, 0.1 + (i % 2) * 0.08); g.add(co); }
  g.userData.drop = new THREE.Vector3(-0.5, 1.0, 0.1);
  return g;
}
export function makeWorkbench() {
  const g = new THREE.Group(), wood = mat('#9a6236'), dark = mat('#5e3a20');
  const top = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.16, 0.9, 2, 0.04), wood); top.position.y = 0.92; top.castShadow = true; g.add(top);
  for (const x of [-0.85, 0.85]) for (const z of [-0.35, 0.35]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), dark); l.position.set(x, 0.45, z); l.castShadow = true; g.add(l); }
  // Amboss
  const an = new THREE.Group(); an.position.set(-0.45, 1.0, 0); g.add(an);
  const steel = mat('#5d6670', { metalness: 0.7, roughness: 0.35 });
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.26), steel); a1.position.y = 0.2; an.add(a1);
  const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), steel); a2.position.y = 0.06; an.add(a2);
  const a3 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.25, 8), steel); a3.rotation.z = -Math.PI / 2; a3.position.set(0.36, 0.2, 0); an.add(a3);
  // Hammer + Zahnrad
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), mat('#8a5a32')); h.rotation.z = 1.3; h.position.set(0.35, 1.03, 0.15); g.add(h);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.2), steel); hh.position.set(0.56, 1.08, 0.15); g.add(hh);
  const gear = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 10), mat('#e0b040', { metalness: 0.6, roughness: 0.3 })); gear.position.set(0.45, 1.28, -0.2); gear.rotation.y = 0.3; g.add(gear); g.userData.gear = gear;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshStandardMaterial({ map: labelTexture([['WERKSTATT', 74, '#9ff0ff']], { w: 512, h: 170, bg: '#2b3a4a' }), transparent: true }));
  sign.position.set(0, 1.85, -0.38); g.add(sign);
  for (const x of [-0.75, 0.75]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1), dark); p.position.set(x, 1.5, -0.42); g.add(p); }
  return g;
}
export function makeGate(text = 'ZUM WALD') {
  const g = new THREE.Group(), wood = mat('#8a5a32'), dark = mat('#5e3a20');
  for (const x of [-2.1, 2.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.4, 10), wood); p.position.set(x, 1.7, 0); p.castShadow = true; g.add(p); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 10), dark); cap.position.set(x, 3.6, 0); g.add(cap); }
  const beam = new THREE.Mesh(new RoundedBoxGeometry(4.9, 0.3, 0.3, 2, 0.08), dark); beam.position.y = 3.05; beam.castShadow = true; g.add(beam);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshStandardMaterial({ map: labelTexture([[text, 100, '#bff58a']], { w: 640, h: 180, bg: '#4a2d16' }), transparent: true, side: THREE.DoubleSide }));
  sign.position.set(0, 2.45, -0.18); sign.rotation.y = Math.PI; g.add(sign);
  return g;
}
export function makeFinish() {
  const g = makeGate('ZIEL');
  const flagT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 16, j * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55, 8, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide })); f.position.set(2.1 * s + 0.42 * s, 3.55, 0); g.add(f); g.userData.flags = (g.userData.flags || []).concat(f); }
  return g;
}
export function makeFence(len) {
  const g = new THREE.Group(), wood = mat('#a8743f');
  const n = Math.max(2, Math.round(len / 1.4));
  for (let i = 0; i <= n; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.14), wood); p.position.set(-len / 2 + (i / n) * len, 0.4, 0); p.castShadow = true; g.add(p); }
  for (const y of [0.3, 0.62]) { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.07), wood); r.position.y = y; r.castShadow = true; g.add(r); }
  return g;
}
// Wasser mit hellen Linien (Kacheltextur)
export function waterTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#3fa4e8'; x.fillRect(0, 0, 256, 256);
  const R = rng(5); const pts = []; for (let i = 0; i < 26; i++) pts.push([R() * 256, R() * 256]);
  x.strokeStyle = 'rgba(190,235,255,0.55)'; x.lineWidth = 3;
  // Voronoi-Kanten grob annähern: Pixel mit fast gleich weit entfernten 2 nächsten Punkten markieren
  const img = x.getImageData(0, 0, 256, 256);
  for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
    let d1 = 1e9, d2 = 1e9;
    for (const [qx, qy] of pts) for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const d = Math.hypot(px - qx - ox, py - qy - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    if (d2 - d1 < 2.2) { const i = (py * 256 + px) * 4; img.data[i] = 175; img.data[i + 1] = 225; img.data[i + 2] = 255; }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

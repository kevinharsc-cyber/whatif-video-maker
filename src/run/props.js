// Modelle für abbaubare Dinge (Bäume, Erze, Kristalle, Pflanzen, Ruinen) und kleine Beute-Teile
import * as THREE from 'three';
import * as M from './models.js';
import { RES } from './data.js';

const geoCache = {};
const cg = (k, fn) => geoCache[k] || (geoCache[k] = fn());
export const isCached = (g) => Object.values(geoCache).includes(g);
const ANCIENT_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: '#9fc8b4', emissive: '#08261c', emissiveIntensity: 0.6 });
const HARD_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: '#d8e8b0' });
const ORE_TINT = { stone: '#ffffff', copper: '#c9a58a', metal: '#7d8794', parts: '#b9b0a0' };
const oreMats = {}; const oreMat = (k) => oreMats[k] || (oreMats[k] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: ORE_TINT[k] }));
const gemMats = {};
export function gemMat(color) {
  return gemMats[color] || (gemMats[color] = new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.85, flatShading: true }));
}
const GEM = M.gemGeo(0.16, 0.5, 0.3, 6);

// Gibt { obj, mesh } zurück – mesh ist der Teil, der bei Verdeckung durchsichtig wird
export function makeNode(kind, R) {
  const v = Math.floor(R() * 4), g = new THREE.Group(); let mesh;
  const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  switch (kind) {
    case 'small': mesh = add(new THREE.Mesh(cg('small' + v, () => M.smallTreeGeo(v)), M.VC)); break;
    case 'pine': mesh = add(new THREE.Mesh(cg('pine' + v, () => M.pineTreeGeo(v + 10)), M.VC)); break;
    case 'giant': mesh = add(new THREE.Mesh(cg('giant' + v, () => M.giantTreeGeo(v + 20)), M.VC)); break;
    case 'hard': mesh = add(new THREE.Mesh(cg('giant' + v, () => M.giantTreeGeo(v + 20)), HARD_MAT)); mesh.scale.setScalar(0.58); break;
    case 'ancient': mesh = add(new THREE.Mesh(cg('giant' + v, () => M.giantTreeGeo(v + 20)), ANCIENT_MAT)); mesh.scale.setScalar(0.74);
      for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(GEM, gemMat('#7dffd0')); s.scale.setScalar(0.35); s.position.set(Math.cos(i * 2.1) * 0.5, 0.15, Math.sin(i * 2.1) * 0.5); s.rotation.z = Math.cos(i * 2.1) * 0.6; g.add(s); }
      break;
    case 'honey': {
      mesh = add(new THREE.Mesh(cg('small' + v, () => M.smallTreeGeo(v)), M.VC)); mesh.scale.setScalar(1.15);
      const hive = add(new THREE.Mesh(cg('hive', () => { const h = new THREE.SphereGeometry(0.28, 12, 10); h.scale(1, 1.3, 1); return h; }), M.mat('#f2b632', { roughness: 0.6 })), 0.42, 1.55, 0.2);
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.27 - Math.abs(i - 1) * 0.06, 0.025, 4, 14), M.mat('#c27c12')); b.rotation.x = Math.PI / 2; b.position.y = (i - 1) * 0.14; hive.add(b); }
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), M.mat('#3a2408')); hole.position.set(0, -0.05, 0.27); hive.add(hole);
      g.userData.hive = hive; break;
    }
    case 'stone': case 'copper': case 'metal': {
      mesh = add(new THREE.Mesh(cg('rock' + v, () => M.rockGeo(v + 30)), oreMat(kind))); mesh.scale.set(0.95, 0.85, 0.95);
      if (kind !== 'stone') {
        const col = kind === 'copper' ? '#ff8a3a' : '#e8f0ff';
        for (let i = 0; i < 6; i++) { const n = new THREE.Mesh(cg('nug', () => new THREE.DodecahedronGeometry(0.11, 0)), M.mat(col, { metalness: 0.8, roughness: 0.25, emissive: col, emissiveIntensity: 0.25 })); const a = i * 1.1 + v; n.position.set(Math.cos(a) * 0.5, 0.25 + (i % 3) * 0.17, Math.sin(a) * 0.5); n.scale.setScalar(0.7 + (i % 2) * 0.5); g.add(n); }
      }
      break;
    }
    case 'parts': {
      mesh = add(new THREE.Mesh(cg('ruin', () => { const b = new THREE.BoxGeometry(1.0, 0.8, 0.8); b.translate(0, 0.4, 0); return b; }), M.mat('#9d968a', { roughness: 0.95 })));
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.95), M.mat('#857e72')); top.position.y = 0.86; g.add(top);
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 8), M.mat('#c7a25a', { metalness: 0.7, roughness: 0.3 })); gear.position.set(0.15, 0.5, 0.42); g.add(gear);
      const gear2 = gear.clone(); gear2.scale.setScalar(0.6); gear2.position.set(-0.25, 0.3, 0.43); g.add(gear2);
      g.rotation.y = R() * 6; break;
    }
    case 'rcrystal': case 'mcrystal': {
      const col = kind === 'rcrystal' ? '#5fd8ff' : '#c27dff';
      mesh = add(new THREE.Mesh(cg('rock' + v, () => M.rockGeo(v + 30)), oreMat('stone'))); mesh.scale.set(0.7, 0.35, 0.7);
      for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(GEM, gemMat(col)); const a = i * 1.3; s.position.set(Math.cos(a) * 0.22 * (i ? 1 : 0), 0.35 + (i ? 0 : 0.12), Math.sin(a) * 0.22 * (i ? 1 : 0)); s.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5 * (i ? 1 : 0)); s.scale.setScalar(i ? 0.75 : 1.2); s.castShadow = true; g.add(s); }
      break;
    }
    case 'plant': {
      mesh = add(new THREE.Mesh(cg('bushS', () => M.bushGeo(77)), M.VC)); mesh.scale.setScalar(0.42);
      for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(cg('bloom', () => new THREE.SphereGeometry(0.07, 8, 6)), M.mat(i % 2 ? '#ffffff' : '#ff9ad0', { emissive: '#ffd0f0', emissiveIntensity: 0.4 })); const a = i * 1.6; f.position.set(Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2); g.add(f); }
      break;
    }
    default: mesh = add(new THREE.Mesh(cg('small0', () => M.smallTreeGeo(0)), M.VC));
  }
  return { obj: g, mesh };
}
// kleines Beute-Teil für fliegende Rohstoffe
export function makeLoot(res) {
  if (res === 'wood' || res === 'hardwood' || res === 'ancient') { const l = M.makeLog(); if (res !== 'wood') l.material = [M.mat(RES[res].color), M.mat(res === 'ancient' ? '#9fd8b0' : '#d9a870'), M.mat(res === 'ancient' ? '#9fd8b0' : '#d9a870')]; return l; }
  if (res === 'rcrystal' || res === 'mcrystal') { const m = new THREE.Mesh(GEM, gemMat(RES[res].color)); m.scale.setScalar(0.6); return m; }
  if (res === 'plant') { return new THREE.Mesh(cg('leaf', () => { const g = new THREE.SphereGeometry(0.13, 8, 6); g.scale(1, 0.4, 0.7); return g; }), M.mat('#5fcf5a')); }
  if (res === 'parts') { return new THREE.Mesh(cg('gearS', () => new THREE.TorusGeometry(0.12, 0.05, 6, 8)), M.mat('#c7a25a', { metalness: 0.7, roughness: 0.3 })); }
  const col = RES[res]?.color || '#999';
  return new THREE.Mesh(cg('chunk', () => new THREE.DodecahedronGeometry(0.15, 0)), M.mat(col, { metalness: res === 'copper' || res === 'metal' ? 0.7 : 0, roughness: 0.5 }));
}
// Herz zum Einsammeln
export function makeHeart() {
  const s = new THREE.Shape(); s.moveTo(0, -0.28); s.bezierCurveTo(-0.05, -0.2, -0.32, -0.05, -0.3, 0.12); s.bezierCurveTo(-0.28, 0.3, -0.05, 0.32, 0, 0.16); s.bezierCurveTo(0.05, 0.32, 0.28, 0.3, 0.3, 0.12); s.bezierCurveTo(0.32, -0.05, 0.05, -0.2, 0, -0.28);
  const g = cg('heart', () => { const h = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }); h.translate(0, 0, -0.06); return h; });
  const m = new THREE.Mesh(g, M.mat('#ff3a5a', { roughness: 0.3, emissive: '#ff2040', emissiveIntensity: 0.45 })); m.castShadow = true;
  const grp = new THREE.Group(); grp.add(m); return grp;
}
// Artefakt (glänzende Truhe)
export function makeArtifact() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.4), M.mat('#7a4a22')); box.position.y = 0.17; box.castShadow = true; g.add(box);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 12, 1, false, 0, Math.PI), M.mat('#8a5a2a')); lid.rotation.z = Math.PI / 2; lid.position.y = 0.34; g.add(lid);
  for (const x of [-0.2, 0.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.42), M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3, emissive: '#a07000', emissiveIntensity: 0.4 })); b.position.set(x, 0.3, 0); g.add(b); }
  return g;
}

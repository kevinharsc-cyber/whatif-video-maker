// Besondere Level-Aufgaben: verlorene Gegenstände (Suche), Lieferkisten (Transport), Schatztruhen – plus die Nebenaufgaben.
// Nur Modelle und Daten; die Spiel-Logik steckt in level.js.
import * as THREE from 'three';
import * as M from './models.js';

const box = (w, h, d, m, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p && p.add(o); return o; };
const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, p, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; p && p.add(o); return o; };

// verlorene Gegenstände je Gebiet
export const LOST = {
  valley: { name: 'Laterne', plural: 'Laternen', icon: '🏮', col: '#ffb43a' },
  river: { name: 'Fischernetz', plural: 'Fischernetze', icon: '🥅', col: '#6ad0ff' },
  ancient: { name: 'Runenstein', plural: 'Runensteine', icon: '🗿', col: '#7dffd0' },
};
// Lieferung je Gebiet
export const CARGO = {
  valley: { name: 'Honigtopf', icon: '🍯' },
  river: { name: 'Fischkiste', icon: '📦' },
  ancient: { name: 'Kristallkiste', icon: '💠' },
};

// Lichtsäule, damit man Gegenstände von Weitem sieht
export function beacon(col, h = 6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, h, 12, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }));
  m.position.y = h / 2; m.renderOrder = 4; return m;
}
export function makeLost(look) {
  const g = new THREE.Group(), L = LOST[look] || LOST.valley;
  if (look === 'river') { // zusammengerolltes Netz mit Schwimmern
    const n = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 8, 16), M.mat('#c9b48a', { roughness: 1 })); n.rotation.x = Math.PI / 2; n.position.y = 0.16; n.castShadow = true; g.add(n);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), M.mat(i % 2 ? '#ff5a3a' : '#ffffff')); const a = (i / 4) * 6.28; f.position.set(Math.cos(a) * 0.32, 0.28, Math.sin(a) * 0.32); g.add(f); }
  } else if (look === 'ancient') { // Runenstein
    const s = box(0.5, 0.8, 0.22, M.mat('#8f8a80', { roughness: 0.95 }), 0, 0.4, 0, g); s.rotation.z = 0.08;
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.5), new THREE.MeshBasicMaterial({ color: L.col, transparent: true, opacity: 0.9, toneMapped: false })); r.position.set(0, 0.45, 0.115); g.add(r);
  } else { // Laterne
    cyl(0.18, 0.2, 0.08, M.mat('#3a2a1a'), 0, 0.04, 0, g, 8); cyl(0.14, 0.14, 0.36, new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb43a', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }), 0, 0.26, 0, g, 8);
    cyl(0.04, 0.2, 0.14, M.mat('#3a2a1a'), 0, 0.5, 0, g, 8); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 4, 10), M.mat('#3a2a1a')); ring.position.y = 0.62; g.add(ring);
  }
  const b = beacon(L.col); g.add(b); g.userData.beacon = b; return g;
}
export function makeCargo(look) {
  const g = new THREE.Group();
  if (look === 'valley') { const pot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), M.mat('#d98a2a', { roughness: 0.6 })); pot.scale.set(1, 0.9, 1); pot.position.y = 0.32; pot.castShadow = true; g.add(pot); cyl(0.2, 0.24, 0.12, M.mat('#f0e0c0'), 0, 0.64, 0, g); const drip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M.mat('#ffc83a', { roughness: 0.2 })); drip.position.set(0.2, 0.55, 0.18); g.add(drip); }
  else if (look === 'river') { box(0.7, 0.5, 0.5, M.mat('#a8743f'), 0, 0.25, 0, g); for (const z of [-0.26, 0.26]) box(0.72, 0.08, 0.02, M.mat('#6b4426'), 0, 0.25, z, g); const fish = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), M.mat('#9fc8e0')); fish.rotation.z = Math.PI / 2; fish.position.set(0, 0.55, 0); g.add(fish); }
  else { box(0.6, 0.5, 0.5, M.mat('#5b5f66', { metalness: 0.4 }), 0, 0.25, 0, g); const c = new THREE.Mesh(M.gemGeo(0.16, 0.3, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#c27dff', emissive: '#7a2ad1', emissiveIntensity: 0.6, flatShading: true })); c.position.set(0, 0.68, 0); g.add(c); }
  return g;
}
export function makeChest() {
  const g = new THREE.Group(), wood = M.mat('#8a5a2a', { roughness: 0.8 }), gold = M.mat('#ffcf3a', { metalness: 0.8, roughness: 0.3 });
  box(0.8, 0.42, 0.52, wood, 0, 0.21, 0, g);
  const lid = new THREE.Group(); lid.position.set(0, 0.42, -0.26); g.add(lid);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.8, 12, 1, false, 0, Math.PI), wood); top.rotation.z = Math.PI / 2; top.position.z = 0.26; top.castShadow = true; lid.add(top);
  for (const x of [-0.3, 0.3]) box(0.06, 0.44, 0.54, gold, x, 0.21, 0, g);
  box(0.12, 0.14, 0.04, gold, 0, 0.36, 0.27, g);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, toneMapped: false })); glow.position.y = 0.5; g.add(glow);
  g.userData.lid = lid; g.userData.glow = glow; return g;
}

// ---------------------------------------------------------------- Nebenaufgaben (freiwillig, Belohnung je Level nur einmal)
export const SIDES = {
  chest: { icon: '🧰', txt: 'Versteckte Schatztruhe finden', reward: { crystals: 2 } },
  nohit: { icon: '🛡️', txt: 'Ohne einen Treffer schaffen', reward: { crystals: 3 } },
  fox: { icon: '🦊', txt: 'Einen Fuchs fangen', reward: { crystals: 2 } },
  crystals: { icon: '💎', txt: 'Alle Kristalle einsammeln', reward: { crystals: 2 } },
  gold: { icon: '🥇', txt: 'In Gold-Zeit schaffen', reward: { crystals: 3 } },
};
// Leveltyp (für Level-Liste und Intro)
export function levelType(def) {
  if (def.boss) return { icon: '👑', name: 'Boss' };
  const t = def.tasks.map((x) => x.t);
  if (t.includes('repair')) return { icon: '🌉', name: 'Reparatur' };
  if (t.includes('carry')) return { icon: '📦', name: 'Transport' };
  if (t.includes('find')) return { icon: '🔦', name: 'Suche' };
  if (def.countdown) return { icon: '⏳', name: 'Zeitlimit' };
  const o = def.obst || {}, hz = (o.stream || 0) + (o.bridge || 0) + (o.platforms || 0) + (o.gap || 0) + (o.boulder || 0) + (o.wall || 0) + (o.energy || 0) + (o.trap || 0) / 2 + (o.thorn || 0) / 4;
  if (hz >= 6) return { icon: '🏃', name: 'Hindernisse' };
  if (t.includes('res')) return { icon: '💠', name: 'Spezialrohstoffe' };
  return { icon: '🪓', name: 'Sammeln' };
}

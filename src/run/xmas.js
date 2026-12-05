// Weihnachts-Event: Adventskalender mit 24 Türchen (je eine Aufgabe), 2 Outfits, Weihnachtsbaum + Schnee in der Basis.
// Läuft vom 1. Dezember bis 6. Januar. Türchen N lässt sich ab dem N. Dezember öffnen; verpasste Türchen kann man nachholen.
import * as THREE from 'three';
import { mat } from './models.js';

// ---------------------------------------------------------------- Outfits
export const SKINS = {
  explorer: { name: 'Entdecker', icon: '🤠', desc: 'Das klassische Outfit.' },
  elf: { name: 'Wichtel', icon: '🧝', desc: 'Grüne Mütze mit Glöckchen.', door: 12 },
  santa: { name: 'Weihnachtsmann', icon: '🎅', desc: 'Roter Mantel, Mütze und Rauschebart.', door: 24 },
};
export const SKIN_ORDER = ['explorer', 'elf', 'santa'];

// ---------------------------------------------------------------- 24 Aufgaben (Ereignisse wie beim Auftragsbrett)
// ev: tree, coin, win, fish, sell, gold, ore, heart, fox
export const DOORS = [
  { ev: 'tree', n: 15, txt: 'Fälle 15 Bäume', reward: { coins: 200 } },
  { ev: 'coin', n: 40, txt: 'Sammle 40 Münzen im Level', reward: { coins: 200 } },
  { ev: 'win', n: 2, txt: 'Schaffe 2 Level', reward: { coins: 250, crystals: 1 } },
  { ev: 'ore', n: 6, txt: 'Baue 6 Steine oder Erze ab', reward: { coins: 250 } },
  { ev: 'sell', n: 50, txt: 'Verkaufe 50 Holz', reward: { coins: 250 } },
  { ev: 'heart', n: 1, txt: 'Nikolaus: Sammle 1 Herz ein', reward: { coins: 300, crystals: 2 } },
  { ev: 'tree', n: 25, txt: 'Fälle 25 Bäume', reward: { coins: 300 } },
  { ev: 'gold', n: 1, txt: 'Hol eine Goldmedaille', reward: { crystals: 3 } },
  { ev: 'fish', n: 3, txt: 'Fange 3 Fische', reward: { coins: 350 } },
  { ev: 'fox', n: 1, txt: 'Fang einen Fuchs', reward: { coins: 400 } },
  { ev: 'coin', n: 80, txt: 'Sammle 80 Münzen im Level', reward: { coins: 350 } },
  { ev: 'win', n: 3, txt: 'Schaffe 3 Level', reward: { skin: 'elf', crystals: 3 } },
  { ev: 'ore', n: 10, txt: 'Baue 10 Steine oder Erze ab', reward: { coins: 400 } },
  { ev: 'sell', n: 100, txt: 'Verkaufe 100 Holz', reward: { coins: 450 } },
  { ev: 'tree', n: 40, txt: 'Fälle 40 Bäume', reward: { coins: 450, crystals: 1 } },
  { ev: 'gold', n: 2, txt: 'Hol 2 Goldmedaillen', reward: { crystals: 4 } },
  { ev: 'fish', n: 5, txt: 'Fange 5 Fische', reward: { coins: 500 } },
  { ev: 'heart', n: 2, txt: 'Sammle 2 Herzen ein', reward: { coins: 450 } },
  { ev: 'win', n: 4, txt: 'Schaffe 4 Level', reward: { coins: 500, crystals: 2 } },
  { ev: 'coin', n: 120, txt: 'Sammle 120 Münzen im Level', reward: { coins: 550 } },
  { ev: 'tree', n: 60, txt: 'Fälle 60 Bäume', reward: { coins: 600 } },
  { ev: 'ore', n: 15, txt: 'Baue 15 Steine oder Erze ab', reward: { coins: 600, crystals: 2 } },
  { ev: 'gold', n: 3, txt: 'Hol 3 Goldmedaillen', reward: { crystals: 6 } },
  { ev: 'win', n: 5, txt: 'Heiligabend: Schaffe 5 Level', reward: { skin: 'santa', coins: 1000, crystals: 10 } },
];
// Reihenfolge der Türchen im Kalender (wie bei einem echten Adventskalender durcheinander)
export const DOOR_LAYOUT = [7, 15, 1, 22, 11, 4, 19, 2, 13, 24, 9, 17, 5, 21, 12, 3, 16, 8, 23, 10, 6, 18, 14, 20];

// ---------------------------------------------------------------- Datum
// Event-Jahr (Dezember dieses Jahres) oder null, wenn das Event nicht läuft
export function xmasYear(d = new Date()) { const m = d.getMonth(); if (m === 11) return d.getFullYear(); if (m === 0 && d.getDate() <= 6) return d.getFullYear() - 1; return null; }
export function xmasActive(d) { return xmasYear(d) !== null; }
// höchstes Türchen, das schon geöffnet werden darf
export function xmasDay(d = new Date()) { if (xmasYear(d) === null) return 0; return d.getMonth() === 11 ? Math.min(24, d.getDate()) : 24; }
export function ensureXmas(st, d) {
  const y = xmasYear(d); if (y === null) return;
  if (st.xmas.year !== y) { st.xmas.year = y; st.xmas.doors = {}; } // neues Jahr → neuer Kalender (Outfits bleiben)
}
export const doorState = (st, n, d) => { const x = st.xmas.doors[n]; if (x) return x.claimed ? 'claimed' : x.done ? 'done' : 'open'; return n <= xmasDay(d) ? 'ready' : 'locked'; };
export function openDoor(st, n, d) { if (doorState(st, n, d) !== 'ready') return false; st.xmas.doors[n] = { p: 0, done: false, claimed: false }; return true; }
// Ereignis melden → neu erledigte Türchen
export function trackXmas(st, ev, n = 1, d) {
  if (!xmasActive(d) || st.xmas.year !== xmasYear(d)) return [];
  const out = [];
  for (const k in st.xmas.doors) { const x = st.xmas.doors[k], def = DOORS[k - 1]; if (!def || x.done || def.ev !== ev) continue; x.p = Math.min(def.n, x.p + n); if (x.p >= def.n) { x.done = true; out.push(+k); } }
  return out;
}
// Zähler für die Abzeichen: offene Türchen heute + abholbare Belohnungen
export function xmasAlerts(st, d) {
  if (!xmasActive(d)) return 0; let a = 0;
  for (let n = 1; n <= 24; n++) { const s = doorState(st, n, d); if (s === 'ready' || s === 'done') a++; }
  return a;
}
export const rewardText = (r) => [r.skin ? `${SKINS[r.skin].icon} Outfit „${SKINS[r.skin].name}“` : '', r.coins ? `+${r.coins} 🪙` : '', r.crystals ? `+${r.crystals} 💎` : ''].filter(Boolean).join(' · ');

// ---------------------------------------------------------------- 3D: Weihnachtsbaum mit Lichtern, Stern und Geschenken
export function makeXmasTree() {
  const g = new THREE.Group(), lights = [];
  const green = mat('#2f7d3a', { roughness: 0.85 }), green2 = mat('#3b9446', { roughness: 0.85 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.6, 10), mat('#6b4426')); trunk.position.y = 0.3; g.add(trunk);
  const tiers = [[1.35, 1.4, 0.55], [1.08, 1.2, 1.35], [0.78, 1.05, 2.05], [0.48, 0.85, 2.65]];
  tiers.forEach(([r, h, y], i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), i % 2 ? green2 : green); c.position.y = y + h / 2 - 0.1; c.castShadow = true; g.add(c); });
  // Kugeln + Lichterkette (spiralförmig)
  const cols = ['#e8343a', '#ffd23a', '#3a8cff', '#ff7ad9', '#ffffff'];
  for (let i = 0; i < 34; i++) {
    const t = i / 34, y = 0.6 + t * 2.7, r = 1.32 * (1 - t * 0.85) + 0.02, a = i * 2.35;
    const big = i % 3 === 0, col = cols[i % cols.length];
    const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: big ? 0.15 : 0.9, roughness: big ? 0.2 : 0.4, metalness: big ? 0.5 : 0 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.11 : 0.055, 10, 8), m); b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(b);
    if (!big) lights.push(m);
  }
  // Stern
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.13 : 0.32; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const starM = new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffb800', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 });
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), starM); star.geometry.translate(0, 0, -0.04); star.position.y = 3.62; g.add(star);
  // Geschenke
  for (const [x, z, w, c, rc] of [[0.95, 0.75, 0.5, '#e8343a', '#ffd23a'], [-0.9, 0.85, 0.42, '#3a8cff', '#ffffff'], [0.1, 1.2, 0.36, '#ffd23a', '#e8343a'], [-0.4, -1.1, 0.46, '#8a4bd6', '#ffd23a']]) {
    const p = new THREE.Group(); p.position.set(x, w / 2, z); p.rotation.y = x * 1.3; g.add(p);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, w, w), mat(c, { roughness: 0.6 })); box.castShadow = true; p.add(box);
    const rm = mat(rc, { roughness: 0.5 }); p.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, w + 0.02, 0.08), rm), new THREE.Mesh(new THREE.BoxGeometry(0.08, w + 0.02, w + 0.02), rm));
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 6, 12), rm); bow.position.y = w / 2 + 0.05; p.add(bow);
  }
  g.userData = { lights, star };
  return g;
}
// Schneefall rund um die Kamera
export class Snow {
  constructor(scene, n = 500) {
    const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 50, Math.random() * 18, (Math.random() - 0.5) * 50], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.3, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 }));
    this.pts.frustumCulled = false; this.pts.visible = false; scene.add(this.pts); this.n = n;
  }
  set visible(v) { this.pts.visible = v; }
  update(dt, t, center) {
    if (!this.pts.visible) return;
    const p = this.pts.geometry.attributes.position, a = p.array;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3; a[k + 1] -= dt * (1.2 + (i % 5) * 0.25); a[k] += Math.sin(t * 0.8 + i) * dt * 0.3;
      if (a[k + 1] < 0) { a[k + 1] = 16 + Math.random() * 2; a[k] = center.x + (Math.random() - 0.5) * 50; a[k + 2] = center.z + (Math.random() - 0.5) * 50; }
    }
    p.needsUpdate = true;
  }
}

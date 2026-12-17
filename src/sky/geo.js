// SKY CLIMB – Geometrie-Helfer: Quader/Zylinder mit gleichmäßiger Texturdichte, Vertex-Farben und Zusammenführen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Zufall mit Startwert (immer derselbe Parcours)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tint(g, color) {
  const c = new THREE.Color(color ?? 0xffffff);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// Quader, dessen Texturen unabhängig von der Größe gleich groß wirken (tile = Meter pro Texturkachel)
export function box(w, h, d, { tile = 2, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x −x +y −y +z −z
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
  }
  tint(g, color);
  place(g, x, y, z, rx, ry, rz);
  return g;
}

// Zylinder entlang der Y-Achse (für Rohre vorher drehen)
export function cyl(r, h, { tile = 2, color, seg = 16, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, rt } = {}) {
  const g = new THREE.CylinderGeometry(rt ?? r, r, h, seg);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * r) / tile, (uv.getY(i) * h) / tile);
  tint(g, color);
  place(g, x, y, z, rx, ry, rz);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function place(g, x, y, z, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return g;
}

// Sammelt Geometrien je Material und Höhenabschnitt; am Ende wird alles zu wenigen Meshes zusammengeführt
export class Batcher {
  constructor(band = 40) { this.band = band; this.lists = new Map(); }
  add(matKey, g, yHint = 0) {
    const k = `${matKey}|${Math.floor(yHint / this.band)}`;
    if (!this.lists.has(k)) this.lists.set(k, []);
    this.lists.get(k).push(g.index ? g.toNonIndexed() : g);
  }
  build(mats, parent, { shadows = true } = {}) {
    let n = 0;
    for (const [k, list] of this.lists) {
      const key = k.split('|')[0];
      const geo = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      const m = new THREE.Mesh(geo, mats[key]);
      m.castShadow = shadows && !mats[key].userData.noShadow;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      parent.add(m);
      n++;
    }
    this.lists.clear();
    return n;
  }
}

// beliebige Geometrie einfärben, Texturdichte anpassen und platzieren
export function custom(g, { tile = 2, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  const uv = g.attributes.uv;
  if (uv && tile !== 1) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  tint(g, color);
  place(g, x, y, z, rx, ry, rz);
  return g;
}

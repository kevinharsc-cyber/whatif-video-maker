// SKY CLIMB – der Parcours: wird mit festem Startwert erzeugt, damit er immer gleich ist.
// Jedes Teil hat eine begehbare Oberseite; der Abstand zum nächsten Teil wird je nach Sprungart so gewählt,
// dass der Sprung mit Lauf-Anlauf (und ggf. gehaltener Sprungtaste) schaffbar ist.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, box, cyl, custom, Batcher } from './geo.js';

// Drei Ebenen mit eigenem Aufbau, je zwei Abschnitte, oben der Gipfel
export const ZONES = [
  { from: -999, level: 0, name: 'Ebene 1: Die Baustelle', sub: 'Laufen, springen, an Kanten hochziehen' },
  { from: 42, level: 0, name: 'Die Kräne', sub: 'Ebene 1 · Balancieren in luftiger Höhe' },
  { from: 85, level: 1, name: 'Ebene 2: Die Fabrik', sub: 'Rohre, Silos und Schornsteine' },
  { from: 128, level: 1, name: 'Die Schornsteine', sub: 'Ebene 2 · Heiß und eng' },
  { from: 170, level: 2, name: 'Ebene 3: Die Himmelsinseln', sub: 'Schwebende Felsen über den Wolken' },
  { from: 212, level: 2, name: 'Die Ruinen', sub: 'Ebene 3 · Uralte Säulen' },
  { from: 248, level: 2, name: 'Der Gipfel', sub: 'Fast geschafft!' },
];
export const LEVELS = [{ from: -999, name: 'Die Baustelle' }, { from: 85, name: 'Die Fabrik' }, { from: 170, name: 'Die Himmelsinseln' }];
export const levelAt = (y) => (y >= 170 ? 2 : y >= 85 ? 1 : 0);
export const GOAL_HEIGHT = 250;
const DEEP = -95; // Boden der Stadt (im Nebel)

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- Kollisionstest (Rechtecke in der Draufsicht)
function corners(r, m) {
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw), hw = r.hw + m, hl = r.hl + m;
  return [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([x, z]) => [r.cx + x * c + z * s, r.cz - x * s + z * c]);
}
function overlap2d(a, b, m) {
  const A = corners(a, m), B = corners(b, 0);
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const p1 = P[i], p2 = P[(i + 1) % 4], nx = -(p2[1] - p1[1]), nz = p2[0] - p1[0];
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
    for (const q of A) { const d = q[0] * nx + q[1] * nz; amin = Math.min(amin, d); amax = Math.max(amax, d); }
    for (const q of B) { const d = q[0] * nx + q[1] * nz; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
    if (amax < bmin || bmax < amin) return false;
  }
  return true;
}
const ivl = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

// ---------------------------------------------------------------- Felsbrocken (unten spitz, oben flach)
function rockGeo(r, depth, R) {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position, s1 = R() * 10, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.16 * Math.sin(x * 3.1 + s1) * Math.cos(z * 2.9 + s1) + 0.09 * Math.sin(y * 5.3 + x * 2 + s1 * 2);
    let taper = 1;
    if (y > 0) y = y * 0.12 * r;
    else { const q = -y; y = -q * depth * (1 + 0.2 * Math.sin(x * 4 + s1)); taper = 1 - Math.min(0.88, q * 0.75); }
    x *= r * n * taper; z *= r * n * taper;
    pos.setXYZ(i, x, y, z);
    uv[i * 2] = (x + z) * 0.5; uv[i * 2 + 1] = y * 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- Aufbau
export function buildCourse(scene, RAPIER, world, mats, seed = 20261216) {
  const R = rng(seed);
  const rand = (a = 0, b = 1) => lerp(a, b, R());
  const pick = (w) => { const t = R() * w.reduce((s, x) => s + x[1], 0); let a = 0; for (const [k, v] of w) { a += v; if (t <= a) return k; } return w[0][0]; };
  const batch = new Batcher(40);
  const group = new THREE.Group();
  group.name = 'course';
  scene.add(group);
  const rects = []; // belegte Bereiche (solid) + Freiraum über Oberflächen (clear)
  const pieces = [];
  const extra = []; // Einzel-Meshes (Schilder, Lichter)
  const smoke = []; // Schornsteine (Rauch wird in main animiert)
  const dyn = []; // bewegliche Teile (Plattformen, Aufzüge, Bröckelbretter)
  const byHandle = new Map(); // Collider → Sonderverhalten (Kissen, Brett, Plattform)

  const quat = (rx, ry, rz) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); return { x: q.x, y: q.y, z: q.z, w: q.w }; };
  const collider = (desc, x, y, z, ry = 0, rx = 0) => { desc.setTranslation(x, y, z).setRotation(quat(rx, ry, 0)).setFriction(0.9); return world.createCollider(desc); };
  const cuboid = (hx, hy, hz, x, y, z, ry) => collider(RAPIER.ColliderDesc.cuboid(hx, hy, hz), x, y, z, ry);
  const L2W = (p, lx, lz) => { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [p.cx + lx * c + lz * s, p.cz - lx * s + lz * c]; };

  function free(cands, owner) {
    for (const c of cands) for (const r of rects) {
      if (r.skip === owner - 1) {
        // Absprung-Teil: Sprungbahn darf man teilen, aber nichts darf hineinragen oder den Kopfraum darüber blockieren
        if (!c.air && !r.air && overlap2d(c, r, 0.45) && (ivl(c.bottom, c.top, r.bottom, r.top + 3.2) || ivl(c.top, c.top + 3.2, r.bottom, r.top))) return false;
        continue;
      }
      if (!overlap2d(c, r, 0.7)) continue;
      // Teile dürfen nicht ineinander stecken und nicht in den Freiraum über einer Lauffläche oder einer Sprungbahn ragen
      if (ivl(c.bottom, c.top, r.bottom, r.top + (r.air ? 0 : 3.2)) || (!c.air && ivl(c.top, c.top + 3.2, r.bottom, r.top))) return false;
    }
    return true;
  }
  const reg = (list) => rects.push(...list);
  const gatePos = (p) => { const [x, z] = L2W(p, p.W / 2 - 1.3, 0); return [x, p.top + 1.9, z]; };
  const rectOf = (p, lx, lz, hw, hl, top, bottom, extraYaw = 0) => { const [cx, cz] = L2W(p, lx, lz); return { cx, cz, hw, hl, yaw: p.yaw + extraYaw, top, bottom }; };

  // Hängeseile (nur Optik): Ecken laufen zu einem Haken hoch über der Lauffläche, von dort ein Seil nach oben
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
  function rod(ax, ay, az, bx, by, bz, r, key = 'cable') {
    _a.set(ax, ay, az); _b.set(bx, by, bz);
    const len = _a.distanceTo(_b);
    _q.setFromUnitVectors(UP, _b.sub(_a).normalize());
    _e.setFromQuaternion(_q, 'YXZ');
    batch.add(key, cyl(r, len, { seg: 5, x: (ax + bx) / 2 + 0, y: ay + (by - ay) / 2, z: (az + bz) / 2, rx: _e.x, ry: _e.y, rz: _e.z }), ay);
  }
  function cables(p, pts, chance = 0.55) {
    if (R() > chance) return;
    const hy = p.top + 7;
    for (const [lx, lz] of pts) { const [x, z] = L2W(p, lx, lz); rod(x, p.top, z, p.cx, hy, p.cz, 0.035); }
    batch.add('paint', box(0.35, 0.5, 0.35, { x: p.cx, y: hy, z: p.cz, color: 0xd8a21f }), p.top);
    batch.add('cable', cyl(0.05, 60, { seg: 5, x: p.cx, y: hy + 30, z: p.cz }), p.top);
  }

  // ---------------------------------------------------------- Bausteine
  const B = {
    rooftop(p) {
      const h = p.top - 0.3 - DEEP;
      if (p.style === 1) { // Fabrikhalle aus Ziegeln mit Sheddach-Kante und Lüftern
        batch.add('brick', box(p.W, h, p.L, { tile: 3, x: p.cx, y: DEEP + h / 2, z: p.cz, ry: p.yaw, color: 0xe0c8b8 }), p.top);
        batch.add('rust', box(p.W + 0.4, 0.5, p.L + 0.4, { tile: 2, x: p.cx, y: p.top - 0.55, z: p.cz, ry: p.yaw, color: 0xa08070 }), p.top);
        batch.add('plate', box(p.W, 0.3, p.L, { tile: 2, x: p.cx, y: p.top - 0.15, z: p.cz, ry: p.yaw, color: 0x9a9ea4 }), p.top);
        cuboid(p.W / 2, (p.top - DEEP) / 2, p.L / 2, p.cx, (p.top + DEEP) / 2, p.cz, p.yaw);
        for (const [a, b] of [[-0.3, -0.3], [0.3, 0.25]]) {
          const [x, z] = L2W(p, a * p.W, b * p.L);
          batch.add('steel', cyl(0.55, 0.8, { tile: 1, seg: 14, x, y: p.top + 0.4, z, color: 0xb8bcc0 }), p.top);
          collider(RAPIER.ColliderDesc.cylinder(0.4, 0.55), x, p.top + 0.4, z);
        }
        if (p.gate) extra.push(sign(['EBENE 2', 'Die Fabrik'], ...gatePos(p), p.yaw - Math.PI / 2));
        return;
      }
      batch.add('facade', box(p.W, h, p.L, { tile: 18, x: p.cx, y: DEEP + h / 2, z: p.cz, ry: p.yaw }), p.top);
      batch.add('concrete', box(p.W + 0.5, 0.5, p.L + 0.5, { tile: 3, x: p.cx, y: p.top - 0.55, z: p.cz, ry: p.yaw, color: 0xd8d4cc }), p.top);
      batch.add('concrete', box(p.W, 0.3, p.L, { tile: 3, x: p.cx, y: p.top - 0.15, z: p.cz, ry: p.yaw, color: 0xbab6ae }), p.top);
      cuboid(p.W / 2, (p.top - DEEP) / 2, p.L / 2, p.cx, (p.top + DEEP) / 2, p.cz, p.yaw);
      if (p.W > 5 && p.L > 5) { // Klimagerät in einer Ecke (Hindernis)
        const [x, z] = L2W(p, p.W / 2 - 1.1, -p.L / 2 + 1.4);
        batch.add('plate', box(1.3, 1.0, 1.8, { tile: 1.5, x, y: p.top + 0.5, z, ry: p.yaw, color: 0xc9cdd2 }), p.top);
        cuboid(0.65, 0.5, 0.9, x, p.top + 0.5, z, p.yaw);
      }
      if (p.W > 6 && R() < 0.6) { // Wassertank auf Stelzen
        const [x, z] = L2W(p, -p.W / 2 + 1.4, p.L / 2 - 1.6);
        batch.add('wood', cyl(0.9, 1.8, { tile: 1.5, x, y: p.top + 2.3, z, color: 0x9a7a5a }), p.top);
        batch.add('steel', cyl(0.95, 0.5, { tile: 1, rt: 0.1, x, y: p.top + 3.45, z, color: 0x666a70 }), p.top);
        for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) batch.add('paint', box(0.1, 1.4, 0.1, { x: x + a, y: p.top + 0.7, z: z + b, color: 0x444444 }), p.top);
        collider(RAPIER.ColliderDesc.cylinder(1.15, 0.95), x, p.top + 2.3, z);
      }
    },
    container(p) {
      const col = p.color;
      batch.add('steel', box(2.44, 2.6, 6.06, { tile: 2.6, x: p.cx, y: p.top - 1.3, z: p.cz, ry: p.yaw, color: col }), p.top);
      for (const e of [-1, 1]) { // Türrahmen an den Enden
        const [x, z] = L2W(p, 0, e * 3.04);
        batch.add('paint', box(2.5, 2.66, 0.08, { tile: 1, x, y: p.top - 1.3, z, ry: p.yaw, color: new THREE.Color(col).multiplyScalar(0.6) }), p.top);
      }
      cuboid(1.22, 1.3, 3.03, p.cx, p.top - 1.3, p.cz, p.yaw);
      cables(p, [[-1.15, -2.95], [1.15, -2.95], [-1.15, 2.95], [1.15, 2.95]]);
    },
    beam(p) {
      if (p.style === 2) { // Hängebrücke aus Holzlatten mit Seilen
        const n = Math.floor(p.L / 0.32);
        for (let i = 0; i < n; i++) {
          const [x, z] = L2W(p, 0, -p.L / 2 + 0.16 + i * (p.L / n));
          batch.add('wood', box(p.W + 0.1, 0.06, 0.26, { tile: 1, x, y: p.top - 0.03, z, ry: p.yaw + (R() - 0.5) * 0.06, color: 0xc89a6a }), p.top);
        }
        for (const a of [-1, 1]) {
          const [x, z] = L2W(p, a * (p.W / 2 + 0.05), 0);
          batch.add('cable', cyl(0.025, p.L, { seg: 4, x, y: p.top - 0.08, z, rx: Math.PI / 2, ry: p.yaw, color: 0x8a6a40 }), p.top);
          batch.add('cable', cyl(0.02, p.L, { seg: 4, x, y: p.top + 0.85, z, rx: Math.PI / 2, ry: p.yaw, color: 0x8a6a40 }), p.top);
        }
        cuboid(p.W / 2, 0.05, p.L / 2, p.cx, p.top - 0.05, p.cz, p.yaw);
        return;
      }
      const c = p.color;
      if (p.style === 1) { // rostiger Doppel-T-Träger
        batch.add('rust', box(p.W, 0.07, p.L, { tile: 1.5, x: p.cx, y: p.top - 0.035, z: p.cz, ry: p.yaw, color: 0xd0b8a8 }), p.top);
        batch.add('rust', box(0.08, 0.32, p.L, { tile: 1.5, x: p.cx, y: p.top - 0.23, z: p.cz, ry: p.yaw, color: 0xb09080 }), p.top);
        batch.add('rust', box(p.W, 0.07, p.L, { tile: 1.5, x: p.cx, y: p.top - 0.425, z: p.cz, ry: p.yaw, color: 0xb09080 }), p.top);
        cuboid(p.W / 2, 0.23, p.L / 2, p.cx, p.top - 0.23, p.cz, p.yaw);
        return;
      }
      batch.add('paint', box(p.W, 0.07, p.L, { tile: 1.2, x: p.cx, y: p.top - 0.035, z: p.cz, ry: p.yaw, color: c }), p.top);
      batch.add('paint', box(0.08, 0.32, p.L, { tile: 1.2, x: p.cx, y: p.top - 0.23, z: p.cz, ry: p.yaw, color: c }), p.top);
      batch.add('paint', box(p.W, 0.07, p.L, { tile: 1.2, x: p.cx, y: p.top - 0.425, z: p.cz, ry: p.yaw, color: c }), p.top);
      cuboid(p.W / 2, 0.23, p.L / 2, p.cx, p.top - 0.23, p.cz, p.yaw);
    },
    pipe(p) {
      const r = p.W / 2;
      batch.add('plate', cyl(r, p.L, { tile: 2, x: p.cx, y: p.top - r, z: p.cz, rx: Math.PI / 2, ry: p.yaw, color: p.color }), p.top);
      for (let s = -p.L / 2 + 0.4; s <= p.L / 2 - 0.3; s += 3) {
        const [x, z] = L2W(p, 0, s);
        batch.add('plate', cyl(r + 0.05, 0.16, { tile: 1, x, y: p.top - r, z, rx: Math.PI / 2, ry: p.yaw, color: 0x8a8f96 }), p.top);
      }
      collider(RAPIER.ColliderDesc.cylinder(p.L / 2, r), p.cx, p.top - r, p.cz, p.yaw, Math.PI / 2);
    },
    slab(p) {
      if (p.style === 2) { // schwebende Marmorplatte mit Felsen darunter
        batch.add('marble', box(p.W, 0.4, p.L, { tile: 2, x: p.cx, y: p.top - 0.2, z: p.cz, ry: p.yaw, color: 0xf2ece4 }), p.top);
        batch.add('rock', custom(rockGeo(Math.max(p.W, p.L) * 0.42, 1.6, R), { tile: 2, x: p.cx, y: p.top - 0.4, z: p.cz, ry: p.yaw, color: 0xb8a8a0 }), p.top);
        cuboid(p.W / 2, 0.2, p.L / 2, p.cx, p.top - 0.2, p.cz, p.yaw);
        return;
      }
      batch.add('concrete', box(p.W, 0.6, p.L, { tile: 3, x: p.cx, y: p.top - 0.3, z: p.cz, ry: p.yaw, color: 0xc8c4bc }), p.top);
      for (let i = 0; i < 4; i++) { // herausstehende Eisenstangen
        const [x, z] = L2W(p, (i % 2 ? 1 : -1) * (p.W / 2 + 0.25), (i < 2 ? -1 : 1) * p.L * 0.25);
        batch.add('cable', cyl(0.02, 0.6, { seg: 4, x, y: p.top - 0.3, z, rz: Math.PI / 2, ry: p.yaw, color: 0x8a4a2a }), p.top);
      }
      cuboid(p.W / 2, 0.3, p.L / 2, p.cx, p.top - 0.3, p.cz, p.yaw);
      cables(p, [[-p.W / 2 + 0.1, -p.L / 2 + 0.1], [p.W / 2 - 0.1, -p.L / 2 + 0.1], [-p.W / 2 + 0.1, p.L / 2 - 0.1], [p.W / 2 - 0.1, p.L / 2 - 0.1]]);
    },
    scaffold(p) {
      batch.add('wood', box(p.W, 0.12, p.L, { tile: 2, x: p.cx, y: p.top - 0.06, z: p.cz, ry: p.yaw, color: 0xe0c9a0 }), p.top);
      cuboid(p.W / 2, 0.06, p.L / 2, p.cx, p.top - 0.06, p.cz, p.yaw);
      const H = 5;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const [x, z] = L2W(p, a * (p.W / 2 - 0.08), b * (p.L / 2 - 0.08));
        batch.add('paint', cyl(0.04, H, { seg: 6, x, y: p.top - 0.12 - H / 2, z, color: 0x9aa0a6 }), p.top);
      }
      for (const a of [-1, 1]) { // Diagonalstreben
        const [x, z] = L2W(p, a * (p.W / 2 - 0.08), 0);
        const len = Math.hypot(p.L - 0.2, H - 0.4);
        batch.add('paint', cyl(0.03, len, { seg: 5, x, y: p.top - 0.12 - H / 2, z, rx: Math.atan2(p.L - 0.2, H - 0.4), ry: p.yaw, color: 0x9aa0a6 }), p.top);
      }
    },
    crane(p) {
      const yel = 0xf2b705, t = p.top, mx = p.mx, mz = p.mz, jy = p.jibYaw, J = p.J;
      const mh = t - 0.3 - DEEP;
      // Turm: 4 Eckstangen + Querstreben (Gitter-Optik)
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const s = Math.sin(jy), c = Math.cos(jy);
        batch.add('paint', box(0.16, mh, 0.16, { x: mx + a * 0.95 * c + b * 0.95 * s, y: DEEP + mh / 2, z: mz - a * 0.95 * s + b * 0.95 * c, ry: jy, color: yel }), t);
      }
      for (let y = t - 2; y > t - 70; y -= 2.6) for (let k = 0; k < 4; k++) {
        const ang = jy + (k * Math.PI) / 2, ox = Math.sin(ang) * 0.95, oz = Math.cos(ang) * 0.95;
        batch.add('paint', box(1.9, 0.08, 0.08, { x: mx + ox, y, z: mz + oz, ry: ang, rz: k % 2 ? 0.9 : -0.9, color: yel }), y);
      }
      cuboid(1.0, mh / 2, 1.0, mx, DEEP + mh / 2, mz, jy);
      // Plattform oben
      batch.add('plate', box(3, 0.3, 3, { tile: 1.5, x: mx, y: t - 0.15, z: mz, ry: jy, color: 0xd9d9d9 }), t);
      cuboid(1.5, 0.15, 1.5, mx, t - 0.15, mz, jy);
      // Ausleger (Laufsteg) + Fachwerk darunter
      const s = Math.sin(jy), c = Math.cos(jy), jx = mx + s * (1.5 + J / 2), jz = mz + c * (1.5 + J / 2);
      batch.add('plate', box(0.9, 0.12, J, { tile: 1.2, x: jx, y: t - 0.06, z: jz, ry: jy, color: 0xbfc3c8 }), t);
      cuboid(0.45, 0.06, J / 2, jx, t - 0.06, jz, jy);
      for (const a of [-1, 1]) batch.add('paint', box(0.1, 0.1, J, { x: jx + c * a * 0.5, y: t - 1.4, z: jz - s * a * 0.5, ry: jy, color: yel }), t);
      for (let k = 0; k < J / 1.6; k++) {
        const d = 1.5 + 0.8 + k * 1.6, x = mx + s * d, z = mz + c * d;
        batch.add('paint', box(0.07, 1.6, 0.07, { x, y: t - 0.75, z, ry: jy, rx: k % 2 ? 0.55 : -0.55, color: yel }), t);
      }
      // Gegenausleger mit Betongewichten (oberhalb, damit er keinen Weg blockiert)
      const bx = mx - s * 5, bz = mz - c * 5;
      batch.add('paint', box(1.2, 0.3, 7, { x: bx, y: t + 3.2, z: bz, ry: jy, color: yel }), t);
      batch.add('concrete', box(1.6, 1.4, 2.2, { tile: 2, x: mx - s * 7.4, y: t + 2.4, z: mz - c * 7.4, ry: jy }), t);
      // Spitze + Abspannseile
      batch.add('paint', box(0.5, 5, 0.5, { x: mx, y: t + 2.5, z: mz, ry: jy, color: yel }), t);
      for (const d of [J * 0.7 + 1.5, -6.5]) {
        const ex = mx + s * d, ez = mz + c * d, len = Math.hypot(d, 4.8);
        batch.add('cable', cyl(0.025, len, { seg: 4, x: (mx + ex) / 2, y: t + 2.6, z: (mz + ez) / 2, rx: Math.atan2(-d, 4.8), ry: jy }), t);
      }
      // Führerhaus mit Licht
      batch.add('steel', box(1.4, 1.5, 1.6, { tile: 1.5, x: mx + c * 1.4, y: t - 1.3, z: mz - s * 1.4, ry: jy, color: 0xf2f2f2 }), t);
      batch.add('glow', box(0.25, 0.25, 0.25, { x: mx, y: t + 5.2, z: mz, color: 0xff3a2a }), t);
    },

    // Silo / Kessel: großer Zylinder bis zum Boden, oben begehbar
    tank(p) {
      const r = p.W / 2, h = p.colH, base = p.top - h;
      batch.add('steel', cyl(r, h, { tile: 2.6, seg: 28, x: p.cx, y: base + h / 2, z: p.cz, color: p.style === 1 ? 0xd8dadc : 0xc8ccd0 }), p.top);
      batch.add('plate', cyl(r, 1.2, { tile: 1.5, seg: 28, rt: r, x: p.cx, y: base - 0.6, z: p.cz, color: 0x7f858c }), p.top);
      for (let k = 0; k < 4; k++) { // Stahlbeine
        const a = p.yaw + (k + 0.5) * Math.PI / 2;
        batch.add('rust', box(0.25, 9, 0.25, { x: p.cx + Math.sin(a) * r * 0.8, y: base - 4.5, z: p.cz + Math.cos(a) * r * 0.8, color: 0x8a6a5a }), p.top);
      }
      batch.add('plate', cyl(r + 0.06, 0.22, { tile: 1.5, seg: 28, x: p.cx, y: p.top - 0.11, z: p.cz, color: 0x8f959c }), p.top);
      for (let k = 1; k * 3 < h; k++) batch.add('rust', cyl(r + 0.04, 0.16, { tile: 1, seg: 28, x: p.cx, y: p.top - k * 3, z: p.cz, color: 0x9a7a6a }), p.top);
      // Leiter an der Seite + Geländer-Stück oben
      const a = p.yaw + Math.PI, lx = p.cx + Math.sin(a) * (r + 0.12), lz = p.cz + Math.cos(a) * (r + 0.12);
      for (const o of [-0.22, 0.22]) batch.add('paint', box(0.05, h, 0.05, { x: lx + Math.cos(a) * o, y: p.top - h / 2, z: lz - Math.sin(a) * o, color: 0x666a70 }), p.top);
      for (let y = 0.4; y < h; y += 0.4) batch.add('paint', box(0.44, 0.035, 0.035, { x: lx, y: p.top - y, z: lz, ry: a, color: 0x666a70 }), p.top);
      batch.add('glow', box(0.12, 0.12, 0.12, { x: p.cx, y: p.top + 0.06, z: p.cz, color: 0xff3a2a }), p.top);
      collider(RAPIER.ColliderDesc.cylinder(h / 2, r), p.cx, base + h / 2, p.cz);
    },
    // Laufsteg aus Gitterblech mit Geländer auf einer Seite (manchmal mit Rohr zum Drüberspringen)
    catwalk(p) {
      const t = p.top;
      batch.add('plate', box(p.W, 0.08, p.L, { tile: 0.7, x: p.cx, y: t - 0.04, z: p.cz, ry: p.yaw, color: 0xa8acb2 }), t);
      for (const a of [-1, 1]) {
        const [x, z] = L2W(p, a * (p.W / 2 - 0.03), 0);
        batch.add('rust', box(0.06, 0.18, p.L, { tile: 1, x, y: t - 0.13, z, ry: p.yaw, color: 0x8a6a5a }), t);
      }
      const side = p.hurdle ? 1 : -1;
      const [rx, rz] = L2W(p, side * (p.W / 2 - 0.03), 0);
      batch.add('rust', box(0.05, 0.05, p.L, { tile: 1, x: rx, y: t + 1.0, z: rz, ry: p.yaw, color: 0xc06030 }), t);
      for (let s = -p.L / 2 + 0.2; s <= p.L / 2; s += 1.5) {
        const [x, z] = L2W(p, side * (p.W / 2 - 0.03), s);
        batch.add('rust', box(0.05, 1.0, 0.05, { x, y: t + 0.5, z, color: 0xc06030 }), t);
      }
      cuboid(0.03, 0.5, p.L / 2, rx, t + 0.5, rz, p.yaw);
      for (const s of [-p.L / 2 + 0.3, p.L / 2 - 0.3]) { // Hängestangen nach oben
        for (const a of [-1, 1]) { const [x, z] = L2W(p, a * (p.W / 2 - 0.05), s); batch.add('cable', cyl(0.03, 30, { seg: 4, x, y: t + 15, z }), t); }
      }
      cuboid(p.W / 2, 0.04, p.L / 2, p.cx, t - 0.04, p.cz, p.yaw);
      if (p.hurdle) { // Rohr quer über den Steg – drüberspringen!
        const [x, z] = L2W(p, 0, 0);
        batch.add('plate', cyl(0.16, p.W + 0.3, { tile: 1, seg: 12, x, y: t + 0.5, z, rz: Math.PI / 2, ry: p.yaw, color: 0x4f7a5a }), t);
        collider(RAPIER.ColliderDesc.cylinder((p.W + 0.3) / 2, 0.16), x, t + 0.5, z, p.yaw + Math.PI / 2, Math.PI / 2);
      }
    },
    // Schwebende Insel: Fels unten, Gras oben, Kristalle hängen am Rand
    island(p) {
      const r = p.W / 2, t = p.top, rr = r * 1.04;
      batch.add('grass', cyl(r, 0.3, { tile: 3, seg: 22, x: p.cx, y: t - 0.15, z: p.cz, color: 0xd4e4a8 }), t);
      batch.add('rock', custom(rockGeo(rr, p.depth || 4, R), { tile: 2.5, x: p.cx, y: t - 0.3 - 0.12 * rr, z: p.cz, ry: p.yaw, color: 0xc0b0a8 }), t);
      const nC = 2 + Math.floor(R() * 3);
      for (let i = 0; i < nC; i++) {
        const a = R() * Math.PI * 2, d = r * 0.75;
        batch.add('crystal', cyl(0.14 + R() * 0.1, 0.8 + R() * 1.0, { seg: 5, rt: 0.01, x: p.cx + Math.sin(a) * d, y: t - 1.2 - R() * 0.8, z: p.cz + Math.cos(a) * d, rx: Math.PI + Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5, color: [0xe0d0ff, 0xc8f0ff, 0xffd0f0][i % 3] }), t);
      }
      if (r > 2.6 && !p.gate) { // kleiner Ruinenstein als Hindernis
        const [x, z] = L2W(p, (R() < 0.5 ? -1 : 1) * r * 0.45, rand(-0.3, 0.3) * r);
        batch.add('marble', box(0.8, 1.1, 0.8, { tile: 1, x, y: t + 0.55, z, ry: R(), color: 0xe8e0d6 }), t);
        cuboid(0.4, 0.55, 0.4, x, t + 0.55, z, 0);
      }
      collider(RAPIER.ColliderDesc.cylinder(0.15, r), p.cx, t - 0.15, p.cz);
      collider(RAPIER.ColliderDesc.cone(((p.depth || 4) * 0.6) / 2, r * 0.75), p.cx, t - 0.3 - ((p.depth || 4) * 0.6) / 2, p.cz, 0, Math.PI);
      if (p.gate) extra.push(sign(['EBENE 3', 'Die Himmelsinseln'], ...gatePos(p), p.yaw - Math.PI / 2));
    },
    // Betonsäule (schmaler Tritt) – reicht bis zum Boden
    post(p) {
      if (p.style === 2) { // alte Marmorsäule (oben abgebrochen) auf einem Felsbrocken
        const r = p.W / 2, h = rand(5, 9);
        batch.add('marble', cyl(r * 0.82, h, { tile: 2, seg: 16, x: p.cx, y: p.top - 0.22 - h / 2, z: p.cz, color: 0xeee6da }), p.top);
        batch.add('marble', box(p.W, 0.22, p.L, { tile: 1.2, x: p.cx, y: p.top - 0.11, z: p.cz, ry: p.yaw, color: 0xf4eee6 }), p.top);
        batch.add('rock', custom(rockGeo(r * 1.6, 2.4, R), { tile: 2, x: p.cx, y: p.top - h - 0.1, z: p.cz, color: 0xa89890 }), p.top);
        cuboid(p.W / 2, 0.11, p.L / 2, p.cx, p.top - 0.11, p.cz, p.yaw);
        collider(RAPIER.ColliderDesc.cylinder(h / 2, r * 0.82), p.cx, p.top - 0.22 - h / 2, p.cz);
        return;
      }
      if (p.style === 1) { // Schornstein aus Ziegeln, oben mit Eisenring, unten breiter Sockel
        const r = p.W / 2, h = p.colH, base = p.top - h;
        batch.add('brick', cyl(r, h, { tile: 2.2, seg: 18, rt: r, x: p.cx, y: base + h / 2, z: p.cz, color: 0xd8c0b0 }), p.top);
        batch.add('brick', cyl(r * 1.5, 3, { tile: 2.2, seg: 18, rt: r, x: p.cx, y: base - 1.5, z: p.cz, color: 0xc8b0a0 }), p.top);
        batch.add('rust', box(r * 3.4, 0.4, r * 3.4, { tile: 2, x: p.cx, y: base - 3.2, z: p.cz, ry: p.yaw, color: 0x8a6a5a }), p.top);
        batch.add('rust', cyl(r + 0.08, 0.3, { tile: 1, seg: 18, x: p.cx, y: p.top - 0.15, z: p.cz, color: 0x9a7a6a }), p.top);
        for (let k = 1; k < 4; k++) batch.add('rust', cyl(r + 0.04, 0.12, { tile: 1, seg: 18, x: p.cx, y: p.top - k * 3.2, z: p.cz, color: 0x7a5a4a }), p.top);
        collider(RAPIER.ColliderDesc.cylinder(h / 2, r + 0.02), p.cx, base + h / 2, p.cz);
        smoke.push([p.cx, p.top, p.cz]);
        return;
      }
      const h = p.top - DEEP;
      batch.add('concrete', box(p.W, h, p.L, { tile: 2.5, x: p.cx, y: DEEP + h / 2, z: p.cz, ry: p.yaw, color: 0xc4c0b8 }), p.top);
      batch.add('plate', box(p.W + 0.12, 0.08, p.L + 0.12, { tile: 1, x: p.cx, y: p.top - 0.04, z: p.cz, ry: p.yaw, color: 0x9aa0a6 }), p.top);
      for (const [a, b] of [[-1, -1], [1, 1]]) { // Bewehrungseisen an der Seite
        const [x, z] = L2W(p, a * (p.W / 2 + 0.03), b * p.L * 0.25);
        batch.add('cable', cyl(0.02, 1.4, { seg: 4, x, y: p.top - 0.9, z, color: 0x8a4a2a }), p.top);
      }
      cuboid(p.W / 2, h / 2, p.L / 2, p.cx, DEEP + h / 2, p.cz, p.yaw);
    },
    // Sprungkissen: katapultiert die Figur automatisch nach oben
    pad(p) {
      const t = p.top;
      if (p.style === 2) { // Kristall-Sprungfeld auf einem Felsen
        batch.add('rock', custom(rockGeo(1.7, 2.6, R), { tile: 2, x: p.cx, y: t - 0.5, z: p.cz, color: 0xa898a8 }), t);
        batch.add('crystal', cyl(1.15, 0.4, { seg: 6, x: p.cx, y: t - 0.2, z: p.cz, ry: p.yaw, color: 0xd8c8ff }), t);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + p.yaw, r = 1.35;
          batch.add('crystal', cyl(0.12, 0.9 + R() * 0.8, { seg: 5, rt: 0.02, x: p.cx + Math.sin(a) * r, y: t - 0.3, z: p.cz + Math.cos(a) * r, rx: Math.cos(a) * 0.4, rz: -Math.sin(a) * 0.4, color: 0xe0d0ff }), t);
        }
        const c = collider(RAPIER.ColliderDesc.cylinder(0.2, 1.15), p.cx, t - 0.2, p.cz);
        byHandle.set(c.handle, { bounce: 15.5 });
        return;
      }
      batch.add('plate', box(p.W + 0.3, 0.25, p.L + 0.3, { tile: 1.5, x: p.cx, y: t - 0.62, z: p.cz, ry: p.yaw, color: 0x8a9096 }), t);
      batch.add('paint', box(p.W, 0.5, p.L, { tile: 1.2, x: p.cx, y: t - 0.25, z: p.cz, ry: p.yaw, color: 0xe0362c }), t);
      for (const k of [-0.55, 0, 0.55]) { // leuchtende Pfeile in Sprungrichtung
        for (const side of [-1, 1]) {
          const [x, z] = L2W(p, side * 0.3, k + 0.12);
          batch.add('glow', box(0.62, 0.03, 0.16, { x, y: t + 0.01, z, ry: p.yaw - side * 0.6 }), t);
        }
      }
      const H = 6;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const [x, z] = L2W(p, a * (p.W / 2), b * (p.L / 2));
        batch.add('paint', cyl(0.06, H, { seg: 6, x, y: t - 0.75 - H / 2, z, color: 0xd8a21f }), t);
      }
      const c = cuboid(p.W / 2, 0.37, p.L / 2, p.cx, t - 0.37, p.cz, p.yaw);
      byHandle.set(c.handle, { bounce: 15.5 });
    },
    // Bröckelndes Brett: fällt kurz nach dem Betreten herunter und kommt später wieder
    plank(p) {
      const g = new THREE.Group();
      const b = new Batcher(1e6);
      if (p.style === 1) { // rostiges Gitter
        b.add('rust', box(p.W, 0.08, p.L, { tile: 0.8, y: -0.04, color: 0xc0a090 }), 0);
        for (let i = -2; i <= 2; i++) b.add('rust', box(0.04, 0.1, p.L, { x: i * p.W / 5, y: -0.05, color: 0x8a6a5a }), 0);
      } else if (p.style === 2) { // bröckelnder Felsbrocken
        b.add('rock', custom(rockGeo(Math.max(p.W, p.L) * 0.55, 0.9, R), { tile: 1.5, y: -0.12, color: 0xc0b0a8 }), 0);
        b.add('grass', box(p.W * 0.95, 0.1, p.L * 0.95, { tile: 2, y: -0.05, color: 0xc8d8a0 }), 0);
      } else {
        b.add('wood', box(p.W, 0.14, p.L, { tile: 1.2, y: -0.07, color: 0xa8784e }), 0);
        for (const z of [-p.L / 2 + 0.3, p.L / 2 - 0.3]) b.add('paint', box(p.W + 0.06, 0.05, 0.12, { y: -0.16, z, color: 0x6a3a22 }), 0);
        b.add('paint', box(0.06, 0.02, p.L * 0.7, { x: 0.18, y: 0.005, color: 0x3a2214 }), 0); // Riss
      }
      b.build(mats, g);
      g.position.set(p.cx, p.top, p.cz); g.rotation.y = p.yaw;
      group.add(g);
      const c = cuboid(p.W / 2, 0.08, p.L / 2, p.cx, p.top - 0.08, p.cz, p.yaw);
      const d = { kind: 'plank', g, c, home: g.position.clone(), t: -1, vy: 0 };
      dyn.push(d); p.dyn = d;
      byHandle.set(c.handle, { plank: d });
    },
    // Schwebende Plattform (am Kranseil) oder Bauaufzug: bewegt sich zwischen A und B hin und her
    mover(p) {
      const g = new THREE.Group();
      const b = new Batcher(1e6), w = p.W, lift = p.type === 'lift';
      if (p.style === 2) { // schwebender Felsen (ohne Seil)
        b.add('grass', box(w, 0.2, w, { tile: 2, y: -0.1, color: 0xc8dca0 }), 0);
        b.add('rock', custom(rockGeo(w * 0.62, 2.2, R), { tile: 2, y: -0.2, color: 0xb0a0a0 }), 0);
      } else {
      b.add(p.style === 1 ? 'rust' : 'plate', box(w, 0.3, w, { tile: 1.5, y: -0.15, color: 0xd0d4d8 }), 0);
      for (const [x, z, len, rot] of [[0, -w / 2, w, 0], [0, w / 2, w, 0], [-w / 2, 0, w, 1], [w / 2, 0, w, 1]]) b.add('paint', box(rot ? 0.12 : len, 0.34, rot ? len : 0.12, { x, y: -0.15, z, color: 0xf2b705 }), 0);
      if (lift) {
        for (const a of [-1, 1]) b.add('paint', box(0.08, 1.0, w, { x: a * (w / 2 - 0.04), y: 0.5, color: 0xf2b705 }), 0); // Geländer links/rechts
      } else {
        for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const ax = a * (w / 2 - 0.1), az = c * (w / 2 - 0.1), len = Math.hypot(ax, 4.2, az);
          const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-ax, 4.2, -az).normalize()), 'YXZ');
          b.add('cable', cyl(0.03, len, { seg: 4, x: ax / 2, y: 2.1, z: az / 2, rx: e.x, ry: e.y, rz: e.z }), 0);
        }
        b.add('paint', box(0.4, 0.5, 0.4, { y: 4.45, color: 0xd8a21f }), 0);
        b.add('cable', cyl(0.05, 60, { seg: 5, y: 34.7 }), 0);
      }
      }
      b.build(mats, g);
      group.add(g);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.A.x, p.A.y, p.A.z).setRotation(quat(0, p.yaw, 0)));
      const c = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, 0.15, w / 2).setTranslation(0, -0.15, 0).setFriction(0.9), body);
      const travel = Math.hypot(p.B.x - p.A.x, p.B.y - p.A.y, p.B.z - p.A.z);
      const d = { kind: 'mover', g, body, A: p.A, B: p.B, move: travel / (lift ? 1.3 : 1.7), wait: 1.1, ph: R(), cur: { ...p.A }, delta: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } };
      d.T = 2 * (d.move + d.wait);
      g.position.set(p.A.x, p.A.y, p.A.z); g.rotation.y = p.yaw;
      dyn.push(d); p.dyn = d;
      byHandle.set(c.handle, { mover: d });
      if (lift && p.style !== 2) { // Gittermast neben dem Aufzug
        const s = Math.sin(p.yaw), co = Math.cos(p.yaw), mx = p.A.x + co * (w / 2 + 0.55), mz = p.A.z - s * (w / 2 + 0.55);
        const mh = p.B.y + 2.5 - DEEP;
        for (const k of [-1, 1]) batch.add('paint', box(0.14, mh, 0.14, { x: mx + s * k * 0.5, y: DEEP + mh / 2, z: mz + co * k * 0.5, ry: p.yaw, color: 0xf2b705 }), p.top);
        for (let y = p.B.y + 2; y > p.A.y - 40; y -= 1.6) batch.add('paint', box(0.06, 0.06, 1.0, { x: mx, y, z: mz, ry: p.yaw, rx: 0.7, color: 0xf2b705 }), y);
        cuboid(0.15, mh / 2, 0.6, mx, DEEP + mh / 2, mz, p.yaw);
      }
    },
  };

  // ---------------------------------------------------------- Start-Dach mit Übungsbereich
  const start = { type: 'rooftop', cx: 0, cz: 0, top: 0, yaw: 0, W: 16, L: 16 };
  B.rooftop(start);
  reg([{ ...rectOf(start, 0, 0, 8, 8, 0, DEEP), skip: 0 }]);
  pieces.push(start);
  // Übungs-Stufen aus Holzkisten
  [[-5.5, -4, 0.6], [-5.5, -1.6, 1.2], [-5.5, 0.8, 1.8]].forEach(([x, z, h]) => {
    batch.add('wood', box(1.6, h, 1.6, { tile: 1.2, x, y: h / 2, z, color: 0xd8b88a }), 0);
    cuboid(0.8, h / 2, 0.8, x, h / 2, z, 0);
  });
  extra.push(sign(['Links ziehen: laufen', 'Rechts wischen: Kamera'], -3, 1.9, -6.5, 0));
  extra.push(sign(['SPRINGEN: Taste rechts', 'Gedrückt halten = höher'], -7.2, 1.9, 3.2, Math.PI / 2));
  extra.push(sign(['Nach oben! ↑', 'Fallen = zurück zum Start'], 3.5, 1.9, 7.2, Math.PI));
  extra.push(sign(['Kante knapp verfehlt?', 'Weiter drücken = hochziehen'], 7.2, 1.9, -2, -Math.PI / 2));

  // ---------------------------------------------------------- Weg nach oben
  // Jeder Sprung bekommt eine „Art“, damit es abwechslungsreich bleibt:
  // normal, hoch (Taste halten!), weit (Anlauf!), Tiefsprung, scharfe Kurve, Säulen-Serie,
  // Sprungkissen, Bröckelbretter, schwebende Plattform und Bauaufzug.
  B.lift = B.mover;
  let heading = 0, exit = { x: 0, z: 8 }, top = 0, prev = start, guard = 0;
  let run = null, lastKind = 'normal', afterPad = false;
  const COLORS = [0xb8442f, 0x2f6fb8, 0x2f9a5a, 0xd88a2a, 0x7a3fa0, 0xc9c2b4];
  const BEAMC = [0xa8432a, 0xd8a21f, 0x3b5f8a, 0x5a5f66];
  // Sprungarten je Abschnitt (7 Abschnitte, siehe ZONES)
  const KINDS = [
    [['normal', 5], ['climb', 1.5], ['high', 1], ['long', 1], ['turn', 1], ['posts', 1], ['pad', 0.6], ['zigzag', 1]],
    [['normal', 3], ['climb', 2], ['high', 1.5], ['long', 1.5], ['drop', 1], ['turn', 1.5], ['posts', 1], ['pad', 1], ['plank', 1.5], ['mover', 1.5], ['lift', 1], ['zigzag', 1.5], ['spiral', 1]],
    [['normal', 2], ['climb', 2], ['high', 2], ['long', 2], ['drop', 1], ['turn', 2], ['posts', 1.5], ['pad', 1], ['plank', 1.5], ['mover', 1.5], ['lift', 1.5], ['zigzag', 1.3], ['spiral', 1.5]],
    [['normal', 2], ['climb', 2], ['high', 2], ['long', 2], ['drop', 1], ['turn', 2], ['posts', 2], ['pad', 1], ['plank', 1.5], ['mover', 1.5], ['lift', 1.5], ['zigzag', 2], ['spiral', 2.5]],
    [['normal', 2], ['climb', 2], ['high', 2], ['long', 2], ['drop', 1.5], ['turn', 2], ['posts', 1.5], ['pad', 1.5], ['plank', 2], ['mover', 2.5], ['lift', 1], ['zigzag', 2], ['spiral', 1.5]],
    [['normal', 2], ['climb', 2], ['high', 2], ['long', 2], ['drop', 1.5], ['turn', 2], ['posts', 2.5], ['pad', 1.5], ['plank', 2], ['mover', 2.5], ['lift', 1], ['zigzag', 2], ['spiral', 2]],
    [['normal', 1], ['long', 1], ['high', 1], ['climb', 1]],
  ];
  // Bauteile je Abschnitt: Baustelle → Fabrik → Himmelsinseln
  const TYPES = [
    [['scaffold', 3], ['container', 3], ['slab', 2], ['rooftop', 2]],
    [['crane', 2], ['beam', 3], ['container', 2], ['rooftop', 2], ['scaffold', 1]],
    [['tank', 3], ['pipe', 3], ['catwalk', 3], ['beam', 2]],
    [['post', 3], ['pipe', 2], ['catwalk', 2], ['tank', 2], ['beam', 2]],
    [['island', 5], ['slab', 2], ['beam', 2]],
    [['island', 3], ['post', 3], ['beam', 2], ['slab', 2]],
    [['island', 2], ['slab', 1]],
  ];
  const SMALL = [['slab', 1]]; // für Zickzack/Wendel: kleine Teile
  const ONE = { pad: 'pad', mover: 'mover', lift: 'lift', posts: 'post', plank: 'plank' };
  let levelNow = 0;

  // Erst wird der Weg nur geplant (mit Zurückgehen bei Sackgassen), danach gebaut.
  let backs = 0;
  while (top < GOAL_HEIGHT && guard++ < 4000) {
    const t = clamp(top / GOAL_HEIGHT, 0, 1);
    const zone = ZONES.reduce((z, x, i) => (top >= x.from ? i : z), 0);
    let kind;
    if (run && run.left > 0) kind = run.kind;
    else {
      run = null;
      kind = top < 3 ? 'normal' : pick(KINDS[zone]);
      if (kind === lastKind && kind !== 'normal') kind = 'normal';
      if (kind === 'drop' && top < 12) kind = 'long';
      if (afterPad && (kind === 'pad' || kind === 'drop')) kind = 'normal';
      if (kind === 'posts') run = { kind, left: 3 + Math.floor(R() * 3) };
      if (kind === 'plank') run = { kind, left: 2 + Math.floor(R() * 2) };
      if (kind === 'zigzag') run = { kind, left: 3, base: heading, sign: R() < 0.5 ? 1 : -1 };
      if (kind === 'spiral') run = { kind, left: 4 + Math.floor(R() * 3), dir: R() < 0.5 ? 1 : -1 };
      if (kind === 'climb' && (prev.type === 'pad' || afterPad)) kind = 'normal';
    }
    let ok = false;
    for (let tryN = 0; tryN < 34 && !ok; tryN++) {
      const relax = tryN / 34;
      const k = tryN > 22 ? 'normal' : kind; // findet sich kein Platz → normaler Sprung
      const style = levelAt(top);
      let type = ONE[k] || pick(k === 'zigzag' || k === 'spiral' ? (style === 1 ? [['post', 1], ['tank', 0.4]] : style === 2 ? [['post', 1], ['slab', 1]] : [['slab', 1], ['post', 1]]) : TYPES[zone]);
      if (prev.type === 'crane' && type === 'crane') type = 'beam';
      if (tryN > 16 && (type === 'rooftop' || type === 'crane' || type === 'island' || type === 'tank')) type = 'slab';
      if (afterPad && (type === 'crane' || ONE[k])) type = 'slab';
      // Klettern: Ziel braucht eine durchgehende Wand bis unten (sonst stößt man sich den Kopf an der Unterseite)
      if (k === 'climb') type = style === 2 ? 'post' : style === 1 ? pick([['tank', 1], ['post', 1]]) : pick([['container', 2], ['post', 1]]);
      // Eingang einer neuen Ebene: großes Plateau mit Schild
      const gate = style > levelNow && tryN < 20;
      if (gate) type = style === 1 ? 'rooftop' : 'island';
      // Richtung: leicht drehen, bei „Kurve“ scharf abbiegen, in der Nähe der Mitte bleiben
      let h = heading + rand(-0.8, 0.8) * (1 - relax * 0.3) + (tryN > 10 ? (R() < 0.5 ? 1 : -1) * relax * 2.5 : 0);
      if (k === 'turn') h = heading + (R() < 0.5 ? 1 : -1) * rand(1.15, 1.65);
      if (k === 'posts') h = heading + rand(-0.75, 0.75);
      if (k === 'zigzag') h = run.base + run.sign * rand(0.85, 1.05);
      if (k === 'spiral') h = heading + run.dir * rand(0.7, 0.95);
      // Der Weg windet sich wie eine Wendeltreppe um die Mitte, damit er sich nicht selbst blockiert
      const dist = Math.hypot(exit.x, exit.z);
      if (dist > 6 && k !== 'turn' && k !== 'zigzag' && k !== 'spiral') {
        const toC = Math.atan2(-exit.x, -exit.z), tan = toC - Math.PI / 2 + clamp((dist - 36) / 14, -0.9, 1.2);
        let d = tan - h; d = clamp(Math.atan2(Math.sin(d), Math.cos(d)), -1.2, 1.2);
        h += d * (dist > 58 ? 0.8 : 0.35) * (1 - relax * 0.8);
      }
      { // nicht seitlich von schmalen Teilen abspringen lassen
        const lim = prev.W >= 2.4 && prev.type !== 'mover' && prev.type !== 'lift' ? 1.7 : 1.05;
        let d = Math.atan2(Math.sin(h - heading), Math.cos(h - heading)); d = clamp(d, -lim, lim); h = heading + d;
      }
      // Höhe und Abstand je nach Sprungart (alles schaffbar – das prüft ein Test-Bot)
      let dy = lerp(0.4, 1.0, t) + R() * lerp(0.6, 0.95, t);
      if (t > 0.15 && R() < 0.12) dy = -rand(0.3, 1.2);
      if (k === 'high') dy = rand(1.7, 1.95);
      if (k === 'long') dy = rand(-0.5, 0.15);
      if (k === 'drop') dy = -rand(1.8, 3.2);
      if (k === 'posts') dy = rand(-0.2, 0.85);
      if (k === 'plank') dy = rand(-0.1, 0.6);
      if (k === 'pad' || k === 'mover' || k === 'lift') dy = rand(-0.2, 0.6);
      if (k === 'climb') dy = rand(2.3, 2.85);
      if (k === 'zigzag') dy = rand(0.4, 1.3);
      if (k === 'spiral') dy = rand(1.2, 1.75);
      if (type === 'crane') dy = rand(0.2, 0.8);
      dy = Math.min(dy, k === 'climb' ? 2.85 : 1.95);
      if (afterPad) dy = rand(2.6, 3.4);
      const maxGap = clamp(4.3 - 1.05 * Math.max(dy, 0), 1.3, 4.6);
      let gap = maxGap * (lerp(0.38, 0.8, t) + R() * 0.12);
      if (k === 'high') gap = maxGap * rand(0.78, 0.95);
      if (k === 'long') gap = (dy <= 0 ? 4.6 : maxGap) * rand(0.86, 0.95);
      if (k === 'drop') gap = rand(3.6, 4.7);
      if (k === 'posts') gap = rand(1.5, 2.6) * (1 + t * 0.2);
      if (k === 'plank') gap = rand(1.2, 2.3);
      if (k === 'pad' || k === 'mover' || k === 'lift') gap = rand(1.3, 2.4);
      if (k === 'climb') gap = rand(0.65, 1.2);
      if (k === 'zigzag') gap = rand(1.4, 2.4);
      if (k === 'spiral') gap = rand(1.0, 1.8);
      if (afterPad) gap = rand(1.0, 1.8);
      const nt = top + dy;
      const p = { type, top: nt, yaw: h, zone, kind: k, style, gate };
      const dx = Math.sin(h), dz = Math.cos(h);
      let cand;
      if (type === 'crane') {
        p.J = rand(12, 18);
        p.mx = exit.x + dx * (gap + 1.5); p.mz = exit.z + dz * (gap + 1.5);
        p.jibYaw = h + (R() < 0.5 ? 1 : -1) * Math.PI / 2 * rand(0.75, 1);
        const s = Math.sin(p.jibYaw), c = Math.cos(p.jibYaw);
        p.cx = p.mx; p.cz = p.mz; p.yaw = p.jibYaw; p.W = 3; p.L = 3;
        p.exit = { x: p.mx + s * (1.5 + p.J), z: p.mz + c * (1.5 + p.J) };
        p.exitYaw = p.jibYaw;
        cand = [
          { ...rectOf(p, 0, 0, 1.5, 1.5, nt, DEEP) },
          { cx: p.mx + s * (1.5 + p.J / 2), cz: p.mz + c * (1.5 + p.J / 2), hw: 0.6, hl: p.J / 2, yaw: p.jibYaw, top: nt, bottom: nt - 2.2 },
          { cx: p.mx - s * 5, cz: p.mz - c * 5, hw: 1, hl: 4, yaw: p.jibYaw, top: nt + 3.5, bottom: nt + 1.6, air: true },
        ];
      } else if (type === 'mover' || type === 'lift') {
        p.W = p.L = 2.8;
        const ax = exit.x + dx * (gap + 1.4), az = exit.z + dz * (gap + 1.4);
        p.A = { x: ax, y: nt, z: az };
        p.cx = ax; p.cz = az;
        if (type === 'mover') {
          const my = h + rand(-0.6, 0.6), travel = rand(4.5, 7.5);
          p.B = { x: ax + Math.sin(my) * travel, y: nt, z: az + Math.cos(my) * travel };
          p.exit = { x: p.B.x + Math.sin(my) * 1.4, z: p.B.z + Math.cos(my) * 1.4 };
          p.exitYaw = my;
          cand = [{ cx: (ax + p.B.x) / 2, cz: (az + p.B.z) / 2, hw: 1.5, hl: travel / 2 + 1.5, yaw: my, top: nt + 0.1, bottom: nt - 1 }];
        } else {
          const rise = rand(3.5, 5.5);
          p.B = { x: ax, y: nt + rise, z: az };
          p.exitTop = nt + rise;
          p.exit = { x: ax + dx * 1.4, z: az + dz * 1.4 };
          p.exitYaw = h;
          const s = Math.sin(h), co = Math.cos(h);
          cand = [
            { ...rectOf(p, 0, 0, 1.5, 1.5, nt + rise + 0.1, nt - 0.8) },
            { cx: ax + co * 1.95, cz: az - s * 1.95, hw: 0.3, hl: 0.7, yaw: h, top: nt + rise + 2.5, bottom: DEEP },
          ];
        }
      } else {
        if (type === 'rooftop') { p.W = rand(5, 9); p.L = rand(5, 9); }
        else if (type === 'container') { p.W = 2.44; p.L = 6.06; p.color = COLORS[Math.floor(R() * COLORS.length)]; }
        else if (type === 'beam') { p.W = lerp(0.75, 0.5, t); p.L = rand(5, 9); p.color = BEAMC[Math.floor(R() * BEAMC.length)]; }
        else if (type === 'pipe') { p.W = rand(0.7, 1.0) * lerp(1.1, 0.85, t); p.L = rand(6, 10); p.color = [0x5f7d6a, 0x7d8590, 0x4f6a8a][Math.floor(R() * 3)]; }
        else if (type === 'slab') { p.W = lerp(3.2, 1.5, t) * rand(0.9, 1.15); p.L = p.W * rand(1, 1.5); }
        else if (type === 'post') {
          p.W = p.L = lerp(1.25, 0.85, t) * rand(0.95, 1.1);
          if (style === 1) { p.W = p.L = k === 'posts' || k === 'zigzag' || k === 'spiral' ? rand(1.2, 1.5) : rand(1.7, 2.4); p.colH = rand(9, 16); }
          if (style === 2) { p.W = p.L = k === 'posts' || k === 'zigzag' || k === 'spiral' ? rand(0.95, 1.25) : rand(1.3, 1.8); p.colH = rand(5, 9); }
        }
        else if (type === 'tank') { p.W = p.L = rand(3.4, 5); p.colH = rand(6, 10); }
        else if (type === 'catwalk') { p.W = 1.1; p.L = rand(5, 9); p.hurdle = p.L > 6 && R() < 0.55; }
        else if (type === 'island') { p.W = p.L = rand(3.6, 7) * lerp(1, 0.75, clamp((top - 170) / 80, 0, 1)); p.depth = rand(3, 6); }
        else if (type === 'pad') { p.W = p.L = 2.4; }
        else if (type === 'plank') { p.W = lerp(1.3, 1.0, t); p.L = rand(2.4, 3.0); }
        else { p.W = rand(2.2, 3.4); p.L = rand(3, 5); }
        // schmale Teile in Laufrichtung, breite dürfen leicht verdreht sein
        if (p.W > 2 && type !== 'pad' && R() < 0.3) p.yaw += rand(-0.4, 0.4);
        if (gate) { p.W = p.L = type === 'island' ? 9 : 10; p.depth = 7; }
        if (k === 'zigzag') p.yaw = run.base;
        if (style === 1 && type === 'beam') p.color = 0xffffff;
        p.cx = exit.x + dx * (gap + p.L / 2); p.cz = exit.z + dz * (gap + p.L / 2);
        const deep = type === 'rooftop' || (type === 'post' && style === 0);
        const th = { rooftop: 0, post: (p.colH || 0) + (style === 1 ? 3.5 : 2.5), container: 2.6, beam: 0.46, pipe: p.W, slab: style === 2 ? 2.2 : 0.6, scaffold: 5.2, pad: 6.8, plank: style === 2 ? 1.2 : 0.25, tank: (p.colH || 8) + 10, catwalk: 0.7, island: (p.depth || 4) + 0.5 }[type];
        cand = [{ ...rectOf(p, 0, 0, p.W / 2, p.L / 2, nt, deep ? DEEP : nt - th) }];
        p.exit = { x: p.cx + Math.sin(p.yaw) * p.L / 2, z: p.cz + Math.cos(p.yaw) * p.L / 2 };
        p.exitYaw = p.yaw;
      }
      // Sprungbahn zwischen den Teilen freihalten (beim Kissen: hoher Flugraum)
      const tx = type === 'mover' || type === 'lift' ? p.A.x : cand[0].cx, tz = type === 'mover' || type === 'lift' ? p.A.z : cand[0].cz;
      const ex = (exit.x + tx) / 2, ez = (exit.z + tz) / 2;
      const air = { cx: ex, cz: ez, hw: 0.9, hl: Math.hypot(tx - exit.x, tz - exit.z) / 2, yaw: h, top: Math.max(top, nt) + (afterPad ? 5.2 : 2.8), bottom: Math.min(top, nt) - 0.6, air: true };
      const list = [...cand, air];
      if (type === 'pad') list.push({ ...rectOf(p, 0, 0, 1.4, 1.4, nt + 5.2, nt, 0), air: true });
      if (!free(list, pieces.length)) continue;
      list.forEach((c) => (c.skip = pieces.length));
      reg(list);
      p.saved = { top, exit, heading, prev, run: run && { ...run }, lastKind, afterPad, levelNow };
      pieces.push(p);
      if (k === 'zigzag') run.sign = -run.sign;
      if (gate) levelNow = style;
      prev = p; top = p.exitTop ?? nt; exit = p.exit; heading = p.exitYaw; ok = true;
      afterPad = type === 'pad';
      lastKind = k;
      if (run) { if (k === run.kind) run.left--; else run = null; }
    }
    if (!ok) { // Sackgasse: die letzten Teile wieder wegnehmen und neu planen
      run = null; backs++;
      const n = Math.min(pieces.length - 1, 1 + Math.floor(R() * 3) + (backs > 200 ? 3 : 0));
      for (let i = 0; i < n; i++) {
        const last = pieces.pop(), idx = pieces.length;
        for (let j = rects.length - 1; j >= 0; j--) if (rects[j].skip === idx) rects.splice(j, 1);
        ({ top, exit, heading, prev, lastKind, afterPad, levelNow } = last.saved);
        run = last.saved.run;
      }
      heading += rand(-0.6, 0.6);
    }
  }

  for (const p of pieces) if (p !== start) { B[p.type](p); delete p.saved; }

  // ---------------------------------------------------------- Gipfel
  const gx = exit.x + Math.sin(heading) * 4.6, gz = exit.z + Math.cos(heading) * 4.6, gt = top + 0.8;
  const goal = { type: 'goal', cx: gx, cz: gz, top: gt, yaw: heading, W: 6, L: 6 };
  batch.add('marble', box(6, 0.5, 6, { tile: 2, x: gx, y: gt - 0.25, z: gz, ry: heading, color: 0xf6f0e6 }), gt);
  batch.add('rock', custom(rockGeo(3.6, 5, R), { tile: 2.5, x: gx, y: gt - 0.5 - 0.43, z: gz, color: 0xc0b0a8 }), gt);
  // kleiner Tempel: vier Säulen mit goldenem Ring
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const s2 = Math.sin(heading), c2 = Math.cos(heading), x = gx + a * 2.5 * c2 + b * 2.5 * s2, z = gz - a * 2.5 * s2 + b * 2.5 * c2;
    batch.add('marble', cyl(0.28, 3.4, { tile: 1.5, seg: 14, x, y: gt + 1.7, z, color: 0xf2ece2 }), gt);
    batch.add('glow', box(0.7, 0.18, 0.7, { x, y: gt + 3.45, z, color: 0xffc040 }), gt);
    collider(RAPIER.ColliderDesc.cylinder(1.7, 0.28), x, gt + 1.7, z);
  }
  cuboid(3, 0.25, 3, gx, gt - 0.25, gz, heading);
  batch.add('paint', cyl(0.09, 14, { seg: 8, x: gx, y: gt + 7, z: gz, color: 0xdddddd }), gt);
  batch.add('glow', box(0.35, 0.35, 0.35, { x: gx, y: gt + 14.2, z: gz, color: 0xff3a2a }), gt);
  pieces.push(goal);
  extra.push(flag(gx, gt, gz));

  const draws = batch.build(mats, group);
  extra.forEach((m) => group.add(m));
  // Bewegliche Teile: Position zur Zeit t (Sekunden) setzen, Bröckelbretter zurücksetzen
  const ease = (x) => x * x * (3 - 2 * x);
  function moverU(d, time) {
    const q = (((time / d.T + d.ph) % 1) + 1) % 1 * d.T;
    if (q < d.wait) return 0;
    if (q < d.wait + d.move) return ease((q - d.wait) / d.move);
    if (q < 2 * d.wait + d.move) return 1;
    return 1 - ease((q - 2 * d.wait - d.move) / d.move);
  }
  function placeMover(d, u, dt) {
    const x = d.A.x + (d.B.x - d.A.x) * u, y = d.A.y + (d.B.y - d.A.y) * u, z = d.A.z + (d.B.z - d.A.z) * u;
    d.delta = { x: x - d.cur.x, y: y - d.cur.y, z: z - d.cur.z };
    d.vel = dt > 0 ? { x: d.delta.x / dt, y: d.delta.y / dt, z: d.delta.z / dt } : { x: 0, y: 0, z: 0 };
    d.cur = { x, y, z };
    d.body.setNextKinematicTranslation(d.cur);
    d.g.position.set(x, y, z);
  }
  const api = {
    update(time, dt) { for (const d of dyn) if (d.kind === 'mover') placeMover(d, moverU(d, time), dt); },
    // für Tests: Plattform fest an Punkt A (u=0) oder B (u=1)
    pose(d, u) { placeMover(d, u, 0); d.body.setTranslation(d.cur, true); d.delta = { x: 0, y: 0, z: 0 }; d.vel = { x: 0, y: 0, z: 0 }; },
    reset() { for (const d of dyn) if (d.kind === 'plank') { d.t = -1; d.vy = 0; d.g.position.copy(d.home); d.g.rotation.x = d.g.rotation.z = 0; d.g.visible = true; d.c.setEnabled(true); } },
    // Bröckelbretter: wackeln, fallen, kommen wieder
    planks(dt, standing) {
      for (const d of dyn) {
        if (d.kind !== 'plank') continue;
        if (d.t < 0) { if (standing === d) d.t = 0; continue; }
        d.t += dt;
        if (d.t < 0.75) { const w = d.t * 0.06; d.g.position.set(d.home.x + (Math.random() - 0.5) * w, d.home.y + (Math.random() - 0.5) * w, d.home.z + (Math.random() - 0.5) * w); }
        else if (d.t < 3.6) {
          if (d.c.isEnabled()) d.c.setEnabled(false);
          d.vy -= 22 * dt; d.g.position.y += d.vy * dt; d.g.rotation.x += dt * 0.8; d.g.rotation.z += dt * 0.5;
          if (d.t > 2.5) d.g.visible = false;
        } else { d.t = -1; d.vy = 0; d.g.position.copy(d.home); d.g.rotation.x = d.g.rotation.z = 0; d.g.visible = true; d.c.setEnabled(true); }
      }
    },
  };
  return { group, pieces, goal, spawn: new THREE.Vector3(2, 0.95, -3), draws, height: gt, dyn, byHandle, smoke, ...api };
}

// Hinweisschild (Text auf Canvas)
function sign(lines, x, y, z, ry) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2733'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#ffcf3a'; g.lineWidth = 12; g.strokeRect(6, 6, 500, 244);
  g.fillStyle = '#fff'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center';
  lines.forEach((l, i) => g.fillText(l, 256, 112 + i * 64 - (lines.length - 2) * 32));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const grp = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }));
  board.position.y = 0.6;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.3, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.8 }));
  back.position.set(0, 0.6, -0.04);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.7, roughness: 0.4 }));
  pole.position.y = -0.6;
  [board, back, pole].forEach((m) => { m.castShadow = true; grp.add(m); });
  grp.position.set(x, y - 0.7, z);
  grp.rotation.y = ry;
  return grp;
}

// Gipfelfahne (weht leicht – wird in main animiert)
function flag(x, y, z) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#ff4f3a'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#fff'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('GIPFEL', 128, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(2.4, 1.5, 16, 4);
  geo.translate(1.2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 }));
  m.position.set(x + 0.09, y + 12.6, z);
  m.castShadow = true;
  m.userData.flag = geo.attributes.position.array.slice();
  m.name = 'flag';
  return m;
}

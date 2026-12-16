// SKY CLIMB – der Parcours: wird mit festem Startwert erzeugt, damit er immer gleich ist.
// Jedes Teil hat eine begehbare Oberseite; der Abstand zum nächsten Teil wird so gewählt,
// dass der Sprung mit Lauf-Anlauf (und ggf. gehaltener Sprungtaste) schaffbar ist.
import * as THREE from 'three';
import { rng, box, cyl, Batcher } from './geo.js';

export const ZONES = [
  { from: -999, name: 'Die Baustelle', sub: 'Lerne laufen und springen' },
  { from: 35, name: 'Über den Dächern', sub: 'Von Dach zu Dach' },
  { from: 110, name: 'Die Kräne', sub: 'Balancieren in luftiger Höhe' },
  { from: 180, name: 'Über den Wolken', sub: 'Jetzt wird es eng' },
  { from: 248, name: 'Der Gipfel', sub: 'Fast geschafft!' },
];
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

  const quat = (rx, ry, rz) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); return { x: q.x, y: q.y, z: q.z, w: q.w }; };
  const collider = (desc, x, y, z, ry = 0, rx = 0) => { desc.setTranslation(x, y, z).setRotation(quat(rx, ry, 0)).setFriction(0.9); return world.createCollider(desc); };
  const cuboid = (hx, hy, hz, x, y, z, ry) => collider(RAPIER.ColliderDesc.cuboid(hx, hy, hz), x, y, z, ry);
  const L2W = (p, lx, lz) => { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [p.cx + lx * c + lz * s, p.cz - lx * s + lz * c]; };

  function free(cands, owner) {
    for (const c of cands) for (const r of rects) {
      if (r.skip === owner - 1) {
        // Absprung-Teil: Sprungbahn darf man teilen, aber nichts darf hineinragen oder den Kopfraum darüber blockieren
        if (!c.air && !r.air && overlap2d(c, r, 0.05) && (ivl(c.bottom, c.top, r.bottom, r.top + 3.2) || ivl(c.top, c.top + 3.2, r.bottom, r.top))) return false;
        continue;
      }
      if (!overlap2d(c, r, 0.7)) continue;
      // Teile dürfen nicht ineinander stecken und nicht in den Freiraum über einer Lauffläche oder einer Sprungbahn ragen
      if (ivl(c.bottom, c.top, r.bottom, r.top + (r.air ? 0 : 3.2)) || (!c.air && ivl(c.top, c.top + 3.2, r.bottom, r.top))) return false;
    }
    return true;
  }
  const reg = (list) => rects.push(...list);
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
      const c = p.color;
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

  // ---------------------------------------------------------- Weg nach oben
  let heading = 0, exit = { x: 0, z: 8 }, top = 0, prev = start, guard = 0;
  const COLORS = [0xb8442f, 0x2f6fb8, 0x2f9a5a, 0xd88a2a, 0x7a3fa0, 0xc9c2b4];
  const BEAMC = [0xa8432a, 0xd8a21f, 0x3b5f8a, 0x5a5f66];

  while (top < GOAL_HEIGHT && guard++ < 600) {
    const t = clamp(top / GOAL_HEIGHT, 0, 1);
    const zone = ZONES.reduce((z, x, i) => (top >= x.from ? i : z), 0);
    let ok = false;
    for (let tryN = 0; tryN < 30 && !ok; tryN++) {
      const relax = tryN / 30;
      let type = pick([
        [['scaffold', 3], ['container', 3], ['slab', 2]],
        [['rooftop', 5], ['pipe', 2], ['container', 1], ['scaffold', 1]],
        [['crane', 2], ['beam', 3], ['container', 2], ['pipe', 1]],
        [['beam', 3], ['pipe', 2], ['slab', 2]],
        [['beam', 2], ['slab', 2]],
      ][zone]);
      if (prev.type === 'crane' && type === 'crane') type = 'beam';
      if (tryN > 20 && (type === 'rooftop' || type === 'crane')) type = 'slab';
      // Richtung: leicht drehen, aber in der Nähe der Mitte bleiben
      let h = heading + rand(-0.8, 0.8) * (1 - relax * 0.3) + (tryN > 10 ? (R() < 0.5 ? 1 : -1) * relax * 2.5 : 0);
      const dist = Math.hypot(exit.x, exit.z);
      if (dist > 50) { const toC = Math.atan2(-exit.x, -exit.z); let d = toC - h; d = Math.atan2(Math.sin(d), Math.cos(d)); h += d * clamp((dist - 50) / 12, 0, 0.9); }
      // Höhe und Abstand (schaffbar!)
      let dy = lerp(0.4, 1.0, t) + R() * lerp(0.6, 0.95, t);
      if (t > 0.15 && R() < 0.12) dy = -rand(0.3, 1.2);
      if (type === 'crane') dy = rand(0.2, 0.8);
      dy = Math.min(dy, 1.95);
      const maxGap = clamp(4.3 - 1.05 * Math.max(dy, 0), 1.3, 4.6);
      const gap = maxGap * (lerp(0.38, 0.8, t) + R() * 0.12);
      const nt = top + dy;
      const p = { type, top: nt, yaw: h, zone };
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
      } else {
        if (type === 'rooftop') { p.W = rand(5, 9); p.L = rand(5, 9); }
        else if (type === 'container') { p.W = 2.44; p.L = 6.06; p.color = COLORS[Math.floor(R() * COLORS.length)]; }
        else if (type === 'beam') { p.W = lerp(0.75, 0.5, t); p.L = rand(5, 9); p.color = BEAMC[Math.floor(R() * BEAMC.length)]; }
        else if (type === 'pipe') { p.W = rand(0.7, 1.0) * lerp(1.1, 0.85, t); p.L = rand(6, 10); p.color = [0x5f7d6a, 0x7d8590, 0x4f6a8a][Math.floor(R() * 3)]; }
        else if (type === 'slab') { p.W = lerp(3.2, 1.5, t) * rand(0.9, 1.15); p.L = p.W * rand(1, 1.5); }
        else { p.W = rand(2.2, 3.4); p.L = rand(3, 5); }
        // schmale Teile in Laufrichtung, breite dürfen leicht verdreht sein
        if (p.W > 2 && R() < 0.3) p.yaw += rand(-0.4, 0.4);
        p.cx = exit.x + dx * (gap + p.L / 2); p.cz = exit.z + dz * (gap + p.L / 2);
        const deep = type === 'rooftop';
        const th = { rooftop: 0, container: 2.6, beam: 0.46, pipe: p.W, slab: 0.6, scaffold: 5.2 }[type];
        cand = [{ ...rectOf(p, 0, 0, p.W / 2, p.L / 2, nt, deep ? DEEP : nt - th) }];
        p.exit = { x: p.cx + Math.sin(p.yaw) * p.L / 2, z: p.cz + Math.cos(p.yaw) * p.L / 2 };
        p.exitYaw = p.yaw;
      }
      // Sprungbahn zwischen den Teilen freihalten
      const ex = (exit.x + cand[0].cx) / 2, ez = (exit.z + cand[0].cz) / 2;
      const air = { cx: ex, cz: ez, hw: 0.9, hl: Math.hypot(cand[0].cx - exit.x, cand[0].cz - exit.z) / 2, yaw: h, top: Math.max(top, nt) + 2.8, bottom: Math.min(top, nt) - 0.6, air: true };
      if (!free([...cand, air], pieces.length)) continue;
      [...cand, air].forEach((c) => (c.skip = pieces.length));
      reg([...cand, air]);
      B[type](p);
      pieces.push(p);
      prev = p; top = nt; exit = p.exit; heading = p.exitYaw; ok = true;
    }
    if (!ok) heading += 1.3; // sehr selten: kein Platz gefunden → in eine andere Richtung weiterbauen (nie höher, sonst unschaffbar)
  }

  // ---------------------------------------------------------- Gipfel
  const gx = exit.x + Math.sin(heading) * 4.6, gz = exit.z + Math.cos(heading) * 4.6, gt = top + 0.8;
  const goal = { type: 'goal', cx: gx, cz: gz, top: gt, yaw: heading, W: 6, L: 6 };
  batch.add('plate', box(6, 0.5, 6, { tile: 2, x: gx, y: gt - 0.25, z: gz, ry: heading, color: 0xe8e8e8 }), gt);
  cuboid(3, 0.25, 3, gx, gt - 0.25, gz, heading);
  batch.add('paint', cyl(0.09, 14, { seg: 8, x: gx, y: gt + 7, z: gz, color: 0xdddddd }), gt);
  batch.add('glow', box(0.35, 0.35, 0.35, { x: gx, y: gt + 14.2, z: gz, color: 0xff3a2a }), gt);
  pieces.push(goal);
  extra.push(flag(gx, gt, gz));

  const draws = batch.build(mats, group);
  extra.forEach((m) => group.add(m));
  return { group, pieces, goal, spawn: new THREE.Vector3(2, 0.95, -3), draws, height: gt };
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

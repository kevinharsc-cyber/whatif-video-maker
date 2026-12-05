// Ein Run: Level-Aufbau (Korridor oder Boss-Arena), freie Joystick-Bewegung, Fällen/Abbauen, Tiere, Gefahren, Herzen, Ziel
import * as THREE from 'three';
import * as M from './models.js';
import { NODES, RES, UPGRADES, BASE_SPEED, MAX_HEARTS, ARTIFACTS } from './data.js';
import { SFX } from './audio.js';
import { makeNode, makeLoot, makeHeart, makeArtifact, isCached } from './props.js';
import { Animal } from './creatures.js';
import { Mud, Stream, Chasm, Boulder, Wall, Trap, Energy, BrokenBridge } from './hazards.js';
import { LOST, CARGO, SIDES, makeLost, makeCargo, makeChest } from './objectives.js';
import { BOSSES } from './boss.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LANES = [-6, -4, -2, 0, 2, 4, 6];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const pathX = (z) => Math.sin(z * 0.045) * 2.2 + Math.sin(z * 0.11 + 1) * 0.8;
const RES_NODE = { wood: 'small', hardwood: 'hard', ancient: 'ancient', stone: 'stone', copper: 'copper', metal: 'metal', rcrystal: 'rcrystal', mcrystal: 'mcrystal', plant: 'plant', parts: 'parts' };
const ART_BY_LEVEL = { 21: 'amulet', 22: 'mask', 23: 'compass', 25: 'horn', 28: 'key', 29: 'idol' };
const LOOK = {
  valley: { gA: '#6fbf48', gB: '#4f9a36', bank: '#3f8a32', dirt: '#d9b679', dirt2: '#c79c5e', tint: '#ffffff' },
  river: { gA: '#79c25a', gB: '#4e9440', bank: '#3c7f3a', dirt: '#cdb58a', dirt2: '#a8916a', tint: '#e8fff0' },
  ancient: { gA: '#4f8f5a', gB: '#33684a', bank: '#2b5a40', dirt: '#9b9080', dirt2: '#7d7466', tint: '#a8d0bc' },
};
const stumpCache = {};
const fadeCache = new Map();
const fadeOf = (m) => { let f = fadeCache.get(m); if (!f) { f = m.clone(); f.transparent = true; f.opacity = 0.16; f.depthWrite = false; fadeCache.set(m, f); } return f; };
let instCache = null;
const inst = () => instCache || (instCache = { bush: M.bushGeo(5), pine: M.pineTreeGeo(10), round: M.smallTreeGeo(1), giant: M.giantTreeGeo(21), tuft: M.grassTuftGeo(), flower: M.flowerGeo(), rock: M.rockGeo(5) });

export class Level {
  constructor(scene, game, def, seed) {
    this.scene = scene; this.game = game; this.def = def; this.L = def.length; this.isBoss = !!def.boss;
    this.HALF = this.isBoss ? 12 : 7.5; this.look = def.sec;
    this.g = new THREE.Group(); scene.add(this.g); this.R = M.rng(seed);
    this.nodes = []; this.obst = []; this.items = []; this.animals = []; this.hazards = []; this.cols = []; this.pits = []; this.strips = []; this.rays = [];
    // Run-Zustand
    this.elapsed = 0; this.hearts = MAX_HEARTS; this.coinsPicked = 0; this.coinsLost = 0; this.coinsEarned = 0; this.crystals = 0; this.giants = 0; this.felled = 0;
    this.gathered = {}; this.found = 0; this.hits = 0; this.foxN = 0; this.repaired = false; this.chestFound = false; this.carrying = null; this.artifacts = []; this.vel = V(); this.pitT = 0; this.heartSpawn = 12; this.holdT = 0; this.started = false; this.ended = false; this.reached = false;
    this.fullWarn = 0; this.hardWarn = 0; this.lastPos = V(); this.heroMax = BASE_SPEED * UPGRADES.speed.value(game.state.up.speed);
    if (this.isBoss) this.buildArena(); else this.buildCorridor();
    this.buildCommon();
    this.start = this.isBoss ? { x: 0, z: -8 } : { x: 0, z: 0 };
  }
  add(o, x, y, z) { o.position.set(x, y, z); this.g.add(o); return o; }
  // Bodenhöhe (Böschungen am Rand, Senken für Fluss/Abgrund)
  heightAt(x, z) {
    const ax = Math.abs(x), H = this.HALF;
    let h = this.isBoss ? smooth(21, 30, Math.hypot(x, z)) * 3 : smooth(H + 1.1, H + 7, ax) * 3.2 + smooth(H + 7, H + 18, ax) * 3;
    for (const p of this.pits) if (z > p.z0 - 0.05 && z < p.z1 + 0.05) h -= p.depth;
    return h;
  }
  inStrip(z, m = 2.5) { for (const s of this.strips) if (z > s.z0 - m && z < s.z1 + m) return true; return false; }

  // =================================================================== Korridor-Level
  buildCorridor() {
    const R = this.R, L = this.L, def = this.def, o = def.obst, H = this.HALF, look = this.look;
    // ---------- Streifen-Gefahren planen (gleichmäßig verteilt)
    const list = [];
    for (const k of ['stream', 'bridge', 'platforms', 'gap', 'boulder', 'wall', 'energy']) for (let i = 0; i < (o[k] || 0); i++) list.push(k);
    list.sort(() => R() - 0.5);
    const fix = def.tasks.find((t) => t.t === 'repair'); if (fix) list.splice(Math.ceil(list.length / 2), 0, 'repair'); // kaputte Brücke in der Levelmitte
    const span = L - 44;
    list.forEach((k, i) => {
      const zc = 26 + ((i + 0.5) / list.length) * span + (R() - 0.5) * (span / list.length) * 0.4;
      const len = k === 'stream' ? 3.6 + R() * 1.4 : k === 'gap' ? 2.3 : k === 'platforms' ? 6.6 : k === 'bridge' || k === 'repair' ? 5.2 : 1.6;
      const z0 = zc - len / 2, z1 = zc + len / 2; this.strips.push({ k, z0, z1, zc, len });
      if (k === 'stream') this.pits.push({ z0, z1, depth: 0.4 });
      if (k === 'bridge' || k === 'platforms' || k === 'gap' || k === 'repair') this.pits.push({ z0, z1, depth: look !== 'ancient' && (look === 'river' || k === 'repair') ? 2.2 : 4 });
    });
    this.buildGround();
    for (const s of this.strips) {
      let hz;
      if (s.k === 'stream') hz = new Stream(this, s.zc, s.len, R() < 0.5 ? -1 : 1);
      else if (s.k === 'repair') hz = new BrokenBridge(this, s.z0, look === 'ancient' ? 'ancient' : 'river', fix.n);
      else if (s.k === 'bridge' || s.k === 'platforms' || s.k === 'gap') hz = new Chasm(this, s.z0, s.k, look === 'river' ? 'river' : 'ancient');
      else if (s.k === 'boulder') hz = new Boulder(this, s.zc);
      else if (s.k === 'wall') hz = new Wall(this, s.zc);
      else hz = new Energy(this, s.zc);
      hz.type = s.k; this.hazards.push(hz);
    }
    // ---------- Reihen mit Bäumen, Felsen, Dornen
    const rows = []; const step = 6.6 / def.rows;
    for (let z = 14; z < L - 9; z += step * (0.85 + R() * 0.3)) if (!this.inStrip(z, 2.2)) rows.push({ z, kind: 'tree' });
    const pickRow = (pred = () => true) => { for (let i = 0; i < 60; i++) { const r = rows[Math.floor(R() * rows.length)]; if (r && r.kind === 'tree' && pred(r)) return r; } return null; };
    for (let i = 0; i < (def.giants || 0); i++) { const r = pickRow((r) => r.z > 25); if (r) r.kind = 'giant'; }
    for (let i = 0; i < (o.log || 0); i++) { const r = pickRow((r) => r.z > 22); if (r) r.kind = 'log'; }
    for (let i = 0; i < (o.rock || 0); i++) { const r = pickRow(); if (r) r.rock = (r.rock || 0) + 1; }
    for (let i = 0; i < (o.thorn || 0); i++) { const r = pickRow((r) => r.z > 18); if (r) r.thorn = (r.thorn || 0) + 1; }
    const extra = []; for (const k in def.nodes || {}) for (let i = 0; i < def.nodes[k]; i++) extra.push(k);
    for (const k of extra) { const r = pickRow((r) => r.z > 16); if (r) (r.res = r.res || []).push(k); }
    const mixPick = () => { let a = R(), acc = 0; for (const k in def.mix) { acc += def.mix[k]; if (a <= acc) return k; } return Object.keys(def.mix)[0] || 'small'; };
    for (const row of rows) {
      if (row.kind === 'giant') { const side = R() < 0.5 ? -1 : 1; this.addNode('giant', side * (3 + R() * 1.5), row.z); continue; }
      if (row.kind === 'log') { const side = R() < 0.5 ? -1 : 1, ln = 7 + R() * 1.5; this.addLog(side * (H - ln / 2 + 0.4), row.z, ln); continue; }
      const lanes = LANES.slice().sort(() => R() - 0.5); let li = 0;
      for (let k = 0; k < (row.thorn || 0) && li < 6; k++) this.addObst('thorn', lanes[li++] + (R() - 0.5) * 0.6, row.z + (R() - 0.5));
      for (let k = 0; k < (row.rock || 0) && li < 6; k++) this.addObst('rock', lanes[li++] + (R() - 0.5) * 0.6, row.z + (R() - 0.5));
      for (const k of row.res || []) if (li < 6) this.addNode(k, lanes[li++] + (R() - 0.5) * 0.5, row.z + (R() - 0.5));
      const nt = Math.max(0, Math.min(6 - li, 1 + Math.floor(R() * 3)));
      for (let k = 0; k < nt; k++) this.addNode(mixPick(), lanes[li++] + (R() - 0.5) * 0.7, row.z + (R() - 0.5) * 1.2);
    }
    // ---------- genug Rohstoffe für die Aufgaben sicherstellen (2.2-fach)
    const avail = (res) => this.nodes.reduce((s, n) => s + (n.def.res === res ? n.def.amt : 0), 0);
    for (const t of def.tasks) {
      const res = t.t === 'wood' ? 'wood' : t.t === 'res' ? t.r : null; if (!res) continue;
      let total = avail(res), guard = 0;
      while (total < t.n * 2.2 && guard++ < 120) { const kind = res === 'wood' ? (def.mix.pine ? 'pine' : 'small') : RES_NODE[res]; const p = this.freeSpot(1.6); if (p) { this.addNode(kind, p.x, p.z); total += NODES[kind].amt; } }
    }
    // ---------- Schlamm & Fallen (Punkt-Gefahren)
    for (let i = 0; i < (o.mud || 0); i++) { const p = this.freeSpot(2.2); if (p) this.hazards.push(new Mud(this, p.x, p.z, 1.6 + R() * 0.8)); }
    for (let i = 0; i < (o.trap || 0); i++) { const p = this.freeSpot(1.4); if (p) { this.hazards.push(new Trap(this, p.x, p.z)); this.cols.push({ x: p.x, z: p.z, r: 0, ghost: true, trap: true }); } }
    // ---------- Tiere
    const an = def.animals || {};
    for (let i = 0; i < (an.bear || 0); i++) {
      for (let tries = 0; tries < 40; tries++) {
        const side = R() < 0.5 ? -1 : 1, z = 30 + ((i + 0.5) / an.bear) * (L - 60) + (R() - 0.5) * 10, tx = side * (H - 1.6);
        if (this.inStrip(z, 6) || !this.free(tx, z, 2.6) || !this.free(side * (H - 3.6), z, 1.6)) continue;
        this.addNode('honey', tx, z); this.animals.push(new Animal(this, 'bear', side * (H - 3.4), z, { yaw: -side * Math.PI / 2 })); break;
      }
    }
    for (let i = 0; i < (an.boar || 0); i++) { const p = this.freeSpot(1.6, 30 + ((i + 0.5) / an.boar) * (L - 60) - 10, 20); if (p) this.animals.push(new Animal(this, 'boar', p.x, p.z, { yaw: Math.PI })); }
    for (let i = 0; i < (an.fox || 0); i++) { const side = R() < 0.5 ? -1 : 1, z = 25 + ((i + 0.5) / an.fox) * (L - 55); this.animals.push(new Animal(this, 'fox', side * (H + 1.2), z, { yaw: -side * Math.PI / 2 })); }
    const deco = look === 'valley' ? [5, 5] : look === 'river' ? [3, 5] : [1, 3];
    for (let i = 0; i < deco[0]; i++) { const p = this.freeSpot(1.2); if (p) this.animals.push(new Animal(this, 'rabbit', p.x, p.z, { yaw: R() * 6 })); }
    for (let i = 0; i < deco[1]; i++) { const p = this.freeSpot(1.0); if (p) this.animals.push(new Animal(this, 'bird', p.x, p.z, { yaw: R() * 6 })); }
    // ---------- Münzen, Kristalle, Herzen, Artefakte
    for (let i = 0; i < def.coinRows; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = LANES[Math.floor(R() * 7)], z0 = 10 + R() * (L - 24); let ok = true;
        for (let k = 0; k < 6; k++) if (!this.free(x, z0 + k * 1.3, 1.1) || this.inStrip(z0 + k * 1.3, 1)) { ok = false; break; }
        if (!ok) continue; for (let k = 0; k < 6; k++) this.addItem('coin', x, z0 + k * 1.3); break;
      }
    }
    for (let i = 0; i < def.crystals; i++) for (let tries = 0; tries < 40; tries++) { const x = (R() < 0.5 ? -1 : 1) * (H - 1.2 - R() * 0.8), z = 25 + R() * (L - 40); if (this.free(x, z, 1.4) && !this.inStrip(z, 1)) { this.addItem('crystal', x, z); break; } }
    for (let i = 0; i < (def.hearts || 0); i++) { const p = this.freeSpot(1.2, 40 + ((i + 0.5) / def.hearts) * (L - 60) - 10, 20); if (p) this.addItem('heart', p.x, p.z); }
    if (def.artifact) { const k = ART_BY_LEVEL[def.id] || 'amulet'; for (let tries = 0; tries < 60; tries++) { const x = (R() < 0.5 ? -1 : 1) * (H - 0.9), z = L * 0.45 + R() * L * 0.4; if (this.free(x, z, 1.4) && !this.inStrip(z, 2)) { this.addItem('artifact', x, z).key = k; break; } } }
    // ---------- Suche, Lieferung, Schatztruhe
    const find = def.tasks.find((t) => t.t === 'find');
    if (find) for (let i = 0; i < find.n; i++) for (let tries = 0; tries < 80; tries++) {
      const z = 22 + ((i + 0.5) / find.n) * (L - 44) + (R() - 0.5) * 14, x = (R() < 0.5 ? -1 : 1) * (H - 1.0 - R() * 2.5);
      if (this.free(x, z, 1.3) && !this.inStrip(z, 2)) { this.addItem('lost', x, z); break; }
    }
    if (def.tasks.some((t) => t.t === 'carry')) this.addItem('cargo', 1.6, 4.5);
    if ((def.side || []).includes('chest')) for (let tries = 0; tries < 80; tries++) { const x = (R() < 0.5 ? -1 : 1) * (H - 0.7), z = L * 0.3 + R() * L * 0.5; if (this.free(x, z, 1.2) && !this.inStrip(z, 2)) { this.addItem('chest', x, z); break; } }
    this.crystalTotal = this.items.filter((i) => i.kind === 'crystal').length;
    // ---------- Ziel & Startschild
    this.finish = this.add(M.makeFinish(), 0, 0, L); this.finish.scale.set(1.6, 1.2, 1);
    const sign = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8), M.mat('#6b4426')); post.position.y = 1.1; post.castShadow = true;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshStandardMaterial({ map: M.labelTexture([[`LEVEL ${def.id}`, 120, '#ffe08a']], { w: 512, h: 200, bg: '#4a2d16' }), transparent: true, side: THREE.DoubleSide }));
    board.position.set(0, 2.0, 0); board.rotation.y = Math.PI; sign.add(post, board); this.add(sign, -5.6, 0, 6); sign.rotation.y = -0.35;
    this.scenery();
  }
  buildGround() {
    const L = this.L, C = LOOK[this.look], len = L + 70, geo = new THREE.PlaneGeometry(56, len, 56, Math.round(len / 0.9)); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, len / 2 - 25);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), H = this.HALF;
    const dirt = new THREE.Color(C.dirt), dirt2 = new THREE.Color(C.dirt2), gA = new THREE.Color(C.gA), gB = new THREE.Color(C.gB), bank = new THREE.Color(C.bank), mudC = new THREE.Color('#6b5030');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), ax = Math.abs(x);
      p.setY(i, this.heightAt(x, z) + (ax > H + 1.1 ? M.n3(x * 0.3, 0, z * 0.3) * 0.5 * smooth(H + 1.1, H + 4, ax) : 0));
      const pd = Math.abs(x - pathX(z)), onPath = 1 - smooth(1.3, 2.6 + 0.5 * M.n3(z * 0.4, 1, x), pd);
      c.copy(gB).lerp(gA, 0.5 + 0.5 * M.n3(x * 0.35, 2, z * 0.35)); c.lerp(bank, smooth(H + 1.1, H + 3.5, ax) * 0.6);
      c.lerp(dirt2.clone().lerp(dirt, 0.5 + 0.5 * M.n3(x * 2, 3, z * 2)), onPath * 0.95);
      for (const q of this.pits) if (z > q.z0 - 0.6 && z < q.z1 + 0.6) c.lerp(mudC, 0.7);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; this.g.add(ground);
  }
  // Randbewuchs + Hintergrundwald (Instanzen – schnell auch auf dem iPhone)
  scenery() {
    const R = this.R, L = this.L, H = this.HALF, I = inst(), C = LOOK[this.look];
    const tint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: C.tint });
    const bush = new THREE.InstancedMesh(I.bush, tint, 300), pine = new THREE.InstancedMesh(I.pine, tint, 240), round = new THREE.InstancedMesh(this.look === 'ancient' ? I.giant : I.round, tint, 160);
    const tuft = new THREE.InstancedMesh(I.tuft, M.VC, 900), fl = new THREE.InstancedMesh(I.flower, M.VC, 220), rocks = new THREE.InstancedMesh(I.rock, M.VC, 60);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), v = V(), c = new THREE.Color(), e = new THREE.Euler();
    let nb = 0, np = 0, nr = 0, nt = 0, nf = 0, nk = 0;
    const put = (im, n, x, z, sc, yOff = 0) => { e.set(0, R() * 6, 0); q.setFromEuler(e); s.set(sc, sc * (0.85 + R() * 0.3), sc); v.set(x, this.heightAt(x, z) + yOff, z); mtx.compose(v, q, s); im.setMatrixAt(n, mtx); };
    for (let z = -20; z < L + 40; z += 1.3) for (const sd of [-1, 1]) { if (nb >= 300) break; const x = sd * (H + 0.9 + R() * 1.2); if (this.inStrip(z, 0.5)) continue; put(bush, nb++, x, z, 0.8 + R() * 0.6, -0.1); }
    const roundShare = this.look === 'ancient' ? 0.25 : 0.4, rScale = this.look === 'ancient' ? 0.45 : 1;
    for (let i = 0; i < 1400 && (np < 240 || nr < 160); i++) { const sd = R() < 0.5 ? -1 : 1, x = sd * (H + 2.4 + R() * 16), z = -25 + R() * (L + 70); const sc = 0.9 + R() * 0.7; if (R() > roundShare ? np < 240 : nr >= 160) { if (np < 240) put(pine, np++, x, z, sc, -0.2); } else if (this.look !== 'ancient' || Math.abs(x) > H + 6) put(round, nr++, x, z, sc * rScale, -0.2); }
    for (let i = 0; i < 50 && np < 240; i++) { const x = (R() - 0.5) * 34, z = L + 8 + R() * 25; if (Math.abs(x) < 4) continue; put(pine, np++, x, z, 1 + R() * 0.6); }
    if (this.look !== 'valley') for (let i = 0; i < 60; i++) { const sd = R() < 0.5 ? -1 : 1; put(rocks, nk++, sd * (H + 1.5 + R() * 6), -10 + R() * (L + 30), 0.6 + R() * 1.2, -0.3); }
    for (let i = 0; i < 5000 && (nt < 900 || nf < 220); i++) {
      const x = (R() - 0.5) * (H * 2 + 3), z = -15 + R() * (L + 40); if (Math.abs(x - pathX(z)) < 2.2 || this.inStrip(z, 0.6)) continue;
      const sc = 0.7 + R() * 0.9;
      if (R() < 0.82) { if (nt < 900) { put(tuft, nt, x, z, sc); c.setHSL((this.look === 'ancient' ? 0.36 : 0.26) + R() * 0.06, 0.55, (this.look === 'ancient' ? 0.32 : 0.42) + R() * 0.16); tuft.setColorAt(nt++, c); } }
      else if (nf < 220) { put(fl, nf, x, z, sc); c.set(this.look === 'ancient' ? ['#9fffd0', '#c9b6ff', '#7dd8ff'][Math.floor(R() * 3)] : ['#ffffff', '#ffd1e8', '#fff3a0', '#c9b6ff', '#ff9aa8'][Math.floor(R() * 5)]); fl.setColorAt(nf++, c); }
    }
    bush.count = nb; pine.count = np; round.count = nr; tuft.count = nt; fl.count = nf; rocks.count = nk;
    pine.castShadow = round.castShadow = true; bush.receiveShadow = true;
    for (const im of [bush, pine, round, tuft, fl, rocks]) { im.userData.keepGeo = true; this.g.add(im); }
    // Lichtstrahlen durch die Baumkronen
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,245,200,0.0)'); gr.addColorStop(0.25, 'rgba(255,245,200,0.55)'); gr.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256);
    const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 64, 256);
    const rayM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: this.look === 'ancient' ? '#a0ffd8' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, side: THREE.DoubleSide, fog: false });
    for (let z = 20; z < L; z += 18 + R() * 14) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + R() * 1.4, 9), rayM); r.position.set((R() - 0.5) * 12, 4, z); r.rotation.set(0, R() * 0.6 - 0.3, 0.45); this.g.add(r); this.rays.push(r); }
  }

  // =================================================================== Boss-Arena
  buildArena() {
    const R = this.R, C = LOOK[this.look];
    const geo = new THREE.CircleGeometry(34, 72, 0, Math.PI * 2); geo.rotateX(-Math.PI / 2);
    // Kreis-Geometrie hat nur einen Ring → eigene Ringe für Höhe/Farbe
    const rings = 30, segs = 72, pos = [], col = [], idx = [], c = new THREE.Color(), gA = new THREE.Color(C.gA), gB = new THREE.Color(C.gB), dirt = new THREE.Color(C.dirt2);
    for (let i = 0; i <= rings; i++) { const r = (i / rings) * 34; for (let j = 0; j <= segs; j++) { const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, this.heightAt(x, z) + (r > 13 ? M.n3(x * 0.3, 0, z * 0.3) * 0.4 : 0), z); c.copy(gB).lerp(gA, 0.5 + 0.5 * M.n3(x * 0.3, 2, z * 0.3)); if (r < 12.5) c.lerp(dirt, 0.55 + 0.25 * M.n3(x, 5, z)); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    geo.dispose(); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g2.setIndex(idx); g2.computeVertexNormals();
    const ground = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; this.g.add(ground);
    // Ring aus Felsen + Bäumen um die Arena
    const I = inst(), tint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: C.tint });
    const rocks = new THREE.InstancedMesh(I.rock, M.VC, 40), trees = new THREE.InstancedMesh(this.look === 'ancient' ? I.giant : I.pine, tint, 90);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), v = V(), e = new THREE.Euler();
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 13.2 + R() * 0.6; e.set(0, R() * 6, 0); q.setFromEuler(e); const sc = 0.9 + R() * 0.6; s.set(sc, sc * 0.8, sc); v.set(Math.cos(a) * r, -0.2, Math.sin(a) * r); mtx.compose(v, q, s); rocks.setMatrixAt(i, mtx); }
    for (let i = 0; i < 90; i++) { const a = R() * Math.PI * 2, r = 27 + R() * 8; e.set(0, R() * 6, 0); q.setFromEuler(e); const sc = (0.9 + R() * 0.7) * (this.look === 'ancient' ? 0.5 : 1); s.set(sc, sc, sc); v.set(Math.cos(a) * r, this.heightAt(Math.cos(a) * r, Math.sin(a) * r) - 0.2, Math.sin(a) * r); mtx.compose(v, q, s); trees.setMatrixAt(i, mtx); }
    trees.castShadow = true; rocks.castShadow = true; rocks.userData.keepGeo = trees.userData.keepGeo = true; this.g.add(rocks, trees);
    this.boss = new BOSSES[this.def.boss](this);
  }
  addCollider(x, z, r) { this.cols.push({ x, z, r }); }

  buildCommon() {
    const R = this.R;
    this.rays = this.rays || [];
    const pn = 140, pg = new THREE.BufferGeometry(), pp = new Float32Array(pn * 3);
    for (let i = 0; i < pn; i++) { pp[i * 3] = (R() - 0.5) * 18; pp[i * 3 + 1] = R() * 5; pp[i * 3 + 2] = R() * 26 - 6; }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.pollen = new THREE.Points(pg, new THREE.PointsMaterial({ color: this.look === 'ancient' ? '#a0ffd8' : '#fff6c8', size: 0.07, transparent: true, opacity: 0.8, depthWrite: false }));
    this.pollen.frustumCulled = false; this.g.add(this.pollen);
    // Lebenspunkt-Balken für den getroffenen Baum/Stein
    const bar = new THREE.Group(); const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.24), new THREE.MeshBasicMaterial({ color: '#2a1a10', transparent: true, opacity: 0.8, depthTest: false, toneMapped: false, fog: false }));
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: '#7dff6a', depthTest: false, transparent: true, toneMapped: false, fog: false })); fill.position.z = 0.001; fill.geometry.translate(0.55, 0, 0); fill.position.x = -0.55;
    bar.add(bg, fill); bg.renderOrder = 10; fill.renderOrder = 11; bar.visible = false; this.g.add(bar); this.bar = { g: bar, fill, t: 0 };
  }
  // ---------- Platzierung
  free(x, z, r) {
    for (const t of this.nodes) if (Math.hypot(t.x - x, t.z - z) < t.r + r) return false;
    for (const o of this.obst) { if (o.kind === 'log') { if (Math.abs(o.z - z) < 0.5 + r && x > o.x1 - r && x < o.x2 + r) return false; } else if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false; }
    for (const c of this.cols) if (Math.hypot(c.x - x, c.z - z) < c.r + r + (c.trap ? 1 : 0)) return false;
    for (const a of this.animals) if (Math.hypot(a.home.x - x, a.home.z - z) < 1.5 + r) return false;
    for (const it of this.items) if (Math.hypot(it.pos.x - x, it.pos.z - z) < 0.6 + r) return false;
    return true;
  }
  freeSpot(r, zc = null, zs = 0) {
    const R = this.R;
    for (let i = 0; i < 80; i++) {
      const z = zc === null ? 14 + R() * (this.L - 26) : zc + (R() - 0.5) * zs * 2, x = (R() - 0.5) * (this.HALF * 2 - 2);
      if (z < 10 || z > this.L - 8 || this.inStrip(z, r + 1)) continue;
      if (this.free(x, z, r)) return { x, z };
    }
    return null;
  }
  addNode(kind, x, z) {
    if (!NODES[kind]) kind = 'small';
    const def = NODES[kind], { obj, mesh } = makeNode(kind, this.R);
    const sc = 0.88 + this.R() * 0.25; obj.scale.multiplyScalar(sc); if (def.type === 'tree') obj.rotation.y = this.R() * 6.28;
    const pivot = new THREE.Group(); pivot.add(obj); this.add(pivot, x, 0, z);
    const n = { kind, def, pivot, obj, mesh, mat0: mesh.material, x, z, r: def.r * sc, hp: def.hp, state: 'stand', shake: 0, fallT: 0, axis: V(), sc };
    this.nodes.push(n); return n;
  }
  addObst(kind, x, z) {
    const sc = 0.85 + this.R() * 0.35;
    const mesh = new THREE.Mesh(kind === 'rock' ? M.rockGeo(Math.floor(this.R() * 50)) : M.thornGeo(Math.floor(this.R() * 50)), M.VC);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.scale.setScalar(sc); mesh.rotation.y = this.R() * 6; this.add(mesh, x, 0, z);
    this.obst.push({ kind, x, z, r: (kind === 'rock' ? 0.82 : 0.7) * sc, mesh });
  }
  addLog(x, z, len) {
    const mesh = new THREE.Mesh(M.logObstacleGeo(len, Math.floor(this.R() * 10)), M.VC); mesh.castShadow = true; mesh.receiveShadow = true; this.add(mesh, x, 0, z);
    this.obst.push({ kind: 'log', x1: x - len / 2, x2: x + len / 2, z, r: 0.5, mesh });
  }
  addItem(kind, x, z, extra = {}) {
    let mesh;
    if (kind === 'coin') mesh = M.makeCoin(); else if (kind === 'crystal') mesh = M.makeCrystal(); else if (kind === 'heart') mesh = makeHeart(); else if (kind === 'artifact') mesh = makeArtifact();
    else if (kind === 'lost') mesh = makeLost(this.look); else if (kind === 'cargo') mesh = makeCargo(this.look); else if (kind === 'chest') mesh = makeChest(); else if (extra.mesh) mesh = extra.mesh; else mesh = makeLoot(extra.res);
    const y = kind === 'coin' ? 0.75 : kind === 'heart' ? 0.7 : kind === 'crystal' ? 0.1 : kind === 'artifact' || kind === 'lost' || kind === 'cargo' || kind === 'chest' || extra.mesh ? 0 : 0.5;
    this.add(mesh, x, y, z);
    const it = { kind, mesh, pos: mesh.position, live: true, pull: false, ph: this.R() * 6, y0: y, ...extra };
    if (kind === 'artifact') { const glow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 32), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; mesh.add(glow); it.glow = glow; }
    this.items.push(it); return it;
  }
  dispose() {
    if (this.carrying) { this.carrying.mesh.parent?.remove(this.carrying.mesh); this.carrying = null; }
    this.scene.remove(this.g);
    this.g.traverse((o) => { if ((o.isMesh || o.isPoints) && !o.userData.keepGeo) { const g = o.geometry; if (g && !isCached(g) && g !== M.LOG_GEO && !Object.values(stumpCache).includes(g)) g.dispose?.(); } });
  }

  // =================================================================== Spiel-Logik
  tasks() {
    const out = [];
    for (const t of this.def.tasks) {
      let cur = 0, ok = false, txt = '';
      if (t.t === 'wood') { cur = Math.min(this.gathered.wood || 0, t.n); ok = cur >= t.n; txt = `🪵 ${cur}/${t.n}`; }
      if (t.t === 'res') { cur = Math.min(this.gathered[t.r] || 0, t.n); ok = cur >= t.n; txt = `${RES[t.r].icon} ${cur}/${t.n}`; }
      if (t.t === 'coins') { cur = Math.max(0, this.coinsPicked - this.coinsLost); ok = cur >= t.n; txt = `🪙 ${Math.min(cur, t.n)}/${t.n}`; }
      if (t.t === 'giant') { cur = this.giants; ok = cur >= t.n; txt = `🌳 ${Math.min(cur, t.n)}/${t.n}`; }
      if (t.t === 'hearts') { ok = this.hearts >= t.n; txt = ok ? `❤️ ${t.n}+` : '💔'; }
      if (t.t === 'goal') { ok = this.reached; txt = '🏁'; }
      if (t.t === 'find') { cur = Math.min(this.found, t.n); ok = cur >= t.n; txt = `${LOST[this.look].icon} ${cur}/${t.n}`; }
      if (t.t === 'carry') { const c = this.carrying?.kind === 'cargo'; ok = this.reached && c; txt = `${CARGO[this.look].icon} ${c ? 'trägst du' : 'aufheben!'}`; }
      if (t.t === 'repair') { ok = this.repaired; txt = ok ? '🌉' : `🌉 ${Math.min(this.game.state.bag.wood || 0, t.n)}/${t.n} 🪵`; }
      if (t.t === 'boss') { ok = !!this.boss?.dead; txt = this.boss ? `👑 ${this.boss.maxHp - this.boss.hp}/${this.boss.maxHp}` : '👑'; }
      out.push({ ...t, cur, ok, txt });
    }
    return out;
  }
  // Nebenaufgaben: { k, icon, txt, ok }
  sides() {
    return (this.def.side || []).map((k) => {
      let ok = false;
      if (k === 'chest') ok = this.chestFound;
      if (k === 'nohit') ok = this.hits === 0;
      if (k === 'fox') ok = this.foxN > 0;
      if (k === 'crystals') ok = this.crystalTotal > 0 && this.crystals >= this.crystalTotal;
      if (k === 'gold') ok = this.elapsed <= this.def.medals.gold;
      return { k, ...SIDES[k], ok };
    });
  }
  // Tragen: Lieferkiste oder goldene Eichel über dem Kopf
  pickUp(it) {
    const hero = this.game.hero; it.live = false; this.carrying = it; this.g.remove(it.mesh);
    hero.root.add(it.mesh); it.mesh.position.set(0, 1.95, 0); it.mesh.rotation.set(0, 0, 0); it.mesh.scale.setScalar(0.8);
    if (it.mesh.userData.beacon) it.mesh.userData.beacon.visible = false;
    SFX.pop(4); this.game.ui.runHud();
  }
  dropCarry(silent = false) {
    const it = this.carrying; if (!it) return; const hero = this.game.hero; this.carrying = null;
    hero.root.remove(it.mesh); this.g.add(it.mesh); it.mesh.scale.setScalar(1); it.mesh.position.set(hero.pos.x + (Math.random() - 0.5), 0, hero.pos.z - 0.6);
    if (this.isBoss) { const d = Math.hypot(it.pos.x, it.pos.z); if (d > 11) it.pos.multiplyScalar(11 / d); } else it.pos.x = Math.max(-this.HALF + 0.5, Math.min(this.HALF - 0.5, it.pos.x));
    if (it.mesh.userData.beacon) it.mesh.userData.beacon.visible = true;
    it.live = true; it.delay = 1.0; if (!silent) this.game.ui.toast(`${it.kind === 'cargo' ? CARGO[this.look].icon : '🌰'} Fallen gelassen – heb es wieder auf!`);
    this.game.ui.runHud();
  }
  useCarry() { const it = this.carrying; if (!it) return null; this.carrying = null; this.game.hero.root.remove(it.mesh); return it; }
  // fehlt der Axt die Stufe für eine Aufgabe?
  axeNeeded() {
    let need = 0; for (const t of this.def.tasks) { const k = t.t === 'res' ? RES_NODE[t.r] : t.t === 'giant' ? 'giant' : null; if (k) need = Math.max(need, NODES[k].needAxe); }
    return need > this.game.state.up.axe ? need : 0;
  }
  update(dt, t, hero, input) {
    const g = this.game, st = g.state;
    // ---------- Welt-Animationen
    for (const it of this.items) {
      if (!it.live || it.pull) continue;
      if (it.kind === 'coin') { it.mesh.rotation.y = t * 2.5 + it.ph; it.mesh.position.y = 0.75 + Math.sin(t * 3 + it.ph) * 0.08; }
      else if (it.kind === 'heart') { it.mesh.rotation.y = t * 2 + it.ph; it.mesh.position.y = 0.7 + Math.sin(t * 3 + it.ph) * 0.1; const s = 1 + Math.max(0, Math.sin(t * 6)) * 0.12; it.mesh.scale.setScalar(s); }
      else if (it.kind === 'crystal') { it.mesh.rotation.y = t * 1.5 + it.ph; if (it.mesh.userData.core) it.mesh.userData.core.material.opacity = 0.5 + 0.3 * Math.sin(t * 4 + it.ph); }
      else if (it.mesh.userData.beacon) { it.mesh.userData.beacon.material.opacity = 0.18 + 0.12 * Math.sin(t * 3 + it.ph); it.mesh.rotation.y = t * 0.8; }
      else if (it.kind === 'chest') it.mesh.position.y = Math.abs(Math.sin(t * 2.2 + it.ph)) * 0.05;
      else if (it.kind === 'artifact' && it.glow) { it.glow.material.opacity = 0.35 + 0.3 * Math.sin(t * 4); it.glow.scale.setScalar(1 + 0.15 * Math.sin(t * 4)); }
    }
    for (const r of this.rays) r.material.opacity = 0.22 + 0.08 * Math.sin(t * 0.7 + r.position.z);
    if (this.finish) for (const f of this.finish.userData.flags || []) f.rotation.y = Math.sin(t * 4 + f.position.x) * 0.3;
    const pp = this.pollen.geometry.attributes.position;
    for (let i = 0; i < pp.count; i++) { let z = pp.getZ(i), x = pp.getX(i); const y = pp.getY(i) + Math.sin(t + i) * 0.003; if (z < hero.pos.z - 8) z += 26; if (z > hero.pos.z + 18) z -= 26; if (x < hero.pos.x - 10) x += 20; if (x > hero.pos.x + 10) x -= 20; pp.setXYZ(i, x + Math.sin(t * 0.5 + i) * 0.004, y, z); }
    pp.needsUpdate = true;
    this.updateNodes(dt, hero);
    for (const h of this.hazards) if (hero.pos.z > h.z0 - 40 && hero.pos.z < h.z1 + 25) h.update(dt, t, hero);
    if (!this.started || this.ended) { hero.speed = 0; hero.sprint = false; this.pickups(dt, hero); return; }
    for (const a of this.animals) if (a.alive && Math.abs(a.pos.z - hero.pos.z) < 32) a.update(dt, t, hero);
    if (this.boss) this.boss.update(dt, t, hero);
    if (this.ended) return;

    // ---------- Zeit
    this.elapsed += dt;
    if (this.def.countdown) {
      const left = this.def.countdown - this.elapsed;
      if (left <= 10 && Math.ceil(left) !== this.lastTick) { this.lastTick = Math.ceil(left); if (left > 0) SFX.tick(); }
      if (left <= 0) return this.end('time');
    }
    // ---------- Abgrund: kurz fallen, dann am Rand wieder auftauchen
    if (this.pitT > 0) {
      this.pitT -= dt;
      if (this.pitT <= 0) { const p = this.pitSpawn; hero.sink = 0; hero.place(p.x, p.z, 0); hero.flash = Math.max(hero.flash, 1.0); this.vel.set(0, 0, 0); SFX.pop(3); }
      return;
    }
    if (hero.down) return;
    // ---------- Springen
    if (input.jump() && hero.jump()) { SFX.jump(); g.fx.dustPuff(hero.pos.clone(), 4, 0.7); }
    // ---------- Bewegung relativ zur Kamera (Joystick)
    const j = input.joy(), cy = g.camYaw || 0;
    const fx = Math.sin(cy), fz = Math.cos(cy), rx = -Math.cos(cy), rz = Math.sin(cy);
    const dx = fx * j.y + rx * j.x, dz = fz * j.y + rz * j.x;
    this.heroMax = BASE_SPEED * UPGRADES.speed.value(st.up.speed) * (this.carrying ? 0.85 : 1);
    let want = 0;
    if (j.m > 0.1 && hero.stun <= 0) {
      hero.targetYaw = Math.atan2(dx, dz);
      const d = Math.abs(wrap(hero.targetYaw - hero.yaw));
      want = this.heroMax * Math.min(1, j.m * 1.15) * (0.35 + 0.65 * Math.max(0, Math.cos(Math.min(Math.PI, d * 1.1)))); // beim Umdrehen langsamer → kein Moonwalk
      this.holdT = j.m > 0.92 ? this.holdT + dt : 0;
      hero.sprint = this.holdT > 0.8; if (hero.sprint) want *= 1.2;
    } else {
      if (hero.speed > 3.5 && this.vel.lengthSq() > 9 && !hero.airborne) hero.stopT = 0.3;
      this.holdT = 0; hero.sprint = false;
      if (this.chopTarget) hero.targetYaw = Math.atan2(this.chopTarget.x - hero.pos.x, this.chopTarget.z - hero.pos.z);
    }
    const tvx = Math.sin(hero.yaw) * want, tvz = Math.cos(hero.yaw) * want; // immer in Blickrichtung laufen
    const acc = hero.airborne ? 2.5 : want > 0 ? 9 : 11;
    this.vel.x += (tvx - this.vel.x) * Math.min(1, dt * acc); this.vel.z += (tvz - this.vel.z) * Math.min(1, dt * acc);
    hero.vel = this.vel;
    const mv = { slow: 1, pushX: 0, pit: null, mud: false, water: false };
    for (const h of this.hazards) if (hero.pos.z > h.z0 - 3 && hero.pos.z < h.z1 + 3) h.affect(hero.pos, mv, hero);
    this.lastPos.copy(hero.pos);
    hero.pos.x += (this.vel.x * mv.slow + mv.pushX) * dt; hero.pos.z += this.vel.z * mv.slow * dt;
    if (hero.knock) { hero.pos.addScaledVector(hero.knock, dt * 6); hero.knock.multiplyScalar(1 - dt * 6); if (hero.knock.lengthSq() < 0.01) hero.knock = null; }
    this.collide(hero);
    for (const h of this.hazards) if (hero.pos.z > h.z0 - 3 && hero.pos.z < h.z1 + 3) h.collide(hero.pos, hero.radius, hero);
    if (this.isBoss) { this.boss.collide?.(hero.pos, hero.radius); const d = Math.hypot(hero.pos.x, hero.pos.z), gate = this.boss.exitOpen && Math.abs(hero.pos.x) < 1.3 && hero.pos.z > 0, m = (gate ? 15 : 12.3) - hero.radius; if (d > m) hero.pos.multiplyScalar(m / d); hero.pos.y = Math.max(hero.pos.y, hero.airborne ? -1 : 0); }
    else { hero.pos.x = Math.max(-this.HALF, Math.min(this.HALF, hero.pos.x)); hero.pos.z = Math.max(-3, Math.min(this.L + 3, hero.pos.z)); }
    const moved = Math.hypot(hero.pos.x - this.lastPos.x, hero.pos.z - this.lastPos.z) / Math.max(dt, 1e-4);
    hero.speed += (Math.min(moved, 12) - hero.speed) * Math.min(1, dt * 10);
    if (mv.pit) return this.pit(mv.pit, hero);
    if (moved > 4.5 && !hero.airborne && Math.random() < dt * (moved - 3.5) * 3) g.fx.dustPuff(hero.pos.clone(), 1, 0.6);
    if (mv.water && moved > 1 && Math.random() < dt * 8) { g.fx.dustPuff(hero.pos.clone().setY(0.15), 2, 0.8, '#d8f4ff'); if (Math.random() < dt * 6) SFX.splash(); }
    if (mv.mud && moved > 1 && Math.random() < dt * 6) g.fx.dustPuff(hero.pos.clone(), 1, 0.5, '#6b4a2a');
    if (mv.water && !this.waterHint) { this.waterHint = 1; g.ui.toast('🌊 Die Strömung treibt dich zur Seite!'); }
    if (mv.mud && !this.mudHint) { this.mudHint = 1; g.ui.toast('Schlamm bremst dich!'); }
    // ---------- Fällen / Boss treffen / Pflanzen pflücken
    this.chop(hero);
    this.pickups(dt, hero);
    // ---------- Boss: Herzen nachliefern, Sieg
    if (this.boss) {
      this.heartSpawn -= dt;
      if (this.heartSpawn <= 0) { this.heartSpawn = 22; if (this.hearts < MAX_HEARTS && !this.items.some((i) => i.live && i.kind === 'heart')) { const a = this.R() * 6.28, r = 4 + this.R() * 6; this.addItem('heart', Math.cos(a) * r, Math.sin(a) * r - 2); g.ui.toast('❤️ Ein Herz ist aufgetaucht!'); } }
      if (this.boss.dead && (this.boss.exitGate ? hero.pos.z > 12.8 : this.boss.t > 1.2)) { this.reached = true; hero.cheer = 1.2; this.end('goal'); }
    } else if (hero.pos.z >= this.L) { this.reached = true; this.end('goal'); }
  }
  // Kollision mit Bäumen, Steinen, Dornen, Stämmen, Bossen
  collide(hero) {
    const r = hero.radius, p = hero.pos;
    for (const t of this.nodes) {
      if (t.state !== 'stand') continue;
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz);
      if (t.def.type === 'plant') { if (d < t.r + r + 0.25) this.harvest(t, hero); continue; }
      const m = t.r + r; if (d < m && d > 1e-4) { p.x = t.x + (dx / d) * m; p.z = t.z + (dz / d) * m; }
    }
    for (const o of this.obst) {
      if (o.kind === 'log') {
        if (p.y > 0.75) continue; // drübergesprungen
        const cx = Math.max(o.x1, Math.min(o.x2, p.x)); const dx = p.x - cx, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
        if (d < m && d > 1e-4) { p.x = cx + (dx / d) * m; p.z = o.z + (dz / d) * m; if (!this.logHint) { this.logHint = 1; this.game.ui.toast('Umgestürzter Baum – außen herum oder drüberspringen!'); } }
        continue;
      }
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
      if (o.kind === 'thorn' && d < m + 0.08 && p.y < 0.6 && hero.flash <= 0 && !this.ended) { if (this.damage({ pos: V(o.x, 0, o.z) }, 1.4)) { this.game.fx.leafBurst(V(o.x, 0.8, o.z), 8, ['#3d6b2a', '#c41f3a', '#2c4f22']); } }
      if (d < m && d > 1e-4) { p.x = o.x + (dx / d) * m; p.z = o.z + (dz / d) * m; }
    }
    for (const c of this.cols) { if (c.ghost) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } }
  }
  // für Tiere: stößt man an etwas Festes?
  blocked(pos, r) {
    for (const t of this.nodes) if (t.state === 'stand' && t.def.type !== 'plant' && Math.hypot(pos.x - t.x, pos.z - t.z) < t.r + r) return true;
    for (const o of this.obst) { if (o.kind === 'log') { if (Math.abs(o.z - pos.z) < 0.5 + r && pos.x > o.x1 - r && pos.x < o.x2 + r) return true; } else if (o.kind === 'rock' && Math.hypot(o.x - pos.x, o.z - pos.z) < o.r + r) return true; }
    for (const c of this.cols) if (!c.ghost && Math.hypot(pos.x - c.x, pos.z - c.z) < c.r + r) return true;
    for (const h of this.hazards) if (h.blocks && h.blocks(pos, r)) return true;
    return false;
  }
  pushOut(pos, r) {
    for (const t of this.nodes) { if (t.state !== 'stand' || t.def.type === 'plant') continue; const dx = pos.x - t.x, dz = pos.z - t.z, d = Math.hypot(dx, dz), m = t.r + r; if (d < m && d > 1e-4) { pos.x = t.x + (dx / d) * m; pos.z = t.z + (dz / d) * m; } }
    for (const o of this.obst) { if (o.kind === 'log') continue; const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { pos.x = o.x + (dx / d) * m; pos.z = o.z + (dz / d) * m; } }
  }
  discover(kind) { this.game.discover('animals', kind); }
  // ---------- Schaden: 3 Herzen, danach Unverwundbarkeit (Upgrade „Schutz“)
  damage(src, knock = 1.4) {
    const g = this.game, st = g.state, hero = g.hero;
    if (this.ended || hero.flash > 0 || hero.down || this.pitT > 0) return false;
    this.hearts--; this.hits++; hero.hurt(UPGRADES.shield.value(st.up.shield)); SFX.hurt(); g.shake(0.35); g.vibrate(60);
    if (this.carrying) this.dropCarry();
    if (src && src.pos && knock) { const away = V(hero.pos.x - src.pos.x, 0, hero.pos.z - src.pos.z); if (away.lengthSq() < 1e-4 && src.dir) away.copy(src.dir); if (src.dir) away.normalize().addScaledVector(src.dir, 0.6); hero.knock = away.setY(0).normalize().multiplyScalar(knock); }
    this.vel.set(0, 0, 0);
    // bis zu 3 Teile aus dem Rucksack fallen heraus (kann man wieder aufsammeln)
    let lost = 0;
    for (let i = 0; i < 3; i++) {
      const keys = Object.keys(st.bag).filter((k) => st.bag[k] > 0); if (!keys.length) break;
      const k = keys[Math.floor(Math.random() * keys.length)]; st.bag[k]--; if (this.gathered[k] > 0) this.gathered[k]--; lost++;
      this.dropRes(k, hero.pos.clone().add(V(0, 1.2, 0)), V((Math.random() - 0.5) * 3, 3.5, (Math.random() - 0.5) * 3));
    }
    if (lost) g.onWood();
    g.ui.toast(lost ? `Autsch! −1 ❤️  (${lost} Teile verloren – aufsammeln!)` : 'Autsch! −1 ❤️');
    g.ui.runHud();
    if (this.hearts <= 0) { hero.fall(); SFX.fail(); this.end('hearts'); }
    return true;
  }
  pit(ch, hero) {
    const g = this.game; hero.dropIn(); this.pitT = 0.9; this.vel.set(0, 0, 0);
    const s = ch.supports && ch.supports.find((q) => q.state === 'ok' && q.z0 <= ch.z0 + 0.5);
    this.pitSpawn = { x: s ? (s.x0 + s.x1) / 2 : Math.max(-this.HALF + 1, Math.min(this.HALF - 1, hero.pos.x)), z: ch.z0 - 1.6 };
    if (ch.look === 'river') SFX.splash(); else SFX.whoosh();
    g.shake(0.25);
    if (hero.flash <= 0) {
      this.hearts--; this.hits++; SFX.hurt(); g.vibrate(60); g.ui.toast('Abgestürzt! −1 ❤️'); g.ui.runHud();
      if (this.hearts <= 0) { this.pitT = 0; hero.sink = 0; hero.place(this.pitSpawn.x, this.pitSpawn.z, 0); hero.fall(); SFX.fail(); this.end('hearts'); }
    }
  }
  // ---------- Abbauen
  chop(hero) {
    const g = this.game, st = g.state;
    if (this.boss && this.boss.canHit(hero)) { this.chopTarget = this.boss.hitPos(); if (hero.stun <= 0 && !hero.airborne) hero.startSwing(() => { if (this.boss.canHit(hero)) this.boss.hit(); }, 1.3); return; }
    let best = null, bd = 1e9;
    for (const t of this.nodes) {
      if (t.state !== 'stand' || t.def.type === 'plant') continue;
      const dx = t.x - hero.pos.x, dz = t.z - hero.pos.z, d = Math.hypot(dx, dz) - t.r;
      if (d > 1.0 || d >= bd) continue;
      const ang = Math.abs(wrap(Math.atan2(dx, dz) - hero.yaw)); if (ang > 1.4 && d > 0.15) continue; // nur was vor dir steht
      bd = d; best = t;
    }
    this.chopTarget = best;
    if (!best || hero.stun > 0 || hero.airborne) return;
    const rate = 1 + (st.up.axe - 1) * 0.06;
    hero.startSwing(() => this.hitNode(best, hero), rate);
  }
  hitNode(t, hero) {
    const g = this.game, st = g.state;
    if (t.state !== 'stand') return;
    const contact = V(t.x, 0.9, t.z).add(V(hero.pos.x - t.x, 0, hero.pos.z - t.z).normalize().multiplyScalar(t.r));
    if (st.up.axe < t.def.needAxe) {
      SFX.clink(); g.fx.sparkle(contact, 8, '#ffffff', 3); t.shake = 0.3;
      if (performance.now() - this.hardWarn > 2500) { this.hardWarn = performance.now(); g.ui.toast(`Zu hart! ${t.def.name} braucht Axt Stufe ${t.def.needAxe}`); }
      return;
    }
    t.hp -= g.axeDamage(); t.shake = 1; g.vibrate(12);
    const away = V(hero.pos.x - t.x, 0, hero.pos.z - t.z).normalize();
    if (t.def.type === 'tree') { SFX.chop(); g.fx.chipBurst(contact, 7, away); if (Math.random() < 0.6) g.fx.leafBurst(V(t.x, 2.8 * t.sc * (t.kind === 'giant' ? 2 : 1), t.z), 3); }
    else { SFX.mine(); g.fx.sparkle(contact, 6, t.def.type === 'crys' ? RES[t.def.res].color : '#ffffff', 3); g.fx.dustPuff(contact, 3, 0.6, '#b8b0a0'); }
    this.bar.tree = t; this.bar.t = 2.2;
    if (t.hp <= 0) this.fell(t, hero);
  }
  fell(t, hero) {
    const g = this.game, st = g.state;
    this.bar.t = 0.3;
    if (t.def.type !== 'tree') { // Stein / Erz / Kristall / Ruine zerbricht
      t.state = 'break'; t.fallT = 0; SFX.crumble(); g.shake(0.15);
      g.fx.dustPuff(V(t.x, 0.3, t.z), 12, 1.6, '#a8a49a'); g.fx.chipBurst(V(t.x, 0.6, t.z), 10);
      if (t.def.type === 'crys') g.fx.sparkle(V(t.x, 0.6, t.z), 20, RES[t.def.res].color, 4);
      g.track('ore'); this.spawnLoot(t, hero, V(0, 0, 0), 1); return;
    }
    t.state = 'fall'; t.fallT = 0; SFX.creak();
    const dir = V(t.x - hero.pos.x, 0, t.z - hero.pos.z); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize();
    t.dir = dir; t.axis.set(dir.z, 0, -dir.x);
    const k = t.kind + t.r.toFixed(2); if (!stumpCache[k]) stumpCache[k] = M.stumpGeo(t.r);
    const stump = new THREE.Mesh(stumpCache[k], M.VC); stump.castShadow = true; stump.receiveShadow = true; this.add(stump, t.x, 0, t.z); t.stump = stump;
    this.felled++; st.stats.trees++; g.track('tree');
    if (t.kind === 'giant') { this.giants++; g.ui.toast('🌳 Baumriese gefällt!', true); }
    if (t.kind === 'honey') { st.coins += 30; this.coinsEarned += 30; SFX.cash(); g.ui.toast('🍯 Honig! +30 Münzen'); g.ui.hud(); if (t.obj.userData.hive) t.obj.userData.hive.visible = false; }
  }
  harvest(t, hero) {
    t.state = 'gone'; t.pivot.visible = false; SFX.pop(2); hero.grab();
    this.game.fx.leafBurst(V(t.x, 0.4, t.z), 6, ['#5fcf5a', '#ff9ad0', '#ffffff']); this.game.track('plant');
    this.spawnLoot(t, hero, V(0, 0, 0), 0.4);
  }
  updateNodes(dt, hero) {
    const g = this.game, cy = g.camYaw || 0, fx = Math.sin(cy), fz = Math.cos(cy);
    for (const t of this.nodes) {
      if (t.state === 'stand' && t.def.type === 'tree') { // Bäume zwischen Kamera und Held werden durchsichtig
        const dx = t.x - hero.pos.x, dz = t.z - hero.pos.z, back = -(dx * fx + dz * fz), side = Math.abs(dx * fz - dz * fx);
        const hide = back > 0.3 && back < 9 && side < 2.2 + t.r * 1.6, near = back > 0.9 && back < 12 && side < 4.5 + t.r * 1.5; // hinter dem Helden (vor der Kamera): ganz ausblenden
        const m = hide ? fadeOf(t.mat0) : t.mat0; if (t.mesh.material !== m) t.mesh.material = m; t.obj.visible = !near;
      }
      if (t.state === 'stand' && t.shake > 0) { t.shake = Math.max(0, t.shake - dt * 4); const a = Math.sin(t.shake * 30) * 0.05 * t.shake; t.pivot.rotation.set(a, 0, a * 0.7); }
      if (t.state === 'break') { t.fallT += dt; const s = Math.max(0, 1 - t.fallT / 0.25); t.pivot.scale.set(1 + (1 - s) * 0.3, s, 1 + (1 - s) * 0.3); if (s <= 0) { t.state = 'gone'; t.pivot.visible = false; } }
      if (t.state === 'fall') {
        t.fallT += dt; const k = Math.min(1, t.fallT / 0.95), ang = (Math.PI / 2 - 0.08) * k * k;
        t.pivot.quaternion.setFromAxisAngle(t.axis, ang);
        if (k >= 1) {
          t.state = 'gone'; t.goneT = 0; SFX.thud(); g.shake(t.kind === 'giant' ? 0.5 : 0.2); g.vibrate(t.kind === 'giant' ? 80 : 30);
          const len = t.kind === 'giant' ? 7 : t.kind === 'pine' ? 3.6 : t.kind === 'ancient' || t.kind === 'hard' ? 4.5 : 3;
          g.fx.dustPuff(V(t.x, 0.3, t.z).addScaledVector(t.dir, len * 0.5 * t.sc), 16, 2.4); g.fx.leafBurst(V(t.x, 0.6, t.z).addScaledVector(t.dir, len * 0.85 * t.sc), 14);
          this.spawnLoot(t, hero, t.dir, len);
        }
      }
      if (t.state === 'gone' && t.pivot.visible) { t.goneT += dt; if (t.goneT > 0.35) { const s = Math.max(0, 1 - (t.goneT - 0.35) / 0.35); t.pivot.scale.set(s, s, s); if (s <= 0) t.pivot.visible = false; } }
    }
    const b = this.bar;
    if (b.tree && b.t > 0) { b.t -= dt; const t = b.tree; b.g.visible = true; b.g.position.set(t.x, t.def.type === 'tree' ? (t.kind === 'giant' ? 2.6 : 1.8) : 1.4, t.z); b.g.quaternion.copy(g.camera.quaternion); const f = Math.max(0, t.hp / t.def.hp); b.fill.scale.x = Math.max(0.001, f); b.fill.material.color.set(f > 0.5 ? '#7dff6a' : f > 0.25 ? '#ffd23a' : '#ff6a4a'); }
    else b.g.visible = false;
  }
  // Rohstoffe fliegen in den Rucksack (oder fallen zu Boden, wenn er voll ist)
  spawnLoot(t, hero, dir, len) {
    const g = this.game, st = g.state, res = t.def.res, n = t.def.amt;
    let flying = 0;
    for (let i = 0; i < n; i++) {
      const p = V(t.x, 0.4, t.z).addScaledVector(dir, (0.3 + (i / n) * 0.7) * len * t.sc);
      if (g.bagN() + flying < g.cap()) {
        flying++; const obj = makeLoot(res); obj.rotation.set(Math.random() * 3, Math.random() * 3, 0); const idx = i;
        g.fx.fly(obj, p, () => hero.packWorld(), { dur: 0.42 + Math.random() * 0.12, arc: 2.2, delay: 0.05 + i * 0.055, endScale: 0.5, onDone: () => this.gain(res, 1, idx) });
      } else this.dropRes(res, p.clone().setY(0.6), V((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2));
    }
    if (flying < n) this.warnFull();
  }
  gain(res, n = 1, idx = 0) {
    const g = this.game, st = g.state;
    st.bag[res] = (st.bag[res] || 0) + n; this.gathered[res] = (this.gathered[res] || 0) + n; g.discover('res', res);
    SFX.pop(idx); g.onWood(); g.hero.grab();
  }
  warnFull() { const g = this.game; if (performance.now() - this.fullWarn > 2500) { this.fullWarn = performance.now(); SFX.full(); g.ui.toast('🎒 Rucksack voll! Ab ins Ziel – oder Rucksack verbessern'); g.ui.packPulse?.(); } }
  dropRes(res, pos, vel) { const it = this.addItem('res', pos.x, pos.y, { res }); it.pos.z = pos.z; it.pos.set(pos.x, pos.y, pos.z); it.vel = vel; it.rest = false; it.delay = 0.8; return it; }
  // ---------- Fuchs
  foxSteal(n, fox) {
    const g = this.game, val = n * g.coinValue(); this.coinsLost += n; fox.val = val; g.state.coins = Math.max(0, g.state.coins - val); this.coinsEarned -= val;
    SFX.steal(); g.ui.toast(`🦊 Der Fuchs hat ${n} Münzen geklaut – fang ihn!`, true); g.ui.hud(); g.ui.runHud();
  }
  foxCaught(n, fox) {
    this.foxN++;
    const g = this.game; this.coinsLost -= n; const val = fox.val || 0; g.state.coins += val; this.coinsEarned += val; fox.val = 0;
    g.state.stats.foxes = (g.state.stats.foxes || 0) + 1; g.track('fox'); SFX.cash(); g.fx.sparkle(fox.pos.clone().setY(0.6), 16, '#ffe27a', 3);
    g.ui.toast(n ? `Gefangen! ${n} Münzen zurück 🪙` : 'Gefangen!', true); g.ui.hud(); g.ui.runHud();
  }
  foxEscaped(n) { if (n) this.game.ui.toast(`Der Fuchs ist mit ${n} Münzen entkommen…`); }
  // ---------- Einsammeln (Magnet)
  pickups(dt, hero) {
    const g = this.game, mag = hero.magnet || 1.2, tgt = V();
    for (const it of this.items) {
      if (!it.live) continue;
      if (it.kind === 'res' && !it.rest) {
        it.vel.y -= 14 * dt; it.pos.addScaledVector(it.vel, dt); it.mesh.rotation.x += dt * 6;
        const floor = 0.13 + Math.max(-0.4, this.heightAt(it.pos.x, it.pos.z) > -0.5 ? 0 : -3);
        if (it.pos.y < floor) { it.pos.y = floor; it.vel.multiplyScalar(0.3); it.vel.y = Math.abs(it.vel.y) > 1 ? -it.vel.y * 0.4 : 0; if (it.vel.lengthSq() < 0.3) { it.rest = true; it.mesh.rotation.set(0, Math.random() * 3, Math.PI / 2); } }
        if (this.isBoss) { const d = Math.hypot(it.pos.x, it.pos.z); if (d > 12) it.pos.multiplyScalar(12 / d); } else it.pos.x = Math.max(-this.HALF, Math.min(this.HALF, it.pos.x));
      }
      if (it.delay > 0) { it.delay -= dt; continue; }
      if (!this.started || this.ended) continue;
      const d = Math.hypot(it.pos.x - hero.pos.x, it.pos.z - hero.pos.z);
      if (it.kind === 'lost' || it.kind === 'cargo' || it.kind === 'chest' || it.kind === 'gold') { if (d < 1.15 && !hero.down && this.pitT <= 0) this.special(it, hero); continue; }
      const want = it.kind !== 'res' || g.bagN() < g.cap();
      const reach = it.kind === 'heart' || it.kind === 'artifact' ? 1.0 : mag + 0.3;
      if (!it.pull && want && d < reach && Math.abs(it.pos.y - hero.pos.y) < 2.5) it.pull = true;
      if (it.pull) {
        if (!want) { it.pull = false; continue; }
        hero.packWorld(tgt); const dir = tgt.clone().sub(it.pos), dist = dir.length();
        it.pullV = (it.pullV || 4) + dt * 30; it.pos.addScaledVector(dir.normalize(), Math.min(dist, it.pullV * dt));
        it.mesh.scale.multiplyScalar(1 - dt * 1.5);
        if (dist < 0.35) this.collect(it, hero);
      }
    }
  }
  collect(it, hero) {
    const g = this.game, st = g.state; it.live = false; this.g.remove(it.mesh);
    const at = hero.packWorld();
    if (it.kind === 'coin') { this.coinsPicked++; const v = g.coinValue(); this.coinsEarned += v; st.coins += v; SFX.coin(); g.fx.flash(at, '#ffd84a', 1.1); g.fx.sparkle(at, 5); g.track('coin'); g.ui.hud(); g.ui.runHud(); }
    if (it.kind === 'crystal') { this.crystals++; st.crystals++; SFX.crystal(); g.fx.flash(at, '#7ff0ff', 1.6); g.fx.sparkle(at, 18, '#7ff0ff', 3.5); g.ui.toast('💎 Kristall gefunden!'); g.ui.hud(); }
    if (it.kind === 'heart') { g.track('heart'); g.fx.flash(at, '#ff4a6a', 1.4); if (this.hearts < MAX_HEARTS) { this.hearts++; SFX.heart(); g.ui.toast('❤️ +1 Herz'); } else { st.coins += 20; this.coinsEarned += 20; SFX.coin(); g.ui.toast('❤️ Herzen voll: +20 Münzen'); } g.ui.runHud(); g.ui.hud(); }
    if (it.kind === 'artifact') { const k = it.key; this.artifacts.push(k); g.discover('artifacts', k); SFX.level(); g.fx.flash(at, '#ffe27a', 2); g.fx.sparkle(at, 30, '#ffe27a', 4); g.ui.toast(`🏺 Artefakt gefunden: ${ARTIFACTS[k].icon} ${ARTIFACTS[k].name}!`, true); }
    if (it.kind === 'res') { if (g.bagN() < g.cap()) this.gain(it.res, 1, 1); }
  }
  special(it, hero) {
    const g = this.game, at = it.pos.clone().setY(1);
    if (it.kind === 'lost') {
      it.live = false; this.g.remove(it.mesh); this.found++; const n = this.def.tasks.find((t) => t.t === 'find')?.n || 0, Lo = LOST[this.look];
      SFX.goal(); g.fx.flash(at, Lo.col, 1.6); g.fx.sparkle(at, 20, Lo.col, 3); g.ui.toast(`${Lo.icon} ${Lo.name} gefunden! (${this.found}/${n})`, this.found >= n); g.ui.runHud();
    } else if (it.kind === 'cargo' || it.kind === 'gold') { if (!this.carrying) { this.pickUp(it); if (it.kind === 'gold' && !this.goldPick) { this.goldPick = 1; g.ui.toast('🌰 Ab zur Blaskanone – in den leuchtenden Kreis!'); } if (it.kind === 'cargo' && !this.cargoHint) { this.cargoHint = 1; g.ui.toast(`${CARGO[this.look].icon} Trag es ins Ziel – bei einem Treffer fällt es runter!`); } } }
    else if (it.kind === 'chest') {
      it.live = false; this.chestFound = true; const c = 15 * this.def.id + 40; g.state.coins += c; this.coinsEarned += c;
      it.mesh.userData.lid.rotation.x = -1.9; it.mesh.userData.glow.material.opacity = 0.8;
      SFX.goal(); g.fx.flash(at, '#ffe27a', 2); g.fx.sparkle(at, 26, '#ffe27a', 4); g.ui.toast(`🧰 Schatztruhe! +${c} Münzen`, true); g.ui.hud(); g.ui.runHud();
      setTimeout(() => { if (it.mesh.parent) it.mesh.userData.glow.material.opacity = 0; }, 900);
    }
  }
  end(reason) {
    if (this.ended) return; this.ended = true;
    this.game.runEnded(reason);
  }
}

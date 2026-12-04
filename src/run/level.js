// Ein Run im Wald (Welt 1 – GREEN VALLEY): Level-Aufbau, Fällen, Einsammeln, Hindernisse, Ziel
import * as THREE from 'three';
import * as M from './models.js';
import { TREES, UPGRADES, BASE_SPEED, MAX_HEARTS } from './data.js';
import { SFX } from './audio.js';

const HALF = 5.5; // halbe Wegbreite
const LANES = [-4.2, -2.1, 0, 2.1, 4.2];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pathX = (z) => Math.sin(z * 0.045) * 1.6 + Math.sin(z * 0.11 + 1) * 0.6;
const geoCache = {};
function treeGeo(kind, v) { const k = kind + v; if (!geoCache[k]) geoCache[k] = kind === 'small' ? M.smallTreeGeo(v) : kind === 'pine' ? M.pineTreeGeo(v + 10) : M.giantTreeGeo(v + 20); return geoCache[k]; }
const stumpCache = {};
const FADE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, transparent: true, opacity: 0.32, depthWrite: false });

export class Level {
  constructor(scene, game, def, seed) {
    this.scene = scene; this.game = game; this.def = def; this.L = def.length;
    this.g = new THREE.Group(); scene.add(this.g);
    this.R = M.rng(seed);
    this.trees = []; this.obst = []; this.items = []; this.drops = [];
    this.build();
    // Run-Zustand
    this.time = def.time; this.hearts = MAX_HEARTS; this.coinsPicked = 0; this.coinsEarned = 0; this.crystals = 0; this.giants = 0; this.felled = 0; this.woodRun = 0;
    this.started = false; this.ended = false; this.targetX = 0; this.vx = 0; this.fullWarn = 0; this.hardWarn = 0; this.lastPos = new THREE.Vector3();
  }
  add(o, x, y, z) { o.position.set(x, y, z); this.g.add(o); return o; }
  build() {
    const R = this.R, L = this.L, def = this.def;
    // ---------- Boden: Weg in der Mitte, Gras, Böschungen links/rechts
    const len = L + 70, geo = new THREE.PlaneGeometry(48, len, 48, Math.round(len / 1.5)); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, len / 2 - 25);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const dirt = new THREE.Color('#d9b679'), dirt2 = new THREE.Color('#c79c5e'), gA = new THREE.Color('#6fbf48'), gB = new THREE.Color('#4f9a36'), bank = new THREE.Color('#3f8a32');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); const ax = Math.abs(x);
      const h = smooth(6.6, 13, ax) * 3.2 + smooth(13, 24, ax) * 3 + (ax > 6.6 ? M.n3(x * 0.3, 0, z * 0.3) * 0.5 * smooth(6.6, 10, ax) : 0);
      p.setY(i, h);
      const pd = Math.abs(x - pathX(z)); const onPath = 1 - smooth(1.0, 2.0 + 0.4 * M.n3(z * 0.4, 1, x), pd);
      c.copy(gB).lerp(gA, 0.5 + 0.5 * M.n3(x * 0.35, 2, z * 0.35)); c.lerp(bank, smooth(6.6, 9, ax) * 0.6);
      c.lerp(dirt2.clone().lerp(dirt, 0.5 + 0.5 * M.n3(x * 2, 3, z * 2)), onPath * 0.95);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; this.g.add(ground);

    // ---------- Reihen planen
    const rows = []; const step = 7.2 / def.rows;
    for (let z = 15; z < L - 9; z += step * (0.85 + R() * 0.3)) rows.push({ z, kind: 'tree' });
    const pickRow = (pred = () => true) => { for (let i = 0; i < 60; i++) { const r = rows[Math.floor(R() * rows.length)]; if (r.kind === 'tree' && pred(r)) return r; } return null; };
    for (let i = 0; i < def.giants; i++) { const r = pickRow((r) => r.z > 25); if (r) r.kind = 'giant'; }
    for (let i = 0; i < def.obst.log; i++) { const r = pickRow((r) => r.z > 22); if (r) r.kind = 'log'; }
    for (let i = 0; i < def.obst.rock; i++) { const r = pickRow(); if (r) { r.rock = (r.rock || 0) + 1; } }
    for (let i = 0; i < def.obst.thorn; i++) { const r = pickRow((r) => r.z > 18); if (r) { r.thorn = (r.thorn || 0) + 1; } }
    const mixPick = () => { let a = R(), acc = 0; for (const k in def.mix) { acc += def.mix[k]; if (a <= acc) return k; } return 'small'; };
    for (const row of rows) {
      if (row.kind === 'giant') { const side = R() < 0.5 ? -1 : 1; this.addTree('giant', side * (2.4 + R() * 0.6), row.z); continue; }
      if (row.kind === 'log') { const side = R() < 0.5 ? -1 : 1; const ln = 5.6 + R() * 0.8; this.addLog(side * (HALF - ln / 2 + 0.4), row.z, ln); continue; }
      const lanes = LANES.slice().sort(() => R() - 0.5); let li = 0;
      for (let k = 0; k < (row.thorn || 0); k++) this.addObst('thorn', lanes[li++] + (R() - 0.5) * 0.6, row.z + (R() - 0.5));
      for (let k = 0; k < (row.rock || 0); k++) this.addObst('rock', lanes[li++] + (R() - 0.5) * 0.6, row.z + (R() - 0.5));
      const nt = Math.max(0, Math.min(5 - li - 1, 1 + Math.floor(R() * 2.6)));
      for (let k = 0; k < nt; k++) this.addTree(mixPick(), lanes[li++] + (R() - 0.5) * 0.7, row.z + (R() - 0.5) * 1.2);
    }
    // genug Holz sicherstellen
    const need = (def.tasks.find((t) => t.t === 'wood')?.n || 30) * 2.3;
    let total = this.trees.reduce((s, t) => s + t.def.wood, 0), guard = 0;
    while (total < need && guard++ < 80) { const z = 16 + R() * (L - 28), x = LANES[Math.floor(R() * 5)] + (R() - 0.5) * 0.5; if (this.free(x, z, 2.2)) { const k = mixPick(); this.addTree(k, x, z); total += TREES[k].wood; } }
    // ---------- Münzreihen & Kristalle
    for (let i = 0; i < def.coinRows; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = LANES[Math.floor(R() * 5)], z0 = 12 + R() * (L - 26); let ok = true;
        for (let k = 0; k < 6; k++) if (!this.free(x, z0 + k * 1.3, 1.2)) { ok = false; break; }
        if (!ok) continue; for (let k = 0; k < 6; k++) this.addItem('coin', x, z0 + k * 1.3); break;
      }
    }
    for (let i = 0; i < def.crystals; i++) { for (let tries = 0; tries < 40; tries++) { const x = (R() < 0.5 ? -1 : 1) * (4.6 + R() * 0.6), z = 25 + R() * (L - 40); if (this.free(x, z, 1.4)) { this.addItem('crystal', x, z); break; } } }
    // ---------- Ziel & Start
    this.finish = this.add(M.makeFinish(), 0, 0, L); this.finish.rotation.y = 0;
    // Startschild am Wegrand
    const sign = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8), M.mat('#6b4426')); post.position.y = 1.1; post.castShadow = true;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshStandardMaterial({ map: M.labelTexture([[`LEVEL ${def.id}`, 120, '#ffe08a']], { w: 512, h: 200, bg: '#4a2d16' }), transparent: true, side: THREE.DoubleSide }));
    board.position.set(0, 2.0, 0); board.rotation.y = Math.PI; sign.add(post, board); this.add(sign, -4.2, 0, 7); sign.rotation.y = -0.35;
    // ---------- Randbewuchs + Hintergrundwald (Instanzen)
    const bush = new THREE.InstancedMesh(M.bushGeo(5), M.VC, 260), pine = new THREE.InstancedMesh(treeGeo('pine', 0), M.VC, 220), round = new THREE.InstancedMesh(treeGeo('small', 1), M.VC, 160);
    const tuft = new THREE.InstancedMesh(M.grassTuftGeo(), M.VC, 900), fl = new THREE.InstancedMesh(M.flowerGeo(), M.VC, 220);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    let nb = 0, np = 0, nr = 0, nt = 0, nf = 0;
    const hAt = (x) => { const ax = Math.abs(x); return smooth(6.6, 13, ax) * 3.2 + smooth(13, 24, ax) * 3; };
    for (let z = -20; z < L + 40; z += 1.3) for (const sd of [-1, 1]) { if (nb >= 260) break; const x = sd * (6.2 + R() * 1.0); q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 0.8 + R() * 0.6; s.set(sc, sc * (0.8 + R() * 0.4), sc); v.set(x, hAt(x) - 0.1, z); mtx.compose(v, q, s); bush.setMatrixAt(nb++, mtx); }
    for (let i = 0; i < 1200 && (np < 220 || nr < 160); i++) { const sd = R() < 0.5 ? -1 : 1, x = sd * (7.6 + R() * 16), z = -25 + R() * (L + 70); q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 0.9 + R() * 0.7; s.set(sc, sc, sc); v.set(x, hAt(x) - 0.2, z); mtx.compose(v, q, s); if (R() < 0.6 ? np < 220 : nr >= 160) { if (np < 220) pine.setMatrixAt(np++, mtx); } else round.setMatrixAt(nr++, mtx); }
    // Hintergrund hinter dem Ziel
    for (let i = 0; i < 40 && np < 220; i++) { const x = (R() - 0.5) * 30, z = L + 8 + R() * 25; if (Math.abs(x) < 3) continue; q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 1 + R() * 0.6; s.set(sc, sc, sc); v.set(x, 0, z); mtx.compose(v, q, s); pine.setMatrixAt(np++, mtx); }
    for (let i = 0; i < 4000 && (nt < 900 || nf < 220); i++) {
      const x = (R() - 0.5) * 15, z = -15 + R() * (L + 40); if (Math.abs(x - pathX(z)) < 1.8) continue;
      q.setFromEuler(new THREE.Euler(0, R() * 6, 0)); const sc = 0.7 + R() * 0.9; s.set(sc, sc, sc); v.set(x, hAt(x), z); mtx.compose(v, q, s);
      if (R() < 0.82) { if (nt < 900) { tuft.setMatrixAt(nt, mtx); c.setHSL(0.26 + R() * 0.06, 0.6, 0.42 + R() * 0.18); tuft.setColorAt(nt++, c); } }
      else if (nf < 220) { fl.setMatrixAt(nf, mtx); c.set(['#ffffff', '#ffd1e8', '#fff3a0', '#c9b6ff', '#ff9aa8'][Math.floor(R() * 5)]); fl.setColorAt(nf++, c); }
    }
    bush.count = nb; pine.count = np; round.count = nr; tuft.count = nt; fl.count = nf;
    pine.castShadow = round.castShadow = true; bush.receiveShadow = true;
    this.g.add(bush, pine, round, tuft, fl);
    // ---------- Lichtstrahlen durch die Baumkronen
    const rayTex = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,245,200,0.0)'); gr.addColorStop(0.25, 'rgba(255,245,200,0.55)'); gr.addColorStop(1, 'rgba(255,245,200,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 256); const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(cv); })();
    const rayM = new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, side: THREE.DoubleSide, fog: false });
    this.rays = [];
    for (let z = 20; z < L; z += 18 + R() * 14) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + R() * 1.4, 9), rayM); r.position.set((R() - 0.5) * 9, 4, z); r.rotation.set(0, R() * 0.6 - 0.3, 0.45); this.g.add(r); this.rays.push(r); }
    // ---------- schwebende Pollen um den Spieler
    const pn = 140, pg = new THREE.BufferGeometry(), pp = new Float32Array(pn * 3);
    for (let i = 0; i < pn; i++) { pp[i * 3] = (R() - 0.5) * 16; pp[i * 3 + 1] = R() * 5; pp[i * 3 + 2] = R() * 26 - 6; }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.pollen = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fff6c8', size: 0.07, transparent: true, opacity: 0.8, depthWrite: false }));
    this.pollen.frustumCulled = false; this.g.add(this.pollen);
    // Lebenspunkt-Balken für den getroffenen Baum
    const bar = new THREE.Group(); const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.24), new THREE.MeshBasicMaterial({ color: '#2a1a10', transparent: true, opacity: 0.8, depthTest: false, toneMapped: false, fog: false }));
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: '#7dff6a', depthTest: false, transparent: true, toneMapped: false, fog: false })); fill.position.z = 0.001; fill.geometry.translate(0.55, 0, 0); fill.position.x = -0.55;
    bar.add(bg, fill); bar.renderOrder = 10; bg.renderOrder = 10; fill.renderOrder = 11; bar.visible = false; this.g.add(bar); this.bar = { g: bar, fill, t: 0 };
  }
  free(x, z, r) {
    for (const t of this.trees) if (Math.hypot(t.x - x, t.z - z) < t.r + r) return false;
    for (const o of this.obst) { if (o.kind === 'log') { if (Math.abs(o.z - z) < 0.5 + r && x > o.x1 - r && x < o.x2 + r) return false; } else if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false; }
    return true;
  }
  addTree(kind, x, z) {
    const def = TREES[kind], v = Math.floor(this.R() * 4);
    const mesh = new THREE.Mesh(treeGeo(kind, v), M.VC); mesh.castShadow = true; mesh.receiveShadow = true;
    const sc = 0.88 + this.R() * 0.25; mesh.scale.setScalar(sc); mesh.rotation.y = this.R() * 6.28;
    const pivot = new THREE.Group(); pivot.add(mesh); this.add(pivot, x, 0, z);
    this.trees.push({ kind, def, pivot, mesh, x, z, r: def.r * sc, hp: def.hp, state: 'stand', shake: 0, fallT: 0, axis: new THREE.Vector3(), sc });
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
  addItem(kind, x, z) {
    const mesh = kind === 'coin' ? M.makeCoin() : M.makeCrystal(); this.add(mesh, x, kind === 'coin' ? 0.75 : 0.1, z);
    this.items.push({ kind, mesh, pos: mesh.position, live: true, pull: false, ph: this.R() * 6 });
  }
  dispose() {
    this.scene.remove(this.g);
    this.g.traverse((o) => { if (o.isMesh || o.isPoints) { if (!Object.values(geoCache).includes(o.geometry) && o.geometry !== M.LOG_GEO) o.geometry.dispose?.(); } });
  }

  // =================================================================== Spiel-Logik
  tasks() {
    const st = this.game.state, out = [];
    for (const t of this.def.tasks) {
      let cur = 0, ok = false, txt = '';
      if (t.t === 'wood') { cur = Math.min(st.wood, t.n); ok = st.wood >= t.n; txt = `🪵 ${cur}/${t.n}`; }
      if (t.t === 'coins') { cur = this.coinsPicked; ok = cur >= t.n; txt = `🪙 ${Math.min(cur, t.n)}/${t.n}`; }
      if (t.t === 'giant') { cur = this.giants; ok = cur >= t.n; txt = `🌳 ${Math.min(cur, t.n)}/${t.n}`; }
      if (t.t === 'hearts') { ok = this.hearts >= t.n; txt = ok ? '❤️ ok' : '💔'; }
      if (t.t === 'goal') { ok = this.reached; txt = '🏁'; }
      out.push({ ...t, cur, ok, txt });
    }
    return out;
  }
  update(dt, t, hero, input) {
    const g = this.game, st = g.state;
    // Animationen der Welt
    for (const it of this.items) if (it.live && !it.pull) { it.mesh.rotation.y = t * 2.5 + it.ph; if (it.kind === 'coin') it.mesh.position.y = 0.75 + Math.sin(t * 3 + it.ph) * 0.08; }
    for (const r of this.rays) r.material.opacity = 0.22 + 0.08 * Math.sin(t * 0.7 + r.position.z);
    for (const f of this.finish.userData.flags) f.rotation.y = Math.sin(t * 4 + f.position.x) * 0.3;
    const pp = this.pollen.geometry.attributes.position;
    for (let i = 0; i < pp.count; i++) { let z = pp.getZ(i), x = pp.getX(i); const y = pp.getY(i) + Math.sin(t + i) * 0.003; if (z < hero.pos.z - 8) z += 26; if (z > hero.pos.z + 18) z -= 26; pp.setXYZ(i, x + Math.sin(t * 0.5 + i) * 0.004, y, z); }
    pp.needsUpdate = true; this.pollen.position.x = 0;
    this.updateTrees(dt, hero);
    if (!this.started || this.ended) { hero.speed = 0; return; }

    // ---------- Zeit
    this.time -= dt;
    if (this.time <= 10 && Math.ceil(this.time) !== this.lastTick) { this.lastTick = Math.ceil(this.time); if (this.time > 0) SFX.tick(); }
    if (this.time <= 0) { this.time = 0; return this.end('time'); }

    // ---------- Bewegung
    const speedMax = BASE_SPEED * UPGRADES.speed.value(st.up.speed);
    const hold = input.holding() && hero.stun <= 0;
    this.fwd = this.fwd || 0;
    this.fwd += ((hold ? speedMax : 0) - this.fwd) * Math.min(1, dt * (hold ? 5 : 7));
    const dx = input.takeDX(dt);
    if (hero.stun <= 0) this.targetX -= dx * 0.021; // Bildschirm rechts = Welt -x
    this.targetX = Math.max(-HALF + 0.2, Math.min(HALF - 0.2, this.targetX));
    const want = Math.max(-9, Math.min(9, (this.targetX - hero.pos.x) * 12));
    this.vx += (want - this.vx) * Math.min(1, dt * 14);
    this.lastPos.copy(hero.pos);
    hero.pos.x += this.vx * dt; hero.pos.z += this.fwd * dt;
    if (hero.knock) { hero.pos.addScaledVector(hero.knock, dt * 6); hero.knock.multiplyScalar(1 - dt * 6); if (hero.knock.lengthSq() < 0.01) hero.knock = null; }
    this.collide(hero);
    hero.pos.z = Math.max(-2, hero.pos.z);
    if (Math.abs(this.targetX - hero.pos.x) > 1.6) this.targetX = hero.pos.x + Math.sign(this.targetX - hero.pos.x) * 1.6;
    const moved = hero.pos.distanceTo(this.lastPos) / Math.max(dt, 1e-4);
    hero.speed += (moved - hero.speed) * Math.min(1, dt * 10);
    // Blickrichtung
    if (this.chopTarget) hero.targetYaw = Math.atan2(this.chopTarget.x - hero.pos.x, this.chopTarget.z - hero.pos.z);
    else if (moved > 0.4) hero.targetYaw = Math.atan2(this.vx * 0.6, Math.max(0.5, this.fwd));
    else hero.targetYaw = 0;
    // Staub bei hohem Tempo
    if (moved > 4.5 && Math.random() < dt * (moved - 3.5) * 3) g.fx.dustPuff(hero.pos.clone().add(new THREE.Vector3(0, 0, -0.3)), 1, 0.6);

    // ---------- Fällen
    this.chop(hero);
    // ---------- Gegenstände & Magnet
    this.pickups(dt, hero);
    // ---------- Ziel
    if (hero.pos.z >= this.L) { this.reached = true; this.end('goal'); }
  }
  collide(hero) {
    const r = hero.radius, p = hero.pos;
    p.x = Math.max(-HALF, Math.min(HALF, p.x));
    for (const t of this.trees) { if (t.state !== 'stand') continue; const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = t.r + r; if (d < m && d > 1e-4) { p.x = t.x + (dx / d) * m; p.z = t.z + (dz / d) * m; } }
    for (const o of this.obst) {
      if (o.kind === 'log') {
        const cx = Math.max(o.x1, Math.min(o.x2, p.x)); const dx = p.x - cx, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
        if (d < m && d > 1e-4) { p.x = cx + (dx / d) * m; p.z = o.z + (dz / d) * m; if (!this.logHint) { this.logHint = 1; this.game.ui.toast('Umgestürzter Baum – lauf außen herum!'); } }
        continue;
      }
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
      if (o.kind === 'thorn' && d < m + 0.08 && hero.flash <= 0 && !this.ended) this.hitThorn(hero, o);
      if (d < m && d > 1e-4) { p.x = o.x + (dx / d) * m; p.z = o.z + (dz / d) * m; }
    }
  }
  hitThorn(hero, o) {
    const g = this.game, st = g.state;
    this.hearts--; hero.hurt(); SFX.hurt(); g.shake(0.35); g.vibrate(60);
    const away = new THREE.Vector3(hero.pos.x - o.x, 0, hero.pos.z - o.z).normalize(); hero.knock = away.multiplyScalar(1.4);
    this.fwd = 0;
    const lose = Math.min(3, st.wood);
    if (lose > 0) { st.wood -= lose; this.woodRun -= lose; g.onWood(); for (let i = 0; i < lose; i++) this.dropWood(hero.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, 3.5, 2 + Math.random() * 2)); }
    g.fx.leafBurst(new THREE.Vector3(o.x, 0.8, o.z), 8, ['#3d6b2a', '#c41f3a', '#2c4f22']);
    g.ui.toast(lose ? `Autsch! Dornen! −1 ❤️  −${lose} Holz` : 'Autsch! Dornen! −1 ❤️');
    g.ui.runHud();
    if (this.hearts <= 0) this.end('hearts');
  }
  chop(hero) {
    const g = this.game, st = g.state;
    let best = null, bd = 1e9;
    for (const t of this.trees) { if (t.state !== 'stand') continue; const d = Math.hypot(t.x - hero.pos.x, t.z - hero.pos.z) - t.r; if (d < 1.0 && d < bd && t.z > hero.pos.z - 1.2) { bd = d; best = t; } }
    this.chopTarget = best;
    if (!best || hero.stun > 0) return;
    const rate = 1 + (st.up.axe - 1) * 0.06;
    hero.startSwing(() => this.hitTree(best, hero), rate);
  }
  hitTree(t, hero) {
    const g = this.game, st = g.state;
    if (t.state !== 'stand') return;
    const contact = new THREE.Vector3(t.x, 1.0, t.z).add(new THREE.Vector3(hero.pos.x - t.x, 0, hero.pos.z - t.z).normalize().multiplyScalar(t.r));
    if (st.up.axe < t.def.needAxe) {
      SFX.clink(); g.fx.sparkle(contact, 8, '#ffffff', 3); t.shake = 0.3;
      if (performance.now() - this.hardWarn > 2500) { this.hardWarn = performance.now(); g.ui.toast(`Zu hart! Für Baumriesen brauchst du Axt Stufe ${t.def.needAxe}`); }
      return;
    }
    t.hp -= g.axeDamage(); t.shake = 1; SFX.chop(); g.vibrate(12);
    g.fx.chipBurst(contact, 7, new THREE.Vector3(hero.pos.x - t.x, 0, hero.pos.z - t.z).normalize());
    if (Math.random() < 0.6) g.fx.leafBurst(new THREE.Vector3(t.x, 2.8 * t.sc * (t.kind === 'giant' ? 2 : 1), t.z), 3);
    this.bar.tree = t; this.bar.t = 2.2;
    if (t.hp <= 0) this.fell(t, hero);
  }
  fell(t, hero) {
    const g = this.game;
    t.state = 'fall'; t.fallT = 0; SFX.creak();
    const dir = new THREE.Vector3(t.x - hero.pos.x, 0, t.z - hero.pos.z); dir.y = 0; if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize();
    dir.lerp(new THREE.Vector3(Math.sign(t.x || 1) * 0.6, 0, 0.8), 0.5).normalize();
    t.dir = dir; t.axis.set(dir.z, 0, -dir.x);
    // Baumstumpf
    const k = t.kind + t.r.toFixed(2); if (!stumpCache[k]) stumpCache[k] = M.stumpGeo(t.r);
    const stump = new THREE.Mesh(stumpCache[k], M.VC); stump.castShadow = true; stump.receiveShadow = true; this.add(stump, t.x, 0, t.z); t.stump = stump;
    this.bar.t = 0.3;
    this.felled++; g.state.stats.trees++;
    if (t.kind === 'giant') { this.giants++; g.ui.toast('🌳 Baumriese gefällt!', true); }
  }
  updateTrees(dt, hero) {
    const g = this.game;
    for (const t of this.trees) {
      if (t.state === 'stand') { const hide = t.z < hero.pos.z - 0.4 && t.z > hero.pos.z - 6 && Math.abs(t.x - hero.pos.x) < 2.2 + t.r; const m = hide ? FADE : M.VC; if (t.mesh.material !== m) t.mesh.material = m; }
      if (t.state === 'stand' && t.shake > 0) { t.shake = Math.max(0, t.shake - dt * 4); const a = Math.sin(t.shake * 30) * 0.05 * t.shake; t.pivot.rotation.set(a, 0, a * 0.7); }
      if (t.state === 'fall') {
        t.fallT += dt; const k = Math.min(1, t.fallT / 0.95); const ang = (Math.PI / 2 - 0.08) * k * k;
        t.pivot.quaternion.setFromAxisAngle(t.axis, ang);
        if (k >= 1) {
          t.state = 'gone'; t.goneT = 0; SFX.thud(); g.shake(t.kind === 'giant' ? 0.5 : 0.2); g.vibrate(t.kind === 'giant' ? 80 : 30);
          const len = t.kind === 'giant' ? 7 : t.kind === 'pine' ? 3.6 : 3;
          const mid = new THREE.Vector3(t.x, 0.3, t.z).addScaledVector(t.dir, len * 0.5 * t.sc);
          g.fx.dustPuff(mid, 16, 2.4); g.fx.leafBurst(new THREE.Vector3(t.x, 0.6, t.z).addScaledVector(t.dir, len * 0.85 * t.sc), 14);
          this.spawnWood(t, hero, len);
        }
      }
      if (t.state === 'gone' && t.pivot.visible) {
        t.goneT += dt; if (t.goneT > 0.35) { const s = Math.max(0, 1 - (t.goneT - 0.35) / 0.35); t.pivot.scale.set(s, s, s); if (s <= 0) t.pivot.visible = false; }
      }
    }
    // HP-Balken
    const b = this.bar;
    if (b.tree && b.t > 0) { b.t -= dt; const t = b.tree; b.g.visible = true; b.g.position.set(t.x, (t.kind === 'giant' ? 2.6 : 1.7), t.z); b.g.quaternion.copy(g.camera.quaternion); const f = Math.max(0, t.hp / t.def.hp); b.fill.scale.x = Math.max(0.001, f); b.fill.material.color.set(f > 0.5 ? '#7dff6a' : f > 0.25 ? '#ffd23a' : '#ff6a4a'); }
    else b.g.visible = false;
  }
  spawnWood(t, hero, len) {
    const g = this.game, st = g.state; const n = t.def.wood;
    let flying = 0;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(t.x, 0.4, t.z).addScaledVector(t.dir, (0.3 + (i / n) * 0.7) * len * t.sc);
      if (st.wood + flying < g.cap()) {
        flying++;
        const log = M.makeLog(); log.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        const idx = i;
        g.fx.fly(log, p, () => hero.packWorld(), { dur: 0.42 + Math.random() * 0.12, arc: 2.2, delay: 0.05 + i * 0.055, endScale: 0.5, onDone: () => { st.wood++; this.woodRun++; SFX.pop(idx); g.onWood(); } });
      } else this.dropWood(p.clone().setY(0.6), new THREE.Vector3((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2));
    }
    if (flying < n) this.warnFull();
  }
  warnFull() { const g = this.game; if (performance.now() - this.fullWarn > 2500) { this.fullWarn = performance.now(); SFX.full(); g.ui.toast('🎒 Rucksack voll! Ab ins Ziel – oder Rucksack verbessern'); g.ui.packPulse(); } }
  dropWood(pos, vel) {
    const mesh = M.makeLog(); mesh.position.copy(pos); this.g.add(mesh);
    this.items.push({ kind: 'wood', mesh, pos: mesh.position, live: true, pull: false, ph: 0, vel, rest: false, delay: 0.8 });
  }
  pickups(dt, hero) {
    const g = this.game, st = g.state, mag = hero.magnet || 1.2;
    const tgt = new THREE.Vector3();
    for (const it of this.items) {
      if (!it.live) continue;
      if (it.kind === 'wood' && !it.rest) { // fällt zu Boden
        it.vel.y -= 14 * dt; it.pos.addScaledVector(it.vel, dt); it.mesh.rotation.x += dt * 6;
        if (it.pos.y < 0.13) { it.pos.y = 0.13; it.vel.multiplyScalar(0.3); it.vel.y = Math.abs(it.vel.y) > 1 ? -it.vel.y * 0.4 : 0; if (it.vel.lengthSq() < 0.3) { it.rest = true; it.mesh.rotation.set(0, Math.random() * 3, Math.PI / 2); } }
      }
      if (it.delay > 0) { it.delay -= dt; continue; }
      const d = Math.hypot(it.pos.x - hero.pos.x, it.pos.z - hero.pos.z);
      const want = it.kind !== 'wood' || st.wood < g.cap();
      if (!it.pull && want && d < mag + 0.3) it.pull = true;
      if (it.pull) {
        if (!want) { it.pull = false; continue; }
        hero.packWorld(tgt); const dir = tgt.clone().sub(it.pos); const dist = dir.length();
        it.pullV = (it.pullV || 4) + dt * 30; it.pos.addScaledVector(dir.normalize(), Math.min(dist, it.pullV * dt));
        it.mesh.scale.multiplyScalar(1 - dt * 1.5);
        if (dist < 0.35) this.collect(it, hero);
      }
    }
  }
  collect(it, hero) {
    const g = this.game, st = g.state; it.live = false; this.g.remove(it.mesh);
    if (it.kind === 'coin') { this.coinsPicked++; this.coinsEarned += g.coinValue(); st.coins += g.coinValue(); SFX.coin(); g.fx.sparkle(hero.packWorld(), 5); g.ui.hud(); g.ui.runHud(); }
    if (it.kind === 'crystal') { this.crystals++; st.crystals++; SFX.crystal(); g.fx.sparkle(hero.packWorld(), 18, '#7ff0ff', 3.5); g.ui.toast('💎 Kristall gefunden!'); g.ui.hud(); }
    if (it.kind === 'wood') { if (st.wood < g.cap()) { st.wood++; this.woodRun++; SFX.pop(st.wood); g.onWood(); } }
  }
  end(reason) {
    if (this.ended) return; this.ended = true;
    this.game.runEnded(reason);
  }
}

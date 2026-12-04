// ONE MORE RUN – THE LOST WORLD · Phase 1 (spielbarer Prototyp)
// Kreislauf: RUN → SAMMELN → VERKAUFEN → VERBESSERN → NÄCHSTER RUN
import * as THREE from 'three';
import { Base, ZONES, SPAWN } from './base.js';
import { Level } from './level.js';
import { Hero } from './hero.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { UI, $ } from './ui.js';
import { SaveSystem, newState } from './save.js';
import { SFX, setSound, unlockAudio } from './audio.js';
import { Music } from './music.js';
import { UPGRADES, LEVELS, WOOD_PRICE, COIN_VALUE, BASE_SPEED, fmt } from './data.js';

const TUT = [
  'Lauf zum grünen Feld <b>IN DEN WALD</b> 🌲<br><small>Finger auf den Bildschirm halten und in die Richtung ziehen</small>',
  'Bring dein Holz zum <b>VERKAUFEN</b>-Feld 🪵 → 🪙',
  'Kauf dir in der <b>WERKSTATT</b> ein Upgrade 🎒',
  'Stark! Ab in den nächsten Run 🌲',
];
const TUT_ZONE = ['run', 'sell', 'upgrade', 'run'];

class Game {
  constructor() {
    this.test = new URLSearchParams(location.search).has('test');
    this.settings = SaveSystem.settings();
    this.canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
    this.setupLights();
    this.ui = new UI(this);
    this.state = SaveSystem.load() || newState();
    this.base = new Base(this.scene);
    this.hero = new Hero(this.scene); this.hero.onStep = () => SFX.step();
    this.fx = new FX(this.scene);
    this.input = new Input(this.canvas, $('joy'), $('knob'));
    this.input.onFirst = () => { unlockAudio(); this.kickMusic(); };
    this.camPos = new THREE.Vector3(0, 12, -12); this.camLook = new THREE.Vector3(); this.shakeAmt = 0;
    this.mode = 'title'; this.paused = false; this.t = 0; this.zoneIn = {}; this.sellT = 0; this.saveT = 0;
    this.bindUI(); this.applySettings();
    window.addEventListener('resize', () => this.resize()); this.resize();
    this.toTitle();
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => this.frame(now));
    $('loading').classList.add('hidden');
    if (this.test) window.__game = this;
  }
  setupLights() {
    this.hemi = new THREE.HemisphereLight('#fff4e0', '#4e7a3a', 1.15);
    this.sun = new THREE.DirectionalLight('#fff0d0', 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    const sky = (stops) => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.skyDay = sky([[0, '#4fa7ec'], [0.5, '#a9dbf7'], [1, '#fff1d6']]);
    this.skyDusk = sky([[0, '#3a3f8f'], [0.5, '#e98a6a'], [1, '#ffd08a']]);
    this.scene.background = this.skyDay; this.scene.fog = new THREE.Fog('#d8ecd8', 30, 75);
    this.dayCol = { sun: new THREE.Color('#fff0d0'), hemi: new THREE.Color('#fff4e0'), fog: new THREE.Color('#d8ecd8') };
    this.duskCol = { sun: new THREE.Color('#ff9a5a'), hemi: new THREE.Color('#ffb59a'), fog: new THREE.Color('#e8a888') };
  }
  setDusk(k) { // 0 = Tag, 1 = Sonnenuntergang
    this.sun.color.copy(this.dayCol.sun).lerp(this.duskCol.sun, k); this.hemi.color.copy(this.dayCol.hemi).lerp(this.duskCol.hemi, k);
    this.scene.fog.color.copy(this.dayCol.fog).lerp(this.duskCol.fog, k); this.scene.background = k > 0.5 ? this.skyDusk : this.skyDay;
    this.sun.intensity = 2.6 - k * 1.1; this.hemi.intensity = 1.15 - k * 0.35;
  }
  // ------------------------------------------------------------ Werte
  cap() { return UPGRADES.pack.value(this.state.up.pack); }
  axeDamage() { return UPGRADES.axe.value(this.state.up.axe); }
  coinValue() { return COIN_VALUE; }
  save() { SaveSystem.save(this.state); }
  vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* nicht unterstützt */ } }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  onWood() { this.hero.setWood(this.state.wood, this.cap()); this.ui.hud(); if (this.level) this.ui.runHud(); }
  kickMusic() { if (this.settings.music && !document.hidden) Music.start(unlockAudio()); }

  // ------------------------------------------------------------ Modi
  toTitle() {
    this.mode = 'title'; this.pendingEnd = null; this.endLevel();
    ['hud', 'runHud', 'baseHud', 'upSheet', 'lvSheet', 'results', 'pause', 'levelIntro'].forEach((id) => this.ui.show(id, false));
    this.ui.show('title'); $('tContinue').textContent = SaveSystem.has() ? 'WEITERSPIELEN' : 'SPIEL STARTEN'; this.ui.show('tNew', SaveSystem.has());
    this.base.visible = true; this.hero.place(SPAWN.x, SPAWN.z, Math.PI); this.hero.showRing(false); this.hero.setUpgrades(this.state.up); this.hero.setWood(this.state.wood, this.cap());
    this.base.setPile(this.state.stored); this.setDusk(0); Music.setMode('base');
  }
  toBase(from) {
    this.endLevel(); this.mode = 'base'; this.paused = false;
    ['title', 'runHud', 'results', 'levelIntro', 'pause'].forEach((id) => this.ui.show(id, false));
    this.ui.show('hud'); this.ui.show('baseHud'); this.input.showJoy = true;
    this.base.visible = true; this.base.setPile(this.state.stored); this.setDusk(0);
    if (from === 'run') this.hero.place(ZONES.run.x, ZONES.run.z - 2.6, Math.PI); else this.hero.place(SPAWN.x, SPAWN.z, 0);
    this.zoneIn = { run: from === 'run' };
    this.hero.showRing(false); this.hero.setUpgrades(this.state.up); this.hero.setWood(this.state.wood, this.cap());
    $('lvlChip').textContent = '⛺ Lager';
    Music.setMode('base'); this.updateTut(); this.ui.hud(); this.snapCam();
  }
  updateTut() {
    const s = this.state;
    if (s.tut < TUT.length) { this.ui.setHint(TUT[s.tut]); this.base.pointArrow(TUT_ZONE[s.tut]); }
    else { this.base.pointArrow(s.wood > 0 ? 'sell' : null); this.ui.setHint(s.wood > 0 ? 'Holz im Rucksack → ab zum <b>VERKAUFEN</b>' : null); }
  }
  tryStartRun(id) {
    unlockAudio();
    if (this.state.wood > 0) { SFX.error(); this.ui.toast('Verkauf erst dein Holz! 🪵'); this.base.pointArrow('sell'); return; }
    SFX.click(); this.ui.show('lvSheet', false);
    $('fade').classList.add('on');
    setTimeout(() => { this.startRun(id); $('fade').classList.remove('on'); }, 380);
  }
  startRun(id) {
    const def = LEVELS.find((l) => l.id === id);
    this.mode = 'run'; this.paused = false; this.input.showJoy = false; this.input.reset();
    if (this.state.tut === 0 || this.state.tut === 3) { this.state.tut = this.state.tut === 0 ? 1 : 4; }
    this.base.visible = false; this.base.pointArrow(null); this.ui.setHint(null);
    this.state.stats.runs++;
    this.level = new Level(this.scene, this, def, id * 1000 + this.state.stats.runs);
    this.hero.place(0, 1.2, 0); this.hero.showRing(true); this.hero.setUpgrades(this.state.up); this.hero.setWood(this.state.wood, this.cap());
    this.ui.show('baseHud', false); this.ui.show('hud'); this.ui.show('runHud'); $('lvlChip').textContent = `🌲 Level ${def.id}`;
    this.ui.levelIntro(def); this.ui.runHud(); this.snapCam();
    Music.setMode('run'); this.save();
  }
  beginRun() {
    if (!this.level || this.level.started) return;
    this.level.started = true; this.ui.show('levelIntro', false); SFX.start();
    this.ui.toast('LOS! 🌲', true);
  }
  runEnded(reason) {
    // erst auswerten, wenn alle fliegenden Holzstücke im Rucksack gelandet sind
    this.mode = 'result'; this.pendingEnd = { reason, t: 0 };
  }
  finishRun(reason) {
    this.pendingEnd = null;
    const L = this.level, s = this.state, def = L.def;
    const tasks = L.tasks(); const success = reason === 'goal' && tasks.every((t) => t.ok);
    let bonusCoins = 0, bonusCrystals = 0, unlocked = 0;
    if (success) {
      if (!s.done[def.id]) { bonusCoins = def.reward.coins; bonusCrystals = def.reward.crystals; s.done[def.id] = true; } else bonusCoins = Math.round(def.reward.coins * 0.2);
      if (s.unlocked <= def.id) { s.unlocked = def.id + 1; unlocked = def.id + 1; }
      s.coins += bonusCoins; s.crystals += bonusCrystals; s.stats.earned += bonusCoins;
      this.hero.cheer = 2.5; SFX.level(); this.fx.ring(this.hero.pos.clone(), '#ffe27a', 30, 1.4);
    } else if (reason === 'goal') SFX.cash(); else SFX.fail();
    this.mode = 'result'; this.save(); this.ui.hud();
    const r = { reason, success, def, tasks, wood: s.wood, coins: L.coinsEarned, crystals: L.crystals, felled: L.felled, bonusCoins, bonusCrystals, unlocked };
    setTimeout(() => this.ui.results(r), success ? 1300 : 700);
  }
  endLevel() { if (this.level) { this.level.dispose(); this.level = null; } this.fx.clear(); }
  pause(on) { if (this.mode !== 'run' && this.mode !== 'base') return; this.paused = on; this.ui.show('pause', on); this.ui.show('pQuit', this.mode === 'run'); }

  // ------------------------------------------------------------ Basis: Verkaufen & Upgrades
  buyUpgrade(id) {
    const s = this.state, u = UPGRADES[id], l = s.up[id]; if (l >= u.max) return;
    const cost = u.cost(l); if (s.coins < cost) { SFX.error(); this.ui.toast('Nicht genug Münzen – mach noch einen Run! 🌲'); return; }
    s.coins -= cost; s.up[id]++; SFX.buy(); this.vibrate(20);
    this.hero.setUpgrades(s.up); this.hero.setWood(s.wood, this.cap()); this.hero.cheer = 0.9;
    this.fx.ring(this.hero.pos.clone(), '#a8ff8a', 26, 1); this.fx.sparkle(this.hero.pos.clone().setY(1.2), 20, '#fff3a0', 3);
    this.ui.toast(`${u.icon} ${u.name} Stufe ${s.up[id]}: ${u.fmt(u.value(s.up[id]))}`, true);
    if (s.tut === 2) s.tut = 3;
    this.save(); this.ui.hud(); this.ui.renderUpgrades(); this.updateTut();
  }
  sellTick(dt) {
    const s = this.state;
    if (s.wood <= 0) { if (this.selling) this.finishSell(); return; }
    if (!this.selling) { this.selling = { n: 0, coins: 0 }; this.ui.setHint('Holz wird verkauft …'); }
    this.sellT -= dt; if (this.sellT > 0) return;
    this.sellT = Math.max(0.025, 0.09 - this.selling.n * 0.002);
    s.wood--; this.selling.n++; s.stored++;
    const m = this.fx; const L = this.makeFlyLog(); const n = this.selling.n;
    m.fly(L, this.hero.packWorld(), () => this.base.standDrop(), { dur: 0.35, arc: 1.4, endScale: 0.6, onDone: () => {
      SFX.sell(n); this.fx.sparkle(this.base.standDrop(), 3);
      const p = this.base.standDrop().project(this.camera); const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
      if (n % 2 === 0 || s.wood === 0) this.ui.coinFly(x, y, 1);
      s.coins += WOOD_PRICE; s.stats.earned += WOOD_PRICE; this.selling && (this.selling.coins += WOOD_PRICE); this.ui.hud();
      if (n % 3 === 0) this.ui.floatText(x, y - 20, `+${WOOD_PRICE * 3}`);
    } });
    this.hero.setWood(s.wood, this.cap()); this.ui.hud();
  }
  makeFlyLog() { const l = this.base.pileLogs[0].clone(); l.visible = true; l.scale.set(1, 1, 1); return l; }
  finishSell() {
    const total = this.selling.n * WOOD_PRICE; this.selling = null;
    setTimeout(() => { SFX.cash(); this.ui.toast(`+${fmt(total)} Münzen verdient! 🪙`, true); this.base.setPile(this.state.stored); this.fx.dustPuff(this.base.pileTop(), 6, 1); }, 450);
    if (this.state.tut === 1) this.state.tut = 2;
    this.save(); setTimeout(() => this.updateTut(), 500);
  }
  zones() {
    const h = this.hero.pos;
    for (const id in ZONES) {
      const z = ZONES[id], inside = Math.hypot(h.x - z.x, h.z - z.z) < z.r, was = this.zoneIn[id];
      if (inside && !was) {
        if (id === 'upgrade') { SFX.click(); this.ui.renderUpgrades(); this.ui.show('upSheet'); }
        if (id === 'run') { SFX.click(); this.ui.renderLevels(); this.ui.show('lvSheet'); }
        if (id === 'sell' && this.state.wood <= 0) this.ui.toast('Kein Holz im Rucksack – ab in den Wald! 🌲');
      }
      if (!inside && was) { if (id === 'sell' && this.selling) this.finishSell(); if (id === 'upgrade') this.ui.show('upSheet', false); if (id === 'run') this.ui.show('lvSheet', false); }
      if (inside && id === 'sell') this.sellTick(this.dtNow);
      this.zoneIn[id] = inside;
    }
  }

  // ------------------------------------------------------------ Kamera
  camTarget(outPos, outLook) {
    const h = this.hero.pos, portrait = innerHeight > innerWidth;
    if (this.mode === 'run' || this.mode === 'result') {
      outPos.set(h.x * 0.55, 6.6 + (portrait ? 1.2 : 0), h.z - (portrait ? 7.6 : 7));
      outLook.set(h.x * 0.75, 0.6, h.z + 6.5);
    } else if (this.mode === 'title') {
      const a = this.t * 0.08; outPos.set(Math.sin(a) * 15, 10, -Math.cos(a) * 15 + 1); outLook.set(0, 0, 2);
    } else {
      outPos.set(h.x * 0.85, portrait ? 11.5 : 10, h.z - (portrait ? 8.2 : 8)); outLook.set(h.x * 0.9, 0, h.z + 1.8);
    }
  }
  snapCam() { this.camTarget(this.camPos, this.camLook); this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); }
  // ------------------------------------------------------------ Hauptschleife
  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.dtNow = dt;
    if (!this.paused) this.t += dt;
    const t = this.t, h = this.hero;
    if (!this.paused) {
      if (this.mode === 'base') {
        const j = this.input.joy(), sp = BASE_SPEED * UPGRADES.speed.value(this.state.up.speed) * 0.95;
        const vx = -j.x * sp, vz = j.y * sp; const prev = h.pos.clone();
        h.pos.x += vx * dt; h.pos.z += vz * dt; this.base.constrain(h.pos, h.radius);
        const moved = h.pos.distanceTo(prev) / Math.max(dt, 1e-4); h.speed += (moved - h.speed) * Math.min(1, dt * 12);
        if (Math.hypot(vx, vz) > 0.3) h.targetYaw = Math.atan2(vx, vz);
        this.zones();
        this.saveT += dt; if (this.saveT > 10) { this.saveT = 0; this.save(); }
      }
      if (this.mode === 'run' && this.level) {
        if (!this.level.started && this.input.holding()) this.beginRun();
        this.level.update(dt, t, h, this.input);
        if (this.level) { this.ui.runHud(); const k = Math.max(0, 1 - this.level.time / (this.level.def.time * 0.4)); this.setDusk(k * 0.85); }
      }
      if (this.mode === 'result' && this.level) {
        h.speed *= 0.9; this.level.update(dt, t, h, this.input);
        const pe = this.pendingEnd; // warten, bis fallende Bäume und fliegendes Holz angekommen sind
        if (pe) { pe.t += dt; if ((!this.fx.flyers.length && !this.level.trees.some((tr) => tr.state === 'fall')) || pe.t > 4) this.finishRun(pe.reason); }
      }
      if (this.mode === 'title') this.hero.speed = 0;
      if (this.mode === 'base' || this.mode === 'title') this.base.update(dt, t);
      h.update(dt, t); this.fx.update(dt);
    }
    // Kamera folgt weich
    const tp = new THREE.Vector3(), tl = new THREE.Vector3(); this.camTarget(tp, tl);
    const k = 1 - Math.exp(-dt * (this.mode === 'run' ? 7 : 5)); this.camPos.lerp(tp, k); this.camLook.lerp(tl, k);
    this.camera.position.copy(this.camPos);
    if (this.shakeAmt > 0) { this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6); const s = this.shakeAmt * 0.35; this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s)); }
    this.camera.lookAt(this.camLook);
    // Sonne + Schattenbereich folgen dem Spieler
    this.sun.position.set(h.pos.x - 9, 18, h.pos.z - 6); this.sun.target.position.set(h.pos.x, 0, h.pos.z + 4);
    this.renderer.render(this.scene, this.camera);
  }
  resize() {
    const w = innerWidth, hh = innerHeight; this.renderer.setSize(w, hh, false);
    this.camera.aspect = w / hh; this.camera.fov = w / hh < 0.8 ? 62 : 50; this.camera.updateProjectionMatrix();
  }
  applySettings() {
    const s = this.settings; setSound(s.sound);
    if (s.music) { if (Music.playing === false && this.musicReady) this.kickMusic(); } else Music.stop();
    const low = s.quality === 'low';
    this.renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !low; this.sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    $('sMusic').textContent = s.music ? 'AN' : 'AUS'; $('sSound').textContent = s.sound ? 'AN' : 'AUS'; $('sQual').textContent = low ? 'SCHNELL' : 'SCHÖN';
    SaveSystem.saveSettings(s); this.resize();
  }
  // ------------------------------------------------------------ Knöpfe
  bindUI() {
    const on = (id, fn) => ($(id).onclick = (e) => { e.stopPropagation(); unlockAudio(); this.musicReady = true; this.kickMusic(); fn(); });
    on('tContinue', () => { SFX.click(); this.toBase('title'); });
    on('tNew', () => { SFX.click(); this.confirm('Neues Spiel?', 'Dein bisheriger Fortschritt wird gelöscht.', () => { SaveSystem.clear(); this.state = newState(); this.save(); this.toBase('title'); }); });
    on('tSet', () => { SFX.click(); this.ui.show('settings'); });
    on('btnMenu', () => { SFX.click(); this.pause(true); });
    on('pResume', () => { SFX.click(); this.pause(false); });
    on('pQuit', () => { SFX.click(); this.pause(false); if (this.level) this.level.end('quit'); });
    on('pSet', () => { SFX.click(); this.ui.show('settings'); });
    on('pTitle', () => { SFX.click(); this.save(); this.paused = false; this.toTitle(); });
    on('sMusic', () => { this.settings.music = !this.settings.music; this.applySettings(); if (this.settings.music) this.kickMusic(); });
    on('sSound', () => { this.settings.sound = !this.settings.sound; this.applySettings(); SFX.click(); });
    on('sQual', () => { this.settings.quality = this.settings.quality === 'low' ? 'high' : 'low'; this.applySettings(); SFX.click(); });
    on('sDel', () => { SFX.click(); this.confirm('Spielstand löschen?', 'Alles wird zurückgesetzt.', () => { SaveSystem.clear(); this.state = newState(); this.ui.show('settings', false); this.toTitle(); }); });
    on('sClose', () => { SFX.click(); this.ui.show('settings', false); });
    on('upX', () => { SFX.click(); this.ui.show('upSheet', false); });
    on('lvX', () => { SFX.click(); this.ui.show('lvSheet', false); });
    on('resBtn', () => { SFX.click(); $('fade').classList.add('on'); setTimeout(() => { this.toBase('run'); $('fade').classList.remove('on'); }, 380); });
    on('cNo', () => { SFX.click(); this.ui.show('confirm', false); });
    on('cYes', () => { SFX.click(); this.ui.show('confirm', false); this.confirmFn && this.confirmFn(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { Music.stop(); this.save(); if (this.mode === 'run' && this.level?.started && !this.level.ended) this.pause(true); } else this.kickMusic(); });
  }
  confirm(title, text, fn) { $('cTitle').textContent = title; $('cText').textContent = text; this.confirmFn = fn; this.ui.show('confirm'); }
}

document.fonts.load('40px "Lilita One"').catch(() => {}).finally(() => { window.game = new Game(); });

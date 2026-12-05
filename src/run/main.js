// ONE MORE RUN – THE LOST WORLD · Update 2.0
// Kreislauf: RUN → SAMMELN → VERKAUFEN/VERARBEITEN → VERBESSERN & BAUEN → NÄCHSTER RUN
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Base, ZONES, SPAWN, SPOTS } from './base.js';
import { Level } from './level.js';
import { Hero } from './hero.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { UI, $ } from './ui.js';
import { SaveSystem, newState } from './save.js';
import { SFX, setSound, unlockAudio } from './audio.js';
import { Music } from './music.js';
import { UPGRADES, LEVELS, WOOD_PRICE, COIN_VALUE, BASE_SPEED, RES, ANIMALS, FISH, ARTIFACTS, MEDALS, TROPHIES, FISH_UP, BUILDINGS, BUILD_ORDER, fmtDur, fmtLeft, medalFor, xpLevel, sectionOf, fmt } from './data.js';
import { ensureXmas, xmasActive, trackXmas, xmasAlerts, openDoor, DOORS, SKINS, SKIN_ORDER, rewardText, Snow } from './xmas.js';
import { CtrlEditor } from './ctrledit.js';
import { ensureQuests, trackQuest, claimable, questDef, priceMult, xpMult, bookProgress, fishParams, rollFish, fishPrice } from './meta.js';
import { B, lvl, canBuild, nextLevel, startBuild, finishBuild, buildLeft, buildProg, rushCost, tickEconomy, offlineProgress, putStore, sellPrice, upCap, ensureOffers, shipSend, shipClaim, shipReady, affordable, nextGoal, storeN, storeCap } from './island.js';

const wrap = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const TUT = [
  'Lauf mit dem <b>Joystick</b> zum grünen Feld <b>IN DEN WALD</b> 🌲<br><small>Am PC: WASD / Pfeiltasten</small>',
  'Bring dein Holz zum <b>VERKAUFEN</b>-Feld 🪵 → 🪙',
  'Kauf dir in der <b>WERKSTATT</b> ein Upgrade 🎒',
  'Stark! Tipp Gebäude an, um sie zu öffnen. Ab in den nächsten Run 🌲',
];
const TUT_ZONE = ['run', 'sell', 'upgrade', 'run'];
const LOOKS = {
  valley: { sky: [[0, '#4fa7ec'], [0.5, '#a9dbf7'], [1, '#fff1d6']], fog: '#d8ecd8', sun: '#fff0d0', hemi: '#fff4e0', ground: '#4e7a3a', sunI: 2.6, hemiI: 1.15, near: 30, far: 75 },
  river: { sky: [[0, '#4a9ee0'], [0.5, '#9fd6f0'], [1, '#e6f6ff']], fog: '#cfe6ea', sun: '#fff4e0', hemi: '#eef8ff', ground: '#3e7050', sunI: 2.5, hemiI: 1.2, near: 28, far: 72 },
  ancient: { sky: [[0, '#2a4a5a'], [0.5, '#5f8a7a'], [1, '#bfe0c8']], fog: '#9fc0b0', sun: '#e8fff0', hemi: '#c8f0dc', ground: '#2a4a38', sunI: 2.0, hemiI: 1.0, near: 22, far: 62 },
};

// ---------------------------------------------------------------- Angel-Minispiel: warten → Biss → im richtigen Moment ziehen
class Fishing {
  constructor(game) { this.g = game; this.on = false; }
  open() { const s = this.g.state; if (lvl(s, 'hafen') < 1) return; this.on = true; this.g.ui.close(); this.g.ui.show('fishUI'); this.cast(); }
  close() { this.on = false; this.g.ui.show('fishUI', false); this.g.save(); this.g.ui.openBuilding('hafen', 'use'); }
  cast() {
    const p = fishParams(this.g.state); this.p = p; this.state = 'wait'; this.t = 0; this.wait = p.wait[0] + Math.random() * (p.wait[1] - p.wait[0]);
    $('fishMsg').textContent = 'Warte auf einen Biss …'; $('fishBtn').textContent = 'WARTEN …'; $('fishBtn').className = 'big dim'; $('fishMeter').classList.add('hidden'); $('fishBob').className = 'bob';
  }
  bite() {
    this.state = 'reel'; this.t = 0; SFX.bite(); this.g.vibrate(40);
    const w = this.p.zone; this.z0 = 0.08 + Math.random() * (0.84 - w); this.z1 = this.z0 + w; this.x = 0; this.dir = 1;
    $('fishZone').style.left = `${this.z0 * 100}%`; $('fishZone').style.width = `${w * 100}%`;
    $('fishMsg').textContent = 'BISS! Tippe ZIEHEN, wenn der Zeiger im grünen Bereich ist!'; $('fishBtn').textContent = 'ZIEHEN!'; $('fishBtn').className = 'big gold'; $('fishMeter').classList.remove('hidden'); $('fishBob').className = 'bob bite';
  }
  press() {
    if (this.state === 'wait') { $('fishMsg').textContent = 'Zu früh – Geduld!'; return; }
    if (this.state !== 'reel') return;
    const g = this.g, s = g.state; this.state = 'done'; this.t = 0; SFX.reel();
    if (this.x >= this.z0 && this.x <= this.z1) {
      const k = rollFish(s); s.fish[k] = (s.fish[k] || 0) + 1; s.stats.fish = (s.stats.fish || 0) + 1;
      g.discover('fish', k); g.track('fish');
      $('fishMsg').innerHTML = `${FISH[k].icon} <b>${FISH[k].name}</b> gefangen! (${fishPrice(s, k)} Münzen wert)`; SFX.cash();
      if (FISH[k].rare) { g.ui.toast(`✨ Selten! ${FISH[k].icon} ${FISH[k].name}`, true); SFX.level(); }
    } else { $('fishMsg').textContent = 'Entwischt! Nächster Versuch …'; SFX.error(); }
    $('fishBtn').className = 'big dim'; $('fishBtn').textContent = '…'; $('fishBob').className = 'bob';
  }
  update(dt) {
    if (!this.on) return; this.t += dt;
    if (this.state === 'wait' && this.t > this.wait) this.bite();
    else if (this.state === 'reel') {
      this.x += this.dir * dt * this.p.speed; if (this.x > 1) { this.x = 1; this.dir = -1; } if (this.x < 0) { this.x = 0; this.dir = 1; }
      $('fishPtr').style.left = `${this.x * 100}%`;
      if (this.t > 4.5) { this.state = 'done'; this.t = 0; $('fishMsg').textContent = 'Zu lange gewartet – der Fisch ist weg.'; $('fishBtn').className = 'big dim'; }
    } else if (this.state === 'done' && this.t > 1.6) this.cast();
  }
}

class Game {
  constructor() {
    this.test = new URLSearchParams(location.search).has('test');
    this.settings = SaveSystem.settings();
    this.canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    // weiche Spiegelung für glänzende Münzen & Kristalle
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.3; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
    this.setupLights();
    this.ui = new UI(this);
    this.state = SaveSystem.load() || newState(); ensureQuests(this.state);
    this.base = new Base(this.scene); this.base.sync(this.state);
    this.hero = new Hero(this.scene); this.hero.onStep = () => SFX.step(); this.hero.onLand = () => { SFX.land(); this.fx.dustPuff(this.hero.pos.clone(), 5, 0.8); };
    this.fx = new FX(this.scene); this.snow = new Snow(this.scene);
    this.fishing = new Fishing(this);
    this.input = new Input(this.canvas, $('joy'), $('knob'));
    this.input.onFirst = () => { unlockAudio(); this.kickMusic(); };
    this.input.onTap = (x, y) => this.tap(x, y);
    this.camPos = new THREE.Vector3(0, 12, -12); this.camLook = new THREE.Vector3(); this.shakeAmt = 0; this.camYaw = 0;
    this.mode = 'title'; this.paused = false; this.t = 0; this.zoneIn = {}; this.sellT = 0; this.saveT = 0; this.ecoT = 0; this.vel = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.ctrlEdit = new CtrlEditor(this);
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
    Object.assign(this.sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    const sky = (stops) => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.skies = {}; for (const k in LOOKS) this.skies[k] = sky(LOOKS[k].sky);
    this.skyDusk = sky([[0, '#3a3f8f'], [0.5, '#e98a6a'], [1, '#ffd08a']]);
    this.scene.fog = new THREE.Fog('#d8ecd8', 30, 75);
    this.duskCol = { sun: new THREE.Color('#ff9a5a'), hemi: new THREE.Color('#ffb59a'), fog: new THREE.Color('#e8a888') };
    this.setLook('valley');
  }
  setLook(k) { this.look = LOOKS[k] || LOOKS.valley; this.lookKey = k; this.setDusk(0); }
  setDusk(d) { // 0 = Tag, 1 = Sonnenuntergang (nur in Countdown-Leveln)
    const L = this.look;
    this.sun.color.set(L.sun).lerp(this.duskCol.sun, d); this.hemi.color.set(L.hemi).lerp(this.duskCol.hemi, d); this.hemi.groundColor.set(L.ground);
    this.scene.fog.color.set(L.fog).lerp(this.duskCol.fog, d); this.scene.fog.near = L.near; this.scene.fog.far = L.far;
    this.scene.background = d > 0.5 ? this.skyDusk : this.skies[this.lookKey];
    this.sun.intensity = L.sunI - d * 1.1; this.hemi.intensity = L.hemiI - d * 0.35;
  }
  // ------------------------------------------------------------ Werte & Helfer
  cap() { return UPGRADES.pack.value(this.state.up.pack); }
  bagN() { let n = 0; for (const k in this.state.bag) n += this.state.bag[k]; return n; }
  axeDamage() { return UPGRADES.axe.value(this.state.up.axe); }
  coinValue() { return COIN_VALUE; }
  hasRes(need) { const s = this.state; for (const k in need) { const have = k === 'coins' ? s.coins : (s.store[k] || 0) + (s.bag[k] || 0); if (have < need[k]) return false; } return true; }
  spendRes(need) { const s = this.state; for (const k in need) { if (k === 'coins') { s.coins -= need[k]; continue; } let n = need[k]; const a = Math.min(n, s.store[k] || 0); s.store[k] = (s.store[k] || 0) - a; n -= a; if (n > 0) s.bag[k] -= n; } }
  save() { SaveSystem.save(this.state); }
  vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* nicht unterstützt */ } }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  onWood() { this.hero.setWood(this.bagN(), this.cap()); this.ui.hud(); if (this.level) this.ui.runHud(); }
  kickMusic() { if (this.settings.music && !document.hidden) Music.start(unlockAudio()); }
  track(ev, n = 1) {
    const done = trackQuest(this.state, ev, n);
    for (const d of done) { this.ui.toast(`📜 Auftrag erledigt: ${d.txt}`, true); SFX.level(); }
    const xd = trackXmas(this.state, ev, n, this.now());
    for (const k of xd) { this.ui.toast(`🎄 Türchen ${k} geschafft – Belohnung am Weihnachtsbaum abholen!`, true); SFX.level(); }
    if (done.length || xd.length) this.badges();
  }
  now() { return this.fakeNow || new Date(); } // Datum (für Tests überschreibbar)
  refreshXmas() {
    const on = xmasActive(this.now()); ensureXmas(this.state, this.now());
    this.base.setXmas(on); this.snow.visible = on && this.mode !== 'run'; this.ui.show('sbXmas', on); this.badges();
  }
  discover(cat, key) {
    const b = this.state.book[cat]; if (!b || b[key]) return; b[key] = true;
    const d = cat === 'animals' ? ANIMALS[key] : cat === 'fish' ? FISH[key] : cat === 'res' ? RES[key] : ARTIFACTS[key];
    if (d && this.mode !== 'title') this.ui.toast(`📖 Neu im Sammelbuch: ${d.icon} ${d.name}`);
  }
  // ------------------------------------------------------------ Modi
  toTitle() {
    this.mode = 'title'; this.pendingEnd = null; this.endLevel(); this.ui.close(); this.fishing.on = false;
    ['hud', 'runHud', 'baseHud', 'lvSheet', 'results', 'pause', 'levelIntro', 'btnJump', 'bossBar', 'fishUI'].forEach((id) => this.ui.show(id, false));
    this.ui.show('title'); $('tContinue').textContent = SaveSystem.has() ? 'WEITERSPIELEN' : 'SPIEL STARTEN'; this.ui.show('tNew', SaveSystem.has());
    this.input.visibleJoy = false; this.input.showJoy = false;
    this.base.visible = true; this.base.sync(this.state); this.hero.place(SPAWN.x, SPAWN.z, Math.PI); this.hero.showRing(false); this.heroLook();
    this.setLook('valley'); this.camYaw = 0; Music.setMode('base'); this.refreshXmas();
  }
  heroLook() { this.hero.setSkin(this.state.skins[this.state.skin] ? this.state.skin : 'explorer'); this.hero.magnetBonus = 0; this.hero.setUpgrades(this.state.up); this.hero.setWood(this.bagN(), this.cap()); }
  toBase(from) {
    this.endLevel(); this.mode = 'base'; this.paused = false; ensureQuests(this.state);
    ['title', 'runHud', 'results', 'levelIntro', 'pause', 'btnJump', 'bossBar'].forEach((id) => this.ui.show(id, false));
    this.ui.show('hud'); this.ui.show('baseHud'); this.input.showJoy = true; this.input.visibleJoy = true; this.input.reset();
    this.base.visible = true; this.base.sync(this.state); this.setLook('valley'); this.camYaw = 0;
    if (from === 'run') this.hero.place(ZONES.run.x, ZONES.run.z - 2.8, Math.PI); else this.hero.place(SPAWN.x, SPAWN.z, 0);
    this.zoneIn = { run: from === 'run' }; this.vel.set(0, 0, 0);
    this.hero.showRing(false); this.heroLook();
    $('lvlChip').textContent = `${sectionOf(Math.min(this.state.unlocked, 30)).icon} Level ${Math.min(this.state.unlocked, 30)}`; this.ui.goal();
    Music.setMode('base'); this.updateTut(); this.ui.hud(); this.snapCam(); this.refreshXmas();
    if (from === 'run' && this.unlockShow) { const u = this.unlockShow; this.unlockShow = null; setTimeout(() => this.showUnlock(u), 700); }
    if (from === 'title') { this.checkBuild(true); const r = offlineProgress(this.state, Date.now()), notes = this.state._notes || []; this.state._notes = null; if (r || notes.length) { this.ui.offline(r, notes); this.base.sync(this.state); } this.save(); }
  }
  // Freischalt-Animation nach der Rückkehr: neue Welt (nach Boss) oder neuer Bauplatz
  showUnlock(u) {
    if (this.mode !== 'base') return;
    if (u.world) { SFX.unlock(); this.ui.banner(`${u.world.icon} ${u.world.name}`, 'Neue Welt freigeschaltet! Neue Rohstoffe & Gebäudestufen', 'world'); this.celebrate(this.hero.pos); this.fx.sparkle(this.hero.pos.clone().setY(2), 40, '#b8f4ff', 5); }
    for (const [i, id] of (u.plots || []).entries()) setTimeout(() => { if (this.mode !== 'base') return; SFX.unlock(); this.ui.banner(`${B[id].icon} Neuer Bauplatz`, `${B[id].name}: ${B[id].role.split('.')[0]}.`); this.base.pop(id); this.celebrate(SPOTS[id]); this.badges(); }, (u.world ? 3600 : 0) + i * 3600);
  }
  badges() {
    const s = this.state, x = xmasAlerts(s, this.now()), now = Date.now();
    const b = { markt: s.markt.bank >= 50, hafen: shipReady(s, now) > 0 };
    for (const id of BUILD_ORDER) if (!s.build && canBuild(s, id).ok && affordable(s, nextLevel(s, id).cost) && lvl(s, id) === 0) b[id] = true; // neuer Bauplatz frei + bezahlbar
    this.base.setBadges(claimable(s), b, x); $('sbXmas').classList.toggle('ping', x > 0);
    $('sbIsland').classList.toggle('ping', !s.build && BUILD_ORDER.some((id) => canBuild(s, id).ok && affordable(s, nextLevel(s, id).cost)) || shipReady(s, now) > 0);
    $('sbQuests').classList.toggle('ping', claimable(s) > 0);
  }
  updateTut() {
    const s = this.state;
    if (s.tut < TUT.length) { this.ui.setHint(TUT[s.tut]); this.base.pointArrow(TUT_ZONE[s.tut]); }
    else { const w = s.bag.wood || 0; this.base.pointArrow(w > 0 ? 'sell' : null); this.ui.setHint(w > 0 ? 'Holz im Rucksack → ab zum <b>VERKAUFEN</b>' : null); }
  }
  tryStartRun(id) {
    unlockAudio(); const def = LEVELS.find((l) => l.id === id); if (!def || id > this.state.unlocked) return;
    SFX.click(); this.ui.show('lvSheet', false); this.ui.close();
    if (this.bagN() > 0) this.stashBag(true, true); // Rucksack automatisch ins Lager
    $('fade').classList.add('on');
    setTimeout(() => { this.startRun(id); $('fade').classList.remove('on'); }, 380);
  }
  startRun(id) {
    const def = LEVELS.find((l) => l.id === id);
    this.mode = 'run'; this.paused = false; this.input.showJoy = true; this.input.visibleJoy = true; this.input.reset();
    if (this.state.tut === 0 || this.state.tut === 3) this.state.tut = this.state.tut === 0 ? 1 : 4;
    this.base.visible = false; this.base.pointArrow(null); this.ui.setHint(null); this.snow.visible = false;
    this.state.stats.runs++;
    this.setLook(def.sec);
    this.level = new Level(this.scene, this, def, id * 1000 + this.state.stats.runs);
    const st = this.level.start; this.hero.place(st.x, st.z, 0); this.camYaw = 0; this.hero.showRing(true); this.heroLook();
    this.ui.show('baseHud', false); this.ui.show('hud'); this.ui.show('runHud'); this.ui.show('btnJump');
    $('lvlChip').textContent = `${sectionOf(def.id).icon} ${def.boss ? 'BOSS' : `Level ${def.id}`}`;
    this.ui.bossBar(this.level.boss || null);
    this.ui.levelIntro(def); this.ui.runHud(); this.snapCam();
    Music.setMode('run'); this.save();
  }
  beginRun() {
    if (!this.level || this.level.started) return;
    this.level.started = true; this.ui.show('levelIntro', false); SFX.start();
    this.ui.toast(this.level.boss ? `👑 ${this.level.boss.name}!` : 'LOS! 🌲', true);
  }
  runEnded(reason) { this.mode = 'result'; this.pendingEnd = { reason, t: 0 }; }
  finishRun(reason) {
    this.pendingEnd = null;
    const L = this.level, s = this.state, def = L.def;
    const tasks = L.tasks(); const success = reason === 'goal' && tasks.every((t) => t.ok);
    const time = L.elapsed;
    const r = { reason, success, def, tasks, time, gathered: { ...L.gathered }, coins: Math.round(L.coinsEarned), crystals: L.crystals, felled: L.felled, artifacts: L.artifacts, bonusCoins: 0, bonusCrystals: 0, medalBonus: 0, xp: 0, unlocked: 0 };
    if (success) {
      const first = !s.done[def.id];
      if (first) { r.bonusCoins = def.reward.coins; r.bonusCrystals = def.reward.crystals; s.done[def.id] = true; } else r.bonusCoins = Math.round(def.reward.coins * 0.2);
      if (!def.countdown) {
        const m = medalFor(def, time); r.medal = m;
        if (m) { const old = s.medal[def.id], better = !old || MEDALS[m].rank > MEDALS[old].rank; r.medalBonus = Math.round(def.reward.coins * MEDALS[m].bonus * (better ? 1 : 0.2)); if (better) s.medal[def.id] = m; if (m === 'gold') this.track('gold'); }
      }
      if (!s.best[def.id] || time < s.best[def.id]) { r.record = !!s.best[def.id]; s.best[def.id] = Math.round(time * 10) / 10; }
      if (def.boss) { if (!s.bosses[def.boss]) { s.bosses[def.boss] = true; r.trophy = def.boss; } this.discover('animals', def.boss); this.track('boss'); }
      // Nebenaufgaben: Belohnung pro Level nur einmal
      s.sides = s.sides || {}; const sd = (s.sides[def.id] = s.sides[def.id] || {});
      r.sides = L.sides().map((x) => { const had = !!sd[x.k], paid = x.ok && !had; if (paid) { sd[x.k] = true; s.crystals += x.reward.crystals || 0; r.sideCrystals = (r.sideCrystals || 0) + (x.reward.crystals || 0); } return { ...x, had, paid }; });
      const lv0 = xpLevel(s.xp);
      r.xp = Math.round((20 + def.id * 4 + (r.medal ? MEDALS[r.medal].xp : 0) + (def.boss ? 200 : 0)) * xpMult(s)); s.xp += r.xp;
      if (xpLevel(s.xp) > lv0) r.lvUp = xpLevel(s.xp);
      if (s.unlocked <= def.id) {
        s.unlocked = def.id + 1; r.unlocked = def.id + 1;
        const plots = BUILD_ORDER.filter((id) => B[id].unlock === s.unlocked && !B[id].needs);
        if (def.boss || plots.length) this.unlockShow = { world: def.boss && s.unlocked <= LEVELS.length ? sectionOf(s.unlocked) : null, plots };
      }
      s.coins += r.bonusCoins + r.medalBonus; s.crystals += r.bonusCrystals; s.stats.earned += r.bonusCoins + r.medalBonus;
      this.track('win');
      this.hero.cheer = 2.5; SFX.level(); this.fx.ring(this.hero.pos.clone(), '#ffe27a', 30, 1.4);
    } else if (reason === 'goal') SFX.cash(); else if (reason !== 'hearts') SFX.fail();
    this.mode = 'result'; this.save(); this.ui.hud();
    setTimeout(() => this.ui.results(r), success ? 1300 : 900);
  }
  endLevel() { if (this.level) { this.level.dispose(); this.level = null; } this.fx.clear(); this.ui.show('bossBar', false); }
  pause(on) { if (this.mode !== 'run' && this.mode !== 'base') return; this.paused = on; this.ui.show('pause', on); this.ui.show('pQuit', this.mode === 'run'); }

  // ------------------------------------------------------------ Basis: Antippen von Gebäuden
  tap(x, y) {
    if (this.mode !== 'base' || this.paused || this.fishing.on) return;
    if (!$('bSheet').classList.contains('hidden') || !$('lvSheet').classList.contains('hidden')) return;
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    const hits = this.ray.intersectObjects(this.base.clickables, true);
    for (const h of hits) {
      let o = h.object; while (o && !o.userData.click) o = o.parent;
      if (!o || !o.visible) continue;
      const id = o.userData.click; SFX.click();
      if (id === 'upgrade') this.ui.openBuilding('werkstatt', 'use');
      else if (B[id]) this.ui.openBuilding(id);
      else if (id === 'xmas') this.ui.open('xmas');
      else if (id === 'sell') { this.ui.toast('Stell dich aufs VERKAUFEN-Feld – dann wird dein Holz verkauft 🪵'); this.base.pointArrow('sell'); }
      else this.ui.open(id);
      return;
    }
  }
  // ------------------------------------------------------------ Lager & Verkaufen
  stashBag(all = true, silent = false) {
    const s = this.state; let n = 0;
    let sold = 0, coins = 0;
    for (const k of Object.keys(s.bag)) { if (!all && k === 'wood') continue; const v = s.bag[k]; if (v > 0) { const r = putStore(s, k, v); n += r.stored; sold += r.sold; coins += r.coins; } delete s.bag[k]; }
    if (sold) { this.ui.toast(`📦 Lager voll! ${sold} Teile direkt verkauft (+${fmt(coins)} 🪙) – Lagerhaus ausbauen!`, true); SFX.cash(); this.ui.hud(); }
    if (!n) { if (sold) { this.onWood(); this.save(); } return 0; }
    SFX.pop(2); this.onWood(); this.base.sync(s); this.fx.dustPuff(this.base.pileTop(), 6, 1);
    if (!silent) this.ui.toast(`📦 ${n} Teile ins Lager gebracht`); else this.ui.toast(`🎒 Rucksack ins Lager gebracht (${n})`);
    this.save(); this.ui.refreshSheet(); return n;
  }
  sellStore(k) {
    const s = this.state, keys = k ? [k] : Object.keys(s.store); let coins = 0, wood = 0;
    for (const r of keys) { const n = s.store[r] || 0; if (!n || !RES[r]) continue; coins += sellPrice(s, r) * n; if (r === 'wood') wood += n; s.store[r] = 0; }
    if (!coins) return;
    s.coins += coins; s.stats.earned += coins; if (wood) this.track('sell', wood);
    SFX.cash(); this.ui.toast(`+${fmt(coins)} Münzen 🪙`, true); this.ui.coinFly(innerWidth / 2, innerHeight * 0.6, Math.min(12, 3 + Math.floor(coins / 100)));
    this.base.sync(s); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  // ------------------------------------------------------------ Bauen (mit Bauzeit)
  buildStart(id) {
    const s = this.state, c = canBuild(s, id); if (!c.ok) { SFX.error(); this.ui.toast(c.why); return; }
    const nx = nextLevel(s, id); if (!affordable(s, nx.cost)) { SFX.error(); this.ui.toast('Dir fehlen noch Rohstoffe oder Münzen'); return; }
    this.spendRes(nx.cost); startBuild(s, id); SFX.upgrade(); this.vibrate(20);
    const P = SPOTS[id]; this.fx.dustPuff(new THREE.Vector3(P.x, 0.3, P.z), 14, 2.2); this.base.sync(s); this.updateBuildTimer();
    this.ui.toast(`🏗️ ${B[id].name} Stufe ${s.build.to}: Bau gestartet (${fmtDur(nx.time)})`, true);
    this.onWood(); this.badges(); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  rushBuild() {
    const s = this.state; if (!s.build) return; const c = rushCost(s);
    if (s.crystals < c) { SFX.error(); this.ui.toast(`Du brauchst ${c} 💎`); return; }
    s.crystals -= c; s.build.end = Date.now(); this.checkBuild(); this.ui.hud();
  }
  // fertige Bauaufträge abschließen (auch nach Neustart: Zeit ist echte Uhrzeit)
  checkBuild(silent = false) {
    const s = this.state, b = finishBuild(s, Date.now()); if (!b) return;
    const d = B[b.id]; this.base.sync(s); this.heroLook(); this.badges(); this.save();
    if (silent || this.mode !== 'base') { this.ui.toast(`${d.icon} ${d.name} Stufe ${b.to} ist fertig!`, true); return; }
    SFX.built(); this.base.pop(b.id); this.celebrate(SPOTS[b.id]); this.fx.dustPuff(new THREE.Vector3(SPOTS[b.id].x, 0.4, SPOTS[b.id].z), 18, 2.6);
    this.ui.banner(`${d.icon} ${d.name}`, `Stufe ${b.to} fertig! ${d.levels[b.to].eff}`);
    this.ui.refreshSheet(); this.ui.hud();
  }
  updateBuildTimer() { const s = this.state; if (!s.build) return; this.base.setTimer(fmtLeft(buildLeft(s)), buildProg(s)); }
  collectMarket() {
    const s = this.state, n = Math.floor(s.markt.bank); if (n < 1) return;
    s.markt.bank -= n; s.coins += n; s.stats.earned += n; SFX.cash();
    const p = this.screenOf(SPOTS.markt.x, 3, SPOTS.markt.z); this.ui.coinFly(p.x, p.y, Math.min(14, 3 + Math.floor(n / 50)));
    this.ui.toast(`+${fmt(n)} Münzen vom Marktplatz`, true); this.badges(); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  sendShip(i) {
    const s = this.state, r = shipSend(s, +i); if (!r.ok) { SFX.error(); this.ui.toast(r.why); return; }
    SFX.upgrade(); this.ui.toast('⛵ Das Schiff legt ab!', true); this.base.sync(s); this.onWood(); this.badges(); this.save(); this.ui.refreshSheet();
  }
  claimShips() {
    const s = this.state, r = shipClaim(s); if (!r.n) return;
    SFX.cash(); const p = this.screenOf(SPOTS.hafen.x, 2, SPOTS.hafen.z); this.ui.coinFly(p.x, p.y, Math.min(14, 4 + r.n * 3));
    this.ui.toast(`⚓ ${r.n} Schiff${r.n > 1 ? 'e' : ''} zurück: +${fmt(r.coins)} 🪙${r.crystals ? ` +${r.crystals} 💎` : ''}`, true);
    this.base.sync(s); this.badges(); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  sellFish(k) {
    const s = this.state, keys = k ? [k] : Object.keys(s.fish); let coins = 0;
    for (const f of keys) { const n = s.fish[f] || 0; if (!n) continue; coins += fishPrice(s, f) * n; s.fish[f] = 0; }
    if (!coins) return; s.coins += coins; s.stats.earned += coins; SFX.cash(); this.ui.toast(`+${fmt(coins)} Münzen für Fische 🐟`, true); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  buyFishUp(id) {
    const s = this.state, u = FISH_UP[id], l = s.dock.up[id]; if (!u || l >= u.max) return; const c = u.cost(l);
    if (s.coins < c) { SFX.error(); this.ui.toast('Nicht genug Münzen'); return; }
    s.coins -= c; s.dock.up[id]++; SFX.buy(); this.ui.toast(`${u.icon} ${u.name} Stufe ${s.dock.up[id]}`); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  claimQuest(id) {
    const s = this.state, q = [...s.quests.daily, ...s.quests.weekly].find((x) => x.id === id); if (!q || !q.done || q.claimed) return;
    const d = questDef(id); q.claimed = true; s.coins += d.reward.coins || 0; s.crystals += d.reward.crystals || 0; SFX.cash();
    this.ui.coinFly(innerWidth / 2, innerHeight * 0.6, 8); this.ui.toast(`📜 Belohnung: ${d.reward.coins ? `+${fmt(d.reward.coins)} 🪙 ` : ''}${d.reward.crystals ? `+${d.reward.crystals} 💎` : ''}`, true);
    this.badges(); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  claimBook(cat) {
    const s = this.state, p = bookProgress(s, cat); if (!p.done || p.claimed) return;
    s.book.claimed[cat] = true; s.coins += p.reward.coins; s.crystals += p.reward.crystals; SFX.level(); this.ui.toast(`📖 Seite vollständig! +${fmt(p.reward.coins)} 🪙 +${p.reward.crystals} 💎`, true); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  celebrate(p) { const v = new THREE.Vector3(p.x, 1, p.z); this.fx.ring(v, '#ffe27a', 30, 1.6); this.fx.sparkle(v.clone().setY(2), 30, '#fff3a0', 4); this.shake(0.15); this.vibrate(30); }
  screenOf(x, y, z) { const p = new THREE.Vector3(x, y, z).project(this.camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; }
  buyUpgrade(id) {
    const s = this.state, u = UPGRADES[id], l = s.up[id]; if (l >= u.max) return;
    if (l >= upCap(s, id)) { SFX.error(); this.ui.toast(`🔨 Erst die Werkstatt ausbauen (Stufe ${lvl(s, 'werkstatt') + 1})`); return; }
    const cost = u.cost(l); if (s.coins < cost) { SFX.error(); this.ui.toast('Nicht genug Münzen – mach noch einen Run! 🌲'); return; }
    s.coins -= cost; s.up[id]++; SFX.upgrade(); this.vibrate(20);
    this.heroLook(); this.hero.cheer = 0.9;
    this.fx.ring(this.hero.pos.clone(), '#a8ff8a', 26, 1); this.fx.sparkle(this.hero.pos.clone().setY(1.2), 20, '#fff3a0', 3);
    this.ui.toast(`${u.icon} ${u.name} Stufe ${s.up[id]}: ${u.fmt(u.value(s.up[id]))}`, true);
    if (s.tut === 2) s.tut = 3;
    this.save(); this.ui.hud(); this.ui.refreshSheet(); this.updateTut();
  }
  // Holz-Ankauf: nur Holz wird hier verkauft, alles andere wandert ins Lager
  sellTick(dt) {
    const s = this.state;
    if (!(s.bag.wood > 0)) { if (this.selling) this.finishSell(); return; }
    if (!this.selling) { this.selling = { n: 0 }; this.ui.setHint('Holz wird verkauft …'); }
    this.sellT -= dt; if (this.sellT > 0) return;
    this.sellT = Math.max(0.025, 0.09 - this.selling.n * 0.002);
    s.bag.wood--; if (!s.bag.wood) delete s.bag.wood; this.selling.n++; s.stored++;
    const price = Math.round(WOOD_PRICE * priceMult(s)), n = this.selling.n;
    const L = this.base.pileLogs[0].clone(); L.visible = true; L.scale.set(1, 1, 1);
    this.fx.fly(L, this.hero.packWorld(), () => this.base.standDrop(), { dur: 0.35, arc: 1.4, endScale: 0.6, onDone: () => {
      SFX.sell(n); this.fx.sparkle(this.base.standDrop(), 3);
      const p = this.screenOf(...this.base.standDrop().toArray());
      if (n % 2 === 0 || !s.bag.wood) this.ui.coinFly(p.x, p.y, 1);
      s.coins += price; s.stats.earned += price; this.ui.hud();
      if (n % 3 === 0) this.ui.floatText(p.x, p.y - 20, `+${price * 3}`);
    } });
    this.hero.setWood(this.bagN(), this.cap()); this.ui.hud();
  }
  finishSell() {
    const n = this.selling.n, total = n * Math.round(WOOD_PRICE * priceMult(this.state)); this.selling = null;
    this.track('sell', n);
    setTimeout(() => { SFX.cash(); this.ui.toast(`+${fmt(total)} Münzen verdient! 🪙`, true); }, 450);
    if (this.state.tut === 1) this.state.tut = 2;
    this.save(); setTimeout(() => this.updateTut(), 500);
  }
  zones() {
    const h = this.hero.pos;
    for (const id in ZONES) {
      const z = ZONES[id], inside = Math.hypot(h.x - z.x, h.z - z.z) < z.r, was = this.zoneIn[id];
      if (inside && !was) {
        if (id === 'upgrade') { SFX.click(); this.ui.openBuilding('werkstatt', 'use'); }
        if (id === 'run') { SFX.click(); this.ui.renderLevels(); this.ui.show('lvSheet'); }
        if (id === 'sell') { const other = this.bagN() - (this.state.bag.wood || 0); if (other > 0) this.stashBag(false); else if (!(this.state.bag.wood > 0)) this.ui.toast('Kein Holz im Rucksack – ab in den Wald! 🌲'); }
      }
      if (!inside && was) { if (id === 'sell' && this.selling) this.finishSell(); if (id === 'upgrade' && this.ui.cur === 'bld' && this.ui.bid === 'werkstatt') this.ui.close(); if (id === 'run') this.ui.show('lvSheet', false); }
      if (inside && id === 'sell') this.sellTick(this.dtNow);
      this.zoneIn[id] = inside;
    }
  }
  // Bewegung in der Basis (wie im Level: relativ zur Kamera, Drehen statt Moonwalk)
  moveBase(dt) {
    const h = this.hero, j = this.input.joy(), max = BASE_SPEED * UPGRADES.speed.value(this.state.up.speed) * 0.95;
    let want = 0;
    if (j.m > 0.1) { h.targetYaw = Math.atan2(-j.x, j.y); const d = Math.abs(wrap(h.targetYaw - h.yaw)); want = max * Math.min(1, j.m * 1.15) * (0.35 + 0.65 * Math.max(0, Math.cos(Math.min(Math.PI, d * 1.1)))); }
    else if (h.speed > 3.5) h.stopT = 0.3;
    if (this.input.jump()) { if (h.jump()) SFX.jump(); }
    this.vel.x += (Math.sin(h.yaw) * want - this.vel.x) * Math.min(1, dt * 9); this.vel.z += (Math.cos(h.yaw) * want - this.vel.z) * Math.min(1, dt * 9);
    const px = h.pos.x, pz = h.pos.z; h.pos.x += this.vel.x * dt; h.pos.z += this.vel.z * dt; this.base.constrain(h.pos, h.radius);
    const moved = Math.hypot(h.pos.x - px, h.pos.z - pz) / Math.max(dt, 1e-4); h.speed += (moved - h.speed) * Math.min(1, dt * 12);
  }
  // ------------------------------------------------------------ Kamera
  camTarget(outPos, outLook) {
    const h = this.hero.pos, portrait = innerHeight > innerWidth;
    if (this.mode === 'run' || this.mode === 'result') {
      const cy = this.camYaw, sx = Math.sin(cy), cz = Math.cos(cy), dist = portrait ? 7.8 : 7.2, hgt = portrait ? 7.4 : 6.4, ahead = 6;
      outPos.set(h.x - sx * dist, Math.max(0, h.y) * 0.5 + hgt, h.z - cz * dist); outLook.set(h.x + sx * ahead, 0.6, h.z + cz * ahead);
    } else if (this.mode === 'title') {
      const a = this.t * 0.08; outPos.set(Math.sin(a) * 20, 13, -Math.cos(a) * 20 + 1); outLook.set(0, 0, 1);
    } else {
      outPos.set(h.x * 0.85, portrait ? 11.5 : 10, h.z - (portrait ? 8.2 : 8)); outLook.set(h.x * 0.9, 0, h.z + 1.8);
    }
  }
  updateCamYaw(dt) { // Kamera dreht sich leicht mit, wenn der Held nach vorn läuft – niemals ruckartig
    const y = wrap(this.hero.yaw), fwd = Math.abs(y) < Math.PI / 2 && this.hero.speed > 1;
    const target = fwd ? Math.max(-0.3, Math.min(0.3, y * 0.5)) : this.camYaw * 0.995;
    this.camYaw += (target - this.camYaw) * Math.min(1, dt * 1.2);
  }
  snapCam() { this.camTarget(this.camPos, this.camLook); this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); }
  // ------------------------------------------------------------ Hauptschleife
  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.dtNow = dt;
    if (!this.paused) this.t += dt;
    const t = this.t, h = this.hero;
    if (!this.paused) {
      // Wirtschaft läuft immer (auch während eines Runs)
      if (this.mode !== 'title') {
        this.ecoT += dt;
        if (this.ecoT >= 0.5) { const r = tickEconomy(this.state, this.ecoT); this.ecoT = 0; this.checkBuild(); this.updateBuildTimer(); this.ui.goal(); if (this.mode === 'base') { if (r.planks || r.goods || r.wood) { this.base.sync(this.state); this.ui.refreshSheet(); } this.ui.live(); } this.badgeT = (this.badgeT || 0) + 1; if (this.badgeT % 4 === 0) this.badges(); }
      }
      if (this.mode === 'base') {
        if (!this.fishing.on) this.moveBase(dt);
        this.zones(); this.fishing.update(dt);
        this.saveT += dt; if (this.saveT > 10) { this.saveT = 0; this.save(); }
      }
      if (this.mode === 'run' && this.level) {
        if (!this.level.started && this.input.joy().m > 0.2) this.beginRun();
        if (!this.level.started && this.input.jump()) this.beginRun();
        this.level.update(dt, t, h, this.input);
        if (this.level) { this.ui.runHud(); if (this.level.def.countdown) this.setDusk(Math.min(1, this.level.elapsed / this.level.def.countdown) * 0.85); this.updateCamYaw(dt); }
      }
      if (this.mode === 'result' && this.level) {
        h.speed *= 0.9; this.level.update(dt, t, h, this.input);
        const pe = this.pendingEnd;
        if (pe) { pe.t += dt; if ((!this.fx.flyers.length && !this.level.nodes.some((n) => n.state === 'fall')) && pe.t > (pe.reason === 'hearts' ? 1.4 : 0.2) || pe.t > 4) this.finishRun(pe.reason); }
      }
      if (this.mode === 'title') this.hero.speed = 0;
      if (this.mode === 'base' || this.mode === 'title') { this.base.update(dt, t); this.snow.update(dt, t, this.hero.pos); }
      h.update(dt, t); this.fx.update(dt);
    }
    const tp = new THREE.Vector3(), tl = new THREE.Vector3(); this.camTarget(tp, tl);
    const k = 1 - Math.exp(-dt * (this.mode === 'run' ? 6 : 5)); this.camPos.lerp(tp, k); this.camLook.lerp(tl, k);
    this.camera.position.copy(this.camPos);
    if (this.shakeAmt > 0) { this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6); const s = this.shakeAmt * 0.35; this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s)); }
    this.camera.lookAt(this.camLook);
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
    $('sSkin').textContent = `${SKINS[this.state.skin]?.icon || '🤠'} ${(SKINS[this.state.skin] || SKINS.explorer).name.toUpperCase()}`;
    this.input.setLayout(s.ctrl); this.placeJump();
    SaveSystem.saveSettings(s); this.resize();
  }
  // Sprung-Knopf an die gespeicherte Stelle setzen (null = Standard rechts unten)
  placeJump() {
    const c = this.settings.ctrl || {}, b = $('btnJump').style, sz = Math.round(84 * (c.size || 1));
    b.width = b.height = `${sz}px`; b.fontSize = `${Math.round(34 * (c.size || 1))}px`;
    if (c.jump) { b.left = `${c.jump.x * 100}%`; b.top = `${c.jump.y * 100}%`; b.right = b.bottom = 'auto'; b.margin = `${-sz / 2}px 0 0 ${-sz / 2}px`; }
    else { b.left = b.top = b.right = b.bottom = b.margin = ''; }
  }
  // ------------------------------------------------------------ Weihnachts-Event & Outfits
  xmasOpen(n) {
    n = +n; if (!openDoor(this.state, n, this.now())) return;
    SFX.buy(); this.ui.xsel = n; this.ui.toast(`🎄 Türchen ${n}: ${DOORS[n - 1].txt}`, true); this.badges(); this.save(); this.ui.refreshSheet();
  }
  xmasClaim(n) {
    n = +n; const s = this.state, d = s.xmas.doors[n], def = DOORS[n - 1]; if (!d || !d.done || d.claimed) return;
    d.claimed = true; const r = def.reward; s.coins += r.coins || 0; s.crystals += r.crystals || 0;
    if (r.skin) { s.skins[r.skin] = true; s.skin = r.skin; this.heroLook(); this.celebrate({ x: this.hero.pos.x, z: this.hero.pos.z }); this.applySettings(); }
    SFX.cash(); this.ui.coinFly(innerWidth / 2, innerHeight * 0.6, 10); this.ui.toast(`🎁 ${rewardText(r)}${r.skin ? ' – jetzt angezogen!' : ''}`, true);
    this.badges(); this.save(); this.ui.hud(); this.ui.refreshSheet();
  }
  wearSkin(id) { if (!this.state.skins[id]) return; this.state.skin = id; this.heroLook(); SFX.click(); this.save(); this.applySettings(); this.ui.refreshSheet(); }
  nextSkin() { const own = SKIN_ORDER.filter((k) => this.state.skins[k]); const i = own.indexOf(this.state.skin); this.wearSkin(own[(i + 1) % own.length]); }
  // ------------------------------------------------------------ Knöpfe
  bindUI() {
    const on = (id, fn) => ($(id).onclick = (e) => { e.stopPropagation(); unlockAudio(); this.musicReady = true; this.kickMusic(); fn(); });
    on('tContinue', () => { SFX.click(); this.toBase('title'); });
    on('tNew', () => { SFX.click(); this.confirm('Neues Spiel?', 'Dein bisheriger Fortschritt wird gelöscht.', () => { SaveSystem.clear(); this.state = newState(); ensureQuests(this.state); this.save(); this.toBase('new'); }); });
    on('tSet', () => { SFX.click(); this.ui.show('settings'); });
    on('btnMenu', () => { SFX.click(); this.pause(true); });
    on('pResume', () => { SFX.click(); this.pause(false); });
    on('pQuit', () => { SFX.click(); this.pause(false); if (this.level) this.level.end('quit'); });
    on('pSet', () => { SFX.click(); this.ui.show('settings'); });
    on('pTitle', () => { SFX.click(); this.save(); this.paused = false; this.toTitle(); });
    on('sMusic', () => { this.settings.music = !this.settings.music; this.applySettings(); if (this.settings.music) this.kickMusic(); });
    on('sSound', () => { this.settings.sound = !this.settings.sound; this.applySettings(); SFX.click(); });
    on('sQual', () => { this.settings.quality = this.settings.quality === 'low' ? 'high' : 'low'; this.applySettings(); SFX.click(); });
    on('sDel', () => { SFX.click(); this.confirm('Spielstand löschen?', 'Alles wird zurückgesetzt.', () => { SaveSystem.clear(); this.state = newState(); ensureQuests(this.state); this.ui.show('settings', false); this.toTitle(); }); });
    on('sClose', () => { SFX.click(); this.ui.show('settings', false); });
    on('sCtrl', () => { SFX.click(); this.ui.show('settings', false); this.ctrlEdit.open(); });
    on('sSkin', () => { this.nextSkin(); if (Object.keys(this.state.skins).length < 2) this.ui.toast('Weitere Outfits gibt es im Adventskalender 🎄'); });
    on('lvX', () => { SFX.click(); this.ui.show('lvSheet', false); });
    on('bX', () => { SFX.click(); this.ui.close(); });
    on('offOk', () => { SFX.click(); this.ui.show('offline', false); });
    on('fishX', () => { SFX.click(); this.fishing.close(); });
    on('fishBtn', () => this.fishing.press());
    for (const [id, sheet] of [['sbXmas', 'xmas'], ['sbIsland', 'island'], ['sbQuests', 'quests'], ['sbBook', 'book']]) on(id, () => { SFX.click(); this.ui.open(sheet); });
    on('goalChip', () => { SFX.click(); const id = $('goalChip').dataset.id; if (id) this.ui.openBuilding(id, $('goalChip').classList.contains('ship') ? 'use' : 'up'); else { this.ui.close(); this.ui.renderLevels(); this.ui.show('lvSheet'); } });
    on('storeChip', () => { SFX.click(); this.ui.openBuilding('lager', 'use'); });
    $('btnJump').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.input.pressJump(); });
    on('btnJump', () => {});
    on('resBtn', () => { SFX.click(); $('fade').classList.add('on'); setTimeout(() => { this.toBase('run'); $('fade').classList.remove('on'); }, 380); });
    on('cNo', () => { SFX.click(); this.ui.show('confirm', false); });
    on('cYes', () => { SFX.click(); this.ui.show('confirm', false); this.confirmFn && this.confirmFn(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { Music.stop(); this.save(); if (this.mode === 'run' && this.level?.started && !this.level.ended) this.pause(true); }
      else { this.kickMusic(); if (this.mode === 'base') { this.checkBuild(true); const r = offlineProgress(this.state, Date.now()); if (r) { this.ui.offline(r); this.base.sync(this.state); this.save(); } } }
    });
  }
  confirm(title, text, fn) { $('cTitle').textContent = title; $('cText').textContent = text; this.confirmFn = fn; this.ui.show('confirm'); }
}

document.fonts.load('40px "Lilita One"').catch(() => {}).finally(() => { window.game = new Game(); });
export { TROPHIES };

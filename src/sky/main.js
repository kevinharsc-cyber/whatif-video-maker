// SKY CLIMB – Hauptprogramm
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, SMAAPreset, BloomEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { makeMaterials } from './materials.js';
import { setupSky, buildSurroundings } from './env.js';
import { buildCourse, ZONES } from './course.js';
import { Hero } from './hero.js';
import { Player, CamRig } from './player.js';
import { Input } from './input.js';
import { Sfx, Music } from './audio.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const TEST = params.has('test');

// ---------------------------------------------------------------- Speicher
const SAVE = 'skyclimb.v1';
const save = (() => { try { return { best: 0, summits: 0, bestTime: 0, sens: 1, quality: 'auto', fps: false, sound: true, music: true, ...JSON.parse(localStorage.getItem(SAVE) || '{}') }; } catch { return { best: 0, summits: 0, bestTime: 0, sens: 1, quality: 'auto', fps: false, sound: true, music: true }; } })();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* privater Modus */ } };

// ---------------------------------------------------------------- Laden
let loaded = 0, total = 1;
const progress = () => { loaded++; $('#loadBar').style.width = `${Math.min(100, (loaded / total) * 100)}%`; };

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);

(async () => {
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: 0, z: 0 }); // Schwerkraft rechnet die Figur selbst
const { mats, count } = makeMaterials(renderer, progress);
total = count + 3;
const sky = setupSky(scene, renderer, progress);
buildSurroundings(scene, mats);
const course = buildCourse(scene, RAPIER, world, mats);
progress();
const hero = new Hero();
scene.add(hero.root);
const player = new Player(RAPIER, world, course.spawn);
player.lookup = (h) => course.byHandle.get(h);
player.yaw = Math.PI / 4;
const cam = new CamRig(camera);
cam.yaw = player.yaw + Math.PI;
const input = new Input({ zone: $('#touch'), base: $('#joy'), knob: $('#knob'), jumpBtn: $('#jump') });
input.sens = save.sens;
const sfx = new Sfx();
sfx.setOn(save.sound);
const music = new Music(sfx);
music.setOn(save.music);
const startAudio = () => { sfx.unlock(); music.init(); };
const flag = course.group.getObjectByName('flag');

// ---------------------------------------------------------------- Grafikqualität
const PRESETS = {
  hoch: { ratio: 2, post: true, ao: true, shadow: 2048 },
  mittel: { ratio: 1.6, post: true, ao: false, shadow: 2048 },
  niedrig: { ratio: 1.2, post: false, ao: false, shadow: 1024 },
};
let preset = save.quality === 'auto' ? 'hoch' : save.quality;
if (params.get('q') && PRESETS[params.get('q')]) preset = params.get('q');
let scale = 1; // dynamische Auflösung (Automatik)
let composer = null, aoPass = null;

function buildPipeline() {
  const P = PRESETS[preset];
  composer?.dispose();
  composer = null; aoPass = null;
  sky.setShadowSize(P.shadow);
  if (P.post) {
    renderer.toneMapping = THREE.NoToneMapping;
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    composer.addPass(new RenderPass(scene, camera));
    if (P.ao) {
      aoPass = new N8AOPostPass(scene, camera, 1, 1);
      aoPass.configuration.aoRadius = 1.6;
      aoPass.configuration.distanceFalloff = 1.0;
      aoPass.configuration.intensity = 2.2;
      aoPass.configuration.halfRes = true;
      aoPass.configuration.gammaCorrection = false;
      aoPass.setQualityMode('Performance');
      composer.addPass(aoPass);
    }
    const bloom = new BloomEffect({ intensity: 0.35, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    composer.addPass(new EffectPass(camera, bloom, tone));
    composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));
  } else {
    renderer.toneMapping = THREE.NeutralToneMapping;
  }
  renderer.toneMappingExposure = 1.0;
  resize();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, PRESETS[preset].ratio) * scale;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer?.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 74 : 62; // im Hochformat mehr sehen
  camera.updateProjectionMatrix();
  $('#portrait').classList.toggle('hidden', !(w < h) || state !== 'play');
}
window.addEventListener('resize', () => setTimeout(resize, 60));

// Automatik: hält die Bildrate stabil, indem zuerst die Auflösung leicht sinkt, erst dann Effekte abgeschaltet werden
const perf = { t: 0, frames: 0, fps: 60, good: 0 };
function autoQuality(dt) {
  perf.t += dt; perf.frames++;
  if (perf.t < 2) return;
  perf.fps = perf.frames / perf.t;
  perf.t = 0; perf.frames = 0;
  $('#fps').textContent = `${Math.round(perf.fps)} FPS · ${preset}${scale < 1 ? ` ${Math.round(scale * 100)}%` : ''}`;
  if (save.quality !== 'auto' || TEST) return;
  if (perf.fps < 47) {
    perf.good = 0;
    if (scale > 0.72) { scale = Math.max(0.7, scale - 0.1); resize(); }
    else if (preset !== 'niedrig') { preset = preset === 'hoch' ? 'mittel' : 'niedrig'; scale = 0.9; buildPipeline(); }
  } else if (perf.fps > 57) {
    if (++perf.good >= 3 && scale < 1) { scale = Math.min(1, scale + 0.05); resize(); perf.good = 0; }
  }
}

// ---------------------------------------------------------------- Spielzustand
let state = 'start'; // start | play | pause | falling | win
let runMax = 0, lastMax = 0, runTime = 0, falls = 0, zoneIdx = 0, recordShown = false, fallT = 0;

function resetRun() {
  player.teleport(course.spawn, Math.PI / 4);
  cam.yaw = player.yaw + Math.PI; cam.pitch = 0.32;
  cam.target.set(course.spawn.x, course.spawn.y + 1.45, course.spawn.z);
  runMax = 0; zoneIdx = 0; recordShown = save.best <= 0;
  course.reset();
  music.level = 0;
  updateHud(0);
}

function newRun() { runTime = 0; falls = 0; resetRun(); }
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;
function updateHud(h) {
  $('#hTime').textContent = fmtClock(runTime);
  $('#hBestTime').textContent = `Bestzeit: ${save.bestTime ? fmtClock(save.bestTime) : '–'}`;
  $('#hHeight').textContent = `${Math.floor(h)} m`;
  $('#hBest').textContent = `Rekord: ${Math.floor(save.best)} m`;
  $('#hBar').style.height = `${Math.min(100, (h / course.height) * 100)}%`;
  $('#hBarBest').style.bottom = `${Math.min(100, (save.best / course.height) * 100)}%`;
}

let toastT = 0;
function toast(msg, ms = 1800) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}
let bannerT = 0;
function banner(title, sub) {
  const b = $('#zone');
  b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 2600);
}

function setState(s) {
  state = s;
  document.body.dataset.state = s;
  input.enabled = s === 'play';
  music.target(s === 'play' ? 1 : s === 'falling' ? 0.5 : 0.35);
  if (s !== 'play') input.reset();
  $('#pause').classList.toggle('hidden', s !== 'pause');
  $('#start').classList.toggle('hidden', s !== 'start');
  $('#win').classList.toggle('hidden', s !== 'win');
  $('#portrait').classList.toggle('hidden', !(innerWidth < innerHeight) || s !== 'play');
}


function win() {
  setState('win');
  sfx.summit();
  save.summits++;
  if (!save.bestTime || runTime < save.bestTime) save.bestTime = runTime;
  persist();
  const rec = save.bestTime === runTime;
  $('#winTxt').innerHTML = `Zeit: <b>${fmtClock(runTime)}</b>${rec ? ' 🏆 Neue Bestzeit!' : ''} · Abstürze: <b>${falls}</b><br>Bestzeit: ${fmtClock(save.bestTime)} · Gipfel erreicht: ${save.summits}×`;
  music.target(0.35);
}

// ---------------------------------------------------------------- Menüs
$('#play').addEventListener('click', () => { startAudio(); setState('play'); newRun(); banner(ZONES[0].name, ZONES[0].sub); });
$('#pauseBtn').addEventListener('click', () => { if (state === 'play') setState('pause'); });
$('#resume').addEventListener('click', () => { startAudio(); setState('play'); });
$('#restart').addEventListener('click', () => { startAudio(); setState('play'); newRun(); toast('Zurück zum Start – Zeit läuft neu'); });
$('#again').addEventListener('click', () => { startAudio(); setState('play'); newRun(); banner(ZONES[0].name, 'Nochmal von ganz unten'); });
const sens = $('#sens'), qual = $('#qual'), fpsT = $('#fpsT'), sndT = $('#sndT'), musT = $('#musT');
musT.checked = save.music;
musT.addEventListener('change', () => { save.music = musT.checked; music.setOn(save.music); music.target(state === 'play' ? 1 : 0.35); persist(); });
sens.value = save.sens; qual.value = save.quality; fpsT.checked = save.fps; sndT.checked = save.sound;
sens.addEventListener('input', () => { save.sens = +sens.value; input.sens = save.sens; persist(); });
qual.addEventListener('change', () => { save.quality = qual.value; persist(); preset = qual.value === 'auto' ? 'hoch' : qual.value; scale = 1; buildPipeline(); });
fpsT.addEventListener('change', () => { save.fps = fpsT.checked; persist(); $('#fps').classList.toggle('hidden', !save.fps); });
sndT.addEventListener('change', () => { save.sound = sndT.checked; sfx.setOn(save.sound); persist(); });
$('#fps').classList.toggle('hidden', !save.fps);
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') setState('pause'); });
// iOS: Zoom-Gesten und Doppeltipp-Zoom verhindern
['gesturestart', 'gesturechange', 'dblclick'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

// ---------------------------------------------------------------- Spielschleife
const clock = new THREE.Clock();
const moveV = new THREE.Vector3();
let lastPhase = 0, shake = 0, simT = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  autoQuality(dt);

  if (state === 'play' || state === 'falling') {
    const inp = state === 'play' ? input.read() : { x: 0, y: 0, jumpEdge: false, jumpHeld: false, camDX: 0, camDY: 0 };
    cam.rotate(inp.camDX, inp.camDY);
    const { f, r } = cam.basis();
    moveV.set(0, 0, 0).addScaledVector(r, inp.x).addScaledVector(f, inp.y);
    course.update(simT += dt, dt);
    player.step(dt, moveV, inp.jumpEdge, inp.jumpHeld);
    course.planks(dt, player.ground?.plank);
    world.timestep = dt;
    world.step();
    player.sync();
    if (state === 'play') runTime += dt;

    for (const e of player.events) {
      if (e.type === 'jump') sfx.jump();
      if (e.type === 'bounce') { sfx.bounce(); shake = Math.max(shake, 0.06); }
      if (e.type === 'land') { sfx.land(player.landI); shake = Math.max(shake, player.landI * 0.12); }
    }
    player.events.length = 0;

    // Schritte
    const a = player.anim;
    if (a.grounded && a.speed > 0.15) {
      const p = Math.floor(hero.phase / Math.PI);
      if (p !== lastPhase) { sfx.step(); lastPhase = p; }
    }

    // Höhe, Rekord, Abschnitte
    const h = Math.max(0, player.pos.y);
    if (state === 'play') {
      runMax = Math.max(runMax, h);
      if (h > save.best) {
        if (!recordShown && save.best > 5) { toast('Neuer Rekord! 🏆'); sfx.record(); recordShown = true; }
        save.best = h;
        if (Math.random() < 0.02) persist();
      }
      const zi = ZONES.reduce((z, x, i) => (player.pos.y >= x.from ? i : z), 0);
      if (zi > zoneIdx) { zoneIdx = zi; banner(ZONES[zi].name, ZONES[zi].sub); sfx.zone(); }
      music.level = Math.max(music.level, zi);
      updateHud(h);
      // Gipfel erreicht?
      const g = course.goal;
      if (player.grounded && Math.hypot(player.pos.x - g.cx, player.pos.z - g.cz) < 3.4 && player.pos.y > g.top - 0.3) win();
      // unter die Karte gefallen → zurück nach ganz unten
      if (player.pos.y < -28) {
        state = 'falling'; fallT = 0; falls++; lastMax = runMax;
        sfx.fall(); persist();
        $('#fade').classList.add('show');
      }
    }
    if (state === 'falling') {
      fallT += dt;
      if (fallT > 0.9) {
        resetRun();
        $('#fade').classList.remove('show');
        setState('play');
        toast(`Abgestürzt! Höchster Punkt: ${Math.floor(lastMax)} m`, 2200);
      }
    }
    sfx.updateWind(h, -player.vel.y);
  }

  // Figur + Kamera
  hero.root.position.copy(player.pos);
  hero.root.rotation.y = player.yaw;
  hero.update(dt, player.anim);
  cam.update(dt, player, RAPIER, world, Math.hypot(moveV.x, moveV.z) > 0.2 && state === 'play');
  if (state === 'start') { cam.yaw += dt * 0.12; }
  if (shake > 0.001) { camera.position.y -= shake * Math.sin(performance.now() / 22); shake *= Math.exp(-10 * dt); }
  sky.follow(player.pos);

  // Gipfelfahne weht
  if (flag) {
    const pos = flag.geometry.attributes.position, base = flag.userData.flag, t = performance.now() / 1000;
    for (let i = 0; i < pos.count; i++) { const x = base[i * 3]; pos.setZ(i, Math.sin(x * 2.2 - t * 5) * 0.12 * x); }
    pos.needsUpdate = true;
  }

  music.tick();
  if (state !== 'play' && state !== 'falling') course.update(simT += dt, dt); // Plattformen bewegen sich auch im Menü
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

buildPipeline();
resetRun();
setState('start');
$('#bestStart').textContent = save.best > 0 ? `Dein Rekord: ${Math.floor(save.best)} m${save.summits ? ` · Gipfel: ${save.summits}×` : ''}` : 'Ziel: Erreiche den Gipfel in 250 m Höhe!';
requestAnimationFrame(() => {
  $('#loading').classList.add('hidden');
  clock.getDelta();
  frame();
});

if (TEST) window.__sky = { player, cam, course, hero, input, world, RAPIER, setState, get state() { return state; }, resetRun, renderer, scene, camera, perf };
})();

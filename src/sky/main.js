// SKY CLIMB – Hauptprogramm
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, SMAAPreset, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { makeMaterials } from './materials.js';
import { setupSky, buildSurroundings } from './env.js';
import { buildCourse, ZONES, levelAt } from './course.js';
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
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);

(async () => {
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: 0, z: 0 }); // Schwerkraft rechnet die Figur selbst
const { mats, count } = makeMaterials(renderer, progress);
total = count + 7;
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
// Sonnenschein: leuchtender Fleck am Himmel (wird vom Bloom weich gezeichnet)
const sunGlow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.12, 'rgba(255,240,210,0.8)'); gr.addColorStop(0.4, 'rgba(255,220,170,0.18)'); gr.addColorStop(1, 'rgba(255,200,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
  sp.scale.set(160, 160, 1); sp.renderOrder = -999;
  scene.add(sp);
  return sp;
})();
// Schwebende Teilchen um die Figur: Staub (Ebene 1), Funken (Ebene 2), Glühwürmchen (Ebene 3)
const motes = (() => {
  const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 36; pos[i * 3 + 1] = (Math.random() - 0.5) * 22; pos[i * 3 + 2] = (Math.random() - 0.5) * 36; seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff2d0, opacity: 0.55 });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const cols = [new THREE.Color(0xfff2d0), new THREE.Color(0xffa040), new THREE.Color(0xc8a8ff)], tmp = new THREE.Color();
  return {
    update(dt, center, lv) {
      const a = pos, t = performance.now() / 1000, rise = lv > 0.8 && lv < 1.6 ? 1.2 : 0.15;
      for (let i = 0; i < N; i++) {
        let x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
        x += Math.sin(t * 0.5 + seed[i] * 20) * dt * 0.4; y += (rise + Math.sin(t + seed[i] * 9) * 0.3) * dt; z += Math.cos(t * 0.4 + seed[i] * 17) * dt * 0.4;
        // um die Kamera herum „einwickeln“
        const dx = x - center.x, dy = y - center.y, dz = z - center.z;
        if (dx > 18) x -= 36; else if (dx < -18) x += 36;
        if (dy > 11) y -= 22; else if (dy < -11) y += 22;
        if (dz > 18) z -= 36; else if (dz < -18) z += 36;
        a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
      const i0 = Math.min(1, Math.floor(lv)), f = Math.min(1, lv - i0);
      mat.color.copy(tmp.copy(cols[i0]).lerp(cols[i0 + 1], f));
      mat.size = 0.09 + lv * 0.03;
      mat.opacity = 0.45 + lv * 0.2;
    },
  };
})();
// Rauch aus den Schornsteinen (weiche Sprites, steigen auf und verblassen)
const smoke = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(210,205,200,0.5)'); gr.addColorStop(0.5, 'rgba(190,185,180,0.22)'); gr.addColorStop(1, 'rgba(180,175,170,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const parts = [];
  for (const [x, y, z] of course.smoke) for (let i = 0; i < 7; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 });
    const sp = new THREE.Sprite(m); scene.add(sp);
    parts.push({ sp, x, y, z, t: i / 7, drift: Math.random() * Math.PI * 2 });
  }
  return { update(dt) { for (const p of parts) { p.t = (p.t + dt * 0.12) % 1; const t = p.t; p.sp.position.set(p.x + Math.sin(p.drift) * t * 4 + t * 6, p.y + 0.5 + t * 14, p.z + Math.cos(p.drift) * t * 4); const s = 1.2 + t * 7; p.sp.scale.set(s, s, 1); p.sp.material.opacity = Math.sin(t * Math.PI) * 0.55; } } };
})();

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
    // Filmischer Look: etwas mehr Kontrast und Farbe, dunklere Bildränder
    const grade = new BrightnessContrastEffect({ contrast: 0.08 });
    const sat = new HueSaturationEffect({ saturation: 0.12 });
    const vig = new VignetteEffect({ offset: 0.32, darkness: 0.42 });
    composer.addPass(new EffectPass(camera, bloom, tone, grade, sat, vig));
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
  music.level = 0; music.shift = 0;
  $('#hLbl').textContent = 'Höhe · Ebene 1/3';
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
// iOS: Ton bei jeder Berührung wieder aufwecken (z. B. nach Anruf oder App-Wechsel)
window.addEventListener('pointerdown', () => { if (sfx.ctx && sfx.ctx.state !== 'running') sfx.ctx.resume(); }, { passive: true });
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
      if (e.type === 'grab') sfx.grab();
      if (e.type === 'climb') sfx.climb();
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
      if (zi > zoneIdx) {
        const done = ZONES[zi].level > ZONES[zoneIdx].level;
        zoneIdx = zi; banner(ZONES[zi].name, ZONES[zi].sub);
        if (done) { toast(`✅ Ebene ${ZONES[zi].level} geschafft!`, 2600); sfx.summit(); } else sfx.zone();
      }
      music.level = Math.max(music.level, [0, 1, 1, 2, 2, 3, 3][zi]);
      music.shift = [0, 7, 5][ZONES[zi].level];
      $('#hLbl').textContent = `Höhe · Ebene ${levelAt(player.pos.y) + 1}/3`;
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
  sky.follow(player.pos, camera.position);
  const cy = cam.target.y;
  const lvF = Math.min(1, Math.max(0, (cy - 77) / 16)) + Math.min(1, Math.max(0, (cy - 162) / 16));
  sky.setLevel(lvF);
  smoke.update(dt);
  motes.update(dt, camera.position, lvF);
  sunGlow.position.copy(camera.position).addScaledVector(sky.sunDir, 900);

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

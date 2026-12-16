// SKY CLIMB – Himmel (Poly Haven HDRI, CC0), Sonnenlicht mit Schatten, Nebel, Wolken und Stadt-Silhouette
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { rng, box, Batcher } from './geo.js';

export const FOG = 0xb4c3d6;

export function setupSky(scene, renderer, onProgress) {
  const jpg = new THREE.TextureLoader().load('./skyclimb/sky.jpg', () => onProgress?.());
  jpg.mapping = THREE.EquirectangularReflectionMapping;
  jpg.colorSpace = THREE.SRGBColorSpace;
  scene.background = jpg;
  scene.backgroundIntensity = 1.0;
  scene.fog = new THREE.Fog(FOG, 70, 460);

  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  const sunDir = new THREE.Vector3(0.53, 0.75, 0.39).normalize();

  // Umgebungslicht + Spiegelungen aus dem HDR-Himmel; die Sonnenrichtung wird aus dem hellsten Punkt berechnet
  const pmrem = new THREE.PMREMGenerator(renderer);
  new HDRLoader().load('./skyclimb/sky_1k.hdr', (hdr) => {
    const { data, width, height } = hdr.image;
    let best = -1, bi = 0;
    const stride = data.length / (width * height);
    const toF = data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (v) => v;
    for (let i = 0; i < width * height; i += 2) {
      const l = toF(data[i * stride]) + toF(data[i * stride + 1]) + toF(data[i * stride + 2]);
      if (l > best) { best = l; bi = i; }
    }
    const u = (bi % width + 0.5) / width, v = 1 - (Math.floor(bi / width) + 0.5) / height;
    const lon = (u - 0.5) * Math.PI * 2, lat = (v - 0.5) * Math.PI;
    sunDir.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).normalize();
    if (sunDir.y < 0.25) { sunDir.y = 0.25; sunDir.normalize(); }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = 0.85;
    hdr.dispose();
    pmrem.dispose();
    onProgress?.();
  });

  const snap = new THREE.Vector3();
  return {
    sun,
    sunDir,
    setShadowSize(n) {
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.set(n, n);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
    // Schattenbereich folgt der Figur (auf Texel-Raster, damit nichts flimmert)
    follow(p) {
      const texel = 40 / sun.shadow.mapSize.x;
      snap.set(Math.round(p.x / texel) * texel, Math.round(p.y / texel) * texel, Math.round(p.z / texel) * texel);
      sun.target.position.copy(snap);
      sun.position.copy(snap).addScaledVector(sunDir, 70);
    },
  };
}

// weiche Wolken als Billboards (weit weg vom Parcours, damit man nie hindurchläuft)
function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const R = rng(7);
  for (let i = 0; i < 26; i++) {
    const x = 128 + (R() - 0.5) * 140, y = 140 + (R() - 0.5) * 60, r = 30 + R() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.6, 'rgba(245,248,252,0.25)');
    gr.addColorStop(1, 'rgba(240,244,250,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSurroundings(scene, mats) {
  const R = rng(99);
  const grp = new THREE.Group();
  grp.name = 'surroundings';
  scene.add(grp);

  // Wolkenschichten
  const tex = cloudTexture();
  const cm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true, opacity: 0.9 });
  for (const [y, n] of [[-55, 26], [40, 14], [120, 18], [205, 18], [285, 12]]) {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, r = 85 + R() * 260, s = 50 + R() * 90;
      const sp = new THREE.Sprite(cm);
      sp.position.set(Math.cos(a) * r, y + (R() - 0.5) * 18, Math.sin(a) * r);
      sp.scale.set(s * 1.6, s * 0.7, 1);
      grp.add(sp);
    }
  }

  // Stadt-Silhouette rundherum (nicht begehbar, verschwindet im Nebel)
  const batch = new Batcher(10000);
  const lights = [];
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2, r = 125 + R() * R() * 230;
    const w = 12 + R() * 22, d = 12 + R() * 22, top = -30 + Math.pow(R(), 1.7) * 250 * (r < 170 ? 0.55 : 1);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = top + 95;
    const tint = new THREE.Color().setHSL(0.58 + R() * 0.08, 0.08, 0.7 + R() * 0.25);
    batch.add('facade', box(w, h, d, { tile: 18, x, y: -95 + h / 2, z, ry: R() * Math.PI, color: tint }), 0);
    batch.add('concrete', box(w * 0.6, 3, d * 0.6, { tile: 4, x, y: top + 1.5, z, color: 0xa8a8a8 }), 0);
    if (top > 120 && R() < 0.7) { batch.add('paint', box(0.6, 14, 0.6, { x, y: top + 10, z, color: 0x999999 }), 0); lights.push([x, top + 17.2, z]); }
  }
  lights.forEach(([x, y, z]) => batch.add('glow', box(0.8, 0.8, 0.8, { x, y, z, color: 0xff3a2a }), 0));
  batch.add('asphalt', box(1400, 1, 1400, { tile: 12, y: -95.5 }), 0);
  batch.build(mats, grp, { shadows: false });
  grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return grp;
}

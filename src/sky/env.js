// SKY CLIMB – Himmel (Poly Haven HDRI, CC0), Sonnenlicht mit Schatten, Nebel, Wolken und Stadt-Silhouette
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { rng, box, Batcher } from './geo.js';

export const FOG = 0xb4c3d6;

// Drei Himmel – je Ebene einer (Poly Haven, CC0). Beim Aufsteigen wird sanft übergeblendet.
export const SKIES = [
  { bg: 'sky.jpg', hdr: 'sky_1k.hdr', fog: 0xb4c3d6, sun: 0xfff0d8, sunI: 3.2, env: 0.85, exp: 1.0 },
  { bg: 'sky2.jpg', hdr: 'sky2_1k.hdr', fog: 0xd8b08e, sun: 0xffb36b, sunI: 3.4, env: 0.95, exp: 1.04 },
  { bg: 'sky3.jpg', hdr: 'sky3_1k.hdr', fog: 0xa79bc4, sun: 0xffc4dd, sunI: 2.6, env: 1.1, exp: 1.08 },
];

function sunFromHdr(hdr) {
  const { data, width, height } = hdr.image;
  let best = -1, bi = 0;
  const stride = data.length / (width * height);
  const toF = data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (v) => v;
  // nur die obere Hälfte durchsuchen (unten spiegelt sich die Sonne manchmal)
  for (let i = 0; i < (width * height) / 2; i += 2) {
    const l = toF(data[i * stride]) + toF(data[i * stride + 1]) + toF(data[i * stride + 2]);
    if (l > best) { best = l; bi = i; }
  }
  const u = (bi % width + 0.5) / width, v = 1 - (Math.floor(bi / width) + 0.5) / height;
  const lon = (u - 0.5) * Math.PI * 2, lat = (v - 0.5) * Math.PI;
  const d = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).normalize();
  if (d.y < 0.22) { d.y = 0.22; d.normalize(); }
  return d;
}

export function setupSky(scene, renderer, onProgress) {
  // Himmelskugel mit Überblendung zwischen zwei Panoramen
  const tl = new THREE.TextureLoader();
  const bgs = SKIES.map((s) => { const t = tl.load('./skyclimb/' + s.bg, () => onProgress?.()); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { a: { value: bgs[0] }, b: { value: bgs[1] }, mixAB: { value: 0 }, intensity: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,0.0)).xyz); vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D a; uniform sampler2D b; uniform float mixAB; uniform float intensity; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y,-1.0,1.0)) * 0.31830989 + 0.5);
        vec3 c = mix(texture2D(a, uv).rgb, texture2D(b, uv).rgb, mixAB) * intensity;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), skyMat);
  dome.renderOrder = -1000;
  dome.frustumCulled = false;
  scene.add(dome);
  scene.background = null;
  scene.fog = new THREE.Fog(FOG, 70, 460);

  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const sunDir = new THREE.Vector3(0.53, 0.75, 0.39).normalize();
  const sunDirs = SKIES.map(() => sunDir.clone());
  const envs = [];

  // Umgebungslicht + Spiegelungen aus den HDR-Himmeln; Sonnenrichtung = hellster Punkt
  const pmrem = new THREE.PMREMGenerator(renderer);
  let pending = SKIES.length;
  SKIES.forEach((s, i) => new HDRLoader().load('./skyclimb/' + s.hdr, (hdr) => {
    sunDirs[i] = sunFromHdr(hdr);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    envs[i] = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    if (--pending === 0) pmrem.dispose();
    if (i === 0) { scene.environment = envs[0]; sunDir.copy(sunDirs[0]); }
    onProgress?.();
  }));

  const snap = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color();
  let curEnv = 0;
  return {
    sun, sunDir, dome, count: SKIES.length * 2,
    setShadowSize(n) {
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.set(n, n);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
    // lv: 0..2 (Kommazahl = Übergang zwischen zwei Ebenen)
    setLevel(lv) {
      const i = Math.min(1, Math.floor(lv)), t = Math.min(1, Math.max(0, lv - i));
      const A = SKIES[i], B = SKIES[i + 1];
      skyMat.uniforms.a.value = bgs[i]; skyMat.uniforms.b.value = bgs[i + 1]; skyMat.uniforms.mixAB.value = t;
      scene.fog.color.copy(cA.set(A.fog).lerp(cB.set(B.fog), t));
      sun.color.copy(cA.set(A.sun).lerp(cB.set(B.sun), t));
      sun.intensity = A.sunI + (B.sunI - A.sunI) * t;
      scene.environmentIntensity = A.env + (B.env - A.env) * t;
      renderer.toneMappingExposure = A.exp + (B.exp - A.exp) * t;
      sunDir.copy(sunDirs[i]).lerp(sunDirs[i + 1], t).normalize();
      const e = Math.round(lv);
      if (e !== curEnv && envs[e]) { curEnv = e; scene.environment = envs[e]; }
      return scene.fog.color;
    },
    // Schattenbereich folgt der Figur (auf Texel-Raster, damit nichts flimmert)
    follow(p, camPos) {
      const texel = 40 / sun.shadow.mapSize.x;
      snap.set(Math.round(p.x / texel) * texel, Math.round(p.y / texel) * texel, Math.round(p.z / texel) * texel);
      sun.target.position.copy(snap);
      sun.position.copy(snap).addScaledVector(sunDir, 70);
      if (camPos) dome.position.copy(camPos);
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
  // Wolkenmeer unter Ebene 3: viele flache Wolken knapp unter den Himmelsinseln
  for (let i = 0; i < 70; i++) {
    const a = R() * Math.PI * 2, r = 62 + Math.sqrt(R()) * 280, sz = 40 + R() * 70;
    const sp = new THREE.Sprite(cm);
    sp.position.set(Math.cos(a) * r, 150 + R() * 10, Math.sin(a) * r);
    sp.scale.set(sz * 1.8, sz * 0.6, 1);
    grp.add(sp);
  }
  for (const [y, n] of [[-55, 26], [40, 14], [110, 16], [205, 14], [285, 12]]) {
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
    const w = 12 + R() * 22, d = 12 + R() * 22, top = -30 + Math.pow(R(), 1.7) * 180 * (r < 170 ? 0.6 : 1); // bleibt unter dem Wolkenmeer (Ebene 3)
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

// SKY CLIMB – Materialien mit echten Texturen (ambientCG, CC0)
import * as THREE from 'three';

const BASE = './skyclimb/tex/';

export function makeMaterials(renderer, onProgress) {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const jobs = [];
  const tex = (name, srgb) => {
    const t = loader.load(BASE + name, () => onProgress?.());
    jobs.push(t);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const pbr = (id, opts = {}) => new THREE.MeshStandardMaterial({
    map: tex(`${id}_c.jpg`, true),
    normalMap: tex(`${id}_n.jpg`),
    roughnessMap: tex(`${id}_r.jpg`),
    vertexColors: true,
    ...opts,
  });

  const mats = {
    concrete: pbr('concrete034', { normalScale: new THREE.Vector2(0.6, 0.6) }),
    facade: pbr('facade021a', { roughness: 1, metalness: 0.15 }),
    steel: pbr('corrugatedsteel005', { metalness: 0.55, roughness: 1 }),
    paint: pbr('paintedmetal004', { metalness: 0.45, roughness: 1 }),
    wood: pbr('planks037a', { roughness: 1 }),
    plate: pbr('metalplates008', { metalness: 0.7, roughness: 1 }),
    asphalt: pbr('asphalt031', { roughness: 1 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.8, roughness: 0.4, vertexColors: true }),
    rust: pbr('rust009', { metalness: 0.5, roughness: 1 }),
    brick: pbr('bricks105', { roughness: 1 }),
    rock: pbr('rock063', { roughness: 1 }),
    grass: pbr('grass004', { roughness: 1 }),
    marble: pbr('marble012', { roughness: 1, metalness: 0.05 }),
    crystal: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9a6bff, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.1, vertexColors: true, transparent: true, opacity: 0.92 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd27a, emissiveIntensity: 2.2, vertexColors: true }),
  };
  mats.cable.userData.noShadow = true;
  // Fenster der Fassade leuchten leicht (Emissions-Karte)
  mats.facade.emissiveMap = tex('facade021a_e.jpg', true);
  mats.facade.emissive = new THREE.Color(0xffc98a);
  mats.facade.emissiveIntensity = 0.35;
  return { mats, count: jobs.length };
}

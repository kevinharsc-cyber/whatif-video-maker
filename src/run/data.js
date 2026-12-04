// Spieldaten: Upgrades, Bäume, Level (alles an einer Stelle, damit Balancing einfach bleibt)

export const WOOD_PRICE = 10; // Münzen pro Holz
export const COIN_VALUE = 5; // Münzen pro eingesammelter Münze im Level
export const BASE_SPEED = 5.2; // m/s
export const MAX_HEARTS = 3;

// cost(l) = Preis, um von Stufe l auf l+1 zu kommen
// stückweise lineare Kurve: [[stufe, wert], ...]
function curve(points) {
  return (lvl) => {
    if (lvl <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [l0, v0] = points[i - 1], [l1, v1] = points[i];
      if (lvl <= l1) return v0 + ((v1 - v0) * (lvl - l0)) / (l1 - l0);
    }
    return points[points.length - 1][1];
  };
}
const nice = (v) => (v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50);

export const UPGRADES = {
  pack: {
    name: 'Rucksack', icon: '🎒', max: 10,
    value: (l) => [25, 40, 60, 85, 120, 150, 185, 225, 260, 300][l - 1],
    fmt: (v) => `${v} Holz`,
    desc: 'Mehr Holz pro Run tragen',
    cost: (l) => nice(200 * Math.pow(1.85, l - 1)),
  },
  axe: {
    name: 'Axt', icon: '🪓', max: 10,
    value: (l) => [1, 1.5, 2, 3, 4, 5, 6.5, 8, 10, 12][l - 1],
    fmt: (v) => `${v}× Schlagkraft`,
    desc: 'Bäume fallen schneller. Ab Stufe 3 schaffst du Baumriesen',
    cost: (l) => nice(300 * Math.pow(1.8, l - 1)),
  },
  speed: {
    name: 'Tempo', icon: '👟', max: 50,
    value: curve([[1, 1], [5, 1.15], [10, 1.3], [20, 1.55], [50, 2]]),
    fmt: (v) => `+${Math.round((v - 1) * 100)} %`,
    desc: 'Schneller laufen – mehr Bäume vor Sonnenuntergang',
    cost: (l) => nice(120 * Math.pow(1.45, l - 1)),
  },
  magnet: {
    name: 'Magnet', icon: '🧲', max: 10,
    value: (l) => 1.2 + 0.5 * (l - 1),
    fmt: (v) => `${v.toFixed(1)} m Radius`,
    desc: 'Zieht Münzen, Kristalle und Holz vom Boden an',
    cost: (l) => nice(180 * Math.pow(1.7, l - 1)),
  },
};
export const UP_ORDER = ['pack', 'axe', 'speed', 'magnet'];
// Aussehen der Axt pro Stufe
export const AXE_TIERS = [
  { name: 'Steinaxt', head: '#8d8a84', glow: 0 },
  { name: 'Eisenaxt', head: '#c9d1d8', glow: 0 },
  { name: 'Stahlaxt', head: '#e6edf2', glow: 0 },
  { name: 'Goldaxt', head: '#ffcc3d', glow: 0.15 },
  { name: 'Kristallaxt', head: '#5ff3ff', glow: 0.6 },
];
export const axeTier = (lvl) => AXE_TIERS[Math.min(AXE_TIERS.length - 1, Math.floor((lvl - 1) / 2))];

// Baumarten
export const TREES = {
  small: { name: 'Laubbaum', hp: 3, wood: 5, r: 0.38, needAxe: 1 },
  pine: { name: 'Tanne', hp: 6, wood: 8, r: 0.48, needAxe: 1 },
  giant: { name: 'Baumriese', hp: 16, wood: 20, r: 1.05, needAxe: 3 },
};

// Level der Welt 1 – GREEN VALLEY
// tasks: wood = Holz im Rucksack am Ziel, goal = Ziel erreichen, coins = Münzen einsammeln, giant = Baumriesen fällen, hearts = mit Herzen ankommen
export const LEVELS = [
  {
    id: 1, name: 'Der erste Wald', length: 105, time: 80,
    tasks: [{ t: 'wood', n: 20 }, { t: 'goal' }],
    mix: { small: 1 }, rows: 1.0, giants: 0,
    obst: { rock: 3, thorn: 0, log: 0 }, coinRows: 4, crystals: 1,
    reward: { coins: 100, crystals: 1 },
    hint: 'Lauf gegen einen Baum – du fällst ihn automatisch.',
  },
  {
    id: 2, name: 'Der tiefe Wald', length: 135, time: 85,
    tasks: [{ t: 'wood', n: 40 }, { t: 'goal' }],
    mix: { small: 0.6, pine: 0.4 }, rows: 1.1, giants: 0,
    obst: { rock: 4, thorn: 2, log: 1 }, coinRows: 5, crystals: 1,
    reward: { coins: 200, crystals: 1 },
    hint: 'Vorsicht vor Dornenbüschen – sie kosten Herzen und Holz!',
  },
  {
    id: 3, name: 'Die große Lichtung', length: 155, time: 90,
    tasks: [{ t: 'wood', n: 60 }, { t: 'coins', n: 25 }, { t: 'goal' }],
    mix: { small: 0.4, pine: 0.6 }, rows: 1.15, giants: 0,
    obst: { rock: 5, thorn: 4, log: 2 }, coinRows: 8, crystals: 2,
    reward: { coins: 350, crystals: 2 },
    hint: 'Sammle unterwegs auch Münzen ein.',
  },
  {
    id: 4, name: 'Die alten Baumriesen', length: 165, time: 95,
    tasks: [{ t: 'giant', n: 3 }, { t: 'goal' }],
    mix: { small: 0.5, pine: 0.5 }, rows: 0.9, giants: 4,
    obst: { rock: 4, thorn: 4, log: 2 }, coinRows: 6, crystals: 2,
    reward: { coins: 500, crystals: 3 },
    hint: 'Baumriesen brauchen mindestens eine Axt der Stufe 3.',
  },
  {
    id: 5, name: 'Die erste Prüfung', length: 210, time: 110,
    tasks: [{ t: 'wood', n: 100 }, { t: 'hearts', n: 1 }, { t: 'goal' }],
    mix: { small: 0.3, pine: 0.7 }, rows: 1.25, giants: 2,
    obst: { rock: 7, thorn: 10, log: 4 }, coinRows: 8, crystals: 3,
    reward: { coins: 900, crystals: 5 },
    hint: 'Der Hindernis-Parcours! Komm mit mindestens einem Herz ins Ziel.',
  },
];

export function taskText(t) {
  switch (t.t) {
    case 'wood': return `${t.n} Holz sammeln`;
    case 'goal': return 'Das Ziel erreichen';
    case 'coins': return `${t.n} Münzen einsammeln`;
    case 'giant': return `${t.n} Baumriesen fällen`;
    case 'hearts': return 'Mit mindestens 1 Herz ankommen';
    default: return '';
  }
}
export const fmt = (n) => Math.floor(n).toLocaleString('de-DE');

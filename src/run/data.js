// Spieldaten: Ressourcen, Upgrades, Level (30 Stück in 3 Abschnitten), Tiere, Fische, Gebäude, Aufträge
// Alles an einer Stelle, damit Balancing einfach bleibt.

export const WOOD_PRICE = 10; // Münzen pro Holz (Grundpreis)
export const COIN_VALUE = 5; // Münzen pro eingesammelter Münze im Level
export const BASE_SPEED = 5.2; // m/s
export const MAX_HEARTS = 3;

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
export const nice = (v) => (v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50);

// ------------------------------------------------------------------ Ressourcen
export const RES = {
  wood: { name: 'Holz', icon: '🪵', price: 10, color: '#b07a45' },
  hardwood: { name: 'Hartholz', icon: '🟫', price: 18, color: '#6e4426' },
  stone: { name: 'Stein', icon: '🪨', price: 14, color: '#a3a6ab' },
  copper: { name: 'Kupfer', icon: '🟠', price: 40, color: '#e07b39' },
  plant: { name: 'Heilpflanzen', icon: '🌿', price: 12, color: '#5fcf5a' },
  rcrystal: { name: 'Flusskristall', icon: '💠', price: 60, color: '#5fd8ff' },
  ancient: { name: 'Uraltholz', icon: '🟤', price: 30, color: '#4d6b4a' },
  mcrystal: { name: 'Magiekristall', icon: '🔮', price: 80, color: '#c27dff' },
  metal: { name: 'Metall', icon: '🔩', price: 50, color: '#c9d1d8' },
  parts: { name: 'Alte Bauteile', icon: '⚙️', price: 45, color: '#c7a25a' },
  planks: { name: 'Bretter', icon: '🪚', price: 25, color: '#e8c088' },
  goods: { name: 'Holzwaren', icon: '🪑', price: 90, color: '#c98a4a' },
};
export const RES_ORDER = ['wood', 'hardwood', 'stone', 'copper', 'plant', 'rcrystal', 'ancient', 'mcrystal', 'metal', 'parts', 'planks', 'goods'];

// Bäume, Erze, Kristalle, Pflanzen – alles, was man mit der Axt abbauen kann
// type: tree = fällt um, ore/crys/ruin = zerbricht, plant = wird beim Berühren gepflückt
export const NODES = {
  small: { name: 'Laubbaum', type: 'tree', hp: 3, res: 'wood', amt: 5, r: 0.38, needAxe: 1 },
  pine: { name: 'Tanne', type: 'tree', hp: 6, res: 'wood', amt: 8, r: 0.48, needAxe: 1 },
  giant: { name: 'Baumriese', type: 'tree', hp: 16, res: 'wood', amt: 20, r: 1.05, needAxe: 3 },
  honey: { name: 'Honigbaum', type: 'tree', hp: 6, res: 'wood', amt: 8, r: 0.5, needAxe: 1 },
  hard: { name: 'Eiche', type: 'tree', hp: 9, res: 'hardwood', amt: 6, r: 0.6, needAxe: 2 },
  ancient: { name: 'Uralter Baum', type: 'tree', hp: 14, res: 'ancient', amt: 6, r: 0.75, needAxe: 4 },
  stone: { name: 'Steinbrocken', type: 'ore', hp: 5, res: 'stone', amt: 5, r: 0.62, needAxe: 1 },
  copper: { name: 'Kupferader', type: 'ore', hp: 8, res: 'copper', amt: 3, r: 0.62, needAxe: 2 },
  metal: { name: 'Metallader', type: 'ore', hp: 12, res: 'metal', amt: 3, r: 0.66, needAxe: 4 },
  rcrystal: { name: 'Flusskristall', type: 'crys', hp: 6, res: 'rcrystal', amt: 2, r: 0.5, needAxe: 2 },
  mcrystal: { name: 'Magiekristall', type: 'crys', hp: 10, res: 'mcrystal', amt: 2, r: 0.55, needAxe: 5 },
  plant: { name: 'Heilpflanze', type: 'plant', hp: 1, res: 'plant', amt: 2, r: 0.3, needAxe: 1 },
  parts: { name: 'Ruinenstück', type: 'ruin', hp: 7, res: 'parts', amt: 3, r: 0.62, needAxe: 3 },
};
export const TREES = NODES; // alter Name (Kompatibilität)

// ------------------------------------------------------------------ Upgrades (Werkstatt)
export const UPGRADES = {
  pack: {
    name: 'Rucksack', icon: '🎒', max: 10,
    value: (l) => [25, 40, 60, 85, 120, 150, 185, 225, 260, 300][l - 1],
    fmt: (v) => `${v} Teile`,
    desc: 'Mehr Holz & Rohstoffe pro Run tragen',
    cost: (l) => nice(200 * Math.pow(1.85, l - 1)),
  },
  axe: {
    name: 'Axt', icon: '🪓', max: 10,
    value: (l) => [1, 1.5, 2, 3, 4, 5, 6.5, 8, 10, 12][l - 1],
    fmt: (v) => `${v}× Schlagkraft`,
    desc: 'Schneller fällen & abbauen. Stärkere Äxte schaffen Riesen, Kupfer, Metall',
    cost: (l) => nice(300 * Math.pow(1.8, l - 1)),
  },
  speed: {
    name: 'Tempo', icon: '👟', max: 50,
    value: curve([[1, 1], [5, 1.15], [10, 1.3], [20, 1.55], [50, 2]]),
    fmt: (v) => `+${Math.round((v - 1) * 100)} %`,
    desc: 'Schneller laufen – bessere Zeiten & Medaillen',
    cost: (l) => nice(120 * Math.pow(1.45, l - 1)),
  },
  magnet: {
    name: 'Magnet', icon: '🧲', max: 10,
    value: (l) => 1.2 + 0.5 * (l - 1),
    fmt: (v) => `${v.toFixed(1)} m Radius`,
    desc: 'Zieht Münzen, Kristalle und Holz vom Boden an',
    cost: (l) => nice(180 * Math.pow(1.7, l - 1)),
  },
  shield: {
    name: 'Schutz', icon: '🛡️', max: 8,
    value: (l) => 1.2 + (l - 1) * 0.19,
    fmt: (v) => `${v.toFixed(1)} s unverwundbar`,
    desc: 'Längere Schutzzeit nach einem Treffer',
    cost: (l) => nice(250 * Math.pow(1.75, l - 1)),
  },
};
export const UP_ORDER = ['pack', 'axe', 'speed', 'magnet', 'shield'];
export const AXE_TIERS = [
  { name: 'Steinaxt', head: '#8d8a84', glow: 0 },
  { name: 'Eisenaxt', head: '#c9d1d8', glow: 0 },
  { name: 'Stahlaxt', head: '#e6edf2', glow: 0 },
  { name: 'Goldaxt', head: '#ffcc3d', glow: 0.15 },
  { name: 'Kristallaxt', head: '#5ff3ff', glow: 0.6 },
];
export const axeTier = (lvl) => AXE_TIERS[Math.min(AXE_TIERS.length - 1, Math.floor((lvl - 1) / 2))];

// ------------------------------------------------------------------ Abschnitte & Level
export const SECTIONS = [
  { id: 'valley', name: 'Green Valley', icon: '🌿', boss: 'squirrel', bossName: 'Der Eichhörnchen-König', from: 1, to: 10 },
  { id: 'river', name: 'Riverlands', icon: '🌊', boss: 'boarking', bossName: 'Der Keilerkönig', from: 11, to: 20 },
  { id: 'ancient', name: 'Ancient Forest', icon: '🔮', boss: 'guardian', bossName: 'Der Waldwächter', from: 21, to: 30 },
];
export const sectionOf = (id) => SECTIONS[Math.min(2, Math.floor((id - 1) / 10))];

// Medaillen-Zeiten: Gold / Silber / Bronze (Sekunden). Zeit lässt dich NICHT scheitern – außer im Countdown-Level.
const medals = (gold) => ({ gold, silver: Math.round(gold * 1.33 / 5) * 5, bronze: Math.round(gold * 1.78 / 5) * 5 });
const O = (o) => ({ rock: 0, thorn: 0, log: 0, mud: 0, stream: 0, bridge: 0, boulder: 0, wall: 0, trap: 0, platforms: 0, energy: 0, gap: 0, ...o });

// kompakter Level-Bauplan: [Name, Länge, Gold-Zeit, Aufgaben, Baum-Mix, Rohstoffe, Hindernisse, Tiere, Extras]
const W = (n) => ({ t: 'wood', n }), R = (r, n) => ({ t: 'res', r, n }), GOAL = { t: 'goal' }, FIND = (n) => ({ t: 'find', n }), CARRY = { t: 'carry' }, FIX = (n) => ({ t: 'repair', n });
const PLAN = [
  // ---------------- GREEN VALLEY
  ['Der erste Wald', 105, 45, [W(20), GOAL], { small: 1 }, {}, O({ rock: 3 }), {}, { coinRows: 4, crystals: 1, hearts: 0, hint: 'Joystick unten links: in jede Richtung laufen. Lauf an einen Baum – du fällst ihn automatisch.' }],
  ['Die verlorenen Laternen', 130, 60, [W(30), FIND(3), GOAL], { small: 0.6, pine: 0.4 }, {}, O({ rock: 4, thorn: 2, log: 1 }), {}, { coinRows: 5, crystals: 1, hearts: 1, hint: 'Folge den Lichtsäulen: Dort liegen die verlorenen Laternen. Dornenbüsche kosten ein Herz.' }],
  ['Die große Lichtung', 150, 60, [W(50), { t: 'coins', n: 25 }, GOAL], { small: 0.4, pine: 0.6 }, { stone: 3 }, O({ rock: 4, thorn: 4, log: 2 }), {}, { coinRows: 8, crystals: 2, hearts: 1, hint: 'Steinbrocken kannst du mit der Axt abbauen.' }],
  ['Die alten Baumriesen', 160, 65, [{ t: 'giant', n: 2 }, GOAL], { small: 0.5, pine: 0.5 }, { stone: 3 }, O({ rock: 4, thorn: 4, log: 2 }), {}, { giants: 4, coinRows: 6, crystals: 2, hearts: 1, hint: 'Baumriesen brauchen mindestens eine Axt der Stufe 3.' }],
  ['Der Fuchsweg', 160, 65, [W(50), { t: 'coins', n: 30 }, GOAL], { small: 0.5, pine: 0.5 }, { stone: 3 }, O({ rock: 4, thorn: 5, log: 2 }), { fox: 2 }, { coinRows: 9, crystals: 2, hearts: 1, hint: 'Ein Fuchs klaut Münzen! Lauf ihm hinterher und hol sie dir zurück.' }],
  ['Das Honigtal', 170, 75, [W(45), CARRY, GOAL], { small: 0.5, pine: 0.5 }, { stone: 4 }, O({ rock: 4, thorn: 4, log: 2 }), { bear: 1 }, { coinRows: 7, crystals: 2, hearts: 2, hint: 'Trag den Honigtopf ins Ziel! Wirst du getroffen, fällt er runter – einfach wieder aufheben. Vorsicht vor dem Bären!' }],
  ['Wettlauf gegen die Sonne', 150, 55, [W(40), GOAL], { small: 0.6, pine: 0.4 }, { stone: 2 }, O({ rock: 5, thorn: 4, log: 2 }), { fox: 1 }, { countdown: 85, coinRows: 6, crystals: 2, hearts: 1, hint: 'COUNTDOWN-LEVEL: Erreiche das Ziel, bevor die Sonne untergeht!' }],
  ['Der Dornenpfad', 185, 75, [W(70), { t: 'hearts', n: 2 }, GOAL], { small: 0.4, pine: 0.6 }, { stone: 4 }, O({ rock: 5, thorn: 12, log: 3 }), { bear: 1, fox: 1 }, { coinRows: 8, crystals: 3, hearts: 2, hint: 'Viele Dornen! Komm mit mindestens 2 Herzen ins Ziel.' }],
  ['Die erste Prüfung', 210, 90, [W(60), FIX(15), { t: 'giant', n: 2 }, GOAL], { small: 0.3, pine: 0.7 }, { stone: 5 }, O({ rock: 6, thorn: 10, log: 4 }), { bear: 1, fox: 2 }, { giants: 3, coinRows: 9, crystals: 3, hearts: 2, hint: 'Die Brücke ist kaputt! Sammle Holz und stell dich auf den Reparatur-Platz davor.' }],
  null, // Boss 1
  // ---------------- RIVERLANDS
  ['Die kaputte Flussbrücke', 160, 70, [W(30), R('hardwood', 10), FIX(20), GOAL], { small: 0.3, pine: 0.3, hard: 0.4 }, { stone: 4, plant: 4 }, O({ rock: 3, thorn: 3, stream: 1, mud: 2 }), {}, { coinRows: 6, crystals: 2, hearts: 1, hint: 'Repariere die Brücke mit 20 Holz. Im Fluss treibt dich die Strömung zur Seite. Eichen geben Hartholz.' }],
  ['Steine & Strömung', 170, 70, [R('stone', 20), R('hardwood', 12), GOAL], { pine: 0.4, hard: 0.6 }, { stone: 7, plant: 3 }, O({ rock: 3, thorn: 3, stream: 2, mud: 2 }), {}, { coinRows: 6, crystals: 2, hearts: 1, hint: 'Treibende Baumstämme im Fluss – gut timen!' }],
  ['Schlammige Pfade', 175, 80, [FIND(4), R('plant', 8), GOAL], { small: 0.3, pine: 0.3, hard: 0.4 }, { stone: 3, plant: 7 }, O({ rock: 3, thorn: 4, mud: 7, stream: 1 }), { boar: 1 }, { coinRows: 7, crystals: 2, hearts: 1, hint: 'Die Fischer haben 4 Netze verloren – folge den blauen Lichtsäulen. Schlamm bremst dich!' }],
  ['Die Kupfermine', 175, 75, [R('copper', 9), R('stone', 15), GOAL], { pine: 0.5, hard: 0.5 }, { stone: 6, copper: 5 }, O({ rock: 5, thorn: 3, boulder: 2, mud: 2 }), {}, { coinRows: 6, crystals: 3, hearts: 2, hint: 'Kupfer braucht eine Axt der Stufe 2. Rollende Felsen werden rot angekündigt!' }],
  ['Wildschwein-Wiese', 180, 80, [CARRY, R('hardwood', 12), GOAL], { small: 0.3, hard: 0.7 }, { stone: 4, plant: 4 }, O({ rock: 6, thorn: 3, mud: 3, stream: 1 }), { boar: 3, fox: 1 }, { coinRows: 8, crystals: 2, hearts: 2, hint: 'Liefere die Fischkiste ins Ziel – die Wildschweine wollen sie dir abjagen!' }],
  ['Brücken über dem Fluss', 185, 80, [R('hardwood', 20), R('rcrystal', 4), GOAL], { pine: 0.4, hard: 0.6 }, { stone: 3, rcrystal: 3 }, O({ rock: 3, thorn: 3, bridge: 2, stream: 1 }), { fox: 1 }, { coinRows: 7, crystals: 3, hearts: 2, hint: 'Die alten Brücken stürzen ein, wenn du stehen bleibst – weiterlaufen!' }],
  ['Wettlauf zum Wasserfall', 170, 65, [R('stone', 15), GOAL], { pine: 0.5, hard: 0.5 }, { stone: 6, rcrystal: 2 }, O({ rock: 4, thorn: 3, stream: 2, bridge: 1, mud: 2 }), { boar: 1 }, { countdown: 95, coinRows: 6, crystals: 2, hearts: 1, hint: 'COUNTDOWN-LEVEL: Der Fluss steigt – schnell zum Ziel!' }],
  ['Die Bärenhöhle', 195, 85, [R('hardwood', 25), R('copper', 6), { t: 'hearts', n: 1 }, GOAL], { pine: 0.3, hard: 0.5, honey: 0.2 }, { stone: 4, copper: 4, plant: 3 }, O({ rock: 4, thorn: 4, mud: 3, boulder: 1 }), { bear: 2, boar: 1 }, { coinRows: 8, crystals: 3, hearts: 2, hint: 'Zwei Bären! Halte Abstand von den Honigbäumen.' }],
  ['Die Felslawine', 210, 90, [R('stone', 25), R('copper', 8), R('rcrystal', 4), GOAL], { pine: 0.4, hard: 0.6 }, { stone: 7, copper: 5, rcrystal: 3 }, O({ rock: 5, thorn: 4, boulder: 4, bridge: 1, stream: 1 }), { boar: 2, fox: 1 }, { coinRows: 9, crystals: 4, hearts: 3, hint: 'Die letzte Prüfung der Riverlands.' }],
  null, // Boss 2
  // ---------------- ANCIENT FOREST
  ['Das alte Tor', 180, 80, [FIND(3), R('parts', 6), GOAL], { pine: 0.3, ancient: 0.5, hard: 0.2 }, { stone: 3, parts: 4 }, O({ rock: 4, thorn: 3, trap: 3, wall: 1 }), {}, { coinRows: 7, crystals: 3, hearts: 2, artifact: 1, hint: 'Finde die 3 Runensteine. Stachelfallen leuchten rot, bevor sie zustechen.' }],
  ['Wandelnde Mauern', 190, 80, [R('ancient', 12), R('metal', 4), GOAL], { pine: 0.3, ancient: 0.7 }, { stone: 3, metal: 4, parts: 3 }, O({ rock: 3, thorn: 2, wall: 4, trap: 2 }), {}, { coinRows: 7, crystals: 3, hearts: 2, artifact: 1, hint: 'Steinmauern gleiten hin und her – such die Lücke.' }],
  ['Der Kristallhain', 190, 85, [CARRY, R('mcrystal', 4), GOAL], { ancient: 0.7, hard: 0.3 }, { mcrystal: 3, metal: 2, plant: 4 }, O({ rock: 4, thorn: 3, energy: 2, trap: 2 }), { boar: 1 }, { coinRows: 8, crystals: 4, hearts: 2, artifact: 1, hint: 'Bring die Kristallkiste sicher ins Ziel. Energiefelder flackern kurz, bevor sie angehen.' }],
  ['Verborgene Fallen', 200, 85, [R('parts', 10), R('metal', 6), { t: 'hearts', n: 1 }, GOAL], { pine: 0.3, ancient: 0.7 }, { metal: 4, parts: 5 }, O({ rock: 3, thorn: 3, trap: 9, wall: 1 }), { fox: 1 }, { coinRows: 8, crystals: 3, hearts: 2, hint: 'Überall Fallen. Achte auf das rote Leuchten.' }],
  ['Die Sprungsteine', 190, 80, [R('ancient', 14), GOAL], { ancient: 0.6, pine: 0.4 }, { metal: 3, mcrystal: 2 }, O({ rock: 3, thorn: 2, gap: 4, platforms: 1 }), {}, { coinRows: 7, crystals: 3, hearts: 2, artifact: 1, hint: 'SPRINGEN: Tippe auf den Sprung-Knopf rechts unten (PC: Leertaste).' }],
  ['Die Energiefelder', 200, 85, [R('mcrystal', 6), R('metal', 6), GOAL], { ancient: 0.8, hard: 0.2 }, { mcrystal: 4, metal: 4 }, O({ rock: 3, thorn: 2, energy: 5, wall: 2 }), { bear: 1 }, { coinRows: 8, crystals: 4, hearts: 2, hint: 'Warte, bis das Feld aus ist – dann durch!' }],
  ['Wettlauf der Ruinen', 180, 70, [R('parts', 8), GOAL], { ancient: 0.6, pine: 0.4 }, { parts: 5, metal: 2 }, O({ rock: 3, thorn: 2, trap: 4, gap: 2, platforms: 1 }), {}, { countdown: 100, coinRows: 7, crystals: 3, hearts: 2, hint: 'COUNTDOWN-LEVEL: Die Ruinen stürzen ein – lauf!' }],
  ['Zerfallene Brücken', 210, 95, [R('ancient', 12), FIX(25), GOAL], { ancient: 0.7, hard: 0.3 }, { mcrystal: 3, metal: 3, parts: 3 }, O({ rock: 3, thorn: 3, platforms: 3, gap: 2, trap: 2 }), { boar: 1 }, { coinRows: 8, crystals: 4, hearts: 3, artifact: 1, hint: 'Repariere die alte Brücke mit 25 Holz. Die Plattformen zerbröseln unter deinen Füßen!' }],
  ['Das Herz des Waldes', 230, 100, [R('ancient', 18), R('mcrystal', 6), R('parts', 8), { t: 'hearts', n: 1 }, GOAL], { ancient: 0.8, pine: 0.2 }, { mcrystal: 4, metal: 4, parts: 5 }, O({ rock: 3, thorn: 3, wall: 2, trap: 4, energy: 2, gap: 2, platforms: 1 }), { bear: 1, boar: 1, fox: 1 }, { coinRows: 9, crystals: 5, hearts: 3, artifact: 1, hint: 'Die letzte Prüfung vor dem Waldwächter.' }],
  null, // Boss 3
];
const BOSS_DEFS = {
  10: { boss: 'squirrel', name: 'Der Eichhörnchen-König', gold: 60, reward: { coins: 2500, crystals: 15 }, hint: 'Er versperrt den Ausgang! Weiche Eicheln und Zapfen aus. Bring die goldene Eichel zur Blaskanone – fällt er herunter, schlag zu! (3 Treffer)' },
  20: { boss: 'boarking', name: 'Der Keilerkönig', gold: 75, reward: { coins: 6000, crystals: 30 }, hint: 'Spring über die Stampf-Welle. Lock ihn gegen einen Felsen – betäubt kannst du ihn treffen! (3 Treffer)' },
  30: { boss: 'guardian', name: 'Der Waldwächter', gold: 90, reward: { coins: 15000, crystals: 60 }, hint: 'Rote Kreise = Faustschlag. Wurzeln brechen aus dem Boden. Steckt seine Faust fest, leuchtet sein Brust-Kristall – triff ihn! (3 Treffer)' },
};

export const LEVELS = PLAN.map((p, i) => {
  const id = i + 1, sec = sectionOf(id);
  if (!p) { const b = BOSS_DEFS[id]; return { id, sec: sec.id, name: b.name, boss: b.boss, length: 0, medals: medals(b.gold), tasks: [{ t: 'boss' }], reward: b.reward, hint: b.hint, hearts: 0, coinRows: 0, crystals: 0, side: ['nohit', 'gold'] }; }
  const [name, length, gold, tasks, mix, nodes, obst, animals, ex] = p;
  const k = id - (sec.from - 1);
  const reward = { coins: nice(100 * Math.pow(1.24, id - 1) + k * 10), crystals: 1 + Math.floor(id / 3) };
  // Nebenaufgaben: immer eine Schatztruhe, dazu je nach Level Fuchs, Kristalle, ohne Treffer oder Gold-Zeit
  const side = ['chest', animals.fox ? 'fox' : ex.countdown ? 'crystals' : ['nohit', 'crystals', 'gold'][id % 3]];
  return { id, sec: sec.id, name, length, medals: medals(gold), tasks: tasks.map((t) => (t.t === 'find' || t.t === 'carry' ? { ...t, look: sec.id } : t)), mix, nodes, obst, animals, rows: 0.95 + k * 0.035, giants: ex.giants || 0, coinRows: ex.coinRows, crystals: ex.crystals, hearts: ex.hearts, artifact: ex.artifact || 0, countdown: ex.countdown || 0, reward, hint: ex.hint, side };
});
export const MEDALS = { gold: { name: 'Gold', icon: '🥇', bonus: 0.5, xp: 60, rank: 3 }, silver: { name: 'Silber', icon: '🥈', bonus: 0.3, xp: 35, rank: 2 }, bronze: { name: 'Bronze', icon: '🥉', bonus: 0.15, xp: 20, rank: 1 } };
export const medalFor = (def, t) => (t <= def.medals.gold ? 'gold' : t <= def.medals.silver ? 'silver' : t <= def.medals.bronze ? 'bronze' : null);
export const xpLevel = (xp) => Math.floor(Math.sqrt(xp / 120)) + 1;
export const xpForLevel = (l) => (l - 1) * (l - 1) * 120;

export function taskText(t) {
  switch (t.t) {
    case 'wood': return `${t.n} Holz sammeln`;
    case 'res': return `${t.n} ${RES[t.r].name} sammeln`;
    case 'goal': return 'Das Ziel erreichen';
    case 'coins': return `${t.n} Münzen einsammeln`;
    case 'giant': return `${t.n} Baumriesen fällen`;
    case 'hearts': return `Mit mindestens ${t.n} Herz${t.n > 1 ? 'en' : ''} ankommen`;
    case 'boss': return 'Den Boss besiegen';
    case 'find': return `${t.n} verlorene ${{ valley: 'Laternen', river: 'Fischernetze', ancient: 'Runensteine' }[t.look] || 'Gegenstände'} finden`;
    case 'carry': return `${{ valley: 'Den Honigtopf', river: 'Die Fischkiste', ancient: 'Die Kristallkiste' }[t.look] || 'Die Lieferung'} ins Ziel tragen`;
    case 'repair': return `Die Brücke reparieren (${t.n} Holz)`;
    default: return '';
  }
}
export const fmt = (n) => Math.floor(n).toLocaleString('de-DE');
// Dauer lesbar: 90 → „1:30 Min“, 5400 → „1 Std 30 Min“
export const fmtDur = (s) => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.round(s / 60)} Min` : `${Math.floor(s / 3600)} Std${s % 3600 >= 60 ? ` ${Math.round((s % 3600) / 60)} Min` : ''}`);
// Restzeit als Uhr: 3725 → „1:02:05“, 125 → „2:05“
export const fmtLeft = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
export const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ------------------------------------------------------------------ Tiere (Sammelbuch)
export const ANIMALS = {
  rabbit: { name: 'Hase', icon: '🐇', desc: 'Harmlos. Hoppelt davon, wenn du kommst.' },
  bird: { name: 'Waldvogel', icon: '🐦', desc: 'Fliegt auf, wenn du vorbeiläufst.' },
  fox: { name: 'Fuchs', icon: '🦊', desc: 'Läuft neben dir her und klaut Münzen. Fang ihn!' },
  bear: { name: 'Bär', icon: '🐻', desc: 'Bewacht Honigbäume. Richtet sich auf, brüllt – und stürmt los.' },
  boar: { name: 'Wildschwein', icon: '🐗', desc: 'Scharrt mit den Hufen und stürmt dann geradeaus.' },
  squirrel: { name: 'Eichhörnchen-König', icon: '🐿️', desc: 'Boss von Green Valley. Wirft Eicheln.' },
  boarking: { name: 'Keilerkönig', icon: '👑', desc: 'Boss der Riverlands. Stampft und stürmt.' },
  guardian: { name: 'Waldwächter', icon: '🌳', desc: 'Boss des Ancient Forest. Uralter Baumriese.' },
};
export const ARTIFACTS = {
  amulet: { name: 'Mondamulett', icon: '🌙' }, mask: { name: 'Wurzelmaske', icon: '🎭' }, compass: { name: 'Alter Kompass', icon: '🧭' },
  horn: { name: 'Jagdhorn', icon: '📯' }, key: { name: 'Steinschlüssel', icon: '🗝️' }, idol: { name: 'Kristall-Idol', icon: '🗿' },
};
export const TROPHIES = { squirrel: { name: 'Goldene Eichel', icon: '🌰' }, boarking: { name: 'Keilerkrone', icon: '👑' }, guardian: { name: 'Herz des Waldes', icon: '💚' } };

// ------------------------------------------------------------------ Angelplatz
export const FISH = {
  trout: { name: 'Forelle', icon: '🐟', price: 15, w: 50 },
  perch: { name: 'Flussbarsch', icon: '🐠', price: 25, w: 30 },
  carp: { name: 'Goldkarpfen', icon: '🐡', price: 45, w: 14 },
  crystal: { name: 'Kristallfisch', icon: '💎', price: 150, w: 5, rare: true },
  catfish: { name: 'Legendärer Waldwels', icon: '🐋', price: 600, w: 1, rare: true },
};
export const FISH_UP = {
  rod: { name: 'Angel', icon: '🎣', max: 5, desc: 'Der Zeiger läuft langsamer', cost: (l) => nice(150 * Math.pow(2, l - 1)) },
  chance: { name: 'Fangchance', icon: '🎯', max: 5, desc: 'Größere grüne Zone', cost: (l) => nice(200 * Math.pow(2, l - 1)) },
  speed: { name: 'Geschwindigkeit', icon: '⏱️', max: 5, desc: 'Fische beißen schneller an', cost: (l) => nice(120 * Math.pow(1.9, l - 1)) },
  bait: { name: 'Köder', icon: '🪱', max: 5, desc: '+20 % Verkaufswert pro Stufe', cost: (l) => nice(250 * Math.pow(2, l - 1)) },
  rare: { name: 'Seltenheit', icon: '✨', max: 5, desc: 'Mehr seltene Fische', cost: (l) => nice(400 * Math.pow(2.1, l - 1)) },
};

// ------------------------------------------------------------------ Heimatinsel: 6 Gebäude mit Ausbaustufen + Bauzeit
// Jede Stufe: cost (Münzen + Rohstoffe aus Lager/Rucksack), time (Sekunden Bauzeit, läuft auch offline weiter), eff (Text)
// Stufe 4 braucht die Riverlands (Boss 1 besiegt), Stufe 5 den Ancient Forest (Boss 2 besiegt).
export const OFFLINE_H = 8; // passives Einkommen/Produktion zählt höchstens 8 Stunden
export const BUILDINGS = {
  werkstatt: {
    name: 'Werkstatt', icon: '🔨', max: 5, start: 1, unlock: 1,
    role: 'Hier verbesserst du Axt, Rucksack, Tempo, Magnet und Schutz. Jede Stufe erlaubt bessere Ausrüstung.',
    levels: [null,
      { cost: {}, time: 0, eff: 'Ausrüstung bis Stufe 2' },
      { cost: { coins: 400, wood: 40 }, time: 180, eff: 'Ausrüstung bis Stufe 4 · Dach & Werkzeugwand' },
      { cost: { coins: 2500, wood: 60, stone: 40 }, time: 1200, eff: 'Ausrüstung bis Stufe 6 · Werkstatt-Hütte' },
      { cost: { coins: 9000, planks: 120, copper: 20 }, time: 3600, eff: 'Ausrüstung bis Stufe 8 · Schmiede mit Esse' },
      { cost: { coins: 30000, metal: 40, parts: 20 }, time: 7200, eff: 'Ausrüstung bis Stufe 10 · Meisterschmiede' },
    ],
  },
  lager: {
    name: 'Lagerhaus', icon: '📦', max: 5, start: 1, unlock: 1,
    role: 'Bewahrt deine Rohstoffe auf. Je größer, desto mehr passt hinein – das Sägewerk produziert nur, solange Platz ist.',
    cap: [0, 150, 400, 1000, 2500, 6000],
    levels: [null,
      { cost: {}, time: 0, eff: 'Platz für 150 Teile' },
      { cost: { coins: 600, wood: 60 }, time: 300, eff: 'Platz für 400 Teile · Unterstand' },
      { cost: { coins: 3000, wood: 100, stone: 60 }, time: 1800, eff: 'Platz für 1.000 Teile · Lagerhalle' },
      { cost: { coins: 10000, planks: 150, hardwood: 60 }, time: 3600, eff: 'Platz für 2.500 Teile · Ladekran' },
      { cost: { coins: 28000, planks: 300, metal: 30 }, time: 9000, eff: 'Platz für 6.000 Teile · zweite Halle' },
    ],
  },
  markt: {
    name: 'Marktplatz', icon: '🏪', max: 5, start: 0, unlock: 3,
    role: 'Hier verkaufst du Rohstoffe. Händler bringen dir außerdem Münzen – auch wenn du nicht spielst (bis 8 Stunden).',
    rate: [0, 10, 20, 35, 60, 100], bonus: [0, 0, 0.05, 0.1, 0.15, 0.2],
    levels: [null,
      { cost: { coins: 300, wood: 30 }, time: 120, eff: 'Verkaufen · 10 Münzen/Min' },
      { cost: { coins: 1500, wood: 60, stone: 30 }, time: 720, eff: '20 Münzen/Min · Preise +5 %' },
      { cost: { coins: 5000, planks: 60, hardwood: 30 }, time: 2400, eff: '35 Münzen/Min · +10 % · Tagesangebot (+50 % auf einen Rohstoff)' },
      { cost: { coins: 12000, planks: 120, copper: 25 }, time: 5400, eff: '60 Münzen/Min · Preise +15 %' },
      { cost: { coins: 30000, goods: 25, metal: 20 }, time: 10800, eff: '100 Münzen/Min · Preise +20 %' },
    ],
  },
  saege: {
    name: 'Sägewerk', icon: '🪚', max: 5, start: 0, unlock: 5,
    role: 'Holzfäller bringen automatisch Holz ins Lager, die Säge macht daraus Bretter – und ab Stufe 3 wertvolle Holzwaren.',
    wood: [0, 2, 4, 7, 11, 16], sec: [0, 6, 4, 2.5, 1.6, 1.1], goodsSec: [0, 0, 0, 12, 8, 5],
    levels: [null,
      { cost: { coins: 800, wood: 50 }, time: 300, eff: '2 Holz/Min · 1 Brett alle 6 s' },
      { cost: { coins: 3000, wood: 80, planks: 30 }, time: 900, eff: '4 Holz/Min · Brett alle 4 s · Holzplatz' },
      { cost: { coins: 8000, planks: 120, hardwood: 40 }, time: 2700, eff: '7 Holz/Min · Holzwaren · zweites Band' },
      { cost: { coins: 18000, planks: 250, metal: 15 }, time: 5400, eff: '11 Holz/Min · Brett alle 1,6 s · Wasserrad' },
      { cost: { coins: 40000, goods: 40, metal: 40, parts: 15 }, time: 10800, eff: '16 Holz/Min · Großsägewerk' },
    ],
  },
  hafen: {
    name: 'Hafen', icon: '⚓', max: 5, start: 0, unlock: 7,
    role: 'Angeln, Schiffsaufträge und der Weg zur Nachbarinsel.',
    levels: [null,
      { cost: { coins: 300, wood: 30 }, time: 180, eff: 'Angelsteg · Angeln' },
      { cost: { coins: 3000, planks: 50, stone: 30 }, time: 1200, eff: 'Kai mit Boot · Schiffsaufträge (1 Boot)' },
      { cost: { coins: 8000, planks: 120, copper: 15 }, time: 2700, eff: 'Brücke zur Nachbarinsel · Bootswerft-Bauplatz' },
      { cost: { coins: 15000, hardwood: 80, rcrystal: 8 }, time: 5400, eff: 'Leuchtturm · Aufträge +25 % · seltene Fische ×1,5' },
      { cost: { coins: 32000, metal: 30, parts: 20 }, time: 10800, eff: 'Großer Pier · +1 Boot' },
    ],
  },
  werft: {
    name: 'Bootswerft', icon: '⛵', max: 3, start: 0, unlock: 7, needs: { hafen: 3 },
    role: 'Baut Boote für Schiffsaufträge. Mehr Boote = mehr Aufträge gleichzeitig, schnellere Fahrten.',
    levels: [null,
      { cost: { coins: 6000, planks: 100, hardwood: 40 }, time: 1800, eff: '+1 Boot' },
      { cost: { coins: 15000, planks: 200, copper: 30 }, time: 5400, eff: '+1 Boot · Fahrten 20 % schneller' },
      { cost: { coins: 30000, metal: 40, ancient: 30 }, time: 10800, eff: '+1 Boot · Fahrten 35 % schneller' },
    ],
  },
};
export const BUILD_ORDER = ['werkstatt', 'lager', 'markt', 'saege', 'hafen', 'werft'];
// Schiffsaufträge: Rohstoffe verschiffen → nach der Fahrt mehr Münzen als beim Verkauf (+ manchmal Kristalle)
export const SHIP_TIMES = [300, 900, 1800, 3600];

// ------------------------------------------------------------------ Aufträge
export const QUEST_POOL = {
  daily: [
    { id: 'trees', ev: 'tree', n: 25, txt: 'Fälle 25 Bäume', reward: { coins: 300 } },
    { id: 'coins', ev: 'coin', n: 60, txt: 'Sammle 60 Münzen im Level', reward: { coins: 250 } },
    { id: 'runs', ev: 'win', n: 3, txt: 'Schaffe 3 Level', reward: { coins: 350, crystals: 1 } },
    { id: 'fish', ev: 'fish', n: 5, txt: 'Fange 5 Fische', reward: { coins: 250 } },
    { id: 'sell', ev: 'sell', n: 100, txt: 'Verkaufe 100 Holz', reward: { coins: 300 } },
    { id: 'medal', ev: 'gold', n: 1, txt: 'Hol eine Goldmedaille', reward: { crystals: 2 } },
    { id: 'ore', ev: 'ore', n: 8, txt: 'Baue 8 Steine/Erze ab', reward: { coins: 300 } },
    { id: 'heart', ev: 'heart', n: 2, txt: 'Sammle 2 Herzen ein', reward: { coins: 200 } },
  ],
  weekly: [
    { id: 'wtrees', ev: 'tree', n: 250, txt: 'Fälle 250 Bäume', reward: { coins: 3000, crystals: 5 } },
    { id: 'wruns', ev: 'win', n: 20, txt: 'Schaffe 20 Level', reward: { coins: 3500, crystals: 5 } },
    { id: 'wfish', ev: 'fish', n: 40, txt: 'Fange 40 Fische', reward: { coins: 2500, crystals: 4 } },
    { id: 'wgold', ev: 'gold', n: 8, txt: 'Hol 8 Goldmedaillen', reward: { crystals: 10 } },
    { id: 'wfox', ev: 'fox', n: 5, txt: 'Fang 5 Füchse', reward: { coins: 2000, crystals: 3 } },
    { id: 'wboss', ev: 'boss', n: 1, txt: 'Besiege einen Boss', reward: { coins: 4000, crystals: 6 } },
  ],
};
export const BOOK_REWARD = { animals: { coins: 2000, crystals: 10 }, fish: { coins: 3000, crystals: 10 }, res: { coins: 2500, crystals: 10 }, trophies: { coins: 10000, crystals: 30 } };

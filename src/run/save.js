// Spielstand & Einstellungen (localStorage) – übersteht das Schließen der App.
// v2: alles wird gespeichert (Level, Medaillen, Upgrades, Bosse, Gebäude, passives Einkommen, Fische, Aufträge, Sammelbuch, Währungen).
import { migrateIsland } from './island.js';
const KEY = 'one-more-run-save-v1'; // Schlüssel bleibt gleich → alte Spielstände werden übernommen
const SKEY = 'one-more-run-settings-v1';

export function newState() {
  return {
    v: 3,
    coins: 0, crystals: 0, xp: 0,
    bag: {}, // Rucksack-Inhalt { wood: 12, stone: 3 … }
    store: {}, // Lager in der Basis
    up: { pack: 1, axe: 1, speed: 1, magnet: 1, shield: 1 },
    unlocked: 1, // höchstes freigeschaltetes Level
    done: {}, // { levelId: true }
    medal: {}, // { levelId: 'gold' | 'silver' | 'bronze' }
    best: {}, // { levelId: Sekunden }
    bosses: {}, // { squirrel: true }
    tut: 0,
    stored: 0, // jemals verkauftes/eingelagertes Holz (Holzstapel-Optik)
    stats: { runs: 0, trees: 0, earned: 0, fish: 0, foxes: 0 },
    // Gebäude
    // Heimatinsel (Update 3.0): Gebäude-Stufen, laufender Bauauftrag, Produktion, Schiffe
    b: { _v: 3, werkstatt: 1, lager: 1, markt: 0, saege: 0, hafen: 0, werft: 0 },
    build: null, // { id, to, start, end } – echte Uhrzeiten, laufen auch bei geschlossener App
    markt: { bank: 0 },
    saw: { prog: 0, gprog: 0, wprog: 0 },
    ships: { offers: [], boats: [], seq: 0 },
    dock: { up: { rod: 1, chance: 1, speed: 1, bait: 1, rare: 1 } }, // Angel-Verbesserungen
    sides: {}, // erledigte Nebenaufgaben { levelId: true }
    fish: {}, // Fisch-Inventar { trout: 3 }
    quests: { day: '', week: '', daily: [], weekly: [] },
    book: { animals: {}, fish: {}, res: {}, artifacts: {}, claimed: {} },
    // Weihnachts-Event & Outfits
    xmas: { year: 0, doors: {} }, // doors[n] = { p, done, claimed }
    skin: 'explorer', skins: { explorer: true },
    lastSeen: Date.now(),
  };
}
// fehlende Felder aus den Standardwerten ergänzen (Migration v1 → v2 und künftige Erweiterungen)
function deepMerge(def, s) {
  if (Array.isArray(def)) return Array.isArray(s) ? s : def;
  if (typeof def !== 'object' || def === null) return s === undefined ? def : s;
  const out = { ...def };
  if (s && typeof s === 'object') for (const k in s) out[k] = k in def ? deepMerge(def[k], s[k]) : s[k];
  return out;
}
export function migrate(s) {
  const hadB = !!(s.b && s.b._v === 3);
  const n = deepMerge(newState(), s);
  if (!hadB) { n.b = null; n._notes = migrateIsland(n); } // Gebäude aus Update 2.0 übernehmen
  if (!s.v || s.v < 2) {
    if (s.wood > 0) n.bag.wood = (n.bag.wood || 0) + s.wood; // Holz aus dem alten Rucksack übernehmen
    delete n.wood;
  }
  n.v = 3; delete n.trade; delete n.projects; delete n.dock.built;
  return n;
}
const DEF_SET = { sound: true, music: true, quality: 'high', sens: 1, ctrl: { joy: null, jump: null, size: 1 } }; // ctrl: Positionen als Anteil des Bildschirms (null = Standard)
export const SaveSystem = {
  has() { try { return !!localStorage.getItem(KEY); } catch { return false; } },
  load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v >= 1 && s.v <= 3) return migrate(s); } catch { /* leer */ }
    return null;
  },
  save(state) { try { state.lastSeen = Date.now(); localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* egal */ } },
  settings() { try { return { ...DEF_SET, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch { return { ...DEF_SET }; } },
  saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* egal */ } },
};

// Spielstand & Einstellungen (localStorage) – übersteht das Schließen der App
const KEY = 'one-more-run-save-v1';
const SKEY = 'one-more-run-settings-v1';

export function newState() {
  return {
    v: 1,
    coins: 0, crystals: 0,
    wood: 0, // Holz im Rucksack
    up: { pack: 1, axe: 1, speed: 1, magnet: 1 },
    unlocked: 1, // höchstes freigeschaltetes Level
    done: {}, // { levelId: true }
    tut: 0, // 0 = zum Wald, 1 = verkaufen, 2 = upgraden, 3 = fertig
    stored: 0, // verkauftes Holz insgesamt (füllt das Holzlager in der Basis)
    stats: { runs: 0, trees: 0, earned: 0 },
  };
}
const DEF_SET = { sound: true, music: true, quality: 'high', sens: 1 };
export const SaveSystem = {
  has() { try { return !!localStorage.getItem(KEY); } catch { return false; } },
  load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) { const n = newState(); return { ...n, ...s, up: { ...n.up, ...s.up }, stats: { ...n.stats, ...s.stats } }; }
    } catch { /* leer */ }
    return null;
  },
  save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* egal */ } },
  settings() { try { return { ...DEF_SET, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch { return { ...DEF_SET }; } },
  saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* egal */ } },
};

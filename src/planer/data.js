// Produkt-Planer – Speicher (nur in diesem Browser) und Bewertung der Produkte.
const KEY = 'produktPlaner.v1';

export const CATS = {
  lampe: { icon: '💡', name: 'Lampe / Licht' },
  schmuck: { icon: '💞', name: 'Schmuck / Armbänder' },
  sterne: { icon: '🌌', name: 'Sternenkarte / Projektor' },
  kleidung: { icon: '👕', name: 'Partner-Kleidung' },
  spiel: { icon: '🃏', name: 'Spiel / Fragenkarten' },
  pluesch: { icon: '🧸', name: 'Plüsch / Kuscheltier' },
  foto: { icon: '🖼️', name: 'Foto / Erinnerung' },
  deko: { icon: '🕯️', name: 'Deko / Zuhause' },
  sonst: { icon: '🎁', name: 'Sonstiges' },
};

export const SEASONS = {
  weihnachten: { icon: '🎄', name: 'Weihnachten' },
  valentin: { icon: '💘', name: 'Valentinstag' },
  jahr: { icon: '📅', name: 'Ganzjährig' },
};

// Vorschläge zum Suchen im TikTok-Shop-Marktplatz (ohne Zahlen – die trägst du selbst ein)
export const SUGGESTIONS = [
  { name: 'Fernbeziehungs-Lampen (Touch)', cat: 'lampe', fit: 5, seasons: ['weihnachten', 'valentin'] },
  { name: 'Magnet-Pärchenarmbänder', cat: 'schmuck', fit: 5, seasons: ['valentin', 'jahr'] },
  { name: 'Partnerketten (Herz in zwei Hälften)', cat: 'schmuck', fit: 4, seasons: ['valentin', 'weihnachten'] },
  { name: 'Personalisierte Sternenkarte', cat: 'sterne', fit: 5, seasons: ['valentin', 'weihnachten'] },
  { name: 'Galaxy-Projektor / Sternenhimmel-Licht', cat: 'sterne', fit: 4, seasons: ['weihnachten', 'jahr'] },
  { name: 'Mondlampe mit Gravur', cat: 'lampe', fit: 4, seasons: ['valentin', 'weihnachten'] },
  { name: 'Pärchen-Pyjamas', cat: 'kleidung', fit: 4, seasons: ['weihnachten'] },
  { name: 'Partner-Hoodies', cat: 'kleidung', fit: 3, seasons: ['jahr'] },
  { name: 'Fragenkarten-Spiel für Paare', cat: 'spiel', fit: 4, seasons: ['jahr', 'valentin'] },
  { name: 'Plüsch-Pärchen / Kuscheltier', cat: 'pluesch', fit: 4, seasons: ['valentin', 'weihnachten'] },
  { name: 'LED-Fotorahmen / Fotoalbum', cat: 'foto', fit: 4, seasons: ['weihnachten', 'valentin'] },
  { name: 'Duftkerzen-Set', cat: 'deko', fit: 3, seasons: ['weihnachten'] },
];

export const DEFAULT_PROFILE = '3D-animierte Couple-Videos: kurze, süße Pärchen-Geschichten (Alltag, Überraschungen, Fernbeziehung, kleine Streits und Versöhnung).';

function blank() {
  return { products: [], profile: DEFAULT_PROFILE, apiKey: '', nextId: 1 };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const d = JSON.parse(raw);
    return { ...blank(), ...d, products: Array.isArray(d.products) ? d.products : [] };
  } catch {
    return blank();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// Sicherung ohne API-Schlüssel
export function exportJson(state) {
  const { apiKey, ...rest } = state;
  return JSON.stringify({ app: 'produkt-planer', version: 1, ...rest }, null, 2);
}

export function importJson(text, state) {
  const d = JSON.parse(text);
  if (!d || d.app !== 'produkt-planer' || !Array.isArray(d.products)) throw new Error('Das ist keine Planer-Sicherung.');
  return { ...blank(), ...d, apiKey: state.apiKey };
}

export function newProduct(state, init = {}) {
  return {
    id: state.nextId++,
    name: '',
    link: '',
    cat: 'sonst',
    price: null,
    commission: null,
    sales: null,
    rating: null,
    sample: false,
    fit: 3,
    seasons: [],
    note: '',
    ideas: [],
    videos: [],
    created: Date.now(),
    ...init,
  };
}

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

// Welche Saison steht gerade an? (Weihnachten: 1.11.–24.12., Valentinstag: 26.12.–14.2.)
export function activeSeasons(date = new Date()) {
  const m = date.getMonth() + 1, d = date.getDate();
  const out = ['jahr'];
  if (m === 11 || (m === 12 && d <= 24)) out.push('weihnachten');
  if ((m === 12 && d >= 26) || m === 1 || (m === 2 && d <= 14)) out.push('valentin');
  return out;
}

export function earnPerSale(p) {
  const price = num(p.price), c = num(p.commission);
  return price != null && c != null ? (price * c) / 100 : null;
}

// Was deine eigenen Videos zu diesem Produkt gebracht haben
export function videoStats(p) {
  const v = p.videos || [];
  const views = v.reduce((s, x) => s + (num(x.views) || 0), 0);
  const sales = v.reduce((s, x) => s + (num(x.sales) || 0), 0);
  const eps = earnPerSale(p);
  return {
    count: v.length,
    views,
    sales,
    earned: eps != null ? sales * eps : null,
    per1k: views > 0 ? (sales / views) * 1000 : null,
  };
}

// Bewertung 0–100 mit Aufschlüsselung
export function score(p, date = new Date()) {
  const parts = [];
  const eps = earnPerSale(p);
  const earn = eps == null ? 0 : Math.min(30, (eps / 4) * 30);
  parts.push({ label: 'Verdienst pro Verkauf', pts: earn, max: 30, info: eps == null ? 'Preis + Provision fehlen' : `${eps.toFixed(2).replace('.', ',')} €` });

  const sales = num(p.sales);
  const demand = sales == null ? 0 : Math.min(25, (Math.log10(sales + 1) / 4) * 25);
  parts.push({ label: 'Nachfrage (Verkäufe)', pts: demand, max: 25, info: sales == null ? 'Verkaufszahl fehlt' : `${sales.toLocaleString('de-DE')} verkauft` });

  const fit = Math.max(1, Math.min(5, num(p.fit) || 3));
  parts.push({ label: 'Passt zu deinen Animationen', pts: fit * 5, max: 25, info: `${fit} von 5` });

  const r = num(p.rating);
  const rp = r == null ? 2 : r >= 4.5 ? 5 : r >= 4 ? 3 : 0;
  parts.push({ label: 'Bewertungen', pts: rp, max: 5, info: r == null ? 'unbekannt' : `${r.toString().replace('.', ',')} ★` });

  parts.push({ label: 'Kostenloses Muster', pts: p.sample ? 5 : 0, max: 5, info: p.sample ? 'ja' : 'nein' });

  const act = activeSeasons(date);
  const hit = (p.seasons || []).filter((s) => act.includes(s));
  const sp = hit.some((s) => s !== 'jahr') ? 10 : hit.includes('jahr') ? 5 : 0;
  parts.push({ label: 'Passt zur Saison', pts: sp, max: 10, info: hit.length ? hit.map((s) => SEASONS[s].name).join(', ') : 'gerade nicht' });

  // Deine eigene Erfahrung zählt am meisten, sobald es genug Daten gibt
  const vs = videoStats(p);
  let xp = 0, xpInfo = 'noch keine Videos eingetragen';
  if (vs.count && vs.views >= 500) {
    if (vs.per1k >= 2) xp = 10;
    else if (vs.per1k >= 0.5) xp = 5;
    else if (vs.sales === 0 && vs.views >= 2000) xp = -10;
    xpInfo = `${vs.per1k.toFixed(1).replace('.', ',')} Verkäufe pro 1.000 Aufrufe`;
  } else if (vs.count) xpInfo = 'zu wenig Aufrufe für eine Aussage';
  parts.push({ label: 'Deine Video-Ergebnisse', pts: xp, max: 10, info: xpInfo, bonus: true });

  const total = Math.round(Math.max(0, Math.min(100, parts.reduce((s, x) => s + x.pts, 0))));
  const missing = eps == null || sales == null;
  const grade = total >= 70 ? { txt: 'Top', cls: 'g-top' } : total >= 50 ? { txt: 'Gut', cls: 'g-good' } : total >= 30 ? { txt: 'Mittel', cls: 'g-mid' } : { txt: 'Schwach', cls: 'g-low' };
  return { total, parts, grade, missing };
}

export const euro = (v) => (v == null ? '–' : v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));

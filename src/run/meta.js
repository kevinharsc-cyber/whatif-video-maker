// Meta-Systeme: Aufträge (täglich/wöchentlich), passives Einkommen, Sägewerk, Offline-Fortschritt, Sammelbuch, Angeln
import { QUEST_POOL, TRADE, SAWMILL, FISH, ANIMALS, RES, RES_ORDER, ARTIFACTS, TROPHIES, BOOK_REWARD } from './data.js';

// ---------------------------------------------------------------- Datum
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-W${Math.ceil(((t - y0) / 86400000 + 1) / 7)}`;
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function pick(pool, n, seed) { const a = pool.slice(); let s = seed; const out = []; while (out.length < n && a.length) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; out.push(a.splice(s % a.length, 1)[0]); } return out; }

// ---------------------------------------------------------------- Aufträge
export function ensureQuests(st) {
  const q = st.quests, d = dayKey(), w = weekKey();
  if (q.day !== d) { q.day = d; q.daily = pick(QUEST_POOL.daily, 3, hash(d)).map((x) => ({ id: x.id, p: 0, done: false, claimed: false })); }
  if (q.week !== w) { q.week = w; q.weekly = pick(QUEST_POOL.weekly, 3, hash(w)).map((x) => ({ id: x.id, p: 0, done: false, claimed: false })); }
}
export function questDef(id) { return QUEST_POOL.daily.find((q) => q.id === id) || QUEST_POOL.weekly.find((q) => q.id === id); }
// Ereignis melden (z. B. 'tree', 'coin', 'win', 'fish', 'sell', 'gold', 'ore', 'heart', 'fox', 'boss') → gibt neu erledigte Aufträge zurück
export function trackQuest(st, ev, n = 1) {
  const done = [];
  for (const list of [st.quests.daily, st.quests.weekly]) for (const q of list) {
    const d = questDef(q.id); if (!d || d.ev !== ev || q.done) continue;
    q.p = Math.min(d.n, q.p + n); if (q.p >= d.n) { q.done = true; done.push(d); }
  }
  return done;
}
export function claimable(st) { return [...st.quests.daily, ...st.quests.weekly].filter((q) => q.done && !q.claimed).length; }

// ---------------------------------------------------------------- Boni aus Bauprojekten
export const priceMult = (st) => (st.projects.market ? 1.1 : 1);
export const xpMult = (st) => (st.projects.tower ? 1.15 : 1);

// ---------------------------------------------------------------- Handelsposten: Münzen pro Minute, gedeckelt auf 8 Stunden
export const tradeRate = (st) => TRADE.rate[st.trade.lvl] || 0;
export const tradeCap = (st) => tradeRate(st) * 60 * TRADE.offlineH;
// ---------------------------------------------------------------- Sägewerk
export const sawSec = (st) => (SAWMILL.sec[st.saw.lvl] || 0) / (st.projects.warehouse ? 1.5 : 1);
export const goodsSec = (st) => (SAWMILL.goodsSec[st.saw.lvl] || 0) / (st.projects.warehouse ? 1.5 : 1);

// Wirtschaft weiterlaufen lassen (dt in Sekunden) → { planks, goods, coins }
export function tickEconomy(st, dt) {
  const out = { planks: 0, goods: 0, coins: 0 };
  const r = tradeRate(st);
  if (r > 0) { const before = st.trade.bank; st.trade.bank = Math.min(tradeCap(st), st.trade.bank + (r / 60) * dt); out.coins = st.trade.bank - before; }
  const ss = sawSec(st);
  if (ss > 0) {
    if ((st.store.wood || 0) > 0) {
      st.saw.prog += dt / ss; const n = Math.min(Math.floor(st.saw.prog), st.store.wood);
      if (n > 0) { st.saw.prog -= n; st.store.wood -= n; st.store.planks = (st.store.planks || 0) + n; out.planks = n; }
      if (st.store.wood <= 0) st.saw.prog = 0;
    }
    const gs = goodsSec(st);
    if (gs > 0 && (st.store.planks || 0) >= 3) {
      st.saw.gprog += dt / gs; const n = Math.min(Math.floor(st.saw.gprog), Math.floor(st.store.planks / 3));
      if (n > 0) { st.saw.gprog -= n; st.store.planks -= n * 3; st.store.goods = (st.store.goods || 0) + n; out.goods = n; }
    }
  }
  return out;
}
// Fortschritt, während die App zu war (max. 8 Stunden). null, wenn kürzer als 1 Minute.
export function offlineProgress(st) {
  const now = Date.now(), away = Math.max(0, (now - (st.lastSeen || now)) / 1000);
  if (away < 60) return null;
  const secs = Math.min(away, TRADE.offlineH * 3600);
  const r = tickEconomy(st, secs);
  if (r.coins < 1 && !r.planks && !r.goods) return null;
  return { secs: away, capped: away > secs, ...r };
}

// ---------------------------------------------------------------- Sammelbuch
export const BOOK = {
  animals: { name: 'Tiere', icon: '🐾', keys: Object.keys(ANIMALS), def: ANIMALS },
  fish: { name: 'Fische', icon: '🐟', keys: Object.keys(FISH), def: FISH },
  res: { name: 'Rohstoffe', icon: '🪨', keys: RES_ORDER, def: RES },
  trophies: { name: 'Artefakte & Trophäen', icon: '🏆', keys: [...Object.keys(ARTIFACTS), ...Object.keys(TROPHIES).map((k) => 't_' + k)], def: { ...ARTIFACTS, ...Object.fromEntries(Object.entries(TROPHIES).map(([k, v]) => ['t_' + k, v])) } },
};
export function bookHas(st, cat, key) {
  if (cat === 'animals') return !!st.book.animals[key];
  if (cat === 'fish') return !!st.book.fish[key];
  if (cat === 'res') return !!st.book.res[key];
  if (cat === 'trophies') return key.startsWith('t_') ? !!st.bosses[key.slice(2)] : !!st.book.artifacts[key];
  return false;
}
export function bookProgress(st, cat) { const keys = BOOK[cat].keys; const n = keys.filter((k) => bookHas(st, cat, k)).length; return { n, total: keys.length, done: n >= keys.length, claimed: !!st.book.claimed[cat], reward: BOOK_REWARD[cat] }; }

// ---------------------------------------------------------------- Angeln
export function fishParams(st) {
  const u = st.dock.up;
  return {
    zone: Math.min(0.42, 0.16 + 0.035 * (u.chance - 1)), // Breite der grünen Zone (0..1)
    speed: 1.25 / (1 + 0.14 * (u.rod - 1)), // Zeiger-Geschwindigkeit (Durchläufe pro Sekunde)
    wait: [2.6, 3.8].map((v) => v / (1 + 0.18 * (u.speed - 1))), // Wartezeit bis zum Anbiss
  };
}
export function rollFish(st, rnd = Math.random) {
  const rareMul = (1 + 0.45 * (st.dock.up.rare - 1)) * (st.projects.harbor ? 2 : 1);
  const list = Object.entries(FISH).map(([k, f]) => [k, f.w * (f.rare ? rareMul : 1)]);
  let a = rnd() * list.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of list) { a -= w; if (a <= 0) return k; }
  return 'trout';
}
export const fishPrice = (st, k) => Math.round(FISH[k].price * (1 + 0.2 * (st.dock.up.bait - 1)) * (st.projects.harbor ? 1.25 : 1) * priceMult(st));

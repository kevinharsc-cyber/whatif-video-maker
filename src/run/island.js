// Heimatinsel: Gebäude-Stufen, Bauaufträge mit echter Bauzeit (läuft auch bei geschlossener App weiter),
// Produktion (Marktplatz-Einkommen, Sägewerk), Lager-Kapazität, Schiffsaufträge.
// Reine Spielstand-Funktionen – keine Grafik. Zeitpunkte sind echte Uhrzeiten (Date.now()), deshalb stimmen sie auch nach einem Neustart.
import { BUILDINGS, BUILD_ORDER, OFFLINE_H, RES, SHIP_TIMES, UPGRADES } from './data.js';

export const lvl = (st, id) => st.b[id] || 0;
export const B = BUILDINGS;

// ---------------------------------------------------------------- Freischalten & Bauen
// Kann das Gebäude überhaupt (weiter) gebaut werden? → { ok, why }
export function canBuild(st, id) {
  const d = B[id], l = lvl(st, id);
  if (l >= d.max) return { ok: false, why: 'Höchste Stufe erreicht', max: true };
  if (st.unlocked < d.unlock) return { ok: false, why: `Ab Level ${d.unlock - 1} geschafft`, locked: true };
  if (d.needs) for (const k in d.needs) if (lvl(st, k) < d.needs[k]) return { ok: false, why: `Braucht ${B[k].name} Stufe ${d.needs[k]}`, locked: true };
  if (l + 1 === 4 && !st.bosses.squirrel) return { ok: false, why: 'Stufe 4 ab den Riverlands (Boss 1 besiegen)', gated: true };
  if (l + 1 === 5 && !st.bosses.boarking) return { ok: false, why: 'Stufe 5 ab dem Ancient Forest (Boss 2 besiegen)', gated: true };
  if (st.build) return { ok: false, why: `Der Baumeister baut gerade: ${B[st.build.id].name}`, busy: true };
  return { ok: true };
}
export const nextLevel = (st, id) => B[id].levels[lvl(st, id) + 1] || null;
export function startBuild(st, id, now = Date.now()) {
  const nx = nextLevel(st, id); if (!nx) return false;
  st.build = { id, to: lvl(st, id) + 1, start: now, end: now + nx.time * 1000 };
  return true;
}
export const buildLeft = (st, now = Date.now()) => (st.build ? Math.max(0, (st.build.end - now) / 1000) : 0);
export const buildProg = (st, now = Date.now()) => (st.build ? Math.min(1, (now - st.build.start) / Math.max(1, st.build.end - st.build.start)) : 0);
// Fertig? → Gebäude-ID (Stufe ist dann schon erhöht), sonst null
export function finishBuild(st, now = Date.now()) {
  const b = st.build; if (!b || now < b.end) return null;
  st.b[b.id] = b.to; st.build = null; return b;
}
// Sofort fertigstellen: 1 Kristall pro angefangene 5 Minuten (mindestens 1)
export const rushCost = (st, now = Date.now()) => Math.max(1, Math.ceil(buildLeft(st, now) / 300));

// ---------------------------------------------------------------- Effekte der Gebäude
export const storeCap = (st) => B.lager.cap[lvl(st, 'lager')] || 150;
export const storeN = (st) => Object.values(st.store || {}).reduce((a, b) => a + (b || 0), 0);
export const storeFree = (st) => Math.max(0, storeCap(st) - storeN(st));
// Werkstatt-Stufe begrenzt die Ausrüstung: Stufe L → max. 2·L (Tempo: 10·L)
export const upCap = (st, id) => Math.min(UPGRADES[id].max, id === 'speed' ? 10 * Math.max(1, lvl(st, 'werkstatt')) : 2 * Math.max(1, lvl(st, 'werkstatt')));
export const marketRate = (st) => B.markt.rate[lvl(st, 'markt')] || 0;
export const marketCap = (st) => marketRate(st) * 60 * OFFLINE_H;
export const priceBonus = (st) => B.markt.bonus[lvl(st, 'markt')] || 0;
export const sawWood = (st) => B.saege.wood[lvl(st, 'saege')] || 0; // Holz pro Minute
export const sawSec = (st) => B.saege.sec[lvl(st, 'saege')] || 0;
export const goodsSec = (st) => B.saege.goodsSec[lvl(st, 'saege')] || 0;
export const boats = (st) => (lvl(st, 'hafen') >= 2 ? 1 : 0) + (lvl(st, 'hafen') >= 5 ? 1 : 0) + lvl(st, 'werft');
export const shipSpeed = (st) => [1, 1, 1.25, 1.55][lvl(st, 'werft')] || 1;
export const shipBonus = (st) => (lvl(st, 'hafen') >= 4 ? 1.25 : 1);
export const rareFishMul = (st) => (lvl(st, 'hafen') >= 4 ? 1.5 : 1);
export const isletOpen = (st) => lvl(st, 'hafen') >= 3;

// Tagesangebot am Marktplatz (ab Stufe 3): ein Rohstoff bringt heute +50 %
const DEAL_POOL = ['wood', 'stone', 'hardwood', 'copper', 'plant', 'planks', 'rcrystal', 'ancient', 'metal', 'parts', 'goods'];
export function dealRes(st, d = new Date()) {
  if (lvl(st, 'markt') < 3) return null;
  const known = DEAL_POOL.filter((k) => st.book.res[k] || k === 'wood'); const day = Math.floor((d - new Date(2024, 0, 1)) / 86400000);
  return known[day % known.length];
}
export function sellPrice(st, k, d) { return Math.round(RES[k].price * (1 + priceBonus(st)) * (dealRes(st, d) === k ? 1.5 : 1)); }

// ---------------------------------------------------------------- Lager
// Rohstoffe einlagern; was nicht mehr passt, wird automatisch zum Grundpreis verkauft → { stored, sold, coins }
export function putStore(st, k, n) {
  const fit = Math.min(n, storeFree(st)); if (fit > 0) st.store[k] = (st.store[k] || 0) + fit;
  const rest = n - fit, coins = rest > 0 ? rest * RES[k].price : 0; st.coins += coins;
  return { stored: fit, sold: rest, coins };
}

// ---------------------------------------------------------------- Produktion (läuft immer, auch offline bis 8 h)
export function tickEconomy(st, dt) {
  const out = { coins: 0, wood: 0, planks: 0, goods: 0 };
  const r = marketRate(st);
  if (r > 0) { const before = st.markt.bank; st.markt.bank = Math.min(marketCap(st), st.markt.bank + (r / 60) * dt); out.coins = st.markt.bank - before; }
  const S = st.saw;
  const w = sawWood(st);
  if (w > 0) { S.wprog += (w / 60) * dt; const n = Math.min(Math.floor(S.wprog), storeFree(st)); if (n > 0) { st.store.wood = (st.store.wood || 0) + n; out.wood = n; } S.wprog -= Math.floor(S.wprog); }
  const ss = sawSec(st);
  if (ss > 0 && (st.store.wood || 0) > 0) {
    S.prog += dt / ss; const n = Math.min(Math.floor(S.prog), st.store.wood);
    if (n > 0) { S.prog -= n; st.store.wood -= n; st.store.planks = (st.store.planks || 0) + n; out.planks = n; }
    if (st.store.wood <= 0) S.prog = 0;
  }
  const gs = goodsSec(st);
  if (gs > 0 && (st.store.planks || 0) >= 3) {
    S.gprog += dt / gs; const n = Math.min(Math.floor(S.gprog), Math.floor(st.store.planks / 3));
    if (n > 0) { S.gprog -= n; st.store.planks -= n * 3; st.store.goods = (st.store.goods || 0) + n; out.goods = n; }
  }
  return out;
}
// Fortschritt, während die App zu war. Bauaufträge und Schiffe rechnen mit echten Uhrzeiten → hier nur melden.
export function offlineProgress(st, now = Date.now()) {
  const away = Math.max(0, (now - (st.lastSeen || now)) / 1000);
  if (away < 60) return null;
  const secs = Math.min(away, OFFLINE_H * 3600);
  const r = tickEconomy(st, secs);
  const built = st.build && now >= st.build.end ? st.build : null;
  const ships = (st.ships.boats || []).filter((b) => b && now >= b.end && !b.seen).length;
  if (r.coins < 1 && !r.planks && !r.goods && !r.wood && !built && !ships) return null;
  return { secs: away, capped: away > secs, ...r, built, ships };
}

// ---------------------------------------------------------------- Schiffsaufträge (Hafen ab Stufe 2)
const SHIP_POOL = [['wood', 40], ['stone', 25], ['hardwood', 20], ['planks', 30], ['copper', 10], ['plant', 15], ['rcrystal', 4], ['goods', 6], ['ancient', 10], ['metal', 8], ['parts', 8]];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function makeOffer(st, seed) {
  const known = SHIP_POOL.filter(([k]) => k === 'wood' || st.book.res[k]);
  const h = hash('ship' + seed), [k, base] = known[h % known.length];
  const ti = (h >>> 8) % SHIP_TIMES.length, time = SHIP_TIMES[ti], mult = 1 + ti * 0.6; // längere Fahrt → größere Ladung, mehr Gewinn
  const n = Math.round(base * mult / 5) * 5 || base;
  const coins = Math.round(n * RES[k].price * (1.6 + ti * 0.25));
  const crystals = ti >= 2 ? 1 + (ti - 2) * 2 : (h >>> 4) % 4 === 0 ? 1 : 0;
  const dest = ['Fischerdorf', 'Bergstadt', 'Händlerinsel', 'Leuchtturmbucht', 'Königshafen', 'Nebelinsel'][(h >>> 12) % 6];
  return { id: seed, k, n, time, coins, crystals, dest };
}
export function ensureOffers(st) {
  const S = st.ships; S.offers = (S.offers || []).filter((o) => o && o.time > 0 && o.n > 0 && RES[o.k]);
  while (S.offers.length < 3) { S.seq = (S.seq || 0) + 1; S.offers.push(makeOffer(st, S.seq)); }
}
export const haveRes = (st, k) => (st.store[k] || 0) + (st.bag[k] || 0);
export function shipSend(st, idx, now = Date.now()) {
  const S = st.ships, o = S.offers[idx]; if (!o) return { ok: false, why: 'Auftrag nicht gefunden' };
  const used = (S.boats || []).filter(Boolean).length; if (used >= boats(st)) return { ok: false, why: 'Kein freies Boot' };
  if (haveRes(st, o.k) < o.n) return { ok: false, why: `Dir fehlen ${o.n - haveRes(st, o.k)} ${RES[o.k].name}` };
  let n = o.n; const a = Math.min(n, st.store[o.k] || 0); st.store[o.k] = (st.store[o.k] || 0) - a; n -= a; if (n > 0) st.bag[o.k] -= n;
  S.boats = (S.boats || []).filter(Boolean); S.boats.push({ o, end: now + (o.time / shipSpeed(st)) * 1000 });
  S.offers.splice(idx, 1); ensureOffers(st);
  return { ok: true };
}
export const shipReady = (st, now = Date.now()) => (st.ships.boats || []).filter((b) => b && now >= b.end).length;
export function shipClaim(st, now = Date.now()) {
  const S = st.ships, out = { coins: 0, crystals: 0, n: 0 };
  S.boats = (S.boats || []).filter((b) => { if (!b || now < b.end) return true; out.coins += Math.round(b.o.coins * shipBonus(st)); out.crystals += b.o.crystals; out.n++; return false; });
  st.coins += out.coins; st.crystals += out.crystals; return out;
}

// ---------------------------------------------------------------- Nächstes Ziel (für die Ziel-Anzeige oben)
export function nextGoal(st, now = Date.now()) {
  if (st.build) { const d = B[st.build.id]; return { icon: d.icon, txt: `${d.name} Stufe ${st.build.to}`, left: buildLeft(st, now), prog: buildProg(st, now), kind: 'build', id: st.build.id }; }
  const ready = shipReady(st, now); if (ready) return { icon: '⚓', txt: `${ready} Schiff${ready > 1 ? 'e' : ''} zurück – abholen!`, kind: 'ship', id: 'hafen' };
  // günstigstes Gebäude, das jetzt gebaut werden kann und bezahlbar ist
  for (const id of BUILD_ORDER) {
    const c = canBuild(st, id); if (!c.ok) continue; const nx = nextLevel(st, id);
    if (affordable(st, nx.cost)) return { icon: B[id].icon, txt: `${lvl(st, id) ? 'Ausbauen' : 'Bauen'}: ${B[id].name} Stufe ${lvl(st, id) + 1}`, kind: 'can', id };
  }
  return { icon: '🌲', txt: `Schaffe Level ${Math.min(st.unlocked, 30)}`, kind: 'level' };
}
export function affordable(st, cost) { for (const k in cost) { if (k === 'coins') { if (st.coins < cost[k]) return false; } else if (haveRes(st, k) < cost[k]) return false; } return true; }

// ---------------------------------------------------------------- Spielstand-Umstellung (Update 2.0 → 3.0)
const fitLager = (n) => { const i = B.lager.cap.findIndex((c, k) => k > 0 && c >= n); return i < 0 ? 5 : i; };
export function migrateIsland(s) {
  if (s.b && s.b._v === 3) return null;
  const old = s.projects || {}, notes = ['Neu: Ausbauten haben jetzt Bauzeiten – tippe ein Gebäude an!'];
  const maxUp = Math.max(s.up.pack, s.up.axe, s.up.magnet, s.up.shield, Math.ceil(s.up.speed / 10));
  s.b = {
    _v: 3,
    werkstatt: Math.min(5, Math.max(1, Math.ceil(maxUp / 2))),
    lager: Math.max(old.warehouse ? 3 : 1, fitLager(Object.values(s.store || {}).reduce((a, b) => a + (b || 0), 0))), // groß genug für den alten Lagerinhalt
    markt: Math.min(5, (s.trade?.lvl || 0) + (old.market ? 1 : 0)),
    saege: Math.min(5, s.saw?.lvl || 0),
    hafen: old.harbor && old.bridge ? 3 : old.harbor ? 2 : s.dock?.built ? 1 : 0,
    werft: 0,
  };
  s.markt = { bank: s.trade?.bank || 0 };
  let comp = 0; if (old.tower) comp += 20; if (old.research) comp += 40; if (old.bridge && !old.harbor) comp += 10;
  if (comp) { s.crystals += comp; notes.push(`+${comp} 💎 als Ausgleich für entfernte Bauprojekte`); }
  // Lager: Kapazität anpassen – Überschuss wird verkauft, nichts geht verloren
  const cap = B.lager.cap[s.b.lager]; let n = Object.values(s.store || {}).reduce((a, b) => a + b, 0), coins = 0;
  if (n > cap) for (const k of Object.keys(s.store).sort((a, b) => RES[a].price - RES[b].price)) { const over = Math.min(s.store[k], n - cap); if (over <= 0) break; s.store[k] -= over; n -= over; coins += over * RES[k].price; }
  if (coins) { s.coins += coins; notes.push(`Lager voll: Überschuss für ${coins} Münzen verkauft`); }
  return notes;
}

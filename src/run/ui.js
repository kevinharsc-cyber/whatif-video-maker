// Benutzeroberfläche: HUD, Run-HUD (Zeit/Medaillen, Herzen, Aufgaben, Boss-Balken), Upgrade-Menü, Level-Auswahl (30 Level),
// Ergebnis, Toasts, fliegende Münzen und ein Bottom-Sheet für jedes Gebäude der Basis.
import { UPGRADES, UP_ORDER, LEVELS, SECTIONS, sectionOf, taskText, fmt, fmtTime, fmtDur, fmtLeft, axeTier, RES, RES_ORDER, MEDALS, medalFor, xpLevel, xpForLevel, FISH, FISH_UP, QUEST_POOL, TROPHIES, WOOD_PRICE, BUILD_ORDER, OFFLINE_H } from './data.js';
import { questDef, BOOK, bookHas, bookProgress, fishPrice } from './meta.js';
import { B, lvl, canBuild, nextLevel, buildLeft, buildProg, rushCost, affordable, haveRes, storeCap, storeN, storeFree, upCap, marketRate, marketCap, priceBonus, dealRes, sellPrice, sawWood, sawSec, goodsSec, boats, shipSpeed, shipBonus, shipReady, ensureOffers, nextGoal } from './island.js';
import { SFX } from './audio.js';
import { SIDES, levelType } from './objectives.js';
import { DOORS, DOOR_LAYOUT, SKINS, SKIN_ORDER, xmasActive, xmasDay, doorState, rewardText } from './xmas.js';

export const $ = (id) => document.getElementById(id);
const rew = (r) => [r.coins ? `<span class="ci"></span> ${fmt(r.coins)}` : '', r.crystals ? `💎 ${r.crystals}` : ''].filter(Boolean).join('  ');

export class UI {
  constructor(game) { this.g = game; this.cur = null; this.tab = 'animals'; }
  show(id, on = true) { $(id).classList.toggle('hidden', !on); }
  hud() {
    const g = this.g, s = g.state, n = g.bagN(), cap = g.cap();
    $('coins').textContent = fmt(s.coins); $('crys').textContent = fmt(s.crystals);
    $('packTxt').textContent = `${n}/${cap}`; $('packFill').style.width = `${Math.min(100, (n / cap) * 100)}%`; $('packPill').classList.toggle('full', n >= cap);
    const lv = xpLevel(s.xp), a = xpForLevel(lv), b = xpForLevel(lv + 1); $('xpLv').textContent = lv; $('xpFill').style.width = `${((s.xp - a) / (b - a)) * 100}%`;
  }
  bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  packPulse() { this.bump('packPill'); }
  toast(msg, big = false) {
    const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.textContent = msg; $('toasts').appendChild(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), 2600);
  }
  floatText(x, y, txt, cls = '') { const e = document.createElement('div'); e.className = 'float ' + cls; e.textContent = txt; e.style.left = `${x}px`; e.style.top = `${y}px`; $('floats').appendChild(e); setTimeout(() => e.remove(), 1300); }
  coinFly(x, y, n, onEach, icon = 'coin') {
    const target = $(icon === 'coin' ? 'coinIc' : 'crysIc').getBoundingClientRect(); const tx = target.left + target.width / 2, ty = target.top + target.height / 2;
    for (let i = 0; i < n; i++) {
      const e = document.createElement('div'); e.className = 'flycoin ' + icon; $('floats').appendChild(e);
      const ox = x + (Math.random() - 0.5) * 60, oy = y + (Math.random() - 0.5) * 40;
      e.style.transform = `translate(${x}px, ${y}px) scale(0.6)`;
      setTimeout(() => { e.style.transform = `translate(${ox}px, ${oy}px) scale(1)`; }, 20 + i * 40);
      setTimeout(() => { e.style.transition = 'transform 0.45s cubic-bezier(.5,0,.8,.4)'; e.style.transform = `translate(${tx}px, ${ty}px) scale(0.7)`; }, 260 + i * 40);
      setTimeout(() => { e.remove(); onEach && onEach(i); this.bump(icon === 'coin' ? 'coinPill' : 'crysPill'); }, 720 + i * 40);
    }
  }
  setHint(txt) { const h = $('hint'); if (!txt) { h.classList.add('hidden'); return; } h.classList.remove('hidden'); h.innerHTML = txt; }

  // ---------------------------------------------------------------- Run-HUD
  runHud() {
    const L = this.g.level; if (!L) return;
    const def = L.def, bar = $('timeBar');
    if (def.countdown) {
      const left = Math.max(0, def.countdown - L.elapsed);
      $('timeTxt').textContent = `⏳ ${fmtTime(Math.ceil(left))}`; $('timeFill').style.width = `${(left / def.countdown) * 100}%`;
      bar.classList.toggle('low', left < 15); bar.dataset.m = 'count';
    } else {
      const m = medalFor(def, L.elapsed), lim = m ? def.medals[m] : 0, prev = m === 'silver' ? def.medals.gold : m === 'bronze' ? def.medals.silver : 0;
      $('timeTxt').textContent = `⏱️ ${fmtTime(L.elapsed)}${m ? `  ${MEDALS[m].icon} ${fmtTime(lim)}` : ''}`;
      $('timeFill').style.width = m ? `${((lim - L.elapsed) / (lim - prev)) * 100}%` : '0%';
      bar.classList.remove('low'); bar.dataset.m = m || 'none';
    }
    $('hearts').textContent = '❤️'.repeat(Math.max(0, L.hearts)) + '🤍'.repeat(Math.max(0, 3 - L.hearts));
    this.show('prog', !L.isBoss);
    if (!L.isBoss) { const prog = Math.max(0, Math.min(1, this.g.hero.pos.z / L.L)); $('progRun').style.left = `${prog * 100}%`; $('progFill').style.width = `${prog * 100}%`; }
    const tk = L.tasks();
    if (!L.isBoss && !L.allDone && tk.every((t) => t.ok || t.t === 'goal' || t.t === 'carry') && tk.some((t) => t.t !== 'goal')) { L.allDone = true; SFX.goal(); this.toast('✅ Aufgaben erledigt – ab ins Ziel! 🏁', true); }
    const html = tk.map((t) => `<span class="task ${t.ok ? 'ok' : ''}">${t.txt}${t.ok && t.t !== 'goal' ? ' ✓' : ''}</span>`).join('') +
      L.sides().filter((x) => x.k !== 'gold' && x.k !== 'nohit').map((x) => `<span class="task side ${x.ok ? 'ok' : ''}">${x.icon}${x.ok ? '✓' : ''}</span>`).join('');
    if (html !== this.lastTasks) { $('tasks').innerHTML = html; this.lastTasks = html; }
  }
  bossBar(b) { if (!b) { this.show('bossBar', false); return; } this.show('bossBar'); $('bossName').textContent = b.name; $('bossFill').style.width = `${(Math.max(0, b.hp) / b.maxHp) * 100}%`; this.bump('bossBar'); }
  levelIntro(def) {
    const sec = sectionOf(def.id);
    const ty = levelType(def);
    $('liNum').textContent = `${sec.icon} ${sec.name.toUpperCase()} · LEVEL ${def.id}`; $('liName').textContent = `${ty.icon} ${def.name}`;
    const med = `🥇 ${fmtTime(def.medals.gold)} · 🥈 ${fmtTime(def.medals.silver)} · 🥉 ${fmtTime(def.medals.bronze)}`;
    const axe = this.g.level?.axeNeeded?.();
    $('liTasks').innerHTML = def.tasks.map((t) => `<div>• ${taskText(t)}</div>`).join('') +
      (def.countdown ? `<div class="sub warn">⏳ COUNTDOWN: ${fmtTime(def.countdown)} – danach ist der Run vorbei!</div>` : `<div class="sub">${med}</div><div class="sub">Zeit ist nur für Medaillen – du kannst nicht zu langsam sein.</div>`) +
      (axe ? `<div class="sub warn">🪓 Für diese Aufgabe brauchst du Axt Stufe ${axe}!</div>` : '') +
      ((def.side || []).length ? `<div class="sub side">⭐ Extra: ${def.side.map((k) => `${SIDES[k].icon} ${SIDES[k].txt}${this.g.state.sides?.[def.id]?.[k] ? ' ✓' : ''}`).join(' · ')}</div>` : '');
    $('liHint').textContent = def.hint || ''; this.show('levelIntro');
  }
  // ---------------------------------------------------------------- Level-Auswahl (3 Abschnitte)
  renderLevels() {
    const s = this.g.state;
    $('lvList').innerHTML = SECTIONS.map((sec) => {
      const head = `<div class="sec"><span>${sec.icon} ${sec.name}</span><small>${s.bosses[sec.boss] ? '🏆 Boss besiegt' : `Boss: ${sec.bossName}`}</small></div>`;
      return head + LEVELS.filter((d) => d.sec === sec.id).map((d) => {
        const lock = d.id > s.unlocked, done = s.done[d.id], m = s.medal[d.id];
        const best = s.best[d.id] ? ` · Bestzeit ${fmtTime(s.best[d.id])}` : '';
        const ty = levelType(d), tag = `${ty.icon} ${d.boss ? 'BOSS' : ty.name}`, sd = s.sides?.[d.id] || {}, sdone = (d.side || []).filter((k) => sd[k]).length;
        const lockTxt = d.boss && lock ? `Schalte Level ${d.id - 9}–${d.id - 1} frei` : '';
        return `<div class="lvl ${lock ? 'lock' : ''} ${done ? 'done' : ''} ${d.boss ? 'boss' : ''}" data-id="${d.id}">
          <div class="num">${lock ? '🔒' : d.boss ? '👑' : d.id}</div>
          <div class="info"><div class="nm">${d.name}${done ? ' <span class="chk">✓</span>' : ''} ${m ? MEDALS[m].icon : ''}${tag ? ` <span class="tag">${tag}</span>` : ''}</div><div class="tk">${lockTxt || d.tasks.map(taskText).join(' · ')}</div>
          <div class="rw">${done ? `Wiederholen für Medaillen & Rohstoffe${best}` : `Belohnung: <span class="ci"></span> ${fmt(d.reward.coins)} · 💎 ${d.reward.crystals}`}${(d.side || []).length && !lock ? ` · ⭐ ${sdone}/${d.side.length}` : ''}</div></div>
          ${lock ? '' : `<button class="gold go" data-lv="${d.id}">LOS</button>`}</div>`;
      }).join('');
    }).join('');
    $('lvList').querySelectorAll('button[data-lv]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); this.g.tryStartRun(+b.dataset.lv); }));
    const cur = $('lvList').querySelector(`.lvl[data-id="${Math.min(s.unlocked, LEVELS.length)}"]`); if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 30);
  }
  // ---------------------------------------------------------------- Ergebnis
  results(r) {
    const why = { time: 'ZEIT ABGELAUFEN', hearts: 'KEINE HERZEN MEHR', quit: 'RUN ABGEBROCHEN', goal: 'ZIEL ERREICHT' };
    $('resTitle').textContent = r.success ? (r.def.boss ? 'BOSS BESIEGT!' : 'LEVEL GESCHAFFT!') : why[r.reason] || 'VORBEI';
    $('resTitle').className = r.success ? 'win' : 'lose';
    $('resSub').textContent = r.success ? r.def.name : r.reason === 'goal' ? 'Aber noch nicht alle Aufgaben erfüllt. Deine Rohstoffe behältst du!' : 'Deine Rohstoffe behältst du – die Level-Belohnung gibt es erst beim Schaffen.';
    $('resMedal').innerHTML = r.success && !r.def.countdown ? (r.medal ? `<div class="medal">${MEDALS[r.medal].icon}</div><div>${MEDALS[r.medal].name} · ${fmtTime(r.time)}${r.record ? ' · NEUE BESTZEIT!' : ''}</div>` : `<div>⏱️ ${fmtTime(r.time)} – für Bronze: ${fmtTime(r.def.medals.bronze)}</div>`) : r.success ? `<div>⏳ geschafft in ${fmtTime(r.time)}</div>` : '';
    this.show('resMedal', !!$('resMedal').innerHTML);
    $('resTasks').innerHTML = r.tasks.map((t) => `<div class="rt ${t.ok ? 'ok' : ''}">${t.ok ? '✅' : '❌'} ${taskText(t)}</div>`).join('') +
      (r.sides || []).map((x) => `<div class="rt side ${x.ok ? 'ok' : ''}">${x.ok ? '⭐' : '☆'} ${x.icon} ${x.txt}${x.paid ? ` <b>+${x.reward.crystals} 💎</b>` : x.ok && x.had ? ' <small>(schon erhalten)</small>' : ''}</div>`).join('');
    const got = Object.entries(r.gathered).filter(([, v]) => v > 0).map(([k, v]) => `${RES[k].icon} ${v}`).join('  ') || '–';
    const rows = [['🎒 Gesammelt', got], ['🪙 Münzen im Level', `+${fmt(r.coins)}`], ['🌲 Gefällt / abgebaut', r.felled], ['💎 Kristalle', `+${r.crystals}`]];
    if (r.artifacts.length) rows.push(['🏺 Artefakte', r.artifacts.length]);
    if (r.bonusCoins || r.bonusCrystals) rows.push(['🏆 Belohnung', `+${fmt(r.bonusCoins)} 🪙  +${r.bonusCrystals} 💎`]);
    if (r.medalBonus) rows.push([`${MEDALS[r.medal].icon} Medaillen-Bonus`, `+${fmt(r.medalBonus)} 🪙`]);
    if (r.xp) rows.push(['⭐ Erfahrung', `+${r.xp} XP${r.lvUp ? ` · STUFE ${r.lvUp}!` : ''}`]);
    if (r.trophy) rows.push(['🏆 Trophäe', `${TROPHIES[r.trophy].icon} ${TROPHIES[r.trophy].name}`]);
    $('resStats').innerHTML = rows.map(([a, b], i) => `<div class="stat" style="animation-delay:${0.15 + i * 0.15}s"><span>${a}</span><b>${b}</b></div>`).join('');
    let un = '';
    if (r.unlocked) un = r.unlocked > LEVELS.length ? '🎉 Du hast alle 30 Level geschafft – der Wald ist gerettet!' : r.def.boss ? `🔓 Neuer Abschnitt: ${sectionOf(r.unlocked).icon} ${sectionOf(r.unlocked).name}!` : LEVELS[r.unlocked - 1].boss ? `👑 Der Boss wartet: ${LEVELS[r.unlocked - 1].name}!` : `🔓 Level ${r.unlocked} freigeschaltet!`;
    $('resUnlock').classList.toggle('hidden', !un); $('resUnlock').textContent = un;
    $('toasts').innerHTML = '';
    this.show('results');
  }

  // ---------------------------------------------------------------- Menüs (Bottom-Sheet: Gebäude, Insel, Aufträge, Buch, Kalender)
  sheet(title, html) { $('bTitle').innerHTML = title; $('bBody').innerHTML = html; this.show('bSheet'); this.bind(); }
  open(id) { this.cur = id; $('bSheet').scrollTop = 0; this.refreshSheet(); }
  openBuilding(id, tab) { this.cur = 'bld'; this.bid = id; this.btab = tab || (lvl(this.g.state, id) > 0 ? 'use' : 'up'); this.refreshSheet(); $('bBody').scrollTop = 0; }
  close() { this.cur = null; this.show('bSheet', false); }
  refreshSheet() { if (!this.cur) return; const f = this['render_' + this.cur]; if (f) { const sc = $('bBody').scrollTop; f.call(this); $('bBody').scrollTop = sc; } }
  bind() {
    const g = this.g;
    const A = {
      sell: (k) => g.sellStore(k || null), stash: () => g.stashBag(true), fish: () => g.fishing.open(), sellFish: (k) => g.sellFish(k || null),
      fishUp: (id) => g.buyFishUp(id), up: (id) => g.buyUpgrade(id), claim: (id) => g.claimQuest(id), book: (c) => g.claimBook(c), tab: (t) => { this.tab = t; this.refreshSheet(); },
      go: (id) => { this.openBuilding(id); }, btab: (t) => { this.btab = t; this.refreshSheet(); $('bBody').scrollTop = 0; },
      build: (id) => g.buildStart(id), rush: () => g.rushBuild(), collect: () => g.collectMarket(), ship: (i) => g.sendShip(i), ships: () => g.claimShips(),
      xdoor: (n) => { n = +n; const st = doorState(g.state, n, g.now()); if (st === 'ready') g.xmasOpen(n); else { this.xsel = n; this.refreshSheet(); if (st === 'locked') g.ui.toast(`🔒 Türchen ${n} öffnet am ${n}. Dezember`); } },
      xclaim: (n) => g.xmasClaim(n), wear: (id) => g.wearSkin(id),
    };
    $('bBody').querySelectorAll('[data-act]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); SFX.click(); const [k, a] = b.dataset.act.split(':'); A[k] && A[k](a); }));
  }

  // ---------------------------------------------------------------- Gebäude-Fenster: Kopf + Reiter „Nutzen“ / „Ausbau“
  render_bld() {
    const s = this.g.state, id = this.bid, d = B[id], l = lvl(s, id), building = s.build?.id === id;
    if (l === 0) this.btab = 'up';
    const pips = `<span class="pips">${Array.from({ length: d.max }, (_, i) => `<i class="${i < l ? 'on' : building && i === l ? 'bu' : ''}"></i>`).join('')}</span>`;
    const title = `${d.icon} ${d.name} ${l ? `<small>Stufe ${l}</small>` : '<small>nicht gebaut</small>'}${pips}`;
    const tabs = l > 0 ? `<div class="tabs seg"><button class="${this.btab === 'use' ? 'on' : ''}" data-act="btab:use">${USE_LABEL[id]}</button><button class="${this.btab === 'up' ? 'on' : ''}" data-act="btab:up">${building ? '⏳ ' : canBuild(s, id).ok && affordable(s, nextLevel(s, id)?.cost || {}) ? '⬆️ ' : ''}Ausbau</button></div>` : '';
    const body = this.btab === 'use' ? this['use_' + id](s) : this.upTab(s, id);
    this.sheet(title, tabs + body);
  }
  costChips(s, cost) {
    const e = Object.entries(cost); if (!e.length) return '';
    return `<div class="chips">${e.map(([k, v]) => { const have = k === 'coins' ? s.coins : haveRes(s, k); return `<span class="chip ${have >= v ? 'have' : 'miss'}">${k === 'coins' ? '<span class="ci"></span>' : RES[k].icon} ${k === 'coins' ? fmt(v) : `${fmt(Math.min(have, v))}/${fmt(v)}`}</span>`; }).join('')}</div>`;
  }
  upTab(s, id) {
    const d = B[id], l = lvl(s, id), nx = nextLevel(s, id), c = canBuild(s, id), now = Date.now();
    let h = `<p class="note">${d.role}</p>`;
    h += `<div class="eff">${l ? `<div><small>JETZT</small>${d.levels[l].eff}</div>` : ''}${nx ? `<div class="nx"><small>${l ? `STUFE ${l + 1}` : 'BAUEN'}</small>${nx.eff}</div>` : ''}</div>`;
    if (s.build?.id === id) {
      const b = s.build;
      h += `<div class="bprog"><div class="qbar"><i class="liveBar" style="width:${buildProg(s, now) * 100}%"></i><span>🏗️ Stufe ${b.to} · noch <b class="cd" data-end="${b.end}">${fmtLeft(buildLeft(s, now))}</b></span></div>
        <button class="wide ${s.crystals >= rushCost(s, now) ? 'gold' : 'dim'}" data-act="rush">⚡ SOFORT FERTIG · 💎 <span class="liveRush">${rushCost(s, now)}</span></button>
        <p class="note">Der Bau läuft weiter, auch wenn du spielst oder das Spiel schließt.</p></div>`;
    } else if (c.max) h += '<p class="note done">✨ Höchste Stufe erreicht!</p>';
    else if (!c.ok && !c.busy) h += `<div class="lockbox">🔒 ${c.why}</div>`;
    else {
      const can = affordable(s, nx.cost);
      h += `${this.costChips(s, nx.cost)}<div class="meta">⏱️ Bauzeit: <b>${nx.time ? fmtDur(nx.time) : 'sofort'}</b></div>`;
      h += c.busy ? `<div class="lockbox">👷 ${c.why} – noch <b class="cd" data-end="${s.build.end}">${fmtLeft(buildLeft(s, now))}</b></div>` : `<button class="wide ${can ? 'green' : 'dim'}" data-act="build:${id}">${l ? `AUSBAUEN AUF STUFE ${l + 1}` : 'BAUEN'}</button>`;
      if (!can && !c.busy) h += '<p class="note">Rohstoffe sammelst du in den Leveln. Gezählt wird Lager + Rucksack.</p>';
    }
    h += `<details class="path"><summary>Alle Stufen</summary>${d.levels.slice(1).map((x, i) => `<div class="${i + 1 <= l ? 'ok' : ''}"><b>${i + 1}</b> ${x.eff}${i + 1 === 4 ? ' <small>· Riverlands</small>' : i + 1 === 5 ? ' <small>· Ancient Forest</small>' : ''}</div>`).join('')}</details>`;
    return h;
  }
  // ---- Nutzen-Reiter der einzelnen Gebäude
  use_werkstatt(s) {
    const wl = lvl(s, 'werkstatt');
    return `<p class="note">Ausrüstung für deine Runs. Die Werkstatt (Stufe ${wl}) erlaubt Stufen bis <b>${upCap(s, 'axe')}</b> (Tempo bis ${upCap(s, 'speed')}).</p><div class="list">` + UP_ORDER.map((id) => {
      const u = UPGRADES[id], l = s.up[id], max = l >= u.max, cap = upCap(s, id), capped = !max && l >= cap, cost = max ? 0 : u.cost(l), can = !max && !capped && s.coins >= cost;
      const val = `${u.fmt(u.value(l))}${max ? '' : ` → <b>${u.fmt(u.value(l + 1))}</b>`}`;
      const sub = id === 'axe' ? `${axeTier(l).name} · ${val}` : val;
      const btn = max ? '<span class="ok">MAX</span>' : capped ? `<button class="dim sm" data-act="btab:up">🔒 🔨${wl + 1}</button>` : `<button class="${can ? 'gold' : 'dim'} sm" data-act="up:${id}"><span class="ci"></span> ${fmt(cost)}</button>`;
      return `<div class="row ${can ? 'can' : ''}"><span class="ic">${u.icon}</span><div class="nm">${u.name} <span class="lvt">${l}/${u.max}</span><small>${sub}</small></div>${btn}</div>`;
    }).join('') + '</div>';
  }
  use_lager(s) {
    const n = storeN(s), cap = storeCap(s), bag = this.g.bagN(), rows = RES_ORDER.filter((k) => (s.store[k] || 0) > 0), markt = lvl(s, 'markt') > 0;
    return `<div class="qbar big"><i style="width:${Math.min(100, (n / cap) * 100)}%" class="${n >= cap ? 'full' : ''}"></i><span>📦 ${fmt(n)} / ${fmt(cap)} Teile</span></div>
      ${n >= cap ? '<p class="note warn">Lager voll! Neue Rohstoffe werden automatisch zum Grundpreis verkauft. Ausbauen lohnt sich.</p>' : ''}
      ${bag ? `<button class="wide green" data-act="stash">🎒 Rucksack einlagern (${bag})</button>` : ''}
      ${rows.length ? `<div class="inv">${rows.map((k) => `<div><b>${RES[k].icon}</b>${fmt(s.store[k])}<small>${RES[k].name}</small></div>`).join('')}</div>` : '<p class="note">Das Lager ist leer – sammle Rohstoffe in den Leveln.</p>'}
      ${markt ? '<button class="wide dim" data-act="go:markt">🏪 Verkaufen am Marktplatz</button>' : rows.length ? `${this.sellList(s, rows)}<p class="note">Baue den Marktplatz für bessere Preise.</p>` : ''}`;
  }
  sellList(s, rows) {
    const deal = dealRes(s), total = rows.reduce((a, k) => a + sellPrice(s, k) * s.store[k], 0);
    return `<div class="list">${rows.map((k) => `<div class="row ${deal === k ? 'deal' : ''}"><span class="ic">${RES[k].icon}</span><div class="nm">${RES[k].name}${deal === k ? ' <span class="tag">+50 %</span>' : ''}<small>${fmt(s.store[k])} × ${sellPrice(s, k)}</small></div><button class="gold sm" data-act="sell:${k}">${fmt(sellPrice(s, k) * s.store[k])} <span class="ci"></span></button></div>`).join('')}</div>
      <button class="wide gold" data-act="sell">ALLES VERKAUFEN · ${fmt(total)} <span class="ci"></span></button>`;
  }
  use_markt(s) {
    const rows = RES_ORDER.filter((k) => (s.store[k] || 0) > 0), deal = dealRes(s), cap = marketCap(s), pb = priceBonus(s);
    return `<div class="bank"><div><small>HÄNDLER-KASSE</small><b><span id="liveBank">${fmt(s.markt.bank)}</span> <span class="ci"></span></b></div><button class="${s.markt.bank >= 1 ? 'gold' : 'dim'} sm" data-act="collect">EINSAMMELN</button></div>
      <div class="qbar"><i id="liveBankBar" style="width:${(s.markt.bank / Math.max(1, cap)) * 100}%"></i></div>
      <p class="note">${marketRate(s)} Münzen/Min · voll bei ${fmt(cap)} (${OFFLINE_H} Std)${pb ? ` · Preise <b>+${Math.round(pb * 100)} %</b>` : ''}${deal ? ` · Tagesangebot: <b>${RES[deal].icon} ${RES[deal].name} +50 %</b>` : ''}</p>
      ${this.g.bagN() ? `<button class="wide green" data-act="stash">🎒 Rucksack einlagern (${this.g.bagN()})</button>` : ''}
      ${rows.length ? this.sellList(s, rows) : '<p class="note">Nichts im Lager zum Verkaufen.</p>'}`;
  }
  use_saege(s) {
    const ws = s.store.wood || 0, full = storeFree(s) <= 0;
    return `<div class="bgrid"><div><b>${RES.wood.icon} ${fmt(ws)}</b><small>Holz</small></div><div><b>${RES.planks.icon} ${fmt(s.store.planks || 0)}</b><small>Bretter</small></div><div><b>${RES.goods.icon} ${fmt(s.store.goods || 0)}</b><small>Holzwaren</small></div></div>
      <div class="list"><div class="row"><span class="ic">🪓</span><div class="nm">Holzfäller<small>${sawWood(s)} Holz pro Minute ins Lager${full ? ' · <span class="warn">Lager voll – pausiert</span>' : ''}</small></div></div>
      <div class="row"><span class="ic">🪚</span><div class="nm">Säge<small>1 Holz → 1 Brett alle ${sawSec(s).toFixed(1).replace('.', ',')} s${ws ? '' : ' · wartet auf Holz'}</small></div></div>
      ${goodsSec(s) ? `<div class="row"><span class="ic">🪑</span><div class="nm">Werkbank<small>3 Bretter → 1 Holzware alle ${goodsSec(s).toFixed(0)} s</small></div></div>` : ''}</div>
      ${(s.bag.wood || 0) > 0 ? `<button class="wide green" data-act="stash">🎒 Rucksack einlagern (${this.g.bagN()})</button>` : ''}
      <p class="note">Läuft automatisch – auch wenn das Spiel zu ist (bis ${OFFLINE_H} Std).</p>`;
  }
  use_hafen(s) {
    const hl = lvl(s, 'hafen'), inv = Object.keys(FISH).filter((k) => (s.fish[k] || 0) > 0), tot = inv.reduce((a, k) => a + fishPrice(s, k) * s.fish[k], 0), now = Date.now();
    const caught = Object.keys(FISH).filter((k) => s.book.fish[k]).length;
    let h = `<button class="wide gold" data-act="fish">🎣 ANGELN</button>
      <p class="note">Fischarten: ${caught}/${Object.keys(FISH).length} · ${Object.keys(FISH).map((k) => (s.book.fish[k] ? FISH[k].icon : '❓')).join(' ')}</p>`;
    if (inv.length) h += `<button class="wide dim" data-act="sellFish">🐟 ${inv.map((k) => `${FISH[k].icon}${s.fish[k]}`).join(' ')} verkaufen · ${fmt(tot)} <span class="ci"></span></button>`;
    if (hl >= 2) {
      ensureOffers(s);
      const act = (s.ships.boats || []).filter(Boolean), free = boats(s) - act.length, ready = shipReady(s, now);
      h += `<h3>Schiffsaufträge <small>Boote: ${free} frei von ${boats(s)}</small></h3>`;
      if (act.length) h += `<div class="list">${act.map((b) => `<div class="row"><span class="ic">⛵</span><div class="nm">${b.o.dest}<small>${RES[b.o.k].icon} ${b.o.n} → <span class="ci"></span> ${fmt(Math.round(b.o.coins * shipBonus(s)))}${b.o.crystals ? ` 💎 ${b.o.crystals}` : ''}</small></div>${now >= b.end ? '<span class="ok">⚓</span>' : `<b class="cd" data-end="${b.end}">${fmtLeft((b.end - now) / 1000)}</b>`}</div>`).join('')}</div>`;
      if (ready) h += `<button class="wide gold" data-act="ships">⚓ ${ready} SCHIFF${ready > 1 ? 'E' : ''} ENTLADEN</button>`;
      h += `<div class="list">${s.ships.offers.map((o, i) => { const ok = haveRes(s, o.k) >= o.n && free > 0;
        return `<div class="row"><span class="ic">${RES[o.k].icon}</span><div class="nm">${o.n} ${RES[o.k].name} <span class="lvt">→ ${o.dest}</span><small>⏱️ ${fmtDur(o.time / shipSpeed(s))} · <span class="ci"></span> ${fmt(Math.round(o.coins * shipBonus(s)))}${o.crystals ? ` · 💎 ${o.crystals}` : ''} · du hast ${fmt(haveRes(s, o.k))}</small></div><button class="${ok ? 'green' : 'dim'} sm" data-act="ship:${i}">SENDEN</button></div>`; }).join('')}</div>`;
    } else h += '<p class="note">Ab Hafen Stufe 2: Schiffsaufträge – Rohstoffe verschiffen und mehr verdienen als beim Verkauf.</p>';
    h += `<h3>Angel-Ausrüstung</h3><div class="list">${Object.entries(FISH_UP).map(([id, u]) => { const l = s.dock.up[id], max = l >= u.max, c = max ? 0 : u.cost(l);
      return `<div class="row"><span class="ic">${u.icon}</span><div class="nm">${u.name} <span class="lvt">${l}/${u.max}</span><small>${u.desc}</small></div>${max ? '<span class="ok">MAX</span>' : `<button class="${s.coins >= c ? 'gold' : 'dim'} sm" data-act="fishUp:${id}"><span class="ci"></span> ${fmt(c)}</button>`}</div>`; }).join('')}</div>`;
    return h;
  }
  use_werft(s) {
    const act = (s.ships.boats || []).filter(Boolean).length;
    return `<div class="bgrid"><div><b>⛵ ${boats(s)}</b><small>Boote gesamt</small></div><div><b>🌊 ${act}</b><small>unterwegs</small></div><div><b>⚡ ${Math.round((1 - 1 / shipSpeed(s)) * 100)} %</b><small>schneller</small></div></div>
      <p class="note">Jedes Boot kann einen Schiffsauftrag gleichzeitig fahren.</p><button class="wide gold" data-act="go:hafen">⚓ ZU DEN SCHIFFSAUFTRÄGEN</button>`;
  }
  // ---- Inselübersicht: alle Gebäude auf einen Blick
  render_island() {
    const s = this.g.state, now = Date.now(), n = storeN(s), cap = storeCap(s);
    const rows = BUILD_ORDER.map((id) => {
      const d = B[id], l = lvl(s, id), c = canBuild(s, id), nx = nextLevel(s, id);
      let st;
      if (s.build?.id === id) st = `<span class="st bu">🏗️ <b class="cd" data-end="${s.build.end}">${fmtLeft(buildLeft(s, now))}</b></span>`;
      else if (c.max) st = '<span class="st ok">MAX</span>';
      else if (c.locked) st = '<span class="st lk">🔒</span>';
      else if (c.ok && affordable(s, nx.cost)) st = `<span class="st can">${l ? '⬆️' : '🔨'}</span>`;
      else st = '<span class="st">›</span>';
      const sub = c.locked ? c.why : l ? d.levels[l].eff : 'Noch nicht gebaut';
      return `<div class="row tap ${c.locked ? 'lock' : ''}" data-act="go:${id}"><span class="ic">${d.icon}</span><div class="nm">${d.name} <span class="lvt">${l}/${d.max}</span><small>${sub}</small></div>${st}</div>`;
    }).join('');
    const res = RES_ORDER.filter((k) => (s.store[k] || 0) > 0).map((k) => `<span class="chip">${RES[k].icon} ${fmt(s.store[k])}</span>`).join('');
    this.sheet('🏝️ Deine Insel', `<div class="qbar"><i style="width:${Math.min(100, (n / cap) * 100)}%"></i><span>📦 Lager ${fmt(n)} / ${fmt(cap)}</span></div>${res ? `<div class="chips">${res}</div>` : ''}
      <p class="note">${s.build ? '👷 Der Baumeister arbeitet – ein Bauauftrag gleichzeitig.' : '👷 Der Baumeister ist frei. Tippe ein Gebäude an!'}</p><div class="list">${rows}</div>`);
  }
  render_quests() {
    const s = this.g.state;
    const list = (arr) => arr.map((q) => { const d = questDef(q.id); if (!d) return ''; return `<div class="quest ${q.done ? 'done' : ''}"><div class="qt">${d.txt}<small>${rew(d.reward)}</small></div><div class="qbar"><i style="width:${(q.p / d.n) * 100}%"></i><span>${fmt(q.p)}/${fmt(d.n)}</span></div>${q.claimed ? '<div class="ok">✓ abgeholt</div>' : q.done ? `<button class="gold sm" data-act="claim:${q.id}">ABHOLEN</button>` : ''}</div>`; }).join('');
    this.sheet('📜 Auftragsbrett', `<h3>Heute <small>neue Aufträge um Mitternacht</small></h3>${list(s.quests.daily)}<h3>Diese Woche <small>neu am Montag</small></h3>${list(s.quests.weekly)}`);
  }
  render_book() {
    const s = this.g.state, cats = Object.keys(BOOK); if (!cats.includes(this.tab)) this.tab = cats[0];
    const c = BOOK[this.tab], pr = bookProgress(s, this.tab);
    const tabs = `<div class="tabs">${cats.map((k) => { const p = bookProgress(s, k); return `<button class="${k === this.tab ? 'on' : ''}" data-act="tab:${k}">${BOOK[k].icon} ${p.n}/${p.total}</button>`; }).join('')}</div>`;
    const grid = `<div class="bgrid book">${c.keys.map((k) => { const has = bookHas(s, this.tab, k), d = c.def[k]; return `<div class="${has ? '' : 'unk'}"><b>${has ? d.icon : '❓'}</b><small>${has ? d.name : '???'}</small></div>`; }).join('')}</div>`;
    const claim = pr.claimed ? '<p class="note">✓ Belohnung abgeholt</p>' : `<button class="wide ${pr.done ? 'gold' : 'dim'}" data-act="book:${this.tab}" ${pr.done ? '' : 'disabled'}>${pr.done ? 'BELOHNUNG ABHOLEN' : 'Vervollständige die Seite'} · ${rew(pr.reward)}</button>`;
    this.sheet('📖 Sammelbuch', `${tabs}<h3>${c.name} <small>${pr.n}/${pr.total}</small></h3>${grid}${claim}`);
  }
  render_xmas() {
    const g = this.g, s = g.state, d = g.now();
    if (!xmasActive(d)) return this.sheet('🎄 Adventskalender', '<p class="note">Der Adventskalender ist vom 1. Dezember bis 6. Januar da. Bis bald! ☃️</p>');
    const day = xmasDay(d), done = Object.values(s.xmas.doors).filter((x) => x.claimed).length;
    if (!this.xsel || this.xsel > 24) { const act = DOOR_LAYOUT.find((n) => ['done', 'ready', 'open'].includes(doorState(s, n, d))); this.xsel = act || Math.max(1, day); }
    const cal = `<div class="xcal">${DOOR_LAYOUT.map((n) => { const st = doorState(s, n, d), x = s.xmas.doors[n], def = DOORS[n - 1];
      const ic = st === 'claimed' ? '✓' : st === 'done' ? '🎁' : st === 'open' ? `${Math.floor((x.p / def.n) * 100)}%` : n;
      return `<button class="xd ${st} ${n === this.xsel ? 'sel' : ''}" data-act="xdoor:${n}">${ic}${st === 'locked' || st === 'ready' ? '' : `<small>${n}</small>`}</button>`; }).join('')}</div>`;
    const n = this.xsel, st = doorState(s, n, d), def = DOORS[n - 1], x = s.xmas.doors[n];
    let det = `<div class="xdet"><div class="qt">Türchen ${n}${st === 'locked' ? ' 🔒' : ''}<small>Belohnung: ${rewardText(def.reward)}</small></div>`;
    if (st === 'locked') det += `<p class="note">Öffnet am ${n}. Dezember.</p>`;
    else if (st === 'ready') det += `<button class="wide gold" data-act="xdoor:${n}">🎄 TÜRCHEN ÖFFNEN</button>`;
    else {
      det += `<div class="note">${def.txt}</div><div class="qbar"><i style="width:${(x.p / def.n) * 100}%"></i><span>${fmt(x.p)}/${fmt(def.n)}</span></div>`;
      det += st === 'claimed' ? '<div class="ok">✓ abgeholt</div>' : st === 'done' ? `<button class="wide gold" data-act="xclaim:${n}">🎁 BELOHNUNG ABHOLEN</button>` : '<p class="note">Zählt ab jetzt – spiel einfach weiter!</p>';
    }
    det += '</div>';
    const skins = `<h3>Kleiderschrank</h3><div class="skins">${SKIN_ORDER.map((k) => { const sk = SKINS[k], own = s.skins[k], on = s.skin === k;
      return `<div class="${own ? '' : 'lock'} ${on ? 'on' : ''}"><b>${sk.icon}</b>${sk.name}<small>${own ? (on ? 'angezogen' : sk.desc) : `Türchen ${sk.door}`}</small>${own && !on ? `<button class="gold sm" data-act="wear:${k}">ANZIEHEN</button>` : ''}</div>`; }).join('')}</div>`;
    this.sheet(`🎄 Adventskalender <small>${done}/24</small>`, `<p class="note">Jeden Tag ein neues Türchen mit einer Aufgabe. Verpasste Türchen kannst du bis zum 6. Januar nachholen. An <b>Tür 12</b> und <b>Tür 24</b> warten neue Outfits!</p>${cal}${det}${skins}`);
  }
  live() { // nur Zahlen aktualisieren (Knöpfe bleiben stabil antippbar)
    const s = this.g.state, now = Date.now(); if (!this.cur) return;
    if ($('liveBank')) { $('liveBank').textContent = fmt(s.markt.bank); $('liveBankBar').style.width = `${(s.markt.bank / Math.max(1, marketCap(s))) * 100}%`; }
    let due = false;
    $('bBody').querySelectorAll('.cd[data-end]').forEach((e) => { const left = (+e.dataset.end - now) / 1000; if (left <= 0) due = true; e.textContent = fmtLeft(left); });
    const bar = $('bBody').querySelector('.liveBar'); if (bar && s.build) bar.style.width = `${buildProg(s, now) * 100}%`;
    const rc = $('bBody').querySelector('.liveRush'); if (rc && s.build) rc.textContent = rushCost(s, now);
    if (due) this.refreshSheet();
  }
  // ---------------------------------------------------------------- Ziel-Anzeige oben (tippen öffnet das Gebäude)
  goal() {
    const s = this.g.state, gl = nextGoal(s), key = `${gl.icon}|${gl.txt}|${gl.kind}`;
    if (key !== this.lastGoal) { this.lastGoal = key; $('goalIc').textContent = gl.icon; $('goalTxt').textContent = gl.txt; $('goalChip').dataset.id = gl.id || ''; $('goalChip').className = 'pill ' + gl.kind; }
    $('goalLeft').textContent = gl.left != null ? fmtLeft(gl.left) : ''; $('goalFill').style.width = gl.prog != null ? `${gl.prog * 100}%` : '0%';
    const n = storeN(s), cap = storeCap(s), t = `${fmt(n)}/${fmt(cap)}`; if ($('storeTxt').textContent !== t) $('storeTxt').textContent = t; $('storeChip').classList.toggle('full', n >= cap);
  }
  // großes Banner (Gebäude fertig, neue Welt …)
  banner(title, sub, cls = '') {
    const b = $('banner'); b.className = cls; b.innerHTML = `<b>${title}</b><small>${sub}</small>`; void b.offsetWidth; b.classList.add('show');
    clearTimeout(this.bannerT); this.bannerT = setTimeout(() => b.classList.remove('show'), 3200);
  }
  offline(r, notes = []) {
    const up = notes.length ? `<b>🏝️ Update: Deine Heimatinsel!</b><br>Alle Gebäude wurden übernommen.<br>${notes.map((n) => `• ${n}`).join('<br>')}<br><br>` : '';
    if (!r) { $('offText').innerHTML = up; this.show('offline'); return; }
    const h = Math.floor(r.secs / 3600), m = Math.floor((r.secs % 3600) / 60);
    $('offText').innerHTML = up + `Du warst ${h ? `${h} Std. ` : ''}${m} Min. weg.${r.capped ? `<br><small>(Produktion zählt höchstens ${OFFLINE_H} Stunden.)</small>` : ''}<br><br>` +
      [r.built ? `🏗️ <b>${B[r.built.id].name} Stufe ${r.built.to}</b> ist fertig!` : '', r.ships ? `⚓ ${r.ships} Schiff${r.ships > 1 ? 'e' : ''} zurück – im Hafen abholen` : '', r.coins >= 1 ? `🏪 Marktplatz: <b>+${fmt(r.coins)}</b> <span class="ci"></span> in der Kasse` : '', r.wood ? `🪓 Holzfäller: <b>+${fmt(r.wood)}</b> Holz` : '', r.planks ? `🪚 Sägewerk: <b>+${fmt(r.planks)}</b> Bretter` : '', r.goods ? `🪑 <b>+${fmt(r.goods)}</b> Holzwaren` : ''].filter(Boolean).join('<br>');
    this.show('offline');
  }
}
const USE_LABEL = { werkstatt: '🛠️ Ausrüstung', lager: '📦 Inhalt', markt: '🪙 Handel', saege: '🪚 Produktion', hafen: '🎣 Hafen', werft: '⛵ Boote' };
export { QUEST_POOL, WOOD_PRICE };

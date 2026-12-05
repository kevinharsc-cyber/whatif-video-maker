// Benutzeroberfläche: HUD, Run-HUD (Zeit/Medaillen, Herzen, Aufgaben, Boss-Balken), Upgrade-Menü, Level-Auswahl (30 Level),
// Ergebnis, Toasts, fliegende Münzen und ein Bottom-Sheet für jedes Gebäude der Basis.
import { UPGRADES, UP_ORDER, LEVELS, SECTIONS, sectionOf, taskText, fmt, fmtTime, axeTier, RES, RES_ORDER, MEDALS, medalFor, xpLevel, xpForLevel, TRADE, SAWMILL, DOCK, FISH, FISH_UP, PROJECTS, PROJECT_ORDER, QUEST_POOL, TROPHIES, WOOD_PRICE } from './data.js';
import { questDef, tradeRate, tradeCap, sawSec, goodsSec, BOOK, bookHas, bookProgress, fishPrice, priceMult } from './meta.js';
import { DOORS, DOOR_LAYOUT, SKINS, SKIN_ORDER, xmasActive, xmasDay, doorState, rewardText } from './xmas.js';

export const $ = (id) => document.getElementById(id);
const need = (n) => Object.entries(n).map(([k, v]) => (k === 'coins' ? `<span class="ci"></span> ${fmt(v)}` : `${RES[k].icon} ${v}`)).join('  ');
const rew = (r) => [r.coins ? `<span class="ci"></span> ${fmt(r.coins)}` : '', r.crystals ? `💎 ${r.crystals}` : ''].filter(Boolean).join('  ');

export class UI {
  constructor(game) { this.g = game; this.cur = null; this.tab = 'animals'; }
  show(id, on = true) { $(id).classList.toggle('hidden', !on); }
  hud() {
    const g = this.g, s = g.state, n = g.bagN(), cap = g.cap();
    $('coins').textContent = fmt(s.coins); $('crys').textContent = fmt(s.crystals);
    $('packTxt').textContent = `${n}/${cap}`; $('packFill').style.width = `${Math.min(100, (n / cap) * 100)}%`; $('packPill').classList.toggle('full', n >= cap);
    const lv = xpLevel(s.xp), a = xpForLevel(lv), b = xpForLevel(lv + 1); $('xpLv').textContent = lv; $('xpFill').style.width = `${((s.xp - a) / (b - a)) * 100}%`;
    if (!$('upSheet').classList.contains('hidden')) this.renderUpgrades();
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
    const html = L.tasks().map((t) => `<span class="task ${t.ok ? 'ok' : ''}">${t.txt}${t.ok && t.t !== 'goal' ? ' ✓' : ''}</span>`).join('');
    if (html !== this.lastTasks) { $('tasks').innerHTML = html; this.lastTasks = html; }
  }
  bossBar(b) { if (!b) { this.show('bossBar', false); return; } this.show('bossBar'); $('bossName').textContent = b.name; $('bossFill').style.width = `${(Math.max(0, b.hp) / b.maxHp) * 100}%`; this.bump('bossBar'); }
  levelIntro(def) {
    const sec = sectionOf(def.id);
    $('liNum').textContent = `${sec.icon} ${sec.name.toUpperCase()} · LEVEL ${def.id}`; $('liName').textContent = def.name;
    const med = `🥇 ${fmtTime(def.medals.gold)} · 🥈 ${fmtTime(def.medals.silver)} · 🥉 ${fmtTime(def.medals.bronze)}`;
    const axe = this.g.level?.axeNeeded?.();
    $('liTasks').innerHTML = def.tasks.map((t) => `<div>• ${taskText(t)}</div>`).join('') +
      (def.countdown ? `<div class="sub warn">⏳ COUNTDOWN: ${fmtTime(def.countdown)} – danach ist der Run vorbei!</div>` : `<div class="sub">${med}</div><div class="sub">Zeit ist nur für Medaillen – du kannst nicht zu langsam sein.</div>`) +
      (axe ? `<div class="sub warn">🪓 Für diese Aufgabe brauchst du Axt Stufe ${axe}!</div>` : '');
    $('liHint').textContent = def.hint || ''; this.show('levelIntro');
  }
  // ---------------------------------------------------------------- Upgrade-Menü
  renderUpgrades() {
    const s = this.g.state;
    $('upCoins').textContent = fmt(s.coins);
    $('upGrid').innerHTML = UP_ORDER.map((id) => {
      const u = UPGRADES[id], l = s.up[id], max = l >= u.max, cost = max ? 0 : u.cost(l), can = !max && s.coins >= cost;
      const now = u.fmt(u.value(l)), nxt = max ? '' : u.fmt(u.value(l + 1));
      const extra = id === 'axe' ? `<div class="ds">${axeTier(l).name}${!max && axeTier(l + 1).name !== axeTier(l).name ? ` → <b>${axeTier(l + 1).name}</b>` : ''}</div>` : '';
      return `<div class="card ${can ? 'can' : ''}"><div class="row1"><span class="ic">${u.icon}</span><div><div class="nm">${u.name}</div><div class="lv">Stufe ${l}${max ? ' (max)' : ''}</div></div></div>
        <div class="val">${now}${max ? '' : ` <span class="arr">→</span> <b>${nxt}</b>`}</div>${extra}<div class="ds">${u.desc}</div>
        <button class="${can ? 'gold' : 'dim'}" data-up="${id}" ${max ? 'disabled' : ''}>${max ? 'MAXIMUM' : `<span class="ci"></span> ${fmt(cost)}`}</button></div>`;
    }).join('');
    $('upGrid').querySelectorAll('button[data-up]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); this.g.buyUpgrade(b.dataset.up); }));
  }
  // ---------------------------------------------------------------- Level-Auswahl (3 Abschnitte)
  renderLevels() {
    const s = this.g.state;
    $('lvList').innerHTML = SECTIONS.map((sec) => {
      const head = `<div class="sec"><span>${sec.icon} ${sec.name}</span><small>${s.bosses[sec.boss] ? '🏆 Boss besiegt' : `Boss: ${sec.bossName}`}</small></div>`;
      return head + LEVELS.filter((d) => d.sec === sec.id).map((d) => {
        const lock = d.id > s.unlocked, done = s.done[d.id], m = s.medal[d.id];
        const best = s.best[d.id] ? ` · Bestzeit ${fmtTime(s.best[d.id])}` : '';
        const tag = d.boss ? '👑 BOSS' : d.countdown ? '⏳ Countdown' : '';
        const lockTxt = d.boss && lock ? `Schalte Level ${d.id - 9}–${d.id - 1} frei` : '';
        return `<div class="lvl ${lock ? 'lock' : ''} ${done ? 'done' : ''} ${d.boss ? 'boss' : ''}" data-id="${d.id}">
          <div class="num">${lock ? '🔒' : d.boss ? '👑' : d.id}</div>
          <div class="info"><div class="nm">${d.name}${done ? ' <span class="chk">✓</span>' : ''} ${m ? MEDALS[m].icon : ''}${tag ? ` <span class="tag">${tag}</span>` : ''}</div><div class="tk">${lockTxt || d.tasks.map(taskText).join(' · ')}</div>
          <div class="rw">${done ? `Wiederholen für Medaillen & Rohstoffe${best}` : `Belohnung: <span class="ci"></span> ${fmt(d.reward.coins)} · 💎 ${d.reward.crystals}`}</div></div>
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
    $('resTasks').innerHTML = r.tasks.map((t) => `<div class="rt ${t.ok ? 'ok' : ''}">${t.ok ? '✅' : '❌'} ${taskText(t)}</div>`).join('');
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

  // ---------------------------------------------------------------- Gebäude-Menüs (Bottom-Sheet)
  sheet(title, html) { $('bTitle').innerHTML = title; $('bBody').innerHTML = html; this.show('bSheet'); this.bind(); }
  open(id) { this.cur = id; this.refreshSheet(); }
  close() { this.cur = null; this.show('bSheet', false); }
  refreshSheet() { if (!this.cur) return; const f = this['render_' + this.cur]; if (f) { const sc = $('bBody').scrollTop; f.call(this); $('bBody').scrollTop = sc; } }
  bind() {
    const g = this.g;
    const A = {
      sell: (k) => g.sellStore(k || null), stash: () => g.stashBag(true), buildTrade: () => g.buildTrade(), collectTrade: () => g.collectTrade(),
      buildSaw: () => g.buildSaw(), feedSaw: () => g.feedSaw(), buildDock: () => g.buildDock(), fish: () => g.fishing.open(), sellFish: (k) => g.sellFish(k || null),
      fishUp: (id) => g.buyFishUp(id), claim: (id) => g.claimQuest(id), book: (c) => g.claimBook(c), project: (id) => g.buildProject(id), tab: (t) => { this.tab = t; this.refreshSheet(); },
      xdoor: (n) => { n = +n; const st = doorState(g.state, n, g.now()); if (st === 'ready') g.xmasOpen(n); else { this.xsel = n; this.refreshSheet(); if (st === 'locked') g.ui.toast(`🔒 Türchen ${n} öffnet am ${n}. Dezember`); } },
      xclaim: (n) => g.xmasClaim(n), wear: (id) => g.wearSkin(id),
    };
    $('bBody').querySelectorAll('[data-act]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [k, a] = b.dataset.act.split(':'); A[k] && A[k](a); }));
  }
  render_store() {
    const s = this.g.state, pm = priceMult(s), rows = RES_ORDER.filter((k) => (s.store[k] || 0) > 0);
    const bag = this.g.bagN();
    const total = rows.reduce((a, k) => a + Math.round(RES[k].price * pm) * s.store[k], 0);
    this.sheet('📦 Lager', `<p class="note">Alles, was du nicht als Holz verkaufst, landet hier. Das Sägewerk nimmt sich Holz aus dem Lager.${pm > 1 ? ' <b>Marktplatz: +10 % Preis</b>' : ''}</p>
      ${bag ? `<button class="wide green" data-act="stash">🎒 Rucksack einlagern (${bag} Teile)</button>` : ''}
      <div class="list">${rows.length ? rows.map((k) => `<div class="row"><span class="ic">${RES[k].icon}</span><div class="nm">${RES[k].name}<small>${fmt(s.store[k])} × ${Math.round(RES[k].price * pm)}</small></div><button class="gold sm" data-act="sell:${k}">${fmt(Math.round(RES[k].price * pm) * s.store[k])} <span class="ci"></span></button></div>`).join('') : '<p class="note">Das Lager ist leer.</p>'}</div>
      ${rows.length ? `<button class="wide gold" data-act="sell">ALLES VERKAUFEN · ${fmt(total)} <span class="ci"></span></button>` : ''}`);
  }
  render_trade() {
    const s = this.g.state, lv = s.trade.lvl, max = lv >= TRADE.cost.length, cost = max ? 0 : TRADE.cost[lv];
    const body = lv === 0
      ? `<p class="note">Händler kaufen und verkaufen für dich – auch wenn du nicht spielst. Bis zu ${TRADE.offlineH} Stunden lang sammeln sich Münzen.</p><div class="big-num">${TRADE.rate[1]} <span class="ci"></span>/Min</div>`
      : `<div class="big-num"><span id="liveBank">${fmt(s.trade.bank)}</span> <span class="ci"></span></div><div class="qbar"><i id="liveBankBar" style="width:${(s.trade.bank / tradeCap(s)) * 100}%"></i></div>
         <p class="note">${tradeRate(s)} Münzen pro Minute · Speicher voll bei ${fmt(tradeCap(s))} (${TRADE.offlineH} h)</p>
         <button class="wide gold" data-act="collectTrade" ${s.trade.bank < 1 ? 'disabled' : ''}>EINSAMMELN</button>`;
    const up = max ? '<p class="note">✨ Höchste Stufe erreicht!</p>' : `<button class="wide ${s.coins >= cost ? 'green' : 'dim'}" data-act="buildTrade">${lv === 0 ? 'BAUEN' : `AUSBAUEN auf Stufe ${lv + 1}`} (${TRADE.rate[lv + 1]}/Min) · ${fmt(cost)} <span class="ci"></span></button>`;
    this.sheet(`🏪 Handelsposten ${lv ? `<small>Stufe ${lv}</small>` : ''}`, body + up);
  }
  render_saw() {
    const s = this.g.state, lv = s.saw.lvl, max = lv >= SAWMILL.cost.length, cost = max ? null : SAWMILL.cost[lv];
    const can = cost && this.g.hasRes(cost);
    let body;
    if (lv === 0) body = `<p class="note">Das Sägewerk macht aus Holz im Lager automatisch Bretter (wertvoller!). Ab Stufe 3 baut es aus Brettern Holzwaren.</p>`;
    else {
      const ws = s.store.wood || 0, pl = s.store.planks || 0, gd = s.store.goods || 0;
      body = `<div class="bgrid"><div><b>${RES.wood.icon} ${fmt(ws)}</b><small>Holz im Lager</small></div><div><b>${RES.planks.icon} ${fmt(pl)}</b><small>Bretter</small></div><div><b>${RES.goods.icon} ${fmt(gd)}</b><small>Holzwaren</small></div></div>
        <div class="qbar"><i style="width:${(s.saw.prog % 1) * 100}%"></i></div>
        <p class="note">1 Holz → 1 Brett alle ${sawSec(s).toFixed(1)} s${goodsSec(s) ? ` · 3 Bretter → 1 Holzware alle ${goodsSec(s).toFixed(1)} s` : ''}. ${ws ? 'Läuft! 🪚' : 'Kein Holz im Lager – lagere Holz ein.'}</p>
        ${(s.bag.wood || 0) > 0 ? `<button class="wide green" data-act="feedSaw">🪵 ${s.bag.wood} Holz aus dem Rucksack einlagern</button>` : ''}`;
    }
    const up = max ? '<p class="note">✨ Höchste Stufe erreicht!</p>' : `<button class="wide ${can ? 'green' : 'dim'}" data-act="buildSaw">${lv === 0 ? 'BAUEN' : `AUSBAUEN auf Stufe ${lv + 1}`} · ${need(cost)}</button>`;
    this.sheet(`🪚 Sägewerk ${lv ? `<small>Stufe ${lv}</small>` : ''}`, body + up);
  }
  render_dock() {
    const s = this.g.state;
    if (!s.dock.built) return this.sheet('🎣 Angelplatz', `<p class="note">Ein Steg zum Angeln: Forelle, Flussbarsch, Goldkarpfen – und mit Glück der Kristallfisch oder der legendäre Waldwels!</p><button class="wide ${s.coins >= DOCK.cost ? 'green' : 'dim'}" data-act="buildDock">BAUEN · ${fmt(DOCK.cost)} <span class="ci"></span></button>`);
    const inv = Object.keys(FISH).filter((k) => (s.fish[k] || 0) > 0), tot = inv.reduce((a, k) => a + fishPrice(s, k) * s.fish[k], 0);
    const caught = Object.keys(FISH).filter((k) => s.book.fish[k]).length;
    this.sheet('🎣 Angelplatz', `<button class="wide gold" data-act="fish">🎣 ANGELN</button>
      <p class="note">Sammlung: ${caught}/${Object.keys(FISH).length} Fischarten · ${Object.keys(FISH).map((k) => (s.book.fish[k] ? FISH[k].icon : '❓')).join(' ')}</p>
      <div class="list">${inv.length ? inv.map((k) => `<div class="row"><span class="ic">${FISH[k].icon}</span><div class="nm">${FISH[k].name}<small>${s.fish[k]} × ${fishPrice(s, k)}</small></div><button class="gold sm" data-act="sellFish:${k}">${fmt(fishPrice(s, k) * s.fish[k])} <span class="ci"></span></button></div>`).join('') : '<p class="note">Noch keine Fische im Eimer.</p>'}</div>
      ${inv.length ? `<button class="wide gold" data-act="sellFish">ALLE FISCHE VERKAUFEN · ${fmt(tot)} <span class="ci"></span></button>` : ''}
      <h3>Verbesserungen</h3><div class="grid2">${Object.entries(FISH_UP).map(([id, u]) => { const l = s.dock.up[id], max = l >= u.max, c = max ? 0 : u.cost(l); return `<div class="card ${!max && s.coins >= c ? 'can' : ''}"><div class="row1"><span class="ic">${u.icon}</span><div><div class="nm">${u.name}</div><div class="lv">Stufe ${l}${max ? ' (max)' : ''}</div></div></div><div class="ds">${u.desc}</div><button class="${!max && s.coins >= c ? 'gold' : 'dim'}" data-act="fishUp:${id}" ${max ? 'disabled' : ''}>${max ? 'MAX' : `${fmt(c)} <span class="ci"></span>`}</button></div>`; }).join('')}</div>`);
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
  render_build() {
    const s = this.g.state;
    this.sheet('🏗️ Bauprojekte', `<p class="note">Große Projekte geben dauerhafte Boni. Rohstoffe kommen aus Lager + Rucksack.</p>` + PROJECT_ORDER.map((id) => {
      const p = PROJECTS[id], built = s.projects[id], can = !built && this.g.hasRes(p.need);
      const needs = Object.entries(p.need).map(([k, v]) => { const have = k === 'coins' ? s.coins : (s.store[k] || 0) + (s.bag[k] || 0); return `<span class="${have >= v ? 'have' : 'miss'}">${k === 'coins' ? '<span class="ci"></span>' : RES[k].icon} ${fmt(Math.min(have, v))}/${fmt(v)}</span>`; }).join(' ');
      return `<div class="row proj ${built ? 'built' : ''}"><span class="ic">${p.icon}</span><div class="nm">${p.name}<small>${p.desc}</small>${built ? '' : `<small class="needs">${needs}</small>`}</div>${built ? '<div class="ok">✓</div>' : `<button class="${can ? 'green' : 'dim'} sm" data-act="project:${id}">BAUEN</button>`}</div>`;
    }).join(''));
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
    const s = this.g.state;
    if (this.cur === 'trade' && $('liveBank')) { $('liveBank').textContent = fmt(s.trade.bank); $('liveBankBar').style.width = `${(s.trade.bank / Math.max(1, tradeCap(s))) * 100}%`; }
  }
  offline(r) {
    const h = Math.floor(r.secs / 3600), m = Math.floor((r.secs % 3600) / 60);
    $('offText').innerHTML = `Du warst ${h ? `${h} Std. ` : ''}${m} Min. weg.${r.capped ? '<br><small>(Gezählt werden höchstens 8 Stunden.)</small>' : ''}<br><br>` +
      [r.coins >= 1 ? `🏪 Handelsposten: <b>+${fmt(r.coins)}</b> <span class="ci"></span> (abholbereit)` : '', r.planks ? `🪚 Sägewerk: <b>+${fmt(r.planks)}</b> Bretter` : '', r.goods ? `🪑 <b>+${fmt(r.goods)}</b> Holzwaren` : ''].filter(Boolean).join('<br>');
    this.show('offline');
  }
}
export { QUEST_POOL, WOOD_PRICE };

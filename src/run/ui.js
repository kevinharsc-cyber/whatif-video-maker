// Benutzeroberfläche: HUD, Upgrade-Menü, Level-Auswahl, Ergebnis, Toasts, fliegende Münzen
import { UPGRADES, UP_ORDER, LEVELS, taskText, fmt, axeTier, WOOD_PRICE } from './data.js';

export const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) { this.g = game; }
  show(id, on = true) { $(id).classList.toggle('hidden', !on); }
  hud() {
    const s = this.g.state;
    $('coins').textContent = fmt(s.coins); $('crys').textContent = fmt(s.crystals);
    $('packTxt').textContent = `${s.wood}/${this.g.cap()}`;
    $('packFill').style.width = `${Math.min(100, (s.wood / this.g.cap()) * 100)}%`;
    $('packPill').classList.toggle('full', s.wood >= this.g.cap());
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
  // Münzen fliegen vom Bildschirmpunkt zum Münzzähler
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
    const tt = Math.max(0, Math.ceil(L.time)); $('timeTxt').textContent = `${Math.floor(tt / 60)}:${String(tt % 60).padStart(2, '0')}`;
    $('timeFill').style.width = `${(L.time / L.def.time) * 100}%`; $('timeBar').classList.toggle('low', L.time < 15);
    $('hearts').textContent = '❤️'.repeat(Math.max(0, L.hearts)) + '🤍'.repeat(Math.max(0, 3 - L.hearts));
    const prog = Math.max(0, Math.min(1, this.g.hero.pos.z / L.L)); $('progRun').style.left = `${prog * 100}%`; $('progFill').style.width = `${prog * 100}%`;
    $('tasks').innerHTML = L.tasks().map((t) => `<span class="task ${t.ok ? 'ok' : ''}">${t.txt}${t.ok && t.t !== 'goal' ? ' ✓' : ''}</span>`).join('');
  }
  levelIntro(def) {
    $('liNum').textContent = `LEVEL ${def.id}`; $('liName').textContent = def.name;
    $('liTasks').innerHTML = def.tasks.map((t) => `<div>• ${taskText(t)}</div>`).join('') + `<div class="sub">☀️ ${def.time} Sekunden bis Sonnenuntergang</div>`;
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
    $('upGrid').querySelectorAll('button[data-up]').forEach((b) => (b.onclick = () => this.g.buyUpgrade(b.dataset.up)));
  }
  // ---------------------------------------------------------------- Level-Auswahl
  renderLevels() {
    const s = this.g.state;
    $('lvList').innerHTML = LEVELS.map((d) => {
      const lock = d.id > s.unlocked, done = s.done[d.id];
      return `<div class="lvl ${lock ? 'lock' : ''} ${done ? 'done' : ''}">
        <div class="num">${lock ? '🔒' : d.id}</div>
        <div class="info"><div class="nm">${d.name}${done ? ' <span class="chk">✓</span>' : ''}</div><div class="tk">${d.tasks.map(taskText).join(' · ')}</div>
        <div class="rw">${done ? 'Wiederholen: Holz + Münzen' : `Belohnung: <span class="ci"></span> ${fmt(d.reward.coins)} · 💎 ${d.reward.crystals}`}</div></div>
        ${lock ? '' : `<button class="gold go" data-lv="${d.id}">LOS</button>`}</div>`;
    }).join('');
    $('lvNote').classList.toggle('hidden', s.wood <= 0);
    $('lvList').querySelectorAll('button[data-lv]').forEach((b) => (b.onclick = () => this.g.tryStartRun(+b.dataset.lv)));
  }
  // ---------------------------------------------------------------- Ergebnis
  results(r) {
    $('resTitle').textContent = r.success ? 'LEVEL GESCHAFFT!' : r.reason === 'time' ? 'SONNENUNTERGANG' : r.reason === 'hearts' ? 'ERSCHÖPFT' : r.reason === 'quit' ? 'RUN ABGEBROCHEN' : 'ZIEL ERREICHT';
    $('resTitle').className = r.success ? 'win' : 'lose';
    $('resSub').textContent = r.success ? r.def.name : r.reason === 'time' ? 'Die Sonne ist untergegangen. Dein Holz behältst du!' : r.reason === 'hearts' ? 'Keine Herzen mehr. Dein Holz behältst du!' : r.reason === 'quit' ? 'Dein Holz behältst du.' : 'Aber noch nicht alle Aufgaben erfüllt.';
    $('resTasks').innerHTML = r.tasks.map((t) => `<div class="rt ${t.ok ? 'ok' : ''}">${t.ok ? '✅' : '❌'} ${taskText(t)}</div>`).join('');
    const rows = [['🪵 Holz im Rucksack', `${r.wood} (= ${fmt(r.wood * WOOD_PRICE)} Münzen beim Verkauf)`], ['🪙 Münzen eingesammelt', `+${fmt(r.coins)}`], ['🌲 Bäume gefällt', r.felled], ['💎 Kristalle', `+${r.crystals}`]];
    if (r.bonusCoins) rows.push(['🏆 Level-Belohnung', `+${fmt(r.bonusCoins)} 🪙  +${r.bonusCrystals} 💎`]);
    $('resStats').innerHTML = rows.map(([a, b], i) => `<div class="stat" style="animation-delay:${0.15 + i * 0.18}s"><span>${a}</span><b>${b}</b></div>`).join('');
    $('resUnlock').classList.toggle('hidden', !r.unlocked); if (r.unlocked) $('resUnlock').textContent = r.unlocked > LEVELS.length ? '🎉 Alle Level von Green Valley geschafft! Neue Welten folgen bald.' : `🔓 Level ${r.unlocked} freigeschaltet!`;
    this.show('results');
  }
}

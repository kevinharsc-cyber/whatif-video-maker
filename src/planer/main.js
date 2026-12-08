// Produkt-Planer – Oberfläche
import { CATS, SEASONS, SUGGESTIONS, DEFAULT_PROFILE, load, save, exportJson, importJson, newProduct, score, earnPerSale, videoStats, activeSeasons, euro } from './data.js';
import { templateIdeas } from './ideas.js';
import { buildPrompt } from './prompt.js';
// Die KI-Bibliothek ist groß – sie wird erst beim ersten Klick auf „KI-Ideen“ geladen
const loadAi = () => import('./ai.js');

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = (v) => (v == null ? '–' : v.toLocaleString('de-DE'));

let state = load();
let view = 'list'; // list | detail | find | settings
let curId = null;
let seed = 0;
let busy = false;

function persist() {
  if (!save(state)) toast('Speichern fehlgeschlagen – ist der Speicher voll oder privat?');
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}

const cur = () => state.products.find((p) => p.id === curId);

// ------------------------------------------------------------------ Ansichten
function render() {
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === view || (view === 'detail' && b.dataset.go === 'list')));
  const main = $('#main');
  main.innerHTML = view === 'detail' ? renderDetail() : view === 'find' ? renderFind() : view === 'settings' ? renderSettings() : renderList();
  main.scrollTop = 0;
}

function seasonBanner() {
  const act = activeSeasons().filter((s) => s !== 'jahr');
  if (!act.length) return '';
  const s = SEASONS[act[0]];
  return `<div class="banner">${s.icon} Jetzt ist <b>${s.name}</b>-Zeit – Produkte mit diesem Saison-Tag bekommen Extra-Punkte.</div>`;
}

function renderList() {
  const items = state.products.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s.total - a.s.total);
  if (!items.length) {
    return `${seasonBanner()}
      <div class="empty">
        <div class="big">🛍️</div>
        <h2>Noch keine Produkte</h2>
        <p>Such im TikTok-Shop-Marktplatz nach Produkten und trag sie hier ein. Der Planer bewertet sie und schlägt dir Videoideen vor.</p>
        <button class="btn primary" data-act="new">+ Produkt eintragen</button>
        <button class="btn" data-go="find">💡 Produktideen ansehen</button>
      </div>`;
  }
  const earned = state.products.reduce((s, p) => s + (videoStats(p).earned || 0), 0);
  return `${seasonBanner()}
    <div class="sum"><span>${state.products.length} Produkte</span><span>Verdient laut Einträgen: <b>${euro(earned)}</b></span></div>
    <ol class="rank">${items
      .map(({ p, s }, i) => {
        const eps = earnPerSale(p);
        return `<li class="card" data-open="${p.id}">
          <div class="pos">${i + 1}</div>
          <div class="mid">
            <div class="nm">${CATS[p.cat]?.icon || '🎁'} ${esc(p.name || 'Ohne Namen')}</div>
            <div class="meta">${eps != null ? `${euro(eps)} / Verkauf` : '<span class="warn">Preis/Provision fehlt</span>'} · ${p.sales != null ? `${fmtN(p.sales)} verkauft` : '<span class="warn">Verkäufe fehlen</span>'}
            ${(p.seasons || []).map((x) => SEASONS[x].icon).join('')}${p.videos?.length ? ` · 🎬 ${p.videos.length}` : ''}</div>
          </div>
          <div class="score ${s.grade.cls}"><b>${s.total}</b><small>${s.grade.txt}</small></div>
        </li>`;
      })
      .join('')}</ol>
    <button class="btn primary wide" data-act="new">+ Produkt eintragen</button>`;
}

function field(label, html, hint = '') {
  return `<label class="f"><span>${label}</span>${html}${hint ? `<small>${hint}</small>` : ''}</label>`;
}
const numIn = (k, v, step = 'any', ph = '') => `<input type="number" inputmode="decimal" min="0" step="${step}" data-k="${k}" value="${v ?? ''}" placeholder="${ph}">`;

function headHtml(p, s) {
  const eps = earnPerSale(p);
  return `<div class="score big ${s.grade.cls}"><b>${s.total}</b><small>${s.grade.txt}</small></div>
      <div><h2>${CATS[p.cat]?.icon || '🎁'} ${esc(p.name || 'Neues Produkt')}</h2>
      <div class="meta">${eps != null ? `Du verdienst <b>${euro(eps)}</b> pro Verkauf` : 'Trag Preis und Provision ein, dann siehst du deinen Verdienst.'}</div></div>`;
}

function barsHtml(s) {
  return `${s.missing ? '<p class="warn">Es fehlen noch Zahlen – die Bewertung ist deshalb zu niedrig.</p>' : ''}
      <ul class="bars">${s.parts
        .map((x) => `<li><div class="bl"><span>${x.label}</span><span>${x.pts > 0 ? '+' : ''}${Math.round(x.pts)} / ${x.max}</span></div>
        <div class="bar"><i class="${x.pts < 0 ? 'neg' : ''}" style="width:${Math.min(100, (Math.abs(x.pts) / x.max) * 100)}%"></i></div><small>${esc(x.info)}</small></li>`)
        .join('')}</ul>`;
}

// Nur Kopf und Bewertung neu zeichnen – das Formular bleibt, damit die Tastatur nicht springt
function refreshScore() {
  const p = cur();
  if (!p || view !== 'detail') return;
  const s = score(p);
  $('#sHead').innerHTML = headHtml(p, s);
  $('#sBars').innerHTML = barsHtml(s);
}

function renderDetail() {
  const p = cur();
  if (!p) return renderList();
  const s = score(p);
  const vs = videoStats(p);
  return `
    <button class="back" data-go="list">‹ Zurück zur Rangliste</button>
    <section class="panel head" id="sHead">${headHtml(p, s)}</section>

    <section class="panel">
      <h3>📋 Produktdaten</h3>
      <p class="hint">Alle Zahlen findest du im TikTok-Shop-Marktplatz beim Produkt.</p>
      ${field('Name', `<input data-k="name" value="${esc(p.name)}" placeholder="z. B. Fernbeziehungs-Lampen">`)}
      ${field('Art', `<select data-k="cat">${Object.entries(CATS).map(([k, c]) => `<option value="${k}" ${p.cat === k ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('')}</select>`)}
      <div class="row2">
        ${field('Preis (€)', numIn('price', p.price, '0.01', '19,99'))}
        ${field('Provision (%)', numIn('commission', p.commission, '0.1', '15'))}
      </div>
      <div class="row2">
        ${field('Verkäufe gesamt', numIn('sales', p.sales, '1', '2500'), 'Zahl „verkauft“ im Shop')}
        ${field('Bewertung (★)', numIn('rating', p.rating, '0.1', '4,6'))}
      </div>
      ${field('Wie gut lässt es sich in eine Couple-Story einbauen?', `<div class="stars" data-k="fit">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-fit="${n}" class="${n <= p.fit ? 'on' : ''}">💞</button>`).join('')}</div>`, '1 = schwer, 5 = perfekt für eine Geschichte')}
      ${field('Saison', `<div class="chips">${Object.entries(SEASONS).map(([k, x]) => `<button type="button" data-season="${k}" class="chip ${p.seasons.includes(k) ? 'on' : ''}">${x.icon} ${x.name}</button>`).join('')}</div>`)}
      <label class="chk"><input type="checkbox" data-k="sample" ${p.sample ? 'checked' : ''}> Kostenloses Muster möglich</label>
      ${field('Link (optional)', `<input data-k="link" type="url" value="${esc(p.link)}" placeholder="https://…">`)}
      ${field('Notiz', `<textarea data-k="note" rows="2" placeholder="z. B. Farbe rosa, Lieferzeit 5 Tage">${esc(p.note)}</textarea>`)}
    </section>

    <section class="panel">
      <h3>📊 Bewertung</h3>
      <div id="sBars">${barsHtml(s)}</div>
    </section>

    <section class="panel">
      <h3>🎬 Videoideen</h3>
      <div class="btns">
        <button class="btn" data-act="tpl">✨ Ideen aus Vorlagen</button>
        <button class="btn primary" data-act="ai" ${busy ? 'disabled' : ''}>${busy ? '⏳ KI denkt nach …' : '🤖 KI-Ideen'}</button>
        <button class="btn" data-act="prompt">📋 Frage für Claude-App kopieren</button>
      </div>
      <p class="hint">${state.apiKey ? 'KI-Ideen kosten ein paar Cent pro Klick (über deinen API-Schlüssel).' : 'Für „KI-Ideen“ brauchst du einen API-Schlüssel (Einstellungen). Kostenlos geht’s mit „Frage kopieren“ und dann in der Claude-App einfügen.'}</p>
      <div class="ideas">${(p.ideas || []).map((i, n) => ideaCard(i, n)).join('') || '<p class="muted">Noch keine Ideen gespeichert.</p>'}</div>
    </section>

    <section class="panel">
      <h3>📈 Deine Videos zu diesem Produkt</h3>
      ${vs.count ? `<div class="stats"><div><b>${vs.count}</b><small>Videos</small></div><div><b>${fmtN(vs.views)}</b><small>Aufrufe</small></div><div><b>${fmtN(vs.sales)}</b><small>Verkäufe</small></div><div><b>${euro(vs.earned)}</b><small>verdient</small></div></div>` : '<p class="muted">Trag nach ein paar Tagen ein, wie das Video lief. So lernt der Planer, was bei dir funktioniert.</p>'}
      <ul class="vids">${(p.videos || [])
        .map((v, n) => `<li><span>${esc(v.date)}${v.title ? ` · ${esc(v.title)}` : ''}</span><span>${fmtN(v.views)} 👁 · ${fmtN(v.sales)} 🛒</span><button class="x" data-delvid="${n}" aria-label="Löschen">✕</button></li>`)
        .join('')}</ul>
      <div class="vadd">
        <input id="vTitle" placeholder="Welches Video? (z. B. Idee 2)">
        <div class="row3">
          <input id="vDate" type="date" value="${new Date().toISOString().slice(0, 10)}">
          <input id="vViews" type="number" inputmode="numeric" min="0" placeholder="Aufrufe">
          <input id="vSales" type="number" inputmode="numeric" min="0" placeholder="Verkäufe">
        </div>
        <button class="btn" data-act="addvid">+ Video eintragen</button>
      </div>
    </section>

    <button class="btn danger wide" data-act="del">🗑️ Produkt löschen</button>`;
}

function ideaCard(i, n) {
  return `<article class="idea">
    <div class="it"><b>${esc(i.title)}</b><span class="tag ${i.source}">${i.source === 'ki' ? 'KI' : 'Vorlage'}</span><button class="x" data-delidea="${n}" aria-label="Idee löschen">✕</button></div>
    <p><span class="lb">Hook</span>${esc(i.hook)}</p>
    <p><span class="lb">Story</span>${esc(i.story)}</p>
    <p><span class="lb">Produkt zeigen</span>${esc(i.productShot)}</p>
    <p><span class="lb">Caption</span>${esc(i.caption)}</p>
    <p class="tags">${esc(i.hashtags)}</p>
    <button class="btn small" data-copyidea="${n}">📋 Kopieren</button>
  </article>`;
}

function renderFind() {
  const have = new Set(state.products.map((p) => p.name.toLowerCase()));
  return `
    <section class="panel">
      <h3>🔎 So findest du gute Produkte</h3>
      <ol class="steps">
        <li>Öffne in der TikTok-App deinen <b>Shop-/Creator-Bereich</b> und dann den <b>Produkt-Marktplatz</b>.</li>
        <li>Such nach den Begriffen unten (oder eigenen Ideen).</li>
        <li>Achte auf: <b>Provision</b> in %, Anzahl <b>verkauft</b>, <b>Bewertung</b> und ob es ein <b>kostenloses Muster</b> gibt.</li>
        <li>Tippe hier auf „Anlegen“ und trag die Zahlen ein – der Planer sortiert alles für dich.</li>
      </ol>
    </section>
    <section class="panel">
      <h3>💡 Passend zu Couple-Animationen</h3>
      <ul class="sugg">${SUGGESTIONS.map((s, n) => {
        const has = have.has(s.name.toLowerCase());
        return `<li><div><b>${CATS[s.cat].icon} ${esc(s.name)}</b><small>${'💞'.repeat(s.fit)} · ${s.seasons.map((x) => SEASONS[x].icon).join('')}</small></div>
          <button class="btn small ${has ? '' : 'primary'}" data-sugg="${n}" ${has ? 'disabled' : ''}>${has ? '✓ Drin' : 'Anlegen'}</button></li>`;
      }).join('')}</ul>
    </section>`;
}

function renderSettings() {
  return `
    <section class="panel">
      <h3>🎨 Dein Content</h3>
      <p class="hint">Damit die Ideen zu deinen Videos passen. Gern mit Namen deiner Figuren und deinem Stil.</p>
      <textarea id="sProfile" rows="4">${esc(state.profile)}</textarea>
      <button class="btn small" data-act="resetProfile">Standardtext</button>
    </section>
    <section class="panel">
      <h3>🤖 KI-Ideen (optional)</h3>
      <p class="hint">Mit einem eigenen API-Schlüssel von <b>platform.claude.com</b> (Bereich „API Keys“) schreibt die KI Ideen direkt hier. Das kostet ein paar Cent pro Klick. Tipp: Setz dort ein <b>monatliches Ausgabenlimit</b> (z. B. 5 €).</p>
      <p class="hint">Der Schlüssel bleibt <b>nur auf diesem Gerät</b> gespeichert und ist nicht in der Sicherung enthalten. Gib dein Handy nicht entsperrt an Fremde.</p>
      <input id="sKey" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(state.apiKey)}">
      <div class="btns"><button class="btn primary" data-act="saveKey">Schlüssel speichern</button>${state.apiKey ? '<button class="btn" data-act="delKey">Schlüssel entfernen</button>' : ''}</div>
    </section>
    <section class="panel">
      <h3>💾 Sicherung</h3>
      <p class="hint">Deine Daten liegen nur in diesem Browser. Lade ab und zu eine Sicherung herunter – damit kannst du alles auch auf ein anderes Handy holen.</p>
      <div class="btns">
        <button class="btn" data-act="export">⬇️ Sicherung speichern</button>
        <label class="btn">⬆️ Sicherung laden<input id="sImport" type="file" accept="application/json,.json" hidden></label>
      </div>
      <button class="btn danger" data-act="wipe">Alles löschen</button>
    </section>`;
}

// ------------------------------------------------------------------ Aktionen
function openProduct(id) {
  curId = id;
  view = 'detail';
  seed = 0;
  render();
}

function addProduct(init) {
  const p = newProduct(state, init);
  state.products.push(p);
  persist();
  openProduct(p.id);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Kopiert ✓');
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    document.body.appendChild(t);
    t.select();
    document.execCommand('copy');
    t.remove();
    toast('Kopiert ✓');
  }
}

function ideaText(i) {
  return `${i.title}\n\nHook: ${i.hook}\n\nStory: ${i.story}\n\nProdukt zeigen: ${i.productShot}\n\nCaption: ${i.caption}\n${i.hashtags}`;
}

function goodOthers(p) {
  return state.products
    .filter((o) => o.id !== p.id)
    .map((o) => ({ o, v: videoStats(o) }))
    .filter(({ v }) => v.sales > 0)
    .sort((a, b) => b.v.sales - a.v.sales)
    .slice(0, 3)
    .map(({ o, v }) => `${o.name} (${v.sales} Verkäufe)`);
}

async function act(name, el) {
  const p = cur();
  switch (name) {
    case 'new':
      return addProduct();
    case 'del':
      if (p && confirm(`„${p.name || 'Produkt'}“ wirklich löschen?`)) {
        state.products = state.products.filter((x) => x.id !== p.id);
        persist();
        view = 'list';
        render();
      }
      return;
    case 'tpl':
      p.ideas = [...templateIdeas(p, seed++), ...(p.ideas || [])].slice(0, 12);
      persist();
      render();
      document.querySelector('.ideas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    case 'prompt':
      return copy(`${buildPrompt(p, state.profile, goodOthers(p))}\n\nAntworte als übersichtliche Liste.`);
    case 'ai': {
      if (!state.apiKey) {
        toast('Erst einen API-Schlüssel in den Einstellungen speichern.');
        return;
      }
      if (!p.name) {
        toast('Gib dem Produkt zuerst einen Namen.');
        return;
      }
      busy = true;
      render();
      let ai;
      try {
        ai = await loadAi();
        const ideas = await ai.aiIdeas(state.apiKey, p, state.profile, goodOthers(p));
        p.ideas = [...ideas, ...(p.ideas || [])].slice(0, 12);
        persist();
        toast('3 neue KI-Ideen ✓');
      } catch (e) {
        toast(ai ? ai.explainError(e) : 'KI konnte nicht geladen werden. Internet prüfen.');
      } finally {
        busy = false;
        if (view === 'detail' && curId === p.id) render();
      }
      return;
    }
    case 'addvid': {
      const views = parseInt($('#vViews').value, 10), sales = parseInt($('#vSales').value, 10);
      if (!(views >= 0)) {
        toast('Bitte Aufrufe eintragen.');
        return;
      }
      p.videos.push({ date: $('#vDate').value, title: $('#vTitle').value.trim(), views, sales: sales >= 0 ? sales : 0 });
      persist();
      render();
      toast('Video gespeichert ✓');
      return;
    }
    case 'saveKey': {
      const k = $('#sKey').value.trim();
      if (k && !k.startsWith('sk-ant-')) {
        toast('Der Schlüssel beginnt normalerweise mit „sk-ant-“.');
        return;
      }
      state.apiKey = k;
      persist();
      render();
      toast(k ? 'Schlüssel gespeichert ✓' : 'Schlüssel entfernt');
      return;
    }
    case 'delKey':
      state.apiKey = '';
      persist();
      render();
      toast('Schlüssel entfernt');
      return;
    case 'resetProfile':
      state.profile = DEFAULT_PROFILE;
      persist();
      render();
      return;
    case 'export': {
      const blob = new Blob([exportJson(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `produkt-planer-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    case 'wipe':
      if (confirm('Wirklich ALLE Produkte, Ideen und Videos löschen? Das kann man nicht rückgängig machen.')) {
        state = { ...load(), products: [], nextId: 1 };
        persist();
        render();
      }
      return;
  }
}

// ------------------------------------------------------------------ Ereignisse
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, li[data-open]');
  if (!t) return;
  const d = t.dataset;
  if (d.go) {
    view = d.go;
    render();
  } else if (d.open) openProduct(+d.open);
  else if (d.act) act(d.act, t);
  else if (d.fit) {
    cur().fit = +d.fit;
    persist();
    render();
  } else if (d.season) {
    const p = cur();
    p.seasons = p.seasons.includes(d.season) ? p.seasons.filter((s) => s !== d.season) : [...p.seasons, d.season];
    persist();
    render();
  } else if (d.sugg) {
    const s = SUGGESTIONS[+d.sugg];
    addProduct({ name: s.name, cat: s.cat, fit: s.fit, seasons: [...s.seasons] });
    toast('Angelegt – jetzt die Zahlen aus dem Shop eintragen');
  } else if (d.delvid) {
    cur().videos.splice(+d.delvid, 1);
    persist();
    render();
  } else if (d.delidea) {
    cur().ideas.splice(+d.delidea, 1);
    persist();
    render();
  } else if (d.copyidea) copy(ideaText(cur().ideas[+d.copyidea]));
});

// Eingaben sofort speichern; neu zeichnen erst beim Verlassen des Feldes (sonst springt die Tastatur)
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'sProfile') {
    state.profile = el.value;
    persist();
    return;
  }
  const k = el.dataset.k;
  const p = cur();
  if (!k || !p) return;
  if (el.type === 'checkbox') p[k] = el.checked;
  else if (el.type === 'number') {
    const v = parseFloat(String(el.value).replace(',', '.'));
    p[k] = isFinite(v) ? v : null;
  } else p[k] = el.value;
  persist();
  refreshScore();
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'sImport' && el.files?.[0]) {
    el.files[0].text().then((txt) => {
      try {
        const next = importJson(txt, state);
        if (state.products.length && !confirm('Die Sicherung ersetzt deine aktuellen Daten. Weiter?')) return;
        state = next;
        persist();
        render();
        toast('Sicherung geladen ✓');
      } catch (err) {
        toast(err.message || 'Datei konnte nicht gelesen werden.');
      }
    });
    return;
  }
});

render();
if (new URLSearchParams(location.search).has('test')) window.__planer = { get state() { return state; } };

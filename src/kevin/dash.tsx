import { useState } from 'preact/hooks';
import { addDays, dName, dShort, diffDays, kg, monday, num, percent, signed, type Data, type Profile, type Sport } from './calc.ts';
import { app, put } from './store.ts';
import { Icon } from './ui.tsx';
import { StepsForm, WeightForm } from './forms.tsx';

const CHECKS: [string, string][] = [['fenster', 'Essensfenster eingehalten'], ['sport', 'Sport gemacht'], ['schritte', 'Schritte geschafft'], ['wasser', 'Ausreichend Wasser getrunken'], ['schlaf', 'Ausreichend geschlafen']];
const WORTE = [
  'Nicht jeder Tag muss perfekt sein. Wichtig ist, dass du weitermachst.', 'Entscheidend ist die nächste Mahlzeit, nicht die letzte.', 'Ein kurzer Spaziergang zählt mehr als ein perfekter Plan.',
  'Die Waage schwankt. Der Trend zählt.', 'Heute reicht: im Fenster essen, rausgehen, schlafen.', 'Wer nach einem schlechten Tag weitermacht, gewinnt die Woche.', 'Du musst nicht schnell sein. Nur dranbleiben.',
  'Protein zuerst, der Rest wird einfacher.', 'Trag ein, was ist. Nicht, was du gern hättest.', 'Disziplin heißt: auch ohne Lust anfangen.',
];
const dauer = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} Std. ` : '') + `${m % 60} Min.`;

export function Scale({ p, cur }: { p: Profile; cur: number }) {
  const w = percent(p.startKg, p.goalKg, cur), down = p.startKg > p.goalKg, a = Math.ceil(Math.min(p.startKg, p.goalKg)), b = Math.floor(Math.max(p.startKg, p.goalKg));
  const ticks = b - a <= 30 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [], ms = new Set(p.milestones);
  const at = (v: number) => down ? ((p.startKg - v) / (p.startKg - p.goalKg)) * 100 : 0;
  return <div class="scale" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={w} aria-label="Fortschritt zum Zielgewicht">
    <div class="track"><div class="fill" style={{ width: w + '%' }} /></div><div class="pin" style={{ left: w + '%' }} />
    {ticks.filter((t) => !ms.has(t)).map((t) => <i key={t} style={{ left: at(t) + '%' }} />)}{p.milestones.map((t) => <i class="m" key={'m' + t} style={{ left: at(t) + '%' }} />)}
    <em style={{ left: 0 }}>{kg(p.startKg)}</em>{p.milestones.filter((m) => at(m) > 17 && at(m) < 83).map((m) => <em key={m} style={{ left: at(m) + '%' }}>{m.toLocaleString('de-DE')}</em>)}<em style={{ left: '100%' }}>{kg(p.goalKg)}</em>
  </div>;
}

export function WindowCard({ d, onEdit }: { d: Data; onEdit: () => void }) {
  const w = d.windowNow(), n = d.meals(w.day).length;
  const t = w.state === 'offen' ? ['Essensfenster', `noch ${dauer(w.left)} offen`] : w.state === 'vor' ? ['Essensfenster', `öffnet in ${dauer(w.left)}`] : ['Essensfenster', 'für heute beendet'];
  return <section class="card"><h2>{t[0]}<button class="btn sm" onClick={onEdit} aria-label="Essensfenster verschieben"><Icon n="clock" />{w.from}–{w.to}</button></h2>
    <p class="val" style={{ fontSize: '25px', margin: '8px 0 13px', color: w.state === 'offen' ? 'var(--gold2)' : undefined }}>{t[1]}</p>
    <div class="bar"><i style={{ width: w.part * 100 + '%', opacity: w.state === 'zu' ? .4 : 1 }} /></div>
    <p class="sub" style={{ marginTop: '10px' }}>{n === 0 ? 'Noch keine Mahlzeit eingetragen' : `${n} von ${d.profile.meals} Mahlzeiten eingetragen`}</p></section>;
}

export function Dashboard({ d, go, open }: { d: Data; go: (t: string, x?: any) => void; open: (s: string) => void }) {
  const [form, setForm] = useState('');
  const p = d.profile, cur = d.current ?? p.startKg, pc = percent(p.startKg, p.goalKg, cur), lost = p.startKg - cur, left = cur - p.goalKg;
  const mo = monday(d.today), wk = d.week(mo), ws = wk.steps ?? 0, today = d.steps(d.today), rest = diffDays(d.today, p.end);
  const checks = d.get<Record<string, boolean>>('day:' + d.today) ?? {}, sport = d.of<Sport>('sport').at(-1), lw = d.weights.at(-1);
  const sunday = addDays(mo, 6) === d.today, lastWeek = addDays(mo, -7);
  const due = sunday ? mo : lastWeek >= monday(p.start) && !d.get('week:' + lastWeek) && !d.week(lastWeek).empty ? lastWeek : null;
  const done = CHECKS.filter(([k]) => checks[k]).length;
  return <main class="page">
    <header class="top"><div><div class="brand">PROJEKT <b>KEVIN</b></div><small>{d.now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</small></div>
      <button class="icon" aria-label="Einstellungen" onClick={() => open('einstellungen')} style={app.sync === 'fehler' ? { color: 'var(--red)' } : {}}><Icon n="gear" /></button></header>

    <section class="hero">
      <div class="row" style={{ alignItems: 'flex-end' }}><div class="big" data-t="gewicht">{kg(cur)}<span>kg</span></div>
        <div class="days"><b>{Math.max(0, rest)}</b><span>{rest === 1 ? 'Tag' : 'Tage'} bis {dShort(p.end)}</span></div></div>
      <Scale p={p} cur={cur} />
      <div class="stats"><div class="stat"><b data-t="ab">{lost >= 0 ? kg(lost) : '+' + kg(-lost)} kg</b><span>{lost >= 0 ? 'abgenommen' : 'über Start'}</span></div><div class="stat"><b data-t="rest">{kg(Math.max(0, left))} kg</b><span>noch bis {p.goalKg.toLocaleString('de-DE')} kg</span></div><div class="stat"><b data-t="proz">{pc.toLocaleString('de-DE')} %</b><span>geschafft</span></div></div>
    </section>
    <button class="btn gold wide" onClick={() => setForm('gewicht')}><Icon n="plus" />Gewicht eintragen</button>

    {due && <button class="card tap row" style={{ textAlign: 'left', background: 'var(--goldbg)' }} onClick={() => go('fortschritt', { week: due })}><div><div class="h2">Dein Sonntags-Check-in</div><p class="sub">{due === mo ? 'Die Zusammenfassung dieser Woche ist da.' : 'Der Rückblick auf letzte Woche wartet noch.'}</p></div><Icon n="right" /></button>}

    <section class="card"><h2>Schritte<button class="btn sm" onClick={() => setForm('schritte')}><Icon n="edit" />Eintragen</button></h2>
      <div class="row" style={{ margin: '10px 0 13px', alignItems: 'flex-end' }}><div><p class="val" data-t="heute">{today ? num(today.steps) : '–'}</p><span class="sub">heute</span></div><div style={{ textAlign: 'right' }}><p class="val" data-t="woche">{num(ws)}</p><span class="sub">diese Woche von {num(p.stepGoal)}</span></div></div>
      <div class="bar"><i style={{ width: Math.min(100, (ws / p.stepGoal) * 100) + '%' }} /></div>
      <p class="sub" style={{ marginTop: '10px' }}>{ws >= p.stepGoal ? 'Wochenziel erreicht.' : `Noch ${num(p.stepGoal - ws)} Schritte bis zum Wochenziel`}</p></section>

    <WindowCard d={d} onEdit={() => open('fenster')} />

    <section class="card"><h2>Heute<span class="sub num">{done} von {CHECKS.length}</span></h2><div style={{ marginTop: '6px' }}>
      {CHECKS.map(([k, t]) => <button key={k} class={'check' + (checks[k] ? ' on' : '')} role="checkbox" aria-checked={!!checks[k]} onClick={() => put('day', d.today, { ...checks, [k]: !checks[k] }, 'day:' + d.today)}><i><Icon n="check" /></i>{t}</button>)}</div></section>

    <section class="card"><h2>Diese Woche</h2><div class="stats mt"><div class="stat"><b>{wk.sport}</b><span>{wk.sport === 1 ? 'Sporteinheit' : 'Sporteinheiten'}</span></div><div class="stat"><b>{wk.meals}</b><span>Mahlzeiten</span></div><div class="stat"><b>{wk.change === null ? '–' : signed(wk.change)}</b><span>kg Veränderung</span></div></div>
      <div class="list" style={{ marginTop: '10px' }}>
        <button class="li" onClick={() => go('sport')}><div class="grow"><div class="s">Letzte Sporteinheit</div><div class="t">{sport ? sport.data.art : 'Noch keine eingetragen'}</div></div>{sport && <div class="r">{sport.data.min} Min.<small>{dName(sport.day!, d.today)}</small></div>}</button>
        <button class="li" onClick={() => go('gewicht')}><div class="grow"><div class="s">Letzte Gewichtseingabe</div><div class="t">{lw ? dName(lw.day!, d.today) : 'Noch keine'}</div></div>{lw && <div class="r">{kg(lw.data.kg)} kg</div>}</button></div></section>
    <p class="quote">{WORTE[Math.abs(diffDays(p.start, d.today)) % WORTE.length]}</p>
    {form === 'gewicht' && <WeightForm d={d} onClose={() => setForm('')} />}{form === 'schritte' && <StepsForm d={d} day={d.today} onClose={() => setForm('')} />}
  </main>;
}

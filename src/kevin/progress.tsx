import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, dLong, dShort, kg, monday, num, signed, type Data, type Item, type Photo as Ph, type Week } from './calc.ts';
import { put, remove, savePhoto, uid } from './store.ts';
import { ai } from './cloud.ts';
import { aiImage, shrink } from './media.ts';
import { Field, Icon, Photo, PhotoPick, Sheet, toast, val } from './ui.tsx';

const ANSICHT = ['Vorderansicht', 'Seitenansicht', 'Rückansicht', 'Freies Foto'];
type P = Item<Ph>;

function AddPhoto({ d, onClose }: { d: Data; onClose: () => void }) {
  const [view, setView] = useState(ANSICHT[0]), [day, setDay] = useState(d.today), [fs, setFs] = useState<{ b: Blob; u: string }[]>([]), [err, setErr] = useState(''), [lock, setLock] = useState(false);
  const pick = async (f: File[]) => { for (const x of f) try { const b = await shrink(x, 2000, .88); setFs((o) => [...o, { b, u: URL.createObjectURL(b) }]); setErr(''); } catch (e) { setErr((e as Error).message); } };
  const save = async () => { if (!fs.length) return setErr('Bitte zuerst ein Foto hinzufügen.'); if (!day || day > d.today) return setErr('Das Datum darf nicht in der Zukunft liegen.'); setLock(true); for (const f of fs) { await put('photo', day, { view, photo: await savePhoto(f.b) } satisfies Ph, uid()); URL.revokeObjectURL(f.u); } onClose(); toast(fs.length > 1 ? `${fs.length} Fotos gespeichert` : 'Foto gespeichert'); };
  return <Sheet title="Fortschrittsfoto" onClose={onClose}><div class="form">
    <div class="chips">{ANSICHT.map((a) => <button key={a} class={'chip' + (a === view ? ' on' : '')} aria-pressed={a === view} onClick={() => setView(a)}>{a}</button>)}</div>
    {fs.length > 0 && <div class="grid">{fs.map((f, i) => <button class="cell" key={f.u} aria-label="Foto entfernen" onClick={() => setFs(fs.filter((_, j) => j !== i))}><img class="ph" src={f.u} alt="Vorschau" /><span class="tag" style={{ padding: 0 }}><Icon n="x" /></span></button>)}</div>}
    <PhotoPick multiple onPick={pick} /><Field label="Datum"><input class="inp" type="date" max={d.today} value={day} onInput={(e) => setDay(val(e))} /></Field>
    <p class="sub">Für gute Vergleiche: gleicher Ort, gleiches Licht, gleicher Abstand und gleiche Haltung. Aufnahmen landen nicht in deiner Fotomediathek.</p>{err && <p class="err" role="alert">{err}</p>}<button class="btn gold wide" disabled={lock} onClick={save}>Speichern</button></div></Sheet>;
}

function Full({ d, list, id, onId, onClose, onCompare }: { d: Data; list: P[]; id: string; onId: (i: string) => void; onClose: () => void; onCompare: (i: string) => void }) {
  const i = list.findIndex((x) => x.id === id), p = list[i], [busy, setBusy] = useState(false), [err, setErr] = useState(''), [info, setInfo] = useState(true), [del, setDel] = useState(false), box = useRef<HTMLDivElement>(null);
  const z = useRef({ s: 1, x: 0, y: 0 }), pt = useRef(new Map<number, { x: number; y: number }>()), g = useRef({ d: 0, s: 1, x0: 0, y0: 0, x: 0, y: 0, moved: false, tap: 0 });
  const paint = () => { const im = box.current?.querySelector('img'); if (im) im.style.transform = `translate(${z.current.x}px,${z.current.y}px) scale(${z.current.s})`; };
  useEffect(() => { z.current = { s: 1, x: 0, y: 0 }; paint(); setErr(''); setDel(false); }, [id]);
  useEffect(() => { document.body.style.overflow = 'hidden'; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft' && list[i + 1]) onId(list[i + 1].id); if (e.key === 'ArrowRight' && list[i - 1]) onId(list[i - 1].id); }; addEventListener('keydown', k); return () => { document.body.style.overflow = ''; removeEventListener('keydown', k); }; }, [id]);
  if (!p) return null;
  const two = () => { const [a, b] = [...pt.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const down = (e: PointerEvent) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); pt.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); Object.assign(g.current, { x0: e.clientX, y0: e.clientY, x: z.current.x, y: z.current.y, s: z.current.s, moved: pt.current.size > 1 }); if (pt.current.size === 2) g.current.d = two(); };
  const move = (e: PointerEvent) => { if (!pt.current.has(e.pointerId)) return; pt.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const q = g.current; if (pt.current.size === 2) { z.current.s = Math.max(1, Math.min(6, (q.s * two()) / q.d)); q.moved = true; } else { const dx = e.clientX - q.x0, dy = e.clientY - q.y0; if (Math.hypot(dx, dy) > 8) q.moved = true; if (z.current.s > 1) { const mx = innerWidth * (z.current.s - 1) / 2, my = innerHeight * (z.current.s - 1) / 2; z.current.x = Math.max(-mx, Math.min(mx, q.x + dx)); z.current.y = Math.max(-my, Math.min(my, q.y + dy)); } } paint(); };
  const up = (e: PointerEvent) => { const n = pt.current.size; pt.current.delete(e.pointerId); const q = g.current; if (z.current.s <= 1.02) { z.current = { s: 1, x: 0, y: 0 }; paint(); }
    if (n === 2) { const r = [...pt.current.values()][0]; Object.assign(q, { x0: r.x, y0: r.y, x: z.current.x, y: z.current.y, moved: true }); return; }
    const dx = e.clientX - q.x0; if (z.current.s === 1 && q.moved && Math.abs(dx) > 60) { const t = list[i + (dx < 0 ? -1 : 1)]; if (t) onId(t.id); return; }
    if (!q.moved) { if (e.timeStamp - q.tap < 300) { z.current = z.current.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }; paint(); q.tap = 0; } else { q.tap = e.timeStamp; setInfo((v) => !v); } } };
  const look = async () => { setBusy(true); setErr(''); try { const r = await ai<{ text: string }>('koerper', { bild: await aiImage(p.data.photo), ansicht: p.data.view }); await put('photo', p.day, { ...p.data, text: r.text }, p.id); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <div class="full" role="dialog" aria-modal="true" aria-label="Foto" ref={box}><div style={{ position: 'absolute', inset: 0 }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => pt.current.delete(e.pointerId)}><Photo id={p.data.photo} /></div>
    <div class="bar2"><button class="icon" aria-label="Schließen" onClick={onClose}><Icon n="x" /></button><div style={{ textAlign: 'center' }}><b>{dLong(p.day!)}</b><div class="sub">{p.data.view}</div></div><button class="icon" aria-label="Foto löschen" onClick={() => setDel(!del)}><Icon n="trash" /></button></div>
    {(info || del) && <div class="bot">{del ? <div class="two"><button class="btn" onClick={() => setDel(false)}>Behalten</button><button class="btn red" onClick={async () => { for (const c of d.of<{ a: string; b: string }>('compare')) if (c.data.a === p.id || c.data.b === p.id) await remove(c.id); await remove(p.id); onClose(); toast('Foto gelöscht'); }}>Endgültig löschen</button></div> : <>{p.data.text && <p style={{ fontSize: '15px' }}>{p.data.text}</p>}{err && <p class="err" role="alert">{err}</p>}<div class="two"><button class="btn" disabled={busy} onClick={look}>{busy && <span class="spin" />}{busy ? 'Wird angesehen' : 'KI-Einschätzung'}</button><button class="btn" onClick={() => onCompare(p.id)}>Vergleichen</button></div></>}</div>}</div>;
}

function Compare({ d, a, b, onClose, onOpen }: { d: Data; a: P; b: P; onClose: () => void; onOpen: (id: string) => void }) {
  const [A, B] = a.day! <= b.day! ? [a, b] : [b, a], key = 'cmp:' + [A.id, B.id].map((x) => x.slice(0, 32)).join(':'), c = d.get<{ text: string }>(key), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const w = (day: string) => d.weights.filter((x) => x.day! <= day).at(-1)?.data.kg;
  const go = async () => { setBusy(true); setErr(''); try { const r = await ai<{ text: string }>('vergleich', { bildA: await aiImage(A.data.photo), bildB: await aiImage(B.data.photo), datumA: dLong(A.day!), datumB: dLong(B.day!) }); await put('compare', B.day, { a: A.id, b: B.id, text: r.text }, key); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <Sheet title="Vorher und nachher" onClose={onClose}><div class="form"><div class="vs">{[A, B].map((x) => <figure key={x.id}><button class="box" style={{ width: '100%', display: 'block' }} aria-label="Vergrößern" onClick={() => onOpen(x.id)}><Photo id={x.data.photo} alt={`Foto vom ${dLong(x.day!)}`} /></button><figcaption>{dLong(x.day!)}<div class="sub" style={{ fontWeight: 400 }}>{w(x.day!) ? kg(w(x.day!)!) + ' kg' : x.data.view}</div></figcaption></figure>)}</div>
    {A.data.view !== B.data.view && <p class="sub">Die Fotos zeigen verschiedene Ansichten. Gleiche Ansichten lassen sich besser vergleichen.</p>}{c && <p class="note">{c.text}</p>}{err && <p class="note plain" role="alert">{err}</p>}<button class={'btn wide' + (c ? '' : ' gold')} disabled={busy} onClick={go}>{busy && <span class="spin" />}{busy ? 'Bilder werden verglichen' : c ? 'Neu bewerten' : 'KI-Vergleich starten'}</button><p class="sub">Licht, Perspektive und Haltung verändern den Eindruck stark. Die KI nennt keine Körperfettwerte.</p></div></Sheet>;
}

function Gallery({ d }: { d: Data }) {
  const [add, setAdd] = useState(false), [f, setF] = useState(''), [date, setDate] = useState(''), [full, setFull] = useState<string | null>(null), [sel, setSel] = useState<string[] | null>(null), [cmp, setCmp] = useState<[string, string] | null>(null);
  const all = d.of<Ph>('photo').reverse() as P[], list = all.filter((p) => (!f || p.data.view === f) && (!date || p.day === date)), months = [...new Set(list.map((p) => p.day!.slice(0, 7)))], by = (id: string) => all.find((p) => p.id === id);
  const tap = (id: string) => { if (!sel) return setFull(id); const n = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-2); setSel(n); if (n.length === 2) { setCmp(n as [string, string]); setSel(null); } };
  return <><div class="two"><button class="btn gold" onClick={() => setAdd(true)}><Icon n="cam" />Foto</button><button class="btn" style={{ background: 'var(--card)' }} disabled={all.length < 2} onClick={() => setSel(sel ? null : [])}>{sel ? 'Abbrechen' : 'Vergleichen'}</button></div>
    {sel && <p class="note">{sel.length ? 'Jetzt das zweite Foto antippen.' : 'Tippe zwei Fotos an.'}</p>}
    {all.length > 0 && <><div class="chips" style={{ flexWrap: 'nowrap', overflowX: 'auto', margin: '0 -16px', padding: '0 16px', scrollbarWidth: 'none' }}>{['', ...ANSICHT].map((a) => <button key={a} class={'chip' + (a === f ? ' on' : '')} style={{ whiteSpace: 'nowrap' }} aria-pressed={a === f} onClick={() => setF(a)}>{a || 'Alle'}</button>)}</div>
      <div class="row"><label class="f grow"><span>Nach Datum</span><input class="inp" type="date" max={d.today} value={date} onInput={(e) => setDate(val(e))} /></label>{date && <button class="btn sm" style={{ alignSelf: 'flex-end', minHeight: '52px' }} onClick={() => setDate('')}>Alle Tage</button>}</div></>}
    {months.map((m) => <section key={m}><div class="h2" style={{ padding: '8px 2px 10px' }}>{new Date(m + '-15').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</div><div class="grid">{list.filter((p) => p.day!.startsWith(m)).map((p) => <button class={'cell' + (sel?.includes(p.id) ? ' sel' : '')} key={p.id} onClick={() => tap(p.id)} aria-label={`${p.data.view} vom ${dLong(p.day!)}`}><Photo id={p.data.photo} /><span>{dShort(p.day!)} · {p.data.view.replace('ansicht', '').replace('Freies ', '')}</span>{sel?.includes(p.id) && <span class="tag" style={{ padding: 0, background: 'var(--gold)' }}>1</span>}</button>)}</div></section>)}
    {!all.length && <section class="card"><p class="h2">Dein erstes Foto</p><p class="sub" style={{ marginTop: '6px' }}>Mach heute ein Foto von vorne, von der Seite und von hinten. In ein paar Wochen siehst du den Unterschied.</p></section>}{all.length > 0 && !list.length && <p class="empty">Keine Fotos für diese Auswahl.</p>}
    {add && <AddPhoto d={d} onClose={() => setAdd(false)} />}{cmp && by(cmp[0]) && by(cmp[1]) && <Compare d={d} a={by(cmp[0])!} b={by(cmp[1])!} onClose={() => setCmp(null)} onOpen={setFull} />}{full && <Full d={d} list={list.some((p) => p.id === full) ? list : all} id={full} onId={setFull} onClose={() => setFull(null)} onCompare={(id) => { setFull(null); setSel([id]); scrollTo({ top: 0 }); }} />}</>;
}

const z = (v: number | null, f: (n: number) => string = num) => (v === null ? '–' : f(v));
const rows = (w: Week): [string, string][] => [['Gewicht am Anfang', w.from === null ? '–' : kg(w.from) + ' kg'], ['Gewicht am Ende', w.to === null ? '–' : kg(w.to) + ' kg'], ['Veränderung', w.change === null ? '–' : signed(w.change) + ' kg'], ['Schritte', z(w.steps)], ['Schrittziel', w.stepsOk === null ? '–' : w.stepsOk ? 'erreicht' : `${Math.round((w.steps! / w.stepGoal) * 100)} %`], ['Sporteinheiten', w.sport ? `${w.sport} · ${w.sportMin} Min.` : '0'], ['Mahlzeiten', String(w.meals)], ['Essensfenster eingehalten', w.windowOk === null ? '–' : `${w.windowOk} von ${w.windowDays} Tagen`], ['Neue Fotos', String(w.photos)]];

function WeekView({ d, mo, onClose }: { d: Data; mo: string; onClose: () => void }) {
  const w = d.week(mo), s = d.get<{ text?: string; snap: Week }>('week:' + mo), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [cmp, setCmp] = useState(''), o = cmp ? d.week(cmp) : null;
  const running = addDays(mo, 6) > d.today, changed = !!s?.text && JSON.stringify(s.snap) !== JSON.stringify(w);
  // Rückblick ab Sonntag automatisch festhalten
  useEffect(() => { if (!running && !w.empty && !s) void put('week', mo, { snap: w }, 'week:' + mo); }, [mo]);
  const go = async () => { setBusy(true); setErr(''); try { const { text } = await ai<{ text: string }>('woche', { daten: { ...w, zielgewicht: d.profile.goalKg, mahlzeiten_pro_tag_geplant: d.profile.meals } }); await put('week', mo, { snap: w, text }, 'week:' + mo); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const others = d.weeks.filter((x) => x !== mo && !d.week(x).empty), b = o && rows(o);
  return <Sheet title={`${dShort(mo)} – ${dShort(addDays(mo, 6))}`} onClose={onClose}><div class="form">
    {running && <p class="sub">Die Woche läuft noch. Der Rückblick ist am Sonntag komplett.</p>}{w.empty ? <p class="note plain">Für diese Woche gibt es keine Einträge. Deshalb gibt es auch nichts auszuwerten.</p> : <>
      {s?.text && <p class="note">{s.text}</p>}{err && <p class="note plain" role="alert">{err}</p>}{!running && <button class={'btn wide' + (s?.text ? '' : ' gold')} disabled={busy} onClick={go}>{busy && <span class="spin" />}{busy ? 'Woche wird ausgewertet' : s?.text ? 'Neu bewerten' : 'Woche von der KI bewerten lassen'}</button>}{changed && <p class="sub">Seit der Bewertung haben sich Einträge geändert.</p>}
      {o && <div class="row sub" style={{ marginBottom: '-8px' }}><span /><span>{dShort(cmp)} | <b style={{ color: 'var(--ink)' }}>{dShort(mo)}</b></span></div>}
      <div class="list">{rows(w).map(([l, v], i) => <div class="li" key={l} style={{ padding: '9px 0', minHeight: '46px' }}><span class="sub grow" style={{ fontSize: '15px' }}>{l}</span>{b && <span class="num sub">{b[i][1]}</span>}<b class="num" data-t={'w' + i}>{v}</b></div>)}</div>
      {others.length > 0 && <Field label="Mit einer anderen Woche vergleichen"><select class="inp" value={cmp} onChange={(e) => setCmp(val(e))}><option value="">Woche auswählen</option>{others.map((x) => <option key={x} value={x}>{dShort(x)} – {dShort(addDays(x, 6))}</option>)}</select></Field>}</>}</div></Sheet>;
}

function Weeks({ d, onOpen }: { d: Data; onOpen: (m: string) => void }) {
  const now = monday(d.today);
  return <section class="card"><h2>Wochenrückblicke</h2><p class="sub" style={{ marginTop: '5px' }}>Jeden Sonntag ist deine Zusammenfassung da.</p><div class="list mt">{d.weeks.map((m) => { const w = d.week(m); return <button class="li" key={m} onClick={() => onOpen(m)}><div class="grow"><div class="t">{m === now ? 'Diese Woche' : `${dShort(m)} – ${dShort(addDays(m, 6))}`}</div><div class="s">{w.empty ? 'Keine Einträge' : `${w.steps === null ? 'keine' : num(w.steps)} Schritte · ${w.sport}× Sport`}</div></div><div class="r">{w.change === null ? '–' : signed(w.change)}<small>kg</small></div><Icon n="right" /></button>; })}</div></section>;
}
function Stones({ d }: { d: Data }) {
  const cur = Math.min(...d.weights.map((w) => w.data.kg), Infinity);
  return <section class="card"><h2>Meilensteine</h2><div class="list mt">{d.profile.milestones.map((m) => { const hit = d.weights.find((w) => w.data.kg <= m); return <div class={'check' + (cur <= m ? ' on' : '')} key={m} style={{ cursor: 'default' }}><i><Icon n="check" /></i><span class="grow num" style={{ fontWeight: 650 }}>{m.toLocaleString('de-DE')} kg</span><span class="sub">{hit ? dLong(hit.day!) : 'offen'}</span></div>; })}</div></section>;
}

export function Progress({ d, arg }: { d: Data; arg?: { week?: string } }) {
  const [tab, setTab] = useState(arg?.week ? 'wochen' : 'fotos'), [wk, setWk] = useState<string | null>(arg?.week ?? null);
  return <main class="page"><header class="top"><h1>Fortschritt</h1></header><div class="seg">{[['fotos', 'Fotos'], ['wochen', 'Wochen'], ['ziele', 'Meilensteine']].map(([k, t]) => <button key={k} class={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === 'fotos' ? <Gallery d={d} /> : tab === 'wochen' ? <Weeks d={d} onOpen={setWk} /> : <Stones d={d} />}{wk && <WeekView key={wk} d={d} mo={wk} onClose={() => setWk(null)} />}</main>;
}

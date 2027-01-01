import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, dName, hm, inWindow, num, type Data, type Food as F, type Meal } from './calc.ts';
import { data, dropPhoto, put, remove, savePhoto, uid } from './store.ts';
import { ai } from './cloud.ts';
import { aiImage, base64, Recorder, shrink } from './media.ts';
import { Delete, Field, Icon, Photo, PhotoPick, Sheet, toast, val } from './ui.tsx';
import { WindowCard } from './dash.tsx';

const busy = new Set<string>();
/** Foto + Beschreibung gemeinsam auswerten. Der Eintrag ist vorher schon gespeichert. */
export async function analyse(id: string) {
  const it = () => data().items.find((i) => i.id === id && !i.deleted), m = it()?.data as Meal | undefined; if (!m || busy.has(id)) return;
  busy.add(id);
  let add: Partial<Meal>;
  try {
    const r = await ai<F & { erkannt: boolean }>('mahlzeit', { text: m.text, ...(m.photo ? { bild: await aiImage(m.photo) } : {}) });
    if (!r.erkannt) throw new Error('Darauf war kein Essen zu erkennen. Ergänze eine Beschreibung oder trag die Werte selbst ein.');
    const { erkannt: _, ...result } = r; add = { result, error: undefined };
  } catch (e) { add = { error: (e as Error).message }; }
  busy.delete(id);
  const now = it(); if (now) await put('meal', now.day, { ...now.data, ...add }, id);   // zwischenzeitliche Änderungen bleiben erhalten
}

function Mic({ onText }: { onText: (t: string) => void }) {
  const rec = useRef<Recorder | null>(null), [st, setSt] = useState<'aus' | 'an' | 'denkt'>('aus'), [sec, setSec] = useState(0), [err, setErr] = useState('');
  useEffect(() => { if (st !== 'an') return; const h = setInterval(() => setSec((s) => s + 1), 1000); return () => clearInterval(h); }, [st]);
  useEffect(() => { if (sec >= 90 && st === 'an') void stop(); }, [sec]);
  useEffect(() => () => { void rec.current?.stop(); }, []);
  const start = async () => { setErr(''); setSec(0); rec.current = new Recorder(); try { await rec.current.start(); setSt('an'); } catch (e) { rec.current = null; setErr((e as Error).message); } };
  const stop = async () => {
    const r = rec.current; if (!r) return; rec.current = null; setSt('denkt'); const b = await r.stop();
    try { if (b.size < 800) throw new Error('Die Aufnahme war zu kurz.'); const { text } = await ai<{ text: string }>('sprache', { audio: await base64(b), typ: b.type.split(';')[0] }); if (!text) throw new Error('Es war nichts zu verstehen. Versuch es nochmal.'); onText(text); }
    catch (e) { setErr((e as Error).message + ' Du kannst auch ins Textfeld tippen und das Mikrofon der iPhone-Tastatur benutzen.'); }
    setSt('aus');
  };
  return <div><button type="button" class={'btn wide' + (st === 'an' ? ' rec' : '')} disabled={st === 'denkt'} onClick={st === 'an' ? stop : start}>{st === 'denkt' ? <span class="spin" /> : <Icon n={st === 'an' ? 'stop' : 'mic'} />}{st === 'an' ? `Fertig · ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : st === 'denkt' ? 'Wird in Text umgewandelt' : 'Beschreibung einsprechen'}</button>{err && <p class="err mt" role="alert">{err}</p>}</div>;
}

function MealForm({ d, id, onClose, onSaved }: { d: Data; id?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const old = id ? d.items.find((i) => i.id === id) : undefined, o = old?.data as Meal | undefined;
  const [day, setDay] = useState(old?.day ?? d.foodDay), [time, setTime] = useState(o?.time ?? hm(d.now)), [text, setText] = useState(o?.text ?? ''), [err, setErr] = useState(''), [lock, setLock] = useState(false);
  const [file, setFile] = useState<Blob | null>(null), [prev, setPrev] = useState(''), [photo, setPhoto] = useState(o?.photo);
  useEffect(() => () => { if (prev) URL.revokeObjectURL(prev); }, [prev]);
  const pick = async ([f]: File[]) => { try { const b = await shrink(f); setFile(b); setPrev(URL.createObjectURL(b)); setErr(''); } catch (e) { setErr((e as Error).message); } };
  const save = async (ki: boolean) => {
    if (!file && !photo && !text.trim()) return setErr('Bitte ein Foto oder eine kurze Beschreibung hinzufügen.'); if (!day || day > d.today) return setErr('Das Datum darf nicht in der Zukunft liegen.'); if (!time) return setErr('Bitte eine Uhrzeit angeben.');
    setLock(true); const key = id ?? uid(); let ph = photo; if (file) ph = await savePhoto(file); if (o?.photo && o.photo !== ph) await dropPhoto(o.photo);
    await put('meal', day, { time, text: text.trim(), ...(ph ? { photo: ph } : {}), ...(o?.result ? { result: o.result } : {}) } satisfies Meal, key);
    if (ki) void analyse(key); onClose(); onSaved(key);
  };
  return <Sheet title={old ? 'Mahlzeit ändern' : 'Mahlzeit eintragen'} onClose={onClose}><div class="form">
    {(prev || photo) ? <><div style={{ borderRadius: '18px', overflow: 'hidden' }}>{prev ? <img class="meal-img" src={prev} alt="Vorschau" /> : <Photo id={photo!} class="meal-img" />}</div><button type="button" class="btn" onClick={() => { setFile(null); setPrev(''); setPhoto(undefined); }}>Anderes Foto</button></> : <PhotoPick onPick={pick} />}
    <Mic onText={(t) => setText((x) => (x ? x.trim() + ' ' : '') + t)} />
    <Field label="Beschreibung"><textarea class="inp" name="text" maxLength={1500} rows={3} placeholder="Ungefähr 200 g Hähnchen, dazu Reis und Gemüse" value={text} onInput={(e) => { setText(val(e)); setErr(''); }} /></Field>
    <div class="two"><Field label="Uhrzeit"><input class="inp" type="time" value={time} onInput={(e) => setTime(val(e))} /></Field><Field label="Tag"><input class="inp" type="date" max={d.today} value={day} onInput={(e) => setDay(val(e))} /></Field></div>
    {err && <p class="err" role="alert">{err}</p>}<button class="btn gold wide" disabled={lock} onClick={() => save(true)}>Speichern und auswerten</button><button class="btn wide" disabled={lock} onClick={() => save(false)}>Nur speichern</button></div></Sheet>;
}

const FELDER: [keyof F & ('kcal' | 'protein' | 'kohlenhydrate' | 'fett'), string][] = [['kcal', 'Kalorien (kcal)'], ['protein', 'Protein (g)'], ['kohlenhydrate', 'Kohlenhydrate (g)'], ['fett', 'Fett (g)']];
function MealView({ d, id, onClose, onEdit }: { d: Data; id: string; onClose: () => void; onEdit: () => void }) {
  const it = d.items.find((i) => i.id === id && !i.deleted), m = it?.data as Meal | undefined, r = m?.result, [hand, setHand] = useState(false), [v, setV] = useState<Record<string, string>>({}), [, tick] = useState(0);
  if (!it || !m) return null;
  const go = () => { const p = analyse(id); tick((n) => n + 1); void p.then(() => tick((n) => n + 1)); };
  const saveHand = async (e: Event) => { e.preventDefault(); const n = (k: string) => Math.max(0, Math.round(Number((v[k] ?? '0').replace(',', '.')) || 0)); await put('meal', it.day, { ...m, error: undefined, result: { titel: r?.titel || m.text.slice(0, 40) || 'Mahlzeit', lebensmittel: r?.lebensmittel ?? [], kcal: n('kcal'), protein: n('protein'), kohlenhydrate: n('kohlenhydrate'), fett: n('fett'), manuell: true } }, id); setHand(false); toast('Werte gespeichert'); };
  return <Sheet title={r?.titel || 'Mahlzeit'} onClose={onClose}><div class="form">
    {m.photo && <div style={{ borderRadius: '18px', overflow: 'hidden' }}><Photo id={m.photo} class="meal-img" alt="Foto der Mahlzeit" /></div>}<p class="sub">{dName(it.day!, d.today)}, {m.time} Uhr{m.text && <><br /><span style={{ color: 'var(--ink)' }}>„{m.text}“</span></>}</p>
    {busy.has(id) ? <div class="note row" style={{ justifyContent: 'flex-start' }}><span class="spin" />Deine Mahlzeit wird ausgewertet. Das dauert einen Moment.</div> : <>
      {r && !hand && <><div><p class="val" style={{ fontSize: '40px' }} data-t="kcal">{num(r.kcal)}<small>kcal {r.manuell ? '' : 'geschätzt'}</small></p></div><div class="macros"><div><b>{num(r.protein)} g</b><span>Protein</span></div><div><b>{num(r.kohlenhydrate)} g</b><span>Kohlenhydrate</span></div><div><b>{num(r.fett)} g</b><span>Fett</span></div></div>
        {r.meinung && <p class="note">{r.meinung}</p>}{r.lebensmittel.length > 0 && <div class="list">{r.lebensmittel.map((l, i) => <div class="li" key={i} style={{ padding: '9px 0', minHeight: '44px' }}><div class="grow">{l.name}</div><span class="sub">{l.menge}</span></div>)}</div>}{!r.manuell && <p class="sub">Alle Werte sind Schätzungen der KI{r.sicherheit ? `, Sicherheit: ${r.sicherheit}` : ''}.</p>}</>}
      {m.error && <p class="note plain" role="alert">{m.error}</p>}
      {hand ? <form class="form" onSubmit={saveHand}><div class="two">{FELDER.map(([k, l]) => <Field key={k} label={l}><input class="inp" name={k} inputMode="decimal" value={v[k] ?? ''} placeholder="0" onInput={(e) => setV({ ...v, [k]: val(e) })} /></Field>)}</div><button class="btn gold wide">Werte speichern</button></form>
        : <div class="two"><button class={'btn' + (r ? '' : ' gold')} onClick={go}>{r ? 'Neu auswerten' : 'Auswerten'}</button><button class="btn" onClick={() => { setV(Object.fromEntries(FELDER.map(([k]) => [k, r ? String(Math.round(r[k])) : '']))); setHand(true); }}>Selbst eintragen</button></div>}</>}
    <button class="btn wide" onClick={onEdit}><Icon n="edit" />Foto, Text oder Zeit ändern</button><Delete what="Mahlzeit" onYes={async () => { await remove(id); onClose(); toast('Gelöscht'); }} /></div></Sheet>;
}

export function Food({ d, open }: { d: Data; open: (s: string) => void }) {
  const [day, setDay] = useState(d.foodDay), [form, setForm] = useState<string | null>(null), [view, setView] = useState<string | null>(null);
  const list = d.meals(day), t = d.totals(day), w = d.window(day), isNow = day === d.foodDay, older = [...new Set(d.of<Meal>('meal').map((m) => m.day!))].reverse().filter((x) => x !== day).slice(0, 14);
  return <main class="page"><header class="top"><h1>Essen</h1><button class="icon gold" aria-label="Mahlzeit eintragen" onClick={() => setForm('')}><Icon n="plus" /></button></header>
    <WindowCard d={d} onEdit={() => open('fenster')} />
    <section class="card"><div class="row"><button class="icon" style={{ background: 'var(--card2)' }} aria-label="Tag zurück" onClick={() => setDay(addDays(day, -1))}><Icon n="left" /></button><div class="h2">{dName(day, d.today)}</div><button class="icon" style={{ background: 'var(--card2)', opacity: isNow || day >= d.today ? .3 : 1 }} disabled={isNow || day >= d.today} aria-label="Tag vor" onClick={() => setDay(addDays(day, 1))}><Icon n="right" /></button></div>
      <div class="row mt" style={{ alignItems: 'flex-end' }}><p class="val" data-t="tageskcal">{t.rated ? num(t.kcal) : '–'}<small>kcal geschätzt</small></p><span class="sub">{t.count} {t.count === 1 ? 'Mahlzeit' : 'Mahlzeiten'}</span></div>
      <div class="macros mt"><div><b>{t.rated ? num(t.protein) + ' g' : '–'}</b><span>Protein</span></div><div><b>{t.rated ? num(t.kohlenhydrate) + ' g' : '–'}</b><span>Kohlenhydrate</span></div><div><b>{t.rated ? num(t.fett) + ' g' : '–'}</b><span>Fett</span></div></div>
      {t.count > t.rated && <p class="sub" style={{ marginTop: '10px' }}>{t.count - t.rated} {t.count - t.rated === 1 ? 'Mahlzeit ist' : 'Mahlzeiten sind'} noch nicht ausgewertet und hier nicht enthalten.</p>}
      <div class="list mt">{list.map((m) => <button class="li" key={m.id} onClick={() => setView(m.id)}><span class="thumb">{m.data.photo ? <Photo id={m.data.photo} /> : <Icon n="food" />}</span><div class="grow"><div class="t">{m.data.result?.titel || m.data.text || 'Mahlzeit'}</div><div class="s">{m.data.time} Uhr{inWindow(m.data.time, w) ? '' : ' · außerhalb des Fensters'}</div></div><div class="r">{busy.has(m.id) ? <span class="spin" style={{ display: 'block' }} /> : m.data.result ? <>{num(m.data.result.kcal)}<small>kcal</small></> : <small>offen</small>}</div></button>)}{!list.length && <p class="empty">{isNow ? 'Noch nichts eingetragen.' : 'An diesem Tag wurde nichts eingetragen.'}</p>}</div>
      <button class="btn gold wide mt" onClick={() => setForm('')}><Icon n="cam" />Mahlzeit eintragen</button></section>
    {older.length > 0 && <section class="card"><h2>Frühere Tage</h2><div class="list mt">{older.map((x) => { const y = d.totals(x); return <button class="li" key={x} onClick={() => { setDay(x); scrollTo({ top: 0, behavior: 'smooth' }); }}><div class="grow"><div class="t">{dName(x, d.today)}</div><div class="s">{y.count} {y.count === 1 ? 'Mahlzeit' : 'Mahlzeiten'}{y.rated ? ` · ${num(y.protein)} g Protein` : ''}</div></div><div class="r">{y.rated ? num(y.kcal) : '–'}<small>kcal</small></div></button>; })}</div></section>}
    {form !== null && <MealForm d={d} id={form || undefined} onClose={() => setForm(null)} onSaved={(k) => { const i = data().items.find((x) => x.id === k); if (i?.day) setDay(i.day); setView(k); }} />}{view && form === null && <MealView d={d} id={view} onClose={() => setView(null)} onEdit={() => setForm(view)} />}</main>;
}

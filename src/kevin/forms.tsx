import { useEffect, useState } from 'preact/hooks';
import { addDays, kg, parseNum, type Data, type Sport, type Win } from './calc.ts';
import { dropPhoto, put, remove, savePhoto, uid } from './store.ts';
import { shrink } from './media.ts';
import { Delete, Field, Photo, PhotoPick, Sheet, toast, val } from './ui.tsx';

/** Neue Meilensteine merken, damit jeder nur einmal gefeiert wird. */
let party: (kg: number, last: boolean) => void = () => {};
export function Party() {
  const [m, set] = useState<{ kg: number; last: boolean } | null>(null);
  useEffect(() => { party = (kg, last) => set({ kg, last }); }, []);
  if (!m) return null;
  return <div class="party" role="dialog" aria-modal="true" aria-label="Meilenstein erreicht" onClick={() => set(null)}><div class="ring"><div><b>{m.kg.toLocaleString('de-DE')}</b><span class="sub">kg</span></div></div>
    <h2>{m.last ? 'Ziel erreicht.' : 'Meilenstein erreicht'}</h2><p class="sub">{m.last ? 'Genau dafür hast du angefangen.' : 'Das hast du dir erarbeitet. Weiter geht’s.'}</p><button class="btn gold mt" autoFocus onClick={() => set(null)}>Weiter</button></div>;
}
async function checkMilestones(d: Data, w: number, day: string) {
  const neu = d.profile.milestones.filter((m) => w <= m && !d.get('ms:' + m)); if (!neu.length) return false;
  for (const m of neu) await put('ms', day, { kg: m }, 'ms:' + m);
  const low = Math.min(...neu); party(low, low <= d.profile.goalKg); return true;
}

export function WeightForm({ d, id, onClose }: { d: Data; id?: string; onClose: () => void }) {
  const old = id ? d.items.find((i) => i.id === id) : undefined;
  const [v, setV] = useState(old ? kg(old.data.kg) : ''), [day, setDay] = useState(old?.day ?? d.today), [err, setErr] = useState('');
  const same = d.get<{ kg: number }>('weight:' + day), clash = same && 'weight:' + day !== id;
  const save = async (e: Event) => {
    e.preventDefault(); const n = parseNum(v);
    if (n === null || n < 35 || n > 300) return setErr('Bitte ein Gewicht wie 90,4 eingeben.');
    if (!day || day > d.today) return setErr('Das Datum darf nicht in der Zukunft liegen.');
    if (id && id !== 'weight:' + day) await remove(id);
    await put('weight', day, { kg: Math.round(n * 10) / 10 }, 'weight:' + day); onClose(); if (!(await checkMilestones(d, n, day))) toast('Gespeichert');
  };
  return <Sheet title={old ? 'Gewicht ändern' : 'Gewicht eintragen'} onClose={onClose}><form class="form" onSubmit={save} noValidate>
    <Field label="Gewicht in kg"><input class="inp huge" name="kg" inputMode="decimal" autocomplete="off" autoFocus placeholder={d.current ? kg(d.current) : '0,0'} value={v} onInput={(e) => { setV(val(e)); setErr(''); }} /></Field>
    <Field label="Datum"><input class="inp" type="date" max={d.today} value={day} onInput={(e) => setDay(val(e))} /></Field>
    {clash && <p class="sub">An diesem Tag stehen schon {kg(same!.kg)} kg. Der Eintrag wird ersetzt.</p>}{err && <p class="err" role="alert">{err}</p>}
    <button class="btn gold wide">Speichern</button>{old && <Delete what="Eintrag" onYes={async () => { await remove(id!); onClose(); toast('Gelöscht'); }} />}</form></Sheet>;
}

export function StepsForm({ d, day: first, onClose }: { d: Data; day: string; onClose: () => void }) {
  const [day, setDay] = useState(first), cur = d.steps(day), [v, setV] = useState(cur ? String(cur.steps) : ''), [err, setErr] = useState('');
  const pick = (x: string) => { setDay(x); const s = d.steps(x); setV(s ? String(s.steps) : ''); setErr(''); };
  const save = async (e: Event) => {
    e.preventDefault(); const n = Number(v.replace(/[.\s]/g, ''));
    if (!v.trim() || !Number.isInteger(n) || n < 0 || n > 200000) return setErr('Bitte eine ganze Zahl eingeben, zum Beispiel 8432.');
    if (!day || day > d.today) return setErr('Das Datum darf nicht in der Zukunft liegen.');
    await put('steps', day, { steps: n, source: 'manuell' }, 'steps:' + day); onClose(); toast('Schritte gespeichert');
  };
  return <Sheet title="Schritte eintragen" onClose={onClose}><form class="form" onSubmit={save} noValidate>
    <Field label="Schritte an diesem Tag (gesamt)"><input class="inp huge" name="schritte" inputMode="numeric" autocomplete="off" autoFocus placeholder="0" value={v} onInput={(e) => { setV(val(e)); setErr(''); }} /></Field>
    <Field label="Datum"><input class="inp" type="date" max={d.today} value={day} onInput={(e) => pick(val(e))} /></Field>
    <p class="sub">{cur?.source === 'health' ? 'Dieser Wert kam aus Apple Health. Der nächste Abgleich überschreibt deine Änderung.' : 'Die Zahl findest du in der Health-App unter „Schritte“.'}</p>{err && <p class="err" role="alert">{err}</p>}
    <button class="btn gold wide">Speichern</button>{cur && <Delete what="Eintrag" onYes={async () => { await remove('steps:' + day); onClose(); toast('Gelöscht'); }} />}</form></Sheet>;
}

const ARTEN = ['Krafttraining', 'Laufen', 'Spaziergang', 'Radfahren', 'Schwimmen', 'Fußball', 'Cardio', 'Dehnen'];
export function SportForm({ d, id, onClose }: { d: Data; id?: string; onClose: () => void }) {
  const old = id ? d.items.find((i) => i.id === id) : undefined, o = old?.data as Sport | undefined;
  const [art, setArt] = useState(o?.art ?? ''), [min, setMin] = useState(o ? String(o.min) : ''), [note, setNote] = useState(o?.note ?? ''), [day, setDay] = useState(old?.day ?? d.today), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [file, setFile] = useState<Blob | null>(null), [prev, setPrev] = useState(''), [photo, setPhoto] = useState(o?.photo);
  useEffect(() => () => { if (prev) URL.revokeObjectURL(prev); }, [prev]);
  const pick = async ([f]: File[]) => { try { const b = await shrink(f); setFile(b); setPrev(URL.createObjectURL(b)); setErr(''); } catch (e) { setErr((e as Error).message); } };
  const save = async (e: Event) => {
    e.preventDefault(); const n = Number(min);
    if (!art.trim()) return setErr('Bitte eine Sportart wählen oder eintippen.'); if (!Number.isInteger(n) || n < 1 || n > 1440) return setErr('Bitte die Dauer in Minuten eingeben.');
    if (!day || day > d.today) return setErr('Das Datum darf nicht in der Zukunft liegen.');
    setBusy(true); let ph = photo; if (file) ph = await savePhoto(file); if (o?.photo && o.photo !== ph) await dropPhoto(o.photo);
    await put('sport', day, { art: art.trim(), min: n, ...(note.trim() ? { note: note.trim() } : {}), ...(ph ? { photo: ph } : {}) }, id ?? uid()); onClose(); toast('Einheit gespeichert');
  };
  return <Sheet title={old ? 'Einheit ändern' : 'Sport eintragen'} onClose={onClose}><form class="form" onSubmit={save} noValidate>
    <div class="chips">{ARTEN.map((a) => <button type="button" key={a} class={'chip' + (art === a ? ' on' : '')} aria-pressed={art === a} onClick={() => { setArt(a); setErr(''); }}>{a}</button>)}</div>
    <Field label="Sportart"><input class="inp" name="art" maxLength={60} placeholder="Oder selbst eintippen" value={art} onInput={(e) => setArt(val(e))} /></Field>
    <div class="two"><Field label="Dauer in Minuten"><input class="inp" name="min" inputMode="numeric" placeholder="45" value={min} onInput={(e) => setMin(val(e))} /></Field><Field label="Datum"><input class="inp" type="date" max={d.today} value={day} onInput={(e) => setDay(val(e))} /></Field></div>
    <Field label="Notiz (optional)"><textarea class="inp" maxLength={500} rows={2} value={note} onInput={(e) => setNote(val(e))} /></Field>
    {(prev || photo) && <div style={{ borderRadius: '18px', overflow: 'hidden', maxHeight: '260px' }}>{prev ? <img class="meal-img" src={prev} alt="Vorschau" /> : <Photo id={photo!} class="meal-img" />}</div>}
    {(prev || photo) ? <button type="button" class="btn" onClick={() => { setFile(null); setPrev(''); setPhoto(undefined); }}>Foto entfernen</button> : <PhotoPick onPick={pick} />}
    {err && <p class="err" role="alert">{err}</p>}<button class="btn gold wide" disabled={busy}>Speichern</button>{old && <Delete what="Einheit" onYes={async () => { await remove(id!); onClose(); toast('Gelöscht'); }} />}</form></Sheet>;
}

export function WindowForm({ d, onClose }: { d: Data; onClose: () => void }) {
  const day = d.windowNow().day, w = d.window(day), [from, setFrom] = useState(w.from), [to, setTo] = useState(w.to), [n, setN] = useState(1), [err, setErr] = useState('');
  const custom = !!d.get<Win>('window:' + day);
  const save = async (e: Event) => { e.preventDefault(); if (!from || !to || from === to) return setErr('Bitte Anfang und Ende angeben.'); for (let i = 0; i < n; i++) { const x = addDays(day, i); await put('window', x, { from, to }, 'window:' + x); } onClose(); toast('Essensfenster verschoben'); };
  return <Sheet title="Essensfenster verschieben" onClose={onClose}><form class="form" onSubmit={save}>
    <div class="two"><Field label="Beginn"><input class="inp" type="time" name="von" value={from} onInput={(e) => setFrom(val(e))} /></Field><Field label="Ende"><input class="inp" type="time" name="bis" value={to} onInput={(e) => setTo(val(e))} /></Field></div>
    <p class="sub">Geht auch über Mitternacht, zum Beispiel 22:00 bis 04:00 bei Nachtschicht.</p>
    <div class="chips">{[1, 3, 5, 7].map((x) => <button type="button" key={x} class={'chip' + (n === x ? ' on' : '')} aria-pressed={n === x} onClick={() => setN(x)}>{x === 1 ? 'Nur heute' : `${x} Tage`}</button>)}</div>{err && <p class="err">{err}</p>}
    <button class="btn gold wide">Speichern</button>{custom && <button type="button" class="btn wide" onClick={async () => { for (let i = 0; i < n; i++) await remove('window:' + addDays(day, i)); onClose(); }}>Zurück auf {d.profile.from}–{d.profile.to}</button>}</form></Sheet>;
}

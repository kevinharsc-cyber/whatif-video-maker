import { useEffect, useRef, useState } from 'preact/hooks';
import { diffDays, iso, kg, milestones, parseNum, type Data, type Profile } from './calc.ts';
import { app, backup, lastBackup, login, logout, put, restore, sync, wipeDevice } from './store.ts';
import { ai, KEY, sb, URL_ } from './cloud.ts';
import { Field, Icon, Sheet, toast, val } from './ui.tsx';
import SQL from '../../supabase/kevin.sql?raw';
import FN from '../../supabase/functions/kevin-ai/index.ts?raw';

export const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast('Kopiert'); } catch { toast('Kopieren wurde vom iPhone blockiert'); } };
const Copy = ({ t, children }: { t: string; children: string }) => <button type="button" class="btn sm" style={{ margin: '6px 0' }} onClick={() => copy(t)}>{children}</button>;

export function ProfileForm({ d, first, onDone }: { d: Data | null; first?: boolean; onDone: () => void }) {
  const o = d?.get<Profile>('profile'), [f, setF] = useState({ startKg: o ? kg(o.startKg) : '', goalKg: o ? kg(o.goalKg) : '', start: o?.start ?? '2027-01-01', end: o?.end ?? '2027-06-01', stepGoal: String(o?.stepGoal ?? 50000), from: o?.from ?? '12:00', to: o?.to ?? '18:00', meals: String(o?.meals ?? 2) }), [err, setErr] = useState('');
  const on = (k: keyof typeof f) => ({ value: f[k], onInput: (e: Event) => { setF({ ...f, [k]: val(e) }); setErr(''); } });
  const save = async (e: Event) => {
    e.preventDefault(); const a = parseNum(f.startKg), b = parseNum(f.goalKg), s = Number(f.stepGoal.replace(/[.\s]/g, '')), m = Number(f.meals);
    if (a === null || b === null || a > 300 || b < 40 || b >= a) return setErr('Bitte Start- und Zielgewicht prüfen. Das Ziel muss unter dem Startgewicht liegen.'); if (!f.start || !f.end || f.end <= f.start) return setErr('Das Enddatum muss nach dem Startdatum liegen.');
    if (!Number.isInteger(s) || s < 1000 || s > 500000) return setErr('Bitte ein Wochenziel für die Schritte eingeben.'); if (!f.from || !f.to || f.from === f.to) return setErr('Bitte das Essensfenster prüfen.'); if (!Number.isInteger(m) || m < 1 || m > 8) return setErr('Bitte die Mahlzeiten pro Tag prüfen.');
    await put('profile', null, { start: f.start, end: f.end, startKg: a, goalKg: b, stepGoal: s, from: f.from, to: f.to, meals: m, milestones: o && o.startKg === a && o.goalKg === b ? o.milestones : milestones(a, b) } satisfies Profile, 'profile');
    if (!d?.weights.length || (first && !o)) await put('weight', f.start > iso(new Date()) ? iso(new Date()) : f.start, { kg: a }, 'weight:' + (f.start > iso(new Date()) ? iso(new Date()) : f.start)); onDone();
  };
  return <form class="form" onSubmit={save} noValidate><div class="two"><Field label="Startgewicht (kg)"><input class="inp" name="startKg" inputMode="decimal" placeholder="0,0" {...on('startKg')} /></Field><Field label="Zielgewicht (kg)"><input class="inp" name="goalKg" inputMode="decimal" placeholder="0,0" {...on('goalKg')} /></Field></div>
    <div class="two"><Field label="Start"><input class="inp" type="date" {...on('start')} /></Field><Field label="Ende"><input class="inp" type="date" {...on('end')} /></Field></div>
    <div class="two"><Field label="Essen ab"><input class="inp" type="time" {...on('from')} /></Field><Field label="Essen bis"><input class="inp" type="time" {...on('to')} /></Field></div>
    <div class="two"><Field label="Schritte pro Woche"><input class="inp" inputMode="numeric" {...on('stepGoal')} /></Field><Field label="Mahlzeiten pro Tag"><input class="inp" inputMode="numeric" {...on('meals')} /></Field></div>
    {err && <p class="err" role="alert">{err}</p>}<button class="btn gold wide">{first ? 'Los geht’s' : 'Speichern'}</button></form>;
}

export function Login({ onDone }: { onDone?: () => void }) {
  const [m, setM] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: Event) => { e.preventDefault(); setBusy(true); setErr(''); try { await login(m.trim(), p); onDone?.(); } catch (x) { setErr((x as Error).message); } setBusy(false); };
  return <form class="form" onSubmit={go}><Field label="E-Mail"><input class="inp" type="email" name="email" autocomplete="username" autoCapitalize="none" required value={m} onInput={(e) => setM(val(e))} /></Field><Field label="Passwort"><input class="inp" type="password" name="pw" autocomplete="current-password" required value={p} onInput={(e) => setP(val(e))} /></Field>{err && <p class="err" role="alert">{err}</p>}<button class="btn gold wide" disabled={busy}>{busy && <span class="spin" />}Anmelden</button></form>;
}

const projekt = URL_.match(/https:\/\/([a-z]+)\./)?.[1] ?? '_', Dash = ({ p, children }: { p: string; children: string }) => <a style={{ color: 'var(--gold2)' }} href={`https://supabase.com/dashboard/project/${projekt}${p}`} target="_blank" rel="noreferrer">{children}</a>;
function Setup() {
  return <details class="card"><summary>Cloud einrichten<Icon n="right" /></summary><ol class="steps mt">
    <li><Dash p="">Supabase-Projekt öffnen</Dash>. Steht dort „Paused“, tippe auf „Restore project“ und warte ein paar Minuten.</li>
    <li>Unter <Dash p="/auth/users">Authentication › Users</Dash> mit „Add user › Create new user“ dein Konto anlegen. Nimm ein starkes Passwort und lass „Auto Confirm User“ an.</li>
    <li>Diesen Text kopieren, im <Dash p="/sql/new">SQL Editor</Dash> einfügen und „Run“ tippen. Am Ende muss „Fertig“ dort stehen.<br /><Copy t={SQL}>Datenbank-Text kopieren</Copy></li>
    <li>Hier oben anmelden. Ab jetzt werden Einträge und Fotos privat gesichert.</li></ol></details>;
}
function KiSetup() {
  const [s, setS] = useState(''), test = async () => { setS('…'); try { const r = await ai<{ analyse: boolean; sprache: boolean }>('status'); setS(`Auswertung: ${r.analyse ? 'bereit' : 'Schlüssel fehlt'} · Sprache: ${r.sprache ? 'bereit' : 'Schlüssel fehlt'}`); } catch (e) { setS((e as Error).message); } };
  return <details class="card"><summary>KI einrichten<Icon n="right" /></summary><ol class="steps mt">
    <li>Unter <Dash p="/functions">Edge Functions</Dash> „Deploy a new function › Via Editor“ wählen. Name: <code>kevin-ai</code>. Beispieltext löschen und diesen einfügen:<br /><Copy t={FN}>KI-Funktion kopieren</Copy></li>
    <li>„Deploy“ tippen. Danach in den Details der Funktion „Verify JWT“ ausschalten. Die Funktion prüft selbst, ob du es bist.</li>
    <li>Schlüssel auf <a style={{ color: 'var(--gold2)' }} href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com</a> erstellen (kostet pro Auswertung ein paar Cent, Guthaben nötig) und unter <Dash p="/functions/secrets">Edge Functions › Secrets</Dash> als <code>ANTHROPIC_API_KEY</code> speichern.</li>
    <li>Für den Mikrofon-Knopf: Schlüssel auf <a style={{ color: 'var(--gold2)' }} href="https://console.groq.com/keys" target="_blank" rel="noreferrer">console.groq.com</a> erstellen und als <code>GROQ_API_KEY</code> speichern.</li></ol>
    <button class="btn wide mt" onClick={test}>Verbindung prüfen</button>{s && <p class="sub mt" role="status">{s}</p>}<p class="sub mt">Zur Auswertung gehen nur das jeweilige Foto oder die Aufnahme und deine Beschreibung an den KI-Anbieter, und nur wenn du sie startest.</p></details>;
}
export function HealthSheet({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState(''), [err, setErr] = useState('');
  const neu = async () => { setErr(''); const { data, error } = await sb.rpc('kevin_neuer_code'); if (error) setErr('Das hat nicht geklappt. Ist die Cloud eingerichtet?'); else setCode(data); };
  return <Sheet title="Apple Health" onClose={onClose}><div class="form"><p class="sub">Eine Web-App darf Apple Health nicht direkt lesen. Der Weg dahin ist die App „Kurzbefehle“ auf deinem iPhone: Sie liest deine Schritte und schickt sie in deine private Datenbank.</p>
    {!app.uid ? <p class="note">Dafür muss zuerst die Cloud eingerichtet sein und du musst angemeldet sein. Bis dahin trägst du die Schritte von Hand ein.</p> : <>
      {code ? <div class="note">Dein geheimer Code. Er wird nur jetzt angezeigt.<br /><code>{code}</code><br /><Copy t={code}>Code kopieren</Copy></div> : <button class="btn gold wide" onClick={neu}>Geheimen Code erzeugen</button>}{err && <p class="err" role="alert">{err}</p>}<p class="sub">Ein neuer Code macht den alten ungültig.</p>
      <ol class="steps"><li>App „Kurzbefehle“ öffnen, „+“ tippen, Name: <b>Schritte senden</b>.</li><li>Aktion <b>Health-Messwerte suchen</b>: Typ „Schritte“, Startdatum „in den letzten 7 Tagen“, Gruppieren nach „Tag“.</li><li>Aktion <b>Mit jedem wiederholen</b> mit diesen Messwerten.</li>
        <li>Darin die Aktion <b>Inhalte von URL abrufen</b>.<br /><Copy t={`${URL_}/rest/v1/rpc/kevin_schritte`}>URL kopieren</Copy><br />Methode: <b>POST</b></li><li>Header: Schlüssel <code>apikey</code><br /><Copy t={KEY}>Wert für apikey kopieren</Copy></li>
        <li>Haupttext „JSON“ mit drei Textfeldern:<br /><code>code</code> = dein geheimer Code<br /><code>tag</code> = Wiederholungsobjekt › Startdatum, Datumsformat „ISO 8601“<br /><code>schritte</code> = Wiederholungsobjekt › Wert</li><li>Einmal starten und den Zugriff auf Health erlauben. Danach erscheinen die Schritte hier.</li>
        <li>Für die Automatik: Reiter <b>Automation</b>, „App“ wählen, zum Beispiel TikTok „wird geöffnet“, „Sofort ausführen“ und den Kurzbefehl auswählen. Health ist nur bei entsperrtem iPhone lesbar, deshalb ist eine App besser als eine feste Uhrzeit.</li></ol><p class="sub">Je nach iOS-Version heißen einzelne Punkte etwas anders.</p></>}</div></Sheet>;
}

export function Settings({ d, onClose, open }: { d: Data; onClose: () => void; open: (s: string) => void }) {
  const [edit, setEdit] = useState(false), [lb, setLb] = useState<string>(), [wipe, setWipe] = useState(false), [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null);
  useEffect(() => { void lastBackup().then(setLb); }, []);
  const save = async (ph: boolean) => {
    setBusy(true); try {
      const f = new File([await backup(ph)], `projekt-kevin-${iso(new Date())}.json`, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) await navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
      setLb(await lastBackup());
    } catch { toast('Sicherung hat nicht geklappt. Bitte nochmal tippen.'); } setBusy(false);
  };
  const load = async (e: Event) => { const i = e.currentTarget as HTMLInputElement, f = i.files?.[0]; i.value = ''; if (!f) return; try { toast(`${await restore(await f.text())} Einträge wiederhergestellt`); } catch (x) { toast((x as Error).message); } };
  const p = d.profile, old = !lb || diffDays(iso(new Date(lb)), d.today) >= 7;
  return <Sheet title="Einstellungen" onClose={onClose}><div class="form">
    <section class="card"><h2>Cloud-Sicherung</h2>{app.uid ? <><p class="sub" style={{ margin: '6px 0 12px' }}>{app.email}<br />{app.sync === 'laeuft' ? 'Wird abgeglichen …' : app.sync === 'fehler' ? <span class="err">{app.syncText}</span> : app.last ? `Zuletzt abgeglichen um ${app.last.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : ''}</p><div class="two"><button class="btn" onClick={() => sync()}>Jetzt abgleichen</button><button class="btn" onClick={() => logout()}>Abmelden</button></div></> : <><p class="sub" style={{ margin: '6px 0 14px' }}>Noch nicht verbunden. Alles liegt nur auf diesem iPhone.</p><Login onDone={() => toast(app.sync === 'fehler' ? app.syncText : 'Verbunden')} /></>}</section>
    <Setup /><KiSetup /><button class="card row" style={{ textAlign: 'left', fontWeight: 600 }} onClick={() => open('health')}>Apple Health<Icon n="right" /></button>
    <section class="card"><h2>Deine Ziele<button class="btn sm" onClick={() => setEdit(!edit)}>{edit ? 'Schließen' : 'Ändern'}</button></h2>{edit ? <div class="mt"><ProfileForm d={d} onDone={() => { setEdit(false); toast('Ziele gespeichert'); }} /></div> : <p class="sub" style={{ marginTop: '6px' }}>{kg(p.startKg)} → {kg(p.goalKg)} kg, Essen {p.from}–{p.to} Uhr</p>}</section>
    <section class="card"><h2>Datensicherung als Datei</h2><p class="sub" style={{ margin: '6px 0 12px' }}>{lb ? `Zuletzt am ${new Date(lb).toLocaleDateString('de-DE')}.` : 'Noch keine Datei gesichert.'}{old ? ' Einmal pro Woche ist sinnvoll.' : ''} Die Datei ist nicht verschlüsselt, leg sie also an einen privaten Ort.</p><div class="two"><button class="btn" disabled={busy} onClick={() => save(true)}>Mit Fotos</button><button class="btn" disabled={busy} onClick={() => save(false)}>Ohne Fotos</button></div><button class="btn wide" style={{ marginTop: '10px' }} onClick={() => file.current!.click()}>Sicherung einlesen</button><input ref={file} type="file" accept="application/json,.json" hidden onChange={load} data-t="restore" /></section>
    {wipe ? <section class="card"><p>Alle Daten auf diesem Gerät werden gelöscht.{app.uid ? ' Was in der Cloud liegt, bleibt dort.' : ' Ohne Cloud oder Sicherungsdatei sind sie danach weg.'}</p><div class="two mt"><button class="btn" onClick={() => setWipe(false)}>Behalten</button><button class="btn red" onClick={async () => { await wipeDevice(); onClose(); }}>Alles löschen</button></div></section> : <button class="btn red wide" onClick={() => setWipe(true)}>Daten auf diesem Gerät löschen</button>}</div></Sheet>;
}

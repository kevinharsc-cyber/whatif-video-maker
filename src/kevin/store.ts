import { useEffect, useState } from 'preact/hooks';
import { db } from './db.ts';
import { sb } from './cloud.ts';
import { Data, type Item, type Kind } from './calc.ts';

export type SyncState = 'lokal' | 'laeuft' | 'ok' | 'fehler';
const items = new Map<string, Item>();
const subs = new Set<() => void>();
export const app = { ready: false, email: null as string | null, uid: null as string | null, sync: 'lokal' as SyncState, syncText: '', last: null as Date | null };
let snap = new Data([], new Date());
export function emit() { snap = new Data([...items.values()], new Date()); subs.forEach((f) => f()); }
export function useData() {
  const [, set] = useState(0);
  const seen = snap;
  useEffect(() => { const f = () => set((n) => n + 1); subs.add(f); if (seen !== snap) f(); return () => { subs.delete(f); }; }, []);
  return snap;
}
export const data = () => snap;
export const uid = () => crypto.randomUUID();

export async function put(kind: Kind, day: string | null, d: unknown, id: string) {
  const old = items.get(id)?.updated_at ?? '', now = new Date().toISOString();
  // Uhr des iPhones kann nachgehen: Ein neuer Stand ist immer jünger als der alte.
  const it: Item = { id, kind, day, data: d, deleted: false, updated_at: now > old ? now : new Date(Date.parse(old) + 1).toISOString(), dirty: true };
  await db.put('items', it); items.set(id, it); emit(); queueSync();
}
export async function remove(id: string) {
  const o = items.get(id); if (!o) return;
  for (const path of photosOf(o)) await dropPhoto(path);
  const it: Item = { ...o, data: {}, deleted: true, updated_at: new Date(Math.max(Date.now(), Date.parse(o.updated_at) + 1)).toISOString(), dirty: true };
  await db.put('items', it); items.set(id, it); emit(); queueSync();
}
const photosOf = (i: Item): string[] => (i.data?.photo ? [i.data.photo] : []);

// ---------- Fotos: lokal + privater Cloud-Speicher ----------
interface Ph { buf: ArrayBuffer; up: boolean }
const urls = new Map<string, string>();
export async function savePhoto(b: Blob) { const id = uid(); await db.put('blobs', { buf: await b.arrayBuffer(), up: false } satisfies Ph, id); return id; }
export async function photoBlob(id: string): Promise<Blob | null> {
  const l = await db.get<Ph>('blobs', id);
  if (l) return new Blob([l.buf], { type: 'image/jpeg' });
  if (!app.uid) return null;
  const { data: b } = await sb.storage.from('kevin').download(`${app.uid}/${id}.jpg`);
  if (!b) return null;
  await db.put('blobs', { buf: await b.arrayBuffer(), up: true } satisfies Ph, id);
  return b;
}
export async function photoUrl(id: string) {
  if (!urls.has(id)) { const b = await photoBlob(id); if (!b) return null; if (!urls.has(id)) urls.set(id, URL.createObjectURL(b)); }
  return urls.get(id)!;
}
export async function dropPhoto(id: string) {
  const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id); }
  await db.del('blobs', id);
  const q = (await db.get<string[]>('meta', 'weg')) ?? []; await db.put('meta', [...q, id], 'weg');
}

// ---------- Abgleich ----------
let timer: ReturnType<typeof setTimeout> | undefined, running: Promise<void> | null = null, again = false;
export function queueSync(ms = 800) { clearTimeout(timer); if (app.uid) timer = setTimeout(() => void sync(), ms); }
export function sync(): Promise<void> {
  if (!app.uid) return Promise.resolve();
  if (running) { again = true; return running; }
  app.sync = 'laeuft'; emit();
  return (running = doSync().then(() => { app.sync = 'ok'; app.syncText = ''; app.last = new Date(); }, (e) => {
    app.sync = 'fehler';
    const m = String(e?.message ?? e);
    app.syncText = /kevin_items|schema cache|42P01|PGRST205/.test(m) ? 'Die Datenbank ist noch nicht eingerichtet (Schritt 2).'
      : /row-level|42501|403/.test(m) ? 'Dieses Konto ist nicht als Besitzer eingetragen.'
      : 'Cloud gerade nicht erreichbar. Alles bleibt auf dem iPhone gespeichert und wird nachgeholt.';
  }).finally(() => { running = null; emit(); if (again) { again = false; queueSync(300); } }));
}
async function doSync() {
  const me = app.uid!;
  // 1. Neues holen
  let cur = (await db.get<string>('meta', 'cursor:' + me)) ?? '1970-01-01T00:00:00Z';
  for (;;) {
    const { data: rows, error } = await sb.from('kevin_items').select('id,kind,day,data,deleted,updated_at,server_at').gt('server_at', cur).order('server_at').limit(500);
    if (error) throw error;
    const neu: Item[] = [];
    for (const r of rows) {
      const l = items.get(r.id);
      if (!l || Date.parse(r.updated_at) > Date.parse(l.updated_at) || (!l.dirty && r.updated_at !== l.updated_at)) {
        if (r.deleted && l) for (const ph of photosOf(l)) await db.del('blobs', ph);
        const { server_at: _, ...it } = r; neu.push({ ...it, updated_at: new Date(it.updated_at).toISOString(), dirty: false } as Item);
      }
    }
    await db.putAll('items', neu); neu.forEach((i) => items.set(i.id, i));
    if (rows.length) { cur = rows.at(-1)!.server_at; await db.put('meta', cur, 'cursor:' + me); }
    if (neu.length) emit();
    if (rows.length < 500) break;
  }
  // 2. Fotos hochladen, bevor die Einträge darauf verweisen
  for (const k of await db.keys('blobs')) {
    const b = await db.get<Ph>('blobs', k as string);
    if (!b || b.up) continue;
    const { error } = await sb.storage.from('kevin').upload(`${me}/${k}.jpg`, new Blob([b.buf], { type: 'image/jpeg' }), { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
    await db.put('blobs', { ...b, up: true }, k as string);
  }
  // 3. Eigene Änderungen senden
  const dirty = [...items.values()].filter((i) => i.dirty);
  for (let i = 0; i < dirty.length; i += 200) {
    const part = dirty.slice(i, i + 200);
    const { error } = await sb.from('kevin_items').upsert(part.map(({ dirty: _, ...x }) => ({ ...x, user_id: me })), { onConflict: 'user_id,id' });
    if (error) throw error;
    const clean = part.filter((x) => items.get(x.id) === x).map((x) => ({ ...x, dirty: false }));
    await db.putAll('items', clean); clean.forEach((x) => items.set(x.id, x));
  }
  // 4. Gelöschte Fotos auch in der Cloud löschen
  const weg = (await db.get<string[]>('meta', 'weg')) ?? [];
  if (weg.length) {
    const { error } = await sb.storage.from('kevin').remove(weg.map((w) => `${me}/${w}.jpg`));
    if (error) throw error;
    const rest = ((await db.get<string[]>('meta', 'weg')) ?? []).filter((w) => !weg.includes(w)); await db.put('meta', rest, 'weg');
  }
}

// ---------- Anmeldung ----------
export async function login(email: string, pw: string) {
  const { error } = await sb.auth.signInWithPassword({ email, password: pw });
  if (error) throw new Error(/invalid/i.test(error.message) ? 'E-Mail oder Passwort stimmt nicht.' : /fetch|network|load failed/i.test(error.message) ? 'Supabase ist nicht erreichbar. Ist das Projekt pausiert?' : error.message);
  await session(); await sync();
}
export async function logout() { await sb.auth.signOut({ scope: 'local' }); app.uid = app.email = null; app.sync = 'lokal'; emit(); }
async function session() {
  const { data: { session: s } } = await sb.auth.getSession();
  app.uid = s?.user.id ?? null; app.email = s?.user.email ?? null; if (!app.uid) app.sync = 'lokal';
}

// ---------- Datensicherung ----------
const b64 = (b: ArrayBuffer) => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export async function backup(withPhotos: boolean): Promise<Blob> {
  const list = [...items.values()].filter((i) => !i.deleted), parts: BlobPart[] = [`{"app":"projekt-kevin","version":1,"datum":${JSON.stringify(new Date().toISOString())},"items":${JSON.stringify(list)},"fotos":{`];
  if (withPhotos) { let first = true; for (const i of list) for (const ph of photosOf(i)) { const b = await photoBlob(ph); if (b) { parts.push(`${first ? '' : ','}"${ph}":"${b64(await b.arrayBuffer())}"`); first = false; } } }
  parts.push('}}');
  await db.put('meta', new Date().toISOString(), 'backup');
  return new Blob(parts, { type: 'application/json' });
}
export async function restore(text: string) {
  let j: any; try { j = JSON.parse(text); } catch { throw new Error('Die Datei ist keine gültige Sicherung.'); }
  if (j?.app !== 'projekt-kevin' || !Array.isArray(j.items)) throw new Error('Das ist keine Sicherung von PROJEKT KEVIN.');
  for (const [k, v] of Object.entries(j.fotos ?? {})) if (!(await db.get('blobs', k))) await db.put('blobs', { buf: Uint8Array.from(atob(v as string), (c) => c.charCodeAt(0)).buffer, up: false }, k);
  const neu = (j.items as Item[]).filter((i) => { const l = items.get(i.id); return !l || l.deleted || i.updated_at > l.updated_at; })
    .map((i) => ({ ...i, updated_at: new Date(Math.max(Date.now(), Date.parse(items.get(i.id)?.updated_at ?? '0') + 1 || 0)).toISOString(), dirty: true }));
  await db.putAll('items', neu); neu.forEach((i) => items.set(i.id, i)); emit(); queueSync();
  return neu.length;
}
export async function wipeDevice() { await logout(); await db.clear('items'); await db.clear('blobs'); await db.clear('meta'); items.clear(); emit(); }
export const lastBackup = () => db.get<string>('meta', 'backup');

export async function start() {
  for (const i of await db.all<Item>('items')) items.set(i.id, i);
  await session().catch(() => {});
  app.ready = true; emit(); void sync();
  void navigator.storage?.persist?.();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { emit(); void sync(); } });
  addEventListener('online', () => void sync());
  setInterval(() => { if (!document.hidden) emit(); }, 30_000);            // Uhr im Essensfenster
  setInterval(() => { if (!document.hidden) void sync(); }, 300_000);      // neue Health-Schritte
}

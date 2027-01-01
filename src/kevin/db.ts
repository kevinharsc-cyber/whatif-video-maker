// Lokaler Speicher auf dem iPhone (IndexedDB). Die App funktioniert damit auch ohne Internet.
let p: Promise<IDBDatabase> | null = null;
const open = () => (p ??= new Promise((ok, no) => {
  const r = indexedDB.open('projekt-kevin', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('blobs'); r.result.createObjectStore('meta'); };
  r.onsuccess = () => { r.result.onclose = () => { p = null; }; ok(r.result); };
  r.onerror = () => { p = null; no(r.error); };
}));
type S = 'items' | 'blobs' | 'meta';
async function run<T>(s: S, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(s, mode), r = f(t.objectStore(s));
    t.oncomplete = () => ok((r ? r.result : undefined) as T); t.onerror = t.onabort = () => no(t.error);
  });
}
// Fotos liegen als ArrayBuffer im Speicher: Safari verliert gespeicherte Blobs gelegentlich.
export const db = {
  all: <T>(s: S) => run<T[]>(s, 'readonly', (o) => o.getAll() as IDBRequest<T[]>),
  keys: (s: S) => run<IDBValidKey[]>(s, 'readonly', (o) => o.getAllKeys()),
  get: <T>(s: S, k: string) => run<T | undefined>(s, 'readonly', (o) => o.get(k) as IDBRequest<T | undefined>),
  put: (s: S, v: unknown, k?: string) => run(s, 'readwrite', (o) => { k === undefined ? o.put(v) : o.put(v, k); }),
  putAll: (s: S, vs: unknown[]) => run(s, 'readwrite', (o) => { vs.forEach((v) => o.put(v)); }),
  del: (s: S, k: string) => run(s, 'readwrite', (o) => { o.delete(k); }),
  clear: (s: S) => run(s, 'readwrite', (o) => { o.clear(); }),
};

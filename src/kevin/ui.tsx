import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { photoUrl } from './store.ts';

const P: Record<string, string> = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', weight: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 10a5 5 0 0 1 8 0zM12 10l1.5-2.5',
  sport: 'M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10', food: 'M7 3v7a2.5 2.5 0 0 0 5 0V3M9.500 3v18M17 21v-7h-2.500c0-6 1-10 2.500-11z', progress: 'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM12 5v14M7 15l2-3M15 12l2 3',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.500 10 17l9-10', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  cam: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM8.500 13a3.500 3.500 0 1 0 7 0 3.500 3.500 0 1 0-7 0', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21', stop: 'M7 7h10v10H7z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M5 19l1-4L16 5l3 3L9 18z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
};
export const Icon = ({ n }: { n: string }) => <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const y = document.activeElement as HTMLElement | null, k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden'; ref.current?.focus({ preventScroll: true }); addEventListener('keydown', k);
    return () => { removeEventListener('keydown', k); if (document.querySelectorAll('.sheet').length <= 1) document.body.style.overflow = ''; y?.focus?.({ preventScroll: true }); };
  }, []);
  return <div class="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ outline: 'none' }}>
      <header><h2>{title}</h2><button class="icon" aria-label="Schließen" onClick={onClose}><Icon n="x" /></button></header>{children}
    </div></div>;
}
let say: (t: string) => void = () => {};
export const toast = (t: string) => say(t);
export function Toast() {
  const [t, set] = useState('');
  useEffect(() => { let h: any; say = (x) => { set(x); clearTimeout(h); h = setTimeout(() => set(''), 3200); }; }, []);
  return <div role="status" aria-live="polite">{t && <div class="toast">{t}</div>}</div>;
}
export function Photo({ id, class: c = 'ph', alt = 'Foto' }: { id: string; class?: string; alt?: string }) {
  const [u, set] = useState<string | null | undefined>(undefined);
  useEffect(() => { let on = true; set(undefined); photoUrl(id).then((x) => on && set(x), () => on && set(null)); return () => { on = false; }; }, [id]);
  return u ? <img class={c} src={u} alt={alt} draggable={false} /> : <span class="sub" style={{ display: 'grid', placeItems: 'center', height: '100%', minHeight: '40px', fontSize: '12px' }}>{u === null ? 'nur online' : ''}</span>;
}
/** Kamera + Auswahl. Aufnahmen landen direkt in der App, nicht in der Fotomediathek. */
export function PhotoPick({ onPick, multiple }: { onPick: (f: File[]) => void; multiple?: boolean }) {
  const a = useRef<HTMLInputElement>(null), b = useRef<HTMLInputElement>(null);
  const on = (e: Event) => { const i = e.currentTarget as HTMLInputElement, f = [...(i.files ?? [])]; i.value = ''; if (f.length) onPick(f); };
  return <div class="two">
    <button type="button" class="btn" onClick={() => a.current!.click()}><Icon n="cam" />Aufnehmen</button><button type="button" class="btn" onClick={() => b.current!.click()}><Icon n="img" />Auswählen</button>
    <input ref={a} type="file" accept="image/*" capture="environment" hidden onChange={on} data-t="cam" /><input ref={b} type="file" accept="image/*" multiple={multiple} hidden onChange={on} data-t="pick" />
  </div>;
}
export function Delete({ what, onYes }: { what: string; onYes: () => void }) {
  const [q, set] = useState(false);
  return q ? <div class="two"><button type="button" class="btn" onClick={() => set(false)}>Behalten</button><button type="button" class="btn red" onClick={onYes}>Endgültig löschen</button></div>
    : <button type="button" class="btn red wide" onClick={() => set(true)}><Icon n="trash" />{what} löschen</button>;
}
export const Field = ({ label, children }: { label: string; children: ComponentChildren }) => <label class="f">{label}{children}</label>;
export const val = (e: Event) => (e.currentTarget as HTMLInputElement).value;

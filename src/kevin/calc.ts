// Reine Berechnungen: keine Oberfläche, kein Speicher. Getestet in scripts/test-kevin.mjs
export type Kind = 'profile' | 'weight' | 'steps' | 'sport' | 'meal' | 'window' | 'day' | 'photo' | 'compare' | 'week' | 'ms';
export interface Item<T = any> { id: string; kind: Kind; day: string | null; data: T; deleted: boolean; updated_at: string; dirty?: boolean }
export interface Profile { start: string; end: string; startKg: number; goalKg: number; stepGoal: number; from: string; to: string; meals: number; milestones: number[] }
export interface Food { titel: string; lebensmittel: { name: string; menge: string }[]; kcal: number; protein: number; kohlenhydrate: number; fett: number; sicherheit?: string; meinung?: string; manuell?: boolean }
export interface Meal { time: string; text: string; photo?: string; result?: Food; error?: string }
export interface Sport { art: string; min: number; note?: string; photo?: string }
export interface Photo { view: string; photo: string; text?: string }
export interface Win { from: string; to: string }

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
export const monday = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));
export const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const kg = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const num = (n: number) => Math.round(n).toLocaleString('de-DE');
export const signed = (n: number) => (round1(n) === 0 ? '±0,0' : (n > 0 ? '+' : '−') + kg(Math.abs(n)));
export const dShort = (s: string) => parse(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
export const dLong = (s: string) => parse(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const dName = (s: string, today: string) => s === today ? 'Heute' : s === addDays(today, -1) ? 'Gestern' : parse(s).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
/** "90,4" oder "90.4" -> 90.4, sonst null */
export const parseNum = (s: string) => { const t = s.trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null; };

/** Meilensteine zwischen Start und Ziel (1/11, 3/11, 6/11, 9/11 und Ziel der Strecke). */
export const milestones = (start: number, goal: number) => [...new Set([1, 3, 6, 9, 11].map((f) => round1(start - ((start - goal) * f) / 11)))];
export const percent = (start: number, goal: number, cur: number) => start === goal ? 100 : Math.max(0, Math.min(100, round1(((start - cur) / (start - goal)) * 100)));

/** Liegt die Uhrzeit im Fenster? Geht auch über Mitternacht (Nachtschicht). */
export const inWindow = (t: string, w: Win) => { const a = mins(w.from), b = mins(w.to), x = mins(t); return a <= b ? x >= a && x <= b : x >= a || x <= b; };
export const crosses = (w: Win) => mins(w.to) < mins(w.from);

export class Data {
  items: Item[]; now: Date;
  constructor(items: Item[], now: Date) { this.items = items; this.now = now; }
  get today() { return iso(this.now); }
  of<T>(kind: Kind): Item<T>[] { return this.items.filter((i) => i.kind === kind && !i.deleted).sort((a, b) => (a.day ?? '').localeCompare(b.day ?? '')); }
  get<T>(id: string): T | undefined { return this.items.find((i) => i.id === id && !i.deleted)?.data as T | undefined; }
  get profile() { return this.get<Profile>('profile')!; }
  get weights() { return this.of<{ kg: number }>('weight'); }
  get current() { return this.weights.at(-1)?.data.kg ?? null; }

  steps(day: string) { return this.get<{ steps: number; source: string }>('steps:' + day); }
  weekSteps(mo: string) { let s = 0, any = false; for (let i = 0; i < 7; i++) { const v = this.steps(addDays(mo, i)); if (v) { s += v.steps; any = true; } } return any ? s : null; }

  window(day: string): Win { return this.get<Win>('window:' + day) ?? { from: this.profile.from, to: this.profile.to }; }
  /** Tag, zu dem "jetzt" beim Essen gehört: Nachts zählt noch das Fenster vom Vortag. */
  get foodDay() {
    const y = addDays(this.today, -1), w = this.window(y);
    return crosses(w) && mins(hm(this.now)) <= mins(w.to) ? y : this.today;
  }
  windowNow() {
    const day = this.foodDay, w = this.window(day), m = mins(hm(this.now)) + (day !== this.today ? 1440 : 0);
    const a = mins(w.from), b = mins(w.to) + (crosses(w) ? 1440 : 0);
    const state: 'vor' | 'offen' | 'zu' = m < a ? 'vor' : m < b ? 'offen' : 'zu';
    return { day, ...w, state, left: state === 'vor' ? a - m : state === 'offen' ? b - m : 0, part: Math.max(0, Math.min(1, (m - a) / Math.max(1, b - a))) };
  }
  meals(day: string) { return this.of<Meal>('meal').filter((m) => m.day === day).sort((a, b) => a.data.time.localeCompare(b.data.time)); }
  totals(day: string) {
    const all = this.meals(day), m = all.filter((x) => x.data.result), s = (k: 'kcal' | 'protein' | 'kohlenhydrate' | 'fett') => m.reduce((a, x) => a + (x.data.result![k] || 0), 0);
    return { count: all.length, rated: m.length, kcal: s('kcal'), protein: s('protein'), kohlenhydrate: s('kohlenhydrate'), fett: s('fett') };
  }

  /** Wochenwerte Mo–So. Fehlende Angaben bleiben null, es wird nichts geschätzt. */
  week(mo: string) {
    const so = addDays(mo, 6), inW = (i: Item) => !!i.day && i.day >= mo && i.day <= so;
    const ws = this.weights, inside = ws.filter(inW), before = ws.filter((w) => w.day! <= mo).at(-1);
    const a = before ?? (inside.length > 1 ? inside[0] : undefined), b = inside.at(-1);
    const from = a?.data.kg ?? null, to = b?.data.kg ?? null;
    const same = a && b && a.id === b.id;
    const meals = this.of<Meal>('meal').filter(inW), mdays = [...new Set(meals.map((m) => m.day!))];
    const okDays = mdays.filter((d) => meals.filter((m) => m.day === d).every((m) => inWindow(m.data.time, this.window(d))));
    const steps = this.weekSteps(mo), sport = this.of<Sport>('sport').filter(inW), photos = this.of<Photo>('photo').filter(inW);
    const rated = meals.filter((m) => m.data.result);
    const protDays = [...new Set(rated.map((m) => m.day!))];
    return {
      mo, so, from, to, change: from !== null && to !== null && !same ? round1(to - from) : null,
      steps, stepGoal: this.profile.stepGoal, stepsOk: steps === null ? null : steps >= this.profile.stepGoal,
      sport: sport.length, sportMin: sport.reduce((s, x) => s + x.data.min, 0), meals: meals.length,
      windowOk: mdays.length ? okDays.length : null, windowDays: mdays.length, photos: photos.length,
      proteinPerDay: protDays.length ? Math.round(rated.reduce((s, m) => s + m.data.result!.protein, 0) / protDays.length) : null,
      empty: !inside.length && steps === null && !sport.length && !meals.length && !photos.length,
    };
  }
  /** Wochen seit dem Start, neueste zuerst. */
  get weeks() {
    const r: string[] = [], first = this.items.filter((i) => !i.deleted && i.day && i.kind !== 'week').map((i) => i.day!).sort()[0] ?? this.today;
    for (let m = monday(this.today), end = monday(first < this.profile.start ? first : this.profile.start); m >= end && r.length < 200; m = addDays(m, -7)) r.push(m);
    return r;
  }
}
export type Week = ReturnType<Data['week']>;

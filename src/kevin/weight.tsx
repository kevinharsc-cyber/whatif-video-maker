import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, dLong, dShort, diffDays, kg, monday, percent, round1, signed, type Data } from './calc.ts';
import { Scale } from './dash.tsx';
import { Icon } from './ui.tsx';
import { WeightForm } from './forms.tsx';

function Chart({ d }: { d: Data }) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(340), [sel, setSel] = useState<number | null>(null), [all, setAll] = useState(false);
  useEffect(() => { const r = new ResizeObserver(([e]) => setW(e.contentRect.width)); r.observe(box.current!); return () => r.disconnect(); }, []);
  const p = d.profile, ws = d.weights, H = 220, L = 34, R = 10, T = 14, B = 26;
  const first = ws[0]?.day! < p.start ? ws[0].day! : p.start, lastD = all ? p.end : ws.at(-1)!.day!, span = Math.max(all ? 1 : 14, diffDays(first, lastD) + (all ? 0 : 2));
  const vals = ws.map((w) => w.data.kg), hi = Math.ceil(Math.max(...vals, p.startKg) + .4), lo = Math.floor(all ? Math.min(...vals, p.goalKg) - .4 : Math.min(...vals) - 1);
  const x = (day: string) => L + (diffDays(first, day) / span) * (W - L - R), y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const step = Math.max(1, Math.ceil((hi - lo) / 5)), grid: number[] = []; for (let v = hi; v >= lo; v -= step) grid.push(v);
  const pts = ws.map((w) => [x(w.day!), y(w.data.kg)] as const), line = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const s = sel !== null && ws[sel] ? sel : ws.length - 1;
  const at = (e: PointerEvent) => { const r = (e.currentTarget as Element).getBoundingClientRect(), px = e.clientX - r.left; let b = 0; pts.forEach((q, i) => { if (Math.abs(q[0] - px) < Math.abs(pts[b][0] - px)) b = i; }); setSel(b); };
  return <section class="card"><h2>Verlauf<span class="num" style={{ color: 'var(--gold2)' }}>{kg(ws[s].data.kg)} kg <span class="sub">{dShort(ws[s].day!)}</span></span></h2><div ref={box} class="mt">
    <svg class="chart" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gewichtsverlauf mit ${ws.length} Einträgen`} onPointerDown={at} onPointerMove={at}>
      {grid.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#26262a" /><text x={L - 9} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
      {all && <g><line x1={L} x2={W - R} y1={y(p.goalKg)} y2={y(p.goalKg)} stroke="var(--gold)" stroke-dasharray="5 5" /><text x={W - R} y={y(p.goalKg) - 7} text-anchor="end" style={{ fill: 'var(--gold2)' }}>Ziel {p.goalKg.toLocaleString('de-DE')} kg</text></g>}
      <text x={L} y={H - 5}>{dShort(first)}</text><text x={W - R} y={H - 5} text-anchor="end">{dShort(addDays(first, span))}</text>
      <path d={line} fill="none" stroke="var(--gold2)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      {pts.map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={i === s ? 6 : ws.length > 40 ? 2 : 3.5} fill={i === s ? '#fff' : 'var(--gold2)'} stroke={i === s ? 'var(--card)' : 'none'} stroke-width="3" />)}</svg></div>
    <div class="seg mt" style={{ background: '#0c0c0d' }}><button class={all ? '' : 'on'} onClick={() => setAll(false)}>Bisher</button><button class={all ? 'on' : ''} onClick={() => setAll(true)}>Bis zum Ziel</button></div></section>;
}

export function Weight({ d }: { d: Data }) {
  const [form, setForm] = useState<string | null>(null), p = d.profile, ws = d.weights, cur = d.current ?? p.startKg, left = Math.max(0, cur - p.goalKg), wks = diffDays(d.today, p.end) / 7;
  const perWeek = [...new Set(ws.map((w) => monday(w.day!)))].reverse().map((mo) => { const l = ws.filter((w) => w.day! <= addDays(mo, 6)).at(-1)!, b = ws.filter((w) => w.day! < mo).at(-1) ?? ws.find((w) => w.day! >= mo)!; return { mo, kg: l.data.kg, diff: b.id === l.id ? null : round1(l.data.kg - b.data.kg) }; });
  return <main class="page"><header class="top"><h1>Gewicht</h1><button class="icon gold" aria-label="Gewicht eintragen" onClick={() => setForm('')}><Icon n="plus" /></button></header>
    <section class="hero"><div class="row" style={{ alignItems: 'flex-end' }}><div class="big" style={{ fontSize: '64px' }}>{kg(cur)}<span>kg</span></div><div class="days"><b>{percent(p.startKg, p.goalKg, cur).toLocaleString('de-DE')} %</b><span>geschafft</span></div></div><Scale p={p} cur={cur} />
      <p class="sub">{left === 0 ? 'Zielgewicht erreicht.' : `Noch ${kg(left)} kg bis ${p.goalKg.toLocaleString('de-DE')} kg.` + (wks >= 1 ? ` Das sind im Schnitt ${(left / wks).toLocaleString('de-DE', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} kg pro Woche.` : '')}</p></section>
    {ws.length > 0 && <Chart d={d} />}
    {perWeek.length > 0 && <section class="card"><h2>Woche für Woche</h2><div class="list mt">{perWeek.slice(0, 26).map((w) => <div class="li" key={w.mo} style={{ padding: '8px 0', minHeight: '46px' }}><div class="grow">{dShort(w.mo)} – {dShort(addDays(w.mo, 6))}</div><div class="r" style={{ color: w.diff !== null && w.diff < 0 ? 'var(--gold2)' : undefined }}>{w.diff === null ? '–' : signed(w.diff) + ' kg'}</div></div>)}</div></section>}
    <section class="card"><h2>Alle Einträge</h2><div class="list mt">{[...ws].reverse().map((w, i, a) => { const n = a[i + 1]; return <button class="li" key={w.id} onClick={() => setForm(w.id)}><div class="grow"><div class="t num">{kg(w.data.kg)} kg</div><div class="s">{dLong(w.day!)}</div></div><div class="r">{n ? signed(w.data.kg - n.data.kg) : 'Start'}</div><Icon n="right" /></button>; })}{!ws.length && <p class="empty">Noch kein Gewicht eingetragen.</p>}</div></section>
    {form !== null && <WeightForm d={d} id={form || undefined} onClose={() => setForm(null)} />}</main>;
}

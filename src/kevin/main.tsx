import './style.css';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { app, start, useData } from './store.ts';
import type { Profile } from './calc.ts';
import { Icon, Toast } from './ui.tsx';
import { Dashboard } from './dash.tsx';
import { Weight } from './weight.tsx';
import { Sport } from './sport.tsx';
import { Food } from './food.tsx';
import { Progress } from './progress.tsx';
import { HealthSheet, Login, ProfileForm, Settings } from './settings.tsx';
import { Party, WindowForm } from './forms.tsx';

const TABS = [['dashboard', 'home', 'Dashboard'], ['gewicht', 'weight', 'Gewicht'], ['sport', 'sport', 'Sport'], ['essen', 'food', 'Essen'], ['fortschritt', 'progress', 'Fortschritt']];
function App() {
  const d = useData(), [tab, setTab] = useState<[string, any?]>(['dashboard']), [sheet, open] = useState(''), [acc, setAcc] = useState(false);
  useEffect(() => { scrollTo(0, 0); }, [tab[0]]);
  if (!app.ready) return null;
  if (!d.get<Profile>('profile')) return <main class="page" style={{ paddingBottom: '40px' }}><div style={{ padding: '26px 2px 12px' }}><div class="brand" style={{ fontSize: '25px' }}>PROJEKT <b>KEVIN</b></div><p class="sub" style={{ marginTop: '10px', fontSize: '16px' }}>{acc ? 'Melde dich an, dann werden deine Daten geladen.' : 'Trag dein Start- und Zielgewicht ein. Den Rest kannst du jederzeit ändern.'}</p></div>
    {acc ? <Login /> : <ProfileForm d={d} first onDone={() => {}} />}{acc && app.uid && <p class="note">{app.sync === 'fehler' ? app.syncText : app.sync === 'laeuft' ? 'Daten werden geladen …' : 'Angemeldet. In der Cloud liegt noch nichts, leg jetzt deine Ziele fest.'}</p>}<button class="btn wide" onClick={() => setAcc(!acc)}>{acc ? 'Ziele festlegen' : 'Ich habe schon Daten in der Cloud'}</button><Toast /></main>;
  const go = (t: string, x?: any) => setTab([t, x]), T = tab[0];
  return <>{T === 'dashboard' ? <Dashboard key={T} d={d} go={go} open={open} /> : T === 'gewicht' ? <Weight key={T} d={d} /> : T === 'sport' ? <Sport key={T} d={d} open={open} /> : T === 'essen' ? <Food key={T} d={d} open={open} /> : <Progress key={T} d={d} arg={tab[1]} />}
    <nav class="tabs" aria-label="Hauptbereiche">{TABS.map(([k, i, t]) => <button key={k} class={T === k ? 'on' : ''} aria-current={T === k ? 'page' : undefined} onClick={() => go(k)}><Icon n={i} />{t}</button>)}</nav>
    {sheet === 'einstellungen' && <Settings d={d} onClose={() => open('')} open={open} />}{sheet === 'health' && <HealthSheet onClose={() => open('')} />}{sheet === 'fenster' && <WindowForm d={d} onClose={() => open('')} />}<Party /><Toast /></>;
}
render(<App />, document.getElementById('app')!);
start().catch((e) => { console.error(e); document.getElementById('app')!.innerHTML = '<p style="padding:90px 24px">Der Speicher auf diesem Gerät ist nicht verfügbar. Im privaten Modus von Safari funktioniert die App nicht.</p>'; });

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', async () => {
  await navigator.serviceWorker.register('./kevin-sw.js', { scope: './kevin.html' }).catch(() => {});
  const warm = () => { for (const u of [location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map((r) => r.name)]) if (u.startsWith(location.origin)) void fetch(u).catch(() => {}); };
  if (navigator.serviceWorker.controller) return; navigator.serviceWorker.addEventListener('controllerchange', warm, { once: true });
});

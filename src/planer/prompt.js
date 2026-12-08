// Die Frage an die KI – auch zum Kopieren in die Claude-App.
import { CATS, SEASONS, activeSeasons, earnPerSale, videoStats } from './data.js';

export function buildPrompt(p, profile, others = []) {
  const vs = videoStats(p);
  const eps = earnPerSale(p);
  const lines = [
    `Mein Content: ${profile}`,
    '',
    'Produkt aus meinem TikTok Shop (Affiliate):',
    `- Name: ${p.name}`,
    `- Art: ${CATS[p.cat]?.name || 'Sonstiges'}`,
    p.price != null ? `- Preis: ${p.price} €` : null,
    eps != null ? `- Meine Provision pro Verkauf: ${eps.toFixed(2)} €` : null,
    p.sales != null ? `- Bisher verkauft (alle Creator): ${p.sales}` : null,
    p.seasons?.length ? `- Saison: ${p.seasons.map((s) => SEASONS[s].name).join(', ')}` : null,
    p.note ? `- Meine Notiz: ${p.note}` : null,
    vs.count ? `- Meine bisherigen Videos dazu: ${vs.count} Videos, ${vs.views} Aufrufe, ${vs.sales} Verkäufe` : null,
    '',
    `Heute ist der ${new Date().toLocaleDateString('de-DE')}; aktuelle Saison: ${activeSeasons().map((s) => SEASONS[s].name).join(', ')}.`,
    others.length ? `Andere Produkte, die schon gut liefen: ${others.join('; ')}` : null,
    '',
    'Gib mir 3 unterschiedliche Ideen für kurze TikTok-Videos (15–30 Sekunden) als 3D-animierte Pärchen-Geschichte, in denen das Produkt natürlich Teil der Story ist.',
    'Je Idee: kurzer Titel, Hook für die ersten 2 Sekunden (Text-Overlay), die Story in 2–4 Sätzen, wie am Ende das echte Produkt gezeigt wird (TikTok verlangt, dass das Produkt wahrheitsgetreu zu sehen ist), eine Caption mit Aufforderung zum Kommentieren und 6–9 passende Hashtags.',
    'Schreibe auf Deutsch, locker und emotional, keine übertriebenen Werbeversprechen.',
  ];
  return lines.filter((l) => l != null).join('\n');
}

// Videoideen ohne KI: Vorlagen je Produktart, gemischt nach einer Zahl (seed),
// damit „Neue Ideen“ jedes Mal andere Kombinationen liefert.
import { CATS, activeSeasons } from './data.js';

const STORIES = {
  lampe: [
    'Sie ist in einer anderen Stadt und vermisst ihn. Er tippt abends auf seine Lampe – bei ihr leuchtet es plötzlich rosa auf. Sie lächelt und tippt zurück.',
    'Nach einem Streit sitzen beide schweigend in getrennten Zimmern. Ihre Lampe leuchtet auf: Er sagt „sorry“, ohne ein Wort.',
    'Er schenkt ihr eine Lampe und versteckt die zweite. Am ersten Abend der Fernbeziehung leuchtet sie – und sie versteht das Geschenk.',
  ],
  schmuck: [
    'Beide gehen nebeneinander, die Armbänder ziehen sich magnetisch an – ihre Hände landen automatisch ineinander.',
    'Er versucht cool zu bleiben, aber sein Armband „klebt“ immer an ihrem. Sie lacht: „Du kannst nicht ohne mich.“',
    'Jeder trägt eine Hälfte des Herzens. Sie trennen sich am Bahnhof – beim Wiedersehen passen die Ketten wieder zusammen.',
  ],
  sterne: [
    'Er macht das Licht aus, schaltet etwas an – das ganze Zimmer wird zum Sternenhimmel. Sie liegt neben ihm und zeigt auf „ihren“ Stern.',
    'Sie hat Geburtstag. Er überreicht ein Bild: der Sternenhimmel in der Nacht, als sie sich kennengelernt haben.',
    'Beide können nicht schlafen. Statt Handy: Sternenlicht an, Kuscheln, Gute-Nacht-Gespräch.',
  ],
  kleidung: [
    'Sie kommen aus verschiedenen Zimmern – zufällig im gleichen Pyjama. Kurzer Blick, dann Lachanfall.',
    'Er beschwert sich über „Partnerlook“. Nächste Szene: Er trägt den Hoodie freiwillig, als sie nicht hinschaut.',
    'Weihnachtsmorgen: Beide öffnen gleichzeitig ihr Geschenk – es ist dasselbe Outfit für den anderen.',
  ],
  spiel: [
    'Date-Abend zu Hause: Sie ziehen eine Karte – „Wann hast du dich in mich verliebt?“. Er wird rot, sie wartet grinsend.',
    'Die Fragen werden immer tiefer, bis eine Antwort sie zum Weinen bringt – vor Freude.',
    'Er „gewinnt“ das Spiel, indem er jede Frage mit „du“ beantwortet. Sie wirft ein Kissen nach ihm.',
  ],
  pluesch: [
    'Er muss auf Dienstreise. Er lässt ein Kuscheltier da, das „auf sie aufpasst“. Nachts drückt sie es fest.',
    'Sie streiten, wer das Kuscheltier nachts bekommt – am Ende schlafen alle drei zusammen.',
    'Er gewinnt es für sie auf dem Jahrmarkt … oder kauft es heimlich und tut so.',
  ],
  foto: [
    'Sie räumt auf und findet den Fotorahmen – Bilder ihrer ersten Dates laufen durch. Flashback-Szenen dazwischen.',
    'Er bastelt heimlich ein Album über ein Jahr Beziehung. Sie blättert, Seite für Seite wird ihr Lächeln größer.',
    'Jahrestag: Statt teurem Geschenk – alle gemeinsamen Erinnerungen in einem Rahmen.',
  ],
  deko: [
    'Er bereitet einen gemütlichen Abend vor: Licht aus, Kerzen an – sie kommt müde nach Hause und bleibt staunend stehen.',
    'Beide streiten über den Duft – am Ende mögen sie genau den, den der andere ausgesucht hat.',
    'Kleine Überraschung nach einem harten Tag: Die Wohnung riecht nach ihrem Lieblingsduft.',
  ],
  sonst: [
    'Er hat eine Idee, wie er ihr den Tag retten kann – das Produkt ist die Lösung, ihre Reaktion die Pointe.',
    'Sie zeigt ihm etwas „völlig Unnötiges“ – zwei Szenen später benutzt er es öfter als sie.',
    'Vorher/Nachher: Der Alltag des Pärchens ohne das Produkt – und mit.',
  ],
};

const HOOKS = [
  'POV: Dein Freund versteht dich ohne Worte 🥹',
  'Das beste Geschenk, das er mir je gemacht hat …',
  'Er dachte, ich merke es nicht 👀',
  'Wenn er das macht, ist es vorbei (für mich) 😭',
  'Fernbeziehung, aber so 🫶',
  'Warum hat mir das niemand früher gezeigt?',
  'Sag mir nicht, dass dein Partner das nicht auch braucht',
  'Er wollte eigentlich nur entschuldigen sagen …',
  'Teil 1: Die kleinste Geste mit der größten Wirkung',
];

const CAPTIONS = [
  'Markier jemanden, der dir das schenken sollte 👇',
  'Wer von euch ist er und wer ist sie? 😂',
  'Würdest du dich darüber freuen? Schreib’s in die Kommentare 💬',
  'Das Produkt findest du im Warenkorb 🛒',
  'Speichern für das nächste Geschenk 🎁',
];

const TAGS_BASE = ['#couple', '#pärchen', '#3danimation', '#beziehung', '#tiktokshop', '#geschenkidee'];
const TAGS_SEASON = { weihnachten: ['#weihnachtsgeschenk', '#christmasgift'], valentin: ['#valentinstag', '#valentinesgift'], jahr: ['#couplegoals'] };
const TAGS_CAT = {
  lampe: ['#fernbeziehung', '#longdistance'],
  schmuck: ['#partnerarmband', '#couplejewelry'],
  sterne: ['#sternenhimmel', '#romantisch'],
  kleidung: ['#partnerlook', '#matchingoutfits'],
  spiel: ['#dateabend', '#couplequestions'],
  pluesch: ['#kuscheltier', '#cute'],
  foto: ['#erinnerungen', '#jahrestag'],
  deko: ['#gemütlich', '#cozy'],
  sonst: ['#musthave'],
};

const pick = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];

export function templateIdeas(p, seed = 0) {
  const stories = STORIES[p.cat] || STORIES.sonst;
  const act = activeSeasons();
  const season = (p.seasons || []).find((s) => s !== 'jahr' && act.includes(s)) || (p.seasons || [])[0] || 'jahr';
  const out = [];
  for (let i = 0; i < 3; i++) {
    const k = seed * 3 + i;
    const tags = [...TAGS_BASE.slice(0, 4), ...(TAGS_CAT[p.cat] || []), ...(TAGS_SEASON[season] || []), pick(TAGS_BASE.slice(4), k)];
    out.push({
      source: 'vorlage',
      title: `${CATS[p.cat]?.icon || '🎁'} Idee ${i + 1}`,
      hook: pick(HOOKS, k * 5 + p.id),
      story: pick(stories, k + p.id),
      productShot: 'Letzte 2–3 Sekunden: echtes Produktfoto/-video einblenden, damit klar ist, wie es wirklich aussieht.',
      caption: pick(CAPTIONS, k * 2 + p.id),
      hashtags: [...new Set(tags)].join(' '),
    });
  }
  return out;
}

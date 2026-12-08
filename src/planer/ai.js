// KI-Videoideen über die Claude API – direkt aus dem Browser mit deinem eigenen Schlüssel.
// Der Schlüssel liegt nur in diesem Browser (localStorage) und steht nirgends im Code.
import Anthropic from '@anthropic-ai/sdk';
import { buildPrompt } from './prompt.js';

let cachedModel = null;

function client(apiKey) {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

// Neuestes Opus-Modell aus der Modell-Liste (die Liste ist nach Erscheinungsdatum sortiert, neueste zuerst)
async function pickModel(c) {
  if (cachedModel) return cachedModel;
  const page = await c.models.list({ limit: 50 });
  const ids = page.data.map((m) => m.id);
  cachedModel = ids.find((id) => id.includes('opus')) || ids[0];
  if (!cachedModel) throw new Error('Keine Modelle verfügbar.');
  return cachedModel;
}

const SCHEMA = {
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          hook: { type: 'string' },
          story: { type: 'string' },
          productShot: { type: 'string' },
          caption: { type: 'string' },
          hashtags: { type: 'string' },
        },
        required: ['title', 'hook', 'story', 'productShot', 'caption', 'hashtags'],
        additionalProperties: false,
      },
    },
  },
  required: ['ideas'],
  additionalProperties: false,
};

export async function aiIdeas(apiKey, p, profile, others) {
  const c = client(apiKey);
  const model = await pickModel(c);
  const base = {
    model,
    max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: buildPrompt(p, profile, others) }],
  };
  let res;
  try {
    // Falls das Modell eine Anfrage ablehnt, darf die API automatisch ein anderes Modell nehmen
    res = await c.beta.messages.create({ ...base, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError) res = await c.messages.create(base);
    else throw e;
  }
  if (res.stop_reason === 'refusal') throw new Error('Die KI hat diese Anfrage abgelehnt. Versuch es mit einer anderen Produktbeschreibung.');
  if (res.stop_reason === 'max_tokens') throw new Error('Die Antwort wurde abgeschnitten. Bitte nochmal versuchen.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const data = JSON.parse(text);
  return data.ideas.slice(0, 3).map((i) => ({ ...i, source: 'ki' }));
}

export function explainError(e) {
  if (e instanceof Anthropic.AuthenticationError) return 'Der API-Schlüssel stimmt nicht. Prüfe ihn in den Einstellungen.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Der Schlüssel darf das nicht. Prüfe dein Konto auf platform.claude.com.';
  if (e instanceof Anthropic.RateLimitError) return 'Zu viele Anfragen oder kein Guthaben mehr. Kurz warten oder Guthaben aufladen.';
  if (e instanceof Anthropic.APIConnectionError) return 'Keine Verbindung zur KI. Internet prüfen und nochmal versuchen.';
  if (e instanceof Anthropic.APIError) return `Fehler von der KI (${e.status}). Bitte später nochmal versuchen.`;
  return e?.message || 'Unbekannter Fehler.';
}

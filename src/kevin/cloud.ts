import { createClient, type SupabaseClient } from '@supabase/supabase-js';
// Der "publishable" Schlüssel ist absichtlich öffentlich. Ohne Anmeldung kommt man damit an keine Daten (siehe supabase/kevin.sql).
export const URL_ = import.meta.env.VITE_KEVIN_URL || 'https://diiftjeuklmcjiopaioo.supabase.co';
export const KEY = import.meta.env.VITE_KEVIN_KEY || 'sb_publishable_fiAMOLODLni2TmJQMyS7Cg_rRJm8Vdt';
export const sb: SupabaseClient = createClient(URL_, KEY, { auth: { storageKey: 'projekt-kevin-login', detectSessionInUrl: false } });

export class AiError extends Error { constructor(public code: string, msg: string) { super(msg); } }
export async function ai<T>(aktion: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) throw new AiError('anmelden', 'Für die KI musst du in den Einstellungen angemeldet sein.');
  let r: Response;
  try {
    r = await fetch(`${URL_}/functions/v1/kevin-ai`, {
      method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ aktion, ...body }), signal: AbortSignal.timeout(130_000),
    });
  } catch { throw new AiError('offline', 'Keine Verbindung zur KI. Dein Eintrag ist gespeichert, du kannst es später nochmal versuchen.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new AiError(j?.fehler ?? String(r.status), j?.text ?? (r.status === 404 ? 'Die KI-Funktion ist noch nicht eingerichtet.' : 'Die KI hat gerade nicht geantwortet.'));
  return j as T;
}

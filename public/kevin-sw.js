// PROJEKT KEVIN offline: nur die App-Dateien, niemals persönliche Daten.
const C = 'kevin-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fixed = u.pathname.includes('/assets/');           // Dateiname enthält eine Prüfsumme
  e.respondWith((async () => {
    const c = await caches.open(C), key = e.request.mode === 'navigate' ? u.origin + u.pathname : e.request;
    const old = await c.match(key);
    if (fixed && old) return old;
    try {
      const r = await fetch(e.request);
      if (r.ok && r.type === 'basic') {                      // erst ausliefern, im Hintergrund ablegen
        const copy = r.clone();
        e.waitUntil((async () => {
          const body = await copy.blob();
          await c.put(key, new Response(body, { status: 200, headers: copy.headers }));
          if (e.request.mode !== 'navigate') return;
          const html = await body.text();                    // neue Version: alte Dateien aufräumen
          for (const k of await c.keys()) if (/\/assets\/kevin-/.test(k.url) && !html.includes(k.url.split('/').pop())) await c.delete(k);
        })().catch(() => {}));
      }
      return r;
    } catch (err) { if (old) return old; throw err; }
  })());
});

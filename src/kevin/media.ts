import { photoBlob } from './store.ts';
/** Verkleinert ein Bild und entfernt dabei alle Zusatzdaten wie den Aufnahmeort. */
export async function shrink(src: Blob, max = 1600, q = 0.85): Promise<Blob> {
  const url = URL.createObjectURL(src);
  try {
    const im = new Image(); im.src = url;
    await im.decode().catch(() => { throw new Error('Dieses Bild kann nicht gelesen werden.'); });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q));
    if (!b) throw new Error('Das Bild konnte nicht verarbeitet werden.');
    return b;
  } finally { URL.revokeObjectURL(url); }
}
export const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export async function aiImage(id: string) { const b = await photoBlob(id); if (!b) throw new Error('Das Foto ist auf diesem Gerät nicht verfügbar.'); return base64(await shrink(b, 1200, 0.82)); }

/** Tonaufnahme. Das Audio bleibt nur im Arbeitsspeicher und wird nach dem Umwandeln verworfen. */
export class Recorder {
  private r?: MediaRecorder; private parts: Blob[] = []; private s?: MediaStream;
  async start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Tonaufnahme wird hier nicht unterstützt. Nutze das Mikrofon auf der Tastatur.');
    try { this.s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { throw new Error('Kein Zugriff auf das Mikrofon. Erlaube es in den iPhone-Einstellungen unter Safari.'); }
    const type = ['audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    this.r = new MediaRecorder(this.s, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48000 }); this.parts = [];
    this.r.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); };
    this.r.start(1000);
  }
  stop(): Promise<Blob> {
    return new Promise((ok) => {
      const end = () => { this.s?.getTracks().forEach((t) => t.stop()); ok(new Blob(this.parts, { type: this.r?.mimeType || 'audio/mp4' })); };
      if (!this.r || this.r.state === 'inactive') return end();
      this.r.onstop = end; this.r.stop();
    });
  }
}

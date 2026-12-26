import { clamp } from './util';
/** The story film as random-access frames. Falls back to seeking a video where WebCodecs is missing. */
export class Frames {
  count = 0; total = 250; version = 0; private blobs: Blob[] = []; private cache = new Map<number, { b: ImageBitmap | null }>(); private vid: HTMLVideoElement | null = null; private want = -1; private keep: number;
  constructor(url: string, w: number, h: number) {
    this.keep = w > 1300 ? 26 : 34;
    if ('VideoDecoder' in window && 'OffscreenCanvas' in window) {
      const wk = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' });
      wk.onmessage = e => { const m = e.data; if (m.blob) { this.blobs[m.i] = m.blob; this.count = Math.max(this.count, m.i + 1); this.version++; } else { wk.terminate(); if (m.err && this.count < 200) { console.warn('[film]', m.err); this.useVideo(url); } } };
      wk.onerror = () => this.useVideo(url); wk.postMessage({ url: new URL(url, location.href).href, w, h });
    } else this.useVideo(url);
  }
  private useVideo(url: string) {
    if (this.vid) return; const v = (this.vid = document.createElement('video')); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    v.addEventListener('loadeddata', () => { this.count = this.total; this.version++; }); v.addEventListener('seeked', () => { this.version++; if (this.want >= 0) this.seek(this.want); }); v.load();
  }
  private seek(i: number) { const v = this.vid!, t = (i + 0.5) / 25; this.want = i; if (!v.seeking && Math.abs(v.currentTime - t) > 0.02) v.currentTime = t; }
  private bitmap(i: number) {
    let e = this.cache.get(i);
    if (e) { this.cache.delete(i); this.cache.set(i, e); return e.b; }
    if (!this.blobs[i]) return null; const n = (e = { b: null as ImageBitmap | null }); this.cache.set(i, n);
    createImageBitmap(this.blobs[i]).then(b => { if (this.cache.get(i) === n) { n.b = b; this.version++; } else b.close(); }).catch(() => this.cache.delete(i));
    if (this.cache.size > this.keep) { const k = this.cache.keys().next().value!; this.cache.get(k)!.b?.close(); this.cache.delete(k); }
    return null;
  }
  /** the decoded frame at i, or the closest one already decoded */
  get(i: number, dir = 1): CanvasImageSource | null {
    i = Math.round(clamp(i, 0, Math.max(0, this.count - 1))); if (this.vid) { this.seek(i); return this.vid.readyState >= 2 ? this.vid : null; }
    for (let k = 5; k >= 1; k--) { const q = i + k * (dir || 1); if (q >= 0 && q < this.count) this.bitmap(q); }
    const b = this.bitmap(i); if (b) return b;
    for (let d = 1; d < 24; d++) for (const q of [i - d, i + d]) { const e = this.cache.get(q); if (e?.b) return e.b; }
    return null;
  }
}

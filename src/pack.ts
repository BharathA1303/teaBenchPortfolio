import { clamp } from './util';
export type Head = { n: number; first: number; w: number; h: number; crop?: number; wall?: number[][]; top?: number; low?: number; fill?: number };
const net = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
/** Slow or metered connections get half the frames; the missing ones are blended. */
export const LITE = !!net && (!!net.saveData || /2g|3g/.test(net.effectiveType ?? ''));
/** Frames that can be shown in any order while the file is still arriving. A half-size copy of every 8th frame is always kept,
    so there is something close to show at once, and the sharp frames around the current one replace it. */
export class Pack {
  head: Head | null = null; ready = false; version = 0; private wk: Worker; private keys = new Map<number, ImageBitmap>(); private sharp = new Map<number, ImageBitmap>(); private asked = ''; private last = 0;
  constructor(readonly url: string, private keep: number) {
    this.wk = new Worker(new URL('./pack.worker.ts', import.meta.url), { type: 'module' });
    this.wk.onmessage = e => {
      const m = e.data; if (m.err) { console.warn('[film]', m.err); return; } if (m.head) { this.head = m.head; return; } if (!m.b) return; (m.key ? this.keys : this.sharp).set(m.i, m.b); this.version++; if (this.keys.size >= this.head!.first) this.ready = true;
      if (this.sharp.size > this.keep) { let far = -1, d = -1; for (const k of this.sharp.keys()) { const q = Math.abs(k - this.last); if (q > d) { d = q; far = k; } } this.sharp.get(far)!.close(); this.sharp.delete(far); }
    };
    this.wk.onerror = () => console.warn('[film] frames unavailable'); this.wk.postMessage({ url: new URL(url, location.href).href, lite: LITE });
  }
  dispose() { this.wk.terminate(); this.keys.forEach(b => b.close()); this.sharp.forEach(b => b.close()); this.keys.clear(); this.sharp.clear(); this.ready = false; }
  /** what to draw for a position between frames: one picture, or two mixed; `id` changes when the result does */
  pick(f: number): { a: ImageBitmap; b: ImageBitmap | null; mix: number; id: string } | null {
    if (!this.head) return null; const n = this.head.n; f = clamp(f, 0, n - 1); const near = Math.round(f), dir = near < this.last ? -1 : 1; this.last = near;
    const ask = `${near}${dir}`; if (ask !== this.asked) { this.asked = ask; const w: number[] = []; const add = (i: number) => { if (i >= 0 && i < n && !this.sharp.has(i)) w.push(i); }; add(near); for (let k = 1; k < this.keep * 0.6; k++) { add(near + k * dir); if (k < this.keep * 0.25) add(near - k * dir); } this.wk.postMessage({ wants: w }); }
    let lo = -1, hi = -1; for (let i = Math.floor(f + 1e-4); i >= 0 && i > f - 3; i--) if (this.sharp.has(i)) { lo = i; break; } for (let i = Math.ceil(f - 1e-4); i < n && i < f + 3; i++) if (this.sharp.has(i)) { hi = i; break; }
    if (lo >= 0 && hi > lo) { const mix = Math.round((f - lo) / (hi - lo) * 16) / 16; return mix === 0 ? { a: this.sharp.get(lo)!, b: null, mix: 0, id: 's' + lo } : { a: this.sharp.get(lo)!, b: this.sharp.get(hi)!, mix, id: `s${lo}-${hi}-${mix}` }; }
    if (lo >= 0 || hi >= 0) { const i = lo >= 0 ? lo : hi; return { a: this.sharp.get(i)!, b: null, mix: 0, id: 's' + i }; }
    let best: ImageBitmap | null = null, id = '', d = 1e9; for (const [m, t] of [[this.sharp, 's'], [this.keys, 'k']] as const) for (const [i, b] of m) { const q = Math.abs(i - f); if (q < d) { d = q; best = b; id = t + i; } }
    return best && { a: best, b: null, mix: 0, id };
  }
}

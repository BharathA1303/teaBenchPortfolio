import { clamp } from './util';
export type Head = { n: number; first: number; w: number; h: number; crop?: number; wall?: number[][]; top?: number; low?: number; fill?: number; t?: number[] };
export type Pick = { a: ImageBitmap; b: ImageBitmap | null; mix: number; id: string; near: number };
const net = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
/** Slow or metered connections get half the frames; the missing ones are blended. */
export const SAVE = !!net?.saveData, LITE = !!net && (!!net.saveData || /2g|3g/.test(net.effectiveType ?? ''));
/** Frames that can be shown in any order while the file is still arriving. `all`: every frame is decoded once and stays in memory
    (for small ones). Otherwise only the frames around the current one are, plus a half-size copy of every 8th when `keys` is set. */
export class Pack {
  head: Head | null = null; ready = false; done = false; private wk: Worker; private keys = new Map<number, ImageBitmap>(); private sharp = new Map<number, ImageBitmap>(); private asked = ''; private last = 0; private dir = 1;
  constructor(readonly url: string, private keep: number, private how: 'keys' | 'all' | 'near' = 'keys') {
    this.wk = new Worker(new URL('./pack.worker.ts', import.meta.url), { type: 'module' });
    this.wk.onmessage = e => {
      const m = e.data; if (m.err) { console.warn('[film]', m.err); return; } if (m.head) { this.head = m.head; return; } if (m.done) { this.done = true; return; } if (!m.b) return;
      const to = m.key ? this.keys : this.sharp; to.get(m.i)?.close(); to.set(m.i, m.b); if (this.keys.size + (how === 'keys' ? 0 : this.sharp.size) >= (how === 'near' ? 1 : this.head!.first)) this.ready = true;
      if (how !== 'all' && this.sharp.size > this.keep) { let far = -1, d = -1; for (const k of this.sharp.keys()) { const q = (k - this.last) * this.dir, c = q < 0 ? -q * 2 : q; if (c > d) { d = c; far = k; } } this.sharp.get(far)!.close(); this.sharp.delete(far); }
    };
    this.wk.onerror = () => console.warn('[film] frames unavailable'); this.wk.postMessage({ url: new URL(url, location.href).href, lite: LITE && how === 'keys', how, lanes: clamp((navigator.hardwareConcurrency || 4) - 2, 2, 6) });
  }
  dispose() { this.wk.terminate(); this.keys.forEach(b => b.close()); this.sharp.forEach(b => b.close()); this.keys.clear(); this.sharp.clear(); this.ready = false; }
  /** where a moment of the film lies in the file: fast parts have in-between frames */
  place(t: number) { const T = this.head?.t; if (!T) return t; let a = 0, b = T.length - 1; if (t >= T[b]) return b; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; } return a + clamp((t - T[a]) / (T[b] - T[a])); }
  /** what to draw for a position between frames: one picture, or two mixed; `id` changes when the result does, `near` is how far off it is.
      `speed` in frames a second: at a fast flick every 2nd or 3rd frame is asked for, so decoding keeps up */
  pick(f: number, speed = 0): Pick | null {
    if (!this.head) return null; const n = this.head.n; f = clamp(f, 0, n - 1); const near = Math.round(f); if (near !== this.last) this.dir = near < this.last ? -1 : 1; this.last = near; const dir = this.dir;
    if (this.how !== 'all') { const st = Math.min(3, 1 + Math.floor(Math.abs(speed) / 70)), ask = `${near}|${dir}|${st}`; if (ask !== this.asked) { this.asked = ask; const w: number[] = [], add = (i: number) => { if (i >= 0 && i < n && !this.sharp.has(i) && !w.includes(i)) w.push(i); }; if (st === 1) add(near); const base = Math.round(near / st) * st; for (let k = 0; k < this.keep * 0.65; k++) { add(base + k * dir * st); if (k && k < this.keep * 0.25) add(base - k * dir * st); } this.wk.postMessage({ wants: w, at: clamp(near + speed * 0.25, 0, n - 1), dir }); } }
    let lo = -1, hi = -1; for (let i = Math.floor(f + 1e-4); i >= 0 && i > f - 4; i--) if (this.sharp.has(i)) { lo = i; break; } for (let i = Math.ceil(f - 1e-4); i < n && i < f + 4; i++) if (this.sharp.has(i)) { hi = i; break; }
    if (lo >= 0 && hi > lo) { const m = (f - lo) / (hi - lo), mix = Math.round(clamp(this.how === 'near' ? (m - 0.5) * 2.2 + 0.5 : m) * 16) / 16; if (mix === 0 || mix === 1) { const i = mix ? hi : lo; return { a: this.sharp.get(i)!, b: null, mix: 0, id: 's' + i, near: 0 }; } return { a: this.sharp.get(lo)!, b: this.sharp.get(hi)!, mix, id: `s${lo}-${hi}-${mix}`, near: 0 }; }
    let best: ImageBitmap | null = null, id = '', d = 1e9; for (const [m, t] of [[this.sharp, 's'], [this.keys, 'k']] as const) for (const [i, b] of m) { const q = Math.abs(i - f); if (q < d) { d = q; best = b; id = t + i; } }
    return best && { a: best, b: null, mix: 0, id, near: d };
  }
}

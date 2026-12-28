import { $, RM, clamp } from './util';
/* The falling tea. Chips cut from the film drop one after another for as long as the visitor stays: there is no clip to restart.
   Sizes and places are in the film's own 1920 x 1080 pixels. */
type Chip = { i: number; x: number; y: number; v: number; dx: number; a: number; va: number; t: number; vt: number; s: number; out: number };
const X = 800, WIDE = 290, LOW = 480, CX = 953, PILE = [400, 390, 361, 304, 261, 212, 170, 137, 113, 95, 81, 67], G = 620, CELL = 52;
export class Chips {
  private cv = $<HTMLCanvasElement>('chips'); private g = this.cv.getContext('2d')!; private img = new Image(); private list: Chip[] = []; private top = 150; private k = 1; private due = 0; private n = 0; private drawn = false; private on = false;
  constructor() { this.img.src = '/film/chips.webp'; }
  /** `from`: the height on screen under which the tea appears */
  place(r: { x: number; y: number; w: number }, dpr: number, from: number) {
    const k = r.w / 1920; this.top = clamp((from - r.y) / k - 24, 0, 270); this.k = k * dpr; const h = LOW - this.top; this.cv.width = Math.round(WIDE * this.k); this.cv.height = Math.round(h * this.k);
    Object.assign(this.cv.style, { left: `${r.x + X * k}px`, top: `${r.y + this.top * k}px`, width: `${WIDE * k}px`, height: `${h * k}px` }); this.list = []; this.drawn = false; for (let i = 0; i < 90; i++) this.move(1 / 45, 400, true);
  }
  private move(dt: number, pile: number, more: boolean) {
    if (more) for (this.due -= dt; this.due <= 0; this.due += 0.009 + Math.random() * 0.006) {
      const q = (Math.random() + Math.random() + Math.random()) / 1.5 - 1, R = Math.random; // most of them near the middle
      this.list.push({ i: (this.n = (this.n + 1 + Math.floor(R() * 6)) % 24), x: CX - 6 + q * 98, y: this.top - 8 - R() * 16, v: 150 + R() * 70, dx: -q * 14 + (R() - 0.5) * 16, a: R() * 6.3, va: (R() - 0.5) * 5, t: R() * 6.3, vt: 1.5 + R() * 4, s: 0.72 + R() * 0.42, out: 0 });
    }
    this.list = this.list.filter(c => {
      if (c.out) { c.out += dt; c.y += 26 * dt; return c.out < 0.12; }
      c.v += G * dt; c.y += c.v * dt; c.x += c.dx * dt; c.a += c.va * dt; c.t += c.vt * dt; if (c.y > pile + 8 + Math.pow(Math.abs(c.x - CX) / 96, 1.5) * 46) c.out = 0.001; return true;
    });
  }
  /** `f`: the film's place; once the mill rises no new tea falls and the last chips land on it */
  tick(dt: number, f: number, seen: boolean) {
    const go = seen && f < 11 && this.img.complete && !!this.img.naturalWidth; if (go !== this.on) { this.on = go; this.cv.style.opacity = go ? '1' : '0'; } if (!go || (RM && this.drawn)) return;
    const pile = PILE[Math.floor(f)] + ((PILE[Math.floor(f) + 1] ?? 60) - PILE[Math.floor(f)]) * (f % 1); if (!RM) this.move(Math.min(dt, 0.04), pile, f < 2.5); this.drawn = true;
    const { g, k } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    for (const c of this.list) {
      const y = c.y - this.top, tilt = 0.4 + 0.6 * Math.abs(Math.cos(c.t)), o = clamp((y - 22) / 62) * (1 - c.out / 0.12); if (o <= 0) continue; const cs = Math.cos(c.a) * k * c.s, sn = Math.sin(c.a) * k * c.s;
      g.globalAlpha = o; g.setTransform(cs * tilt, sn * tilt, -sn, cs, (c.x - X) * k, y * k); g.drawImage(this.img, c.i % 6 * CELL, Math.floor(c.i / 6) * CELL, CELL, CELL, -CELL / 2, -CELL / 2, CELL, CELL);
    } g.globalAlpha = 1;
  }
}

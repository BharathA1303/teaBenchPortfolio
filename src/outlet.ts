import type { Pack } from './pack';
import { RM, clamp } from './util';
export type Format = 'kiosk' | 'takeaway' | 'dinein';
/* Frames in the outlet pack: it comes together 0-83, turns 84-91, then changes into a kiosk 92-105 or a dine-in outlet 106-119. */
const BUILT = 83, TURN = 8, MORPH = 14;
/** The 3D outlet, played from frames drawn in advance. */
export class OutletView {
  format: Format = 'takeaway'; build = 0; private turn = 0; private m = 0; private seen = '';
  constructor(private cv: HTMLCanvasElement, private g = cv.getContext('2d')!) {}
  /** follows the wanted state; `speed` caps how much is built per second */
  step(dt: number, build: number, turn: number, speed = 99) {
    const k = RM ? 1 : 1 - Math.exp(-dt * 13), move = (build - this.build) * k; this.build += clamp(move, -dt * speed, dt * speed); if (Math.abs(build - this.build) < 0.002) this.build = build; this.turn += (turn - this.turn) * k; if (Math.abs(turn - this.turn) < 0.01) this.turn = turn;
    const goal = this.build < 0.995 ? 0 : { kiosk: -1, takeaway: 0, dinein: 1 }[this.format], s = RM ? 9 : dt / (goal === 0 && this.build < 0.995 ? 0.2 : 0.6); this.m += clamp(goal - this.m, -s, s);
  }
  private at() { const t = Math.abs(this.m) * MORPH; if (t > 0.01) { const f = clamp(t - 1, 0, MORPH - 1); return (this.m < 0 ? 92 : 106) + f; } return this.build < 1 ? this.build * BUILT : BUILT + this.turn * TURN; }
  clear() { if (this.seen) { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.cv.width, this.cv.height); this.seen = ''; } }
  /** draws into the space from `top` to `low` (css px), centred on `x` */
  draw(pack: Pack, w: number, x: number, top: number, low: number) {
    const p = pack.pick(Math.round(this.at())); if (!p) return; const img = p.b && p.mix >= 0.5 ? p.b : p.a, h = pack.head!, id = `${p.id}|${x | 0}|${top | 0}|${low | 0}|${this.cv.width}`; if (id === this.seen) return; this.seen = id;
    const g = this.g, d = this.cv.width / this.cv.clientWidth, s = Math.min(w / (h.w * h.fill!), (low - top) / (h.h * (h.low! - h.top!))), iw = h.w * s, ih = h.h * s, X = x - iw / 2, Y = (top + low) / 2 - ih * (h.top! + h.low!) / 2;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.cv.clientWidth, this.cv.clientHeight); g.drawImage(img, X, Y, iw, ih);
  }
}

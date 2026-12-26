import type { Frames } from './frames';
import { $, RM, clamp, eio, eout, lerp, seg } from './util';
/* One continuous film pinned behind the page: the mill comes apart, the tea falls, the kettle pours, the bowl drips.
   Beats in frames (25 fps): explode 0-50, crane down and kettle in 50-104, pour 104-178, down to the pool 178-249. */
const FA = 50, FB = 104, FP = 178, POUR = 2.6;
type R = { x: number; y: number; w: number; h: number };
const WALL = '#EADBCC';

export class Film {
  private W = 0; private H = 0; private mob = false; private dpr = 1; private r!: R; private drawn = -1; private seen = -1; private pour = 0; private ready = false;
  private cv = $<HTMLCanvasElement>('cf'); private g = this.cv.getContext('2d')!; private probe = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 2; return c.getContext('2d', { willReadFrequently: true })!; })();
  private s1 = $('home'); private s2 = $('learn'); private s3 = $('sip'); private loop1 = $<HTMLVideoElement>('loop1'); private loop3 = $<HTMLVideoElement>('loop3');
  private out = [...document.querySelectorAll<HTMLElement>('#f1 > *, #f2 > *')];
  constructor(private frames: Frames | null, small: boolean) {
    const m = small ? '-m' : ''; if (RM) { this.loop1.remove(); this.loop3.remove(); } else { this.loop1.src = `/film/hero${m}.mp4`; this.loop3.src = `/film/sip${m}.mp4`; this.loop1.play().catch(() => {}); }
    setTimeout(() => (this.ready = true), 1900); this.resize();
  }
  /** where the 16:9 picture sits on screen: covering on desktop, the lower part of the screen on phones */
  private rect(): R {
    const { W, H } = this; let r: R;
    if (!this.mob) { const s = Math.max(W / 1920, H / 1080), w = 1920 * s, h = 1080 * s; r = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
    else { const h = Math.max(H * 0.58, W * 1.2 * 9 / 16), w = h * 16 / 9; r = { x: W / 2 - w / 2, y: H - h, w, h }; }
    const k = 0.012; return { x: r.x - r.w * k, y: r.y - r.h * k, w: r.w * (1 + 2 * k), h: r.h * (1 + 2 * k) };
  }
  resize() {
    this.W = document.documentElement.clientWidth; this.H = $('film').clientHeight; const { W, H } = this; this.mob = matchMedia('(max-width:900px),(max-aspect-ratio:9/10)').matches; this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.r = this.rect(); this.drawn = -1;
    const place = (e: HTMLElement | null, r: R) => e && Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    ['still1', 'still2', 'still3', 'word'].forEach(i => place($(i), this.r)); if (!RM) { place(this.loop1, this.r); place(this.loop3, this.r); }
    document.documentElement.style.setProperty('--fw', this.r.w + 'px');
    document.querySelectorAll<HTMLElement>('.wallfade').forEach(f => { const r = this.r, c = WALL; f.style.cssText = this.mob ? `display:block;top:${r.y - 1}px;height:${r.h * 0.3}px;background:linear-gradient(${c},${c}00)` : ''; });
    $('film').style.background = this.mob ? WALL : '';
  }
  private wall(b: CanvasImageSource) { // phones: the wall above the film follows the film's own top edge
    const p = this.probe; p.drawImage(b, 0, 40, 160, 20, 0, 0, 8, 2); p.drawImage(b, ((b as ImageBitmap).width || 1280) * 0.62 - 40, 40, 80, 20, 8, 0, 8, 2);
    const d = p.getImageData(0, 0, 8, 2).data; let r = 0, g = 0, l = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; l += d[i + 2]; } const n = d.length / 4, c = `${r / n | 0},${g / n | 0},${l / n | 0}`;
    $('film').style.background = `rgb(${c})`; $('fdf').style.background = `linear-gradient(rgb(${c}),rgba(${c},0))`;
  }
  private play(v: HTMLVideoElement, on: boolean) { if (RM) return; if (on) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }
  tick(dt: number) {
    const { H } = this, F = this.frames, t1 = this.s1.getBoundingClientRect(), t2 = this.s2.getBoundingClientRect(), t3 = this.s3.getBoundingClientRect(); if (t3.bottom < H - 2 && t3.top < 0) { this.play(this.loop3, false); this.play(this.loop1, false); $('film').style.visibility = 'hidden'; return; }
    $('film').style.visibility = '';
    if (this.ready) { // words blur away as they pass under the nav
      const a = this.mob ? 0 : H * 0.02, b = this.mob ? 70 : H * 0.02 + Math.max(56, H * 0.09), tops = this.out.map(e => e.getBoundingClientRect().top); this.out.forEach((e, i) => { const o = seg(tops[i], a, b); e.style.opacity = o > 0.999 ? '' : String(o); e.style.filter = o > 0.999 || o === 0 ? '' : `blur(${(1 - o) * 9}px)`; });
    }
    const p1 = clamp(-t1.top / (t1.height - H)), live = !!F && F.count > FB + 6, whole = !!F && F.count > 245, idle = p1 < 0.004 || !live;
    if (this.mob) { const o = 1 - seg(p1, 0.06, 0.26), s = $('quick').parentElement!; s.style.opacity = p1 > 0.06 ? String(o) : ''; s.style.pointerEvents = o < 0.3 ? 'none' : ''; }
    const vis = (e: HTMLElement, on: boolean) => { const o = on ? '1' : '0'; if (e.style.opacity !== o) e.style.opacity = o; };
    vis($('still1'), idle); vis($('fd1'), idle); if (!RM) vis(this.loop1, idle); this.play(this.loop1, idle && t1.bottom > 0);
    const arrive = clamp(1 - t2.top / H), q = clamp(1 - t3.top / H), p3 = clamp(-t3.top / (t3.height - H));
    this.pour = clamp(this.pour + (arrive > 0.985 ? dt / POUR : -dt / 0.9));
    const fp = arrive < 0.985 && this.pour === 0 ? lerp(FA, FB, eio(arrive)) : FB + this.pour * (FP - FB), f = arrive <= 0 ? p1 * FA : q > 0 ? lerp(fp, 249, eio(q)) : fp;
    const dock = q > 0.995 && whole, show = live && !idle && !dock; vis(this.cv, show); vis($('fdf'), show); vis($('still2'), !live);
    if (show && (Math.round(f) !== this.drawn || F!.version !== this.seen)) {
      const b = F!.get(f, Math.sign(f - this.drawn) || 1); this.drawn = Math.round(f); this.seen = F!.version;
      if (b) { this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.g.drawImage(b, this.r.x, this.r.y, this.r.w, this.r.h); if (this.mob) this.wall(b); }
    }
    const e = eout(seg(p1, 0.3, 1)), wd = $('word'); wd.style.opacity = String(seg(p1, 0.3, 0.6)); wd.style.transform = `translateY(${(1 - e) * H * 0.4}px)`;
    // the last frame of the film is the first frame of the loop; then the menu rises over it
    const sip = dock || !live; vis($('still3'), sip); if (!RM) vis(this.loop3, sip); vis($('fd3'), sip); $('sipwrap').style.background = this.mob && sip ? WALL : '';
    this.play(this.loop3, sip && t3.top < H); $('f3').style.marginTop = -p3 * H * (this.mob ? 0.02 : 0.1) + 'px';
  }
}

/* The same bowl beside the form: each finished answer pours more water in. */
const LV = [108, 122, 131, 140, 149, 158, 168];
export class Brew {
  target = 0; private f = LV[0]; private w = 1; private h = 1; private last = -1; private seen = -1; private t = 0; private cv = $<HTMLCanvasElement>('brew'); private g = this.cv.getContext('2d')!;
  constructor(private frames: Frames) { this.resize(); }
  resize() { const d = Math.min(devicePixelRatio || 1, 1.5); this.w = this.cv.clientWidth; this.h = this.cv.clientHeight; this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.last = -1; }
  tick(dt: number) {
    if (this.frames.count < 170) return; const r = this.cv.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
    const n = Math.round(this.target * 6), goal = LV[n]; this.t += dt; if (RM) this.f = goal; else this.f += clamp(goal - this.f, -dt * 70, dt * 13);
    const rest = Math.abs(goal - this.f) < 0.01, sway = rest && !RM && n > 0 && n < 6 ? Math.abs(((this.t * 9) % 10) - 5) : 0, i = Math.round(this.f + sway);
    if (i === this.last && this.seen === this.frames.version) return; const b = this.frames.get(i, 1); if (!b) return; const { w, h } = this, mob = matchMedia('(max-width:900px),(max-aspect-ratio:9/10)').matches; this.last = i; this.seen = this.frames.version;
    const fw = mob ? Math.max(w * 1.75, h * 16 / 9) : Math.max(w * 1.08, h * 16 / 9), fh = fw * 9 / 16, x = (mob ? w * 0.5 : w * 0.275) - fw * 0.5, y = mob ? (h - fh) * 0.42 : 0; const d = this.cv.width / w;
    this.g.setTransform(d, 0, 0, d, 0, 0); this.g.drawImage(b, x - fw * 0.012, y - fh * 0.012, fw * 1.024, fh * 1.024); this.cv.classList.add('on');
  }
}

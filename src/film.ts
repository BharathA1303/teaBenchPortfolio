import { LITE, Pack } from './pack';
import { $, RM, clamp, eio, eout, lerp, seg } from './util';
/* One continuous film pinned behind the page: the mill comes apart, the tea falls, the kettle pours, the bowl drips.
   Beats in frames (25 fps): explode 0-50, crane down and kettle in 50-104, pour 104-178, down to the pool 178-249. */
const FA = 50, FB = 104, FP = 178, POUR = 2.6;
type R = { x: number; y: number; w: number; h: number };
const WALL = '#EADBCC';

export class Film {
  private W = 0; private H = 0; private mob = false; private dpr = 1; private r!: R; private seen = ''; private f = 0; private pack: Pack | null = null; private begun = false; private pour = 0; private ready = false;
  private cv = $<HTMLCanvasElement>('cf'); private g = this.cv.getContext('2d')!;
  private s1 = $('home'); private s2 = $('learn'); private s3 = $('sip'); private loop1 = $<HTMLVideoElement>('loop1'); private loop3 = $<HTMLVideoElement>('loop3');
  private out = [...document.querySelectorAll<HTMLElement>('#f1 > *, #f2 > *')];
  constructor(private small: boolean) {
    if (RM || LITE) { this.loop1.remove(); this.loop3.remove(); this.still = true; }
    setTimeout(() => (this.ready = true), 1900); this.resize();
  }
  private still = false;
  /** the first screen is a picture; the story film starts to arrive once that is up, and the moving loop after its first pass */
  begin() { this.begun = true; this.load(); }
  private load() { // phones see only the middle of the picture, so they get a narrower film
    if (!this.begun) return; const url = `/film/story${this.mob && this.W / this.r.w <= 0.57 ? '-m' : ''}.v2.bin`; if (this.pack?.url === url) return; this.pack?.dispose(); this.pack = new Pack(url, url.includes('-m') ? 26 : 22); this.seen = '';
  }
  get loaded() { return !!this.pack?.ready; }
  private source(v: HTMLVideoElement, name: string) { if (!this.still && !v.src) v.src = `/film/${name}${this.small ? '-m' : ''}.mp4`; }
  /** where the 16:9 picture sits on screen: covering on desktop, the lower part of the screen on phones */
  private rect(): R {
    const { W, H } = this; let r: R;
    if (!this.mob) { const s = Math.max(W / 1920, H / 1080), w = 1920 * s, h = 1080 * s; r = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
    else { const h = Math.max(H * 0.58, W * 1.2 * 9 / 16), w = h * 16 / 9; r = { x: W / 2 - w / 2, y: H - h, w, h }; }
    const k = 0.012; return { x: r.x - r.w * k, y: r.y - r.h * k, w: r.w * (1 + 2 * k), h: r.h * (1 + 2 * k) };
  }
  resize() {
    this.W = document.documentElement.clientWidth; this.H = $('film').clientHeight; const { W, H } = this; this.mob = matchMedia('(max-width:900px),(max-aspect-ratio:9/10)').matches; this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.r = this.rect(); this.seen = '';
    const place = (e: HTMLElement | null, r: R) => e && Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    ['still1', 'still2', 'still3', 'word'].forEach(i => place($(i), this.r)); if (!this.still) { place(this.loop1, this.r); place(this.loop3, this.r); }
    document.documentElement.style.setProperty('--fw', this.r.w + 'px');
    document.querySelectorAll<HTMLElement>('.wallfade').forEach(f => { const r = this.r, c = WALL; f.style.cssText = this.mob ? `display:block;top:${r.y - 1}px;height:${r.h * 0.3}px;background:linear-gradient(${c},${c}00)` : ''; });
    $('film').style.background = this.mob ? WALL : ''; this.load();
  }
  private play(v: HTMLVideoElement, on: boolean) { if (this.still || !v.src) return; if (on) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }
  tick(dt: number) {
    const { H } = this, F = this.pack, t1 = this.s1.getBoundingClientRect(), t2 = this.s2.getBoundingClientRect(), t3 = this.s3.getBoundingClientRect(); if (t3.bottom < H - 2 && t3.top < 0) { this.play(this.loop3, false); this.play(this.loop1, false); $('film').style.visibility = 'hidden'; return; }
    $('film').style.visibility = '';
    if (this.ready) { // words blur away as they pass under the nav
      const a = this.mob ? 0 : H * 0.02, b = this.mob ? 70 : H * 0.02 + Math.max(56, H * 0.09), tops = this.out.map(e => e.getBoundingClientRect().top); this.out.forEach((e, i) => { const o = seg(tops[i], a, b); e.style.opacity = o > 0.999 ? '' : String(o); if (!this.mob) e.style.filter = o > 0.999 || o === 0 ? '' : `blur(${(1 - o) * 9}px)`; });
    }
    const p1 = clamp(-t1.top / (t1.height - H)), live = !!F?.ready, idle = !live || (p1 < 0.004 && this.f < 0.4); if (live) this.source(this.loop1, 'hero'); if (live && t2.top < H * 0.9) this.source(this.loop3, 'sip');
    if (this.mob) { const o = 1 - seg(p1, 0.06, 0.26), s = $('quick').parentElement!; s.style.opacity = p1 > 0.06 ? String(o) : ''; s.style.pointerEvents = o < 0.3 ? 'none' : ''; }
    const vis = (e: HTMLElement, on: boolean) => { const o = on ? '1' : '0'; if (e.style.opacity !== o) e.style.opacity = o; };
    vis($('still1'), idle); vis($('fd1'), idle); if (!this.still) vis(this.loop1, idle); this.play(this.loop1, idle && t1.bottom > 0);
    const arrive = clamp(1 - t2.top / H), q = clamp(1 - t3.top / H), p3 = clamp(-t3.top / (t3.height - H));
    this.pour = clamp(this.pour + (arrive > 0.985 ? dt / POUR : -dt / 0.9));
    const fp = arrive < 0.985 && this.pour === 0 ? lerp(FA, FB, eio(arrive)) : FB + this.pour * (FP - FB), f = arrive <= 0 ? p1 * FA : q > 0 ? lerp(fp, 249, eio(q)) : fp;
    // the picture glides to where the scroll is, instead of jumping frame by frame
    const goal = Math.round(f), gap = goal - this.f; this.f = !live || RM || Math.abs(gap) > 110 || Math.abs(gap) < 0.06 ? goal : this.f + gap * (1 - Math.exp(-dt * (this.mob ? 15 : 20)));
    const dock = live && q > 0.995 && this.f > 247.5, show = live && !idle && !dock; vis(this.cv, show); vis($('still2'), !live); vis($('fd2'), !live);
    if (show || live && idle) { const p = F!.pick(this.f); if (show && p && p.id !== this.seen) { this.seen = p.id; this.paint(p); } }
    const e = eout(seg(p1, 0.3, 1)), wd = $('word'); wd.style.opacity = String(seg(p1, 0.3, 0.6)); wd.style.transform = `translateY(${(1 - e) * H * 0.4}px)`;
    // the last frame of the film is the first frame of the loop; then the menu rises over it
    const sip = dock || !live; vis($('still3'), sip); if (!this.still) vis(this.loop3, sip); vis($('fd3'), sip); $('sipwrap').style.background = this.mob && sip ? WALL : '';
    this.play(this.loop3, sip && t3.top < H); $('f3').style.marginTop = -p3 * H * (this.mob ? 0.02 : 0.1) + 'px';
  }
  private paint(p: NonNullable<ReturnType<Pack['pick']>>) {
    const g = this.g, h = this.pack!.head!, w = this.r.w * h.crop!, x = this.r.x + (this.r.w - w) / 2, { y, h: ht } = this.r; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.drawImage(p.a, x, y, w, ht); if (p.b) { g.globalAlpha = p.mix; g.drawImage(p.b, x, y, w, ht); g.globalAlpha = 1; }
    if (this.mob) { // the wall above the film carries on in the film's own colour
      const c = h.wall![Math.round(this.f)].join(), v = g.createLinearGradient(0, y + 1, 0, y + ht * 0.3); v.addColorStop(0, `rgb(${c})`); v.addColorStop(1, `rgba(${c},0)`); g.fillStyle = `rgb(${c})`; g.fillRect(0, 0, this.W, y + 1); g.fillStyle = v; g.fillRect(0, y + 1, this.W, ht * 0.3);
    }
  }
}

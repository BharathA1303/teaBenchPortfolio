import { LITE, Pack, SAVE, type Pick } from './pack';
import { Chips } from './chips';
import { $, RM, clamp, eout, seg, smooth } from './util';
/* The opening is one pinned scene and scroll is its only clock: the mill comes apart, the tea falls, the kettle pours, the bowl drips.
   Every time below is a scroll distance in % of the screen height. */
const LAST = 237;
const KEYS: [number, number][] = [[8, 0], [118, 45], [214, 98], [334, 169], [360, 190], [428, LAST]];
const LEARN = 226, SIP = 446, END = 462, MOB = 0.82;
type R = { x: number; y: number; w: number; h: number };
const WALL: Record<string, string> = { fd1: '#F1E6E0', fd2: '#EADBCC', fd3: '#F3E4D9' }; // the film's own wall colour at each still
const frameAt = (s: number) => { for (let i = 1; i < KEYS.length; i++) if (s < KEYS[i][0]) { const [a, f] = KEYS[i - 1], [b, g] = KEYS[i]; return f + (g - f) * clamp((s - a) / (b - a)); } return LAST; };

export class Film {
  private W = 0; private H = 0; private mob = false; private dpr = 1; private r!: R; private seen = ''; private f = 0; private speed = 0; private clear = 0; private calm = 0; private was = -1; private lo: Pack | null = null; private hi: Pack | null = null;
  private cv = $<HTMLCanvasElement>('cf'); private g = this.cv.getContext('2d')!; private box = $('home'); private stage = this.box.firstElementChild as HTMLElement; private loop3 = $<HTMLVideoElement>('loop3'); private twin = this.loop3.cloneNode() as HTMLVideoElement; private still = false; private chips = new Chips(); private rest = 0;
  constructor(private small: boolean, private direct: boolean) { if (RM || LITE) { this.loop3.remove(); this.still = true; } else { this.twin.id = 'twin'; this.loop3.after(this.twin); } this.resize(); }
  /** a light copy of the whole film comes first and stays in memory, so the picture can always follow the scroll; the sharp frames come after it */
  private load() {
    if (RM) return; const m = this.mob && this.W / this.r.w <= 0.57 ? '-m' : '', url = `/film/story${m}-lo.v4.bin`; if (this.lo?.url === url) return;
    this.lo?.dispose(); this.hi?.dispose(); this.hi = null; this.lo = new Pack(url, 0, 'all'); this.seen = '';
  }
  private source(v: HTMLVideoElement, name: string) { if (!this.still && !v.src) v.src = `/film/${name}${this.small ? '-m' : ''}.mp4`; }
  /** where the 16:9 picture sits on screen: covering on desktop, the lower part of the screen on phones */
  private rect(): R {
    const { W, H } = this; let r: R;
    if (!this.mob) { const s = Math.max(W / 1920, H / 1080), w = 1920 * s, h = 1080 * s; r = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
    else { const h = Math.max(H * 0.58, W * 1.2 * 9 / 16), w = h * 16 / 9; r = { x: W / 2 - w / 2, y: H - h, w, h }; }
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.ceil(r.w), h: Math.ceil(r.h) }; // whole pixels: at 1920 wide the film is shown exactly as it is
  }
  resize() {
    this.W = document.documentElement.clientWidth; this.H = this.stage.clientHeight; const { W, H } = this; this.mob = matchMedia('(max-width:900px),(max-aspect-ratio:9/10)').matches; this.dpr = Math.min(devicePixelRatio || 1, this.mob ? 2 : 1.5);
    const k = this.mob ? MOB : 1; this.box.style.height = `${END * k + 200}vh`; $('learn').style.top = `${LEARN * k}vh`; $('sip').style.top = `${SIP * k}vh`;
    this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.r = this.rect(); this.seen = ''; this.was = -1;
    const place = (e: HTMLElement | null, r: R) => e && Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    ['still1', 'still2', 'still3', 'word'].forEach(i => place($(i), this.r)); if (!this.still) { place(this.loop3, this.r); place(this.twin, this.r); }
    this.chips.place(this.r, this.dpr, this.mob ? this.r.y + this.r.h * 0.07 : 92);
    document.documentElement.style.setProperty('--fw', this.r.w + 'px');
    document.querySelectorAll<HTMLElement>('.wallfade').forEach(f => { const r = this.r, c = WALL[f.id]; if (f.id !== 'fd2') f.parentElement!.style.background = this.mob ? c : ''; f.style.cssText = this.mob ? `display:block;top:${Math.floor(r.y) - 1}px;height:${Math.ceil(r.h * 0.3)}px;background:linear-gradient(${c} 2px,${c}00)` : ''; });
    this.load();
  }
  private play(v: HTMLVideoElement, on: boolean) { if (this.still || !v.src) return; if (on) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }
  /** two copies of the short sip clip take turns, each fading in before the other ends */
  private sip(on: boolean) {
    const a = this.loop3, b = this.twin, up = b.dataset.up === '1', cur = up ? b : a, next = up ? a : b; if (this.still || !a.src) return; if (!on) { this.play(a, false); this.play(b, false); return; }
    this.play(cur, true); if (cur.currentTime > 1) this.source(b, 'sip'); if (cur.duration && cur.currentTime > cur.duration - 0.75 && next.readyState > 1) { next.currentTime = 0; this.play(next, true); b.dataset.up = up ? '0' : '1'; b.style.opacity = up ? '0' : '1'; }
  }
  private show(e: HTMLElement, o: number, y = 0) { const s = o.toFixed(3), t = y && !RM ? `translate3d(0,${y.toFixed(1)}px,0)` : ''; if (e.style.opacity !== s) { e.style.opacity = s; e.style.visibility = o < 0.004 ? 'hidden' : 'visible'; e.style.pointerEvents = o < 0.5 ? 'none' : ''; } if (e.style.transform !== t) e.style.transform = t; }
  tick(dt: number) {
    const { H } = this, t = this.box.getBoundingClientRect(), s = -t.top / H * 100 / (this.mob ? MOB : 1);
    if (t.bottom < 0) { this.sip(false); return; }
    if (this.lo?.done && !this.hi && !SAVE) { const m = this.lo.url.includes('-m-'); this.hi = new Pack(this.lo.url.replace('-lo', ''), m ? 34 : 24, 'near'); } if ((this.hi?.ready && this.rest > 1.4) || s > 390) this.source(this.loop3, 'sip'); // fetched while the page stands still
    // film: with smoothed wheel scrolling it follows exactly; on touch it glides over the finger's small jumps
    const goal = frameAt(s), old = this.f, gap = goal - old; this.f = this.direct || RM || Math.abs(gap) < 0.03 ? goal : old + gap * (1 - Math.exp(-dt * 16)); if (dt) this.speed += ((this.f - old) / dt - this.speed) * Math.min(1, dt * 12);
    const live = !!this.lo?.ready, idle = this.f < 0.3, end = RM ? s > 372 : this.f > LAST - 0.4; if (live && !idle) this.draw(dt); else if (this.hi && idle) { const p = this.hi.pick(0); this.clear = p && p.near < 1 ? 1 : 0; }
    const on = (e: HTMLElement, v: boolean) => { const c = v ? '1' : '0'; if (e.style.opacity !== c) e.style.opacity = c; };
    on(this.cv, live && !idle); on($('still2'), !live && s > 130); on($('fd2'), !live && s > 130); on($('sipbox'), end); this.sip(end); this.chips.tick(dt, this.f, s < 60);
    this.rest = Math.abs(goal - old) > 0.004 ? Math.max(0, this.rest - dt * 8) : Math.min(1.5, this.rest + dt * 4);
    if (Math.abs(s - this.was) < 0.02) return; this.was = s;
    // words fade in and out in place, each clear of the next
    const inn = (a: number, b: number) => smooth(seg(s, a, b)), rise = (a: number, b: number) => (1 - eout(seg(s, a, b))) * H * 0.07;
    this.show($('act1'), 1 - inn(3, 24), -seg(s, 0, 24) * H * (this.mob ? 0.015 : 0.07));
    this.show($('word'), RM ? 0 : inn(38, 62) * (1 - inn(112, 134)), rise(38, 70) - inn(112, 134) * H * 0.05);
    this.show($('act2'), inn(192, 216) * (1 - inn(330, 350)), rise(192, 222) - inn(330, 350) * H * 0.05);
    this.show($('healthy'), inn(396, 420), rise(396, 428)); this.show($('sipw'), inn(410, 436), rise(410, 444));
  }
  /** sharp frame when it is there; the light copy while it is not. Going back to sharp waits a moment and fades, so the picture never flickers */
  private draw(dt: number) {
    const f = this.f + (Math.round(this.f) - this.f) * smooth(clamp(this.rest - 0.5)); // standing still: always one whole, crisp picture
    const lo = this.lo!.pick(this.lo!.place(f)), hi = this.hi?.head ? this.hi.pick(this.hi.place(f), this.speed * 1.6) : null, good = !!hi && hi.near < 0.8 + Math.min(4, Math.abs(this.speed) * 0.045); // in quick motion a sharp frame a moment off beats a soft one
    this.calm = good ? this.calm + dt : 0; this.clear = !good ? 0 : this.clear > 0 || this.calm > 0.07 || Math.abs(this.speed) < 6 ? Math.min(1, this.clear + dt / 0.14) : 0;
    const full = this.clear >= 1, id = `${full ? '' : lo?.id}|${this.clear > 0 ? hi!.id : ''}|${this.clear.toFixed(2)}`; if (id === this.seen) return; this.seen = id;
    if (!full && lo) this.paint(lo, 1); if (this.clear > 0) this.paint(hi!, this.clear); if (this.mob) this.wall();
  }
  private paint(p: Pick, o: number) {
    const g = this.g, w = this.r.w * (this.lo!.head!.crop ?? 1), x = this.r.x + (this.r.w - w) / 2, { y, h } = this.r; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.imageSmoothingQuality = 'high';
    g.globalAlpha = o; g.drawImage(p.a, x, y, w, h); if (p.b) { g.globalAlpha = o * p.mix; g.drawImage(p.b, x, y, w, h); } g.globalAlpha = 1;
  }
  private wall() { // phones: the wall above the film carries on in the film's own colour
    const g = this.g, y = Math.ceil(this.r.y), h = this.r.h, k = this.lo!.head!.wall!, i = clamp(this.lo!.place(this.f), 0, k.length - 1), a = k[Math.floor(i)], b = k[Math.ceil(i)], c = a.map((v, n) => Math.round(v + (b[n] - v) * (i % 1))).join(), v = g.createLinearGradient(0, y + 1, 0, y + h * 0.3);
    v.addColorStop(0, `rgb(${c})`); v.addColorStop(1, `rgba(${c},0)`); g.fillStyle = `rgb(${c})`; g.fillRect(0, 0, this.W, y + 1); g.fillStyle = v; g.fillRect(0, y + 1, this.W, h * 0.3);
  }
}

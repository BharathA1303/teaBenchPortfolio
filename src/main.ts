import Lenis from 'lenis';
import { $, RM, clamp, seg, smooth } from './util';
import { initForm } from './form';
import { initSections } from './sections';
import { Brew, Film } from './film';
import { Frames } from './frames';
import type { Format } from './gl/stall';
import type { createOutlet } from './gl/outlet';

const root = document.documentElement, nav = $('nav'), under = $('under'), behind = $('behind'), outlet = $('outlet'), stallStage = $('stallStage'), flank = $('flank'), plan = $('plan'), dock = $('dock'), enquire = $('enquire'), canvas = $<HTMLCanvasElement>('gl');
const steps = [...document.querySelectorAll<HTMLElement>('.step')], small = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 900;

/* ---------- scrolling ---------- */
const lenis = RM || matchMedia('(pointer:coarse)').matches ? null : new Lenis({ duration: 1.25, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
function goTo(id: string) {
  const el = $(id); if (!el) return; const y = el.getBoundingClientRect().top + scrollY;
  if (lenis) lenis.scrollTo(y, { duration: 1.7 }); else scrollTo({ top: y, behavior: RM || Math.abs(y - scrollY) > innerHeight * 3 ? 'auto' : 'smooth' });
}
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); menu(false); goTo(a.hash.slice(1)); }));
const burger = $('burger');
function menu(open: boolean) { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); root.style.overflow = open ? 'hidden' : ''; }
burger.addEventListener('click', () => menu(!nav.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });

/* ---------- film, menu, form ---------- */
const frames = new Frames(small ? '/film/story-m.mp4' : '/film/story.mp4', small ? 1280 : 1600, small ? 720 : 900);
const film = new Film(RM ? null : frames, small), brew = new Brew(frames);
const form = initForm(n => { brew.target = n; });
$('quick').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) { form.set('region', b.textContent!); goTo('enquire'); setTimeout(() => $('name').focus({ preventScroll: true }), RM ? 0 : 1800); } });

/* ---------- the outlet, in 3D ---------- */
let scene: Awaited<ReturnType<typeof createOutlet>> | null = null, W = 0, H = 0, asked = false, format: Format = 'takeaway', mx = 0;
const lockQ = new URLSearchParams(location.search).get('dpr'); let pr = lockQ ? +lockQ : Math.min(devicePixelRatio || 1, 1.75);
function loadOutlet() {
  if (asked) return; asked = true;
  import('./gl/outlet').then(m => m.createOutlet(canvas)).then(s => { scene = s; s.stall.setFormat(format); s.resize(W, H, pr); fitOutlet(); }).catch(err => { console.warn('[outlet]', err); root.classList.add('nogl'); });
}
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); loadOutlet(); } }, { rootMargin: '220% 0px' }).observe(outlet);
// normally fetched while the visitor is still on the first screen, well before it is needed
addEventListener('load', () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(loadOutlet, { timeout: 3000 }) : loadOutlet()), 2500));
const NAMES: Record<Format, string> = { kiosk: 'Kiosk', takeaway: 'Take Away', dinein: 'Dine-in' };
plan.querySelector('.formats')!.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-f]'); if (!b) return; format = b.dataset.f as Format; scene?.stall.setFormat(format); plan.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('planCta').textContent = `Enquire about ${NAMES[format]}`; form.set('format', NAMES[format]); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX / innerWidth * 2 - 1; }, { passive: true });

function resize() {
  // phones fire this whenever the address bar slides away; only a real change of size needs new canvases
  const w = root.clientWidth, h = canvas.clientHeight; if (w !== W || h !== H) { W = w; H = h; film.resize(); brew.resize(); scene?.resize(W, H, pr); } fitOutlet();
}
/** The controls sit above the visible bottom edge, and the outlet gets the room between them and the text. */
function fitOutlet() {
  stallStage.style.setProperty('--safe', `${Math.max(0, H - innerHeight)}px`); if (!scene || W / H >= 0.9) return;
  const word = behind.querySelector('span')!, text = Math.max(word.offsetTop + word.offsetHeight * 1.12, ...steps.map(s => s.offsetTop + s.offsetHeight)) + 10, low = plan.offsetTop - 14;
  scene.stall.free = [Math.min(text, low - Math.min(W * 0.56, innerHeight * 0.34)), low];
}
document.fonts.ready.then(fitOutlet);
addEventListener('resize', resize);

/* ---------- frame ---------- */
let last = performance.now(), lastY = scrollY, slow = 0, count = 0; const pages = [...document.querySelectorAll<HTMLElement>('.menu,.partner,.owners,.enquire,.faq,footer')];
const blurOut = (el: HTMLElement, o: number) => { el.style.opacity = String(o); el.style.filter = o > 0.995 || o <= 0 ? '' : `blur(${(1 - o) * 9}px)`; };
function tick(now: number) {
  requestAnimationFrame(tick); const raw = now - last, dt = clamp(raw / 1000, 0, 0.1); last = now; lenis?.raf(now); film.tick(dt); brew.tick(dt);
  const sr = stallStage.getBoundingClientRect(), or = outlet.getBoundingClientRect(), er = enquire.getBoundingClientRect(), past = or.top < H && or.bottom > 0;
  const op = clamp(-or.top / (or.height - H)), build = seg(op, 0.04, 0.70);
  under.style.visibility = past ? '' : 'hidden';
  if (past) {
    under.style.transform = `translateY(${Math.max(0, or.top)}px)`;
    blurOut(flank, 1 - smooth(seg(op, 0.05, 0.13))); steps.forEach((s, i) => { const a = 0.15 + i * 0.185; blurOut(s, smooth(seg(op, a, a + 0.05)) * (1 - smooth(seg(op, a + 0.135, a + 0.18)))); s.style.transform = `translateY(${(1 - smooth(seg(op, a, a + 0.06))) * 40}px)`; });
    const pl = smooth(seg(op, 0.72, 0.80)), bw = smooth(seg(op, 0.66, 0.80)); plan.style.opacity = String(pl); plan.classList.toggle('on', pl > 0.5); behind.style.opacity = String(bw); behind.style.transform = `translateY(${sr.top + (1 - bw) * H * 0.4}px)`;
  }
  // nav: always there over the film, tucks away while reading down the page
  const y = scrollY; let cur: HTMLElement | null = null; pages.forEach(s => { const r = s.getBoundingClientRect(); if (r.top <= 38 && r.bottom > 38) cur = s; });
  const open = nav.classList.contains('open'), low = pages.find(s => { const r = s.getBoundingClientRect(); return r.top < H - 44 && r.bottom > H - 44; });
  nav.classList.toggle('light', !!cur && 'nav' in (cur as HTMLElement).dataset); nav.classList.toggle('solid', !!cur && !open); if (cur) nav.style.setProperty('--navbg', getComputedStyle(cur).backgroundColor);
  if (or.bottom > 70) nav.classList.remove('away'); else if (y > lastY + 0.5) nav.classList.add('away'); else if (y < lastY - 0.5) nav.classList.remove('away'); lastY = y;
  dock.classList.toggle('light', !!low && 'nav' in low.dataset); dock.classList.toggle('on', y > H * 0.5 && !(er.top < H * 0.75 && er.bottom > H * 0.4) && !open);

  canvas.style.visibility = past && scene ? '' : 'hidden'; if (!past || !scene) return;
  scene.draw(sr, build, seg(op, 0.7, 1), now, dt, mx, op < 0.13 || op > 0.68 ? 0 : op > 0.335 && op < 0.51 ? -0.15 : 0.15);
  if (!lockQ && raw < 400) { slow += raw; if (++count === 45) { if (slow / 45 > 27 && pr > 0.7) { pr = Math.max(0.7, pr * 0.82); scene.resize(W, H, pr); } slow = count = 0; } }
}

/* ---------- small moments in the page sections ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const t = e.target as HTMLElement;
  { const n = +t.dataset.n!, end = t.textContent!, s = performance.now(); const step = (now: number) => { const k = clamp((now - s) / 1400); t.textContent = k < 1 ? Math.round(n * (1 - Math.pow(1 - k, 4))).toLocaleString('en-IN') + '+' : end; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }), { threshold: 0.35 });
if (!RM) { document.querySelectorAll('[data-n]').forEach(x => io.observe(x)); }

initSections();

resize();
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('go')));
requestAnimationFrame(tick);

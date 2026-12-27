import { $, RM } from './util';
/** Partner, owners, questions and the map. Everything moves with CSS; this only switches classes. */
export function initSections() {
  const each = <T extends Element>(q: string, r: ParentNode = document) => [...r.querySelectorAll<HTMLElement>(q)] as unknown as T[];
  /* entrances */
  if (!RM) {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(es => { let k = 0; es.forEach(e => { if (!e.isIntersecting) return; const t = e.target as HTMLElement; io.unobserve(t); t.style.setProperty('--dl', `${Math.min(k++, 5) * 0.08}s`); t.classList.add('in'); }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    each<HTMLElement>('.up').forEach(e => io.observe(e));
    const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('vis', e.isIntersecting))); seen.observe($('glass'));
  }

  /* photos: drag, swipe or arrows, with a little glide after letting go */
  const strip = $('shots'), reel = strip.firstElementChild as HTMLElement, prev = $<HTMLButtonElement>('prev'), next = $<HTMLButtonElement>('next'); let glide = 0;
  const free = () => { if (strip.classList.contains('free')) return; const x = new DOMMatrix(getComputedStyle(reel).transform).m41; strip.classList.add('free'); if (x) strip.scrollLeft = -x; ends(); };
  const ends = () => { if (!strip.classList.contains('free')) return; prev.disabled = strip.scrollLeft < 4; next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 4; };
  const go = (d: number) => { free(); cancelAnimationFrame(glide); const w = reel.children[1].getBoundingClientRect().left - reel.children[0].getBoundingClientRect().left; strip.scrollTo({ left: (d > 0 ? Math.floor(strip.scrollLeft / w + 0.05) + 1 : Math.ceil(strip.scrollLeft / w - 0.05) - 1) * w, behavior: RM ? 'auto' : 'smooth' }); };
  prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1)); strip.addEventListener('scroll', ends, { passive: true });
  strip.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } });
  strip.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { cancelAnimationFrame(glide); if (!strip.classList.contains('free')) { free(); strip.scrollLeft += e.deltaX; } } }, { passive: true });
  strip.addEventListener('touchstart', free, { passive: true });
  strip.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button) return; free(); cancelAnimationFrame(glide); let px = e.clientX, v = 0, t = e.timeStamp; strip.setPointerCapture(e.pointerId); strip.classList.add('held');
    const move = (m: PointerEvent) => { const d = m.clientX - px, dt = Math.max(1, m.timeStamp - t); strip.scrollLeft -= d; v = v * 0.6 + (-d / dt) * 0.4; px = m.clientX; t = m.timeStamp; };
    const up = (u: PointerEvent) => { strip.removeEventListener('pointermove', move); strip.removeEventListener('pointerup', up); strip.removeEventListener('pointercancel', up); strip.classList.remove('held'); if (RM || u.timeStamp - t > 80) return; let l = performance.now(), at = strip.scrollLeft; const run = (n: number) => { const dt = Math.min(40, n - l); l = n; at += v * dt; v *= Math.exp(-dt / 325); strip.scrollLeft = at; if (Math.abs(v) > 0.02) glide = requestAnimationFrame(run); }; glide = requestAnimationFrame(run); };
    strip.addEventListener('pointermove', move); strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up);
  });

  /* questions: one open at a time */
  const qs = each<HTMLElement>('.q', $('qa'));
  $('qa').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const me = b.closest('.q')!, open = !me.classList.contains('on'); qs.forEach(q => { const on = q === me && open; q.classList.toggle('on', on); q.querySelector('button')!.setAttribute('aria-expanded', String(on)); }); });

  /* map: Google's code is fetched only when the footer is close */
  const map = $('map'), frame = map.querySelector('iframe')!, offices = each<HTMLButtonElement>('button', $('offices')); let src = offices[0].dataset.src!, live = false;
  const load = () => { live = true; map.classList.remove('ok'); frame.src = src; };
  frame.addEventListener('load', () => { if (live) map.classList.add('ok'); });
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); load(); } }, { rootMargin: '500px 0px' }).observe(map);
  offices.forEach(b => b.addEventListener('click', () => { offices.forEach(o => o.setAttribute('aria-pressed', String(o === b))); src = b.dataset.src!; $<HTMLAnchorElement>('dir').href = b.dataset.dir!; load(); }));
}

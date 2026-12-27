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

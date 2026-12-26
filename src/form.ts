import { $, RM } from './util';
import { mailto, sendLead, type Lead } from './enquiry';

/** Six pours: five required answers, plus the outlet model or a note. */
export function initForm(onLevel: (n: number) => void) {
  const form = $<HTMLFormElement>('form'), note = $('note'), done = $('done'), pours = $<HTMLOutputElement>('pours'), btn = form.querySelector<HTMLButtonElement>('.send')!;
  const read = (): Lead => { const d = new FormData(form), g = (k: string) => String(d.get(k) ?? '').trim(); return { name: g('name'), phone: g('phone'), email: g('email'), region: g('region'), location: g('location'), format: g('format'), message: g('message') }; };
  const rules: [keyof Lead, (v: string) => string][] = [
    ['name', v => (v.length > 1 ? '' : 'Enter your name')],
    ['phone', v => (/^(\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s()-]/g, '')) ? '' : 'Enter a 10-digit mobile number')],
    ['email', v => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address, like name@example.com')],
    ['region', v => (v ? '' : 'Choose a region')],
    ['location', v => (v.length > 1 ? '' : 'Enter your area or city')]
  ];
  const box = (k: string) => (form.elements.namedItem(k) instanceof RadioNodeList ? (form.elements.namedItem(k) as RadioNodeList)[0] as HTMLElement : form.elements.namedItem(k) as HTMLElement).closest('.f') as HTMLElement;
  const touched = new Set<string>();
  const mark = (k: keyof Lead, msg: string, show: boolean) => { const b = box(k); b.classList.toggle('ok', !msg); b.classList.toggle('bad', show && !!msg); b.querySelector('.err')!.textContent = show ? msg : ''; const i = b.querySelector('input')!; show && msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
  const words = ['Tea’s in the bowl', 'First pour in', 'Getting warm', 'Half full', 'Nearly there', 'One more pour', 'Full bowl'];
  function refresh() {
    const l = read(); let n = 0; rules.forEach(([k, f]) => { const m = f(l[k]); if (!m) n++; mark(k, m, touched.has(k)); });
    const total = n + (l.format || l.message ? 1 : 0); form.style.setProperty('--fill', String(total / 6)); const w = words[total]; if (pours.textContent !== w) pours.textContent = w; onLevel(total / 6); return n;
  }
  form.addEventListener('input', refresh);
  form.addEventListener('focusout', e => { const k = (e.target as HTMLInputElement).name; if (k && (e.target as HTMLInputElement).value && (e.target as HTMLInputElement).type !== 'radio') { touched.add(k); refresh(); } });
  form.addEventListener('submit', async e => {
    e.preventDefault(); rules.forEach(([k]) => touched.add(k)); note.textContent = '';
    if (refresh() < rules.length) { const bad = form.querySelector<HTMLElement>('.bad input'); bad?.focus({ preventScroll: true }); bad?.closest('.f')!.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); return; }
    const l = read(), label = btn.firstElementChild!; btn.disabled = true; label.textContent = 'Sending…'; const r = await sendLead(l); btn.disabled = false; label.textContent = 'Send enquiry';
    if (r === 'sent' || r === 'preview') {
      onLevel(1); form.hidden = true; form.style.display = 'none'; done.hidden = false;
      $('doneText').textContent = r === 'sent' ? `Thank you, ${l.name}. Our franchise team will contact you on ${l.phone} about your outlet in ${l.location}.` : `Preview only: this enquiry from ${l.name} was not sent, because no destination is connected yet.`;
      done.focus({ preventScroll: true }); done.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
    } else { note.innerHTML = 'Your enquiry was not sent. <a>Send it by email</a> or call <a href="tel:+919841784263">+91 98417 84263</a>.'; note.querySelector('a')!.href = mailto(l); }
  });
  $('again').addEventListener('click', () => { form.reset(); touched.clear(); done.hidden = true; form.hidden = false; form.style.display = ''; refresh(); form.querySelector('input')!.focus(); });
  refresh();
  return { set(name: 'region' | 'format', value: string) { const i = form.querySelector<HTMLInputElement>(`input[name=${name}][value="${value}"]`); if (i) { i.checked = true; refresh(); } } };
}

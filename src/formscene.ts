import type { Lead } from './enquiry';
import { $ } from './util';
/** Beside the form: the shop sign takes the visitor's area and lights up, and each required answer sets a drink on the bench. */
export class FormScene {
  private box = $('counter'); private area = $('signArea'); private who = $('signWho'); private cups = [...this.box.querySelectorAll('.cup')].sort((a, b) => +(a as HTMLElement).dataset.k! - +(b as HTMLElement).dataset.k!);
  answer(done: number, l: Lead) {
    const area = l.location || l.region || 'Your area', who = [l.name, l.format].filter(Boolean).join(', ') || 'Franchise outlet';
    if (this.area.textContent !== area) { this.area.textContent = area; this.area.style.setProperty('--len', String(Math.max(7, area.length))); } if (this.who.textContent !== who) this.who.textContent = who;
    this.box.classList.toggle('lit', !!(l.location || l.region)); this.box.style.setProperty('--glow', String(0.25 + done * 0.15)); this.cups.forEach((c, i) => c.classList.toggle('on', i < done));
  }
}

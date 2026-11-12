import type { Game } from '../core/Game';
import { itemEn, itemMl } from '../data/foods';
import { Save } from '../core/Save';

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

/** Always-on list of open orders (and cash waiting on the counter). */
export class OrderPanel {
  private el = document.getElementById('orders')!;
  private t = 0;
  private last = '';
  constructor(private game: Game) {}

  private where(n: import('../npc/NPC').NPC): { ml: string; en: string } {
    const s = n.seat;
    if (!s) return { ml: 'കൗണ്ടറിൽ', en: 'at the counter' };
    if (s.outdoor) return { ml: 'വരാന്തയിൽ', en: 'on the verandah' };
    if (s.id.startsWith('R')) return { ml: 'മൂലയിൽ', en: 'in the corner' };
    return { ml: 'മേശയിൽ', en: 'at a table' };
  }

  update(dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.25;
    const g = this.game; const lang = Save.settings.lang;
    const label = (ml: string, en: string) => (lang === 'ml' ? esc(ml) : lang === 'en' ? esc(en) : `${esc(ml)} <small>${esc(en)}</small>`);
    const rows: string[] = [];
    const open = g.npcs.present().filter((n) => n.order && n.order.confirmed && !n.order.items.every((i) => i.delivered >= i.qty));
    open.sort((a, b) => b.remindCount - a.remindCount || b.reminderT - a.reminderT); // most impatient first
    const MAX = innerHeight < 500 ? 3 : innerHeight < 720 ? 5 : 7;
    for (const n of open.slice(0, MAX)) {
      const o = n.order!;
      const w = this.where(n);
      const mood = n.remindCount >= 2 ? 'late' : n.remindCount >= 1 ? 'wait' : '';
      const items = o.items.filter((i) => i.qty > 0).map((i) => {
        const done = i.delivered >= i.qty;
        const q = i.qty > 1 ? `${Math.min(i.delivered, i.qty)}/${i.qty} ` : '';
        const name = lang === 'en' ? itemEn(i.id).replace(/ \(.*\)/, '') : itemMl(i.id);
        return `<span class="${done ? 'done' : ''}">${done ? '✓' : ''}${q}${esc(name)}</span>`;
      }).join('<i>·</i>');
      rows.push(`<div class="ord ${mood}"><span class="who">${esc(lang === 'en' ? n.name : n.nameMl)}</span><span class="wh">${esc(lang === 'en' ? w.en : w.ml)}</span><div class="its">${items}</div></div>`);
    }
    if (open.length > MAX) rows.push(`<div class="more">+${open.length - MAX} ${label('കൂടി', 'more')}</div>`);
    const cash = g.money.piles.reduce((s, p) => s + p.amount, 0);
    if (cash) rows.push(`<div class="ord cash">₹${cash} ${label('കൗണ്ടറിൽ', 'on the counter')}${g.money.piles.some((p) => p.change) ? ` <span>· ${label('ബാക്കി കൊടുക്കണം', 'change due')}</span>` : ''}</div>`);
    const html = rows.length ? `<div class="oh">${label('ഓർഡറുകൾ', 'Orders')}${open.length ? ` · ${open.length}` : ''}</div>${rows.join('')}` : '';
    if (html !== this.last) { this.el.innerHTML = html; this.last = html; }
    this.el.classList.toggle('show', rows.length > 0);
  }
}

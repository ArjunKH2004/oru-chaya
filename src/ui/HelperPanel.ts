import type { Game } from '../core/Game';
import { HELPER_TASKS, WAGE_MIN, WAGE_MAX } from '../gameplay/Helper';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/**
 * Appu's two little screens: his checklist of jobs (any time), and his wage at closing
 * (a suggested amount from the day's work; you choose within a range, and he reacts to it).
 * The world pauses while either is open.
 */
export class HelperPanel {
  private el: HTMLDivElement;
  private mode: 'tasks' | 'wage' | null = null;

  constructor(private game: Game) {
    this.el = document.createElement('div'); this.el.id = 'helperpanel'; this.el.className = 'cw-screen';
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true');
    document.body.appendChild(this.el);
    window.addEventListener('keydown', (e) => {
      if (!this.mode) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape' && this.mode === 'tasks') { e.preventDefault(); this.close(); }
    }, true);
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el && this.mode === 'tasks') this.close(); });
  }

  get isOpen() { return this.mode !== null; }

  private show(mode: 'tasks' | 'wage') {
    const g = this.game;
    this.mode = mode;
    g.paused = true; g.input.enabled = false; g.input.unlock(); g.input.keys.clear();
    this.el.classList.add('show');
    (this.el.querySelector('input,button') as HTMLElement | null)?.focus();
  }
  close() {
    if (!this.mode) return;
    const g = this.game;
    this.mode = null; this.el.classList.remove('show');
    g.paused = false; g.input.enabled = true; g.input.keys.clear(); g.input.endFrame();
    if (!g.input.isTouch) g.input.lock();
  }

  // ── the checklist ──
  openTasks() {
    const h = this.game.helper;
    if (!h.hired) return;
    const rows = HELPER_TASKS.map((t) => `
      <label class="hp-task"><input type="checkbox" data-t="${t.id}" ${h.does(t.id) ? 'checked' : ''}/>
        <span><b>${esc(t.en)}</b><span class="ml">${esc(t.ml)}</span>${t.note ? `<small>${esc(t.note)}</small>` : ''}</span></label>`).join('');
    this.el.innerHTML = `<div class="cw-card hp-card">
      <button class="cw-x" aria-label="Close">✕</button>
      <h2>അപ്പുവിന്റെ പണികൾ · Appu's jobs</h2>
      <p class="cw-muted">Tick what Appu should do. Whatever's left unticked is yours.</p>
      <div class="hp-tasks">${rows}</div>
      <div class="cw-row"><span class="cw-status">Mood: ${this.moodText()}</span><button class="cw-primary hp-done">Done</button></div>
    </div>`;
    this.el.querySelectorAll<HTMLInputElement>('input[data-t]').forEach((c) => c.addEventListener('change', () => h.setTask(c.dataset.t as never, c.checked)));
    this.el.querySelector('.cw-x')!.addEventListener('click', () => this.close());
    this.el.querySelector('.hp-done')!.addEventListener('click', () => {
      this.close();
      const n = HELPER_TASKS.filter((t) => h.does(t.id)).length;
      h.body.say(n ? 'ശരി ചേട്ടാ, ഞാൻ നോക്കിക്കോളാം.' : 'ഒന്നും വേണ്ടേ? ശരി, ഞാൻ ഇവിടെ നിൽക്കാം.', n ? "Okay chetta, I'll take care of it." : "Nothing at all? Okay, I'll just stand here.", { toPlayer: true });
    });
    this.show('tasks');
  }
  private moodText() {
    const m = this.game.helper.mood;
    return m > 1.2 ? '😄 very happy' : m > 0.95 ? '🙂 happy' : m > 0.75 ? '😐 so-so' : '😟 unhappy';
  }

  // ── the wage ──
  openWage() {
    const g = this.game, h = g.helper;
    const rec = h.recommendedWage();
    const can = (g.save.data.savings ?? 0) + g.log.takings;
    const max = Math.min(WAGE_MAX, Math.floor(can / 10) * 10);
    const work = ([
      [h.served, 'drink served', 'drinks served'], [h.snacksToday, 'snack handed out', 'snacks handed out'], [h.washedToday, 'glass washed', 'glasses washed'],
      [h.ordersToday, 'order taken', 'orders taken'], [h.restocksToday, 'restock', 'restocks'], [h.collectedToday, 'payment collected', 'payments collected'],
    ] as [number, string, string][]).filter(([n]) => n > 0).map(([n, one, many]) => `<li>${n} ${n === 1 ? one : many}</li>`).join('') || '<li>Mostly stood by today.</li>';
    const start = Math.max(WAGE_MIN, Math.min(max, rec));
    this.el.innerHTML = `<div class="cw-card hp-card">
      <h2>കൂലി · Appu's wage</h2>
      <p class="cw-muted">"ചേട്ടാ, ഇന്നത്തെ കൂലി?" · Chetta, today's wage?</p>
      <div class="hp-cols"><div><b>Today he did</b><ul class="hp-work">${work}</ul></div>
        <div class="hp-rec"><span>Fair pay for today</span><b>₹${rec}</b><small>You have ₹${can} (savings + today)</small></div></div>
      ${max >= WAGE_MIN ? `
      <div class="hp-pay">
        <button class="hp-step" data-d="-10" aria-label="₹10 less">−</button>
        <input type="range" min="${WAGE_MIN}" max="${max}" step="10" value="${start}" aria-label="Wage"/>
        <button class="hp-step" data-d="10" aria-label="₹10 more">+</button>
        <output>₹${start}</output>
      </div>
      <p class="hp-verdict"></p>
      <div class="cw-row"><button class="hp-none">Can't pay today</button><button class="cw-primary hp-ok">Pay ₹${start}</button></div>`
      : `<p class="cw-off">There isn't ₹${WAGE_MIN} in the tin or in savings today.</p><div class="cw-row"><button class="cw-primary hp-none">Tell him you can't pay today</button></div>`}
    </div>`;
    const range = this.el.querySelector<HTMLInputElement>('input[type=range]');
    const out = this.el.querySelector('output'), ok = this.el.querySelector<HTMLButtonElement>('.hp-ok'), verdict = this.el.querySelector<HTMLElement>('.hp-verdict');
    const upd = () => {
      if (!range) return;
      const n = Number(range.value), r = n / rec;
      out!.textContent = `₹${n}`; ok!.textContent = `Pay ₹${n}`;
      verdict!.textContent = r < 0.5 ? '😠 Far too little: he may not come back.' : r < 0.85 ? '😕 Below fair: he\'ll be disappointed.' : r <= 1.2 ? '🙂 Fair: he\'ll be happy.' : '😄 Generous: he\'ll be delighted (and work a little faster).';
      verdict!.dataset.k = r < 0.5 ? 'bad' : r < 0.85 ? 'low' : r <= 1.2 ? 'fair' : 'high';
    };
    range?.addEventListener('input', upd);
    this.el.querySelectorAll<HTMLButtonElement>('.hp-step').forEach((b) => b.addEventListener('click', () => { if (range) { range.value = String(Number(range.value) + Number(b.dataset.d)); upd(); } }));
    ok?.addEventListener('click', () => { const n = Number(range!.value); this.close(); h.paid(n); });
    this.el.querySelector('.hp-none')!.addEventListener('click', () => { this.close(); h.paid(0); });
    upd();
    this.show('wage');
  }
}

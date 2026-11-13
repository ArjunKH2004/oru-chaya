import { Save } from '../core/Save';

export interface ChoiceOption { ml: string; en: string; cb: () => void }
export interface ChoiceSet { id: string; title?: { ml: string; en: string }; /** the question being answered, pinned above the options until answered */ question?: { who: string; color?: string; ml: string; en: string }; options: ChoiceOption[]; timeout?: number; onTimeout?: () => void; priority?: number }

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

/** Minimal in-world HUD: prompt, subtitles, quick-response choices, captions. */
import { PAD_LABELS } from '../core/Gamepad';

export class UI {
  /** A controller is in use: show controller buttons instead of keys. */
  padMode = false;
  private promptEl = $('prompt');
  private subsEl = $('subs');
  private choicesEl = $('choices');
  private captionEl = $('caption');
  private radioEl = $('radiocap');
  private queue: ChoiceSet[] = [];
  active: ChoiceSet | null = null;
  private activeT = 0;
  private captionT = 0;
  private radioT = 0;
  /** Everything said within earshot, for the conversation log (Z / X). */
  history: { who: string; ml: string; en: string; color: string; player: boolean; time: string }[] = [];
  private logEl = document.getElementById('log')!;
  private logCursor = -1;   // index of the newest line shown; -1 = closed
  private logIdle = 0;
  clock: () => string = () => '';

  /** Language helpers */
  text(ml: string, en: string, small = true): string {
    const l = Save.settings.lang;
    if (l === 'ml') return `<span class="ml">${esc(ml)}</span>`;
    if (l === 'en') return `<span class="en-main">${esc(en)}</span>`;
    return `<span class="ml">${esc(ml)}</span>${small ? `<span class="en">${esc(en)}</span>` : ''}`;
  }

  setPrompt(main: string | null, extras: { key: string; label: string }[] = []) {
    if (!main && !extras.length) { this.promptEl.classList.remove('show'); return; }
    const parts = [];
    const key = (k: string) => (this.padMode ? PAD_LABELS[k] ?? k : k);
    if (main) parts.push(`<b>${key('E')}</b> ${esc(main)}`);
    for (const x of extras) { const k = key(x.key); parts.push(k ? `<b>${esc(k)}</b> ${esc(x.label)}` : esc(x.label)); }
    const html = parts.join('<i>·</i>');
    if (this.promptEl.innerHTML !== html) this.promptEl.innerHTML = html;
    this.promptEl.classList.add('show');
  }

  /** A spoken line. `fade` 0..1 reduces opacity for distant speakers. */
  say(name: string, ml: string, en: string, opts: { color?: string; duration?: number; fade?: number; player?: boolean; heat?: number } = {}) {
    this.history.push({ who: name, ml, en, color: opts.color ?? '#f3d9a4', player: !!opts.player, time: this.clock() });
    if (this.history.length > 300) { this.history.shift(); if (this.logCursor > 0) this.logCursor--; }
    if (this.logCursor >= 0 && this.logCursor === this.history.length - 2) this.logCursor++; // follow new lines while at the bottom
    if (this.logCursor >= 0) this.renderLog();
    const el = document.createElement('div');
    el.className = 'sub' + (opts.player ? ' player' : '') + ((opts.heat ?? 0) > 1.5 ? ' heated' : '');
    el.innerHTML = `<span class="who" style="color:${opts.color ?? '#f3d9a4'}">${esc(name)}</span>${this.text(ml, en)}`;
    el.dataset.en = en; el.dataset.who = name;
    el.style.opacity = String(Math.max(0.35, 1 - (opts.fade ?? 0)));
    this.subsEl.appendChild(el);
    while (this.subsEl.children.length > 4) this.subsEl.removeChild(this.subsEl.firstChild!);
    const d = (opts.duration ?? 4) * 1000;
    setTimeout(() => el.classList.add('out'), d);
    setTimeout(() => el.remove(), d + 700);
  }

  caption(ml: string, en: string, secs = 5) {
    this.captionEl.innerHTML = this.text(ml, en);
    this.captionEl.classList.add('show');
    this.captionT = secs;
  }
  note(en: string, ml?: string, secs = 3) { this.caption(ml ?? en, en, secs); }

  radioCaption(station: string, ml: string, en: string) {
    this.radioEl.innerHTML = `<span class="st">📻 ${esc(station)}</span>${this.text(ml, en)}`;
    this.radioEl.classList.add('show');
    this.radioT = 5;
  }

  // ---- conversation log ----
  get logOpen() { return this.logCursor >= 0; }
  logUp() {
    if (!this.history.length) { this.note('Nothing said yet.', 'ഇതുവരെ ആരും ഒന്നും പറഞ്ഞില്ല.', 2); return; }
    this.logCursor = this.logCursor < 0 ? this.history.length - 1 : Math.max(0, this.logCursor - 1);
    this.logIdle = 0; this.renderLog();
  }
  logDown() {
    if (this.logCursor < 0) return;
    if (this.logCursor >= this.history.length - 1) { this.closeLog(); return; }
    this.logCursor++; this.logIdle = 0; this.renderLog();
  }
  toggleLog() { if (this.logOpen) this.closeLog(); else this.logUp(); }
  closeLog() { this.logCursor = -1; this.logEl.classList.remove('show'); }
  private renderLog() {
    const end = this.logCursor + 1, start = Math.max(0, end - 7);
    const rows = this.history.slice(start, end).map((h) =>
      `<div class="lg${h.player ? ' me' : ''}"><span class="lt">${esc(h.time)}</span><span class="who" style="color:${h.color}">${esc(h.who)}</span>${this.text(h.ml, h.en)}</div>`).join('');
    const pos = `${this.logCursor + 1} / ${this.history.length}`;
    this.logEl.innerHTML = `<div class="lh"><b>സംഭാഷണം · Conversation</b><span>${pos}</span></div>${start > 0 ? '<div class="more">▲ Z older</div>' : ''}${rows}<div class="more">${this.logCursor < this.history.length - 1 ? '▼ X newer' : 'X to close'}</div>`;
    this.logEl.classList.add('show');
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  // ---- quick-response choices (non-blocking) ----
  offer(set: ChoiceSet) {
    this.queue = this.queue.filter((q) => q.id !== set.id);
    if (this.active?.id === set.id) { this.active = null; }
    this.queue.push(set);
    this.queue.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    if (!this.active || (set.priority ?? 0) > (this.active.priority ?? 0)) {
      if (this.active) this.queue.push(this.active);
      this.queue.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
      this.next();
    }
  }
  withdraw(id: string) {
    this.queue = this.queue.filter((q) => q.id !== id);
    if (this.active?.id === id) { this.active = null; this.next(); }
  }
  has(id: string) { return this.active?.id === id || this.queue.some((q) => q.id === id); }
  private next() {
    this.active = this.queue.shift() ?? null;
    this.activeT = this.active?.timeout ?? 0;
    this.renderChoices();
  }
  private renderChoices() {
    const a = this.active;
    if (!a) { this.choicesEl.classList.remove('show'); this.choicesEl.innerHTML = ''; return; }
    let html = '';
    if (a.question) {
      // the question moves out of the fading subtitles and stays pinned right above its answers
      for (const el of Array.from(this.subsEl.children) as HTMLElement[]) if (el.dataset.en === a.question.en) el.remove();
      html += `<div class="q"><span class="who" style="color:${a.question.color ?? '#f3d9a4'}">${esc(a.question.who)}</span>${this.text(a.question.ml, a.question.en)}</div>`;
    } else if (a.title) {
      // whoever is asking (an order, the bill, a question): pin their latest line above the answers
      const said = (Array.from(this.subsEl.children) as HTMLElement[]).reverse().find((el) => el.dataset.who === a.title!.ml && !el.classList.contains('out'));
      if (said) { html += `<div class="q">${said.innerHTML}</div>`; said.remove(); }
      else html += `<div class="ct">${this.text(a.title.ml, a.title.en)}</div>`;
    }
    a.options.forEach((o, i) => { html += `<div class="opt" data-i="${i}"><b>${this.padMode ? ['↑', '→', '↓', '←'][i] : i + 1}</b>${this.text(o.ml, o.en)}</div>`; });
    if (a.timeout) html += `<div class="timer"><div></div></div>`;
    this.choicesEl.innerHTML = html;
    this.choicesEl.classList.add('show');
    this.choicesEl.querySelectorAll('.opt').forEach((el) => el.addEventListener('click', () => this.pick(Number((el as HTMLElement).dataset.i))));
  }
  pick(i: number) {
    const a = this.active; if (!a || !a.options[i]) return;
    this.active = null;
    a.options[i].cb();
    if (!this.active) this.next(); // the callback may already have put up the next question
  }

  update(dt: number) {
    if (this.active?.timeout) {
      this.activeT -= dt;
      const bar = this.choicesEl.querySelector('.timer div') as HTMLElement | null;
      if (bar) bar.style.width = `${Math.max(0, (this.activeT / this.active.timeout) * 100)}%`;
      if (this.activeT <= 0) { const a = this.active; this.active = null; a.onTimeout?.(); if (!this.active) this.next(); }
    }
    if (this.captionT > 0) { this.captionT -= dt; if (this.captionT <= 0) this.captionEl.classList.remove('show'); }
    if (this.radioT > 0) { this.radioT -= dt; if (this.radioT <= 0) this.radioEl.classList.remove('show'); }
    if (this.logCursor >= 0) { this.logIdle += dt; if (this.logIdle > 9 && !document.body.classList.contains('touch')) this.closeLog(); }
  }

  showHUD(v: boolean) { $('hud').style.display = v ? 'block' : 'none'; }
  clearAll() { this.queue = []; this.active = null; this.renderChoices(); this.subsEl.innerHTML = ''; }
}

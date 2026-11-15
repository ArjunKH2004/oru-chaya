import type { Game } from '../core/Game';
import type { CommunityBoards } from '../community/CommunityBoards';
import { CommunityApi, WallSticker } from '../community/api';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
function ago(t: number) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`; const d = Math.round(s / 86400); return d === 1 ? 'yesterday' : `${d} days ago`;
}

/**
 * A close look at one sticker from the wall: the game pauses, the shop blurs behind, and the sticker
 * floats as a 3D card. It tilts towards the pointer, drag to turn it (all the way round to its paper
 * back), and a holographic foil and glare, cut to the sticker's own shape, move as it turns.
 * ← / → (or A / D, or the buttons) step through the other stickers; Esc / E closes.
 */
export class StickerViewer {
  private el: HTMLDivElement;
  private card!: HTMLDivElement;
  private open = false;
  private list: WallSticker[] = [];
  private i = 0;
  // the card's angle: where it's heading (tilt from the pointer + drag) and where it is
  private tilt = { x: 0, y: 0 }; private drag = { x: 0, y: 0 }; private cur = { x: 0, y: 0 };
  private dragging: { px: number; py: number; ox: number; oy: number } | null = null;
  private raf = 0; private last = 0; private t = 0;

  constructor(private game: Game, private boards: CommunityBoards) {
    this.el = document.createElement('div'); this.el.id = 'stickerview'; this.el.className = 'sv-screen';
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', 'Sticker');
    document.body.appendChild(this.el);
    window.addEventListener('keydown', (e) => {
      if (!this.open) return;
      e.stopImmediatePropagation();
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'e' || k === 'backspace') { e.preventDefault(); this.close(); }
      else if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this.step(-1); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this.step(1); }
    }, true);
  }

  get isOpen() { return this.open; }

  /** Open on this sticker (the others on the wall are a step away). */
  show(s: WallSticker) {
    const g = this.game;
    this.list = this.boards.stickers.filter((x) => this.boards.loaded.has(x.id));
    this.i = Math.max(0, this.list.findIndex((x) => x.id === s.id));
    if (!this.list.length) return;
    this.open = true;
    g.paused = true; g.input.enabled = false; g.input.unlock(); g.input.keys.clear();
    this.el.innerHTML = `
      <div class="sv-top"><span class="sv-count"></span><button class="sv-x" aria-label="Close">✕</button></div>
      <button class="sv-nav sv-prev" aria-label="Previous sticker">‹</button>
      <div class="sv-stage"><div class="sv-card"></div></div>
      <button class="sv-nav sv-next" aria-label="Next sticker">›</button>
      <div class="sv-info"><b class="sv-name"></b><span class="sv-when"></span></div>
      <div class="sv-bottom">
        <span class="sv-hint">${g.input.isTouch ? 'Drag to turn it · tap ‹ › for others' : 'Move the mouse to tilt · drag to turn it round · ← → other stickers · Esc to close'}</span>
        <button class="sv-add">Add your own sticker</button>
      </div>`;
    this.card = this.el.querySelector('.sv-card')!;
    this.el.querySelector('.sv-x')!.addEventListener('click', () => this.close());
    this.el.querySelector('.sv-prev')!.addEventListener('click', () => this.step(-1));
    this.el.querySelector('.sv-next')!.addEventListener('click', () => this.step(1));
    this.el.querySelector('.sv-add')!.addEventListener('click', () => { this.close(); this.boards.panel.open('stickers'); });
    const stage = this.el.querySelector<HTMLElement>('.sv-stage')!;
    // tilt follows the pointer anywhere on screen; dragging the card turns it further
    this.el.addEventListener('pointermove', (e) => {
      const r = this.el.getBoundingClientRect();
      this.tilt.y = ((e.clientX - r.left) / r.width - 0.5) * 34;
      this.tilt.x = -((e.clientY - r.top) / r.height - 0.5) * 26;
      if (this.dragging) { this.drag.y = this.dragging.oy + (e.clientX - this.dragging.px) * 0.6; this.drag.x = Math.max(-70, Math.min(70, this.dragging.ox - (e.clientY - this.dragging.py) * 0.4)); }
    });
    stage.addEventListener('pointerdown', (e) => { this.dragging = { px: e.clientX, py: e.clientY, ox: this.drag.x, oy: this.drag.y }; stage.setPointerCapture(e.pointerId); stage.classList.add('grab'); });
    const up = () => { this.dragging = null; stage.classList.remove('grab'); };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    this.el.addEventListener('pointerleave', () => { this.tilt.x = 0; this.tilt.y = 0; });
    this.render(0);
    this.el.classList.add('show');
    this.last = performance.now();
    const loop = (now: number) => { if (!this.open) return; this.raf = requestAnimationFrame(loop); this.frame(Math.min(0.05, (now - this.last) / 1000)); this.last = now; };
    this.raf = requestAnimationFrame(loop);
  }

  close() {
    if (!this.open) return;
    const g = this.game;
    this.open = false; cancelAnimationFrame(this.raf);
    this.el.classList.remove('show'); this.el.innerHTML = '';
    g.paused = false; g.input.enabled = true; g.input.keys.clear(); g.input.endFrame();
    if (!g.input.isTouch) g.input.lock();
  }

  private step(d: number) {
    if (this.list.length < 2) return;
    this.i = (this.i + d + this.list.length) % this.list.length;
    this.drag.x = this.drag.y = 0;
    this.render(d);
  }

  /** Put sticker i on the card (sliding in from the side it came from). */
  private render(dir: number) {
    const s = this.list[this.i]; if (!s) return;
    const im = this.boards.loaded.get(s.id);
    const src = im?.src ?? CommunityApi.stickerUrl(s.id);
    const ar = (im ? im.width / im.height : s.w / s.h) || 1;
    // fit inside the stage, keeping the sticker's shape
    const box = Math.min(window.innerWidth * 0.62, window.innerHeight * 0.58, 560);
    const w = ar >= 1 ? box : box * ar, h = ar >= 1 ? box / ar : box;
    const url = `url("${src.replace(/"/g, '%22')}")`;
    this.card.style.width = `${w}px`; this.card.style.height = `${h}px`;
    this.card.style.setProperty('--img', url);
    this.card.innerHTML = `
      <div class="sv-face sv-front"><img src="${esc(src)}" alt="Sticker by ${esc(s.name || 'someone')}" draggable="false"/><div class="sv-holo"></div><div class="sv-sparkle"></div><div class="sv-glare"></div></div>
      <div class="sv-face sv-back"><img src="${esc(src)}" alt="" draggable="false"/><div class="sv-glare"></div></div>`; // the back: the same sticker, mirrored
    this.el.querySelector('.sv-count')!.textContent = `Sticker ${this.i + 1} of ${this.list.length}`;
    this.el.querySelector('.sv-name')!.textContent = s.name ? `Stuck here by ${s.name}` : 'Stuck here by someone';
    this.el.querySelector('.sv-when')!.textContent = s.created_at ? ago(s.created_at) : '';
    this.el.querySelectorAll<HTMLButtonElement>('.sv-nav').forEach((b) => { b.hidden = this.list.length < 2; });
    if (dir) { this.card.classList.remove('in-l', 'in-r'); void this.card.offsetWidth; this.card.classList.add(dir > 0 ? 'in-r' : 'in-l'); this.cur.y = dir > 0 ? -40 : 40; }
  }

  /** Each frame: ease the card towards its angle; the foil and glare follow the angle. */
  private frame(dt: number) {
    this.t += dt;
    if (!this.dragging) { this.drag.x *= Math.pow(0.02, dt); this.drag.y = this.springBack(this.drag.y, dt); } // let go: it settles face-on again
    const ty = this.tilt.y + this.drag.y + Math.sin(this.t * 0.8) * 2, tx = this.tilt.x + this.drag.x + Math.cos(this.t * 0.6) * 1.5;
    const k = 1 - Math.pow(0.0008, dt);
    this.cur.x += (tx - this.cur.x) * k; this.cur.y += (ty - this.cur.y) * k;
    const c = this.card; if (!c) return;
    c.style.transform = `rotateX(${this.cur.x.toFixed(2)}deg) rotateY(${this.cur.y.toFixed(2)}deg)`;
    // the foil reads the angle: light moves across as the card turns
    const ny = ((((this.cur.y % 360) + 540) % 360) - 180) / 45, nx = this.cur.x / 35;
    c.style.setProperty('--mx', `${(50 + ny * 40).toFixed(1)}%`);
    c.style.setProperty('--my', `${(50 - nx * 40).toFixed(1)}%`);
    c.style.setProperty('--hue', `${(ny * 60 + nx * 40).toFixed(1)}deg`);
    c.style.setProperty('--holo', `${Math.min(1, 0.35 + Math.hypot(nx, ny) * 0.55).toFixed(2)}`);
  }
  /** Ease a free turn back to the nearest face-on angle (so a full spin lands facing you). */
  private springBack(a: number, dt: number) { const target = Math.round(a / 360) * 360; return target + (a - target) * Math.pow(0.03, dt); }
}

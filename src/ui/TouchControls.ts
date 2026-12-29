import { Spectator } from '../player/Spectator';
import * as THREE from 'three';
import type { Game } from '../core/Game';

/**
 * Phone controls in the style of mobile 3D games:
 *  · floating joystick on the left half (push far to hurry)
 *  · swipe the right half to look, tap the world to interact
 *  · one big contextual action button + small buttons that appear only when useful
 *  · a pause button, and a "turn your phone" hint in portrait
 */
export class TouchControls {
  private stick = { id: -1, ox: 0, oy: 0, t0: 0, moved: 0 };
  private look = { id: -1, x: 0, y: 0, sx: 0, sy: 0, t0: 0, moved: 0 };
  private base = document.getElementById('tStick')!;
  private knob = document.getElementById('tKnob')!;
  private act = document.getElementById('tAct')!;
  private actLabel = document.getElementById('tActLabel')!;
  private side = document.getElementById('tSide')!;
  private last = '';
  private ray = new THREE.Raycaster();

  constructor(private game: Game) {
    document.body.classList.add('touch');
    game.input.isTouch = true;
    const zone = document.getElementById('game')!;
    zone.addEventListener('touchstart', (e) => this.start(e), { passive: false });
    window.addEventListener('touchmove', (e) => this.move(e), { passive: false });
    window.addEventListener('touchend', (e) => this.end(e));
    window.addEventListener('touchcancel', (e) => this.end(e));
    const press = (el: HTMLElement, fn: () => void) => el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
    press(this.act, () => game.input.press('KeyE'));
    press(document.getElementById('tPause')!, () => game.onPause?.());
    press(document.getElementById('tLog')!, () => game.ui.toggleLog());
    // fast time: a toggle instead of holding T
    const fast = document.getElementById('tFast')!;
    press(fast, () => { const on = !game.input.keys.has('KeyT'); if (on) game.input.keys.add('KeyT'); else game.input.keys.delete('KeyT'); fast.classList.toggle('on', on); });
    // Spectator: hold ▲ / ▼ to fly up and down (▼ also leaves someone's eyes); tap the speed pill to cycle speeds
    const hold = (el: HTMLElement, key: string) => {
      const on = (e: Event) => { e.preventDefault(); e.stopPropagation(); game.input.keys.add(key); el.classList.add('on'); };
      const off = (e: Event) => { e.preventDefault(); game.input.keys.delete(key); el.classList.remove('on'); };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
    };
    hold(document.getElementById('tFlyUp')!, 'Space');
    hold(document.getElementById('tFlyDown')!, 'ShiftLeft');
    const sp = document.getElementById('tFlySpeed')!;
    press(sp, () => { const s = game.spectator; const steps = [0.5, 1, 2, 4]; const i = steps.findIndex((x) => x >= s.speed - 1e-3); s.speed = steps[(i + 1) % steps.length]; sp.textContent = `×${s.speed}`; });
    this.side.addEventListener('touchstart', (e) => {
      const b = (e.target as HTMLElement).closest('[data-k]') as HTMLElement | null; if (!b) return;
      e.preventDefault(); e.stopPropagation(); game.input.press(b.dataset.k!);
    }, { passive: false });
    requestAnimationFrame(this.tick);
  }

  private start(e: TouchEvent) {
    if (this.game.paused || this.game.ended) return;
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      if (t.clientX - r.left < r.width * 0.45 && this.stick.id < 0) {
        this.stick = { id: t.identifier, ox: t.clientX, oy: t.clientY, t0: performance.now(), moved: 0 };
        this.base.style.left = `${t.clientX - 60}px`; this.base.style.top = `${t.clientY - 60}px`;
        this.base.classList.add('on'); this.knob.style.transform = '';
      } else if (this.look.id < 0) {
        this.look = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t0: performance.now(), moved: 0 };
      }
    }
  }
  private move(e: TouchEvent) {
    const inp = this.game.input;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.stick.id) {
        e.preventDefault();
        let dx = t.clientX - this.stick.ox, dy = t.clientY - this.stick.oy;
        this.stick.moved = Math.max(this.stick.moved, Math.hypot(dx, dy));
        const d = Math.hypot(dx, dy), max = 55;
        if (d > max) { dx *= max / d; dy *= max / d; }
        this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
        inp.touchMove.x = dx / max; inp.touchMove.y = -dy / max;
        inp.touchRun = d > max * 0.95;
      } else if (t.identifier === this.look.id) {
        e.preventDefault();
        // one full-width swipe ≈ half a turn, whatever the screen size
        const k = (Math.PI / Math.max(320, this.game.sm.renderer.domElement.clientWidth)) * this.game.save.settings.sensitivity;
        inp.lookDX += (t.clientX - this.look.x) * k; inp.lookDY += (t.clientY - this.look.y) * k;
        this.look.moved += Math.hypot(t.clientX - this.look.x, t.clientY - this.look.y);
        this.look.x = t.clientX; this.look.y = t.clientY;
      }
    }
  }
  private end(e: TouchEvent) {
    const inp = this.game.input;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.stick.id) {
        this.stick.id = -1; this.base.classList.remove('on');
        inp.touchMove.x = inp.touchMove.y = 0; inp.touchRun = false;
        // a quick tap on the left half (not a push of the stick) still uses / picks what's there
        if (this.stick.moved < 12 && performance.now() - this.stick.t0 < 450) this.tapAt(t.clientX, t.clientY);
      } else if (t.identifier === this.look.id) {
        // a quick tap (not a swipe) on something in the world uses it
        if (this.look.moved < 12 && performance.now() - this.look.t0 < 450) this.tapAt(t.clientX, t.clientY);
        this.look.id = -1;
      }
    }
  }
  private tapAt(x: number, y: number) {
    const g = this.game;
    const r = g.sm.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    if (g.spectator.active) { // tap a community wall to look at it, or someone to see through their eyes
      const wall = g.interact.pickAt(g.camera, ndc, this.ray, Spectator.usable);
      if (wall) wall.interact(); else g.spectator.watchAt(ndc);
      return;
    }
    const it = g.interact.pickAt(g.camera, ndc, this.ray);
    if (it && g.player.frozen <= 0) it.interact();
  }

  /** Keep the action button and the small buttons in step with what's in front of you. */
  private tick = () => {
    requestAnimationFrame(this.tick);
    const g = this.game; if (!g.running) return;
    if (g.spectator.active) { const sp = document.getElementById('tFlySpeed')!; const t = `×${g.spectator.speed}`; if (sp.textContent !== t) sp.textContent = t; }
    const f = g.interact.focused;
    const label = f?.prompt() ?? '';
    this.act.classList.toggle('on', !!label && !g.paused);
    if (this.actLabel.textContent !== label) this.actLabel.textContent = label;
    // stacked bottom-up above the action button
    const rows: string[] = [];
    const pill = (k: string, l: string) => `<div class="tsb" data-k="${k}">${l}</div>`;
    if (g.routine.readingPaper) rows.push(pill('KeyE', '📰 Put down'));
    const h = g.hands.items[0];
    if (h && !(h.kind === 'glass' && (h.glass.dirty || !h.glass.drink))) rows.push(pill('KeyF', h.kind === 'glass' ? '☕ Drink' : '🍌 Eat'));
    if (g.hands.count) rows.push(pill('KeyR', '↩ Put back'));
    if (g.player.sitting) rows.push(pill('Space', '⬆ Stand'));
    if (g.player.pos.distanceTo(g.shop.radio.group.position) < 6) {
      rows.push(pill('KeyQ', g.radio.on ? '📻 Tune' : '📻 Radio on'));
      if (g.radio.on) rows.push(`<div class="tsrow"><div class="tsb round" data-k="BracketLeft" aria-label="Volume down">🔉</div><div class="tsb round" data-k="BracketRight" aria-label="Volume up">🔊</div></div>`);
    }
    const html = rows.join('');
    if (html !== this.last) { this.side.innerHTML = html; this.last = html; }
  };
}

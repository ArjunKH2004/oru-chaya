import type { Game } from './Game';

/**
 * Controller support (browser Gamepad API, standard / Xbox-style layout):
 *
 *   Left stick   walk          L3 (click)  hurry (until you stop)
 *   Right stick  look          R3 (click)  hop / stand up
 *   A  interact (E)            B  put back (R) · back out of menus
 *   X  eat / drink (F)         Y  tune the radio (Q)
 *   D-pad ↑ → ↓ ←  reply 1 · 2 · 3 · 4
 *   L1 / R1  conversation log up / down (Z / X)
 *   L2 (hold) zoom (C)         R2 (hold) time drifts faster (T)
 *   Start  pause / resume      Select  show / hide the conversation log
 *
 * In menus and panels: D-pad / left stick moves between buttons, A presses, B goes back.
 */
const BTN = { A: 0, B: 1, X: 2, Y: 3, L1: 4, R1: 5, L2: 6, R2: 7, SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
/** What each prompt key reads as on a controller. */
export const PAD_LABELS: Record<string, string> = { E: 'A', R: 'B', F: 'X', Q: 'Y', '[ ]': '', Z: 'L1', X: 'R1', T: 'R2', K: 'Select' };
const DEAD = 0.18;

export class GamepadInput {
  /** True while the controller is the thing being used (switches hints to controller buttons). */
  active = false;
  private prev: boolean[] = [];
  private held = new Set<string>();
  private run = false;
  private navT = 0;
  private wroteMove = false;

  /** From Settings → Controls: 'keyboard' / 'touch' ignore the controller, 'controller' never hands back to the mouse. */
  allowed = true;
  forced = false;

  constructor(private game: Game) {
    let last = performance.now();
    const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; this.poll(dt); };
    requestAnimationFrame(loop);
    window.addEventListener('gamepadconnected', () => this.game.ui.note('🎮 Controller connected', '🎮 കൺട്രോളർ തയ്യാർ', 2.5));
    window.addEventListener('gamepaddisconnected', () => { this.release(); this.setActive(false); });
    // touching the mouse or keyboard hands control back to them
    window.addEventListener('mousemove', (e) => { if (this.active && !this.forced && (Math.abs(e.movementX) + Math.abs(e.movementY) > 6)) this.setActive(false); });
    window.addEventListener('keydown', (e) => { if (this.active && !this.forced && e.isTrusted) this.setActive(false); });
  }

  /** Apply Settings → Controls. */
  configure(mode: 'auto' | 'keyboard' | 'controller' | 'touch') {
    this.allowed = mode === 'auto' || mode === 'controller';
    this.forced = mode === 'controller';
    if (!this.allowed) { this.release(); this.setActive(false); }
    else if (this.forced) this.setActive(true);
  }

  private setActive(on: boolean) {
    if (this.active === on) return;
    this.active = on; this.game.input.padActive = on; this.game.ui.padMode = on;
    document.body.classList.toggle('pad', on);
  }

  private pad(): Gamepad | null {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of list) if (p && p.connected) return p;
    return null;
  }

  /** Called every frame, paused or not. */
  poll(dt: number) {
    if (!this.allowed) return;
    const gp = this.pad();
    if (!gp) { if (this.held.size || this.wroteMove) this.release(); return; }
    const down = (i: number) => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
    const edge = (i: number) => down(i) && !this.prev[i];
    const ax = (i: number) => { const v = gp.axes[i] ?? 0; return Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD); };
    if (!this.active && (gp.buttons.some((b) => b.pressed) || gp.axes.some((a) => Math.abs(a) > 0.4))) this.setActive(true);
    if (!this.active) { this.prev = gp.buttons.map((_, i) => down(i)); return; }

    const menu = document.querySelector<HTMLElement>('.cw-confirm, .cw-screen.show, .screen.show, #memory.show');
    if (menu) this.menu(menu, gp, down, edge, ax, dt);
    else this.play(down, edge, ax, dt);
    this.prev = gp.buttons.map((_, i) => down(i));
  }

  private play(down: (i: number) => boolean, edge: (i: number) => boolean, ax: (i: number) => number, dt: number) {
    const inp = this.game.input;
    // walk + look
    const mx = ax(0), my = -ax(1);
    if (mx || my || this.wroteMove) { inp.touchMove.x = mx; inp.touchMove.y = my; this.wroteMove = !!(mx || my); }
    if (edge(BTN.L3)) this.run = true;
    if (!mx && !my) this.run = false;
    inp.touchRun = this.run;
    const sens = 2.6 * this.game.save.settings.sensitivity;
    const lx = ax(2), ly = ax(3);
    inp.lookDX += Math.sign(lx) * lx * lx * sens * dt; inp.lookDY += Math.sign(ly) * ly * ly * sens * 0.8 * dt;
    // buttons → the keys the game already understands
    const tap: [number, string][] = [[BTN.A, 'KeyE'], [BTN.B, 'KeyR'], [BTN.X, 'KeyF'], [BTN.Y, 'KeyQ'], [BTN.UP, 'Digit1'], [BTN.RIGHT, 'Digit2'], [BTN.DOWN, 'Digit3'], [BTN.LEFT, 'Digit4'], [BTN.L1, 'KeyZ'], [BTN.R1, 'KeyX'], [BTN.R3, 'Space'], [BTN.START, 'Escape']];
    for (const [b, code] of tap) if (edge(b)) inp.press(code);
    if (edge(BTN.SELECT)) { if (this.game.tutorial?.active) this.game.tutorial.finish(true); else this.game.ui.toggleLog(); }
    this.hold('KeyC', down(BTN.L2)); this.hold('KeyT', down(BTN.R2));
  }

  private hold(code: string, on: boolean) {
    const keys = this.game.input.keys;
    if (on && !this.held.has(code)) { this.held.add(code); keys.add(code); this.game.input.press(code); }
    else if (!on && this.held.has(code)) { this.held.delete(code); keys.delete(code); }
  }

  private release() {
    const inp = this.game.input;
    for (const c of this.held) inp.keys.delete(c);
    this.held.clear();
    if (this.wroteMove) { inp.touchMove.x = 0; inp.touchMove.y = 0; this.wroteMove = false; }
    inp.touchRun = false; this.run = false;
  }

  /** Menus, the pause screen, the community panel: move focus with the D-pad, A presses, B backs out. */
  private menu(root: HTMLElement, gp: Gamepad, down: (i: number) => boolean, edge: (i: number) => boolean, ax: (i: number) => number, dt: number) {
    this.release();
    const items = [...root.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [data-tab]')]
      .filter((el) => el.offsetParent !== null && !(el as HTMLButtonElement).disabled);
    if (!items.length) return;
    let i = items.indexOf(document.activeElement as HTMLElement);
    const focus = (n: number) => { const el = items[(n + items.length) % items.length]; el.focus({ preventScroll: false }); el.scrollIntoView({ block: 'nearest' }); };
    this.navT -= dt;
    const v = ax(1), h = ax(0);
    const wantNext = edge(BTN.DOWN) || edge(BTN.RIGHT) || (this.navT <= 0 && (v > 0.6 || h > 0.6));
    const wantPrev = edge(BTN.UP) || edge(BTN.LEFT) || (this.navT <= 0 && (v < -0.6 || h < -0.6));
    if (wantNext) { focus(i < 0 ? 0 : i + 1); this.navT = 0.22; }
    else if (wantPrev) { focus(i < 0 ? items.length - 1 : i - 1); this.navT = 0.22; }
    if (i < 0 && !wantNext && !wantPrev && edge(BTN.A)) { focus(0); return; }
    if (edge(BTN.A) && i >= 0) items[i].click();
    // B / Start: back out (the same as Esc everywhere: closes panels, leaves settings, resumes from pause)
    if (edge(BTN.B) || edge(BTN.START)) {
      if (root.id === 'menu' && edge(BTN.START)) { (document.getElementById('bPlay') as HTMLButtonElement | null)?.click(); return; }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    }
    void gp;
  }
}

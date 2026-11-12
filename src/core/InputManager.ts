/** Keyboard / mouse / pointer-lock / touch input. */
export class InputManager {
  keys = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  locked = false;
  enabled = true;
  // touch
  touchMove = { x: 0, y: 0 };
  touchRun = false;
  lookDX = 0; // radians, from touch swipes
  lookDY = 0;
  isTouch = false;
  /** A controller is in use: don't grab the mouse (there's nothing to click with). */
  padActive = false;
  noLock = false;
  private dragging = false;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'Tab', 'F3'].includes(e.code)) e.preventDefault(); // F3 is the game-mode key (F3 + N), not the browser's find
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    window.addEventListener('mouseup', (e) => { this.dragging = false; if (e.button === 1) this.middleDown = false; });
    // middle button (press the scroll wheel) = zoom; stop the browser's autoscroll from kicking in
    window.addEventListener('mousedown', (e) => { if (e.button === 1 && this.enabled) { e.preventDefault(); this.middleDown = true; } });
    window.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
    window.addEventListener('blur', () => { this.middleDown = false; });
    // scroll wheel while zoomed adjusts how far
    window.addEventListener('wheel', (e) => { if (this.enabled && (this.locked || this.middleDown)) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked && this.dragging && this.enabled) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; return; }
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.locked && this.enabled && !this.isTouch) { this.dragging = true; if (!this.noLock) this.lock(); }
      else if (this.locked && e.button === 0) this.pressed.add('Mouse0');
    });
  }
  lock() {
    if (this.padActive) return;
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    } catch { /* ignore */ }
  }
  /** Middle mouse button held. */
  middleDown = false;
  /** Scroll-wheel notches since the last frame (+ = towards you). */
  wheel = 0;
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(code: string) { return this.enabled && this.keys.has(code); }
  /** True only on the frame the key went down. */
  hit(code: string) { return this.enabled && this.pressed.has(code); }
  press(code: string) { this.pressed.add(code); }
  endFrame() {
    this.wheel = 0; this.pressed.clear(); this.mouseDX = 0; this.mouseDY = 0; this.lookDX = 0; this.lookDY = 0; }
}

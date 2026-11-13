import { Save } from '../core/Save';
import { Resume } from '../core/Resume';
import { audio } from '../audio/AudioManager';

const $ = (id: string) => document.getElementById(id)!;
type ScreenId = 'loading' | 'menu' | 'pause' | 'settings' | 'controls' | 'about' | 'memory';

/** Loading, main menu, pause, settings, controls, about. */
export class Menus {
  private back: ScreenId = 'menu';
  onPlay?: () => void;
  onResume?: () => void;
  onQuit?: () => void;
  onSettingsChanged?: () => void;
  onToggleMode?: () => void;
  onModeChosen?: () => void;
  /** Pause menu: the game-mode button says what pressing it will do. */
  setModeLabel(spectating: boolean) { const b = document.getElementById('bGameMode'); if (b) b.textContent = spectating ? '🧑‍🍳 Back to running the shop' : '👁 Spectator mode (watch the shop run itself)'; }

  constructor() {
    $('bPlay').onclick = () => this.onPlay?.();
    // game mode, chosen before you play
    const modes = [...document.querySelectorAll<HTMLButtonElement>('.mode')];
    const pick = (m: string) => { modes.forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); };
    modes.forEach((b) => (b.onclick = () => { Save.settings.gameMode = b.dataset.mode as 'shopkeeper' | 'spectator'; Save.writeSettings(); pick(b.dataset.mode!); this.onModeChosen?.(); }));
    pick(Save.settings.gameMode ?? 'shopkeeper');
    // Esc again closes the pause menu (and steps back out of settings / controls / about)
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.repeat || performance.now() - this.shownAt < 250) return;
      if (this.current === 'pause') { e.preventDefault(); e.stopImmediatePropagation(); this.onResume?.(); }
      else if ((this.current === 'settings' || this.current === 'controls' || this.current === 'about') && this.back) { e.preventDefault(); e.stopImmediatePropagation(); this.show(this.back); }
    });
    $('bSettings').onclick = () => this.show('settings', 'menu');
    $('bAbout').onclick = () => this.show('about', 'menu');
    let armed = false;
    $('bReset').onclick = () => {
      if (!armed) { armed = true; $('bReset').textContent = 'Click again to forget everything and start from Day 1'; setTimeout(() => { armed = false; $('bReset').textContent = 'Start over from Day 1'; }, 5000); return; }
      Resume.clear(); Save.reset(); location.reload();
    };
    $('bResume').onclick = () => this.onResume?.();
    const gm = document.getElementById('bGameMode'); if (gm) gm.onclick = () => this.onToggleMode?.();
    $('bPSettings').onclick = () => this.show('settings', 'pause');
    $('bControls').onclick = () => { this.showControls(); this.show('controls', 'pause'); };
    const mc = document.getElementById('bMControls'); if (mc) mc.onclick = () => { this.showControls(); this.show('controls', 'menu'); };
    document.querySelectorAll<HTMLButtonElement>('[data-ctl]').forEach((b) => (b.onclick = () => this.ctlTab(b.dataset.ctl!)));
    $('bQuit').onclick = () => this.onQuit?.();
    $('bSetBack').onclick = () => this.show(this.back);
    $('bCtlBack').onclick = () => this.show(this.back);
    $('bAboutBack').onclick = () => this.show(this.back);
    this.bindSettings();
  }
  private current: ScreenId | null = 'loading';
  private shownAt = 0;
  show(id: ScreenId | null, back?: ScreenId) {
    if (back) this.back = back;
    this.current = id; this.shownAt = performance.now();
    for (const s of ['loading', 'menu', 'pause', 'settings', 'controls', 'about', 'memory']) $(s).classList.toggle('show', s === id);
  }
  progress(f: number, text?: string) {
    ($('loadbar') as HTMLElement).style.width = `${Math.round(f * 100)}%`;
    const pct = document.getElementById('loadpct'); if (pct) pct.textContent = `${Math.round(f * 100)}%`;
    if (text) $('loadtext').textContent = text;
  }
  /** Show "Continue" when there's an unfinished day saved. */
  setContinue(label: string | null, onRestart: () => void) {
    // older index.html files don't have this button: make it rather than fail
    let b = document.getElementById('bRestartDay') as HTMLButtonElement | null;
    if (!b) {
      b = document.createElement('button'); b.id = 'bRestartDay'; b.className = 'link'; b.textContent = 'Start today again from the morning';
      const reset = document.getElementById('bReset'); if (reset?.parentElement) reset.parentElement.insertBefore(b, reset); else return;
    }
    b.hidden = !label;
    if (!label) return;
    ($('bPlay') as HTMLButtonElement).textContent = `Continue · തുടരാം`;
    $('menuday').textContent = label;
    let armed = false;
    b!.onclick = () => {
      if (!armed) { armed = true; b!.textContent = 'Click again to start today from the morning'; setTimeout(() => { armed = false; b!.textContent = 'Start today again from the morning'; }, 5000); return; }
      onRestart();
    };
  }
  setDay(day: number) { $('menuday').textContent = day > 1 ? `Day ${day} · നാളെയും കട തുറക്കണം` : 'Day 1'; ($('bPlay') as HTMLButtonElement).textContent = day > 1 ? `Open the shop · Day ${day}` : 'Play · തുടങ്ങാം'; }
  /** Controls screen: open on the tab for whatever the player is using right now. */
  currentMode: () => string = () => 'keyboard';
  private showControls() { this.ctlTab(this.currentMode()); }
  private ctlTab(mode: string) {
    document.querySelectorAll<HTMLButtonElement>('[data-ctl]').forEach((b) => { const on = b.dataset.ctl === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    document.querySelectorAll<HTMLElement>('[data-ctl-panel]').forEach((t) => (t.hidden = t.dataset.ctlPanel !== mode));
  }
  setPauseTime(t: string) { $('pausetime').textContent = t; }

  private bindSettings() {
    const s = Save.settings;
    const sel = (id: string, key: keyof typeof s) => { const e = $(id) as HTMLSelectElement; e.value = String(s[key]); e.onchange = () => { (s as any)[key] = e.value; this.changed(); }; };
    const rng = (id: string, key: keyof typeof s) => { const e = $(id) as HTMLInputElement; e.value = String(s[key]); e.oninput = () => { (s as any)[key] = Number(e.value); this.changed(); }; };
    sel('sQuality', 'quality'); sel('sLang', 'lang'); sel('sWeather', 'weather');
    if (document.getElementById('sControls')) sel('sControls', 'controls');
    const nt = document.getElementById('sNameTags') as HTMLSelectElement | null;
    if (nt) { nt.value = s.nameTags === false ? 'off' : 'on'; nt.onchange = () => { s.nameTags = nt.value === 'on'; this.changed(); }; }
    rng('sMaster', 'master'); rng('sRadio', 'radio'); rng('sAmbient', 'ambient'); rng('sDialogue', 'dialogue'); rng('sSens', 'sensitivity'); rng('sFov', 'fov');
    const inv = $('sInvert') as HTMLInputElement; inv.checked = s.invertY; inv.onchange = () => { s.invertY = inv.checked; this.changed(); };
  }
  private changed() { Save.writeSettings(); audio.applyVolumes(); this.onSettingsChanged?.(); }
}

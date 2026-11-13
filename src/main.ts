import './styles.css';
import { Save } from './core/Save';
import { Resume } from './core/Resume';
import { Game } from './core/Game';
import { Assets } from './world/Assets';
import { Menus } from './ui/Menus';
import { showMemory } from './ui/MemoryScreen';
import { audio } from './audio/AudioManager';
import { TouchControls } from './ui/TouchControls';

/**
 * ഒരു ചായ — Oru Chaya
 * A small Kerala chaayakada where people come for tea, stay for conversations,
 * argue about absolutely everything, and somehow know everyone else's business.
 */
async function loadFonts() {
  const faces = [
    new FontFace('Manjari', "url('assets/fonts/manjari-400-ml.woff2') format('woff2')", { weight: '400', unicodeRange: 'U+0D00-0D7F, U+200C-200D, U+20B9, U+25CC' }),
    new FontFace('Manjari', "url('assets/fonts/manjari-400-latin.woff2') format('woff2')", { weight: '400', unicodeRange: 'U+0000-00FF, U+2000-206F' }),
    new FontFace('Manjari', "url('assets/fonts/manjari-700-ml.woff2') format('woff2')", { weight: '700', unicodeRange: 'U+0D00-0D7F, U+200C-200D, U+20B9, U+25CC' }),
    new FontFace('Manjari', "url('assets/fonts/manjari-700-latin.woff2') format('woff2')", { weight: '700', unicodeRange: 'U+0000-00FF, U+2000-206F' }),
  ];
  // Google Fonts stylesheet (in index.html) first; if it didn't load, fall back to the bundled files
  const ok = await Promise.race([
    Promise.all([document.fonts.load("400 20px 'Manjari'", 'മല'), document.fonts.load("700 20px 'Manjari'", 'മല')]).then((r) => r.every((x) => x.length > 0)),
    new Promise<boolean>((res) => setTimeout(() => res(false), 4000)),
  ]).catch(() => false);
  if (ok) return;
  await Promise.all(faces.map((f) => f.load().then((l) => document.fonts.add(l)).catch(() => {})));
}

async function boot() {
  const bootT = performance.now();
  Save.load();
  const menus = new Menus();
  menus.show('loading');
  menus.progress(0.05, 'കെറ്റിൽ ചൂടാവുന്നു… (warming the kettle)');
  await loadFonts();
  await Assets.loadAll((f) => menus.progress(0.05 + f * 0.75, f < 0.5 ? 'പലഹാരങ്ങൾ നിരത്തുന്നു… (laying out the snacks)' : 'റേഡിയോ ട്യൂൺ ചെയ്യുന്നു… (tuning the radio)'));
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const game = new Game(canvas);
  menus.progress(0.85, 'കട ഒരുക്കുന്നു… (setting up the shop)');
  await new Promise((r) => setTimeout(r, 30));
  game.build();
  menus.progress(1, 'തയ്യാർ.');
  // the village slowly turning behind the menu (stops when the day starts)
  game.menuPanorama();
  menus.setDay(Save.day);
  // an unfinished day from last time?
  let saved = Resume.peek();
  if (saved) menus.setContinue(`Day ${saved.day} · ${game.time.format(saved.minutes)} · left off here`, () => { Resume.clear(); location.reload(); });
  // let the loading photos breathe a moment (at least one cross-fade), then fade into the menu
  const wait = 4200 - (performance.now() - bootT); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const ld = document.getElementById('loading'); ld?.classList.add('leaving'); await new Promise((r) => setTimeout(r, 600));
  ld?.classList.remove('leaving');
  menus.show('menu');

  const resume = () => { menus.show(null); game.paused = false; audio.resume(); game.input.enabled = true; game.input.lock(); };
  const suspendAudio = () => { if (audio.ready && audio.ctx.state === 'running') void audio.ctx.suspend(); };
  menus.onPlay = () => {
    menus.show(null);
    const first = !game.running;
    if (first && saved) Resume.apply(game, saved);
    if (first) game.start();
    if (first) setTimeout(() => game.helperPanel.maybeOffer(), 1500); // Day 2 morning: would you like a helper?
    game.spectator.set(Save.settings.gameMode === 'spectator', first); // the mode picked on the main menu
    if (first && saved) { Resume.afterStart(game, saved); game.ui.note('Picked up where you left off.', 'നിർത്തിയിടത്തുനിന്ന് തുടരുന്നു.', 3); saved = null; }
    resume();
  };
  menus.onResume = resume;
  menus.onToggleMode = () => { game.spectator.set(!game.spectator.active); resume(); };
  menus.currentMode = () => {
    const m = Save.settings.controls ?? 'auto';
    if (m !== 'auto') return m;
    return game.pad.active ? 'controller' : game.input.isTouch ? 'touch' : 'keyboard';
  };
  menus.onQuit = () => { Resume.write(game); Save.write(); location.reload(); };
  // closing the tab / browser, or switching away: save the day as it stands
  const saveNow = () => { if (game.running && !game.ended) Resume.write(game); };
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('beforeunload', saveNow);
  menus.onSettingsChanged = () => { game.camera.fov = Save.settings.fov; game.camera.updateProjectionMatrix(); applyControls(game); };
  game.onPause = () => {
    if (game.ended) return;
    game.paused = true; game.input.unlock(); suspendAudio();
    menus.setPauseTime(`${game.time.format()} · ${game.time.format(undefined, true)} · Day ${Save.day}`);
    menus.setModeLabel(game.spectator.active);
    menus.show('pause', 'pause');
  };
  // switching tabs pauses (and silences) the game
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); if (document.hidden && game.running && !game.paused && !game.ended) game.onPause?.(); });
  // losing pointer lock (browser Esc) pauses too
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && game.running && !game.paused && !game.ended && !game.input.isTouch && !game.input.noLock) setTimeout(() => { if (!document.pointerLockElement && !game.paused) game.onPause?.(); }, 50);
  });
  game.onEnd = (img) => {
    setTimeout(() => showMemory(game, img, () => { Save.data.day++; Save.write(); location.reload(); }), 900);
  };
  setupTouch(game);
  (window as any).__game = game; // handy for debugging in the console
}

let touch: TouchControls | null = null;
/** Settings → Controls: automatic, or always keyboard & mouse / controller / touch. */
function applyControls(game: Game) {
  const mode = Save.settings.controls ?? 'auto';
  const touchDevice = 'ontouchstart' in window && matchMedia('(pointer: coarse)').matches;
  const wantTouch = mode === 'touch' || (mode === 'auto' && touchDevice);
  if (wantTouch && !touch) touch = new TouchControls(game);
  document.body.classList.toggle('touch', wantTouch);
  game.input.isTouch = wantTouch;
  game.pad.configure(mode);
}
function setupTouch(game: Game) { applyControls(game); }

boot().catch((e) => {
  console.error(e);
  const t = document.getElementById('loadtext'); if (t) t.textContent = 'Something went wrong while loading: ' + (e?.message ?? e);
});

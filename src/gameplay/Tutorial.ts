import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { isSnack } from '../data/foods';

/**
 * Day 1: the first customer is a lesson. Vasu Mash (a retired teacher, fittingly) comes in as soon
 * as the shutter goes up, orders one chaya and one pazhampori, and pays with a ₹50 note. A banner at
 * the top says what to do next, read straight from the game's state. Nobody else comes in until he
 * has left, and the clock runs at a quarter of its speed meanwhile.
 */
export class Tutorial {
  active = false;
  private tutor: NPC | null = null;
  private spawned = false;
  private finishT = 0;
  private el: HTMLDivElement;
  private textEl: HTMLSpanElement;
  private stepEl: HTMLSpanElement;

  constructor(private game: Game) {
    this.el = document.createElement('div'); this.el.id = 'tutorial'; this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-live', 'polite');
    this.stepEl = document.createElement('span'); this.stepEl.className = 'tu-step';
    this.textEl = document.createElement('span'); this.textEl.className = 'tu-text';
    const skip = document.createElement('button'); skip.className = 'tu-skip'; skip.textContent = game.input.isTouch ? 'Skip tutorial' : 'Skip tutorial (K)';
    skip.addEventListener('click', () => this.finish(true));
    skip.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
    this.el.append(this.stepEl, this.textEl, skip);
    document.body.appendChild(this.el);
    this.active = game.save.day === 1 && !game.save.flag('tutorialDone');
  }

  /** While true, nobody but the tutorial customer comes in. */
  get blocking() { return this.active && this.finishT === 0; }
  /** The clock crawls while you learn. */
  get timeScale() { return this.blocking ? 0.25 : 1; }

  update(dt: number) {
    if (!this.active || this.game.spectator?.active) { this.show(null); return; }
    const g = this.game;
    if (this.finishT > 0) { // the last tip lingers a little after the lesson
      this.finishT -= dt;
      if (this.finishT <= 0) this.finish(false);
      else this.show(this.lastTip(), 'Done!');
      return;
    }
    if (!g.routine.open) {
      this.show(g.routine.shutterAnim > 0 ? 'Opening up…' : 'Welcome to your chaayakada! Walk to the shutter at the front and press E to open the shop.', 'Step 1');
      return;
    }
    if (!this.spawned) this.spawnTutor();
    const n = this.tutor!; const o = n.order;
    if (!n.present) { this.done(); return; }
    let step = '', msg = '';
    if (['arriving', 'toCounter'].includes(n.state) || (!o && n.state !== 'leaving')) { step = 'Step 2'; msg = 'Your first customer, Vasu Mash, is on his way. Go behind the counter.'; }
    else if (o && !o.confirmed) { step = 'Step 2'; msg = g.ui.active ? 'He\'s ordering. Pick a reply with 1–4 (or tap it).' : 'Look at Vasu Mash and press E to take his order.'; }
    else if (o && !g.orders.complete(o)) {
      const rem = g.orders.remaining(o);
      const wantsTea = rem.find((i) => i.id === 'chaya');
      const wantsSnack = rem.find((i) => isSnack(i.id));
      const holdTea = g.hands.findDrink('chaya');
      const holdSnack = g.hands.items.some((h) => h.kind === 'snack');
      if (holdTea && wantsTea) { step = 'Step 4'; msg = 'Tea\'s ready! Turn to Vasu Mash, look at him and press E to hand it over.'; }
      else if (wantsTea && g.tea.pouring) { step = 'Step 3'; msg = 'Pouring from a height, the proper way… wait for it.'; }
      else if (wantsTea && g.hands.emptyGlass()) { step = 'Step 3'; msg = 'Now take the glass to the big kettle on the back counter. Look at it, press E and choose Chaya.'; }
      else if (wantsTea) { step = 'Step 3'; msg = 'He wants a chaya. Pick up a clean glass from the tray on the counter (look at it, press E).'; }
      else if (holdSnack && wantsSnack) { step = 'Step 6'; msg = 'Give the pazhampori to Vasu Mash: look at him and press E.'; }
      else if (wantsSnack) { step = 'Step 5'; msg = 'Now the snack. From behind the counter, look at the pazhampori in the glass cabinet and press E to take one.'; }
      else { step = 'Step 4'; msg = 'Hand Vasu Mash what you\'re holding (look at him, press E).'; }
    }
    else if (n.state === 'consuming' || n.state === 'lingering') { step = 'Step 7'; msg = 'He\'s enjoying it. Meanwhile, try the radio on the back shelf (E), or switch on the fan.'; }
    else if (g.ui.has(`pay-${n.id}`)) { step = 'Step 8'; msg = 'He\'s asking for the bill. Tell him the amount: pick the first reply.'; }
    else if (g.money.piles.some((p) => p.npc === n)) { step = 'Step 8'; msg = 'He put a ₹50 note on the counter. Look at it and press E to take it and give his change.'; }
    else if (n.state === 'toPay' || n.state === 'paying') { step = 'Step 8'; msg = 'Time to settle up. He\'s coming to the counter to pay.'; }
    else if (n.state === 'leaving') { this.done(); return; }
    else { step = 'Step 7'; msg = 'Keep an eye on Vasu Mash.'; }
    this.show(msg, step);
  }

  private spawnTutor() {
    const g = this.game; this.spawned = true;
    const n = g.npcs.byId('vasu'); if (!n) { this.finish(true); return; }
    this.tutor = n; n.tutor = true; n.payWith = 50;
    if (n.present) return;
    g.npcs.beginVisit(n, { arrive: '00:00', stay: 6, standAtCounter: true, from: 'west', orders: [{ items: [['chaya', 1], ['pazhampori', 1]], weight: 1 }] });
  }

  private done() { this.finishT = 14; if (this.tutor) { this.tutor.tutor = false; this.tutor.payWith = undefined; } }

  private lastTip() {
    const g = this.game;
    const dirty = g.tea.dirtyOnTables.length + g.hands.dirtyGlasses().length;
    return dirty ? 'That\'s it, the shop is yours! He left his glass: pick it up and wash it at the basin (back right). Customers will start coming in now.'
      : 'That\'s it, the shop is yours! Customers will start coming in now. Press Z/X to scroll back through conversations.';
  }

  finish(skipped: boolean) {
    this.active = false; this.finishT = 0;
    if (this.tutor) { this.tutor.tutor = false; this.tutor.payWith = undefined; }
    this.game.save.setFlag('tutorialDone'); this.game.save.write();
    if (skipped) this.game.ui.note('Tutorial skipped. The shop is yours.', 'ട്യൂട്ടോറിയൽ ഒഴിവാക്കി.', 2.5);
    this.show(null);
  }

  private shown = '';
  private show(msg: string | null, step = '') {
    const key = msg ? step + msg : '';
    if (key === this.shown) return; this.shown = key;
    this.el.classList.toggle('show', !!msg);
    if (msg) { this.stepEl.textContent = step; this.textEl.textContent = msg; }
  }
}

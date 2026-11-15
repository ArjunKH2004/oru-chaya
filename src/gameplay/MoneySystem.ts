import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { ASK_BILL, OWNER_BILL, PAY_CREDIT, PAY_EXACT, PAY_NOTE, PAY_UPI } from '../data/dialogue';
import { pick, chance } from '../core/Random';
import { moneyMesh } from './Items';
import { Sfx } from '../audio/Synth';
import { PAY_POINTS } from '../world/Layout';
import { handwrittenBoard } from '../world/Textures';

interface Pile { obj: THREE.Object3D; amount: number; change: number; npc: NPC; id: string; onCollected?: () => void }

/** Cash on the counter, change from the tin, the odd GPay ding, and the credit (പറ്റ്) board. */
export class MoneySystem {
  piles: Pile[] = [];
  private seq = 0;
  private waiting = new Map<NPC, () => void>();
  private autoPay = new Map<NPC, () => void>();
  constructor(private game: Game) {
    game.interact.register({
      id: 'cashtin', objects: [game.shop.cashTin], range: 2.4,
      prompt: () => `Cash tin · ₹${game.log.takings} today`,
      interact: () => { Sfx.coin(game.shop.cashTin.position); },
    });
  }

  /** NPC is at the counter ready to pay. Calls `done` when they can leave. */
  settle(npc: NPC, spot: number, doneIn: () => void) {
    // whatever happens, `done` lets the customer go exactly once
    let fired = false;
    const done = () => { if (fired) return; fired = true; this.waiting.delete(npc); doneIn(); };
    this.waiting.set(npc, done);
    const g = this.game; const o = npc.order;
    const total = o ? o.total : 0;
    if (!o || total <= 0) { done(); return; }
    const q = pick(npc.def?.owner ? OWNER_BILL : ASK_BILL); npc.say(q.ml, q.en, { toPlayer: true });
    const canCredit = npc.def?.pays === 'credit-sometimes' || g.save.data.credit.some((c) => c.name === npc.nameMl);
    const options = [
      { ml: `${total} രൂപ.`, en: `₹${total}.`, cb: () => { g.playerSay(`${total} രൂപ.`, `₹${total}.`); later(() => this.pay(npc, spot, total, done), 800); } },
      { ml: 'ഇന്ന് വേണ്ട, സാരമില്ല.', en: "Don't worry about it today.", cb: () => {
        g.playerSay('ഇന്ന് വേണ്ട, സാരമില്ല.', "Don't worry about it today.");
        g.save.npc(npc.id).favour += 1; g.save.npc(npc.id).familiarity += 0.5;
        later(() => { npc.say('അയ്യോ, അത് വേണ്ട... ശരി, നാളെ ഞാൻ തരും.', "Oh, you shouldn't... alright, I'll make it up tomorrow.", { toPlayer: true }); g.log.moment(`gave:${npc.id}`); done(); }, 800);
      } },
    ];
    if (canCredit) options.push({ ml: 'പറ്റിൽ എഴുതാം.', en: "I'll put it on your account.", cb: () => { g.playerSay('പറ്റിൽ എഴുതാം.', "I'll put it on your account."); later(() => { this.credit(npc, total); done(); }, 800); } });
    g.ui.offer({
      id: `pay-${npc.id}`, title: { ml: `${npc.nameMl} — ബില്ല്`, en: `${npc.name} — the bill` }, priority: 4, timeout: 12, options,
      onTimeout: () => { this.autoPay.get(npc)?.(); },
    });
    this.autoPay.set(npc, () => {
      this.autoPay.delete(npc); g.ui.withdraw(`pay-${npc.id}`);
      npc.say('ശരി, ഇതാ.', `Alright — ₹${total}, here.`, { toPlayer: true });
      this.pay(npc, spot, total, done);
    });
  }

  private pay(npc: NPC, spot: number, total: number, done: () => void) {
    const g = this.game; const forced = npc.payWith;
    const style = forced ? 'note' : npc.def?.pays ?? 'cash';
    if (style === 'upi' || (style === 'cash' && chance(0.15))) {
      npc.model.armPose = 'phone';
      const l = pick(PAY_UPI); npc.say(l.ml, l.en, { toPlayer: true });
      later(() => { Sfx.upi(); g.ui.note(`₹${total} received · ലഭിച്ചു`, `₹${total} ലഭിച്ചു`, 2.5); g.log.takings += total; npc.model.armPose = 'idle'; done(); }, 1600);
      return;
    }
    if (style === 'credit-sometimes' && chance(0.35)) {
      const l = pick(PAY_CREDIT); npc.say(l.ml, l.en, { toPlayer: true });
      this.credit(npc, total); done(); return;
    }
    let given = total; let change = 0;
    if (forced && forced > total) {
      given = forced; change = given - total;
      const l = pick(PAY_NOTE); npc.say(l.ml.replace('{amt}', String(given)), l.en.replace('{amt}', String(given)), { toPlayer: true });
    } else if (style === 'exact' || chance(0.45)) { const l = pick(PAY_EXACT); npc.say(l.ml, l.en, { toPlayer: true }); }
    else {
      given = total <= 20 ? 20 : total <= 50 ? 50 : 100; if (given === total) given = total <= 50 ? 100 : 200;
      change = given - total;
      const l = pick(PAY_NOTE); npc.say(l.ml.replace('{amt}', String(given)), l.en.replace('{amt}', String(given)), { toPlayer: true });
    }
    const obj = moneyMesh(given); const p = PAY_POINTS[spot] ?? PAY_POINTS[0];
    obj.position.copy(p); this.game.scene.add(obj);
    Sfx.coin(p);
    const id = `money-${this.seq++}`;
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.25), g.shop.hit); hb.position.y = 0.04; obj.add(hb);
    const pile: Pile = { obj, amount: given, change, npc, id };
    this.piles.push(pile);
    g.interact.register({
      id, objects: [obj], range: 2.5,
      prompt: () => (change ? `Take ₹${given}, give ₹${change} back` : `Take the ₹${given}`),
      interact: () => this.collect(pile),
    });
    if (!change) done();
    else pile.onCollected = done;
  }

  /** Nobody answered "how much?": the customer pays what's on the board and moves on. */
  payUnasked(npc: NPC) { this.autoPay.get(npc)?.(); }
  /** Is this customer still waiting on their change? */
  awaitingChange(npc: NPC) { return this.piles.some((p) => p.npc === npc && p.change > 0 && p.onCollected); }
  /** Let a customer leave even though the bill/change never got sorted (they'll be back tomorrow). */
  release(npc: NPC) {
    for (const p of this.piles) if (p.npc === npc) p.onCollected = undefined;
    this.waiting.get(npc)?.();
  }

  collect(pile: Pile, by?: NPC) {
    const g = this.game;
    if (!this.piles.includes(pile)) return; // someone already picked it up
    g.interact.unregister(pile.id);
    pile.obj.parent?.remove(pile.obj);
    this.piles = this.piles.filter((p) => p !== pile);
    g.log.takings += pile.amount - pile.change;
    Sfx.coin(g.shop.cashTin.position);
    if (pile.change) {
      if (by) by.say(`ബാക്കി ${pile.change}.`, `Here's ₹${pile.change} change.`, { toPlayer: true });
      else g.playerSay(`ബാക്കി ${pile.change}.`, `Here's ₹${pile.change} change.`);
      later(() => Sfx.coin(pile.npc.pos.clone().add(new THREE.Vector3(0, 1, 0))), 500);
    }
    pile.onCollected?.();
  }

  credit(npc: NPC, amt: number) {
    const g = this.game;
    const list = g.save.data.credit;
    const ex = list.find((c) => c.name === npc.nameMl);
    if (ex) ex.amount += amt; else list.push({ name: npc.nameMl, amount: amt });
    g.log.credit += amt;
    this.redrawCredit();
    Sfx.rustle(g.shop.cashTin.position, 2);
  }
  redrawCredit() {
    const g = this.game;
    const rows = g.save.data.credit.slice(-8).map((c) => `${c.name} — ${c.amount}`);
    const old = g.shop.creditMat.map; g.shop.creditMat.map = handwrittenBoard('പറ്റ് ബുക്ക്', rows); g.shop.creditMat.needsUpdate = true; old?.dispose();
  }
}

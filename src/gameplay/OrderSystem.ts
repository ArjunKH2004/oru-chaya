import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { DRINKS, DrinkId, isDrink, isSnack, ItemId, itemEn, itemMl, itemPrice, ML_NUM, EN_NUM, SnackId, SNACKS } from '../data/foods';
import { ALT_TPL, ASK_AVAIL, ORDER_NONE, SOLDOUT_SEEN, THANKS, USUAL } from '../data/dialogue';
import { pick, chance } from '../core/Random';
import { Sfx } from '../audio/Synth';
import { snackMesh } from './Items';

export interface OrderItem { id: ItemId; qty: number; delivered: number }
export interface Order { npc: NPC; items: OrderItem[]; confirmed: boolean; refused: SnackId[]; total: number; consumed: boolean; onSettled?: (o: Order) => void }

const fmt = (items: OrderItem[]) => {
  const parts = items.filter((i) => i.qty > 0);
  return {
    ml: parts.map((i) => `${ML_NUM[i.qty] ?? i.qty} ${itemMl(i.id)}`).join(', ') + '.',
    en: parts.map((i) => `${EN_NUM[i.qty] ?? i.qty} ${itemEn(i.id).toLowerCase()}`).join(', ') + '.',
  };
};

/** Ordering as a conversation: confirm, say something ran out, offer what's left, serve by hand. */
export class OrderSystem {
  constructor(private game: Game) {}

  remaining(o: Order) { return o.items.filter((i) => i.delivered < i.qty); }
  complete(o: Order) { return this.remaining(o).length === 0; }
  total(o: Order) { return o.items.reduce((s, i) => s + itemPrice(i.id) * i.qty, 0); }
  describeRemaining(o: Order) {
    const r = this.remaining(o).map((i) => ({ ...i, qty: i.qty - i.delivered }));
    return fmt(r);
  }

  /** NPC arrives at the counter and asks. `onSettled` runs once the order is agreed. */
  place(npc: NPC, items: [ItemId, number][], onSettled: (o: Order) => void, opts: { usual?: boolean } = {}) {
    const o: Order = { npc, items: items.map(([id, qty]) => ({ id, qty, delivered: 0 })), confirmed: false, refused: [], total: 0, consumed: false, onSettled };
    npc.order = o;
    const snack = o.items.find((i) => isSnack(i.id));
    // sometimes they first ask whether a snack is there
    if (snack && chance(0.3) && !opts.usual) {
      const s = SNACKS[snack.id as SnackId];
      const q = pick(ASK_AVAIL);
      npc.say(q.ml.replace('{snack}', s.ml), q.en.replace('{snackEn}', s.en.toLowerCase()), { toPlayer: true });
      this.game.ui.offer({
        id: `order-${npc.id}`, title: { ml: npc.nameMl, en: npc.name }, priority: 5, timeout: 12,
        options: [
          { ml: 'ഉണ്ട്.', en: 'Yes, there is.', cb: () => { this.game.playerSay('ഉണ്ട്.', 'Yes.'); later(() => this.ask(o, onSettled), 900); } },
          { ml: `ഇല്ല, ${s.ml} തീർന്നു.`, en: `No, the ${s.en.toLowerCase()} is finished.`, cb: () => this.soldOut(o, snack.id as SnackId, onSettled, true) },
          { ml: 'ഒരെണ്ണമേ ഉള്ളൂ.', en: "There's only one.", cb: () => { this.game.playerSay('ഒരെണ്ണമേ ഉള്ളൂ.', "There's only one."); snack.qty = 1; later(() => this.ask(o, onSettled), 900); } },
        ],
        onTimeout: () => this.ask(o, onSettled),
      });
      return o;
    }
    if (opts.usual) {
      const u = pick(USUAL); npc.say(u.ml, u.en, { toPlayer: true });
      this.offerResponse(o, onSettled, true);
    } else this.ask(o, onSettled);
    return o;
  }

  private ask(o: Order, onSettled: (o: Order) => void) {
    const f = fmt(o.items);
    o.npc.say(f.ml, f.en, { toPlayer: true });
    this.offerResponse(o, onSettled);
  }

  private offerResponse(o: Order, onSettled: (o: Order) => void, usual = false) {
    const g = this.game;
    const options: { ml: string; en: string; cb: () => void }[] = [
      { ml: 'ഇപ്പോ തരാം.', en: 'Coming right up.', cb: () => { g.playerSay('ഇപ്പോ തരാം.', 'Coming right up.'); this.settle(o, onSettled); } },
    ];
    if (usual) options.push({ ml: 'പതിവ് എന്തായിരുന്നു?', en: 'What was the usual again?', cb: () => {
      g.playerSay('പതിവ് എന്തായിരുന്നു?', 'What was the usual again?');
      g.save.npc(o.npc.id).familiarity = Math.max(0, g.save.npc(o.npc.id).familiarity - 1);
      later(() => { o.npc.say('ഓർമ്മയില്ലേ? ' + fmt(o.items).ml, "Don't you remember? " + fmt(o.items).en, { toPlayer: true }); this.offerResponse(o, onSettled); }, 900);
    } });
    for (const it of o.items) {
      if (!isSnack(it.id) || it.qty <= 0) continue;
      const s = SNACKS[it.id];
      options.push({ ml: `${s.ml} തീർന്നു.`, en: `${s.en} is finished.`, cb: () => this.soldOut(o, it.id as SnackId, onSettled) });
      if (it.qty >= 2) options.push({ ml: `${s.ml} ഒരെണ്ണമേ ഉള്ളൂ.`, en: `Only one ${s.en.toLowerCase()} left.`, cb: () => {
        g.playerSay(`${s.ml} ഒരെണ്ണമേ ഉള്ളൂ.`, `Only one ${s.en.toLowerCase()} left.`); it.qty = 1;
        later(() => { o.npc.say('ഒന്നെങ്കിൽ ഒന്ന്.', 'One will do.', { toPlayer: true }); this.settle(o, onSettled); }, 900);
      } });
    }
    g.ui.offer({ id: `order-${o.npc.id}`, title: { ml: o.npc.nameMl, en: o.npc.name }, options: options.slice(0, 4), timeout: 14, priority: 5, onTimeout: () => this.settle(o, onSettled) });
  }

  private soldOut(o: Order, id: SnackId, onSettled: (o: Order) => void, askedFirst = false) {
    const g = this.game; const s = SNACKS[id];
    g.playerSay(askedFirst ? `ഇല്ല, ${s.ml} തീർന്നു.` : `${s.ml} തീർന്നു.`, `${s.en} is finished.`);
    g.log.soldOutSaid++;
    o.refused.push(id);
    const it = o.items.find((i) => i.id === id);
    const qty = it?.qty ?? 1;
    if (it) it.qty = 0;
    later(() => {
      // the customer can see into the cabinet from the counter…
      if (g.food.available(id) && chance(0.45)) {
        const l = SOLDOUT_SEEN[0]; o.npc.say(l.ml, l.en, { toPlayer: true });
        g.ui.offer({ id: `order-${o.npc.id}`, title: { ml: o.npc.nameMl, en: o.npc.name }, priority: 5, timeout: 12, options: [
          { ml: 'അത് ഇന്നലത്തേതാ.', en: "Those are yesterday's.", cb: () => { g.playerSay('അത് ഇന്നലത്തേതാ.', "Those are yesterday's."); later(() => { o.npc.say('ഓ! എന്നാൽ വേണ്ട.', 'Oh! Then no thanks.', { toPlayer: true }); o.npc.model.laughT = 1; this.alternative(o, qty, onSettled); }, 900); } },
          { ml: 'ഓ, ശരിയാ! ഇപ്പോ തരാം.', en: "Oh, you're right! Coming up.", cb: () => { g.playerSay('ഓ, ശരിയാ! ഇപ്പോ തരാം.', "Oh, you're right! Coming up."); if (it) it.qty = qty; o.refused.pop(); this.settle(o, onSettled); } },
        ], onTimeout: () => this.alternative(o, qty, onSettled) });
        return;
      }
      this.alternative(o, qty, onSettled);
    }, 1000);
  }

  private alternative(o: Order, qty: number, onSettled: (o: Order) => void) {
    const def = o.npc.def;
    const prefs = (def?.snackPrefs ?? o.npc.snackPrefs ?? ['parippuvada', 'pazhampori']).filter((p) => !o.refused.includes(p) && !o.items.some((i) => i.id === p && i.qty > 0));
    const hasDrink = o.items.some((i) => isDrink(i.id) && i.qty > 0);
    if (!prefs.length || o.refused.length >= 2 || chance(0.2)) {
      const l = hasDrink ? ORDER_NONE[0] : ORDER_NONE[1];
      later(() => { o.npc.say(l.ml, l.en, { toPlayer: true }); this.settle(o, onSettled); }, 300);
      return;
    }
    const alt = prefs[0]; const s = SNACKS[alt];
    const l = pick(ALT_TPL);
    o.npc.say(l.ml.replace('{alt}', s.ml), l.en.replace('{altEn}', s.en.toLowerCase()), { toPlayer: true });
    const ex = o.items.find((i) => i.id === alt);
    if (ex) ex.qty = Math.max(1, qty); else o.items.push({ id: alt, qty: Math.min(qty, 2), delivered: 0 });
    this.offerResponse(o, onSettled);
  }

  private settle(o: Order, onSettled: (o: Order) => void) {
    o.items = o.items.filter((i) => i.qty > 0);
    if (!o.items.length) { o.items = [{ id: 'vellam', qty: 1, delivered: 0 }]; }
    o.confirmed = true; o.total = this.total(o);
    this.game.ui.withdraw(`order-${o.npc.id}`);
    onSettled(o);
  }

  /** Put the order question back up (e.g. the player walks up to someone still waiting to order). */
  reoffer(o: Order) {
    if (o.confirmed || !o.onSettled) return;
    const f = fmt(o.items.filter((i) => i.qty > 0));
    o.npc.say(f.ml, f.en, { toPlayer: true });
    this.offerResponse(o, o.onSettled);
  }
  /** Last resort: treat a stalled order as agreed so the customer carries on. */
  forceSettle(o: Order) { if (!o.confirmed && o.onSettled) this.settle(o, o.onSettled); }

  /** Can the player hand something the NPC still needs? */
  deliverable(o: Order) {
    const h = this.game.hands;
    for (const it of this.remaining(o)) {
      const held = isSnack(it.id) ? h.findSnack(it.id) : h.findDrink(it.id as DrinkId);
      if (held) return { it, held };
    }
    return null;
  }

  deliver(o: Order): boolean {
    const d = this.deliverable(o); if (!d) return false;
    const g = this.game; const npc = o.npc;
    g.hands.remove(d.held);
    d.it.delivered++;
    const obj = d.held.obj;
    obj.scale.setScalar(1);
    if (d.held.kind === 'glass') {
      g.log.teas[d.held.glass.drink as keyof typeof g.log.teas]++;
      Sfx.clink(npc.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0.2);
      if (!npc.held) npc.setHeld(obj); else npc.putOnTable(obj, npc.tableItems.length);
      if (d.held.glass.drink === npc.def?.favouriteDrink) g.save.npc(npc.id).familiarity += 0.25;
    } else {
      d.it.delivered--; this.giveSnack(o, d.it, obj, d.held.id); return true;
    }
    if (this.complete(o)) {
      const t = pick(THANKS); npc.say(t.ml, t.en, { toPlayer: true });
      g.npcs.onServed(npc);
    }
    return true;
  }

  /** A snack goes on a small plate on their table (or into the hand). Used by you and by Appu. */
  giveSnack(o: Order, it: OrderItem, obj: THREE.Object3D, id: SnackId) {
    const g = this.game, npc = o.npc;
    it.delivered++;
    g.log.snacksServed++;
    Sfx.rustle(npc.pos, 2);
    obj.scale.setScalar(1);
    const plate = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.01, 12), new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.9, roughness: 0.3 }));
    plate.add(p); obj.position.set(0, 0.02, 0); obj.rotation.set(0, 0, 0); plate.add(obj); plate.userData.snack = id;
    if (npc.seat?.tablePos) npc.putOnTable(plate, npc.tableItems.length); else if (!npc.held) npc.setHeld(plate); else npc.putOnTable(plate, npc.tableItems.length);
    if (this.complete(o)) {
      const t = pick(THANKS); npc.say(t.ml, t.en, { toPlayer: true });
      g.npcs.onServed(npc);
    }
  }

  /** Extra helper used by NPCs to make the "same again" request mid-visit. */
  addItem(o: Order, id: ItemId, qty = 1) {
    const ex = o.items.find((i) => i.id === id);
    if (ex) ex.qty += qty; else o.items.push({ id, qty, delivered: 0 });
    o.total = this.total(o); o.consumed = false;
  }
}
export { snackMesh, DRINKS };

import * as THREE from 'three';
import type { Game } from '../core/Game';
import { NPC } from '../npc/NPC';
import { pathBetween } from '../npc/NPCNavigation';
import { SPOTS, SHOP, V } from '../world/Layout';
import { isSnack, SnackId, DrinkId } from '../data/foods';
import type { Order } from '../gameplay/OrderSystem';

type Step = () => boolean; // returns true when done

const BEHIND = -2.05;       // standing line behind the counter (customer side of the back bench)
const BENCH = -2.85;        // standing line at the back bench (kettle, tins, crate)
const GAP_IN = V(3.7, 0, -2.2), GAP_OUT = V(3.7, 0, 0.2); // the way round the end of the counter

/**
 * Spectator mode's shopkeeper: the computer runs the shop with the same tools you use: it opens up,
 * takes orders, pours tea, fetches snacks, serves, takes the money, restocks, washes up and
 * closes at night. Its body stands in for yours (customers talk to it as they would to you).
 */
export class AutoKeeper {
  body: NPC;
  private steps: Step[] = [];
  private idleT = 0;
  private replyT = 0;

  constructor(private game: Game) {
    this.body = new NPC(game, {
      skin: 0x8a5a3c, shirt: 0xe8e2d0, lower: 0xf4f2ea, lowerType: 'mundu', hair: 0x14100c, hairStyle: 'side',
      moustache: true, towel: true, height: 1.0, build: 1.02,
    });
    this.body.extra = false; // keep this look (walk-ins get a fresh one each time)
    this.body.name = 'Shopkeeper'; this.body.nameMl = 'കടക്കാരൻ';
    this.body.speed = 2.1; // a brisk shopkeeper
  }

  get busy() { return this.steps.length > 0; }

  start() {
    const g = this.game;
    const at = g.player.pos.clone(); at.y = 0;
    this.body.spawn(SHOP.minX < at.x && at.x < SHOP.maxX && at.z > SHOP.backZ && at.z < SHOP.verandahZ ? at : V(0.5, 0, BEHIND));
    this.body.state = 'keeper' as never;
    this.steps = [];
  }
  stop() {
    this.steps = [];
    this.body.path = [];
    this.body.despawn();
  }

  update(dt: number) {
    const g = this.game, b = this.body;
    b.update(dt);
    // the keeper's body is "you" for everyone else
    g.player.pos.set(b.pos.x, b.pos.y, b.pos.z);
    b.model.armPose = g.hands.count ? 'hold' : 'idle';
    // answer whoever's asking (orders, the bill, small talk): a moment's thought, then the first reply
    if (g.ui.active) { this.replyT += dt; if (this.replyT > 1.4) { this.replyT = 0; g.ui.pick(0); } } else this.replyT = 0;
    // work through the current job, step by step
    while (this.steps.length && this.steps[0]()) this.steps.shift();
    if (this.steps.length) return;
    this.idleT -= dt; if (this.idleT > 0) return;
    this.idleT = 0.4;
    this.plan();
  }

  // ── choosing the next job ──
  private plan() {
    const g = this.game, r = g.routine, h = g.time.hour;
    // anything in hand that nobody's waiting for (they left): snacks back in the cabinet, tea poured away
    const wanted = g.npcs.present().map((n) => n.order).filter((o): o is Order => !!o && o.confirmed && !g.orders.complete(o));
    for (const h of [...g.hands.items]) {
      const forSomeone = wanted.some((o) => g.orders.remaining(o).some((it) => (h.kind === 'snack' ? it.id === h.id : h.kind === 'glass' && it.id === h.glass.drink)));
      if (forSomeone) continue;
      if (h.kind === 'snack') { g.hands.remove(h); h.obj.parent?.remove(h.obj); g.food.putBack(h.id); }
      else if (h.glass.drink && !h.glass.dirty) { h.glass.setDirty(true); }
      else if (!h.glass.drink && !h.glass.dirty) { g.hands.remove(h); h.obj.parent?.remove(h.obj); g.tea.returnClean(); }
    }
    // dirty glasses to the basin
    if (g.hands.dirtyGlasses().length) { this.wash(); return; }
    // open up in the morning, close at night once everyone's gone
    if (!r.open && r.shutterAnim === 0 && !r.closing && !r.closed && h >= 6.8 && h < 19.3) { this.shutter(); return; }
    if (r.open && r.shutterAnim === 0 && h >= 19.6 && !g.npcs.customersInside() && !g.money.piles.length && !g.hands.count) { this.shutter(); return; }
    // lights when it gets dark, fan when it's warm
    if (!r.lightsOn && g.lighting.darkness > 0.3) { this.go(V(3.4, 0, BENCH), () => r.setLights(true)); return; }
    if (!r.fanOn && r.open && h > 9 && h < 18) { this.go(V(3.4, 0, BENCH), () => { g.interact.use('sw-fan'); }); return; }
    // money on the counter
    const pile = g.money.piles[0];
    if (pile) { this.go(V(pile.obj.position.x, 0, BEHIND), () => g.money.collect(pile)); return; }
    // the most impatient order
    const o = this.nextOrder();
    if (o) { this.serve(o); return; }
    // housekeeping
    if (g.food.needsRestock && !g.food.isRestocking) { this.go(V(SPOTS.crate.x, 0, BENCH), () => g.food.startRestock()); this.wait(() => !g.food.isRestocking, 20); return; }
    if (g.tea.dirtyOnTables.length && r.open && !(this.appu && this.game.helper.does('wash'))) { this.collectDirty(); return; }
    if (g.tea.clean < 3 && g.hands.dirtyGlasses().length) { this.wash(); return; }
    // nothing to do: stand behind the counter, facing the customers
    const home = V(0.6, 0, BEHIND);
    if (this.body.pos.distanceTo(home) > 0.4) this.go(home);
    else this.body.face(V(0.6, 0, 2));
  }

  /** With Appu at work, teas and water are his job: the shopkeeper does the snacks (as you would). */
  private get appu() { return this.game.helper.working; }
  private mine(o: Order) { const h = this.game.helper; return this.game.orders.remaining(o).filter((it) => !this.appu || !h.does(isSnack(it.id) ? 'snacks' : 'drinks')); }

  private nextOrder(): Order | null {
    const g = this.game;
    const orders = g.npcs.present().map((n) => n.order).filter((o): o is Order => !!o && o.confirmed && !g.orders.complete(o) && this.mine(o).length > 0);
    orders.sort((a, b) => b.npc.reminderT - a.npc.reminderT);
    return orders[0] ?? null;
  }

  private serve(o: Order) {
    const g = this.game;
    const it = this.mine(o)[0]; if (!it) return;
    if (isSnack(it.id)) {
      const id = it.id as SnackId;
      if (!g.food.available(id)) {
        if (g.food.reserve[id] > 0) { this.go(V(SPOTS.crate.x, 0, BENCH), () => g.food.startRestock()); this.wait(() => !g.food.isRestocking, 20); return; }
        // none left anywhere: say so, like you would
        it.qty = it.delivered; o.total = g.orders.total(o);
        g.playerSay('അത് തീർന്നുപോയി.', 'Sorry, that ran out.');
        if (g.orders.complete(o)) g.npcs.onServed(o.npc);
        return;
      }
      const tray = g.shop.trays.find((t) => t.id === id)!;
      this.go(V(tray.center.x, 0, BEHIND), () => { g.interact.use(`tray-${id}`); });
    } else {
      const drink = it.id as DrinkId;
      if (!g.tea.clean) { if (g.tea.dirtyOnTables.length) this.collectDirty(); else this.wash(); return; }
      if (!g.hands.emptyGlass()) this.go(V(SPOTS.glassTray.x, 0, BEHIND), () => { g.interact.use('glasses'); });
      if (drink === 'vellam') this.go(V(SPOTS.waterJug.x, 0, BENCH), () => { g.interact.use('water'); });
      else {
        if (g.tea.decoction <= 0 && drink !== 'kaapi') this.go(V(SPOTS.tins.x, 0, BENCH), () => { g.interact.use('tins'); });
        this.go(V(SPOTS.pour.x, 0, BENCH), () => g.tea.startPour(drink));
        this.wait(() => !g.tea.pouring, 15);
      }
    }
    // hand it over: across the counter, or out to their table
    this.steps.push(() => {
      const n = o.npc; if (!n.present) { this.steps.length = 1; return true; }
      const standing = !n.seated && n.pos.z < 0.6 && n.pos.z > -1;
      this.goSteps(standing ? V(n.pos.x, 0, BEHIND) : this.besides(n.pos), () => { g.orders.deliver(o); });
      return true;
    });
  }

  private collectDirty() {
    const g = this.game;
    for (const d of g.tea.dirtyOnTables.slice(0, 4)) {
      const at = d.obj.position.clone(); at.y = 0;
      this.go(this.besides(at), () => { g.interact.use(d.id); });
    }
    this.wash();
  }
  private wash() {
    const g = this.game;
    this.go(V(4.45, 0, -2.45), () => { g.interact.use('basin'); });
    this.wait(() => g.hands.dirtyGlasses().length === 0, 8);
  }
  private shutter() {
    const g = this.game;
    this.go(V(0.4, 0, 2.85), () => { this.body.face(V(0.4, 0, 6)); g.interact.use('shutter'); });
    this.wait(() => g.routine.shutterAnim === 0, 8);
  }

  /** A spot just beside someone (or something), on the aisle side. */
  private besides(p: THREE.Vector3) {
    const toward = V(1.9, 0, 1.5).sub(V(p.x, 0, p.z)); if (toward.lengthSq() < 0.01) toward.set(0, 0, 1);
    return V(p.x, 0, p.z).add(toward.normalize().multiplyScalar(0.6));
  }

  // ── step helpers ──
  private go(target: THREE.Vector3, then?: () => void) {
    let started = false;
    this.steps.push(() => {
      if (!started) { started = true; this.body.walk(this.route(this.body.pos, target)); }
      if (this.body.path.length) return false;
      then?.(); return true;
    });
  }
  /** Like go(), but runs right away (used from inside a step). */
  private goSteps(target: THREE.Vector3, then: () => void) {
    this.steps.splice(1, 0, ...this.capture(() => this.go(target, then)));
  }
  private capture(fn: () => void): Step[] { const keep = this.steps; this.steps = []; fn(); const made = this.steps; this.steps = keep; return made; }
  private wait(pred: () => boolean, maxSecs: number) {
    const until = performance.now() + maxSecs * 1000;
    this.steps.push(() => pred() || performance.now() > until);
  }
  private route(from: THREE.Vector3, to: THREE.Vector3) { return shopRoute(from, to); }
}

/** Behind the counter ⇄ the shop floor goes round the counter's end. */
export function shopRoute(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const behind = (p: THREE.Vector3) => p.z < -1.5 && p.x < 4.0;
  const a = behind(from), b = behind(to);
  if (a && b) return [to.clone()];
  if (a && !b) return [GAP_IN.clone(), GAP_OUT.clone(), ...pathBetween(GAP_OUT, to)];
  if (!a && b) return [...pathBetween(from, GAP_OUT), GAP_IN.clone(), to.clone()];
  return pathBetween(from, to);
}

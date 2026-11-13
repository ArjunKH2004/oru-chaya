import * as THREE from 'three';
import type { Game } from '../core/Game';
import { NPC } from '../npc/NPC';
import { shopRoute } from '../player/AutoKeeper';
import { SPOTS, V } from '../world/Layout';
import { DrinkId, isSnack } from '../data/foods';
import { TeaGlass } from './Items';
import { THANKS } from '../data/dialogue';
import { pick } from '../core/Random';
import { Sfx } from '../audio/Synth';
import type { Order } from './OrderSystem';

export const HIRE_COST = 300;
export const DAILY_WAGE = 100;

type Step = () => boolean;
const BACK_TO_WORK = [
  { ml: 'ഒരു മിനിറ്റ്, ചായ എടുക്കട്ടെ.', en: 'One minute, let me get that tea.' },
  { ml: 'ബാക്കി പിന്നെ പറയാം. പണിയുണ്ട്.', en: "Tell you the rest later. Work's calling." },
  { ml: 'അയ്യോ, ആളുകൾ കാത്തിരിക്കുന്നു!', en: 'Ayyo, people are waiting!' },
];
const BEHIND = -2.05, BENCH = -2.85;

/**
 * Appu, the hired helper. Works beside you: pours and serves teas and water, collects and washes
 * used glasses, and restocks the snack cabinet. You still take orders, hand out snacks, chat and
 * take the money. Paid ₹100 a day from the shop's savings.
 */
export class Helper {
  body: NPC;
  private steps: Step[] = [];
  private glass: TeaGlass | null = null;
  private carrying = 0;            // dirty glasses in hand
  private claim: { order: Order; drink: DrinkId } | null = null;
  private idleT = 0;
  private clock = 0;
  served = 0;
  washedToday = 0;

  constructor(private game: Game) {
    this.body = new NPC(game, {
      skin: 0x7e4e30, shirt: 0x2e6fb0, lower: 0x2a2a30, lowerType: 'trousers', hair: 0x0e0a08, hairStyle: 'short',
      height: 0.96, build: 0.92,
    });
    this.body.extra = false;
    this.body.fixedId = 'appu'; this.body.color = '#9fd3ff';
    this.body.voice = { pitch: 175, speed: 1.15, breath: 0.6 };
    this.body.name = 'Appu (helper)'; this.body.nameMl = 'അപ്പു';
    this.body.speed = 2.0;
    this.body.calls = 'ചേട്ടാ'; this.body.callsEn = 'chetta';
  }

  get hired() { return !!this.game.save.data.helper?.hired; }
  get here() { return this.body.present; }
  /** Free to chat: at his spot with nothing in hand and nothing on. */
  get free() {
    const b = this.body;
    return b.present && !this.steps.length && !this.glass && !this.carrying && !b.inConversation && b.busyTalking <= 0
      && this.game.routine.open && b.pos.distanceTo(V(2.0, 0, BEHIND)) < 0.6;
  }

  /** Turn up for work (start of the day, or right after being hired). */
  arrive() {
    if (this.body.present) return;
    this.body.spawn(V(2.0, 0, BEHIND));
    this.body.state = 'helper' as never;
    this.steps = [];
  }
  leave() {
    this.dropAll();
    this.steps = []; this.body.path = [];
    if (this.body.present) this.body.despawn();
  }

  hire() {
    const s = this.game.save.data;
    s.savings = (s.savings ?? 0) - HIRE_COST;
    s.helper = { hired: true, since: s.day };
    this.game.save.write();
    this.arrive();
    this.body.say('നമസ്കാരം ചേട്ടാ! ചായ ഞാൻ നോക്കിക്കോളാം.', "Namaskaram chetta! I'll handle the teas.");
  }
  fire() {
    const s = this.game.save.data;
    s.helper = null; this.game.save.write();
    this.body.say('ശരി ചേട്ടാ. പിന്നെ കാണാം.', 'Alright chetta. See you around.');
    const b = this.body;
    this.dropAll(); this.steps = [];
    b.walk(shopRoute(b.pos, V(1.9, 0, 3.0)).concat([V(0.6, 0, 6.6), V(-9, 0, 7.4)]), () => b.despawn());
  }

  update(dt: number) {
    const g = this.game, b = this.body;
    if (!b.present) return;
    this.clock += dt * Math.max(1, g.time.multiplier);
    b.update(dt);
    b.model.armPose = this.glass || this.carrying ? 'hold' : 'idle';
    for (let guard = 0; guard < 8 && this.steps.length && this.steps[0](); guard++) this.steps.shift();
    if (this.steps.length) return;
    this.idleT -= dt; if (this.idleT > 0) return;
    this.idleT = 0.5;
    if (!g.routine.open) { this.goHome(); return; }
    this.plan();
  }

  // ── what to do next ──
  private plan() {
    const g = this.game;
    // chatting: carry on unless there's work waiting, then excuse himself
    if (this.body.inConversation) {
      if (!this.nextDrink() && !(g.food.needsRestock && !g.food.isRestocking) && !g.tea.dirtyOnTables.length) return;
      g.convo.abortFor(this.body);
      const l = pick(BACK_TO_WORK); this.body.say(l.ml, l.en);
    }
    if (this.glass) { this.findCustomerFor(); return; }
    if (this.carrying) { this.wash(); return; }
    // a drink someone's waiting for, that nobody's making yet
    const job = this.nextDrink();
    if (job) { this.make(job.order, job.drink); return; }
    if (g.food.needsRestock && !g.food.isRestocking) { this.go(V(SPOTS.crate.x, 0, BENCH), () => g.food.startRestock()); return; }
    if (g.tea.dirtyOnTables.length) { this.collect(); return; }
    this.goHome();
  }

  private nextDrink(): { order: Order; drink: DrinkId } | null {
    const g = this.game;
    const orders = g.npcs.present().map((n) => n.order).filter((o): o is Order => !!o && o.confirmed && !g.orders.complete(o));
    orders.sort((a, b) => b.npc.reminderT - a.npc.reminderT);
    for (const o of orders) {
      for (const it of g.orders.remaining(o)) {
        if (isSnack(it.id)) continue;
        const d = it.id as DrinkId;
        // you might already be carrying one for them
        if (g.hands.items.some((h) => h.kind === 'glass' && h.glass.drink === d)) continue;
        return { order: o, drink: d };
      }
    }
    return null;
  }

  private make(order: Order, drink: DrinkId) {
    const g = this.game;
    if (g.tea.clean <= 0) { if (g.tea.dirtyOnTables.length) this.collect(); return; }
    this.claim = { order, drink };
    this.go(V(SPOTS.glassTray.x, 0, BEHIND), () => {
      if (!g.tea.takeClean()) { this.steps.length = 0; this.claim = null; return; }
      this.glass = new TeaGlass(); this.body.setHeld(this.glass.group);
    });
    if (drink === 'vellam') {
      this.go(V(SPOTS.waterJug.x, 0, BENCH), () => { Sfx.water(SPOTS.waterJug, 0.8); });
      this.pause(1.0, () => { if (this.glass) { this.glass.setDrink('vellam'); this.glass.fill = 0.9; } });
    } else {
      this.go(V(SPOTS.pour.x, 0, BENCH), () => {
        if ((drink === 'chaya' || drink === 'kattan') && g.tea.decoction <= 0) { g.tea.decoction = 12; Sfx.rustle(SPOTS.tins, 3); }
        Sfx.pour(SPOTS.pour, 2.4);
      });
      this.pause(2.6, () => {
        if (!this.glass) return;
        this.glass.setDrink(drink); this.glass.fill = 0.85;
        if (drink === 'chaya' || drink === 'kattan') g.tea.decoction = Math.max(0, g.tea.decoction - 1);
      });
    }
    // plan() takes the finished drink to the customer next
  }

  /** Take the drink to whoever it's for (or anyone else still waiting for one like it). */
  private findCustomerFor() {
    const g = this.game, glass = this.glass; if (!glass?.drink) return;
    let o = this.claim?.order;
    const wants = (x: Order | undefined) => !!x && x.npc.present && x.confirmed && g.orders.remaining(x).some((it) => it.id === glass.drink);
    if (!wants(o)) o = g.npcs.present().map((n) => n.order).find((x): x is Order => wants(x ?? undefined)) ?? undefined;
    if (!o) { // nobody wants it any more: pour it away, the glass goes to the basin
      glass.setDirty(true); glass.fill = 0.05; this.body.setHeld(null); this.glass = null; this.carrying++; this.claim = null; return;
    }
    const target = o;
    const n = target.npc;
    const standing = !n.seated && n.pos.z < 0.6 && n.pos.z > -1;
    const to = standing ? V(n.pos.x, 0, BEHIND) : this.beside(n.pos);
    this.go(to, () => this.serve(target));
  }

  private serve(o: Order) {
    const g = this.game, glass = this.glass; if (!glass?.drink) return;
    const it = g.orders.remaining(o).find((x) => x.id === glass.drink);
    if (!it || !o.npc.present) { this.claim = null; return; } // plan() will find someone else
    const npc = o.npc;
    this.body.setHeld(null);
    it.delivered++;
    g.log.teas[glass.drink as keyof typeof g.log.teas]++;
    Sfx.clink(npc.pos.clone().add(V(0, 1, 0)), 0.2);
    if (!npc.held) npc.setHeld(glass.group); else npc.putOnTable(glass.group, npc.tableItems.length);
    this.glass = null; this.claim = null; this.served++;
    if (g.orders.complete(o)) { const t = pick(THANKS); npc.say(t.ml, t.en, { toPlayer: true }); g.npcs.onServed(npc); }
  }

  private collect() {
    const g = this.game;
    for (const d of g.tea.dirtyOnTables.slice(0, 4)) {
      const at = d.obj.position.clone(); at.y = 0;
      this.go(this.beside(at), () => { if (g.tea.pickDirty(d.id)) { this.carrying++; Sfx.clink(at, 0.12); } });
    }
    this.wash();
  }
  private wash() {
    const g = this.game;
    this.go(V(4.45, 0, -2.45), () => { if (this.carrying) Sfx.water(V(4.7, 1.0, -3.4), 1.6); });
    this.pause(1.6, () => { if (this.carrying) { g.tea.washed(this.carrying); this.washedToday += this.carrying; this.carrying = 0; } });
  }

  private goHome() {
    const home = V(2.0, 0, BEHIND);
    if (this.body.pos.distanceTo(home) > 0.4) this.go(home); else this.body.face(V(2.0, 0, 2));
  }

  private dropAll() {
    // whatever's in hand goes back where it came from
    if (this.glass) { this.body.setHeld(null); this.game.tea.washed(1); this.glass = null; }
    if (this.carrying) { this.game.tea.washed(this.carrying); this.carrying = 0; }
    this.claim = null;
  }

  private beside(p: THREE.Vector3) {
    const toward = V(1.9, 0, 1.5).sub(V(p.x, 0, p.z)); if (toward.lengthSq() < 0.01) toward.set(0, 0, 1);
    return V(p.x, 0, p.z).add(toward.normalize().multiplyScalar(0.6));
  }

  // ── step helpers ──
  private go(target: THREE.Vector3, then?: () => void) {
    let started = false;
    this.steps.push(() => {
      if (!started) { started = true; this.body.walk(shopRoute(this.body.pos, target)); }
      if (this.body.path.length) return false;
      then?.(); return true;
    });
  }
  private pause(secs: number, then?: () => void) {
    let t = -1;
    this.steps.push(() => {
      if (t < 0) t = this.clock;
      if (this.clock - t < secs) return false;
      then?.(); return true;
    });
  }
}

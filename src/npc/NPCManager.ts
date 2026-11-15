import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { NPC } from './NPC';
import { EXTRAS, NPCS, NPCDef, OrderOption, Visit } from '../data/npcs';
import { BUS_AD, BUS_STOP, SHOP_POSTER, NAV_NODES, ORDER_SPOTS, SEATS, SeatDef, SHELTER_SPOTS, WAIT_SPOTS, QUEUE_SPOTS, SHOP, V, ROAD, groundHeight } from '../world/Layout';
import { pathBetween, route } from './NPCNavigation';
import { parseTime } from '../world/TimeSystem';
import { RNG, pick, chance, weightedPick } from '../core/Random';
import { ANOTHER, ANOTHER_RAIN, BYE, GIVE_UP, GREET_FAMILIAR, GREET_NEW, RAIN_ARRIVE, RAIN_WAIT, REMINDERS, SHUTTER_WAIT, AD_LOOK, POSTER_QUOTE, OWNER_HELLO, OWNER_MUTTER, OWNER_BYE, OWNER_AD } from '../data/dialogue';
import { events } from '../core/Events';
import { randomOrder } from '../data/randomPeople';
import { ItemId } from '../data/foods';
import { Sfx } from '../audio/Synth';

interface Scheduled { npc: NPC; visit: Visit; at: number; started: boolean }
const ORIGIN: Record<string, string> = { east: 'eastFar', west: 'westFar', north: 'north', bus: 'busStop', auto: 'west' };

/** Routines: who arrives when, where they sit, what they order, when they leave. */
export class NPCManager {
  npcs: NPC[] = [];
  extras: NPC[] = [];
  private schedule: Scheduled[] = [];
  private spots: (NPC | null)[] = ORDER_SPOTS.map(() => null);
  private seats = new Map<string, NPC>();
  private pedestrianT = 10;
  private rng: RNG;
  private lastRainStop = -999;

  constructor(private game: Game) {
    this.rng = new RNG((Math.random() * 2 ** 31) | 0); // a different day every time
    for (const def of NPCS) this.npcs.push(new NPC(game, def.appearance, def));
    for (let i = 0; i < 11; i++) this.extras.push(new NPC(game, EXTRAS[i % EXTRAS.length]));
    this.buildSchedule();
    events.on('weather:rainStart', () => this.onRainStart());
    events.on('weather:rainStop', () => { this.lastRainStop = game.time.minutes; this.onRainStop(); });
  }

  private buildSchedule() {
    const day = this.game.save.day;
    for (const npc of this.npcs) {
      const def = npc.def!;
      const mine: number[] = [];
      def.visits.forEach((v, i) => {
        // the morning bus is the day's opening scene on day 1; everything else is up to chance
        const anchor = day === 1 && def.id === 'rajan' && i === 0;
        if (v.minDay && day < v.minDay) return;
        if (v.every) { if ((day - (v.minDay ?? 1)) % v.every !== 0) return; } // a fixed rhythm (the owner: every other day)
        else if (v.chance !== undefined ? !this.rng.chance(v.chance) : (!anchor && this.rng.chance(0.18))) return;
        const jitter = anchor ? this.rng.int(-2, 4) : this.rng.int(-25, 25);
        const lead = v.from === 'bus' || v.from === 'auto' ? 3 : 9; // walking time
        const visit: Visit = { ...v, stay: def.owner ? v.stay : Math.max(6, Math.round(v.stay * this.rng.range(0.7, 1.3))), orders: this.varyOrders(def, v.orders) };
        const at = Math.max(6 * 60 + 58, parseTime(v.arrive) + jitter - lead);
        mine.push(at);
        this.schedule.push({ npc, visit, at, started: false });
      });
      // now and then a regular drops by at an unusual hour
      if (!def.owner && this.rng.chance(0.3)) {
        const at = this.rng.int(8 * 60, 18 * 60 + 30);
        if (mine.every((m) => Math.abs(m - at) > 120) && def.visits[0].from !== 'bus') {
          const base = def.visits[0];
          this.schedule.push({ npc, visit: { ...base, stay: this.rng.int(15, 45), standAtCounter: base.standAtCounter || this.rng.chance(0.4), orders: this.varyOrders(def, base.orders) }, at, started: false });
        }
      }
    }
    this.schedule.sort((a, b) => a.at - b.at);
  }

  /** Mostly the usual, sometimes something different. */
  private varyOrders(def: NPCDef, orders?: OrderOption[]): OrderOption[] | undefined {
    if (!orders || !this.rng.chance(0.3)) return orders;
    const drinks = ['chaya', 'kattan', 'kaapi'] as const;
    const drink = this.rng.chance(0.6) ? def.favouriteDrink : this.rng.pick(drinks);
    const items: [ItemId, number][] = [[drink, 1]];
    if (this.rng.chance(0.65)) items.push([this.rng.pick(def.snackPrefs), 1]);
    return [{ items, weight: 1 }];
  }

  /** A random walk-in customer: new face, new name, their own order. */
  private walkinT = 5;
  private spawnWalkin() {
    const g = this.game;
    const e = this.extras.find((x) => !x.present); if (!e) return;
    if (this.extras.filter((x) => x.present && x.inShop).length >= 4 || this.full() || g.tutorial?.blocking) return;
    const from = this.rng.pick(['east', 'west', 'north', 'east', 'west'] as const);
    const o = randomOrder();
    e.wantOrder = o.items; e.snackPrefs = o.prefs; e.order = null; e.wet = g.weather.rain > 0.15;
    e.visit = { arrive: '', stay: this.rng.int(10, 40), standAtCounter: this.rng.chance(0.35), from };
    e.speed = 1.1 + Math.random() * 0.3; e.hadSecond = true; e.remindCount = 0; e.reminderT = 0; e.greeted = true;
    e.spawn(NAV_NODES[ORIGIN[from]]);
    this.arrive(e);
  }

  /** After resuming a saved day: visits that were due before now are considered done. */
  skipVisitsBefore(minutes: number) { for (const s of this.schedule) if (s.at < minutes) s.started = true; this.walkinT = 20; }

  /** From 7:36 PM nobody new comes in; whoever's here finishes up and goes. */
  static readonly CLOSING = 19.6;
  closingTime() { return this.game.time.hour >= NPCManager.CLOSING; }

  // ───────── queries ─────────
  seatTaken(id: string) { return this.seats.has(id) || this.game.player.sitting?.id === id; }
  customersInside() { return [...this.npcs, ...this.extras].some((n) => n.inShop); }
  atCounterCount() { return this.spots.filter(Boolean).length; }
  present(): NPC[] { return [...this.npcs, ...this.extras].filter((n) => n.present); }
  byId(id: string) { return this.npcs.find((n) => n.id === id); }
  crowd() { return this.present().filter((n) => n.inShop || n.state === 'sheltering').length; }
  /** Customers here now (anyone who came to the shop and hasn't left yet). */
  customerCount() { return this.present().filter((n) => n.state !== 'passing' && n.state !== 'leaving').length; }
  static readonly MAX_CUSTOMERS = 10;
  full() { return this.customerCount() >= NPCManager.MAX_CUSTOMERS; }

  // one person per standing spot, so nobody stacks inside anybody else
  private holds = new Map<NPC, { list: THREE.Vector3[]; i: number }>();
  private claim(npc: NPC, list: THREE.Vector3[], near?: THREE.Vector3): THREE.Vector3 | null {
    this.release(npc);
    const used = new Set([...this.holds.values()].filter((h) => h.list === list).map((h) => h.i));
    let best = -1, bd = Infinity;
    list.forEach((p, i) => { if (used.has(i)) return; const d = near ? p.distanceTo(near) : i; if (d < bd) { bd = d; best = i; } });
    if (best < 0) return null;
    this.holds.set(npc, { list, i: best });
    return list[best];
  }
  private release(npc: NPC) { this.holds.delete(npc); }
  /** NPCs free to chat. */
  available(): NPC[] {
    return this.npcs.filter((n) => n.present && !n.inConversation && n.busyTalking <= 0 &&
      (['waiting', 'consuming', 'lingering'].includes(n.state)) && (n.seated || n.visit?.standAtCounter));
  }

  // ───────── per-frame ─────────
  update(dt: number) {
    const g = this.game; const now = g.time.minutes;
    for (const s of this.schedule) {
      if (s.started || now < s.at) continue;
      s.started = true;
      if (now > s.at + 60 || now > 19.4 * 60) continue; // too late (e.g. after a time skip)
      if (this.full()) { s.started = false; s.at = now + 4; continue; } // shop's packed: come by a little later
      if (g.tutorial?.blocking && !s.npc.tutor) { s.started = false; s.at = now + 2; continue; } // day 1: one customer at a time while you learn
      this.beginVisit(s.npc, s.visit);
    }
    for (const n of [...this.npcs, ...this.extras]) { n.update(dt); if (n.model.root.visible) this.think(n, dt); }
    this.keepApart(dt);
    // walk-in customers: busier in the morning and evening rush
    const h = g.time.hour;
    if (g.routine.open && h > 7 && h < 19.4) {
      this.walkinT -= g.time.lastDelta;
      if (this.walkinT <= 0) {
        const rush = (h > 7.3 && h < 9.7) || (h > 16 && h < 18.5);
        this.walkinT = rush ? this.rng.range(11, 22) : this.rng.range(21, 48); // game minutes (the day runs fast)
        this.spawnWalkin();
      }
    }
    // passers-by on the road
    this.pedestrianT -= dt;
    if (this.pedestrianT <= 0) {
      this.pedestrianT = 18 + Math.random() * 30;
      const h = g.time.hour;
      if (h > 6.8 && h < 20.5) this.spawnPedestrian();
    }
  }

  /** Standing people gently step apart instead of sharing the same spot. */
  private keepApart(dt: number) {
    const st = this.present().filter((n) => !n.seated && !n.path.length && n.state !== 'passing');
    for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) {
      const A = st[a].pos, B = st[b].pos;
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), min = 0.62;
      if (d >= min) continue;
      const ux = d > 1e-3 ? dx / d : Math.cos(a + b), uz = d > 1e-3 ? dz / d : Math.sin(a + b);
      const push = Math.min((min - d) / 2, 0.8 * dt);
      A.x -= ux * push; A.z -= uz * push; B.x += ux * push; B.z += uz * push;
    }
  }

  // ───────── visits ─────────
  beginVisit(npc: NPC, visit: Visit) {
    const g = this.game;
    if (npc.present) return;
    npc.visit = visit; npc.order = null; npc.hadSecond = false; npc.gaveUp = false; npc.greeted = false; npc.remindCount = 0; npc.reminderT = 0;
    npc.speed = 1.2 + Math.random() * 0.15; npc.wet = g.weather.rain > 0.15;
    const from = visit.from ?? 'east';
    if (from === 'bus') {
      g.traffic.spawnBus({ waitFor: npc.def?.id === 'rajan' ? npc : undefined, onStopped: (door) => { npc.spawn(door); if (!npc.tutor && chance(0.4)) { npc.state = 'arriving'; this.viewAd(npc, () => this.arrive(npc)); } else this.arrive(npc); } }); // 'arriving' so they count as here while they look at the ad
      return;
    }
    if (from === 'auto') {
      g.traffic.spawnAuto(npc, (door) => { npc.spawn(door); this.arrive(npc); });
      return;
    }
    npc.spawn(NAV_NODES[ORIGIN[from]]);
    this.arrive(npc);
  }

  private arrive(npc: NPC) {
    const g = this.game;
    npc.state = 'arriving'; npc.stateT = 0; npc.arrivedAt = g.time.minutes;
    const visit = npc.visit!;
    npc.leaveAt = g.time.minutes + visit.stay + (npc.extra ? 0 : this.rng.int(-5, 8));
    const start = npc.pos.clone();
    npc.walk(pathBetween(start, NAV_NODES.verC, 'verC'), () => this.atShopFront(npc));
    if (npc.def) { g.log.regulars.add(npc.def.id); const mem = g.save.npc(npc.id); if (mem.lastDay !== g.save.day) { mem.visits++; mem.lastDay = g.save.day; mem.familiarity += 0.5; } }
  }

  private atShopFront(npc: NPC) {
    const g = this.game;
    if (!g.routine.open) {
      npc.state = 'waitingShutter'; npc.stateT = 0;
      const spot = this.claim(npc, WAIT_SPOTS, npc.pos);
      if (!spot) { this.leave(npc, false); return; }
      npc.walk(pathBetween(npc.pos, spot, 'verC'));
      return;
    }
    if (g.weather.rain > 0.3 && chance(0.6)) { const l = pick(RAIN_ARRIVE); npc.say(l.ml, l.en); }
    else if (!npc.extra && !npc.tutor && chance(0.1)) { // a glance at the Anjooran poster on the way in
      const l = pick(POSTER_QUOTE); npc.lookTarget = SHOP_POSTER.clone(); npc.say(l.ml, l.en); npc.model.laughT = 1.1;
      later(() => { if (npc.lookTarget?.equals(SHOP_POSTER)) npc.lookTarget = null; }, 2500);
    }
    this.goToCounter(npc);
  }

  private goToCounter(npc: NPC) {
    const i = this.spots.findIndex((s) => s === null);
    if (i < 0) {
      const q = this.claim(npc, QUEUE_SPOTS, ORDER_SPOTS[0]) ?? this.claim(npc, WAIT_SPOTS, npc.pos);
      if (!q) { this.leave(npc, false); return; }
      npc.state = 'toCounter'; npc.stateT = 0; npc.walk(pathBetween(npc.pos, q, 'aisle')); return;
    }
    this.release(npc);
    this.spots[i] = npc;
    npc.state = 'toCounter'; npc.stateT = -999;
    npc.walk(pathBetween(npc.pos, ORDER_SPOTS[i], 'counter'), () => this.atCounter(npc, i));
  }

  private atCounter(npc: NPC, spot: number) {
    const g = this.game;
    npc.face(V(npc.pos.x, 0, SHOP.counterZ)); npc.state = 'ordering'; npc.stateT = 0; npc.reasked = false;
    if (!g.log.firstCustomer) g.log.firstCustomer = npc.nameMl;
    const mem = npc.def ? g.save.npc(npc.id) : null;
    let delay = 600;
    if (npc.def && !npc.greeted) {
      npc.greeted = true;
      if (npc.def.owner) { const l = pick(OWNER_HELLO); npc.say(l.ml, l.en, { toPlayer: true }); delay = 2600; }
      else if (mem && mem.familiarity >= 2.5 && chance(0.6)) { const l = pick(GREET_FAMILIAR); npc.say(l.ml, l.en, { toPlayer: true }); delay = 2200; }
      else if (mem && mem.visits <= 1 && g.save.day === 1 && chance(0.3)) { const l = pick(GREET_NEW); npc.say(l.ml, l.en, { toPlayer: true }); delay = 2200; }
    }
    // Vasu Mash picks up the shop's newspaper on his way in
    if (npc.def?.readsPaper && !g.routine.paperWith && !g.routine.readingPaper) {
      g.routine.paperWith = npc.id;
      npc.model.leftHand.add(g.shop.newspaper); g.shop.newspaper.position.set(0, -0.05, 0.1); g.shop.newspaper.rotation.set(-1.2, 0, 0); g.shop.newspaper.scale.setScalar(0.9);
      Sfx.paper(npc.pos);
    }
    const items = npc.extra ? (npc.wantOrder ?? ([['chaya', 1]] as [ItemId, number][])) : this.chooseOrder(npc.visit!.orders ?? [{ items: [[npc.def!.favouriteDrink, 1]], weight: 1 }]);
    const usual = npc.def?.id === 'sreedharan' && g.save.day >= 2 && (mem?.familiarity ?? 0) >= 1.5;
    later(() => {
      if (!npc.present) return;
      g.orders.place(npc, items, () => this.orderSettled(npc, spot), { usual });
    }, delay);
  }

  private chooseOrder(opts: OrderOption[]): [ItemId, number][] {
    const o = weightedPick(opts, (x) => x.weight)!;
    return o.items.map(([a, b]) => [a, b]);
  }

  private orderSettled(npc: NPC, spot: number) {
    const v = npc.visit!;
    npc.reminderT = 0;
    if (v.standAtCounter) { npc.state = 'waiting'; npc.stateT = 0; return; }
    this.spots[spot] = null;
    const seat = this.pickSeat(npc);
    if (!seat) { npc.visit = { ...v, standAtCounter: true }; this.spots[spot] = npc; npc.state = 'waiting'; return; }
    this.seats.set(seat.id, npc);
    npc.seat = seat; npc.state = 'toSeat';
    const p = route('counter', seat.node); p.push(seat.pos.clone());
    npc.walk(p, () => { npc.sitAt(seat); npc.state = npc.order && this.game.orders.complete(npc.order) ? 'consuming' : 'waiting'; npc.stateT = 0; if (npc.state === 'consuming') this.startConsuming(npc); });
  }

  private pickSeat(npc: NPC): SeatDef | null {
    const prefs = npc.visit?.seat ?? [];
    const rain = this.game.weather.rain > 0.1;
    for (const id of prefs) { const s = SEATS.find((x) => x.id === id)!; if (!this.seatTaken(id) && !(rain && s.outdoor)) return s; }
    const free = SEATS.filter((s) => !this.seatTaken(s.id) && !(rain && s.outdoor));
    // friends like to sit near friends
    const rel = npc.def?.relationships ?? {};
    let best: SeatDef | null = null; let bs = -1;
    for (const s of free) {
      let score = Math.random();
      for (const [sid, other] of this.seats) { const os = SEATS.find((x) => x.id === sid)!; if (rel[other.id] && os.node === s.node) score += 1.5; }
      if (score > bs) { bs = score; best = s; }
    }
    return best;
  }

  /** Called by OrderSystem when every item has been handed over. */
  onServed(npc: NPC) {
    if (npc.state === 'waiting' || npc.state === 'toSeat') {
      if (npc.state === 'waiting') { npc.state = 'consuming'; npc.stateT = 0; this.startConsuming(npc); }
    }
  }
  private startConsuming(npc: NPC) {
    npc.consumeLeft = npc.def?.personality === 'brisk' ? 10 + Math.random() * 6 : 28 + Math.random() * 30;
    npc.model.armPose = npc.held ? 'drink' : 'eat';
  }

  // ───────── per-NPC decisions ─────────
  private think(npc: NPC, dt: number) {
    const g = this.game; const now = g.time.minutes;
    // umbrellas outside in rain
    const outside = npc.pos.z > SHOP.verandahZ + 0.2 || npc.pos.x < SHOP.minX - 0.5 || npc.pos.x > SHOP.maxX + 0.5;
    if (npc.model.pose === 'walk' || npc.path.length) {
      if (outside && g.weather.rain > 0.12 && !npc.held && npc.state !== 'sheltering') npc.model.armPose = 'umbrella';
      else if (npc.model.armPose === 'umbrella') npc.model.armPose = npc.held ? 'hold' : 'idle';
      else if (npc.model.armPose !== 'gesture') npc.model.armPose = npc.held ? 'hold' : 'idle';
      if (outside && g.weather.rain > 0.12 && !npc.extra) npc.wet = true;
    } else if (npc.model.armPose === 'umbrella' && (!outside || g.weather.rain < 0.12)) npc.model.armPose = npc.held ? 'hold' : 'idle';
    switch (npc.state) {
      case 'waitingShutter': {
        if (g.routine.open) { npc.state = 'arriving'; this.goToCounter(npc); break; }
        if (npc.stateT > 6 && npc.stateT - dt <= 6) { const l = pick(SHUTTER_WAIT); npc.say(l.ml, l.en); }
        if (npc.stateT > 25 && npc.stateT - dt <= 25 && npc.def?.id === 'rajan') { npc.say('ബസ് പോകും, ഞാൻ പോട്ടെ.', "The bus will leave — I'm off."); }
        if (now > npc.arrivedAt + (npc.def?.id === 'rajan' ? 8 : 35)) this.leave(npc, false);
        break;
      }
      case 'ordering': {
        // the order question got lost or nobody answered: ask again, then just go with it
        const o = npc.order; const asking = g.ui.has(`order-${npc.id}`);
        if (o && !o.confirmed && !asking && npc.busyTalking <= 0) {
          if (npc.stateT > 20 && !npc.reasked) { npc.reasked = true; g.orders.reoffer(o); }
          else if (npc.stateT > 45) g.orders.forceSettle(o);
        }
        if (o && !o.confirmed && asking && npc.stateT > 45) { // their question has been waiting in the queue too long
          g.orders.forceSettle(o); g.playerSay('ഇപ്പോ തരാം.', 'Coming right up.');
        }
        if (!o && npc.stateT > 40) this.leave(npc, false);
        break;
      }
      case 'paying': {
        const asking = g.ui.has(`pay-${npc.id}`);
        if (g.money.awaitingChange(npc)) {
          if (npc.stateT > 25 && !npc.askedChange) { npc.askedChange = true; npc.say('ബാക്കി?', 'My change?', { toPlayer: true }); }
          if (npc.stateT > 70) { npc.say('ശരി, ബാക്കി നാളെ മതി.', "Fine, give me the change tomorrow.", { toPlayer: true }); g.money.release(npc); }
        } else if (asking && npc.stateT > 45) g.money.payUnasked(npc);
        else if (!asking && npc.stateT > 40) g.money.release(npc);
        break;
      }
      case 'toCounter':
        if (!npc.path.length && npc.stateT > 2) { npc.stateT = 0; if (this.spots.includes(null)) this.goToCounter(npc); }
        break;
      case 'waiting': {
        if (!npc.order) break;
        if (g.orders.complete(npc.order)) { this.onServed(npc); break; }
        npc.reminderT += dt;
        const near = g.player.pos.distanceTo(npc.pos) < 14;
        if (npc.reminderT > 75 + npc.remindCount * 45 && near && !npc.inConversation) {
          npc.reminderT = 0; npc.remindCount++;
          if (npc.remindCount >= 4 && !npc.tutor) { const l = pick(GIVE_UP); npc.say(l.ml, l.en, { toPlayer: true }); npc.gaveUp = true; this.leave(npc, false); }
          else { const l = pick(REMINDERS); npc.say(l.ml, l.en, { toPlayer: true }); }
        }
        if (npc.remindCount >= 3 && npc.reminderT > 60 && !npc.tutor) { npc.gaveUp = true; this.leave(npc, false); }
        // closing time and still nothing? one last look, then home
        else if (this.closingTime() && npc.reminderT > 45 && !npc.inConversation && !npc.tutor) { const l = pick(GIVE_UP); npc.say(l.ml, l.en, { toPlayer: true }); npc.gaveUp = true; this.leave(npc, false); }
        break;
      }
      case 'consuming': {
        npc.consumeLeft -= dt;
        const glass = npc.held as THREE.Object3D | null;
        if (glass && (glass as any).userData) {
          // drain whichever TeaGlass is held
          const tg = this.game.glassOf(glass); if (tg) tg.fill = Math.max(0.05, tg.fill - dt * 0.012);
        }
        if (npc.model.armPose === 'eat' && npc.stateT > 10) npc.model.armPose = npc.held ? 'drink' : 'idle';
        if (npc.consumeLeft <= 0) {
          npc.state = 'lingering'; npc.stateT = 0;
          npc.model.armPose = g.routine.paperWith === npc.id ? 'read' : 'idle';
          // finished snacks disappear from plates
          for (const o of npc.tableItems) o.traverse((c) => { if (c.userData.snack) c.visible = false; });
          if (npc.order) npc.order.consumed = true;
        }
        break;
      }
      case 'lingering': {
        if (npc.def?.owner) this.ownerQuiet(npc, dt);
        if (g.routine.paperWith === npc.id && !npc.inConversation) npc.model.armPose = 'read';
        else if (npc.model.armPose === 'read' && npc.inConversation) npc.model.armPose = 'idle';
        // another round?
        if (!npc.hadSecond && npc.stateT > 20 && npc.order && !npc.inConversation && !npc.extra && !this.closingTime()) {
          npc.hadSecond = true;
          const raining = g.weather.rain > 0.3;
          if (raining ? chance(0.7) : (npc.visit!.stay > 60 && chance(0.4))) {
            const l = pick(raining ? ANOTHER_RAIN : ANOTHER); npc.say(l.ml, l.en, { toPlayer: true });
            const d = npc.def!.favouriteDrink;
            g.orders.addItem(npc.order, d);
            g.ui.offer({ id: `order-${npc.id}`, title: { ml: npc.nameMl, en: npc.name }, timeout: 8, priority: 3, options: [{ ml: 'ഇപ്പോ തരാം.', en: 'Coming right up.', cb: () => g.playerSay('ഇപ്പോ തരാം.', 'Coming right up.') }] });
            npc.state = 'waiting'; npc.stateT = 0; npc.reminderT = 0; npc.remindCount = 0;
            npc.model.armPose = 'idle';
            break;
          }
        }
        const lateClose = this.closingTime() && npc.stateT > 4;
        if ((now >= npc.leaveAt && !npc.inConversation) || lateClose) {
          if (g.weather.rain > 0.4 && !lateClose && now < npc.leaveAt + 60) {
            if (!npc.userWaitRain) { npc.userWaitRain = true; const l = pick(RAIN_WAIT); npc.say(l.ml, l.en); }
            break;
          }
          this.leave(npc, true);
        }
        break;
      }
      case 'sheltering': {
        npc.face(V(npc.pos.x, 0, 20));
        if (g.weather.rain < 0.08 && npc.stateT > 20 && Math.random() < dt * 0.2) { npc.order = null; this.release(npc); npc.state = 'leaving'; this.walkHome(npc); }
        break;
      }
    }
  }

  /** Stand up, settle the bill (if they had anything), walk home. */
  leave(npc: NPC, pay: boolean) {
    const g = this.game;
    this.release(npc);
    g.ui.withdraw(`order-${npc.id}`);
    if (npc.inConversation) g.convo.abortFor(npc);
    // release seat, leave the glass behind
    if (npc.seat) {
      const seat = npc.seat; this.seats.delete(seat.id);
      if (npc.model.pose === 'sit') npc.standUp();
      // on the table top (same height drinks are served at), or, with no table, on the floor beside the chair
      let spotFor: THREE.Vector3; let next: (i: number) => THREE.Vector3;
      if (seat.tablePos) {
        const y = seat.tablePos.y + 0.15;
        spotFor = V(seat.tablePos.x, y, seat.tablePos.z);
        next = (i) => spotFor.clone().add(V(0.12 * (i + 1), 0, 0.04 * (i + 1)));
      } else {
        const side = V(Math.cos(seat.rotY), 0, -Math.sin(seat.rotY)).multiplyScalar(0.62);
        const p = seat.pos.clone().add(side);
        spotFor = V(p.x, groundHeight(p.x, p.z) + 0.005, p.z);
        next = (i) => spotFor.clone().add(V(Math.sin(seat.rotY), 0, Math.cos(seat.rotY)).multiplyScalar(0.15 * (i + 1)));
      }
      let k = 0;
      if (npc.held && g.glassOf(npc.held)) g.tea.leaveDirty(spotFor);
      else k = -1;
      for (const o of npc.tableItems) if (g.glassOf(o)) { g.tea.leaveDirty(k < 0 ? spotFor : next(k)); k++; }
      npc.setHeld(null); npc.clearTable();
      npc.seat = null;
    } else if (npc.held && g.glassOf(npc.held)) {
      // stood at the counter: put the glass down on the counter
      g.tea.leaveDirty(V(npc.pos.x, SHOP.counterTop + 0.005, -0.98)); npc.setHeld(null);
      for (const o of npc.tableItems) if (g.glassOf(o)) g.tea.leaveDirty(V(npc.pos.x + 0.15, SHOP.counterTop + 0.005, -0.98));
      npc.clearTable();
    } else { npc.setHeld(null); npc.clearTable(); }
    npc.model.armPose = 'idle';
    // the newspaper goes back to the counter
    if (g.routine.paperWith === npc.id) { g.routine.paperWith = null; }
    const spotIdx = this.spots.indexOf(npc);
    const hadOrder = !!npc.order && npc.order.items.some((i) => i.delivered > 0);
    if (npc.def?.owner) { // the owner doesn't pay at his own shop: a word on the way out, and off to the bus
      if (spotIdx >= 0) this.spots[spotIdx] = null;
      npc.state = 'leaving'; npc.stateT = 0;
      const l = pick(OWNER_BYE); npc.say(l.ml, l.en, { toPlayer: true });
      later(() => { if (npc.present) this.walkHome(npc); }, 900);
      return;
    }
    if (pay && hadOrder) {
      const i = spotIdx >= 0 ? spotIdx : this.spots.findIndex((s) => s === null);
      if (i >= 0) {
        this.spots[i] = npc; npc.state = 'toPay';
        // only pay for what was actually handed over
        npc.order!.items.forEach((it) => (it.qty = it.delivered)); npc.order!.total = g.orders.total(npc.order!);
        npc.walk(spotIdx >= 0 ? [] : pathBetween(npc.pos, ORDER_SPOTS[i], 'counter'), () => this.atPay(npc, i));
        if (spotIdx >= 0) this.atPay(npc, i);
        return;
      }
    }
    if (spotIdx >= 0) this.spots[spotIdx] = null;
    this.walkHome(npc);
  }

  private atPay(npc: NPC, i: number) {
    const g = this.game;
    npc.face(V(npc.pos.x, 0, SHOP.counterZ)); npc.state = 'paying'; npc.stateT = 0; npc.askedChange = false;
    g.money.settle(npc, i, () => {
      this.spots[i] = null;
      later(() => { if (!npc.present) return; const l = pick(npc.def?.owner ? OWNER_BYE : BYE); npc.say(l.ml, l.en); this.walkHome(npc); }, 700);
    });
  }

  private walkHome(npc: NPC) {
    const g = this.game;
    // passers-by who stopped for tea wait out the rain under the awning, off the counter
    if (npc.extra && g.weather.rain > 0.1) {
      const spot = this.claim(npc, WAIT_SPOTS, npc.pos);
      if (spot) {
        npc.state = 'sheltering'; npc.stateT = 0;
        npc.walk(pathBetween(npc.pos, spot, 'verC'));
        return;
      }
    }
    this.release(npc);
    npc.state = 'leaving'; npc.stateT = 0;
    // forgetting an umbrella after the rain has passed
    if (npc.wet && !npc.extra && g.weather.rain < 0.1 && g.time.minutes - this.lastRainStop < 90 && !g.routine.umbrellaObj && chance(0.45)) {
      g.routine.hangUmbrella(npc.id, true); g.log.umbrellaLeftBy = npc.nameMl;
    }
    const from = npc.visit?.from ?? 'east';
    const finish = () => {
      if (npc.inShop || npc.state !== 'leaving') return;
      if (from === 'bus') g.traffic.releaseBus(npc);
      if (from === 'auto') g.traffic.autoLeave(npc);
      npc.despawn();
      if (!npc.extra || npc.order) g.log.lastCustomerLeft = g.time.format();
    };
    if (from === 'auto') { npc.walk(pathBetween(npc.pos, g.traffic.autoDoor(), 'west'), finish); return; }
    const exitNode = npc.extra ? (npc.pos.x > 0 ? 'eastFar' : 'westFar') : ORIGIN[from];
    // heading east (or to the bus)? some stop at the bus shelter to look at the ad on the way
    if ((exitNode === 'eastFar' || exitNode === 'busStop') && g.weather.rain < 0.15 && g.time.hour < 19.5 && chance(0.3)) {
      npc.walk(pathBetween(npc.pos, NAV_NODES.busStop, 'busStop'), () => {
        if (npc.state !== 'leaving') return;
        this.viewAd(npc, () => { if (npc.state === 'leaving') npc.walk(pathBetween(npc.pos, NAV_NODES[exitNode], exitNode), finish); });
      });
      return;
    }
    npc.walk(pathBetween(npc.pos, NAV_NODES[exitNode], exitNode), finish);
  }

  // ───────── weather ─────────
  private onRainStart() {
    const g = this.game;
    g.log.rainStart = g.log.rainStart ?? g.time.format();
    const h = g.time.hour; if (h < 7 || h > 19.4 || g.tutorial?.blocking) return;
    const n = 2 + Math.floor(Math.random() * 3);
    let k = 0;
    for (const e of this.extras) {
      if (e.present || k >= n || this.full()) continue;
      k++;
      const fromEast = Math.random() < 0.5;
      const start = V(fromEast ? 20 + Math.random() * 12 : -20 - Math.random() * 12, 0, ROAD.walkNear);
      later(() => {
        // this person may have been sent along the road as someone else in the meantime
        if (e.present || this.full()) return;
        e.visit = { arrive: '00:00', stay: 999, standAtCounter: true, from: fromEast ? 'east' : 'west' };
        e.order = null; e.wet = true; e.wantOrder = undefined; e.snackPrefs = undefined;
        const spot = this.claim(e, WAIT_SPOTS, V(start.x > 0 ? 4 : -4, 0, 5));
        if (!spot) return;
        e.spawn(start); e.speed = 2.6; e.state = 'arriving'; e.stateT = 0;
        const wantsTea = g.routine.open && chance(0.55);
        e.walk(pathBetween(start, spot, fromEast ? 'frontE' : 'frontW'), () => {
          e.speed = 1.2;
          if (chance(0.6)) { const l = pick(RAIN_ARRIVE); e.say(l.ml, l.en); }
          if (wantsTea && e.visit) { e.visit.stay = 5; e.leaveAt = g.time.minutes + 4; this.goToCounter(e); }
          else { e.state = 'sheltering'; e.stateT = 0; }
        });
      }, k * 1500 + Math.random() * 2000);
    }
  }
  private onRainStop() {
    // tea-drinking passers-by finish up and go once it's dry
    for (const e of this.extras) if (e.present && e.state === 'lingering') e.leaveAt = this.game.time.minutes + 3 + Math.random() * 10;
  }

  /** Walk up to the bus shelter ad, scan the QR, say something about it, then carry on. */
  viewAd(npc: NPC, then: () => void) {
    const spot = V(BUS_STOP.x + (Math.random() - 0.5) * 1.4, 0, BUS_STOP.z + 0.3);
    npc.walk([spot], () => {
      if (!npc.present) return;
      npc.face(V(spot.x, 0, BUS_AD.z)); npc.lookTarget = V(spot.x * 0.3 + BUS_AD.x * 0.7, BUS_AD.y, BUS_AD.z);
      const prev = npc.model.armPose; npc.model.armPose = 'phone';
      later(() => { if (!npc.present) return; const l: { ml: string; en: string; laugh?: boolean } = pick(npc.def?.owner ? OWNER_AD : AD_LOOK); npc.say(l.ml, l.en); if (l.laugh) npc.model.laughT = 1.2; }, 1400);
      later(() => { if (!npc.present) return; npc.model.armPose = prev === 'phone' ? 'idle' : prev; npc.lookTarget = null; then(); }, 6000);
    });
  }

  /** Arjun's quiet spells at the table: a while sketching, a while on his phone, sometimes a word to himself. */
  private ownerQuiet(npc: NPC, dt: number) {
    if (npc.inConversation || npc.busyTalking > 0) { if (npc.model.armPose === 'read' || npc.model.armPose === 'phone') npc.model.armPose = 'idle'; npc.quietT = 4; return; }
    npc.quietT = (npc.quietT ?? 6) - dt;
    if (npc.quietT > 0) return;
    npc.quietT = 18 + Math.random() * 30;
    if (!npc.sketchbook) { // his own sketchbook, open in his hands while he sketches
      const bk = new THREE.Group();
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.15), new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.85 }));
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.004, 0.14), new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.95 })); page.position.y = 0.005;
      bk.add(cover, page); bk.position.set(0.09, -0.06, 0.08); bk.rotation.set(-1.15, 0, 0); bk.visible = false;
      npc.model.leftHand.add(bk); npc.sketchbook = bk;
    }
    const r = Math.random();
    npc.model.armPose = r < 0.45 ? 'read' : r < 0.75 ? 'phone' : 'idle'; // sketchbook, phone, or just looking out at the road
    npc.lookTarget = null;
    if (Math.random() < 0.3) { const l = pick(OWNER_MUTTER); later(() => { if (npc.present && !npc.inConversation) npc.say(l.ml, l.en, { duration: 3 }); }, 1500); }
  }

  private spawnPedestrian() {
    const e = this.extras.find((x) => !x.present); if (!e) return;
    if (this.extras.filter((x) => x.present).length > 4) return;
    const east = Math.random() < 0.5;
    const z = Math.random() < 0.5 ? ROAD.walkNear : ROAD.farEdge - 0.4;
    const a = V(east ? 48 : -48, 0, z), b = V(east ? -48 : 48, 0, z);
    e.wantOrder = undefined; e.spawn(a); e.state = 'passing'; e.visit = null; e.order = null; e.speed = 1.0 + Math.random() * 0.4;
    if (z === ROAD.walkNear && chance(0.6)) { // some stop at the bus shelter to look at the ad
      const dir = east ? -1 : 1;
      e.walk([V(BUS_STOP.x - dir * 1.6, 0, z)], () => this.viewAd(e, () => e.walk([V(BUS_STOP.x + dir * 1.6, 0, z), b], () => e.despawn())));
      return;
    }
    e.walk([b], () => e.despawn());
  }
}
declare module './NPC' { interface NPC { sketchbook?: THREE.Object3D; quietT?: number; tutor?: boolean; payWith?: number; userWaitRain?: boolean; userShelter?: number; reasked?: boolean; askedChange?: boolean } }

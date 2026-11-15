import * as THREE from 'three';
import type { Game } from '../core/Game';
import { NPC } from '../npc/NPC';
import { shopRoute } from '../player/AutoKeeper';
import { SPOTS, SHOP, ROAD, V } from '../world/Layout';
import { pathBetween } from '../npc/NPCNavigation';
import { later } from '../core/Timers';
import { DrinkId, isSnack, SnackId } from '../data/foods';
import { TeaGlass } from './Items';
import { THANKS } from '../data/dialogue';
import { pick } from '../core/Random';
import { Sfx } from '../audio/Synth';
import type { Order } from './OrderSystem';

export const HIRE_COST = 300;
export const DAILY_WAGE = 100;            // what's paid if the day ends without him asking (e.g. he wasn't in)
export const WAGE_MIN = 30, WAGE_MAX = 250;

/** What Appu can be asked to do (ticked in his checklist). */
export type HelperTask = 'orders' | 'drinks' | 'snacks' | 'wash' | 'restock' | 'money';
export const HELPER_TASKS: { id: HelperTask; en: string; ml: string; note: string }[] = [
  { id: 'orders', en: 'Take orders when I\'m away', ml: 'ഞാനില്ലാത്തപ്പോൾ ഓർഡർ എടുക്കുക', note: 'When you step out of the shop' },
  { id: 'drinks', en: 'Make and serve tea, coffee and water', ml: 'ചായ, കാപ്പി, വെള്ളം കൊടുക്കുക', note: '' },
  { id: 'snacks', en: 'Hand out snacks', ml: 'പലഹാരം എടുത്തുകൊടുക്കുക', note: '' },
  { id: 'wash', en: 'Collect and wash used glasses', ml: 'ഗ്ലാസ് എടുത്ത് കഴുകുക', note: '' },
  { id: 'restock', en: 'Restock the snack cabinet', ml: 'അലമാര നിറയ്ക്കുക', note: '' },
  { id: 'money', en: 'Collect money from the counter', ml: 'കൗണ്ടറിലെ കാശ് എടുക്കുക', note: '' },
];
const DEFAULT_TASKS: Record<HelperTask, boolean> = { orders: true, drinks: true, snacks: false, wash: true, restock: true, money: false };

type Step = () => boolean;
type Phase = 'off' | 'arriving' | 'waiting' | 'working' | 'wage' | 'leaving';
const BACK_TO_WORK = [
  { ml: 'ഒരു മിനിറ്റ്, ചായ എടുക്കട്ടെ.', en: 'One minute, let me get that tea.' },
  { ml: 'ബാക്കി പിന്നെ പറയാം. പണിയുണ്ട്.', en: "Tell you the rest later. Work's calling." },
  { ml: 'അയ്യോ, ആളുകൾ കാത്തിരിക്കുന്നു!', en: 'Ayyo, people are waiting!' },
];
const BEHIND = -2.05, BENCH = -2.85;
const HOME = V(2.0, 0, BEHIND);
const FROM = V(-24, 0, ROAD.walkNear);    // where he walks in from (down the road, out of sight)
const FRONT = V(1.4, 0, 4.7);             // waits here, on the verandah, till the shutter's up

/**
 * Appu, the hired helper. Walks in each morning before the first customer, works through the jobs
 * ticked in his checklist, and at closing time asks for his wage (you choose how much) before he goes.
 */
export class Helper {
  body: NPC;
  phase: Phase = 'off';
  private steps: Step[] = [];
  private glass: TeaGlass | null = null;
  private snack: { id: SnackId; obj: THREE.Object3D; order: Order } | null = null;
  private carrying = 0;            // dirty glasses in hand
  private claim: { order: Order; drink: DrinkId } | null = null;
  private idleT = 0;
  private clock = 0;
  private wageDone: (() => void) | null = null;
  // today's work, for the wage
  served = 0;
  washedToday = 0;
  snacksToday = 0;
  ordersToday = 0;
  restocksToday = 0;
  collectedToday = 0;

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
  get working() { return this.body.present && this.phase === 'working'; }
  /** Is this job ticked in his checklist? */
  does(t: HelperTask) { const s = this.game.save.data.helper; return (s?.tasks?.[t] ?? DEFAULT_TASKS[t]) === true; }
  setTask(t: HelperTask, on: boolean) {
    const s = this.game.save.data.helper; if (!s) return;
    s.tasks = { ...DEFAULT_TASKS, ...(s.tasks ?? {}), [t]: on }; this.game.save.write();
  }
  get mood() { return this.game.save.data.helper?.mood ?? 1; }
  /** Free to chat: at his spot with nothing in hand and nothing on. */
  get free() {
    const b = this.body;
    return this.working && !this.steps.length && !this.glass && !this.snack && !this.carrying && !b.inConversation && b.busyTalking <= 0
      && this.game.routine.open && b.pos.distanceTo(HOME) < 0.6;
  }
  /** Still owed today's wage (he asks before the shop closes). */
  get wageDue() { const s = this.game.save.data.helper; return this.working && !!s?.hired && s.paidDay !== this.game.save.day; }

  /** What today's work is worth: a bit for turning up, and more for every job done. Rounded to ₹10. */
  recommendedWage() {
    const v = 50 + this.served * 4 + this.snacksToday * 3 + this.washedToday * 2 + this.ordersToday * 3 + this.restocksToday * 5 + this.collectedToday * 2;
    return Math.max(60, Math.min(200, Math.round(v / 10) * 10));
  }

  /** Turn up for work: walks in from down the road (start of the day, or right after being hired). */
  arrive(greet = false) {
    if (this.body.present) return;
    const g = this.game;
    if (g.time.hour > 19.3) return; // too late in the day
    this.steps = []; this.served = this.washedToday = this.snacksToday = this.ordersToday = this.restocksToday = this.collectedToday = 0;
    const b = this.body;
    b.spawn(FROM.clone()); b.state = 'helper' as never;
    b.speed = 2.3 * (0.85 + 0.15 * this.mood);
    this.phase = 'arriving';
    b.walk(pathBetween(b.pos, FRONT), () => {
      if (this.phase !== 'arriving') return;
      if (greet) b.say('നമസ്കാരം ചേട്ടാ! ഞാനെത്തി.', "Namaskaram chetta! I'm here.", { toPlayer: true });
      this.phase = 'waiting'; b.face(V(FRONT.x, 0, 0));
    });
  }
  private goIn() {
    const b = this.body; this.phase = 'arriving';
    b.walk(shopRoute(b.pos, HOME), () => { this.phase = 'working'; b.speed = 2.0 * (0.85 + 0.15 * this.mood); b.face(V(HOME.x, 0, 2)); });
  }
  /** Gone at once (Spectator swaps, end of day). */
  leave() {
    this.dropAll();
    this.steps = []; this.body.path = []; this.phase = 'off';
    if (this.body.present) this.body.despawn();
  }
  /** Walks out of the shop and off down the road. `outside` runs once he's out of the shop. */
  private walkOff(outside?: () => void) {
    const b = this.body; this.dropAll(); this.steps = []; this.phase = 'leaving';
    b.walk(shopRoute(b.pos, FRONT), () => { outside?.(); b.walk(pathBetween(b.pos, FROM), () => { b.despawn(); this.phase = 'off'; }); });
  }

  hire() {
    const s = this.game.save.data;
    if ((s.savings ?? 0) < HIRE_COST) { this.game.ui.note(`You need ₹${HIRE_COST} in savings to hire Appu.`, `₹${HIRE_COST} വേണം.`, 4); return; }
    s.savings = (s.savings ?? 0) - HIRE_COST;
    s.helper = { hired: true, since: s.day, tasks: { ...DEFAULT_TASKS }, mood: 1 };
    this.game.save.write();
    this.game.ui.note("Appu's on his way. He'll walk in from down the road. Talk to him (E) to choose his jobs.", 'അപ്പു വരുന്നുണ്ട്.', 5);
    this.arrive(true);
  }
  fire() {
    const s = this.game.save.data;
    s.helper = null; this.game.save.write();
    this.body.say('ശരി ചേട്ടാ. പിന്നെ കാണാം.', 'Alright chetta. See you around.');
    this.walkOff();
  }

  // ── closing time: the wage ──
  /**
   * Called when you close up. Returns true if Appu needs a moment first (he'll run `close` himself once he's
   * been paid and gone); false if the shutter can come down right away. Never leaves you stuck.
   */
  beforeClosing(close: () => void): boolean {
    const g = this.game;
    if (!this.here || this.phase === 'off') return false;
    if (this.wageDue) { this.askWage(close); return true; }
    if (this.phase === 'wage') { // he asked; the wage screen may not be up yet
      this.wageDone = close;
      if (!g.helperPanel.isOpen) { if (g.spectator.active) this.paid(this.recommendedWage()); else g.helperPanel.openWage(); }
      return true;
    }
    if (this.phase === 'leaving') return false; // paid and on his way out: no need to wait
    // still walking in / waiting outside (e.g. hired late in the day): send him home, no wage for today
    this.body.say('ഇന്ന് ഇനി പണിയില്ലല്ലേ? ശരി ചേട്ടാ, നാളെ കാണാം.', "No more work today? Okay chetta, see you tomorrow.");
    this.walkOff();
    return false;
  }

  /** Before the shop closes: he comes over and asks; you choose what to pay; he goes; then `then()` closes up. */
  askWage(then: () => void) {
    const g = this.game, b = this.body;
    if (this.phase === 'wage' || this.phase === 'leaving') return;
    this.phase = 'wage'; this.dropAll(); this.steps = []; this.wageDone = then;
    if (b.inConversation) g.convo.abortFor(b);
    const to = g.spectator.active ? g.spectator.keeper.body.pos : g.player.pos;
    // if he can't get over to you for some reason, he asks from where he is
    let asked = false;
    later(() => { if (!asked && this.phase === 'wage') { asked = true; b.path = []; ask(); } }, 7000);
    const ask = () => {
      if (this.phase !== 'wage') return; // already sorted (e.g. you paid from the shutter)
      b.face(to); b.lookTarget = g.spectator.active ? g.spectator.keeper.body.headPos : g.player.camera.position.clone();
      b.say('ചേട്ടാ, ഇന്നത്തെ കൂലി?', "Chetta, today's wage?", { toPlayer: true });
      later(() => {
        if (this.phase !== 'wage') return;
        if (g.spectator.active) { this.paid(this.recommendedWage()); return; } // the computer shopkeeper pays the going rate
        if (!g.helperPanel.isOpen) g.helperPanel.openWage();
      }, 1200);
    };
    b.walk(shopRoute(b.pos, this.beside(to)), () => { if (asked) return; asked = true; ask(); });
  }
  /** Can the shop pay `n` today (savings plus today's takings)? */
  canPay(n: number) { return (this.game.save.data.savings ?? 0) + this.game.log.takings >= n; }
  /** You paid him `n` (0 = couldn't pay). He reacts, then walks off; the shop closes once he's out. */
  paid(n: number) {
    const g = this.game, b = this.body, s = g.save.data.helper; if (!s) return;
    if (this.phase !== 'wage' || s.paidDay === g.save.day) return; // paid once a day, no more
    this.phase = 'leaving'; // settled: nothing more to ask
    const rec = this.recommendedWage(); const r = n / rec;
    let quit = false;
    let line: { ml: string; en: string };
    if (n <= 0) { line = { ml: 'കൂലി ഇല്ലേ? എന്നാൽ നാളെ മുതൽ ഞാനില്ല, ചേട്ടാ.', en: "No wage? Then I won't be coming from tomorrow, chetta." }; quit = true; }
    else if (r < 0.5) { line = { ml: `₹${n}-ഓ? ഇത്രയും പണി ചെയ്തിട്ട്? എനിക്ക് മതിയായി. നാളെ ഞാൻ വരില്ല.`, en: `₹${n}? After all that work? I've had enough. I won't come tomorrow.` }; quit = true; }
    else if (r < 0.85) { line = { ml: `₹${n}... ശരി ചേട്ടാ. കുറച്ച് കുറവാ, പക്ഷേ ശരി.`, en: `₹${n}... alright, chetta. It's a bit short, but alright.` }; }
    else if (r <= 1.2) { line = { ml: `₹${n}. നന്ദി ചേട്ടാ! നാളെ കാണാം.`, en: `₹${n}. Thank you, chetta! See you tomorrow.` }; }
    else { line = { ml: `₹${n}! അയ്യോ, ഇത്രയുമോ? വളരെ നന്ദി ചേട്ടാ! നാളെ നേരത്തെ വരാം!`, en: `₹${n}! Ayyo, this much? Thank you so much, chetta! I'll come early tomorrow!` }; }
    s.paidDay = g.save.day; s.lastWage = n; s.lastWageRec = rec;
    s.mood = Math.max(0.5, Math.min(1.5, (s.mood ?? 1) + (quit ? -0.5 : r < 0.85 ? -0.15 : r > 1.2 ? 0.15 : 0.03)));
    if (quit) s.quitting = true;
    g.log.wagePaid = n; g.log.wageRec = rec;
    g.save.write();
    if (n > 0) Sfx.coin(b.pos.clone().add(V(0, 1, 0)));
    later(() => {
      const dur = b.say(line.ml, line.en, { toPlayer: true, heat: r < 0.5 ? 1 : 0 });
      if (r > 1.2) b.model.laughT = 1.2; else if (r >= 0.85) b.model.nodT = 1;
      later(() => { b.lookTarget = null; this.walkOff(() => { const d = this.wageDone; this.wageDone = null; d?.(); }); }, Math.max(1500, dur * 1000));
    }, 500);
  }

  update(dt: number) {
    const g = this.game, b = this.body;
    if (!b.present) return;
    this.clock += dt * Math.max(1, g.time.multiplier);
    b.update(dt);
    b.model.armPose = this.glass || this.snack || this.carrying ? 'hold' : 'idle';
    if (this.phase === 'waiting' && g.routine.open) this.goIn();
    if (this.phase !== 'working') return;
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
      const work = (this.does('drinks') && this.nextDrink()) || (this.does('snacks') && this.nextSnack()) || (this.does('orders') && this.playerAway() && this.nextOrder())
        || (this.does('restock') && g.food.needsRestock && !g.food.isRestocking) || (this.does('wash') && g.tea.dirtyOnTables.length) || (this.does('money') && g.money.piles.length);
      if (!work) return;
      g.convo.abortFor(this.body);
      const l = pick(BACK_TO_WORK); this.body.say(l.ml, l.en);
    }
    if (this.glass) { this.findCustomerFor(); return; }
    if (this.carrying) { this.wash(); return; }
    // a drink someone's waiting for, that nobody's making yet
    if (this.snack) { this.takeSnack(); return; }
    // you've stepped out: he takes the orders
    const asking = this.does('orders') && this.playerAway() ? this.nextOrder() : null;
    if (asking) { this.takeOrder(asking); return; }
    const job = this.does('drinks') ? this.nextDrink() : null;
    if (job) { this.make(job.order, job.drink); return; }
    const sn = this.does('snacks') ? this.nextSnack() : null;
    if (sn) { this.fetchSnack(sn.order, sn.id); return; }
    const pile = this.does('money') ? g.money.piles[0] : null;
    if (pile) { this.go(V(pile.obj.position.x, 0, BEHIND), () => { if (g.money.piles.includes(pile)) { g.money.collect(pile, this.body); this.collectedToday++; } }); return; }
    if (this.does('restock') && g.food.needsRestock && !g.food.isRestocking) { this.go(V(SPOTS.crate.x, 0, BENCH), () => { if (!g.food.isRestocking) { g.food.startRestock(); this.restocksToday++; } }); return; }
    if (this.does('wash') && g.tea.dirtyOnTables.length) { this.collect(); return; }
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

  /** You're out of the shop (or nowhere near the counter). */
  private playerAway() {
    const g = this.game; if (g.spectator.active) return false;
    const p = g.player.pos;
    return !(p.x > SHOP.minX - 0.5 && p.x < SHOP.maxX + 0.5 && p.z > SHOP.backZ - 0.5 && p.z < SHOP.verandahZ + 0.5);
  }
  private nextOrder(): Order | null {
    const g = this.game;
    return g.npcs.present().map((n) => n.order).find((o): o is Order => !!o && !o.confirmed && !!o.onSettled && o.npc.state === 'ordering' && o.npc.busyTalking <= 0) ?? null;
  }
  private takeOrder(o: Order) {
    const g = this.game;
    this.go(V(o.npc.pos.x, 0, BEHIND), () => {
      if (o.confirmed || !o.npc.present) return;
      this.body.face(o.npc.pos);
      this.body.say('ശരി, ഇപ്പോ തരാം.', 'Okay, coming right up.', { toPlayer: true });
      g.orders.forceSettle(o); this.ordersToday++;
    });
  }
  private nextSnack(): { order: Order; id: SnackId } | null {
    const g = this.game;
    const orders = g.npcs.present().map((n) => n.order).filter((o): o is Order => !!o && o.confirmed && !g.orders.complete(o));
    orders.sort((a, b) => b.npc.reminderT - a.npc.reminderT);
    for (const o of orders) for (const it of g.orders.remaining(o)) {
      if (!isSnack(it.id)) continue;
      const id = it.id as SnackId;
      if (g.hands.items.some((h) => h.kind === 'snack' && h.id === id)) continue; // you've already got one for them
      if (!g.food.available(id)) continue;
      return { order: o, id };
    }
    return null;
  }
  private fetchSnack(order: Order, id: SnackId) {
    const g = this.game;
    const tray = g.shop.trays.find((t) => t.id === id); if (!tray) return;
    this.go(V(tray.center.x, 0, BEHIND), () => {
      const m = g.food.take(id); if (!m) { this.steps.length = 0; return; }
      m.position.set(0, 0, 0); this.snack = { id, obj: m, order }; this.body.setHeld(m);
    });
    // plan() takes it over next
  }
  /** Hand the snack to whoever it's for (or anyone else waiting for one), else back in the cabinet. */
  private takeSnack() {
    const g = this.game, sn = this.snack!;
    const wants = (x: Order | null | undefined) => !!x && x.npc.present && x.confirmed && g.orders.remaining(x).some((it) => it.id === sn.id);
    const o = wants(sn.order) ? sn.order : g.npcs.present().map((n) => n.order).find((x) => wants(x)) ?? null;
    if (!o) { this.body.setHeld(null); g.food.putBack(sn.id); this.snack = null; return; }
    const n = o.npc; const standing = !n.seated && n.pos.z < 0.6 && n.pos.z > -1;
    this.go(standing ? V(n.pos.x, 0, BEHIND) : this.beside(n.pos), () => {
      const it = g.orders.remaining(o).find((x) => x.id === sn.id);
      this.body.setHeld(null); this.snack = null;
      if (!it || !o.npc.present) { g.food.putBack(sn.id); return; }
      g.orders.giveSnack(o, it, sn.obj, sn.id); this.snacksToday++;
    });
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
    if (this.snack) { this.body.setHeld(null); this.game.food.putBack(this.snack.id); this.snack = null; }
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

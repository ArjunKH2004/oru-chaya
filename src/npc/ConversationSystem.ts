import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from './NPC';
import { AskStep, CONVERSATIONS, ConvoCtx, ConvoDef, LineStep, Role, Step, ChoiceDef } from '../data/conversations';
import { BYSTANDER } from '../data/dialogue';
import { chance, pick, weightedPick } from '../core/Random';
import { Sfx } from '../audio/Synth';
import { SHOP_POSTER, SHOP_PHOTO, SHOP_GROUP_PHOTO } from '../world/Layout';

const HOME: Record<string, { ml: string; to: string; en: string }> = {
  kottayam: { ml: 'കോട്ടയം', to: 'കോട്ടയത്തേക്ക്', en: 'Kottayam' },
  thrissur: { ml: 'തൃശ്ശൂർ', to: 'തൃശ്ശൂരിലേക്ക്', en: 'Thrissur' },
  kozhikode: { ml: 'കോഴിക്കോട്', to: 'കോഴിക്കോട്ടേക്ക്', en: 'Kozhikode' },
  here: { ml: 'ഇവിടെ', to: 'നാട്ടിലേക്ക്', en: 'home' },
};
const TYPE_WEIGHT = { casual: 0.7, tease: 0.2, argument: 0.1, player: 0.45 };

interface Running {
  def: ConvoDef; cast: Partial<Record<Role, NPC>>; queue: Step[]; wait: number; heat: number;
  interveneOffered: boolean; bystanderDone: boolean; aborted: boolean; asked: boolean; startT: number;
}

/**
 * NPCs talk among themselves (and sometimes to you). Arguments escalate;
 * the player may calm things down, take a side, or just keep pouring tea.
 */
export class ConversationSystem {
  active: Running | null = null;
  private cooldown = 12;
  private heardToday = new Set<string>();

  constructor(private game: Game) {}

  ctx(cast: Partial<Record<Role, NPC>> = {}): ConvoCtx {
    const g = this.game;
    return {
      day: g.save.day, hour: g.time.hour, raining: g.weather.rain > 0.1, cloud: g.weather.cloud,
      flag: (k) => {
        if (k.startsWith('fam_')) return g.save.npc(k.slice(4)).familiarity;
        return g.save.flag(k);
      },
      today: (k) => g.today.get(k),
      present: (id) => !!g.npcs.byId(id)?.present,
      roleId: (r) => cast[r]?.id,
      readPaperToday: !!g.today.get('readPaper'),
      stains: g.routine.stainLevel,
      umbrellaOwner: g.save.data.umbrella?.owner ?? null,
    };
  }

  private tpl(s: string, cast: Partial<Record<Role, NPC>>, en: boolean, speaker?: NPC) {
    const home = HOME[String(this.game.save.flag('home') ?? 'here')] ?? HOME.here;
    return s
      .replace(/\{Pen\}/g, speaker?.callsEn ?? 'chetta').replace(/\{P\}/g, en ? speaker?.callsEn ?? 'chetta' : speaker?.calls ?? 'ചേട്ടാ')
      .replace(/\{A\}/g, en ? cast.A?.name ?? '' : cast.A?.nameMl ?? '').replace(/\{B\}/g, en ? cast.B?.name ?? '' : cast.B?.nameMl ?? '').replace(/\{C\}/g, en ? cast.C?.name ?? '' : cast.C?.nameMl ?? '')
      .replace(/\{homeTo\}/g, home.to).replace(/\{home\}/g, en ? home.en : home.ml);
  }

  /** Try to cast a conversation from the people currently free to talk. */
  private tryStart() {
    const g = this.game;
    const free = g.npcs.available();
    if (g.helper?.free) free.push(g.helper.body); // Appu joins in when he's not busy
    if (!free.length) return;
    const playerNear = (n: NPC) => g.player.pos.distanceTo(n.pos) < 7.5;
    const candidates: { def: ConvoDef; cast: Partial<Record<Role, NPC>> }[] = [];
    for (const def of CONVERSATIONS) {
      if (def.once === 'ever' && g.save.data.convoHistory[def.id]) continue;
      if (def.once === 'day' && this.heardToday.has(def.id)) continue;
      if (this.heardToday.has(def.id) && def.type !== 'player') continue;
      const cast = this.cast(def, free);
      if (!cast) continue;
      if (def.when && !def.when(this.ctx(cast))) continue;
      if (def.type === 'player' && !playerNear(cast.A!)) continue;
      candidates.push({ def, cast });
    }
    if (!candidates.length) return;
    const tension = Number(g.save.flag('tension') ?? 0);
    const pickd = weightedPick(candidates, (c) => {
      let w = TYPE_WEIGHT[c.def.type] * (c.def.weight ?? 1);
      if (c.def.type === 'argument') w *= 1 + Math.min(2, tension * 0.3);
      if (g.save.data.convoHistory[c.def.id]) w *= 0.5; // prefer what we haven't heard on earlier days
      // more talk when the shop is relaxed, more player questions when you're idle nearby
      return w;
    });
    if (pickd) this.start(pickd.def, pickd.cast);
  }

  private cast(def: ConvoDef, free: NPC[]): Partial<Record<Role, NPC>> | null {
    const cast: Partial<Record<Role, NPC>> = {};
    const used = new Set<NPC>();
    for (const r of ['A', 'B', 'C'] as Role[]) {
      const spec = def.roles[r]; if (!spec) continue;
      // Appu only plays parts written for him; Arjun isn't an "anyone" in talk about his own photos or his own ad
      const anyone = (n: NPC) => n.id !== 'appu' && !(n.id === 'arjun' && (def.topic === 'photos' || def.topic === 'busad'));
      const pool = free.filter((n) => !used.has(n) && (spec === '*' ? anyone(n) : spec.includes(n.id)));
      // conversation partners should be reasonably close to each other
      const near = cast.A ? pool.filter((n) => n.pos.distanceTo(cast.A!.pos) < 6.5) : pool;
      if (!near.length) return null;
      const n = pick(near); cast[r] = n; used.add(n);
    }
    return cast;
  }

  start(def: ConvoDef, cast: Partial<Record<Role, NPC>>) {
    const g = this.game;
    this.active = { def, cast, queue: [...def.steps], wait: 0.3, heat: 0, interveneOffered: false, bystanderDone: false, aborted: false, asked: false, startT: g.time.minutes };
    for (const n of Object.values(cast)) { if (n) n.inConversation = def.id; }
    this.heardToday.add(def.id);
    g.save.data.convoHistory[def.id] = (g.save.data.convoHistory[def.id] ?? 0) + 1;
    if (def.memory) g.save.setFlag(def.memory, g.save.day);
    // people turn towards each other
    const ns = Object.values(cast).filter(Boolean) as NPC[];
    for (const n of ns) { const other = ns.find((x) => x !== n); if (other) n.lookTarget = other.headPos; }
    if (def.type === 'argument' && g.player.pos.distanceTo(ns[0].pos) < 16) g.log.argumentsHeard++;
  }

  abortFor(npc: NPC) { if (this.active && Object.values(this.active.cast).includes(npc)) this.finish(); }

  private finish() {
    const a = this.active; if (!a) return;
    for (const n of Object.values(a.cast)) { if (n) { n.inConversation = null; n.lookTarget = null; n.model.heat = 0; if (n.model.armPose === 'gesture') n.model.armPose = n.held ? 'drink' : 'idle'; } }
    this.game.ui.withdraw('intervene');
    this.game.ui.withdraw('ask');
    if (a.def.type === 'argument') {
      this.game.save.setFlag('arg_last_day', this.game.save.day);
      this.game.save.setFlag('tension', Number(this.game.save.flag('tension') ?? 0) + 1);
    }
    this.active = null; this.cooldown = 8 + Math.random() * 16;
  }

  update(dt: number) {
    if (!this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0) { this.cooldown = 4 + Math.random() * 6; this.tryStart(); }
      return;
    }
    const a = this.active;
    // someone left mid-conversation
    if (Object.values(a.cast).some((n) => n && !n.present)) { this.finish(); return; }
    a.wait -= dt;
    if (a.wait > 0 || a.asked) return;
    const step = a.queue.shift();
    if (!step) { this.endNaturally(); return; }
    this.run(step);
  }

  private run(step: Step) {
    const a = this.active!; const g = this.game;
    if ('if' in step) {
      const ok = step.if(this.ctx(a.cast));
      a.queue.unshift(...(ok ? step.then : step.else ?? []));
      a.wait = 0; return;
    }
    if ('ask' in step) { this.ask(step); return; }
    const l = step as LineStep;
    const npc = a.cast[l.s]; if (!npc) { a.wait = 0; return; }
    const ml = this.tpl(l.ml, a.cast, false, npc), en = this.tpl(l.en, a.cast, true, npc);
    const heat = l.heat ?? 0;
    a.heat = Math.max(a.heat * 0.9, heat);
    const dur = npc.say(ml, en, { heat, toPlayer: l.act === 'lookP' });
    this.act(npc, l.act, dur, heat);
    a.wait = dur + (heat >= 2 ? 0.35 : 0.8);
    // arguments: offer the player a way in, and let the room react
    if (a.def.type === 'argument' && a.heat >= 2) {
      if (!a.interveneOffered && g.player.pos.distanceTo(npc.pos) < 12) { a.interveneOffered = true; this.offerIntervention(); }
      if (!a.bystanderDone && chance(0.6)) { a.bystanderDone = true; later(() => this.bystander(), (dur + 0.2) * 1000); }
    }
  }

  private act(npc: NPC, act: LineStep['act'], dur: number, heat: number) {
    const g = this.game;
    if (heat >= 2 || act === 'gesture') { const prev = npc.model.armPose; npc.model.armPose = 'gesture'; later(() => { if (npc.model.armPose === 'gesture') npc.model.armPose = prev === 'gesture' ? 'idle' : prev; }, dur * 1000); }
    if (act === 'laugh') { npc.model.laughT = 1.3; Sfx.laugh(npc.headPos, npc.voice.pitch * 1.3); }
    if (act === 'nod') npc.model.nodT = 1;
    if (act === 'lookP') npc.lookTarget = g.player.camera.position.clone();
    const wallThing = act === 'poster' ? SHOP_POSTER : act === 'photo' ? SHOP_PHOTO : act === 'groupPhoto' ? SHOP_GROUP_PHOTO : null;
    if (wallThing) { const back = npc.lookTarget; npc.lookTarget = wallThing.clone(); later(() => { if (npc.inConversation) npc.lookTarget = back; }, 2600); }
    if (act === 'lookOther') npc.lookTarget = new THREE.Vector3(npc.pos.x - 2, 3, npc.pos.z - 1);
  }

  private bystander() {
    const a = this.active; if (!a) return; const g = this.game;
    const cast = Object.values(a.cast);
    const others = g.npcs.present().filter((n) => !cast.includes(n) && (n.inShop || n.state === 'sheltering') && n.busyTalking <= 0);
    if (g.helper?.free && !cast.includes(g.helper.body)) others.push(g.helper.body);
    if (!others.length) return;
    const b = pick(others);
    b.lookTarget = cast[0]!.headPos;
    if (g.routine.paperWith === b.id) { b.model.armPose = 'idle'; later(() => { if (g.routine.paperWith === b.id) b.model.armPose = 'read'; }, 5000); }
    const l = pick(BYSTANDER);
    if (l.ml.startsWith('ഹഹ')) { b.model.laughT = 1.5; Sfx.laugh(b.headPos, b.voice.pitch * 1.3); }
    b.say(l.ml, l.en);
    later(() => { b.lookTarget = null; }, 4000);
  }

  // ───────── the player gets asked ─────────
  private ask(step: AskStep) {
    const a = this.active!; const g = this.game;
    const npc = a.cast[step.ask]!;
    const ctx = this.ctx(a.cast);
    const ml = this.tpl(step.ml, a.cast, false, npc), en = this.tpl(step.en, a.cast, true, npc);
    if (step.ml !== '...') npc.say(ml, en, { toPlayer: true });
    npc.lookTarget = g.player.camera.position.clone();
    a.asked = true;
    const choices = step.choices.filter((c) => !c.show || c.show(ctx));
    g.ui.offer({
      id: 'ask', title: { ml: npc.nameMl, en: npc.name }, priority: 6, timeout: 15,
      question: step.ml !== '...' ? { who: npc.nameMl, color: npc.color, ml, en } : undefined,
      options: choices.slice(0, 4).map((c) => ({ ml: this.tpl(c.ml, a.cast, false), en: this.tpl(c.en, a.cast, true), cb: () => this.answer(c) })),
      onTimeout: () => { if (!this.active) return; a.asked = false; a.queue.unshift(...(step.timeout ?? [])); a.wait = 0.2; },
    });
  }

  private answer(c: ChoiceDef) {
    const a = this.active; if (!a) return; const g = this.game;
    g.playerSay(this.tpl(c.ml, a.cast, false), this.tpl(c.en, a.cast, true));
    g.log.joined++;
    if (c.set) for (const [k, v] of Object.entries(c.set)) g.save.setFlag(k, v);
    if (c.setToday) for (const [k, v] of Object.entries(c.setToday)) g.today.set(k, v);
    if (c.fav) for (const [r, d] of Object.entries(c.fav)) { const n = a.cast[r as Role]; if (n && d) { g.save.npc(n.id).favour += d; if (d > 0) g.save.npc(n.id).familiarity += 0.3; } }
    if (c.effect === 'returnUmbrella') { g.routine.returnUmbrella(); g.log.moment('umbrella-returned'); }
    if (c.effect === 'sideWithA' && a.cast.A) g.save.setFlag('sided', a.cast.A.id);
    a.asked = false;
    a.queue.unshift(...(c.reply ?? []));
    a.wait = 1.1;
  }

  // ───────── arguments ─────────
  private offerIntervention() {
    const a = this.active!; const g = this.game;
    const A = a.cast.A!, B = a.cast.B!;
    g.ui.offer({
      id: 'intervene', title: { ml: 'ഇടപെടണോ?', en: 'Step in?' }, priority: 8,
      options: [
        { ml: 'മതി മതി, രണ്ടുപേരും.', en: 'Enough, enough, both of you.', cb: () => this.intervene('calm') },
        { ml: 'ചായ കുടിക്കാൻ വന്നതല്ലേ.', en: "You came here for tea, didn't you?", cb: () => this.intervene('tea') },
        { ml: `${A.nameMl} പറഞ്ഞതാ ശരി.`, en: `${A.name} is right.`, cb: () => this.intervene('sideA') },
        { ml: `${B.nameMl} പറഞ്ഞതാ ശരി.`, en: `${B.name} is right.`, cb: () => this.intervene('sideB') },
      ],
    });
  }

  private intervene(kind: 'calm' | 'tea' | 'sideA' | 'sideB') {
    const a = this.active; if (!a) return; const g = this.game;
    const A = a.cast.A!, B = a.cast.B!;
    const say = { calm: ['മതി മതി, രണ്ടുപേരും.', 'Enough, enough, both of you.'], tea: ['എന്തിനാ തുടങ്ങുന്നത്? ചായ കുടിക്കാൻ വന്നതല്ലേ.', "Why start this? You came here for tea, didn't you?"], sideA: [`${A.nameMl} പറഞ്ഞതാ ശരി.`, `${A.name} is right.`], sideB: [`${B.nameMl} പറഞ്ഞതാ ശരി.`, `${B.name} is right.`] }[kind];
    g.playerSay(say[0], say[1]);
    g.log.intervened++; g.log.joined++;
    a.queue = [];
    A.lookTarget = g.player.camera.position.clone(); B.lookTarget = g.player.camera.position.clone();
    const L = (s: Role, ml: string, en: string, heat = 0, act?: LineStep['act']): LineStep => ({ s, ml, en, heat, act });
    let out: Step[] = [];
    let outcome = '';
    if (kind === 'sideA' || kind === 'sideB') {
      const win: Role = kind === 'sideA' ? 'A' : 'B'; const lose: Role = win === 'A' ? 'B' : 'A';
      const W = a.cast[win]!, Lo = a.cast[lose]!;
      g.save.setFlag('sided', W.id); g.save.npc(W.id).favour += 1; g.save.npc(Lo.id).favour -= 1;
      out.push(L(lose, 'നീയും അവന്റെ കൂടെയാണോ?', "You're on his side too?", 2, 'lookP'));
      const r = Math.random();
      if (r < 0.35) { outcome = 'leaves'; out.push(L(win, 'കേട്ടല്ലോ! ഇനി മിണ്ടരുത്.', 'You heard him! Not another word.', 1, 'laugh'), L(lose, 'എനിക്ക് മതിയായി. ഞാൻ പോകുവാ.', "I've had enough. I'm going.", 2)); }
      else if (r < 0.7) { outcome = 'continues'; out.push(L(lose, 'ചായക്കടക്കാരന് എന്തറിയാം? ഞാൻ പറഞ്ഞതാ ശരി.', "What does a tea-shop man know? I'm right.", 2), L(win, 'ഹും, പറഞ്ഞോ പറഞ്ഞോ.', 'Hmph, go on, keep talking.', 1)); }
      else { outcome = 'joke'; out.push(L(lose, 'ശരി, ഇന്ന് നിങ്ങൾ രണ്ടുപേരും ഒന്ന്. നാളെ കാണാം.', "Fine, you two are a team today. We'll see tomorrow.", 0, 'laugh'), L(win, 'ഹഹ!', 'Haha!', 0, 'laugh')); }
      g.log.moment(`sided:${W.id}:${Lo.id}`);
    } else {
      const r = Math.random();
      const pr = kind === 'calm' ? [0.4, 0.65, 0.85, 0.95] : [0.35, 0.7, 0.9, 0.97]; // calm, joke, continues, leaves, (topic)
      if (r < pr[0]) { outcome = 'calm'; out = [L('A', 'ശരി, ശരി. ഞാൻ ഒന്നും പറയുന്നില്ല.', "Fine, fine. I won't say anything.", 0), L('B', 'ഹും.', 'Hmph.', 0)]; }
      else if (r < pr[1]) { outcome = 'joke'; out = [L('A', 'അവൻ പറഞ്ഞതുകൊണ്ട് മാത്രം നിർത്തുന്നു.', "I'm only stopping because he asked.", 0, 'laugh'), L('B', 'നാളെ വീണ്ടും തുടങ്ങാം.', "We'll start again tomorrow.", 0, 'laugh')]; }
      else if (r < pr[2]) { outcome = 'continues'; out = [L('B', 'അല്ല, ഒരു കാര്യം കൂടി...', 'No, just one more thing...', 2, 'gesture'), L('A', 'നീ മിണ്ടാതിരി!', 'Keep quiet, you!', 2), L('B', 'ശരി... പക്ഷേ ഞാൻ പറഞ്ഞതാ ശരി.', "Fine... but I'm right.", 1)]; }
      else if (r < pr[3]) { outcome = 'leaves'; out = [L('B', 'എനിക്ക് മതിയായി. ഞാൻ പോകുവാ.', "I've had enough. I'm off.", 2)]; }
      else { outcome = 'topic'; out = [L('A', 'അത് വിട്. ഇന്ന് മഴ വരുമോ?', "Forget it. Will it rain today?", 0), L('B', 'ആ, വന്നേക്കും.', 'Ah, it might.', 0)]; }
      // another regular joins in sometimes
      const others = g.npcs.available().filter((n) => n !== A && n !== B);
      if (outcome !== 'leaves' && others.length && chance(0.3)) { const c = pick(others); a.cast.C = c; c.inConversation = a.def.id; out.push(L('C', 'നിങ്ങൾ രണ്ടുപേരും ഒരേ പോലെയാ.', "You two are exactly the same.", 0, 'laugh')); }
    }
    g.save.setFlag(`arg_${a.def.id}_outcome`, outcome);
    a.queue = out; a.wait = 1.2; a.heat = 0;
    g.ui.withdraw('intervene');
    if (outcome === 'leaves') {
      const leaver = kind === 'sideA' ? B : kind === 'sideB' ? A : B;
      a.queue.push({ if: () => { later(() => g.npcs.leave(leaver, true), 600); return true; }, then: [] });
      g.log.moment(`left-angry:${leaver.id}`);
    } else if (outcome === 'calm' || outcome === 'joke') g.log.moment(`calmed:${A.id}:${B.id}`);
  }

  private endNaturally() {
    const a = this.active!; const g = this.game;
    if (a.def.type === 'argument' && a.def.natural === 'leaves' && a.queue.length === 0 && !g.log.moments.some((m) => m.startsWith('left-angry'))) {
      const B = a.cast.B!;
      this.finish();
      if (chance(0.5)) { B.say('ഞാൻ പോകുവാ.', "I'm leaving.", { heat: 1 }); later(() => g.npcs.leave(B, true), 1500); }
      return;
    }
    if (a.def.type === 'argument' && a.def.natural === 'joke') { const A = a.cast.A!; A.model.laughT = 1.2; Sfx.laugh(A.headPos, A.voice.pitch * 1.3); }
    this.finish();
  }
}

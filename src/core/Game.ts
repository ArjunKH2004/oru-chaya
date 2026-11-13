import { later, tickTimers } from './Timers';
import * as THREE from 'three';
import { SceneManager } from './SceneManager';
import { InputManager } from './InputManager';
import { InteractionManager } from './InteractionManager';
import { Collision } from './Collision';
import { Save } from './Save';
import { Resume } from './Resume';
import { GamepadInput } from './Gamepad';
import { Spectator } from '../player/Spectator';
import { NameTags } from '../ui/NameTags';
import { Helper, HIRE_COST, DAILY_WAGE } from '../gameplay/Helper';
import { HelperPanel } from '../ui/HelperPanel';
import { events } from './Events';
import { UI } from '../ui/UI';
import { OrderPanel } from '../ui/OrderPanel';
import { Player } from '../player/Player';
import { PlayerHands } from '../player/PlayerHands';
import { Lighting } from '../world/Lighting';
import { Weather } from '../world/Weather';
import { TimeSystem } from '../world/TimeSystem';
import { Environment } from '../world/Environment';
import { Vegetation } from '../world/Vegetation';
import { Chaayakada } from '../world/Chaayakada';
import { makeMaterials, Mats } from '../world/Materials';
import { batchStatic } from '../world/Build';
import { Steam } from '../world/Steam';
import { Traffic } from '../world/Traffic';
import { SPOTS } from '../world/Layout';
import { CommunityBoards } from '../community/CommunityBoards';
import { FoodSystem } from '../gameplay/FoodSystem';
import { TeaSystem } from '../gameplay/TeaSystem';
import { OrderSystem } from '../gameplay/OrderSystem';
import { MoneySystem } from '../gameplay/MoneySystem';
import { ShopRoutine } from '../gameplay/ShopRoutine';
import { DayLog } from '../gameplay/DayLog';
import { Tutorial } from '../gameplay/Tutorial';
import { TeaGlass } from '../gameplay/Items';
import { NPCManager } from '../npc/NPCManager';
import { ConversationSystem } from '../npc/ConversationSystem';
import { Radio, STATIONS } from '../audio/Radio';
import { AmbientAudio } from '../audio/AmbientAudio';
import { audio } from '../audio/AudioManager';
import { voices } from '../audio/DialogueAudio';
import { Sfx, loadSamples } from '../audio/Synth';
import { isSnack, SNACKS } from '../data/foods';

/** Owns every system and runs the frame loop. */
export class Game {
  sm: SceneManager;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  input: InputManager;
  ui = new UI();
  interact = new InteractionManager();
  col = new Collision();
  save = Save;
  today = new Map<string, any>();
  log = new DayLog();
  mats!: Mats;
  player!: Player;
  hands!: PlayerHands;
  lighting!: Lighting;
  weather!: Weather;
  time = new TimeSystem();
  env!: Environment;
  veg!: Vegetation;
  shop!: Chaayakada;
  steam!: Steam;
  traffic!: Traffic;
  food!: FoodSystem;
  tea!: TeaSystem;
  orders!: OrderSystem;
  money!: MoneySystem;
  routine!: ShopRoutine;
  npcs!: NPCManager;
  convo!: ConversationSystem;
  orderPanel!: OrderPanel;
  community!: CommunityBoards;
  tutorial!: Tutorial;
  pad!: GamepadInput;
  spectator!: Spectator;
  tags!: NameTags;
  helper!: Helper;
  helperPanel!: HelperPanel;
  radio!: Radio;
  ambient = new AmbientAudio();
  running = false;
  paused = false;
  ended = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private saveT = 0;
  private zoomK = 1;
  private zoomLevel = 4;
  private hintT = 0;
  onEnd?: (img: string) => void;
  onPause?: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.sm = new SceneManager(canvas);
    this.scene = this.sm.scene; this.camera = this.sm.camera;
    this.input = new InputManager(canvas);
  }

  /** Build the whole world (assets must already be loaded). */
  build() {
    const q = this.sm.quality;
    this.mats = makeMaterials();
    this.lighting = new Lighting(this.scene, this.sm.shadowSize);
    this.weather = new Weather(this.scene, q, this.save.day);
    this.env = new Environment(this.mats, this.col, this.weather);
    this.shop = new Chaayakada(this.mats, this.col);
    this.weather.registerWet(this.mats.concrete, 0.25);
    this.scene.add(batchStatic(this.env.root, true));
    this.scene.add(this.env.dynamic);
    this.scene.add(batchStatic(this.shop.root, true));
    this.scene.add(this.shop.dyn);
    this.veg = new Vegetation(this.mats, this.col, q);
    this.scene.add(this.veg.group);
    this.steam = new Steam(this.scene);
    this.player = new Player(this.camera, this.input, this.col);
    this.player.pos.copy(SPOTS.playerStart);
    this.hands = new PlayerHands(this.camera);
    this.radio = new Radio(SPOTS.radio.clone());
    void this.radio.loadStations();
    this.traffic = new Traffic(this);
    this.food = new FoodSystem(this);
    this.tea = new TeaSystem(this);
    this.orders = new OrderSystem(this);
    this.money = new MoneySystem(this);
    this.routine = new ShopRoutine(this);
    this.tutorial = new Tutorial(this);
    this.pad = new GamepadInput(this);
    this.spectator = new Spectator(this);
    this.tags = new NameTags(this);
    this.helper = new Helper(this);
    this.helperPanel = new HelperPanel(this);
    if (this.helper.hired) this.helper.arrive();
    // talk to Appu: his checklist
    this.interact.register({ id: 'appu', objects: [this.helper.body.model.root], range: 2.8,
      prompt: () => (this.helper.working ? "Appu's jobs · അപ്പുവിന്റെ പണികൾ" : null),
      interact: () => this.helperPanel.openTasks() });
    this.setupCashTin();
    this.npcs = new NPCManager(this);
    this.convo = new ConversationSystem(this);
    this.orderPanel = new OrderPanel(this);
    this.community = new CommunityBoards(this);
    this.money.redrawCredit();
    this.ui.clock = () => this.time.format();
    this.registerNPCInteractions();
    events.on('radio:caption', (c) => {
      if (this.player.pos.distanceTo(SPOTS.radio) < 9) this.ui.radioCaption(c.station, c.ml, c.en);
    });
    events.on('weather:rainStart', () => { this.log.rainStart = this.log.rainStart ?? this.time.format(); });
    this.sm.updateEnvironment(0, this.lighting.skyMat, true);
    // a first frame of everything so shaders compile before the curtain lifts
    this.lighting.update(this.time.hour, this.weather.cloud, 0, this.camera.position, 0);
    this.player.update(0, 0);
    this.sm.renderer.compile(this.scene, this.camera);
  }

  private registerNPCInteractions() {
    for (const npc of [...this.npcs.npcs, ...this.npcs.extras]) {
      this.interact.register({
        id: `npc-${npc.name}-${Math.random()}`, objects: [npc.anchor], range: 2.6,
        prompt: () => {
          if (!npc.present) return null;
          const o = npc.order;
          if (o && o.confirmed && !this.orders.complete(o)) {
            const d = this.orders.deliverable(o);
            if (d) return `Give ${d.held.kind === 'glass' ? d.held.glass.drink : SNACKS[d.held.id].en} to ${npc.name}`;
            return `${npc.name} · wants ${this.orders.describeRemaining(o).en}`;
          }
          if (o && !o.confirmed && !this.ui.has(`order-${npc.id}`)) return `Take ${npc.name}'s order`;
          return npc.extra ? (npc.order ? npc.name : null) : `${npc.name} · ${npc.def?.role ?? ''}`;
        },
        interact: () => {
          const o = npc.order;
          if (o && !o.confirmed && !this.ui.has(`order-${npc.id}`)) { this.orders.reoffer(o); return; }
          if (o && o.confirmed && !this.orders.complete(o)) {
            if (this.orders.deliver(o)) return;
            this.talkAbout(npc);
            return;
          }
          this.smallTalk(npc);
        },
      });
    }
  }

  /** Player talks to someone who is still waiting. */
  private talkAbout(npc: import('../npc/NPC').NPC) {
    const o = npc.order!;
    const rem = this.orders.remaining(o);
    const opts = [{ ml: 'എന്താ വേണ്ടത്?', en: 'What did you want again?', cb: () => { this.playerSay('എന്താ വേണ്ടത്?', 'What did you want again?'); const r = this.orders.describeRemaining(o); later(() => npc.say(r.ml, r.en, { toPlayer: true }), 800); } }];
    for (const it of rem) {
      if (!isSnack(it.id)) continue;
      const s = SNACKS[it.id];
      opts.push({ ml: `${s.ml} തീർന്നുപോയി.`, en: `Sorry, the ${s.en.toLowerCase()} ran out.`, cb: () => {
        this.playerSay(`${s.ml} തീർന്നുപോയി.`, `Sorry, the ${s.en.toLowerCase()} ran out.`);
        it.qty = it.delivered; o.total = this.orders.total(o);
        later(() => { npc.say('സാരമില്ല.', "That's alright.", { toPlayer: true }); if (this.orders.complete(o)) this.npcs.onServed(npc); }, 900);
      } });
    }
    opts.push({ ml: 'ഇപ്പോ കൊണ്ടുവരാം.', en: "I'll bring it right away.", cb: () => { this.playerSay('ഇപ്പോ കൊണ്ടുവരാം.', "I'll bring it right away."); npc.reminderT = 0; } });
    this.ui.offer({ id: `talk-${npc.id}`, title: { ml: npc.nameMl, en: npc.name }, options: opts.slice(0, 4), timeout: 10, priority: 7 });
  }
  private smallTalk(npc: import('../npc/NPC').NPC) {
    if (npc.busyTalking > 0 || npc.inConversation) return;
    const fam = this.save.npc(npc.id).familiarity;
    const lines = fam > 3 ? [['ഇന്ന് കട ഉഷാറാണല്ലോ.', 'The shop is lively today.'], ['നിന്റെ ചായക്ക് ഒരു പ്രത്യേക രുചിയാ.', 'Your tea has a taste of its own.']]
      : fam > 1 ? [['ഉം, എന്താ?', 'Mm, what is it?'], ['ആ, പറ.', 'Yes, tell me.']] : [['ഉം?', 'Hm?'], ['എന്താ?', 'What?']];
    const l = lines[(Math.random() * lines.length) | 0];
    npc.lookTarget = this.camera.position.clone();
    npc.say(l[0], l[1], { toPlayer: true });
    later(() => { if (!npc.inConversation) npc.lookTarget = null; }, 3500);
  }

  playerSay(ml: string, en: string) {
    this.ui.say('നിങ്ങൾ', ml, en, { player: true, color: '#ffe0a0', duration: 3.5 });
    voices.speak(ml, { pitch: 150, speed: 1.1, breath: 0.5 }, null, { volume: 0.08 });
  }
  glassOf(o: THREE.Object3D | null): TeaGlass | null {
    if (!o) return null;
    let found: TeaGlass | null = null;
    o.traverse((c) => { if (!found && c.userData.teaGlass) found = c.userData.teaGlass as TeaGlass; });
    return found;
  }
  tuneRadio() {
    if (!this.radio.on) this.radio.toggle();
    else this.radio.nextStation();
    Sfx.click(SPOTS.radio);
    this.ui.note(`📻 ${this.radio.station.name}`, `📻 ${this.radio.station.nameMl}`, 2);
  }

  /** Behind the main menu (like Minecraft's title screen): the camera stands on the road and slowly turns, showing the village. */
  menuPanorama() {
    const cam = this.camera, at = new THREE.Vector3(0.6, 2.1, 10.2);
    let t0 = -1; // the clock starts once the first frame is up (shader compiling can take a moment)
    const frame = () => {
      if (this.running) return;
      requestAnimationFrame(frame);
      const now = performance.now(); if (t0 < 0) t0 = now;
      const t = (now - t0) / 1000;
      cam.position.copy(at);
      cam.rotation.set(-0.06 + Math.sin(t * 0.09) * 0.03, -0.25 + t * 0.045, 0, 'YXZ'); // starts on the shop; a full turn every ~2 min 20 s
      this.lighting.update(this.time.hour, this.weather.cloud, this.weather.rain, cam.position, 0);
      this.sm.render();
    };
    frame();
  }

  start() {
    audio.init(); audio.resume();
    void loadSamples(['shutter-open', 'shutter-close']);
    this.ambient.start(SPOTS.fan.clone(), SPOTS.stove.clone());
    this.running = true; this.clock.start();
    this.ui.showHUD(true);
    this.loop();
  }
  private loop = () => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && !this.ended) this.update(dt);
    if (this.renderEnabled) this.sm.render();
  };
  renderEnabled = true;
  /** Debug/testing: advance the world without rendering (e.g. __game.simulate(30)). */
  simulate(seconds: number, step = 1 / 30) {
    const n = Math.round(seconds / step);
    for (let i = 0; i < n && !this.ended; i++) this.update(step);
  }

  update(dt: number) {
    const inp = this.input;
    this.elapsed += dt;
    tickTimers(dt);
    if (inp.hit('Escape') && !this.routine.readingPaper) { this.onPause?.(); inp.endFrame(); return; }
    // time: hold T to let the day drift faster
    this.time.multiplier = (inp.down('KeyT') && !this.tutorial.blocking ? 14 : 1) * this.tutorial.timeScale;
    this.time.update(dt);
    const hour = this.time.hour;
    this.weather.update(dt, this.time.minutes, this.camera.position, () => this.time.format());
    this.lighting.update(hour, this.weather.cloud, this.weather.rain, this.camera.position, dt);
    this.sm.updateEnvironment(dt, this.lighting.skyMat);
    // zoom (OptiFine-style): hold the middle mouse button or C; the scroll wheel sets how far while held
    const zoomHeld = (inp.middleDown || inp.down('KeyC')) && !this.routine.readingPaper;
    if (zoomHeld && inp.wheel) this.zoomLevel = Math.min(10, Math.max(2, this.zoomLevel * (inp.wheel < 0 ? 1.25 : 0.8)));
    if (!zoomHeld && this.zoomK === 1) this.zoomLevel = 4;
    const zoomTarget = zoomHeld ? this.zoomLevel : 1;
    this.zoomK += (zoomTarget - this.zoomK) * Math.min(1, dt * 18);
    if (Math.abs(this.zoomK - zoomTarget) < 0.005) this.zoomK = zoomTarget;
    const fov = Save.settings.fov / this.zoomK;
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.player.lookScale = 1 / this.zoomK;
    this.hands.group.visible = this.zoomK < 1.3 && !this.spectator.active; // hidden when zoomed (it would fill the screen) and while spectating
    if (this.spectator.active) { this.spectatorFrame(dt); return; }
    // player
    if (!this.routine.readingPaper) this.player.update(dt, this.weather.wetness);
    const moving = Math.min(1, Math.hypot(this.player.vel.x, this.player.vel.z) / 3);
    this.hands.update(dt, moving, this.elapsed, () => Sfx.crunch(this.player.pos.clone().setY(1.5)), () => Sfx.sip());
    // interaction
    const focus = this.routine.readingPaper ? null : this.interact.update(this.camera);
    const extras = focus?.extras?.map((x) => ({ key: x.key, label: x.label })) ?? [];
    const heldHint: { key: string; label: string }[] = [];
    if (this.hands.count && !this.hands.busy) {
      const first = this.hands.items[0];
      if (!(first.kind === 'glass' && (first.glass.dirty || !first.glass.drink))) heldHint.push({ key: 'F', label: first.kind === 'glass' ? 'Drink' : 'Eat' });
      heldHint.push({ key: 'R', label: 'Put back' });
    }
    this.ui.setPrompt(focus?.prompt() ?? null, [...extras, ...(focus ? [] : heldHint)]);
    if (inp.hit('KeyE') && !this.routine.readingPaper) {
      if (this.player.sitting && !focus) this.player.stand();
      else if (focus && this.player.frozen <= 0) focus.interact();
    }
    if (focus?.extras) for (const x of focus.extras) if (x.key.length === 1 && inp.hit(`Key${x.key}`)) x.action();
    for (let i = 0; i < 4; i++) if (inp.hit(`Digit${i + 1}`) || inp.hit(`Numpad${i + 1}`)) this.ui.pick(i);
    if (inp.hit('KeyF')) this.consumeHeld();
    if (inp.hit('KeyR')) this.putBack();
    if (inp.hit('KeyK') && this.tutorial.active) this.tutorial.finish(true);
    if (inp.hit('KeyZ')) this.ui.logUp();
    if (inp.hit('KeyX')) this.ui.logDown();
    const nearRadio = this.player.pos.distanceTo(SPOTS.radio) < 6;
    if (inp.hit('KeyQ') && focus?.id !== 'radio' && nearRadio) this.tuneRadio();
    if (inp.hit('BracketRight') && nearRadio) { this.radio.setVolume(this.radio.volume + 0.15); Sfx.click(SPOTS.radio); }
    if (inp.hit('BracketLeft') && nearRadio) { this.radio.setVolume(this.radio.volume - 0.15); Sfx.click(SPOTS.radio); }
    this.worldUpdate(dt);
    // end of the day (the shop never shuts itself: closing the shutter is the player's call)
    if (this.routine.endRequested && !this.ended) this.endDay();
    // autosave the day in progress (plus the long-term memory) every few seconds
    this.saveT += dt; if (this.saveT > 8) { this.saveT = 0; Resume.write(this); }
    inp.endFrame();
  }

  /** Everything that runs whatever mode you're in. */
  private worldUpdate(dt: number) {
    const hour = this.time.hour;
    // systems
    this.food.update(dt);
    this.tea.update(dt);
    this.routine.update(dt);
    this.npcs.update(dt);
    this.convo.update(dt);
    this.traffic.update(dt);
    this.steam.update(dt);
    this.veg.update(this.elapsed, 1 + this.weather.rain * 3);
    this.radio.update(dt, hour, this.time.lastDelta);
    this.ui.update(dt);
    this.orderPanel.update(dt);
    this.community.update(dt);
    this.helper.update(dt); // Appu works in both modes (in Spectator alongside the computer shopkeeper)
    this.tags.update();
    this.tutorial.update(dt);
    // radio dial & glow
    const r = this.shop.radio;
    r.needle.position.x = 0.12 - 0.1 + ((this.radio.dial - 88) / 20) * 0.2;
    r.dialMat.emissiveIntensity = this.radio.on ? 0.6 : 0;
    r.knob.rotation.y = this.radio.dial;
    // the shop clock tells the actual time
    const mins = this.time.minutes;
    this.shop.clockHands.m.rotation.z = -((mins % 60) / 60) * Math.PI * 2;
    this.shop.clockHands.h.rotation.z = -(((mins / 60) % 12) / 12) * Math.PI * 2;
    // evening: house windows & street light
    const dark = this.lighting.darkness;
    this.env.houseWindows.emissiveIntensity = dark * 1.4;
    this.env.lights.streetLight.intensity = dark * 26; this.env.lights.streetBulbMat.emissiveIntensity = dark * 4;
    for (const l of this.env.lights.poleLights) l.intensity = dark * 22;
    this.env.lights.poolMat.opacity = dark * 0.75;
    this.env.lights.shrineLamp.intensity = dark * 3 + 0.2; this.env.lights.shrineFlame.emissiveIntensity = 1 + Math.random() * 0.6;
    this.sm.renderer.toneMappingExposure = 1.0 + dark * 0.25;
    // distant hills: hazy blue-green, tinted by the sky rather than fogged out
    const hz = this.lighting.horizon; const lightK = 0.35 + (1 - dark) * 0.65;
    this.mats.hill.color.setRGB(0.24, 0.35, 0.26).lerp(hz, 0.35).multiplyScalar(lightK);
    this.mats.hillFar.color.setRGB(0.3, 0.4, 0.4).lerp(hz, 0.45).multiplyScalar(lightK * 0.85);
    // ambience
    this.ambient.update(dt, { rain: this.weather.rain, hour, fanSpeed: this.routine.fanSpeed, stoveOn: this.routine.stoveOn, crowd: this.npcs.crowd(), underRoof: this.player.underRoof, listener: this.player.pos });
    audio.updateListener(this.camera);
    this.hints(dt);
  }

  /** The cash tin: today's takings, the shop's savings, and hiring or letting go of a helper. */
  private setupCashTin() {
    const savings = () => this.save.data.savings ?? 0;
    this.interact.override('cashtin', {
      prompt: () => `Cash tin · ₹${this.log.takings} today · savings ₹${savings()}${this.helper.hired ? ' · Appu works here' : this.save.day >= 2 ? ' · hire a helper' : ''}`,
      interact: () => {
        Sfx.coin(this.shop.cashTin.position);
        const opts: { ml: string; en: string; cb: () => void }[] = [];
        if (!this.helper.hired) {
          if (savings() >= HIRE_COST) opts.push({ ml: `ഒരു സഹായിയെ നിർത്താം (₹${HIRE_COST}, പിന്നെ ദിവസക്കൂലി)`, en: `Hire a helper (₹${HIRE_COST} now, then a daily wage you choose)`, cb: () => this.helper.hire() });
          else { this.ui.note(`You need ₹${HIRE_COST} in savings to hire a helper (you have ₹${savings()}). Today's takings go into savings when you close up.`, `സഹായിയെ നിർത്താൻ ₹${HIRE_COST} വേണം.`, 5); return; }
        } else {
          opts.push({ ml: 'അപ്പുവിന്റെ പണികൾ', en: "Appu's jobs (checklist)", cb: () => this.helperPanel.openTasks() });
          opts.push({ ml: 'അപ്പുവിനെ പറഞ്ഞുവിടാം', en: 'Let Appu go', cb: () => this.helper.fire() });
        }
        opts.push({ ml: 'വേണ്ട', en: 'Never mind', cb: () => {} });
        this.ui.offer({ id: 'cashtin', title: { ml: `പെട്ടി · സമ്പാദ്യം ₹${savings()}`, en: `Cash tin · savings ₹${savings()}` }, options: opts, timeout: 12, priority: 8 });
      },
    });
  }

  /** Spectator frame: fly about; the world runs on, nothing can be used. */
  private spectatorFrame(dt: number) {
    const inp = this.input;
    this.spectator.update(dt);
    if (inp.hit('KeyZ')) this.ui.logUp();
    if (inp.hit('KeyX')) this.ui.logDown();
    for (let i = 0; i < 4; i++) if (inp.hit(`Digit${i + 1}`) || inp.hit(`Numpad${i + 1}`)) this.ui.pick(i);
    this.worldUpdate(dt);
    if (this.routine.endRequested && !this.ended) this.endDay();
    this.saveT += dt; if (this.saveT > 8) { this.saveT = 0; Resume.write(this); }
    inp.endFrame();
  }

  private consumeHeld() {
    const h = this.hands.items[0]; if (!h || this.hands.busy) return;
    if (h.kind === 'glass' && (h.glass.dirty || !h.glass.drink)) return;
    this.hands.consume(h, () => {
      this.hands.remove(h);
      if (h.kind === 'glass') {
        this.log.drank.push(h.glass.drink!);
        // the glass is now a used glass in your hand
        h.glass.setDirty(true); h.glass.fill = 0.05; h.obj.rotation.set(0, 0, 0); h.obj.scale.setScalar(1);
        this.hands.add(h);
      } else { this.log.ate.push(h.id); }
    });
    if (h.kind === 'snack') Sfx.crunch(); else Sfx.sip();
  }
  private putBack() {
    const h = this.hands.items[this.hands.count - 1]; if (!h || this.hands.busy) return;
    this.hands.remove(h);
    if (h.kind === 'snack') { h.obj.parent?.remove(h.obj); this.food.putBack(h.id); this.ui.note('Put back.', 'തിരികെ വെച്ചു.', 1.5); }
    else { h.obj.parent?.remove(h.obj); if (h.glass.dirty || h.glass.drink) { this.ui.note('Poured away — the glass goes to the basin.', 'ഒഴിച്ചുകളഞ്ഞു.', 2); h.glass.setDirty(true); this.hands.add(h); } else { this.tea.clean++; (this.tea as any).layoutTray(); } }
  }

  private hints(dt: number) {
    this.hintT += dt;
    const hour = this.time.hour;
    const el = document.getElementById('hint')!;
    let msg = '';
    if (this.spectator?.active) msg = this.spectator.hint;
    else if (this.input.isTouch) msg = this.hintT < 14 ? 'Left thumb: walk · right thumb: look · tap things to use them' : '';
    else if (this.input.padActive) msg = this.hintT < 12 ? '🎮 Left stick: walk · right stick: look · A: use · Start: pause' : '';
    else if (!this.input.locked) msg = this.input.noLock ? 'Drag with the mouse to look around · Esc to pause' : 'Click to look around · Esc to pause';
    else if (this.tutorial.active) msg = '';
    else if (!this.routine.open && !this.routine.onBreak && this.hintT > 12) msg = 'The shutter is still down — walk to it and press E';
    else if (this.ui.active && !this.save.flag('hint_choices')) { msg = 'Press 1–4 to reply'; if (this.hintT > 30) this.save.setFlag('hint_choices'); }
    else if (this.routine.open && hour >= 19.6) msg = this.npcs.customersInside() ? 'Closing time · let the last customers finish' : 'Closing time · close the shutter (E) to end the day';
    else if (this.food.needsRestock && !this.save.flag('restockedOnce')) msg = this.input.padActive ? 'Out of a snack? More in the wooden crate on the back bench (left): press A on it' : 'Out of a snack? There\'s more in the wooden crate on the back bench (left): press E on it';
    else if (this.hintT > 40 && this.hintT < 52 && !this.routine.lightsOn && this.lighting.darkness > 0.3) msg = 'Switch board is on the back wall, right of the radio';
    el.textContent = msg; el.classList.toggle('show', !!msg);
  }

  /** Lights off, last song, shutter down → postcard. */
  endDay() {
    this.ended = true;
    this.ui.clearAll(); this.ui.showHUD(false);
    this.input.unlock();
    // compose a postcard photo: the shop from across the road
    const cam = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 600);
    cam.position.set(7.5, 1.7, 15.5); cam.lookAt(-0.5, 1.6, 2);
    this.lighting.update(this.time.hour, this.weather.cloud, this.weather.rain, cam.position, 0);
    const r = this.sm.renderer; const size = new THREE.Vector2(); r.getSize(size);
    const tagsWere = this.tags.group.visible; this.tags.group.visible = false; // no name tags on the postcard
    r.setSize(1200, 900, false); r.render(this.scene, cam);
    this.tags.group.visible = tagsWere;
    let img = '';
    try { img = r.domElement.toDataURL('image/jpeg', 0.85); } catch { img = ''; }
    r.setSize(size.x, size.y, false); this.sm.resize();
    this.radio.on && this.radio.toggle();
    this.log.moment('closed');
    // the day's takings go into savings; the helper is paid out of them
    const s = this.save.data;
    s.savings = (s.savings ?? 0) + this.log.takings;
    if (s.helper?.hired) {
      if (s.helper.paidDay === s.day) { s.savings -= s.helper.lastWage ?? 0; this.log.wagePaid = s.helper.lastWage ?? 0; } // what you handed him at closing
      else if (s.helper.since !== s.day || this.helper.served + this.helper.washedToday > 0) { // he never got to ask (e.g. wasn't in): the usual rate
        if (s.savings >= DAILY_WAGE) { s.savings -= DAILY_WAGE; this.log.wagePaid = DAILY_WAGE; }
        else s.helper.quitting = true;
      }
      if (s.helper.quitting) { s.helper = null; this.log.helperQuit = true; } // unhappy or unpaid: he won't be back
    }
    this.log.helperServed = this.helper.served; this.log.helperWashed = this.helper.washedToday;
    Resume.clear();
    this.save.write();
    this.onEnd?.(img);
  }
}
export { STATIONS };

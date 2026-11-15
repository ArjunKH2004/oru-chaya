import * as THREE from 'three';
import type { Game } from '../core/Game';
import { Appearance, NPCDef, Visit } from '../data/npcs';
import { CharacterModel, ArmPose } from './CharacterModel';
import { randomPerson } from '../data/randomPeople';
import { SnackId, ItemId } from '../data/foods';
import { groundHeight, SeatDef } from '../world/Layout';
import { voices } from '../audio/DialogueAudio';
import { Sfx } from '../audio/Synth';
import type { Order } from '../gameplay/OrderSystem';
import { Save } from '../core/Save';

export type NPCState = 'outside' | 'arriving' | 'toCounter' | 'ordering' | 'toSeat' | 'waiting' | 'consuming' | 'lingering' | 'toPay' | 'paying' | 'leaving' | 'gone' | 'sheltering' | 'waitingShutter' | 'passing';

const _qHand = new THREE.Quaternion(), _qUp = new THREE.Quaternion(), _qTilt = new THREE.Quaternion(), _xAxis = new THREE.Vector3(1, 0, 0);

/** A person in the world: body, movement along paths, speech, held items. */
export class NPC {
  model: CharacterModel;
  pos = new THREE.Vector3();
  rotY = 0;
  path: THREE.Vector3[] = [];
  onArrive: (() => void) | null = null;
  state: NPCState = 'outside';
  stateT = 0;
  speed = 1.25;
  seat: SeatDef | null = null;
  visit: Visit | null = null;
  order: Order | null = null;
  held: THREE.Object3D | null = null;
  tableItems: THREE.Object3D[] = [];
  busyTalking = 0;          // seconds of speech remaining
  inConversation: string | null = null;
  lookTarget: THREE.Vector3 | null = null;
  readingPaper = false;
  name: string; nameMl: string; color: string;
  voice: { pitch: number; speed: number; breath: number };
  calls: string; callsEn: string;
  def?: NPCDef;
  extra = false;
  consumeLeft = 0;
  reminderT = 0;
  remindCount = 0;
  hadSecond = false;
  wet = false;
  stepAcc = 0;
  baseArm: ArmPose = 'idle';
  leaveAt = 0;              // game minutes
  arrivedAt = 0;
  greeted = false;
  gaveUp = false;
  voiceId: string;
  /** Stable scene node that holds whatever body the person currently has (used for clicking). */
  anchor = new THREE.Group();
  snackPrefs?: SnackId[];
  wantOrder?: [ItemId, number][];

  constructor(public game: Game, ap: Appearance, def?: NPCDef) {
    this.def = def;
    this.model = new CharacterModel(ap);
    this.name = def?.name ?? 'Passer-by'; this.nameMl = def?.nameMl ?? 'വഴിപോക്കൻ';
    this.color = def?.color ?? '#ddd';
    this.voice = def?.voice ?? { pitch: 120 + Math.random() * 120, speed: 1, breath: 0.6 };
    this.calls = def?.calls ?? 'ചേട്ടാ'; this.callsEn = def?.callsEn ?? 'chetta';
    this.extra = !def;
    this.voiceId = def?.id ?? (ap.lowerType === 'saree' || ap.lowerType === 'churidar' || ap.hairStyle === 'long' ? 'extra-f' : 'extra-m');
    this.model.root.visible = false;
    this.anchor.add(this.model.root);
    game.scene.add(this.anchor);
  }
  fixedId?: string;         // for characters without a def (Appu)
  get id() { return this.def?.id ?? this.fixedId ?? 'extra'; }
  get present() { return this.model.root.visible && this.state !== 'gone' && this.state !== 'outside'; }
  get inShop() { return ['ordering', 'toSeat', 'waiting', 'consuming', 'lingering', 'toPay', 'paying', 'toCounter'].includes(this.state); }
  get seated() { return this.model.pose === 'sit'; }
  get headPos() { return new THREE.Vector3(this.pos.x, this.pos.y + 1.6 * this.model.ap.height, this.pos.z); }

  /** Give a passer-by / walk-in a fresh random look and name. */
  reskin() {
    if (!this.extra) return;
    // never the same name as anyone else in or around the shop (regulars included)
    const others = this.game.npcs ? [...this.game.npcs.npcs, ...this.game.npcs.extras].filter((n) => n !== this && (n.present || !n.extra)) : [];
    const p = randomPerson(new Set(others.map((n) => n.name)));
    this.anchor.remove(this.model.root);
    this.model = new CharacterModel(p.ap);
    this.model.root.visible = false;
    this.anchor.add(this.model.root);
    this.name = p.name; this.nameMl = p.nameMl;
    this.voice = { pitch: p.pitch, speed: 0.9 + Math.random() * 0.35, breath: 0.6 };
    this.calls = p.old ? 'മോനേ' : 'ചേട്ടാ'; this.callsEn = p.old ? 'mone' : 'chetta';
    this.color = p.female ? '#f0b8d0' : '#d8d0b8';
    this.game.interact.refresh();
  }
  spawn(at: THREE.Vector3) {
    if (this.extra) this.reskin();
    this.pos.copy(at); this.model.root.visible = true; this.model.pose = 'stand';
    this.model.root.position.copy(this.pos);
  }
  despawn() {
    this.model.root.visible = false; this.state = 'gone';
    this.setHeld(null); this.clearTable();
    this.seat = null; this.order = null; this.path = []; this.inConversation = null;
  }
  walk(path: THREE.Vector3[], onArrive?: () => void) {
    if (this.model.pose === 'sit') this.standUp();
    this.path = path.map((p) => p.clone()); this.onArrive = onArrive ?? null;
  }
  sitAt(seat: SeatDef) {
    this.seat = seat; this.pos.set(seat.pos.x, groundHeight(seat.pos.x, seat.pos.z), seat.pos.z);
    this.rotY = seat.rotY; this.model.pose = 'sit';
    // sit height: hips land on the seat
    this.model.root.position.y = this.pos.y + seat.height - this.model.hipY + 0.02;
    Sfx.scrape(this.pos);
  }
  standUp() {
    if (this.model.pose !== 'sit') return;
    this.model.pose = 'stand';
    if (this.seat) { const f = new THREE.Vector3(Math.sin(this.seat.rotY), 0, Math.cos(this.seat.rotY)); this.pos.addScaledVector(f, 0.35); }
  }
  face(p: THREE.Vector3) { this.rotY = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  setHeld(o: THREE.Object3D | null) {
    if (this.held) this.held.parent?.remove(this.held);
    this.held = o;
    if (o) { o.position.set(0, -0.05, 0.06); o.rotation.set(0, 0, 0); this.model.rightHand.add(o); }
  }
  putOnTable(o: THREE.Object3D, offset = 0) {
    const tp = this.seat?.tablePos;
    if (!tp) { this.game.scene.add(o); o.position.copy(this.pos).add(new THREE.Vector3(0, 0.5, 0)); o.visible = false; this.tableItems.push(o); return; }
    o.position.set(tp.x + offset * 0.12, tp.y + 0.15, tp.z + offset * 0.05); o.rotation.set(0, Math.random() * 6, 0);
    this.game.scene.add(o); this.tableItems.push(o);
  }
  clearTable() { for (const o of this.tableItems) o.parent?.remove(o); this.tableItems = []; }

  /** Speak a line: spatial babble voice + distance-faded subtitle. Returns seconds. */
  say(ml: string, en: string, opts: { heat?: number; toPlayer?: boolean; duration?: number } = {}): number {
    const g = this.game;
    ml = ml.replace(/\{P\}/g, this.calls); en = en.replace(/\{Pen\}/g, this.callsEn).replace(/\{P\}/g, this.callsEn);
    const d = g.player.pos.distanceTo(this.pos);
    const heat = opts.heat ?? 0;
    const dur = voices.speak(ml, this.voice, this.headPos, { heat, volume: 0.22 });
    this.model.talking = dur; this.model.heat = heat;
    this.busyTalking = dur;
    if (d < 18 || opts.toPlayer) g.ui.say(this.nameMl + (Save.settings.lang === 'en' ? '' : ''), ml, en, { color: this.color, duration: Math.max(3, dur + 2), fade: Math.max(0, (d - 7) / 14), heat });
    if (opts.toPlayer) this.lookTarget = g.player.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    return Math.max(dur, opts.duration ?? 0);
  }

  update(dt: number) {
    const m = this.model;
    if (!m.root.visible) return;
    this.stateT += dt;
    this.busyTalking = Math.max(0, this.busyTalking - dt);
    let speed = 0;
    if (this.path.length) {
      const target = this.path[0];
      const dx = target.x - this.pos.x, dz = target.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const step = this.speed * dt;
      m.pose = 'walk'; speed = this.speed;
      if (dist <= step + 0.02) {
        this.pos.x = target.x; this.pos.z = target.z; this.path.shift();
        if (!this.path.length) { m.pose = 'stand'; speed = 0; const cb = this.onArrive; this.onArrive = null; cb?.(); }
      } else {
        this.pos.x += (dx / dist) * step; this.pos.z += (dz / dist) * step;
        const want = Math.atan2(dx, dz);
        let diff = want - this.rotY; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        this.rotY += diff * Math.min(1, dt * 8);
      }
      this.stepAcc += step;
      if (this.stepAcc > 0.7) { this.stepAcc = 0; if (this.game.player.pos.distanceTo(this.pos) < 12) Sfx.step(this.pos.clone(), this.game.weather.wetness, 0.05); }
    } else if (m.pose === 'walk') m.pose = 'stand';
    if (m.pose !== 'sit') {
      this.pos.y += (groundHeight(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 12);
      m.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    } else m.root.position.x = this.pos.x, m.root.position.z = this.pos.z;
    m.root.rotation.y = this.rotY;
    // head look (relative yaw, clamped) — people glance, they don't stare
    if (this.lookTarget) {
      const yaw = Math.atan2(this.lookTarget.x - this.pos.x, this.lookTarget.z - this.pos.z) - this.rotY;
      let y = yaw; while (y > Math.PI) y -= Math.PI * 2; while (y < -Math.PI) y += Math.PI * 2;
      m.lookYaw = Math.max(-1.1, Math.min(1.1, y));
    } else m.lookYaw = Math.sin(this.stateT * 0.23 + this.pos.x) * 0.35;
    if (this.busyTalking <= 0 && m.heat > 0) m.heat = Math.max(0, m.heat - dt * 0.5);
    m.update(dt, speed);
    if (this.sketchbook) this.sketchbook.visible = m.armPose === 'read'; // Arjun's sketchbook, only while he sketches
    // a held glass stays upright whatever the arm is doing (tipping a little towards the mouth on a sip)
    if (this.held && this.held.parent === m.rightHand) {
      m.root.updateWorldMatrix(true, true);
      m.rightHand.getWorldQuaternion(_qHand).invert();
      m.root.getWorldQuaternion(_qUp);
      const lift = -(m.arms[1].elbow.rotation.x + m.arms[1].shoulder.rotation.x); // ~1.6 holding, ~3 sipping
      const tilt = Math.min(0.7, Math.max(0, (lift - 2.2) * 0.9));
      if (tilt > 0) _qUp.multiply(_qTilt.setFromAxisAngle(_xAxis, -tilt));
      this.held.quaternion.copy(_qHand).multiply(_qUp);
    }
  }
}

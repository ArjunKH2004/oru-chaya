import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { audio } from '../audio/AudioManager';
import { Sfx } from '../audio/Synth';
import { BUS_STOP, JUNCTION_X, ROAD, V } from './Layout';
import { textBoard } from './Textures';
import { CharacterModel } from '../npc/CharacterModel';
import { EXTRAS } from '../data/npcs';

type Kind = 'bus' | 'auto' | 'scooter' | 'bicycle' | 'car';
interface Vehicle {
  kind: Kind; obj: THREE.Group; dir: 1 | -1; speed: number; cur: number; z: number;
  stopAtX?: number; stopped?: boolean; waitFor?: NPC | null; onStopped?: (door: THREE.Vector3) => void; released?: boolean; waitT?: number;
  parkAt?: THREE.Vector3; parked?: boolean; owner?: NPC; leaving?: boolean;
  snd?: { osc: OscillatorNode; gain: GainNode; pan: PannerNode; lfo?: OscillatorNode };
  wheels: THREE.Object3D[]; lights?: THREE.Mesh[]; honked?: boolean;
}

/** Road life: autorickshaws, scooters, bicycles, the odd car, and the bus that stops for its conductor's kattan. */
let engineW: PeriodicWave | null = null;
function engineWave(ctx: BaseAudioContext): PeriodicWave {
  if (engineW && (engineW as any).__ctx === ctx) return engineW;
  const re = new Float32Array([0, 1, 0.45, 0.2, 0.08]); const im = new Float32Array(re.length);
  engineW = ctx.createPeriodicWave(re, im); (engineW as any).__ctx = ctx;
  return engineW;
}

export class Traffic {
  list: Vehicle[] = [];
  private spawnT = 3;
  private lightMat = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: 0xfff2c0, emissiveIntensity: 0 });
  private tailMat = new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xff2010, emissiveIntensity: 0 });
  private shajiAuto: Vehicle | null = null;
  private bus: Vehicle | null = null;
  private nextBus = 8 * 60;

  constructor(private game: Game) {}

  // ───────── models ─────────
  private wheel(r: number, w: number) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 10), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }));
    m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g;
  }
  private rider(parent: THREE.Object3D, x: number, y: number, z: number, helmet: boolean) {
    const c = new CharacterModel(EXTRAS[(Math.random() * EXTRAS.length) | 0]);
    c.pose = 'sit'; c.update(0.01, 0); c.root.position.set(x, y - c.hipY, z); c.root.rotation.y = Math.PI / 2;
    c.arms.forEach((a) => { a.shoulder.rotation.x = -1.1; a.elbow.rotation.x = -0.3; });
    if (helmet) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: [0xc0392b, 0x2c3e50, 0xf1c40f][(Math.random() * 3) | 0], roughness: 0.3 })); h.position.y = 0.06; c.head.add(h); }
    parent.add(c.root); return c;
  }
  private makeAuto(): { obj: THREE.Group; wheels: THREE.Object3D[]; lights: THREE.Mesh[] } {
    const g = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c418, roughness: 0.5 });
    const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
    const green = new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.2), green); body.position.y = 0.55; g.add(body);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 1.0), green); front.position.set(1.0, 0.85, 0); g.add(front);
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.9, 12, 1, false, 0, Math.PI), black); canopy.rotation.z = Math.PI / 2; canopy.rotation.y = Math.PI / 2; canopy.rotation.x = 0; canopy.position.set(-0.05, 1.15, 0);
    canopy.rotation.set(0, 0, Math.PI / 2); canopy.rotateX(Math.PI / 2); canopy.scale.set(1, 1, 0.85); g.add(canopy);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.25), black); roof.position.set(-0.05, 1.82, 0); g.add(roof);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 1.22), yellow); top.position.set(-0.1, 1.55, 0); g.add(top);
    const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), new THREE.MeshStandardMaterial({ color: 0xaaccdd, transparent: true, opacity: 0.4, side: THREE.DoubleSide })); shield.position.set(1.25, 1.5, 0); shield.rotation.y = Math.PI / 2; g.add(shield);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 1.1), black); seat.position.set(-0.6, 0.9, 0); g.add(seat);
    const name = textBoard({ w: 256, h: 64, bg: '#1e6b3a', lines: [{ text: 'അമ്മ', size: 40, color: '#ffe680', y: 34, bold: true }], weather: 0.3 });
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshStandardMaterial({ map: name })); np.position.set(-1.11, 1.1, 0); np.rotation.y = -Math.PI / 2; g.add(np);
    const wheels = [this.wheel(0.22, 0.12), this.wheel(0.22, 0.12), this.wheel(0.22, 0.12)];
    wheels[0].position.set(1.15, 0.22, 0); wheels[1].position.set(-0.75, 0.22, 0.55); wheels[2].position.set(-0.75, 0.22, -0.55);
    wheels.forEach((w) => g.add(w));
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.lightMat); hl.position.set(1.32, 0.95, 0); g.add(hl);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return { obj: g, wheels, lights: [hl] };
  }
  private makeBus(): { obj: THREE.Group; wheels: THREE.Object3D[]; lights: THREE.Mesh[] } {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: 0x2a7ab8, roughness: 0.5 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xf0e6c8, roughness: 0.6 });
    const win = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.2, metalness: 0.4 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 2.4), paint); b.position.y = 1.2; g.add(b);
    const up = new THREE.Mesh(new THREE.BoxGeometry(9, 1.1, 2.4), cream); up.position.y = 2.45; g.add(up);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.15, 2.5), paint); roof.position.y = 3.05; g.add(roof);
    for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 2.44), win); w.position.set(-3.7 + i * 1.05, 2.45, 0); g.add(w); }
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 2.2), win); wind.position.set(4.5, 2.4, 0); g.add(wind);
    const board = textBoard({ w: 512, h: 96, bg: '#111', lines: [{ text: 'പള്ളിക്കവല – ടൗൺ', size: 52, color: '#ffb020', y: 50, bold: true }], weather: 0 });
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.35), new THREE.MeshStandardMaterial({ map: board, emissive: 0xffffff, emissiveMap: board, emissiveIntensity: 0.4 })); bp.position.set(4.53, 2.85, 0); bp.rotation.y = Math.PI / 2; g.add(bp);
    const nm = textBoard({ w: 512, h: 96, bg: '#2a7ab8', lines: [{ text: 'ശ്രീ ഭഗവതി', size: 60, color: '#fff', y: 50, bold: true, font: "'Manjari', serif" }], weather: 0.2 });
    for (const side of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.55), new THREE.MeshStandardMaterial({ map: nm })); p.position.set(0, 1.3, side * 1.21); p.rotation.y = side > 0 ? 0 : Math.PI; g.add(p); }
    const wheels: THREE.Object3D[] = [];
    for (const x of [-3, 3]) for (const z of [-1.1, 1.1]) { const w = this.wheel(0.5, 0.3); w.position.set(x, 0.5, z); g.add(w); wheels.push(w); }
    const lights: THREE.Mesh[] = [];
    for (const z of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.lightMat); l.position.set(4.52, 0.9, z); g.add(l); lights.push(l); }
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return { obj: g, wheels, lights };
  }
  private makeTwoWheeler(kind: 'scooter' | 'bicycle'): { obj: THREE.Group; wheels: THREE.Object3D[]; lights: THREE.Mesh[] } {
    const g = new THREE.Group();
    const col = new THREE.MeshStandardMaterial({ color: kind === 'bicycle' ? 0x222222 : [0xb03030, 0x3050a0, 0xe0e0e0, 0x30a060][(Math.random() * 4) | 0], roughness: 0.4, metalness: 0.3 });
    const r = kind === 'bicycle' ? 0.33 : 0.25;
    const w1 = this.wheel(r, 0.06), w2 = this.wheel(r, 0.06); w1.position.set(0.6, r, 0); w2.position.set(-0.55, r, 0); g.add(w1, w2);
    if (kind === 'scooter') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.4), col); body.position.set(-0.1, 0.55, 0); g.add(body);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.7, 0.35), col); stem.position.set(0.5, 0.8, 0); g.add(stem);
    } else {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.04), col); f.position.set(0, 0.6, 0); f.rotation.z = 0.1; g.add(f);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.04), col); s.position.set(-0.2, 0.55, 0); g.add(s);
    }
    this.rider(g, -0.15, kind === 'bicycle' ? 0.95 : 0.85, 0, kind === 'scooter');
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), this.lightMat); hl.position.set(0.6, 1.0, 0); g.add(hl);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return { obj: g, wheels: [w1, w2], lights: [hl] };
  }
  private makeCar() {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: [0xeeeeee, 0x8a1c1c, 0x333344, 0xb0b0b0][(Math.random() * 4) | 0], roughness: 0.3, metalness: 0.5 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.7, 1.6), paint); b.position.y = 0.6; g.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 1.45), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.2 })); c.position.set(-0.2, 1.2, 0); g.add(c);
    const wheels: THREE.Object3D[] = [];
    for (const x of [-1.2, 1.2]) for (const z of [-0.75, 0.75]) { const w = this.wheel(0.3, 0.2); w.position.set(x, 0.3, z); g.add(w); wheels.push(w); }
    const lights: THREE.Mesh[] = [];
    for (const z of [-0.55, 0.55]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), this.lightMat); l.position.set(1.9, 0.65, z); g.add(l); lights.push(l); }
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return { obj: g, wheels, lights };
  }

  // ───────── spawning ─────────
  private add(kind: Kind, dir: 1 | -1, extra: Partial<Vehicle> = {}): Vehicle {
    const m = kind === 'bus' ? this.makeBus() : kind === 'auto' ? this.makeAuto() : kind === 'car' ? this.makeCar() : this.makeTwoWheeler(kind);
    const z = dir === 1 ? ROAD.laneNear + (kind === 'bicycle' ? -1.0 : kind === 'scooter' ? -0.6 : 0) : ROAD.laneFar + (kind === 'bicycle' ? 1.0 : kind === 'scooter' ? 0.6 : 0);
    const speed = { bus: 9, auto: 7.5, scooter: 9, bicycle: 3.8, car: 11 }[kind];
    const v: Vehicle = { kind, obj: m.obj, dir, speed, cur: speed, z, wheels: m.wheels, lights: m.lights, ...extra };
    m.obj.position.set(dir === 1 ? -62 : 62, 0, z);
    m.obj.rotation.y = dir === 1 ? 0 : Math.PI;
    this.game.scene.add(m.obj);
    this.engine(v);
    this.list.push(v);
    return v;
  }
  private engine(v: Vehicle) {
    if (!audio.ready || v.kind === 'bicycle') return;
    const ctx = audio.ctx;
    // smooth engine hum: a soft tone (a few gentle harmonics, no sawtooth buzz) through a low filter
    const osc = ctx.createOscillator(); osc.setPeriodicWave(engineWave(ctx));
    osc.frequency.value = { bus: 48, auto: 70, scooter: 95, car: 60, bicycle: 0 }[v.kind];
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = v.kind === 'bus' ? 220 : 380; f.Q.value = 0.4;
    const swell = ctx.createGain(); swell.gain.value = 1;
    const gain = ctx.createGain(); gain.gain.value = 0;
    const pan = audio.panner(v.obj.position, audio.ambient, 4, 1.2);
    osc.connect(f).connect(swell).connect(gain).connect(pan);
    let lfo: OscillatorNode | undefined;
    if (v.kind === 'auto' || v.kind === 'scooter') { // a soft, rounded putter instead of a chopped square
      lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = v.kind === 'auto' ? 14 : 18;
      const lg = ctx.createGain(); lg.gain.value = 0.22; lfo.connect(lg).connect(swell.gain); lfo.start();
    }
    osc.start();
    v.snd = { osc, gain, pan, lfo };
  }
  private remove(v: Vehicle) {
    v.obj.parent?.remove(v.obj);
    if (v.snd) { try { v.snd.osc.stop(); v.snd.lfo?.stop(); v.snd.pan.disconnect(); } catch { /* */ } }
    this.list = this.list.filter((x) => x !== v);
  }

  /** The bus that stops for its conductor's kattan. */
  spawnBus(opts: { waitFor?: NPC; onStopped?: (door: THREE.Vector3) => void } = {}) {
    if (this.bus) { // already one around – reuse its stop
      if (opts.onStopped) opts.onStopped(V(BUS_STOP.x, 0, ROAD.walkNear));
      return;
    }
    this.bus = this.add('bus', 1, { stopAtX: BUS_STOP.x + 1.5, waitFor: opts.waitFor ?? null, onStopped: opts.onStopped });
  }
  releaseBus(_npc?: NPC) { if (this.bus) { this.bus.released = true; } }
  spawnAuto(owner: NPC, onParked: (door: THREE.Vector3) => void) {
    const park = V(-8.6, 0, ROAD.laneNear - 0.7);
    this.shajiAuto = this.add('auto', 1, { parkAt: park, owner, onStopped: onParked });
  }
  autoDoor() { return this.shajiAuto ? this.shajiAuto.obj.position.clone().add(V(0.2, 0, -1.0)) : V(-9, 0, ROAD.walkNear); }
  autoLeave(_npc: NPC) {
    const a = this.shajiAuto; if (!a) return;
    a.leaving = true; a.parked = false; a.parkAt = undefined; this.shajiAuto = null;
    Sfx.horn(a.obj.position, 'auto');
  }

  update(dt: number) {
    const g = this.game; const h = g.time.hour; const now = g.time.minutes;
    // background traffic density follows the day
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      const busy = h > 7.5 && h < 10 || h > 16.5 && h < 19 ? 1.6 : h > 20.3 || h < 6.9 ? 0.25 : 1;
      this.spawnT = (5 + Math.random() * 10) / busy;
      const r = Math.random();
      const kind: Kind = r < 0.36 ? 'auto' : r < 0.66 ? 'scooter' : r < 0.82 ? 'bicycle' : 'car';
      if (this.list.filter((v) => !v.parked).length < 6) this.add(kind, Math.random() < 0.5 ? 1 : -1);
    }
    if (now > this.nextBus && !this.bus && h < 20) { this.nextBus = now + 50 + Math.random() * 40; this.add('bus', Math.random() < 0.5 ? 1 : -1); }
    const night = g.lighting.darkness;
    this.lightMat.emissiveIntensity = night * 3; this.tailMat.emissiveIntensity = night * 2;
    for (const v of [...this.list]) {
      const p = v.obj.position;
      let target = v.speed;
      // stopping logic (bus stop, auto parking)
      if (v.stopAtX !== undefined && !v.released) {
        const d = (v.stopAtX - p.x) * v.dir;
        if (d < 14) target = Math.max(0, v.speed * (d / 14));
        if (d < 0.3) {
          target = 0;
          if (!v.stopped) { v.stopped = true; v.waitT = 0; Sfx.horn(p, 'bus'); v.onStopped?.(V(BUS_STOP.x, 0, ROAD.walkNear)); if (!v.waitFor) later(() => (v.released = true), 4000); }
          v.waitT = (v.waitT ?? 0) + dt;
          if (v.waitT > 28 && !v.honked) { v.honked = true; Sfx.horn(p, 'bus'); if (v.waitFor?.present) v.waitFor.say('ദാ, എന്നെ വിളിക്കുന്നു!', "There — they're calling me!"); }
          if (v.waitT > 60) v.released = true;
        }
      }
      if (v.parkAt && !v.leaving) {
        const d = (v.parkAt.x - p.x) * v.dir;
        if (d < 10) target = Math.max(0, v.speed * (d / 10));
        p.z += (v.parkAt.z - p.z) * Math.min(1, dt * (d < 10 ? 1.2 : 0));
        if (d < 0.2 && !v.parked) { v.parked = true; target = 0; v.onStopped?.(this.autoDoor()); }
        if (v.parked) target = 0;
      }
      if (v.leaving && Math.abs(p.z - v.z) > 0.05) p.z += (v.z - p.z) * Math.min(1, dt * 0.8);
      // don't drive into the vehicle ahead
      for (const o of this.list) {
        if (o === v || o.dir !== v.dir || Math.abs(o.obj.position.z - p.z) > 1.4) continue;
        const ahead = (o.obj.position.x - p.x) * v.dir;
        const gap = o.kind === 'bus' || v.kind === 'bus' ? 9 : 5;
        if (ahead > 0 && ahead < gap) target = Math.min(target, o.cur * 0.9);
      }
      // brake for a pedestrian (the player) on the road
      const pl = g.player.pos;
      if (Math.abs(pl.z - p.z) < 1.6 && (pl.x - p.x) * v.dir > 0 && (pl.x - p.x) * v.dir < 9) {
        target = 0;
        if (!v.honked && v.kind !== 'bicycle') { v.honked = true; Sfx.horn(p, v.kind === 'bus' ? 'bus' : v.kind === 'car' ? 'bike' : 'auto'); }
        if (v.kind === 'bicycle' && !v.honked) { v.honked = true; Sfx.bell(p); }
      }
      v.cur += (target - v.cur) * Math.min(1, dt * 1.5);
      p.x += v.cur * v.dir * dt;
      for (const w of v.wheels) w.rotation.z -= (v.cur * dt) / 0.3;
      if (v.snd) {
        audio.setPannerPos(v.snd.pan, p);
        const idle = v.cur < 0.5 && (v.parked ? 0 : 1);
        v.snd.gain.gain.setTargetAtTime((v.parked ? 0 : 0.07 + (v.cur / v.speed) * 0.1) * (idle || v.cur > 0.5 ? 1 : 0), audio.now, 0.2);
        v.snd.osc.frequency.setTargetAtTime(({ bus: 40, auto: 60, scooter: 80, car: 50, bicycle: 0 }[v.kind]) * (1 + v.cur / v.speed), audio.now, 0.3);
      }
      if (Math.abs(p.x) > 64) { if (v === this.bus) this.bus = null; this.remove(v); }
    }
    // the junction side road gets the odd vehicle turning in — keep it simple: occasional bicycle bell
    if (Math.random() < dt * 0.01 && h > 7 && h < 19) Sfx.bell(V(JUNCTION_X, 1, 30));
  }
}

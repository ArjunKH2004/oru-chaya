import * as THREE from 'three';
import { TeaGlass } from '../gameplay/Items';
import { DrinkId, SnackId } from '../data/foods';

export type Held = { kind: 'glass'; glass: TeaGlass; obj: THREE.Object3D } | { kind: 'snack'; id: SnackId; obj: THREE.Object3D };

/** What the player is carrying, drawn in first person (up to four things). */
export class PlayerHands {
  items: Held[] = [];
  max = 4;
  group = new THREE.Group();
  private handR: THREE.Group; private handL: THREE.Group;
  private sway = new THREE.Vector2();
  private anim: { held: Held; t: number; dur: number; kind: 'eat' | 'drink'; done: () => void; bites: number } | null = null;
  private slots = [new THREE.Vector3(0.2, -0.2, -0.42), new THREE.Vector3(-0.2, -0.2, -0.42), new THREE.Vector3(0.29, -0.22, -0.5), new THREE.Vector3(-0.29, -0.22, -0.5)];

  constructor(camera: THREE.Camera, skin = 0x8a5a3c) {
    camera.add(this.group);
    const sm = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.65 });
    const mk = () => {
      const g = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), sm); palm.scale.set(1, 0.7, 1.3); g.add(palm);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.25, 3, 8), sm); arm.rotation.x = Math.PI / 2 - 0.25; arm.position.set(0, -0.04, 0.16); g.add(arm);
      g.visible = false; this.group.add(g); return g;
    };
    this.handR = mk(); this.handL = mk();
  }
  get full() { return this.items.length >= this.max; }
  get count() { return this.items.length; }
  add(h: Held): boolean {
    if (this.full) return false;
    this.items.push(h); this.group.add(h.obj); h.obj.traverse((o) => { o.frustumCulled = false; });
    this.layout(); return true;
  }
  remove(h: Held) {
    this.items = this.items.filter((x) => x !== h); this.group.remove(h.obj); this.layout();
  }
  findDrink(d: DrinkId) { return this.items.find((h) => h.kind === 'glass' && h.glass.drink === d && h.glass.fill > 0.5) as Held | undefined; }
  findSnack(s: SnackId) { return this.items.find((h) => h.kind === 'snack' && h.id === s); }
  emptyGlass() { return this.items.find((h) => h.kind === 'glass' && !h.glass.drink && !h.glass.dirty) as (Held & { kind: 'glass' }) | undefined; }
  dirtyGlasses() { return this.items.filter((h) => h.kind === 'glass' && h.glass.dirty) as (Held & { kind: 'glass' })[]; }
  get busy() { return !!this.anim; }
  describe(): string { return this.items.map((h) => (h.kind === 'glass' ? (h.glass.dirty ? 'used glass' : h.glass.drink ?? 'empty glass') : h.id)).join(', '); }

  private layout() {
    this.items.forEach((h, i) => {
      const s = this.slots[i];
      h.obj.position.copy(s); h.obj.rotation.set(0.1, 0, 0);
      h.obj.scale.setScalar(h.kind === 'glass' ? 1.0 : 1.15);
    });
    this.handR.visible = this.items.length > 0; this.handL.visible = this.items.length > 1;
    this.handR.position.copy(this.slots[0]).add(new THREE.Vector3(0.0, -0.035, 0.02));
    this.handL.position.copy(this.slots[1]).add(new THREE.Vector3(0.0, -0.035, 0.02));
  }

  /** Player eats or drinks an item (pure enjoyment — no stats). */
  consume(h: Held, done: () => void) {
    if (this.anim) return;
    const kind = h.kind === 'glass' ? 'drink' : 'eat';
    this.anim = { held: h, t: 0, dur: kind === 'drink' ? 4.5 : 3.6, kind, done, bites: 0 };
  }

  update(dt: number, moving: number, time: number, onBite: () => void, onSip: () => void) {
    this.sway.x += (Math.sin(time * 1.3) * 0.004 + moving * Math.sin(time * 9) * 0.006 - this.sway.x) * Math.min(1, dt * 6);
    this.sway.y += (Math.cos(time * 1.1) * 0.003 + moving * Math.abs(Math.cos(time * 9)) * 0.008 - this.sway.y) * Math.min(1, dt * 6);
    this.group.position.set(this.sway.x, this.sway.y, 0);
    if (!this.anim) return;
    const a = this.anim; a.t += dt;
    const k = a.t / a.dur;
    const o = a.held.obj;
    const mouth = new THREE.Vector3(0, -0.1, -0.22);
    const home = this.slots[this.items.indexOf(a.held)] ?? this.slots[0];
    const lift = Math.min(1, a.t / 0.4) * (k > 0.9 ? (1 - k) * 10 : 1);
    o.position.lerpVectors(home, mouth, lift);
    if (a.kind === 'drink' && a.held.kind === 'glass') {
      const sipPhase = Math.sin(a.t * 2.2);
      o.rotation.x = 0.1 + lift * (0.6 + Math.max(0, sipPhase) * 0.5);
      const g = a.held.glass;
      if (sipPhase > 0.8 && a.bites < Math.floor(a.t * 0.35) + 1) { a.bites++; onSip(); }
      g.fill = Math.max(0.0, g.fill - dt * 0.2 * lift);
    } else {
      const bitePhase = Math.sin(a.t * 3);
      if (bitePhase > 0.9 && a.bites < Math.floor(a.t * 0.9) + 1) {
        a.bites++; onBite();
        o.scale.multiplyScalar(0.8);
      }
    }
    if (a.t >= a.dur) {
      const done = a.done; this.anim = null;
      done();
    }
  }
}

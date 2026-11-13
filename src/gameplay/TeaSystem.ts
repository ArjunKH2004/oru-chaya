import { later } from '../core/Timers';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { DRINKS, DrinkId } from '../data/foods';
import { TeaGlass } from './Items';
import { Sfx } from '../audio/Synth';
import { SHOP, SPOTS, V } from '../world/Layout';
import { clamp } from '../core/Random';

interface PourJob { glass: TeaGlass; drink: DrinkId; t: number; poured: boolean; milk: boolean }

/**
 * Drinks are made by hand: take a glass from the tray, set it under the kettle,
 * pour from a height (milk for chaya/kaapi), give it a stir, pick it up.
 */
export class TeaSystem {
  clean = 10;
  private trayGlasses: TeaGlass[] = [];
  decoction = 12;       // servings left in the big kettle
  private job: PourJob | null = null;
  private stream: THREE.Mesh;
  private milkStream: THREE.Mesh;
  dirtyOnTables: { obj: THREE.Object3D; id: string }[] = [];
  private dirtySeq = 0;
  private washing = 0;

  constructor(private game: Game) {
    const sm = new THREE.MeshStandardMaterial({ color: 0x8a4a1a, roughness: 0.2, transparent: true, opacity: 0.85 });
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 1, 6), sm); this.stream.visible = false; game.scene.add(this.stream);
    this.milkStream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 1, 6), new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.4 })); this.milkStream.visible = false; game.scene.add(this.milkStream);
    this.layoutTray();
    this.register();
    // steam from the simmering kettle and milk pan
    game.steam.addEmitter(() => (game.shop.flames[0].visible && !this.job ? game.shop.kettle.position.clone().add(V(0, 0.3, 0)) : null), 1.6, 0.1);
    game.steam.addEmitter(() => (game.shop.flames[1].visible ? game.shop.milkPan.position.clone().add(V(0, 0.12, 0)) : null), 1.2, 0.12);
  }

  /** The helper takes a clean glass off the tray (null if there are none). */
  takeClean(): boolean { if (this.clean <= 0) return false; this.clean--; this.layoutTray(); return true; }
  /** The helper picks up a used glass from a table: it leaves the world and counts as one to wash. */
  pickDirty(id: string): boolean {
    const d = this.dirtyOnTables.find((x) => x.id === id); if (!d) return false;
    this.game.interact.unregister(id);
    this.dirtyOnTables = this.dirtyOnTables.filter((x) => x.id !== id);
    d.obj.parent?.remove(d.obj);
    return true;
  }
  /** The helper washed some glasses at the basin. */
  washed(n: number) { this.clean += n; this.layoutTray(); this.game.log.glassesWashed += n; }
  /** An unused clean glass goes back on the tray. */
  returnClean() { this.clean++; this.layoutTray(); }
  private layoutTray() {
    for (const g of this.trayGlasses) g.group.parent?.remove(g.group);
    this.trayGlasses = [];
    const slots = this.game.shop.glassTray.slots;
    for (let i = 0; i < Math.min(this.clean, slots.length); i++) {
      const g = new TeaGlass(); g.group.position.copy(slots[i]); this.game.scene.add(g.group); this.trayGlasses.push(g);
    }
  }

  private register() {
    const g = this.game; const shop = g.shop;
    g.interact.register({
      id: 'glasses', objects: [shop.glassTray.hitbox], range: 2.4,
      prompt: () => {
        const dirty = g.hands.dirtyGlasses().length;
        if (dirty) return 'Wash used glasses first (basin, back-right)';
        if (g.hands.emptyGlass()) return 'Put the glass back';
        if (!this.clean) return 'No clean glasses — wash some at the basin';
        if (g.hands.full) return 'Glass tray (hands full)';
        return `Take a glass · ഗ്ലാസ് (${this.clean})`;
      },
      interact: () => {
        const empty = g.hands.emptyGlass();
        if (empty && !g.hands.dirtyGlasses().length) { g.hands.remove(empty); empty.obj.parent?.remove(empty.obj); this.clean++; this.layoutTray(); Sfx.clink(SPOTS.glassTray, 0.15); return; }
        if (!this.clean || g.hands.full || g.hands.dirtyGlasses().length) return;
        this.clean--; this.layoutTray();
        const glass = new TeaGlass();
        g.hands.add({ kind: 'glass', glass, obj: glass.group });
        Sfx.clink(SPOTS.glassTray, 0.18);
      },
    });
    g.interact.register({
      id: 'pour', objects: [shop.pourPlate, shop.kettle], range: 2.4,
      prompt: () => {
        if (this.job) return null;
        if (!g.hands.emptyGlass()) return 'Tea kettle · bring an empty glass';
        return 'Make a drink · ചായ / കട്ടൻ / കാപ്പി';
      },
      interact: () => this.offerDrinks(),
    });
    g.interact.register({
      id: 'water', objects: [shop.waterJug], range: 2.4,
      prompt: () => (g.hands.emptyGlass() ? 'Pour water · വെള്ളം' : 'Water pot'),
      interact: () => {
        const h = g.hands.emptyGlass(); if (!h || this.job) return;
        h.glass.setDrink('vellam'); h.glass.fill = 0.9; Sfx.water(SPOTS.waterJug, 0.8);
        g.player.frozen = 0.6;
      },
    });
    g.interact.register({
      id: 'tins', objects: [shop.tins], range: 2.4,
      prompt: () => (this.decoction < 12 ? `Brew fresh decoction · ചായപ്പൊടി (${this.decoction} left)` : 'Tea dust, sugar, coffee powder'),
      interact: () => {
        if (this.decoction >= 12) { g.ui.note('The kettle is full of fresh decoction.', 'കെറ്റിലിൽ ആവശ്യത്തിന് ഉണ്ട്.'); return; }
        this.decoction = 12; Sfx.rustle(SPOTS.tins, 4); later(() => Sfx.water(SPOTS.kettle, 1.2), 400);
        g.player.frozen = 1.4; g.ui.note('Fresh tea dust and water into the kettle.', 'പുതിയ ചായപ്പൊടി ഇട്ടു.');
        g.log.moment('refilled');
      },
    });
    g.interact.register({
      id: 'basin', objects: [shop.basin], range: 2.4,
      prompt: () => (g.hands.dirtyGlasses().length ? `Wash ${g.hands.dirtyGlasses().length} glass${g.hands.dirtyGlasses().length > 1 ? 'es' : ''}` : 'Wash basin'),
      interact: () => {
        const d = g.hands.dirtyGlasses(); if (!d.length || this.washing > 0) return;
        this.washing = 1.2 + d.length * 0.4; g.player.frozen = this.washing;
        Sfx.water(V(4.7, 1.0, -3.4), this.washing);
        later(() => {
          for (const h of d) g.hands.remove(h);
          this.clean += d.length; this.layoutTray(); g.log.glassesWashed += d.length;
          d.forEach((_, i) => later(() => Sfx.clink(SPOTS.glassTray, 0.15), i * 120));
        }, this.washing * 1000);
      },
    });
  }

  offerDrinks() {
    const g = this.game;
    const h = g.hands.emptyGlass(); if (!h || this.job) return;
    const opts = (['chaya', 'kattan', 'kaapi'] as DrinkId[]).map((d) => ({
      ml: DRINKS[d].ml, en: DRINKS[d].en,
      cb: () => this.startPour(d),
    }));
    g.ui.offer({ id: 'pour', title: { ml: 'എന്ത് ഉണ്ടാക്കണം?', en: 'Make what?' }, options: opts, timeout: 10, priority: 20 });
  }

  startPour(drink: DrinkId) {
    const g = this.game;
    const h = g.hands.emptyGlass(); if (!h || this.job) return;
    if ((drink === 'chaya' || drink === 'kattan') && this.decoction <= 0) {
      g.ui.note('The kettle is out of decoction — brew more at the tins.', 'കെറ്റിൽ കാലി. ചായപ്പൊടി ഇടണം.'); return;
    }
    g.hands.remove(h);
    const glass = h.glass;
    glass.group.position.set(SPOTS.pour.x, SHOP.backBenchTop + 0.045, SPOTS.pour.z);
    glass.group.rotation.set(0, 0, 0); glass.group.scale.setScalar(1);
    g.scene.add(glass.group);
    glass.setDrink(drink); glass.fill = 0;
    Sfx.clink(SPOTS.pour, 0.2);
    if (drink !== 'kaapi') this.decoction--;
    this.job = { glass, drink, t: 0, poured: false, milk: drink !== 'kattan' };
    g.player.frozen = 3.2;
  }

  /** A used glass left behind on a table — the player can collect it. */
  get pouring() { return !!this.job; }
  leaveDirty(pos: THREE.Vector3) {
    const glass = new TeaGlass(); glass.setDirty(true); glass.setDrink('chaya'); glass.fill = 0.06;
    glass.group.position.copy(pos);
    this.game.scene.add(glass.group);
    const id = `dirty-${this.dirtySeq++}`;
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), this.game.shop.hit); glass.group.add(hb); hb.position.y = 0.06;
    this.dirtyOnTables.push({ obj: glass.group, id });
    this.game.interact.register({
      id, objects: [glass.group], range: 2.4, priority: true,
      prompt: () => (this.game.hands.full ? 'Used glass (hands full)' : 'Collect the used glass'),
      interact: () => {
        if (this.game.hands.full) return;
        this.game.interact.unregister(id);
        this.dirtyOnTables = this.dirtyOnTables.filter((d) => d.id !== id);
        glass.group.remove(hb);
        this.game.hands.add({ kind: 'glass', glass, obj: glass.group });
        Sfx.clink(pos, 0.15);
      },
    });
  }

  update(dt: number) {
    this.washing = Math.max(0, this.washing - dt);
    const j = this.job; const shop = this.game.shop;
    if (!j) { this.stream.visible = false; this.milkStream.visible = false; this.relax(dt); return; }
    j.t += dt;
    const t = j.t;
    const above = new THREE.Vector3(SPOTS.pour.x - 0.18, SHOP.backBenchTop + 0.3, SPOTS.pour.z);
    const k = shop.kettle;
    // phases: lift (0-0.45) → pour from height with the classic pull (0.45-1.7) → milk (1.7-2.4) → stir & hand back (2.4-3.0)
    if (t < 0.45) {
      const p = t / 0.45;
      k.position.lerpVectors(shop.kettleHome, above, p); k.rotation.z = p * 0.2;
    } else if (t < 1.7) {
      const p = (t - 0.45) / 1.25;
      if (!j.poured) { j.poured = true; Sfx.pour(SPOTS.pour, 1.25); }
      k.position.copy(above); k.position.y += Math.sin(p * Math.PI) * 0.28; // the "meter" pull
      k.rotation.z = 0.2 + Math.min(1, p * 4) * 0.75;
      j.glass.fill = clamp(p * (j.milk ? 0.62 : 0.9), 0, 1);
      this.showStream(this.stream, this.game.shop.kettleSpout, j.glass, j.drink === 'kaapi' ? 0x4a2a14 : 0x8a3a10);
      if (Math.random() < dt * 12) this.game.steam.puff(j.glass.group.position.clone().add(V(0, 0.09, 0)), 0.07);
    } else if (t < 2.4) {
      this.stream.visible = false;
      k.position.lerp(shop.kettleHome, Math.min(1, dt * 6)); k.rotation.z *= 0.85;
      if (j.milk) {
        const p = (t - 1.7) / 0.7;
        const pan = shop.milkPan;
        const panAbove = new THREE.Vector3(SPOTS.pour.x + 0.15, SHOP.backBenchTop + 0.32, SPOTS.pour.z);
        pan.position.lerpVectors(pan.position, panAbove, Math.min(1, dt * 8)); pan.rotation.z = Math.min(0.9, p * 2) * 0.9;
        if (p > 0.2 && p < 0.9) { this.showStream(this.milkStream, pan, j.glass, 0xf3ead8, new THREE.Vector3(-0.15, 0.08, 0)); if (Math.random() < dt * 6) Sfx.pour(SPOTS.pour, 0.25); }
        else this.milkStream.visible = false;
        j.glass.fill = clamp(0.62 + p * 0.3, 0, 0.93);
      }
    } else if (t < 3.0) {
      this.milkStream.visible = false;
      if (t - dt < 2.4) Sfx.stir(SPOTS.pour);
      this.relax(dt);
    } else {
      const glass = j.glass; this.job = null;
      glass.fill = j.drink === 'kattan' ? 0.88 : 0.93; glass.setDrink(j.drink);
      if (!this.game.hands.add({ kind: 'glass', glass, obj: glass.group })) {
        this.game.ui.note('Hands full — the glass waits on the plate.');
      }
      Sfx.clink(SPOTS.pour, 0.15);
    }
  }
  private relax(dt: number) {
    const shop = this.game.shop;
    shop.kettle.position.lerp(shop.kettleHome, Math.min(1, dt * 5)); shop.kettle.rotation.z *= 0.85;
    shop.milkPan.position.lerp(SPOTS.milkPan, Math.min(1, dt * 5)); shop.milkPan.rotation.z *= 0.85;
  }
  private showStream(mesh: THREE.Mesh, from: THREE.Object3D, glass: TeaGlass, color: number, offset?: THREE.Vector3) {
    const a = new THREE.Vector3(); from.getWorldPosition(a); if (offset) a.add(offset);
    const b = glass.group.position.clone().add(V(0, 0.01 + glass.fill * 0.09, 0));
    a.x = b.x + (a.x - b.x) * 0.15; a.z = b.z + (a.z - b.z) * 0.15; // falls almost vertically into the glass
    const len = a.distanceTo(b);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(1, len, 1);
    mesh.lookAt(b); mesh.rotateX(Math.PI / 2);
    (mesh.material as THREE.MeshStandardMaterial).color.setHex(color);
    mesh.visible = true;
    // wobble
    mesh.scale.x = mesh.scale.z = 0.9 + Math.random() * 0.25;
  }
}

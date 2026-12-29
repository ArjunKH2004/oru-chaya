import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { Save } from '../core/Save';
import { clamp } from '../core/Random';
import { AutoKeeper } from './AutoKeeper';

/**
 * Spectator game mode (like Minecraft's): an invisible camera that flies and passes through
 * everything. WASD fly · Space up · Shift down · Ctrl faster · scroll wheel = flying speed.
 * Left-click a person to see through their eyes; Shift leaves their view. Chosen on the main menu
 * (or switched from the pause menu).
 * Nothing can be picked up or used, and nobody notices you; the day carries on around you.
 * The one exception is the community walls: look at the message wall or the sticker wall and
 * press E (or click, or tap it) to read the notes or take a close look at a sticker.
 */
export class Spectator {
  active = false;
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  speed = 1;                    // scroll-wheel multiplier, 0.1–5 like Minecraft
  private following: NPC | null = null;
  private saved: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  private ray = new THREE.Raycaster();

  keeper: AutoKeeper;
  /** What spectators may still use: the message wall and the sticker wall. */
  static readonly usable = (it: { id: string }) => it.id.startsWith('community-');
  constructor(private game: Game) { this.keeper = new AutoKeeper(game); }

  /** Switch between Shopkeeper and Spectator. */
  set(on: boolean, quiet = false) {
    if (on === this.active) return;
    const g = this.game, p = g.player;
    if (on) {
      if (p.sitting) p.stand();
      if (g.routine.readingPaper) g.routine.closePaper();
      this.saved = { pos: p.pos.clone(), yaw: p.yaw, pitch: p.pitch };
      this.pos.copy(g.camera.position); this.vel.set(0, 0, 0);
      this.active = true;
      this.keeper.start(); // the computer takes over the shop
      if (!quiet) g.ui.note('Spectator mode · Esc → Back to running the shop', 'സ്പെക്റ്റേറ്റർ മോഡ്', 2.5);
    } else {
      if (this.following) this.following.model.head.visible = true;
      this.following = null;
      g.input.keys.delete('Space'); g.input.keys.delete('ShiftLeft'); // let go of the fly buttons
      document.querySelectorAll('#tFly .on').forEach((b) => b.classList.remove('on'));
      const kp = this.keeper.body.pos.clone();
      this.keeper.stop();
      if (this.saved) this.saved.pos.copy(kp); // you take over where the shopkeeper was standing
      if (this.saved) { p.pos.copy(this.saved.pos); p.yaw = this.saved.yaw; p.pitch = this.saved.pitch; } // back where you were, never stuck in a wall
      this.active = false;
      if (!quiet) g.ui.note('Shopkeeper mode', 'കടക്കാരൻ മോഡ്', 2);
    }
    g.hands.group.visible = !on;
    g.ui.setPrompt(null);
    document.body.classList.toggle('spectating', on);
    Save.settings.gameMode = on ? 'spectator' : 'shopkeeper'; Save.writeSettings();
    document.querySelectorAll<HTMLElement>('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === Save.settings.gameMode));
  }

  update(dt: number) {
    const g = this.game, inp = g.input, p = g.player, cam = g.camera;
    this.keeper.update(dt);
    // look (same feel as walking, incl. the zoom slowdown)
    const sens = 0.0022 * Save.settings.sensitivity * p.lookScale;
    p.yaw -= inp.mouseDX * sens + inp.lookDX * p.lookScale;
    p.pitch -= (inp.mouseDY * sens + inp.lookDY * p.lookScale) * (Save.settings.invertY ? -1 : 1);
    p.pitch = clamp(p.pitch, -1.55, 1.55);
    // flying speed on the scroll wheel (unless the zoom is using it)
    if (inp.wheel && !(inp.middleDown || inp.down('KeyC'))) {
      this.speed = clamp(this.speed * (inp.wheel < 0 ? 1.25 : 0.8), 0.1, 5);
      g.ui.note(`Flying speed ×${this.speed.toFixed(1)}`, undefined, 1);
    }
    // seeing through someone's eyes
    if (this.following) {
      const n = this.following;
      if (!n.present || inp.down('ShiftLeft') || inp.down('ShiftRight')) { this.leaveFollow(); }
      else {
        const head = n.headPos; head.y += 0.02;
        const fwd = new THREE.Vector3(Math.sin(n.rotY), 0, Math.cos(n.rotY));
        cam.position.copy(head).addScaledVector(fwd, 0.14);
        cam.rotation.set(0, n.rotY + Math.PI + (n.model.lookYaw ?? 0), 0, 'YXZ');
        n.model.head.visible = false; // don't see the inside of their own head
        this.pos.copy(cam.position);
        return;
      }
    }
    // fly
    const f = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    const wish = new THREE.Vector3();
    if (inp.down('KeyW') || inp.down('ArrowUp')) wish.add(f);
    if (inp.down('KeyS') || inp.down('ArrowDown')) wish.sub(f);
    if (inp.down('KeyD') || inp.down('ArrowRight')) wish.add(r);
    if (inp.down('KeyA') || inp.down('ArrowLeft')) wish.sub(r);
    wish.x += r.x * inp.touchMove.x + f.x * inp.touchMove.y; wish.z += r.z * inp.touchMove.x + f.z * inp.touchMove.y;
    if (wish.lengthSq() > 1) wish.normalize();
    if (inp.down('Space')) wish.y += 1;
    if (inp.down('ShiftLeft') || inp.down('ShiftRight')) wish.y -= 1;
    const fast = inp.down('ControlLeft') || inp.down('ControlRight') || inp.touchRun;
    wish.multiplyScalar(6 * this.speed * (fast ? 2 : 1));
    this.vel.lerp(wish, Math.min(1, dt * 8));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.set(clamp(this.pos.x, -70, 70), clamp(this.pos.y, 0.2, 45), clamp(this.pos.z, -50, 60));
    cam.position.copy(this.pos);
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    // the community walls: read the notes, look at the stickers
    cam.updateMatrixWorld();
    const wall = g.interact.update(cam, Spectator.usable);
    g.ui.setPrompt(wall?.prompt() ?? null);
    if (wall && (inp.hit('KeyE') || inp.hit('Mouse0'))) { wall.interact(); return; }
    // left-click someone to see through their eyes
    if (inp.hit('Mouse0')) this.watchAt(new THREE.Vector2(0, 0));
  }

  /** See through the eyes of whoever is at this screen point (the crosshair, or a tap on a phone). */
  watchAt(ndc: THREE.Vector2) {
    const g = this.game, cam = g.camera;
    if (this.following) return;
    cam.updateMatrixWorld(); g.scene.updateMatrixWorld();
    this.ray.setFromCamera(ndc, cam); this.ray.far = 40;
    const people = [...g.npcs.present(), this.keeper.body, ...(g.helper.here ? [g.helper.body] : [])];
    const hits = this.ray.intersectObjects(people.map((n) => n.model.root), true);
    if (!hits.length) return;
    const o = hits[0].object;
    const who = people.find((n) => { let x: THREE.Object3D | null = o; while (x) { if (x === n.model.root) return true; x = x.parent; } return false; });
    if (who) { this.following = who; g.ui.note(`Watching ${who.name} · ${g.input.isTouch ? '▼ to leave' : 'Shift to leave'}`, `${who.nameMl}`, 2.5); }
  }

  private leaveFollow() {
    const n = this.following; this.following = null;
    if (n) n.model.head.visible = true;
    // carry on flying from their eyes, looking where they looked
    this.game.player.yaw = this.game.camera.rotation.y; this.game.player.pitch = 0;
  }

  /** The person whose eyes you're looking through, if any. */
  get watching() { return this.following; }
  get hint() {
    if (this.game.input.isTouch) return this.following ? `Watching ${this.following.name} · ▼ to leave` : 'Spectator · left thumb: fly · swipe: look · hold ▲ ▼: up / down · tap someone to see through their eyes · tap the walls by the door to read notes and stickers';
    return this.following
      ? `Watching ${this.following.name} · Shift to leave`
      : 'Spectator · the shopkeeper runs the shop · WASD fly · Space/Shift up/down · Ctrl faster · scroll: speed · click someone to see through their eyes · E on the message or sticker wall to look closer · Esc: menu';
  }
}

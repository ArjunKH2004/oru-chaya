import * as THREE from 'three';
import type { Game } from '../core/Game';
import { SNACK_ORDER, SnackId, SNACKS } from '../data/foods';
import { snackMesh } from './Items';
import { Sfx } from '../audio/Synth';
import { TrayAnchor } from '../world/Chaayakada';

/**
 * Prepared snacks live physically in the glass cabinet; the reserve is in the
 * wooden crate behind the counter. No inventory screen — look at the cabinet.
 */
export class FoodSystem {
  stock = {} as Record<SnackId, number>;
  reserve = {} as Record<SnackId, number>;
  private meshes = new Map<SnackId, THREE.Object3D[]>();
  private trays = new Map<SnackId, TrayAnchor>();
  private restocking: { queue: SnackId[]; t: number } | null = null;
  private lidT = 0;

  constructor(private game: Game) {
    for (const id of SNACK_ORDER) { this.stock[id] = SNACKS[id].stock; this.reserve[id] = SNACKS[id].reserve; this.meshes.set(id, []); }
    // day-to-day variation in what got made this morning
    const d = game.save.day;
    if (d > 1) { this.reserve.bonda = d % 3 === 0 ? 2 : 0; this.stock.puffs = 2 + (d % 2); this.reserve.pazhampori = 3 + (d % 3); }
    for (const t of game.shop.trays) { this.trays.set(t.id, t); }
    for (const id of SNACK_ORDER) this.rebuild(id);
    this.registerInteractions();
  }

  private rebuild(id: SnackId) {
    const tray = this.trays.get(id)!; const list = this.meshes.get(id)!;
    while (list.length > this.stock[id]) { const m = list.pop()!; m.parent?.remove(m); }
    while (list.length < this.stock[id]) {
      const m = snackMesh(id); const slot = tray.slots[list.length % tray.slots.length];
      m.position.copy(slot).add(new THREE.Vector3((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.03));
      m.rotation.y = Math.random() * Math.PI;
      this.game.scene.add(m); list.push(m);
    }
  }

  /** Redraw every tray from the current stock (after loading a saved day). */
  refreshAll() { for (const id of SNACK_ORDER) this.rebuild(id); }
  available(id: SnackId) { return this.stock[id] > 0; }
  /** Remove one from the cabinet and return its 3D object. */
  take(id: SnackId): THREE.Object3D | null {
    if (this.stock[id] <= 0) return null;
    this.stock[id]--;
    // just ran out, and there's more in the crate: say where
    if (this.stock[id] === 0 && this.reserve[id] > 0) {
      const d = SNACKS[id];
      this.game.ui.note(`${d.en} ran out. There's more in the wooden crate on the back bench (left corner): press E on it to restock.`,
        `${d.ml} തീർന്നു. പിന്നിലെ ബെഞ്ചിലെ പെട്ടിയിൽ ഇനിയുമുണ്ട്.`, 6);
    }
    const list = this.meshes.get(id)!; const m = list.pop()!;
    m.parent?.remove(m);
    Sfx.rustle(m.position, 2);
    return m;
  }
  putBack(id: SnackId) {
    if (this.stock[id] < SNACKS[id].perTray) { this.stock[id]++; this.rebuild(id); }
    else this.reserve[id]++;
    Sfx.rustle(this.game.shop.trays[0].center, 2);
  }
  get anyReserve() { return SNACK_ORDER.some((id) => this.reserve[id] > 0 && this.stock[id] < SNACKS[id].perTray); }
  /** Something's out on the tray but there's more in the crate. */
  get isRestocking() { return !!this.restocking; }
  get needsRestock() { return SNACK_ORDER.some((id) => this.stock[id] === 0 && this.reserve[id] > 0); }
  get lowItems() { return SNACK_ORDER.filter((id) => this.stock[id] <= 1); }

  private registerInteractions() {
    const g = this.game;
    for (const t of g.shop.trays) {
      const def = SNACKS[t.id];
      g.interact.register({
        id: `tray-${t.id}`, objects: [t.hitbox], range: 2.4,
        prompt: () => {
          if (!g.player.behindCounter) return `${def.ml} · ${this.stock[t.id] ? this.stock[t.id] + ' left' : this.reserve[t.id] > 0 ? 'none left · more in the crate' : 'none left'}`;
          if (g.hands.findSnack(t.id)) return `Put the ${def.en} back · തിരികെ വെക്കാം`;
          if (this.stock[t.id] <= 0) return this.reserve[t.id] > 0 ? `${def.ml} തീർന്നു — none left · restock from the crate (back left)` : `${def.ml} തീർന്നു — none left today`;
          if (g.hands.full) return `${def.ml} (hands full)`;
          return `Take a ${def.en} · ${def.ml}`;
        },
        interact: () => {
          if (!g.player.behindCounter) { g.ui.note('Reach in from behind the counter.', 'കൗണ്ടറിന് പിന്നിൽ നിന്ന് എടുക്കാം.'); return; }
          const held = g.hands.findSnack(t.id);
          if (held) { g.hands.remove(held); held.obj.parent?.remove(held.obj); this.putBack(t.id); return; }
          if (g.hands.full || this.stock[t.id] <= 0) return;
          const m = this.take(t.id); if (!m) return;
          m.position.set(0, 0, 0); m.rotation.set(0, Math.PI / 2, 0);
          g.hands.add({ kind: 'snack', id: t.id, obj: m });
        },
      });
    }
    g.interact.register({
      id: 'crate', objects: [g.shop.crate.hitbox], range: 2.4,
      prompt: () => {
        if (this.restocking) return null;
        if (g.hands.items.some((h) => h.kind === 'snack')) return 'Put the snacks back in the crate';
        const total = SNACK_ORDER.reduce((s, id) => s + this.reserve[id], 0);
        if (!total) return 'Snack crate — empty';
        return this.anyReserve ? 'Restock the cabinet · പലഹാരം നിറയ്ക്കാം' : 'Snack crate — cabinet is full';
      },
      interact: () => {
        const snacks = g.hands.items.filter((h) => h.kind === 'snack');
        if (snacks.length) {
          for (const h of snacks) { g.hands.remove(h); h.obj.parent?.remove(h.obj); if (h.kind === 'snack') this.reserve[h.id]++; }
          Sfx.rustle(g.shop.crate.hitbox.position, 3); return;
        }
        this.startRestock();
      },
    });
  }

  startRestock() {
    if (this.restocking || !this.anyReserve) return;
    this.game.save.setFlag('restockedOnce');
    const q: SnackId[] = [];
    for (const id of SNACK_ORDER) {
      let room = SNACKS[id].perTray - this.stock[id];
      let r = this.reserve[id];
      while (room-- > 0 && r-- > 0) q.push(id);
    }
    this.restocking = { queue: q, t: 0 };
    this.lidT = 1;
    Sfx.thud(this.game.shop.crate.hitbox.position, 0.3);
    this.game.player.frozen = Math.min(2.5, 0.6 + q.length * 0.25);
  }

  update(dt: number) {
    // crate lid animation
    const lid = this.game.shop.crate.lid;
    if (this.lidT > 0) this.lidT = Math.max(0, this.lidT - dt * 0.4);
    lid.rotation.z = -Math.min(1, this.lidT * 2) * 0.9;
    if (!this.restocking) return;
    this.restocking.t += dt;
    if (this.restocking.t > 0.25) {
      this.restocking.t = 0;
      const id = this.restocking.queue.shift();
      if (!id) { this.restocking = null; this.game.ui.note('Cabinet restocked.', 'പലഹാരങ്ങൾ നിറച്ചു.', 2.5); return; }
      this.reserve[id]--; this.stock[id]++; this.rebuild(id);
      Sfx.rustle(this.trays.get(id)!.center, 2);
    }
  }
}

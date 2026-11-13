import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { NPC } from '../npc/NPC';
import { Save } from '../core/Save';

/**
 * Minecraft-style name tags: a dark, see-through box with the name, floating above each head and
 * always facing you. People's tags hide behind walls and fade with distance; in Spectator mode the
 * shopkeeper (the character you'd be playing) gets a gold tag that shows through walls.
 */
const FONT = "'Manjari', 'Noto Sans Malayalam', sans-serif";
const NEAR = 11, FAR = 16; // fully shown within NEAR metres, gone by FAR

interface Tag { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; text: string; gold: boolean }

export class NameTags {
  private tags = new Map<NPC, Tag>();
  private group = new THREE.Group();
  private tmp = new THREE.Vector3();

  constructor(private game: Game) {
    this.group.name = 'nametags';
    game.scene.add(this.group);
  }

  private label(n: NPC, gold: boolean): string {
    const lang = Save.settings.lang;
    const ml = gold ? 'കടക്കാരൻ' : n.nameMl, en = gold ? 'Shopkeeper (you)' : n.name;
    return lang === 'ml' ? ml : lang === 'en' ? en : `${ml} · ${en}`;
  }

  private make(text: string, gold: boolean): { tex: THREE.CanvasTexture; w: number; h: number } {
    const px = 44, padX = 18, padY = 10;
    const c = document.createElement('canvas'); const g = c.getContext('2d')!;
    g.font = `700 ${px}px ${FONT}`;
    const tw = Math.ceil(g.measureText(text).width);
    c.width = tw + padX * 2; c.height = px + padY * 2 + 6;
    g.fillStyle = gold ? 'rgba(40,26,6,0.62)' : 'rgba(0,0,0,0.42)';
    g.fillRect(0, 0, c.width, c.height);
    g.font = `700 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = gold ? '#ffd24a' : '#ffffff';
    g.fillText(text, c.width / 2, c.height / 2 + 3);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    return { tex, w: c.width, h: c.height };
  }

  private tagFor(n: NPC, gold: boolean): Tag {
    let t = this.tags.get(n);
    const text = this.label(n, gold);
    if (t && t.text === text && t.gold === gold) return t;
    const { tex, w, h } = this.make(text, gold);
    if (!t) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat); sprite.center.set(0.5, 0);
      this.group.add(sprite);
      t = { sprite, mat, text, gold };
      this.tags.set(n, t);
    } else { t.mat.map?.dispose(); t.mat.map = tex; t.mat.needsUpdate = true; t.text = text; t.gold = gold; }
    // gold (the playable character) shows through walls, like a player's tag
    t.mat.depthTest = !gold; t.sprite.renderOrder = gold ? 999 : 10;
    t.sprite.userData.aspect = w / h;
    return t;
  }

  update() {
    const g = this.game, on = Save.settings.nameTags !== false;
    const spec = g.spectator;
    const keeper = spec?.active ? spec.keeper.body : null;
    const people: NPC[] = [...g.npcs.npcs, ...g.npcs.extras];
    if (keeper) people.push(keeper);
    if (g.helper?.here) people.push(g.helper.body);
    const cam = g.camera.position;
    const watching = spec?.watching ?? null;
    for (const n of people) {
      const gold = n === keeper;
      const show = on && n.present && n.state !== 'passing' && n !== watching;
      const existing = this.tags.get(n);
      if (!show) { if (existing) existing.sprite.visible = false; continue; }
      const t = this.tagFor(n, gold);
      n.model.head.getWorldPosition(this.tmp);
      t.sprite.position.set(this.tmp.x, this.tmp.y + 0.3, this.tmp.z);
      const d = cam.distanceTo(t.sprite.position);
      // ~8.5 cm tall up close; the playable character's tag keeps a readable size however far away you fly
      const hgt = gold ? Math.max(0.1, d * 0.0225) : 0.085;
      t.sprite.scale.set(hgt * t.sprite.userData.aspect, hgt, 1);
      const fade = gold ? 1 : 1 - Math.min(1, Math.max(0, (d - NEAR) / (FAR - NEAR)));
      t.mat.opacity = fade;
      t.sprite.visible = fade > 0.02;
    }
    // people who were swapped out (walk-ins get a fresh name each visit) refresh on their next show
    for (const [n, t] of this.tags) if (!people.includes(n)) { t.sprite.visible = false; }
  }
}

import * as THREE from 'three';

export interface ExtraAction { key: string; label: string; prompt?: () => string | null; action: () => void }
export interface Interactable {
  id: string;
  objects: THREE.Object3D[];
  range?: number;
  prompt: () => string | null;
  interact: () => void;
  extras?: ExtraAction[];
  /** Optional: called with the hit point (e.g. picking the nearest seat on a bench). */
  hit?: (p: THREE.Vector3) => void;
  /** Small pickups (e.g. used glasses) win over big furniture hitboxes they sit beside. */
  priority?: boolean;
}

/** Centre-screen raycast against registered interactables; drives the subtle prompt. */
export class InteractionManager {
  private list: Interactable[] = [];
  /** Run an interactable by id (the spectator-mode shopkeeper uses the same tools you do). */
  /** Replace an interactable's prompt/action (e.g. the cash tin gains hiring options). */
  override(id: string, patch: Partial<Pick<Interactable, 'prompt' | 'interact'>>) { const it = this.list.find((x) => x.id === id); if (it) Object.assign(it, patch); }
  use(id: string) { this.list.find((x) => x.id === id)?.interact(); }
  private targets: THREE.Object3D[] = [];
  private owner = new Map<THREE.Object3D, Interactable>();
  private ray = new THREE.Raycaster();
  focused: Interactable | null = null;
  focusPoint = new THREE.Vector3();
  private dirty = true;

  register(i: Interactable) { this.list.push(i); this.dirty = true; return i; }
  unregister(id: string) { this.list = this.list.filter((x) => x.id !== id); this.dirty = true; }
  refresh() { this.dirty = true; }

  private rebuild() {
    this.targets = []; this.owner.clear();
    for (const it of this.list) for (const o of it.objects) {
      o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { this.targets.push(c); this.owner.set(c, it); } });
    }
    this.dirty = false;
  }

  /** What's under a screen point (for tapping on phones). */
  pickAt(camera: THREE.Camera, ndc: THREE.Vector2, ray = new THREE.Raycaster(), only?: (it: Interactable) => boolean): Interactable | null {
    if (this.dirty) this.rebuild();
    ray.setFromCamera(ndc, camera); ray.far = 4;
    const h = this.choose(ray.intersectObjects(this.targets, false), 0.4, only);
    if (!h) return null;
    h.it.hit?.(h.point);
    return h.it;
  }

  /** `only` limits what can be focused (spectator mode can only look at the community walls). */
  update(camera: THREE.Camera, only?: (it: Interactable) => boolean): Interactable | null {
    if (this.dirty) this.rebuild();
    this.ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    this.ray.far = 4;
    this.focused = null;
    const h = this.choose(this.ray.intersectObjects(this.targets, false), 0, only);
    if (h) { this.focused = h.it; this.focusPoint.copy(h.point); h.it.hit?.(h.point); }
    return this.focused;
  }

  /** First usable hit; a priority pickup just behind it (within 1 m) takes over. */
  private choose(hits: THREE.Intersection[], slack: number, only?: (it: Interactable) => boolean): { it: Interactable; point: THREE.Vector3 } | null {
    let first: { it: Interactable; point: THREE.Vector3; d: number } | null = null;
    for (const h of hits) {
      if (!isVisible(h.object)) continue;
      const it = this.owner.get(h.object); if (!it) continue;
      if (only && !only(it)) continue;
      if (h.distance > (it.range ?? 2.7) + slack) break;
      if (it.prompt() === null) continue;
      if (!first) {
        first = { it, point: h.point, d: h.distance };
        if (it.priority) break;
      } else if (it.priority && it !== first.it && h.distance - first.d < 1) {
        return { it, point: h.point };
      } else if (h.distance - first.d >= 1) break;
    }
    return first;
  }
}
function isVisible(o: THREE.Object3D | null): boolean {
  while (o) { if (!o.visible) return false; o = o.parent; }
  return true;
}

import * as THREE from 'three';
import { buildTexture, PBRSet } from './procedural/ProcTextures';
import { buildModel } from './procedural/ProcModels';

/**
 * The shared props and surface textures. All of them are generated in code at start-up
 * (src/world/procedural/); nothing is downloaded. The names are those of the scanned CC0
 * assets they replaced, so the rest of the game refers to them unchanged.
 */
export const TEX_NAMES = [
  'asphalt_02', 'red_laterite_soil_stones', 'rusty_corrugated_iron', 'weathered_planks', 'concrete_floor_worn_001',
  'rusty_metal_shutter', 'palm_tree_bark', 'worn_plaster_wall', 'red_dirt_mud_01', 'wood_table_worn',
] as const;
export const MODEL_NAMES = [
  'plastic_monobloc_chair_01', 'painted_wooden_bench', 'ceiling_fan', 'wicker_basket_01',
  'plastic_crate_02', 'brass_pot_01', 'wooden_crate_02',
] as const;
export type TexName = typeof TEX_NAMES[number];
export type ModelName = typeof MODEL_NAMES[number];
export type { PBRSet };

/** Let the browser paint (and the loading bar move) between pieces of work. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

class AssetStore {
  textures = new Map<string, PBRSet>();
  models = new Map<string, THREE.Object3D>();

  async loadAll(onProgress: (f: number) => void) {
    const total = TEX_NAMES.length + MODEL_NAMES.length;
    let done = 0;
    for (const n of TEX_NAMES) {
      try { this.textures.set(n, buildTexture(n)); } catch (e) { console.warn('texture failed', n, e); }
      onProgress(++done / total); await breathe();
    }
    // models come second: the bench and crate use the wood textures above
    for (const n of MODEL_NAMES) {
      try { this.models.set(n, buildModel(n, (t, rx, ry) => this.tex(t as TexName, rx, ry))); } catch (e) { console.warn('model failed', n, e); }
      onProgress(++done / total); await breathe();
    }
  }

  /** Get a PBR texture set cloned with its own repeat. */
  tex(name: TexName, rx = 1, ry = 1): PBRSet | undefined {
    const s = this.textures.get(name);
    if (!s) return undefined;
    const map = s.map.clone(); map.repeat.set(rx, ry); map.needsUpdate = true;
    const normalMap = s.normalMap.clone(); normalMap.repeat.set(rx, ry); normalMap.needsUpdate = true;
    return { map, normalMap };
  }
  mat(name: TexName, rx = 1, ry = 1, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    const s = this.tex(name, rx, ry);
    return new THREE.MeshStandardMaterial({ map: s?.map, normalMap: s?.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.9, ...extra });
  }
  model(name: ModelName): THREE.Object3D {
    const m = this.models.get(name);
    if (!m) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x886644 }));
      box.position.y = 0.25; const g = new THREE.Group(); g.add(box); return g;
    }
    return m.clone(true);
  }
}
export const Assets = new AssetStore();

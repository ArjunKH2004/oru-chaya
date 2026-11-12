import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Loads the externally sourced CC0 assets (Poly Haven) with progress reporting. */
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

export interface PBRSet { map: THREE.Texture; normalMap: THREE.Texture }

class AssetStore {
  textures = new Map<string, PBRSet>();
  models = new Map<string, THREE.Object3D>();
  manager = new THREE.LoadingManager();

  async loadAll(onProgress: (f: number) => void) {
    const total = TEX_NAMES.length * 2 + MODEL_NAMES.length;
    let done = 0;
    const tick = () => onProgress(++done / total);
    const tl = new THREE.TextureLoader();
    const loadTex = (url: string, srgb: boolean) => new Promise<THREE.Texture>((res) => {
      tl.load(url, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        tick(); res(t);
      }, undefined, () => { tick(); res(new THREE.Texture()); });
    });
    const texJobs = TEX_NAMES.map(async (n) => {
      const [map, normalMap] = await Promise.all([
        loadTex(`assets/textures/${n}_diff.jpg`, true),
        loadTex(`assets/textures/${n}_nor.jpg`, false),
      ]);
      this.textures.set(n, { map, normalMap });
    });
    const gl = new GLTFLoader();
    const modelJobs = MODEL_NAMES.map(async (n) => {
      try {
        // The glTF JSON carries its geometry as embedded base64. Strict hosts (like the artifact viewer)
        // block fetch() of data: URLs, so decode it here and hand the loader an in-memory GLB instead.
        const json = await (await fetch(`assets/models/${n}/${n}.json`)).json();
        const glb = toGLB(json);
        const g = await gl.parseAsync(glb, `assets/models/${n}/`);
        g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        this.models.set(n, g.scene);
      } catch (e) { console.warn('model failed to load', n, e); }
      tick();
    });
    await Promise.all([...texJobs, ...modelJobs]);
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
      // graceful fallback if offline / missing
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x886644 }));
      box.position.y = 0.25; const g = new THREE.Group(); g.add(box); return g;
    }
    return m.clone(true);
  }
}
export const Assets = new AssetStore();

/** Pack a glTF whose buffers are base64 data URIs into a binary GLB (no network access needed). */
function toGLB(gltf: any): ArrayBuffer {
  const decoded: Uint8Array[] = gltf.buffers.map((b: any) => {
    const m = /^data:[^;]*;base64,(.*)$/.exec(b.uri ?? '');
    if (!m) throw new Error('expected an embedded buffer');
    const bin = atob(m[1]); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  });
  // concatenate all buffers (4-byte aligned) into one and re-point the buffer views
  const offsets: number[] = []; let total = 0;
  for (const d of decoded) { offsets.push(total); total += Math.ceil(d.length / 4) * 4; }
  const bin = new Uint8Array(total); decoded.forEach((d, i) => bin.set(d, offsets[i]));
  for (const v of gltf.bufferViews) { v.byteOffset = (v.byteOffset ?? 0) + offsets[v.buffer]; v.buffer = 0; }
  gltf.buffers = [{ byteLength: total }];
  let jsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
  const pad = (4 - (jsonBytes.length % 4)) % 4;
  if (pad) { const j = new Uint8Array(jsonBytes.length + pad); j.set(jsonBytes); j.fill(0x20, jsonBytes.length); jsonBytes = j; }
  const out = new ArrayBuffer(12 + 8 + jsonBytes.length + 8 + bin.length);
  const dv = new DataView(out); const u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jsonBytes.length, true); dv.setUint32(16, 0x4e4f534a, true); u8.set(jsonBytes, 20);
  const o = 20 + jsonBytes.length;
  dv.setUint32(o, bin.length, true); dv.setUint32(o + 4, 0x004e4942, true); u8.set(bin, o + 8);
  return out;
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './noise';
import type { PBRSet } from './ProcTextures';

/**
 * Procedural props, built from primitives, lathes and extrusions. They replace the Poly Haven
 * glTF models that used to ship in public/assets/models. Each one keeps the size, origin and
 * facing of the model it replaces (measured from those files), plus the named child objects the
 * game animates (the crate lid, the fan blades), so the code that places them did not change.
 *
 * Parts that share a material are merged into one mesh to keep draw calls low.
 */

type TexFn = (name: string, rx?: number, ry?: number) => PBRSet | undefined;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const M = (pos: THREE.Vector3, rot = new THREE.Euler(), scale = V(1, 1, 1)) =>
  new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), scale);

/** Collects transformed geometry per material, then merges each list into one mesh. */
class Builder {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(mat: THREE.Material, geo: THREE.BufferGeometry, m?: THREE.Matrix4) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (m) g.applyMatrix4(m);
    // keep only the attributes every part has, so they can be merged
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const list = this.parts.get(mat) ?? []; list.push(g); this.parts.set(mat, list);
    return this;
  }
  build(name: string): THREE.Group {
    const grp = new THREE.Group(); grp.name = name;
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list)!, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      grp.add(mesh);
    }
    return grp;
  }
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** A rod between two points. */
function rod(b: Builder, mat: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r0: number, r1 = r0, seg = 10) {
  const d = c.clone().sub(a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  b.add(mat, cyl(r1, r0, len, seg), new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), q, V(1, 1, 1)));
}

// ── the props ───────────────────────────────────────────────────────────────

/** Plastic monobloc chair. 0.64 × 0.88 × 0.63, seat 0.44 up, back towards −z. White, so the game can tint it. */
function monoblocChair(): THREE.Group {
  const plastic = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  const b = new Builder();
  // seat: a softly rounded slab, dished a little at the front
  b.add(plastic, rbox(0.46, 0.035, 0.42, 0.016), M(V(0, 0.44, 0.02)));
  b.add(plastic, rbox(0.46, 0.05, 0.035, 0.016), M(V(0, 0.425, 0.225), new THREE.Euler(-0.5, 0, 0)));   // rolled front lip
  // four splayed legs, wider at the floor
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    rod(b, plastic, V(sx * 0.2, 0.43, sz * 0.17), V(sx * 0.29, 0.0, sz * 0.28), 0.022, 0.03, 8);
  }
  // a skirt between the legs under the seat
  for (const sx of [-1, 1]) b.add(plastic, box(0.02, 0.06, 0.36), M(V(sx * 0.215, 0.395, 0.0)));
  // back: a curved shell with three horizontal slots (four slats), leaning back
  const pivot = M(V(0, 0.47, -0.24)).multiply(new THREE.Matrix4().makeRotationX(-0.16));
  for (let i = 0; i < 4; i++) {
    const h = i === 3 ? 0.09 : 0.055;
    const shell = new THREE.CylinderGeometry(0.55, 0.55, h, 18, 1, true, Math.PI - 0.45, 0.9); // an arc of a big cylinder, centred on −z
    const y = 0.56 + i * 0.085 + (i === 3 ? 0.018 : 0);
    b.add(plastic, shell, pivot.clone().multiply(M(V(0, y - 0.47, 0.55))));
  }
  // armrests: from the back down to the front legs
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([V(sx * 0.24, 0.72, -0.25), V(sx * 0.27, 0.64, -0.05), V(sx * 0.27, 0.62, 0.12), V(sx * 0.25, 0.47, 0.2)]);
    b.add(plastic, new THREE.TubeGeometry(curve, 16, 0.022, 6, false));
  }
  for (const sx of [-1, 1]) rod(b, plastic, V(sx * 0.22, 0.45, -0.2), V(sx * 0.25, 0.86, -0.3), 0.025, 0.025, 8); // back posts
  return b.build('plastic_monobloc_chair_01');
}

/** Painted wooden pew-style bench: 1.16 long (x), 0.5 deep, ends 0.89 tall, seat 0.48 up, no back. */
function paintedBench(tex: TexFn): THREE.Group {
  const t = tex('wood_table_worn', 1, 1);
  const paint = new THREE.MeshStandardMaterial({ map: t?.map, normalMap: t?.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), color: 0xb45a44, roughness: 0.72 });
  const b = new Builder();
  b.add(paint, rbox(1.1, 0.045, 0.38, 0.012), M(V(0, 0.475, 0.0)));                  // seat plank
  b.add(paint, box(1.06, 0.07, 0.025), M(V(0, 0.42, 0.17)));                            // apron front
  b.add(paint, box(1.06, 0.07, 0.025), M(V(0, 0.42, -0.17)));                           // apron back
  b.add(paint, box(1.06, 0.05, 0.05), M(V(0, 0.12, 0)));                                // low stretcher
  // shaped end boards: feet, a waist, and a rounded scroll at the top
  const s = new THREE.Shape();
  s.moveTo(-0.25, 0); s.lineTo(-0.16, 0); s.quadraticCurveTo(-0.13, 0.06, -0.1, 0.06); s.lineTo(0.1, 0.06);
  s.quadraticCurveTo(0.13, 0.06, 0.16, 0); s.lineTo(0.25, 0); s.lineTo(0.22, 0.42);
  s.quadraticCurveTo(0.2, 0.5, 0.18, 0.6); s.quadraticCurveTo(0.2, 0.8, 0.08, 0.88);
  s.quadraticCurveTo(-0.06, 0.92, -0.14, 0.8); s.quadraticCurveTo(-0.2, 0.62, -0.19, 0.5); s.lineTo(-0.22, 0.42); s.lineTo(-0.25, 0);
  const end = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 10 });
  end.translate(0, 0, -0.0225);
  for (const sx of [-1, 1]) b.add(paint, end, M(V(sx * 0.555, 0, 0), new THREE.Euler(0, Math.PI / 2, 0)));
  return b.build('painted_wooden_bench');
}

/** Ceiling fan hanging below its origin: canopy, downrod, motor, three blades (child "ceiling_fan_blades" spins on y). */
function ceilingFan(): THREE.Group {
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.5, metalness: 0.15 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x7d6e5e, roughness: 0.45, metalness: 0.5 });
  const fixed = new Builder();
  fixed.add(cream, lathe([[0, -0.065], [0.035, -0.06], [0.07, -0.03], [0.075, 0], [0, 0]], 20));   // ceiling canopy
  fixed.add(metal, cyl(0.011, 0.011, 0.34, 8), M(V(0, -0.22, 0)));                              // downrod
  const grp = fixed.build('ceiling_fan');
  const spin = new Builder();
  spin.add(cream, lathe([[0, -0.055], [0.04, -0.055], [0.1, -0.04], [0.12, -0.01], [0.11, 0.025], [0.05, 0.05], [0, 0.05]], 28)); // motor bowl
  spin.add(metal, cyl(0.055, 0.06, 0.02, 20), M(V(0, 0.06, 0)));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const rot = new THREE.Matrix4().makeRotationY(a);
    spin.add(metal, box(0.16, 0.01, 0.035), rot.clone().multiply(M(V(0.17, -0.02, 0))));                         // blade arm
    spin.add(cream, rbox(0.56, 0.006, 0.12, 0.003), rot.clone().multiply(M(V(0.47, -0.022, 0), new THREE.Euler(0.12, 0, 0)))); // blade, pitched
  }
  const blades = spin.build('ceiling_fan_blades');
  blades.position.y = -0.45;
  grp.add(blades);
  return grp;
}

/** Shallow oval wicker basket, 0.38 × 0.12 × 0.30. */
function wickerBasket(): THREE.Group {
  const weave = new THREE.MeshStandardMaterial({ map: wickerTexture(), roughness: 0.85, side: THREE.DoubleSide });
  const rim = new THREE.MeshStandardMaterial({ color: 0xa4794a, roughness: 0.8 });
  const b = new Builder();
  const sq = V(1, 1, 0.3 / 0.38);
  b.add(weave, lathe([[0.0, 0.004], [0.15, 0.004], [0.17, 0.03], [0.185, 0.08], [0.19, 0.112]], 32), M(V(0, 0, 0), undefined, sq));
  b.add(rim, new THREE.TorusGeometry(0.19, 0.008, 6, 40), M(V(0, 0.114, 0), new THREE.Euler(Math.PI / 2, 0, 0), sq));
  return b.build('wicker_basket_01');
}

/** Vented plastic bottle crate, 0.51 × 0.25 × 0.41, orange. Stackable (open top, 0.25 tall). */
function plasticCrate(): THREE.Group {
  const pl = new THREE.MeshStandardMaterial({ color: 0xd9561c, roughness: 0.55 });
  const b = new Builder();
  const W = 0.51, H = 0.25, D = 0.41, t = 0.012;
  b.add(pl, box(W - 0.02, 0.012, D - 0.02), M(V(0, 0.006, 0)));                    // floor
  b.add(pl, rbox(W, 0.03, D, 0.01), M(V(0, H - 0.015, 0)));                          // top rim (hollow look from the inner walls)
  // walls: horizontal bars with gaps between (the vents)
  for (let k = 0; k < 4; k++) {
    const y = 0.04 + k * 0.05;
    b.add(pl, box(W - 0.02, 0.026, t), M(V(0, y, D / 2 - t / 2)));
    b.add(pl, box(W - 0.02, 0.026, t), M(V(0, y, -D / 2 + t / 2)));
    b.add(pl, box(t, 0.026, D - 0.02), M(V(W / 2 - t / 2, y, 0)));
    b.add(pl, box(t, 0.026, D - 0.02), M(V(-W / 2 + t / 2, y, 0)));
  }
  // corner posts and mid ribs
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(pl, rbox(0.03, H, 0.03, 0.008), M(V(x * (W / 2 - 0.015), H / 2, z * (D / 2 - 0.015))));
  for (const x of [-0.08, 0.08]) for (const z of [-1, 1]) b.add(pl, box(0.02, H - 0.03, t * 1.4), M(V(x, (H - 0.03) / 2, z * (D / 2 - t / 2))));
  // inner dividers (bottle slots)
  for (const x of [-0.17, 0, 0.17]) b.add(pl, box(0.006, 0.17, D - 0.03), M(V(x, 0.095, 0)));
  b.add(pl, box(W - 0.03, 0.17, 0.006), M(V(0, 0.095, 0)));
  return b.build('plastic_crate_02');
}

/** Slatted wooden crate, 0.53 wide (x) × 0.46 tall × 1.17 long (z), with a lid (child "wooden_crate_02_lid") hinged on its +x edge. */
function woodenCrate(tex: TexFn): THREE.Group {
  const t = tex('weathered_planks', 0.5, 1);
  // light packing-crate pine: the plank texture's relief, but a flat pale colour (its own colour is too dark for fresh wood)
  const wood = new THREE.MeshStandardMaterial({ normalMap: t?.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), color: 0xb48c5c, roughness: 0.88 });
  const batten = new THREE.MeshStandardMaterial({ normalMap: t?.normalMap, color: 0x8c6840, roughness: 0.9 });
  const W = 0.53, H = 0.42, L = 1.17;
  const body = new Builder();
  body.add(wood, box(W - 0.04, 0.02, L - 0.04), M(V(0, 0.0, 0)));                    // floor
  for (let k = 0; k < 3; k++) {
    const y = 0.07 + k * 0.135;
    for (const sx of [-1, 1]) body.add(wood, box(0.018, 0.11, L - 0.06), M(V(sx * (W / 2 - 0.03), y, 0)));   // side slats
    for (const sz of [-1, 1]) body.add(wood, box(W - 0.06, 0.11, 0.018), M(V(0, y, sz * (L / 2 - 0.03)))); // end slats
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) body.add(batten, box(0.045, H, 0.045), M(V(x * (W / 2 - 0.0225), H / 2 - 0.01, z * (L / 2 - 0.0225))));
  for (const sx of [-1, 1]) body.add(batten, box(0.022, H - 0.02, 0.06), M(V(sx * (W / 2 - 0.006), H / 2 - 0.01, 0)));
  const grp = new THREE.Group(); grp.name = 'wooden_crate_02';
  const crate = body.build('wooden_crate_02_crate'); grp.add(crate);
  const lidB = new Builder();
  for (let k = 0; k < 3; k++) lidB.add(wood, box(0.165, 0.018, L), M(V(-0.09 - k * 0.175, 0.009, 0)));
  for (const z of [-0.45, 0.45]) lidB.add(batten, box(W - 0.02, 0.02, 0.06), M(V(-(W / 2), 0.028, z)));
  const lid = lidB.build('wooden_crate_02_lid');
  lid.position.set(W / 2, 0.42, 0);                                                   // the hinge line
  grp.add(lid);
  return grp;
}

/** Brass water pot (kindi-style), 0.30 wide, 0.29 tall. */
function brassPot(): THREE.Group {
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14b, roughness: 0.32, metalness: 0.75, side: THREE.DoubleSide });
  const b = new Builder();
  b.add(brass, lathe([
    [0.0, 0.0], [0.085, 0.0], [0.11, 0.015], [0.14, 0.06], [0.15, 0.11], [0.14, 0.16], [0.11, 0.2],
    [0.07, 0.235], [0.058, 0.255], [0.062, 0.272], [0.085, 0.288], [0.088, 0.292], [0.075, 0.29], [0.055, 0.27],
  ], 36));
  b.add(brass, new THREE.TorusGeometry(0.148, 0.004, 6, 48), M(V(0, 0.11, 0), new THREE.Euler(Math.PI / 2, 0, 0)));   // a raised band round the belly
  return b.build('brass_pot_01');
}

/** Basket-weave texture drawn on a canvas: over-and-under cane strands. */
function wickerTexture(): THREE.CanvasTexture {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!, r = rng(5);
  g.fillStyle = '#5a3e22'; g.fillRect(0, 0, n, n);
  const S = 16;
  for (let j = 0; j < n / S; j++) for (let i = 0; i < n / S; i++) {
    const horiz = (i + j) % 2 === 0;
    const l = 52 + r() * 12;
    const grd = horiz ? g.createLinearGradient(0, j * S, 0, j * S + S) : g.createLinearGradient(i * S, 0, i * S + S, 0);
    grd.addColorStop(0, `hsl(33,45%,${l - 18}%)`); grd.addColorStop(0.5, `hsl(35,50%,${l}%)`); grd.addColorStop(1, `hsl(33,45%,${l - 18}%)`);
    g.fillStyle = grd; g.fillRect(i * S + 1, j * S + 1, S - 2, S - 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1.5); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const PROC_MODEL_NAMES = [
  'plastic_monobloc_chair_01', 'painted_wooden_bench', 'ceiling_fan', 'wicker_basket_01',
  'plastic_crate_02', 'brass_pot_01', 'wooden_crate_02',
] as const;

export function buildModel(name: string, tex: TexFn): THREE.Object3D {
  switch (name) {
    case 'plastic_monobloc_chair_01': return monoblocChair();
    case 'painted_wooden_bench': return paintedBench(tex);
    case 'ceiling_fan': return ceilingFan();
    case 'wicker_basket_01': return wickerBasket();
    case 'plastic_crate_02': return plasticCrate();
    case 'brass_pot_01': return brassPot();
    case 'wooden_crate_02': return woodenCrate(tex);
  }
  throw new Error('unknown model ' + name);
}

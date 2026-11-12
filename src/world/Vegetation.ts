import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mats } from './Materials';
import { Collision } from '../core/Collision';
import { JUNCTION_X } from './Layout';

/** Coconut palms, banana plants, rubber trees, bushes and a far tree line — all instanced. */
export class Vegetation {
  group = new THREE.Group();
  private sway: { mesh: THREE.InstancedMesh; base: THREE.Matrix4[]; phase: number[] }[] = [];

  constructor(private m: Mats, private col: Collision, quality: string) {
    const density = quality === 'low' ? 0.55 : quality === 'medium' ? 0.8 : 1;
    this.coconuts(density);
    this.bananas(density);
    this.rubber(density);
    this.bushes(density);
    this.treeLine(density);
  }

  private frond(len: number, droop: number): THREE.BufferGeometry {
    // a segmented strip bent downward with a V cross-section (leaflets)
    const segs = 8; const g = new THREE.PlaneGeometry(1, len, 2, segs);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = Math.max(0, p.getY(i) + len / 2); const t = Math.min(1, Math.max(0, y / len));
      const w = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.75 + 0.05;
      const nx = x * w * 1.1;
      const z = -Math.pow(t, 1.8) * droop * len;   // droop
      p.setXYZ(i, nx, y * (1 - t * 0.15), z - Math.abs(nx) * 0.35);
    }
    g.rotateX(-Math.PI / 2); // lay along +Z
    g.computeVertexNormals();
    return g;
  }

  private coconutGeometry(height: number, lean: number): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; top: THREE.Vector3 } {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(Math.sin(t * 1.4) * lean, t * height, 0)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const trunk = new THREE.TubeGeometry(curve, 10, 0.17, 6, false);
    // taper
    const tp = trunk.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      const y = tp.getY(i); const t = y / height; const c = curve.getPoint(Math.min(1, Math.max(0, t)));
      const s = 1.25 - t * 0.45; tp.setX(i, c.x + (tp.getX(i) - c.x) * s); tp.setZ(i, c.z + (tp.getZ(i) - c.z) * s);
    }
    const uv = trunk.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i)); trunk.computeVertexNormals();
    const top = curve.getPoint(1);
    const fronds: THREE.BufferGeometry[] = [];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const f = this.frond(3.2 + Math.random() * 0.8, 0.35 + Math.random() * 0.3);
      f.rotateX(-0.35 + Math.random() * 0.25);
      f.rotateY((i / n) * Math.PI * 2 + Math.random() * 0.3);
      f.translate(top.x, top.y, top.z);
      fronds.push(f);
    }
    // coconut cluster
    for (let i = 0; i < 6; i++) {
      const s = new THREE.SphereGeometry(0.15, 6, 5); const a = (i / 6) * Math.PI * 2;
      s.translate(top.x + Math.cos(a) * 0.25, top.y - 0.25 - (i % 2) * 0.12, top.z + Math.sin(a) * 0.25);
      fronds.push(s.toNonIndexed());
    }
    const crown = mergeGeometries(fronds.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }))!;
    return { trunk, crown, top };
  }

  private instanced(geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], cast = true, sway = false) {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.castShadow = cast; im.receiveShadow = true;
    im.computeBoundingSphere();
    this.group.add(im);
    if (sway) this.sway.push({ mesh: im, base: mats.map((x) => x.clone()), phase: mats.map(() => Math.random() * 6) });
    return im;
  }

  private ok(x: number, z: number) {
    if (z > 5.0 && z < 14.6) return false;                 // road & drains
    if (x > -7 && x < 7 && z > -5.5 && z < 6) return false;  // shop
    if (Math.abs(x - JUNCTION_X) < 3.5 && z > 5) return false; // side road
    if (x > 11 && x < 17 && z > 3.5 && z < 7) return false;  // bus stop
    return true;
  }

  private coconuts(density: number) {
    const variants = [this.coconutGeometry(9, 1.2), this.coconutGeometry(11, 2.2), this.coconutGeometry(7.5, 0.6)];
    const spots: [number, number][] = [
      [-7.5, -2], [-8.5, 3.5], [7.8, -3], [9.5, 2.5], [-3, -7], [4, -8.5], [-12, 17.5], [-3.5, 18], [3, 19], [12.5, 18.5], [19, 19.5], [28, 17.5],
      [-19, -5], [-22, -14], [-10, -18], [20, -6], [25, -16], [6, -20], [-28, 18], [-40, 17.8], [33, 18], [45, 19], [-46, -4], [40, -4], [-30, -16],
      [JUNCTION_X - 7, 3], [JUNCTION_X + 6, 19], [JUNCTION_X - 6, 24], [15, 30], [-15, 32], [0, 34], [30, 30], [-34, 30], [50, 4], [-52, 2],
    ];
    const per: THREE.Matrix4[][] = [[], [], []];
    spots.forEach(([x, z], i) => {
      if (!this.ok(x, z) || Math.random() > density + 0.15) return;
      const v = i % 3; const mm = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * Math.PI * 2, 0)), new THREE.Vector3(1, 0.85 + Math.random() * 0.35, 1));
      per[v].push(mm);
      this.col.add(x - 0.25, z - 0.25, x + 0.25, z + 0.25);
    });
    variants.forEach((v, i) => {
      if (!per[i].length) return;
      this.instanced(v.trunk, this.m.bark, per[i]);
      this.instanced(v.crown, this.m.leaf, per[i], true, true);
    });
  }

  private bananas(density: number) {
    const stem = new THREE.CylinderGeometry(0.1, 0.16, 2.2, 7); stem.translate(0, 1.1, 0);
    const leaves: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const L = new THREE.PlaneGeometry(0.7, 2.0, 2, 6);
      const p = L.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 1; const t = y / 2; p.setXYZ(k, p.getX(k) * Math.sin(Math.min(1, t * 1.3 + 0.1) * Math.PI) * 1.1, y, -t * t * 0.9 + Math.abs(p.getX(k)) * 0.2); }
      L.rotateX(-0.6 - Math.random() * 0.4); L.rotateY((i / 7) * Math.PI * 2); L.translate(0, 2.1, 0);
      if (Math.random() < 0.35) { // torn/brown old leaf
        L.rotateZ(0.0);
      }
      L.computeVertexNormals(); leaves.push(L.toNonIndexed());
    }
    const crown = mergeGeometries(leaves)!;
    // kept ≥ 3 m clear of the shop's side walls so the 2 m leaves never reach through them
    const spots: [number, number][] = [[-8.8, -4.4], [-8.6, 0.5], [8.6, -4.6], [8.8, 0.2], [-12, -3], [-10.5, -4.5], [11, -4], [-5, 19], [-2.5, 20], [10.5, 19.5], [18, -10], [-20, -10], [26, 25], [-26, 22], [-38, -2], [36, -2], [3, -12], [-4, -12]];
    const mats: THREE.Matrix4[] = [];
    for (const [x, z] of spots) {
      if (!this.ok(x, z) || Math.random() > density + 0.2) continue;
      for (let j = 0; j < 2; j++) {
        const px = x + (Math.random() - 0.5) * 1.4, pz = z + (Math.random() - 0.5) * 1.4;
        mats.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(1, 0.8 + Math.random() * 0.5, 1)));
      }
      this.col.add(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
    }
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x7c8f45, roughness: 0.8 });
    this.instanced(stem, stemMat, mats);
    this.instanced(crown, this.m.banana, mats, true, true);
  }

  private rubber(density: number) {
    const trunk = new THREE.CylinderGeometry(0.1, 0.14, 6, 6); trunk.translate(0, 3, 0);
    const canopyParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) { const s = new THREE.IcosahedronGeometry(1.4 + Math.random() * 0.5, 0); s.scale(1, 0.75, 1); s.translate((Math.random() - 0.5) * 1.6, 6.2 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6); canopyParts.push(s); }
    const canopy = mergeGeometries(canopyParts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
    canopy.computeVertexNormals();
    const mats: THREE.Matrix4[] = [];
    // plantation rows behind the houses (tapping cups would be nice at close range — far enough not to need)
    for (let x = -40; x <= 40; x += 3.6) for (let z = -22; z >= -42; z -= 3.6) {
      if (Math.random() > density) continue;
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, 0, z + (Math.random() - 0.5) * 0.6), new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.08, Math.random() * 6, 0)), new THREE.Vector3(1, 0.85 + Math.random() * 0.3, 1)));
    }
    const bark = new THREE.MeshStandardMaterial({ color: 0x8c8a80, roughness: 0.9 });
    this.instanced(trunk, bark, mats);
    this.instanced(canopy, this.m.leafDark, mats);
  }

  /** A leafy clump: several lumpy, finely-faceted lobes merged together (reads as foliage, not a gem). */
  private bushGeometry(seed: number): THREE.BufferGeometry {
    let st = seed * 9301 + 49297; const rnd = () => ((st = (st * 9301 + 49297) % 233280) / 233280);
    const lobes: THREE.BufferGeometry[] = [];
    const n = 6 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const r = 0.26 + rnd() * 0.2;
      const g = new THREE.IcosahedronGeometry(r, 1);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        // deterministic per-position wobble so shared vertices stay welded
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        const w = 1 + 0.18 * Math.sin(x * 17.1 + y * 11.3 + z * 13.7 + seed);
        p.setXYZ(k, x * w, y * w * 0.85, z * w);
      }
      const a = (i / n) * Math.PI * 2 + rnd() * 0.6; const d = i === 0 ? 0 : 0.22 + rnd() * 0.22;
      g.translate(Math.cos(a) * d, r * 0.75 + (i === 0 ? 0.18 : rnd() * 0.15), Math.sin(a) * d);
      lobes.push(g.index ? g.toNonIndexed() : g);
    }
    const geo = mergeGeometries(lobes)!;
    geo.computeVertexNormals();
    return geo;
  }

  private bushes(density: number) {
    const geos = [this.bushGeometry(1), this.bushGeometry(2), this.bushGeometry(3)];
    const buckets: THREE.Matrix4[][] = [[], [], [], [], [], []]; // 3 shapes × 2 greens
    // keep the low posters on the compound wall across the road readable
    const posterGaps: [number, number][] = [[-12, -9.4], [2.8, 4.2], [10.1, 13.9]];
    const n = Math.round(260 * density);
    for (let i = 0; i < n; i++) {
      let x: number, z: number;
      const r = Math.random();
      const wall = r < 0.35;
      if (wall) { x = (Math.random() - 0.5) * 110; z = 15 + Math.random() * 0.6; }             // along far compound walls
      else if (r < 0.55) { x = (Math.random() - 0.5) * 110; z = 4.6 + Math.random() * 0.4; }  // near verge
      else { x = (Math.random() - 0.5) * 110; z = (Math.random() < 0.5 ? -6 - Math.random() * 16 : 17 + Math.random() * 18); }
      if (!this.ok(x, z) && !(z > 14.4 && z < 16)) continue;
      if (z > 4.4 && z < 5.2 && x > -18 && x < 18) continue;
      if (wall && posterGaps.some(([a, b]) => x > a && x < b)) continue;
      const s = wall ? 0.7 + Math.random() * 0.5 : 0.8 + Math.random() * 0.9;
      const mm = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(s, s * (0.75 + Math.random() * 0.35), s));
      buckets[Math.floor(Math.random() * 6)].push(mm);
    }
    buckets.forEach((b, i) => { if (b.length) this.instanced(geos[i % 3], i < 3 ? this.m.leafDark : this.m.leafLight, b); });
  }

  private treeLine(density: number) {
    // dense green belt at the edge of the playable area, fades into fog
    const geo = new THREE.IcosahedronGeometry(3, 0);
    const mats: THREE.Matrix4[] = [];
    for (let i = 0; i < Math.round(160 * density); i++) {
      const a = Math.random() * Math.PI * 2; const r = 55 + Math.random() * 30;
      const x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r * 0.9;
      const s = 1 + Math.random() * 1.8;
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 2 + s * 1.5, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.3, s)));
    }
    this.instanced(geo, this.m.leafDark, mats, false);
  }

  update(time: number, wind: number) {
    // gentle frond sway (cheap: rotate a few instances' matrices)
    const q = new THREE.Quaternion(); const e = new THREE.Euler(); const p = new THREE.Vector3(); const s = new THREE.Vector3(); const r = new THREE.Quaternion();
    for (const sw of this.sway) {
      for (let i = 0; i < sw.base.length; i++) {
        sw.base[i].decompose(p, r, s);
        e.set(Math.sin(time * 0.9 + sw.phase[i]) * 0.012 * wind, 0, Math.cos(time * 0.7 + sw.phase[i]) * 0.012 * wind);
        q.setFromEuler(e).premultiply(r);
        const mm = new THREE.Matrix4().compose(p, q, s);
        sw.mesh.setMatrixAt(i, mm);
      }
      sw.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

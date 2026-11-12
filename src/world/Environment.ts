import * as THREE from 'three';
import { Mats } from './Materials';
import { box, cyl, plane, tiledBox } from './Build';
import { Collision } from '../core/Collision';
import { BUS_STOP, JUNCTION_X, ROAD, V } from './Layout';
import { textBoard, ML_FONT, makeCanvas, canvasToTexture, weather as weatherCanvas } from './Textures';
import { Weather } from './Weather';

/** Swap a material's picture for a custom image file, if that file exists. */
export function customImage(path: string, mat: THREE.MeshStandardMaterial) {
  void fetch(path).then((r) => (r.ok ? r.blob() : null)).then((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    new THREE.TextureLoader().load(url, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; mat.map = tex; mat.needsUpdate = true; URL.revokeObjectURL(url); });
  }).catch(() => {});
}

/**
 * The little neighbourhood around the shop: road, drains, junction, houses with
 * laterite compound walls, electric poles & wires, bus stop, shrine, posters, hills.
 */
export class Environment {
  root = new THREE.Group();          // static stuff (batched later)
  dynamic = new THREE.Group();       // things that must stay separate
  lights: { streetLight: THREE.PointLight; shrineLamp: THREE.PointLight; streetBulbMat: THREE.MeshStandardMaterial; shrineFlame: THREE.MeshStandardMaterial; poleLights: THREE.PointLight[]; poolMat: THREE.MeshBasicMaterial };
  houseWindows: THREE.MeshStandardMaterial;

  constructor(private m: Mats, private col: Collision, weather: Weather) {
    this.houseWindows = new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: 0xffb050, emissiveIntensity: 0, roughness: 0.6 });
    this.ground(weather);
    this.road(weather);
    this.drains();
    this.houses();
    this.junction();
    this.busStop();
    this.poles();
    this.posters();
    this.hills();
    const streetBulbMat = m.emissiveBulb.clone();
    const streetLight = new THREE.PointLight(0xffd29a, 0, 22, 1.6);
    streetLight.position.set(JUNCTION_X + 2.4, 6.6, 6.5);
    this.dynamic.add(streetLight);
    // a lamp on every pole: the bulb glows at night, and a soft pool of light sits on the road below.
    // Only the junction and the two poles by the shop cast real light (cheap on phones).
    const poolTex = (() => { const [c, g] = makeCanvas(128, 128); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,0.9)'); gr.addColorStop(0.45, 'rgba(255,200,130,0.35)'); gr.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return canvasToTexture(c); })();
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
    const poleLights: THREE.PointLight[] = [];
    for (const lp of this.lampHeads) {
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.05, 10), streetBulbMat); bulb.position.copy(lp).add(V(0, -0.1, 0)); bulb.userData.keep = true; this.dynamic.add(bulb);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(lp.x, 0.03, lp.z + 0.4); pool.userData.keep = true; this.dynamic.add(pool);
      if (Math.abs(lp.x) < 12) { const l = new THREE.PointLight(0xffd29a, 0, 18, 1.7); l.position.copy(lp).add(V(0, -0.3, 0)); this.dynamic.add(l); poleLights.push(l); }
      if (Math.abs(lp.x - (JUNCTION_X + 2.4)) < 0.2) streetLight.position.copy(lp).add(V(0, -0.3, 0));
    }
    const shrineFlame = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff9a20, emissiveIntensity: 1.5 });
    const shrineLamp = new THREE.PointLight(0xff9a40, 0, 6, 2);
    shrineLamp.position.set(JUNCTION_X - 4.2, 1.2, 4.6);
    this.dynamic.add(shrineLamp);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), shrineFlame); flame.position.set(JUNCTION_X - 4.2, 1.05, 4.75); flame.userData.keep = true; this.dynamic.add(flame);
    this.lights = { streetLight, shrineLamp, streetBulbMat, shrineFlame, poleLights, poolMat };
  }

  private ground(weather: Weather) {
    const soil = this.m.soil;
    const g = plane(220, 220, soil, 0, 0, 0, this.root); g.rotation.x = -Math.PI / 2; g.castShadow = false;
    (soil.map as THREE.Texture).repeat.set(40, 40); (soil.normalMap as THREE.Texture).repeat.set(40, 40);
    weather.registerWet(soil, 0.6);
    // grass patches
    const grassMat = this.m.grass;
    const rng = (a: number, b: number) => a + Math.random() * (b - a);
    for (let i = 0; i < 110; i++) {
      const x = rng(-60, 60), z = rng(-45, 50);
      if (z > 5 && z < 15) continue;
      if (Math.abs(x) < 8 && z > -6 && z < 8) continue;
      const p = new THREE.Mesh(new THREE.CircleGeometry(rng(1.5, 5), 7), grassMat);
      p.rotation.x = -Math.PI / 2; p.position.set(x, 0.01 + Math.random() * 0.005, z); p.scale.y = rng(0.5, 1); p.receiveShadow = true;
      this.root.add(p);
    }
  }

  private road(weather: Weather) {
    const m = this.m;
    (m.asphalt.map as THREE.Texture).repeat.set(24, 1.2); (m.asphalt.normalMap as THREE.Texture).repeat.set(24, 1.2);
    const r = plane(130, ROAD.farEdge - ROAD.nearEdge, m.asphalt, 0, 0.02, (ROAD.nearEdge + ROAD.farEdge) / 2, this.root); r.rotation.x = -Math.PI / 2;
    weather.registerWet(m.asphalt, 1);
    // side road at the junction (going north)
    const sideMat = m.asphalt.clone(); (sideMat.map as THREE.Texture) = (m.asphalt.map as THREE.Texture).clone(); (sideMat.map as THREE.Texture).repeat.set(1, 12); (sideMat.map as THREE.Texture).needsUpdate = true;
    sideMat.normalMap = null;
    const sr = plane(5, 70, sideMat, JUNCTION_X, 0.021, ROAD.farEdge + 35, this.root); sr.rotation.x = -Math.PI / 2;
    weather.registerWet(sideMat, 1);
    // faded centre line (dashes) & tar patches
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c4, roughness: 0.9, transparent: true, opacity: 0.55 });
    for (let x = -64; x < 64; x += 4) {
      if (Math.abs(x - JUNCTION_X) < 4) continue;
      const d = plane(2, 0.12, lineMat, x, 0.025, (ROAD.nearEdge + ROAD.farEdge) / 2, this.root); d.rotation.x = -Math.PI / 2;
    }
    const patch = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.85 });
    weather.registerWet(patch, 1);
    for (let i = 0; i < 14; i++) {
      const p = plane(0.8 + Math.random() * 2.5, 0.6 + Math.random() * 1.6, patch, -50 + Math.random() * 100, 0.023, 7.5 + Math.random() * 5, this.root);
      p.rotation.x = -Math.PI / 2; p.rotation.z = (Math.random() - 0.5) * 0.4;
    }
    // puddles in road dips and on the verandah edge
    const pudMat = () => new THREE.MeshStandardMaterial({ color: 0x5d6670, roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0, envMapIntensity: 1.8, depthWrite: false });
    const puddles: [number, number, number, number][] = [[-3, 7.5, 1.6, 0.8], [6.5, 8.1, 2.2, 1], [-12, 12.4, 2.5, 0.9], [17, 7.4, 1.4, 0.7], [JUNCTION_X, 16, 1.8, 1.1], [0.8, 6.1, 1.2, 0.3], [-19, 7.6, 1.6, 0.6], [11, 12.6, 1.9, 0.7]];
    for (const [x, z, w, d] of puddles) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(1, 16), pudMat());
      p.geometry.scale(w, d, 1);
      p.rotation.x = -Math.PI / 2; p.position.set(x, 0.035, z); p.userData.keep = true; p.renderOrder = 1;
      this.dynamic.add(p); weather.registerPuddle(p);
    }
  }

  private drains() {
    const m = this.m;
    const mk = (z0: number, z1: number, minX: number, maxX: number, skip?: [number, number][]) => {
      const len = maxX - minX, cx = (minX + maxX) / 2;
      box(len, 0.35, 0.12, m.cement, cx, 0.0, z0, this.root);
      box(len, 0.35, 0.12, m.cement, cx, 0.0, z1, this.root);
      const w = plane(len, z1 - z0, m.drainWater, cx, -0.12, (z0 + z1) / 2, this.root); w.rotation.x = -Math.PI / 2;
      // slabs over the drain at given spans
      for (const [a, b] of skip ?? []) {
        for (let x = a; x < b; x += 0.9) box(0.86, 0.08, z1 - z0 + 0.25, m.cement, x + 0.45, 0.04, (z0 + z1) / 2, this.root);
      }
    };
    mk(6.2, 6.85, -60, JUNCTION_X - 2.6, []);
    mk(6.2, 6.85, JUNCTION_X + 2.6, 60, [[-6.3, 6.3], [12, 16.2]]);
    mk(13.2, 13.85, -60, JUNCTION_X - 2.6, []);
    mk(13.2, 13.85, JUNCTION_X + 2.6, 60, [[2, 4.7]]);
    // side road culvert slabs
    for (let x = JUNCTION_X - 2.5; x < JUNCTION_X + 2.5; x += 0.9) box(0.86, 0.08, 0.9, m.cement, x + 0.45, 0.04, 6.52, this.root);
  }

  private house(x: number, z: number, rotY: number, wall: THREE.Material, w: number, d: number, opts: { gateText?: string; adText?: string } = {}) {
    const m = this.m;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    box(w + 0.4, 0.45, d + 0.4, m.cement, 0, 0.22, 0, g);
    tiledBox(w, 2.9, d, wall, 3, 0, 0.45 + 1.45, 0, g);
    // hip roof (Kerala tiled)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), m.roofTile);
    roof.rotation.y = Math.PI / 4; roof.scale.set((w + 1.6) * 0.72, 1.9, (d + 1.6) * 0.72); roof.position.y = 3.35 + 0.95;
    roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
    // sit-out with pillars facing +z (local)
    box(w * 0.55, 0.12, 1.6, m.roofTileDark, -w * 0.15, 3.25, d / 2 + 0.75, g);
    cyl(0.12, 0.12, 2.8, m.plasterWhite, -w * 0.4, 1.85, d / 2 + 1.4, g, 8);
    cyl(0.12, 0.12, 2.8, m.plasterWhite, w * 0.1, 1.85, d / 2 + 1.4, g, 8);
    box(w * 0.55, 0.3, 1.7, m.cement, -w * 0.15, 0.3, d / 2 + 0.8, g);
    // door & windows
    box(0.95, 2.0, 0.08, m.darkWood, -w * 0.15, 1.45, d / 2 + 0.01, g);
    const win = this.houseWindows;
    for (const wx of [-w * 0.38, w * 0.22]) {
      box(0.9, 0.95, 0.06, win, wx, 1.75, d / 2 + 0.02, g);
      for (let b = -0.3; b <= 0.31; b += 0.15) box(0.03, 0.95, 0.08, m.darkWood, wx + b, 1.75, d / 2 + 0.04, g);
    }
    box(0.8, 0.8, 0.06, win, -w / 2 - 0.02, 1.75, 0, g, Math.PI / 2);
    this.root.add(g);
    // collider (world)
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const hx = Math.abs(c) * (w / 2 + 0.3) + Math.abs(s) * (d / 2 + 0.3), hz = Math.abs(s) * (w / 2 + 0.3) + Math.abs(c) * (d / 2 + 0.3);
    this.col.add(x - hx, z - hz, x + hx, z + hz);
    return g;
  }

  /** Laterite compound wall from a to b (axis-aligned), with an optional gate gap. */
  private wall(x0: number, z0: number, x1: number, z1: number, gate?: [number, number], h = 1.35) {
    const segs: [number, number][] = [];
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a = alongX ? Math.min(x0, x1) : Math.min(z0, z1), b = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    if (gate) { segs.push([a, gate[0]], [gate[1], b]); } else segs.push([a, b]);
    for (const [s, e] of segs) {
      if (e - s < 0.1) continue;
      const len = e - s, mid = (s + e) / 2;
      if (alongX) {
        tiledBox(len, h, 0.3, this.m.laterite, 1.2, mid, h / 2, z0, this.root);
        box(len, 0.06, 0.36, this.m.cement, mid, h + 0.03, z0, this.root);
        this.col.add(s, z0 - 0.2, e, z0 + 0.2);
      } else {
        tiledBox(0.3, h, len, this.m.laterite, 1.2, x0, h / 2, mid, this.root);
        box(0.36, 0.06, len, this.m.cement, x0, h + 0.03, mid, this.root);
        this.col.add(x0 - 0.2, s, x0 + 0.2, e);
      }
    }
    if (gate) {
      const gm = new THREE.MeshStandardMaterial({ color: 0x2f4a6a, metalness: 0.5, roughness: 0.6 });
      const gw = gate[1] - gate[0];
      for (const [px] of [[gate[0]], [gate[1]]]) {
        if (alongX) tiledBox(0.45, h + 0.4, 0.45, this.m.plasterWhite, 1, px, (h + 0.4) / 2, z0, this.root);
        else tiledBox(0.45, h + 0.4, 0.45, this.m.plasterWhite, 1, x0, (h + 0.4) / 2, px, this.root);
      }
      // half-open iron gate leaf
      const leaf = new THREE.Group();
      for (let i = 0; i <= 6; i++) box(0.04, 1.1, 0.04, gm, (i / 6) * (gw * 0.48), 0.65, 0, leaf);
      box(gw * 0.48, 0.05, 0.05, gm, gw * 0.24, 0.15, 0, leaf); box(gw * 0.48, 0.05, 0.05, gm, gw * 0.24, 1.15, 0, leaf);
      if (alongX) { leaf.position.set(gate[0] + 0.1, 0, z0); leaf.rotation.y = -0.7; }
      else { leaf.position.set(x0, 0, gate[0] + 0.1); leaf.rotation.y = Math.PI / 2 - 0.7; }
      this.root.add(leaf);
    }
  }

  private houses() {
    const m = this.m;
    // across the road
    this.house(-7, 22, Math.PI, m.plasterBlue, 7, 6);
    this.wall(-14, 16.3, -1, 16.3, [-8.2, -5.6]);
    this.wall(-14, 16.3, -14, 30); this.wall(-1, 16.3, -1, 30);
    this.house(8, 23, Math.PI, m.plaster, 6.5, 6);
    this.wall(1, 16.3, 16, 16.3, [7, 9.6]);
    this.wall(16, 16.3, 16, 30);
    this.house(25, 21, Math.PI * 1.05, m.plasterGreen, 6, 5.5);
    this.wall(18, 16.3, 34, 16.3, [24, 26.4]);
    this.house(-36, 21, Math.PI * 0.95, m.plasterPink, 6, 5);
    this.wall(-44, 16.3, -29, 16.3, [-37, -34.6]);
    // behind the shop
    this.house(-15, -12, 0, m.plasterWhite, 7, 6);
    this.wall(-21, -6.5, -9, -6.5, [-16.5, -14]);
    this.house(14, -13, -0.1, m.plasterPink, 6.5, 5.5);
    this.wall(8, -7, 21, -7, [13, 15.5]);
    this.house(32, -10, 0.15, m.plasterBlue, 6, 5);
    this.house(-34, -9, 0.1, m.plaster, 6.5, 5.5);
    this.wall(-40, -3.5, -27, -3.5, [-35, -32.6]);
    // a half-built house (grey blocks, rods sticking out) – an everyday Kerala sight
    const hb = new THREE.Group(); hb.position.set(40, 0, 22);
    tiledBox(6, 2.2, 0.25, m.cement, 1, 0, 1.1, -2.5, hb); tiledBox(0.25, 2.2, 5, m.cement, 1, -3, 1.1, 0, hb); tiledBox(0.25, 1.4, 5, m.cement, 1, 3, 0.7, 0, hb);
    for (let i = 0; i < 6; i++) box(0.03, 1, 0.03, m.black, -3 + (i % 3) * 3, 2.7, -2.5 + Math.floor(i / 3) * 5, hb);
    this.root.add(hb);
  }

  private junction() {
    const m = this.m;
    // small roadside shrine (cement niche with tiled top, oil lamp)
    const s = new THREE.Group(); s.position.set(JUNCTION_X - 4.2, 0, 4.4);
    box(1.4, 0.6, 1.2, m.plasterWhite, 0, 0.3, 0, s);
    box(1.1, 1.0, 0.9, m.plasterWhite, 0, 1.1, -0.1, s);
    box(0.6, 0.6, 0.1, m.black, 0, 1.15, 0.36, s);
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.6, 4), m.roofTile); r.rotation.y = Math.PI / 4; r.position.y = 1.9; s.add(r);
    cyl(0.04, 0.07, 0.35, m.brass, 0, 0.78, 0.35, s, 8);
    // marigold garlands
    const mg = new THREE.MeshStandardMaterial({ color: 0xf2a020, roughness: 0.8 });
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), mg); b.position.set(-0.3 + i * 0.075, 1.55 - Math.sin((i / 8) * Math.PI) * 0.15, 0.37); s.add(b); }
    this.root.add(s); this.col.add(JUNCTION_X - 5, 3.7, JUNCTION_X - 3.4, 5.1);
    // milestone
    const ms = new THREE.Group(); ms.position.set(JUNCTION_X + 3.4, 0, 6.0);
    box(0.4, 0.55, 0.18, m.plasterWhite, 0, 0.27, 0, ms);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 10, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd8b020 })); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2; top.position.y = 0.55; ms.add(top);
    const mt = textBoard({ w: 128, h: 128, bg: '#efefe6', lines: [{ text: 'കോട്ടയം', size: 22, color: '#222', y: 40 }, { text: '18', size: 40, color: '#222', y: 85, bold: true }], weather: 0.5 });
    const mp = plane(0.38, 0.38, new THREE.MeshStandardMaterial({ map: mt }), 0, 0.35, 0.095, ms); void mp;
    this.root.add(ms);
    // direction board at the junction
    const sign = textBoard({ w: 512, h: 160, bg: '#1f5a2a', border: '#e8e8e0', lines: [{ text: '← പള്ളിക്കവല  2 കി.മീ', size: 44, color: '#fff', y: 55 }, { text: 'കോളേജ് റോഡ് →', size: 40, color: '#fff', y: 115 }], weather: 0.5 });
    const sg = new THREE.Group(); sg.position.set(JUNCTION_X + 3.2, 0, 14.6);
    cyl(0.04, 0.04, 2.6, m.steel, -0.7, 1.3, 0, sg, 6); cyl(0.04, 0.04, 2.6, m.steel, 0.7, 1.3, 0, sg, 6);
    // board bolted to the road-facing side of the posts (posts behind it, not through it); back is plain metal
    const sp = plane(1.9, 0.6, new THREE.MeshStandardMaterial({ map: sign }), 0, 2.35, -0.066, sg); sp.rotation.y = Math.PI; void sp;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.02), new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.6, metalness: 0.5 }));
    back.position.set(0, 2.35, -0.054); back.castShadow = true; sg.add(back);
    this.root.add(sg);
  }

  private busStop() {
    const m = this.m;
    const g = new THREE.Group(); g.position.copy(BUS_STOP);
    box(4.2, 0.25, 1.8, m.cement, 0, 0.12, 0, g);
    tiledBox(4.2, 2.4, 0.15, m.plasterWhite, 2, 0, 1.4, -0.85, g);
    box(0.15, 2.4, 1.6, m.plasterWhite, -2.0, 1.4, 0, g); box(0.15, 2.4, 1.6, m.plasterWhite, 2.0, 1.4, 0, g);
    const roof = box(4.8, 0.08, 2.4, m.tin, 0, 2.65, 0.2, g); roof.rotation.x = -0.08;
    box(3.4, 0.08, 0.4, m.counterWood, 0, 0.55, -0.55, g);
    box(0.1, 0.45, 0.3, m.cement, -1.4, 0.35, -0.55, g); box(0.1, 0.45, 0.3, m.cement, 1.4, 0.35, -0.55, g);
    const t = textBoard({ w: 512, h: 128, bg: '#f4e8c8', border: '#1d3c6e', lines: [{ text: 'ബസ് സ്റ്റോപ്പ്', size: 60, color: '#1d3c6e', y: 66, bold: true }], weather: 0.7 });
    const signMat = new THREE.MeshStandardMaterial({ map: t });
    plane(1.8, 0.45, signMat, 0, 2.25, -0.75, g);
    // painted ad inside the shelter
    const ad = textBoard({ w: 512, h: 256, bg: '#2a8c8c', lines: [{ text: 'പൊന്നോണം ചിട്ടി', size: 56, color: '#fff7c0', y: 80, bold: true }, { text: 'വിശ്വസ്തതയുടെ 40 വർഷം', size: 34, color: '#fff', y: 160 }, { text: '☎ 0481 2 3XXXX', size: 30, color: '#fff', y: 215, font: 'sans-serif' }], weather: 0.9 });
    const adMat = new THREE.MeshStandardMaterial({ map: ad });
    plane(2.6, 1.2, adMat, 0, 1.42, -0.76, g);
    // custom images, if dropped into public/assets/posters/: busstop-ad.png (13:6, e.g. 2000×923), busstop-sign.png (4:1, e.g. 1024×256)
    customImage('assets/posters/busstop-ad.png', adMat);
    customImage('assets/posters/busstop-sign.png', signMat);
    this.root.add(g);
    this.col.add(BUS_STOP.x - 2.15, BUS_STOP.z - 0.95, BUS_STOP.x + 2.15, BUS_STOP.z - 0.7);
    this.col.add(BUS_STOP.x - 2.1, BUS_STOP.z - 0.95, BUS_STOP.x - 1.9, BUS_STOP.z + 0.8);
    this.col.add(BUS_STOP.x + 1.9, BUS_STOP.z - 0.95, BUS_STOP.x + 2.1, BUS_STOP.z + 0.8);
  }

  private lampHeads: THREE.Vector3[] = [];
  private poles() {
    const m = this.m;
    const xs = [-52, -37, JUNCTION_X + 2.4, -8, 8, 23, 38, 53];
    const tops: THREE.Vector3[] = [];
    for (const x of xs) {
      const z = 6.0;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 8, 0.22), m.cement); p.geometry.translate(0, 4, 0);
      p.scale.set(1, 1, 1); p.position.set(x, 0, z); p.castShadow = true; this.root.add(p);
      box(1.6, 0.1, 0.1, m.black, x, 7.4, z, this.root);
      for (const dx of [-0.65, 0, 0.65]) cyl(0.04, 0.05, 0.12, m.white, x + dx, 7.5, z, this.root, 6);
      tops.push(V(x, 7.55, z));
      this.col.add(x - 0.15, z - 0.15, x + 0.15, z + 0.15);
      // street lamp: a curved steel arm reaching out over the road, with a flat lamp head
      const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(x, 6.2, z + 0.12), V(x, 7.0, z + 0.4), V(x, 6.85, z + 1.5)), 10, 0.035, 6), m.steel);
      arm.castShadow = true; this.root.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.55), m.steel); head.position.set(x, 6.82, z + 1.62); head.rotation.x = 0.12; this.root.add(head);
      this.lampHeads.push(V(x, 6.82, z + 1.62));
    }
    // sagging wires between poles
    for (const off of [-0.65, 0, 0.65]) {
      for (let i = 0; i < tops.length - 1; i++) {
        const a = tops[i].clone().add(V(off, 0, 0)), b = tops[i + 1].clone().add(V(off, 0, 0));
        this.root.add(this.catenary(a, b, 0.55));
      }
    }
    // service wire to the shop and to a house
    this.root.add(this.catenary(V(8, 7.3, 6), V(5.4, 3.2, 3.6), 0.4));
    this.root.add(this.catenary(V(-8, 7.3, 6), V(-6.5, 3.9, 17.8), 0.6));
    this.root.add(this.catenary(V(23, 7.3, 6), V(25, 3.8, 18.3), 0.6));
  }
  private catenary(a: THREE.Vector3, b: THREE.Vector3, sag: number): THREE.Line {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.m.wire);
    l.userData.keep = true;
    return l;
  }

  private posters() {
    const poster = (w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, fade = 0.8) => {
      const [c, g] = makeCanvas(256, Math.round((256 * h) / w));
      draw(g, c.width, c.height); weatherCanvas(g, c.width, c.height, fade);
      // sun-bleach
      g.fillStyle = 'rgba(255,245,220,0.25)'; g.fillRect(0, 0, c.width, c.height);
      return new THREE.MeshStandardMaterial({ map: canvasToTexture(c), roughness: 0.9 });
    };
    // Fictional political poster (no real parties)
    const pol = poster(1, 1.4, (g, W, H) => {
      g.fillStyle = '#c8392b'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.font = `700 30px ${ML_FONT}`; g.textAlign = 'center';
      g.fillText('ജനകീയ മുന്നണി', W / 2, 40);
      g.fillStyle = '#f7d046'; g.beginPath(); g.arc(W / 2, H / 2 - 10, 55, 0, 7); g.fill();
      g.fillStyle = '#c8392b'; g.fillRect(W / 2 - 8, H / 2 - 50, 16, 70); g.beginPath(); g.ellipse(W / 2, H / 2 - 60, 14, 22, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = `400 24px ${ML_FONT}`; g.fillText('വിളക്ക് ചിഹ്നത്തിൽ', W / 2, H - 70); g.font = `700 28px ${ML_FONT}`; g.fillText('വോട്ട് ചെയ്യുക', W / 2, H - 35);
    });
    const pol2 = poster(1, 1.4, (g, W, H) => {
      g.fillStyle = '#1e6b3a'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.font = `700 30px ${ML_FONT}`; g.textAlign = 'center';
      g.fillText('ഐക്യ വേദി', W / 2, 40);
      g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(W / 2, H / 2, 50, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(W / 2 - 40, H / 2 + 60); g.lineTo(W / 2 + 40, H / 2 - 60); g.stroke();
      g.font = `400 22px ${ML_FONT}`; g.fillText('റോഡ് നന്നാക്കും, ഉറപ്പ്!', W / 2, H - 40);
    });
    const movie = poster(1, 1.4, (g, W, H) => {
      const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#2b3a67'); grd.addColorStop(1, '#0c1222'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(180,200,255,0.4)'; for (let i = 0; i < 80; i++) g.fillRect(Math.random() * W, Math.random() * H, 1, 8);
      g.fillStyle = '#f4d35e'; g.font = `700 44px ${ML_FONT}`; g.textAlign = 'center'; g.fillText('മഴത്തുള്ളി', W / 2, H * 0.62);
      g.fillStyle = '#fff'; g.font = `400 20px ${ML_FONT}`; g.fillText('ഇന്നു മുതൽ തിയേറ്ററുകളിൽ', W / 2, H * 0.72);
    }, 1);
    const soap = poster(2.6, 1.1, (g, W, H) => {
      g.fillStyle = '#f0c419'; g.fillRect(0, 0, W, H); g.fillStyle = '#c0392b'; g.font = `700 46px ${ML_FONT}`; g.textAlign = 'center';
      g.fillText('സൂര്യ സോപ്പ്', W / 2, H * 0.48); g.fillStyle = '#333'; g.font = `400 18px ${ML_FONT}`; g.fillText('വെണ്മയുടെ രഹസ്യം', W / 2, H * 0.8);
    }, 1);
    const add = (mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, ry: number) => {
      const p = plane(w, h, mat, x, y, z, this.root); p.rotation.y = ry;
    };
    add(pol, 0.5, 0.7, -8, 2.2, 6.12, 0); add(pol, 0.5, 0.7, 8, 2.0, 6.12, 0); add(pol2, 0.5, 0.7, 23, 2.1, 6.12, 0);
    add(pol, 0.6, 0.84, -11, 0.85, 16.12, Math.PI); add(pol2, 0.6, 0.84, -10.2, 0.8, 16.12, Math.PI); add(movie, 0.6, 0.84, 3.5, 0.8, 16.12, Math.PI);
    add(soap, 3.2, 1.1, 12, 0.7, 16.12, Math.PI); add(movie, 0.6, 0.84, BUS_STOP.x + 2.09, 1.5, BUS_STOP.z, Math.PI / 2);
  }

  private hills() {
    const m = this.m;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
      const rr = 150 + Math.random() * 60;
      const h = 25 + Math.random() * 40;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(40 + Math.random() * 40, h, 6 + ((Math.random() * 3) | 0), 2), i % 2 ? m.hill : m.hillFar);
      hill.position.set(Math.cos(a) * rr, h / 2 - 4, Math.sin(a) * rr);
      hill.rotation.y = Math.random() * 3; hill.castShadow = false; hill.receiveShadow = false; hill.userData.noShadow = true;
      this.root.add(hill);
    }
  }
}

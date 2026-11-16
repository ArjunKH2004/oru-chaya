import * as THREE from 'three';
import { customImage } from './Environment';
import { Mats } from './Materials';
import { box, cyl, plane, tiledBox } from './Build';
import { Collision } from '../core/Collision';
import { Assets } from './Assets';
import { SEATS, SHOP, SPOTS, V } from './Layout';
import { bananaGeometry } from './bananaMesh';
import { handwrittenBoard, ML_FONT, makeCanvas, canvasToTexture, textBoard, weather as weatherCanvas } from './Textures';
import { SNACK_ORDER, SnackId, SNACKS } from '../data/foods';
import { tumbler } from '../gameplay/Items';

export interface TrayAnchor { id: SnackId; center: THREE.Vector3; slots: THREE.Vector3[]; hitbox: THREE.Mesh }

/**
 * The chaayakada: palm-leaf (ഓല) walls and thatch, corrugated-sheet awning, wooden
 * counter, glass snack cabinet, stove & kettle, vintage radio and all the clutter.
 */
export class Chaayakada {
  root = new THREE.Group();     // static, batched
  dyn = new THREE.Group();      // animated / interactive (not batched)
  hit = new THREE.MeshBasicMaterial({ visible: false });
  shutters: THREE.Mesh[] = [];
  shutterOpen = 0;              // 0 closed, 1 open
  fanBlades!: THREE.Object3D;
  fanModel!: THREE.Object3D;
  tubeMat!: THREE.MeshStandardMaterial;
  bulbMat!: THREE.MeshStandardMaterial;
  tubeLights: THREE.PointLight[] = [];
  bulbLight!: THREE.PointLight;
  clockHands: { h: THREE.Object3D; m: THREE.Object3D } = { h: new THREE.Object3D(), m: new THREE.Object3D() };
  radio!: { group: THREE.Group; needle: THREE.Mesh; dialMat: THREE.MeshStandardMaterial; knob: THREE.Mesh; hitbox: THREE.Mesh };
  kettle!: THREE.Group; kettleHome = new THREE.Vector3(); kettleSpout!: THREE.Object3D;
  milkPan!: THREE.Group;
  flames: THREE.Mesh[] = [];
  trays: TrayAnchor[] = [];
  glassTray!: { center: THREE.Vector3; slots: THREE.Vector3[]; hitbox: THREE.Mesh };
  crate!: { lid: THREE.Object3D; hitbox: THREE.Mesh };
  tins!: THREE.Mesh;
  pourPlate!: THREE.Mesh;
  waterJug!: THREE.Object3D;
  basin!: THREE.Mesh;
  newspaper!: THREE.Group;
  switches!: { light: THREE.Mesh; fan: THREE.Mesh; lightLever: THREE.Mesh; fanLever: THREE.Mesh };
  cashTin!: THREE.Mesh;
  counterTop!: THREE.Mesh;
  stainMat!: THREE.MeshStandardMaterial;
  stains: THREE.Mesh[] = [];
  creditMat!: THREE.MeshStandardMaterial;
  story: { id: string; obj: THREE.Object3D }[] = [];
  benchHit: { mesh: THREE.Mesh; seats: string[] }[] = [];
  umbrellaHook = V(5.25, 1.4, 3.3);
  shutterHit!: THREE.Mesh;

  constructor(private m: Mats, private col: Collision) {
    this.structure();
    this.roof();
    this.counter();
    this.backPlatform();
    this.cabinet();
    this.seating();
    this.wallDetails();
    this.lighting();
    this.signage();
    this.colliders();
  }

  private structure() {
    const m = this.m;
    // slab (shop floor + verandah)
    tiledBox(11.4, SHOP.floorY, SHOP.verandahZ - SHOP.backZ + 0.1, m.concrete, 3, 0, SHOP.floorY / 2, (SHOP.verandahZ + SHOP.backZ) / 2, this.root);
    // a step down at the verandah front
    box(11.4, 0.08, 0.35, m.cement, 0, 0.04, SHOP.verandahZ + 0.17, this.root);
    const H = 2.75;
    // back wall: laterite plinth + ola weave panels on a wooden frame
    tiledBox(11.4, 0.9, 0.25, m.laterite, 1.2, 0, 0.45 + SHOP.floorY, SHOP.backZ - 0.12, this.root);
    const olaBack = plane(11.2, H - 0.9, m.olaWall, 0, 0.9 + SHOP.floorY + (H - 0.9) / 2, SHOP.backZ - 0.05, this.root);
    (olaBack.material as THREE.MeshStandardMaterial).map!.repeat.set(5, 1);
    // side walls with small barred windows
    for (const sx of [-1, 1]) {
      const x = sx * (SHOP.maxX + 0.05);
      tiledBox(0.25, 0.9, 7.6, m.laterite, 1.2, x + sx * 0.07, 0.45 + SHOP.floorY, -0.25, this.root);
      const segs: [number, number][] = sx < 0 ? [[-4, 0.6], [2.6, 3.5]] : [[-4, 0.4], [2.2, 3.5]];
      for (const [a, b] of segs) {
        const p = plane(b - a, H - 0.9, m.olaWall, x, 0.9 + SHOP.floorY + (H - 0.9) / 2, (a + b) / 2, this.root);
        p.rotation.y = Math.PI / 2;
      }
      // window opening with wooden bars
      const [wa, wb] = sx < 0 ? [0.6, 2.6] : [0.4, 2.2];
      box(0.12, 0.08, wb - wa, m.wood, x, 1.05 + SHOP.floorY, (wa + wb) / 2, this.root);
      box(0.12, 0.08, wb - wa, m.wood, x, H + SHOP.floorY - 0.05, (wa + wb) / 2, this.root);
      for (let z = wa + 0.2; z < wb; z += 0.25) cyl(0.018, 0.018, H - 1.0, m.darkWood, x, 1.0 + SHOP.floorY + (H - 1.0) / 2, z, this.root, 5);
    }
    // wooden posts (areca/wood)
    const posts: [number, number, number][] = [[-5.6, -4.1, 3.0], [5.6, -4.1, 3.0], [-5.6, 3.5, 2.9], [5.6, 3.5, 2.9], [-2.8, 3.5, 2.9], [2.95, 3.5, 2.9],
      [-5.65, 5.55, 2.6], [-1.4, 5.55, 2.6], [2.55, 5.55, 2.6], [5.65, 5.55, 2.6]];
    for (const [x, z, h] of posts) cyl(0.07, 0.08, h, m.pole, x, h / 2 + SHOP.floorY, z, this.root, 7);
    // beams
    box(11.5, 0.14, 0.14, m.pole, 0, 2.85 + SHOP.floorY, 3.5, this.root);
    box(11.5, 0.12, 0.12, m.pole, 0, 2.5 + SHOP.floorY, 5.55, this.root);
    box(11.5, 0.14, 0.14, m.pole, 0, 2.85 + SHOP.floorY, -4.1, this.root);
    // rolling shutters (between the front posts) with a housing above
    const spans: [number, number][] = [[-5.55, -2.85], [-2.75, 2.9], [3.0, 5.55]];
    for (const [a, b] of spans) {
      const w = b - a;
      box(w, 0.22, 0.25, m.shutter, (a + b) / 2, 2.65 + SHOP.floorY, 3.62, this.root);
      const geo = new THREE.PlaneGeometry(w, 2.45); geo.translate(0, -2.45 / 2, 0);
      const mat = m.shutter.clone(); (mat.map as THREE.Texture) = (m.shutter.map as THREE.Texture).clone(); (mat.map as THREE.Texture).repeat.set(w / 2, 1); (mat.map as THREE.Texture).needsUpdate = true; mat.side = THREE.DoubleSide;
      const s = new THREE.Mesh(geo, mat); s.position.set((a + b) / 2, 2.6 + SHOP.floorY, 3.62); s.castShadow = true; s.userData.keep = true;
      this.dyn.add(s); this.shutters.push(s);
    }
    this.shutterHit = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 0.2), this.hit); this.shutterHit.position.set(0, 1.35, 3.6); this.dyn.add(this.shutterHit);
  }

  private roof() {
    const m = this.m;
    const ridgeY = 3.65 + SHOP.floorY, ridgeZ = -0.3, eaveY = 2.75 + SHOP.floorY;
    const slope = (z0: number, z1: number, y0: number, y1: number, mat: THREE.Material, thick: number, layers = 1) => {
      const len = Math.hypot(z1 - z0, y1 - y0); const ang = Math.atan2(y1 - y0, z1 - z0);
      for (let l = 0; l < layers; l++) {
        const b = box(12.2, thick, len + 0.2, mat, 0, (y0 + y1) / 2 + l * 0.06, (z0 + z1) / 2, this.root);
        b.rotation.x = -ang;
      }
    };
    // thatched palm-leaf roof (both slopes, layered)
    slope(ridgeZ, -4.6, ridgeY, eaveY - 0.15, m.olaRoof, 0.14, 2);
    slope(ridgeZ, 3.75, ridgeY, eaveY, m.olaRoof, 0.14, 2);
    // ridge cap
    const cap = cyl(0.16, 0.16, 12.3, m.olaRoof, 0, ridgeY + 0.14, ridgeZ, this.root, 6); cap.rotation.z = Math.PI / 2;
    // hanging thatch fringe at the eaves
    const fringe = new THREE.MeshStandardMaterial({ color: 0x6a5530, roughness: 1, side: THREE.DoubleSide });
    for (let x = -6.0; x < 6.0; x += 0.12) {
      const len = 0.18 + Math.random() * 0.22;
      const f = plane(0.1, len, fringe, x, eaveY - len / 2 - 0.02, 3.78, this.root); f.rotation.x = 0.15;
      const f2 = plane(0.1, len, fringe, x, eaveY - 0.15 - len / 2 - 0.02, -4.62, this.root); f2.rotation.x = -0.15;
    }
    // a few tin patches on the thatch (repairs)
    for (const [x, z] of [[-3.5, 1.6], [2.4, -2.2]]) {
      const t = box(1.2, 0.03, 1.4, m.tin, x, 0, z, this.root);
      const zz = z; const onFront = zz > ridgeZ;
      const tAng = onFront ? Math.atan2(eaveY - ridgeY, 3.75 - ridgeZ) : Math.atan2(eaveY - 0.15 - ridgeY, -4.6 - ridgeZ);
      const y = ridgeY + (zz - ridgeZ) * Math.tan(tAng) * (onFront ? 1 : 1) + 0.18;
      t.position.y = onFront ? ridgeY + (zz - ridgeZ) * ((eaveY - ridgeY) / (3.75 - ridgeZ)) + 0.18 : ridgeY + (zz - ridgeZ) * ((eaveY - 0.15 - ridgeY) / (-4.6 - ridgeZ)) + 0.18;
      t.rotation.x = onFront ? -Math.atan2(eaveY - ridgeY, 3.75 - ridgeZ) : -Math.atan2(eaveY - 0.15 - ridgeY, -4.6 - ridgeZ) + Math.PI;
      void y;
    }
    // gable triangles (ola)
    for (const sx of [-1, 1]) {
      const s = new THREE.Shape(); s.moveTo(-4.1, 0); s.lineTo(3.5, 0); s.lineTo(ridgeZ, ridgeY - 2.75 - SHOP.floorY); s.lineTo(-4.1, 0);
      const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 1.5);
      const tri = new THREE.Mesh(g, m.olaWall); tri.rotation.y = sx * Math.PI / 2; tri.position.set(sx * (SHOP.maxX + 0.05), 2.75 + SHOP.floorY, 0); tri.receiveShadow = true;
      this.root.add(tri);
    }
    // rafters (thin areca poles) visible from inside
    for (let x = -5.4; x <= 5.5; x += 0.9) {
      for (const [z0, z1, y0, y1] of [[ridgeZ, -4.4, ridgeY - 0.12, eaveY - 0.25], [ridgeZ, 3.6, ridgeY - 0.12, eaveY - 0.1]] as const) {
        const len = Math.hypot(z1 - z0, y1 - y0);
        const r = box(0.06, 0.06, len, m.pole, x, (y0 + y1) / 2, (z0 + z1) / 2, this.root);
        r.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      }
    }
    // tie beams across the shop
    for (const z of [-2.2, 1.6]) box(11.2, 0.09, 0.09, m.pole, 0, 2.95 + SHOP.floorY, z, this.root);
    const ridge = box(12, 0.1, 0.1, m.pole, 0, ridgeY - 0.1, ridgeZ, this.root); void ridge;
    // corrugated metal awning over the verandah
    const awn = box(12.4, 0.04, 2.5, m.tin, 0, 0, 4.65, this.root);
    awn.position.y = (eaveY - 0.05 + 2.55 + SHOP.floorY) / 2; awn.rotation.x = Math.atan2(eaveY - 0.05 - (2.55 + SHOP.floorY), 2.4);
    (m.tin.map as THREE.Texture).repeat.set(6, 1); (m.tin.normalMap as THREE.Texture).repeat.set(6, 1);
  }

  private counter() {
    const m = this.m;
    const cx = (SHOP.counterMinX + SHOP.counterMaxX) / 2, w = SHOP.counterMaxX - SHOP.counterMinX;
    // planked front, worn top
    const frontH = SHOP.counterTop - 0.07 - SHOP.floorY; // stops just under the worn top
    const front = tiledBox(w, frontH, SHOP.counterDepth, m.planks, 1.2, cx, SHOP.floorY + frontH / 2, SHOP.counterZ, this.root);
    void front;
    this.counterTop = tiledBox(w + 0.1, 0.07, SHOP.counterDepth + 0.12, m.counterWood, 1.6, cx, SHOP.counterTop - 0.035, SHOP.counterZ, this.root);
    // stains (wiped by the player)
    this.stainMat = new THREE.MeshStandardMaterial({ color: 0x5a3416, roughness: 0.5, transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.034, 14), this.stainMat.clone());
      s.rotation.x = -Math.PI / 2; s.position.set(-1.8 + Math.random() * 4.2, SHOP.counterTop + 0.002, -1.0 - Math.random() * 0.25);
      s.userData.keep = true; this.dyn.add(s); this.stains.push(s);
    }
    // painted kick panel strip
    box(w, 0.12, 0.02, m.red, cx, 0.25, SHOP.counterZ + SHOP.counterDepth / 2 + 0.01, this.root);
    // candy jars (bharani) with colourful sweets
    const jarMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false });
    const candyCols = [0xe84a5f, 0xf7b32b, 0x43aa8b, 0xffffff, 0xf26419];
    [-1.45, -1.2, -0.95].forEach((x, i) => {
      const j = cyl(0.09, 0.09, 0.22, jarMat, x, SHOP.counterTop + 0.11, -1.15, this.root, 12); j.castShadow = false;
      cyl(0.07, 0.07, 0.04, m.red, x, SHOP.counterTop + 0.24, -1.15, this.root, 12);
      const cm = new THREE.MeshStandardMaterial({ color: candyCols[i], roughness: 0.4 });
      for (let k = 0; k < 14; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), cm); c.position.set(x + (Math.random() - 0.5) * 0.11, SHOP.counterTop + 0.02 + Math.random() * 0.1, -1.15 + (Math.random() - 0.5) * 0.11); this.root.add(c); }
    });
    // glass tray (glasses are spawned by the TeaSystem)
    const tr = box(0.5, 0.02, 0.32, m.steel, SPOTS.glassTray.x, SHOP.counterTop + 0.01, SPOTS.glassTray.z, this.root); void tr;
    const slots: THREE.Vector3[] = [];
    for (let i = 0; i < 10; i++) slots.push(V(SPOTS.glassTray.x - 0.2 + (i % 5) * 0.1, SHOP.counterTop + 0.02, SPOTS.glassTray.z - 0.08 + Math.floor(i / 5) * 0.15));
    const gh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), this.hit); gh.position.set(SPOTS.glassTray.x, SHOP.counterTop + 0.08, SPOTS.glassTray.z); this.dyn.add(gh);
    this.glassTray = { center: SPOTS.glassTray.clone(), slots, hitbox: gh };
    // cash tin
    this.cashTin = box(0.28, 0.1, 0.2, m.steel, SPOTS.cashTin.x, SHOP.counterTop + 0.05, SPOTS.cashTin.z, this.root);
    // weighing scale (old balance)
    const sc = new THREE.Group(); sc.position.set(SPOTS.scale.x, SHOP.counterTop, SPOTS.scale.z);
    box(0.36, 0.04, 0.14, m.darkWood, 0, 0.02, 0, sc); cyl(0.012, 0.012, 0.3, m.brass, 0, 0.17, 0, sc, 6);
    const beam = box(0.4, 0.015, 0.015, m.brass, 0, 0.32, 0, sc); beam.rotation.z = 0.05;
    for (const sx of [-1, 1]) { cyl(0.07, 0.05, 0.02, m.brass, sx * 0.19, 0.12 + sx * 0.01, 0, sc, 10); for (let k = 0; k < 3; k++) box(0.003, 0.2, 0.003, m.black, sx * 0.19 + Math.cos(k * 2.1) * 0.05, 0.22, Math.sin(k * 2.1) * 0.05, sc); }
    const wt = cyl(0.02, 0.025, 0.04, m.black, -0.19, 0.155, 0, sc, 8); void wt;
    this.root.add(sc);
    // newspaper (moves around — dynamic)
    this.newspaper = this.makeNewspaper();
    this.newspaper.position.set(SPOTS.newspaper.x, SHOP.counterTop + 0.005, SPOTS.newspaper.z);
    this.newspaper.rotation.y = 0.25;
    this.dyn.add(this.newspaper);
    // matchbox
    const mb = box(0.05, 0.015, 0.035, new THREE.MeshStandardMaterial({ color: 0xd9a21b }), -0.2, SHOP.counterTop + 0.008, -1.45, this.root); mb.rotation.y = 0.4;
  }

  makeNewspaper(): THREE.Group {
    const [c, g] = makeCanvas(256, 340);
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, 256, 340);
    g.fillStyle = '#222'; g.font = `700 34px ${ML_FONT}`; g.textAlign = 'center'; g.fillText('നാട്ടുവാർത്ത', 128, 40);
    g.fillRect(10, 52, 236, 2);
    g.font = `700 20px ${ML_FONT}`; g.textAlign = 'left'; g.fillText('റോഡ് പണി വീണ്ടും നീളും', 12, 82);
    g.fillStyle = '#888'; for (let y = 96; y < 330; y += 9) { g.fillRect(12, y, 110, 3); if (y > 140) g.fillRect(134, y, 110, 3); }
    g.fillStyle = '#9aa'; g.fillRect(134, 92, 110, 50);
    weatherCanvas(g, 256, 340, 0.3);
    const mat = new THREE.MeshStandardMaterial({ map: canvasToTexture(c), roughness: 0.95, side: THREE.DoubleSide });
    const grp = new THREE.Group();
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), mat); p.rotation.x = -Math.PI / 2; p.position.y = 0.004; p.castShadow = true;
    const under = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.008, 0.4), new THREE.MeshStandardMaterial({ color: 0xe0dace })); under.position.y = -0.001;
    grp.add(p, under);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.5), this.hit); grp.add(hb);
    grp.userData.hitbox = hb;
    return grp;
  }

  private backPlatform() {
    const m = this.m;
    const top = SHOP.backBenchTop;
    // cement kitchen platform with a red-oxide top
    tiledBox(7.3, top - SHOP.floorY, 0.8, m.cement, 1, -1.85, SHOP.floorY + (top - SHOP.floorY) / 2, -3.6, this.root);
    const redOx = new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.5 });
    box(7.35, 0.03, 0.84, redOx, -1.85, top + 0.015, -3.6, this.root);
    // stove (two burners) + flames
    const st = new THREE.Group(); st.position.set(SPOTS.stove.x, top + 0.03, SPOTS.stove.z);
    box(0.95, 0.09, 0.42, m.steel, 0, 0.045, 0, st);
    for (const sx of [-0.35, 0.4]) {
      cyl(0.08, 0.09, 0.02, m.black, sx, 0.1, 0, st, 10);
      for (let k = 0; k < 4; k++) { const p = box(0.18, 0.015, 0.02, m.black, sx, 0.11, 0, st); p.rotation.y = k * Math.PI / 4; }
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.05, 10, 1, true), m.flame); fl.position.set(SPOTS.stove.x + sx, top + 0.15, SPOTS.stove.z); fl.rotation.x = Math.PI; fl.userData.keep = true;
      this.dyn.add(fl); this.flames.push(fl);
    }
    for (const sx of [-0.2, 0.2]) { const k = cyl(0.025, 0.025, 0.03, m.black, sx, 0.05, 0.22, st, 8); k.rotation.x = Math.PI / 2; }
    this.root.add(st);
    // gas cylinder on the floor with hose
    const gc = new THREE.Group(); gc.position.set(-0.15, SHOP.floorY, -2.95);
    cyl(0.16, 0.16, 0.55, m.cylinderRed, 0, 0.32, 0, gc, 14);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.cylinderRed); dome.position.y = 0.6; gc.add(dome);
    cyl(0.06, 0.06, 0.08, m.cylinderRed, 0, 0.78, 0, gc, 10); cyl(0.17, 0.17, 0.04, m.cylinderRed, 0, 0.04, 0, gc, 14);
    this.root.add(gc);
    const hose = new THREE.CatmullRomCurve3([V(-0.15, 0.97, -2.95), V(-0.4, 1.0, -3.1), V(-0.8, 0.95, -3.25), V(-1.0, top + 0.05, -3.5)]);
    const hm = new THREE.Mesh(new THREE.TubeGeometry(hose, 12, 0.012, 5), new THREE.MeshStandardMaterial({ color: 0xe8a020 })); this.root.add(hm);

    // the big aluminium tea kettle (animated during pouring)
    this.kettle = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.22, 16), m.aluminium); body.position.y = 0.11; body.castShadow = true;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.aluminium); shoulder.position.y = 0.22; shoulder.scale.y = 0.45;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), m.black); lid.position.y = 0.28;
    const spoutG = new THREE.CylinderGeometry(0.012, 0.022, 0.2, 8); spoutG.translate(0, 0.1, 0);
    const spout = new THREE.Mesh(spoutG, m.aluminium); spout.position.set(0.12, 0.08, 0); spout.rotation.z = -0.9;
    const tip = new THREE.Object3D(); tip.position.set(0, 0.2, 0); spout.add(tip); this.kettleSpout = tip;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 12, Math.PI), m.black); handle.position.set(0, 0.26, 0); handle.rotation.y = Math.PI / 2;
    // soot on the bottom
    const soot = new THREE.Mesh(new THREE.CylinderGeometry(0.151, 0.151, 0.05, 16), m.black); soot.position.y = 0.025;
    this.kettle.add(body, shoulder, lid, spout, handle, soot);
    this.kettle.position.copy(SPOTS.kettle); this.kettle.rotation.y = -Math.PI / 2 + 0.3;
    this.kettleHome.copy(SPOTS.kettle);
    this.dyn.add(this.kettle);
    // milk pan (simmering)
    this.milkPan = new THREE.Group();
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.13, 16, 1, true), m.aluminium); pan.position.y = 0.065;
    const milk = new THREE.Mesh(new THREE.CircleGeometry(0.145, 16), new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.4 })); milk.rotation.x = -Math.PI / 2; milk.position.y = 0.1;
    const ph = box(0.2, 0.02, 0.03, m.black, 0.25, 0.11, 0, this.milkPan); void ph;
    this.milkPan.add(pan, milk); this.milkPan.position.copy(SPOTS.milkPan); this.dyn.add(this.milkPan);
    // tea "sock" strainer on a stand
    const sock = new THREE.Group(); sock.position.set(SPOTS.stove.x + 0.75, top, -3.75);
    cyl(0.008, 0.008, 0.45, m.steel, 0, 0.225, 0, sock, 5);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 5, 14), m.steel); ring.rotation.x = Math.PI / 2; ring.position.set(0.07, 0.42, 0); sock.add(ring);
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 1, side: THREE.DoubleSide })); cloth.rotation.x = Math.PI; cloth.position.set(0.07, 0.31, 0); sock.add(cloth);
    this.root.add(sock);
    // pour plate
    this.pourPlate = box(0.24, 0.012, 0.2, m.steel, SPOTS.pour.x, top + 0.035, SPOTS.pour.z, this.root);
    const pp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), this.hit); pp.position.set(SPOTS.pour.x, top + 0.15, SPOTS.pour.z); this.dyn.add(pp);
    this.pourPlate = pp;
    // ingredient tins: tea dust, sugar, coffee powder, milk packets
    const tinCols = [0x2b6e3a, 0xc8b88a, 0x7a3a1a];
    const labels = ['ചായപ്പൊടി', 'പഞ്ചസാര', 'കാപ്പിപ്പൊടി'];
    labels.forEach((lab, i) => {
      const x = SPOTS.tins.x - 0.25 + i * 0.25;
      cyl(0.08, 0.08, 0.2, new THREE.MeshStandardMaterial({ color: tinCols[i], metalness: 0.5, roughness: 0.5 }), x, top + 0.13, SPOTS.tins.z, this.root, 12);
      const t = textBoard({ w: 128, h: 48, bg: '#f2ead0', lines: [{ text: lab, size: 22, color: '#222', y: 26 }], weather: 0.3 });
      const p = plane(0.13, 0.05, new THREE.MeshStandardMaterial({ map: t }), x, top + 0.13, SPOTS.tins.z + 0.082, this.root); void p;
    });
    const milkPk = box(0.12, 0.04, 0.18, new THREE.MeshStandardMaterial({ color: 0x3a7ad0 }), SPOTS.tins.x + 0.45, top + 0.05, SPOTS.tins.z + 0.05, this.root); milkPk.rotation.y = 0.3;
    const th = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.4), this.hit); th.position.set(SPOTS.tins.x + 0.05, top + 0.15, SPOTS.tins.z); this.dyn.add(th);
    this.tins = th;
    // water: brass pot (CC0 model) + steel tumblers
    const pot = Assets.model('brass_pot_01'); pot.position.set(SPOTS.waterJug.x, top + 0.03, SPOTS.waterJug.z); pot.scale.setScalar(0.9); pot.userData.keep = true;
    this.dyn.add(pot); this.waterJug = pot;
    for (let i = 0; i < 4; i++) { const t = tumbler(m.steel); t.position.set(SPOTS.waterJug.x + 0.25 + (i % 2) * 0.08, top + 0.03 + Math.floor(i / 2) * 0.09, SPOTS.waterJug.z + 0.05); this.root.add(t); }
    // restock crate (CC0 wooden crate, lid animated) + wicker basket
    const crate = Assets.model('wooden_crate_02'); crate.scale.setScalar(0.62); crate.rotation.y = Math.PI / 2; crate.position.set(SPOTS.crate.x, top + 0.03, SPOTS.crate.z);
    crate.userData.keep = true; crate.traverse((o) => { o.userData.keep = true; });
    this.dyn.add(crate);
    const crateLid = crate.getObjectByName('wooden_crate_02_lid') ?? crate;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.4, 0.5), this.hit); ch.position.set(SPOTS.crate.x, top + 0.2, SPOTS.crate.z); this.dyn.add(ch);
    this.crate = { lid: crateLid, hitbox: ch };
    const basket = Assets.model('wicker_basket_01'); basket.position.set(SPOTS.crate.x + 0.7, top + 0.03, SPOTS.crate.z + 0.05); basket.scale.setScalar(1.1);
    this.dyn.add(basket);
    // a stack of plastic crates on the floor in the corner (CC0)
    for (let i = 0; i < 2; i++) { const pc = Assets.model('plastic_crate_02'); pc.position.set(-4.9, SHOP.floorY + i * 0.255, -2.6); pc.rotation.y = 0.1 * i; this.dyn.add(pc); }
    // wash basin with tap & bucket
    const bs = new THREE.Group();
    tiledBox(1.3, 0.8, 1.0, m.cement, 1, 4.8, SHOP.floorY + 0.4, -3.35, bs);
    const sink = box(0.7, 0.04, 0.5, m.steel, 4.7, SHOP.floorY + 0.82, -3.35, bs); void sink;
    cyl(0.015, 0.015, 0.3, m.steel, 4.7, SHOP.floorY + 1.1, -3.82, bs, 6);
    const tapArm = box(0.02, 0.02, 0.18, m.steel, 4.7, SHOP.floorY + 1.24, -3.74, bs); void tapArm;
    const bucket = cyl(0.17, 0.14, 0.32, new THREE.MeshStandardMaterial({ color: 0x2f6fb5, roughness: 0.5 }), 4.0, SHOP.floorY + 0.16, -3.6, bs, 12); void bucket;
    this.root.add(bs);
    const bh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 0.8), this.hit); bh.position.set(4.7, SHOP.floorY + 0.95, -3.35); this.dyn.add(bh);
    this.basin = bh;
    // radio shelf + vintage valve radio (custom model)
    box(0.9, 0.04, 0.32, m.wood, SPOTS.radio.x, SPOTS.radio.y - 0.17, -3.84, this.root);
    for (const sx of [-0.35, 0.35]) { const br = box(0.03, 0.18, 0.03, m.black, SPOTS.radio.x + sx, SPOTS.radio.y - 0.26, -3.94, this.root); void br; }
    this.buildRadio();
    // tube light on the back wall
    this.tubeMat = m.emissiveTube;
    box(1.25, 0.05, 0.06, m.white, SPOTS.tube.x, SPOTS.tube.y, SPOTS.tube.z, this.root);
    const tube = cyl(0.02, 0.02, 1.2, this.tubeMat, SPOTS.tube.x, SPOTS.tube.y - 0.05, SPOTS.tube.z + 0.03, this.dyn, 8); tube.rotation.z = Math.PI / 2; tube.userData.keep = true;
    const tube2 = cyl(0.02, 0.02, 1.2, this.tubeMat, 0.3, 2.85, 3.38, this.dyn, 8); tube2.rotation.z = Math.PI / 2; tube2.userData.keep = true;
    // old wiring along the wall to the switchboard
    const wire = new THREE.CatmullRomCurve3([V(3.4, 1.55, -3.96), V(3.4, 2.6, -3.96), V(1.5, 2.65, -3.96), V(0.65, 2.75, -3.93)]);
    this.root.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 12, 0.008, 4), m.black));
    // switchboard
    box(0.3, 0.2, 0.04, new THREE.MeshStandardMaterial({ color: 0x4a3420 }), SPOTS.switchboard.x, SPOTS.switchboard.y, SPOTS.switchboard.z, this.root);
    const sw = (dx: number) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.02), m.white); plate.position.set(SPOTS.switchboard.x + dx, SPOTS.switchboard.y, SPOTS.switchboard.z + 0.03); this.dyn.add(plate);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), m.black); lever.position.set(SPOTS.switchboard.x + dx, SPOTS.switchboard.y - 0.015, SPOTS.switchboard.z + 0.05); this.dyn.add(lever);
      return [plate, lever] as const;
    };
    const [lp, ll] = sw(-0.07); const [fp, fl] = sw(0.07);
    this.switches = { light: lp, fan: fp, lightLever: ll, fanLever: fl };
  }

  private buildRadio() {
    const g = new THREE.Group(); g.position.copy(SPOTS.radio);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3218, roughness: 0.45 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.22), wood); cab.castShadow = true; g.add(cab);
    // rounded top
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 12, 1, false, 0, Math.PI), wood); top.rotation.z = Math.PI / 2; top.rotation.y = 0; top.position.y = 0.15; top.scale.set(1, 1, 1); top.rotation.set(0, 0, Math.PI / 2); top.rotateX(-Math.PI / 2); g.add(top);
    // cloth speaker grille
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 1 }));
    grille.position.set(-0.11, 0.0, 0.111); g.add(grille);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.006), wood); b.position.set(-0.11, -0.07 + i * 0.045, 0.114); g.add(b); }
    // glowing dial window with station names
    const [c, gg] = makeCanvas(256, 128);
    gg.fillStyle = '#f6e7b8'; gg.fillRect(0, 0, 256, 128);
    gg.fillStyle = '#5a3a1a'; gg.font = `700 16px ${ML_FONT}`; gg.textAlign = 'center';
    gg.fillText('MW · SW · FM', 128, 22);
    for (let i = 0; i <= 20; i++) { const x = 16 + i * 11.2; gg.fillRect(x, 60, 1.5, i % 5 === 0 ? 18 : 9); }
    gg.font = '13px sans-serif'; ['88', '92', '96', '100', '104', '108'].forEach((t, i) => gg.fillText(t, 16 + i * 44.8, 98));
    const stx = (f: number) => 16 + ((f - 88) / 20) * 224;
    gg.font = `400 11px ${ML_FONT}`;
    ([[89.6, 'ഗ്രാമധ്വനി'], [94.2, 'ജനതാ തരംഗം'], [99.4, 'കേരളവാണി'], [104.8, 'മലനാട്']] as [number, string][])
      .forEach(([f, n], i) => { gg.fillRect(stx(f) - 0.75, 46, 1.5, 12); gg.fillText(n, Math.min(222, Math.max(30, stx(f))), i % 2 ? 124 : 112); });
    const dialMat = new THREE.MeshStandardMaterial({ map: canvasToTexture(c), emissive: 0xffd080, emissiveIntensity: 0, emissiveMap: canvasToTexture(c) });
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), dialMat); dial.position.set(0.12, 0.04, 0.111); g.add(dial);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.08, 0.002), new THREE.MeshBasicMaterial({ color: 0xaa1111 })); needle.position.set(0.12, 0.04, 0.114); g.add(needle);
    // knobs
    const knobMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4 });
    const k1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.03, 12), knobMat); k1.rotation.x = Math.PI / 2; k1.position.set(0.06, -0.08, 0.12); g.add(k1);
    const k2 = k1.clone(); k2.position.x = 0.18; g.add(k2);
    // brand plate
    const bp = textBoard({ w: 128, h: 32, bg: '#c9a14a', lines: [{ text: 'NILA · 1974', size: 18, color: '#3a2510', y: 17, font: 'Georgia, serif', bold: true }], weather: 0 });
    const bpm = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), new THREE.MeshStandardMaterial({ map: bp, metalness: 0.6, roughness: 0.4 })); bpm.position.set(0.12, -0.035, 0.112); g.add(bpm);
    // feet + crocheted cloth (very chaayakada)
    const cloth = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 1 })); cloth.rotation.x = -Math.PI / 2; cloth.position.y = -0.149; cloth.scale.y = 0.6; g.add(cloth);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.35), this.hit); g.add(hb);
    g.rotation.y = 0;
    this.dyn.add(g);
    this.radio = { group: g, needle, dialMat, knob: k2, hitbox: hb };
  }

  private cabinet() {
    const m = this.m;
    const c = SPOTS.cabinet; const W = 2.6, D = 0.55, H = 0.62;
    const base = SHOP.counterTop;
    const g = new THREE.Group(); g.position.set(c.x, base, c.z);
    // wooden frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3d5c7a, roughness: 0.7 }); // painted blue frame
    box(W, 0.05, D, m.wood, 0, 0.025, 0, g);
    box(W, 0.04, D, frameMat, 0, H, 0, g);
    for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, D / 2], [0, -D / 2]]) box(0.035, H, 0.035, frameMat, x, H / 2, z, g);
    const shelf = box(W - 0.05, 0.015, D - 0.05, m.cabinetGlass, 0, 0.33, 0, g); shelf.castShadow = false;
    // glass panes (not raycast targets)
    const pane = (w: number, h: number, x: number, y: number, z: number, ry: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.cabinetGlass); p.position.set(x, y, z); p.rotation.y = ry; p.renderOrder = 2; p.userData.keep = true; g.add(p); };
    pane(W, H - 0.05, 0, H / 2, D / 2, 0); pane(D, H - 0.05, -W / 2, H / 2, 0, Math.PI / 2); pane(D, H - 0.05, W / 2, H / 2, 0, Math.PI / 2);
    const topPane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), m.cabinetGlass); topPane.rotation.x = -Math.PI / 2; topPane.position.y = H - 0.025; topPane.userData.keep = true; g.add(topPane);
    // sliding back doors (open — the player reaches in from behind)
    const label = textBoard({ w: 512, h: 64, bg: '#3d5c7a', lines: [{ text: 'ചൂടുള്ള പലഹാരങ്ങൾ', size: 38, color: '#ffe9a8', y: 34, bold: true }], weather: 0.3 });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.07), new THREE.MeshStandardMaterial({ map: label })); lp.position.set(0, H + 0.04, D / 2 + 0.003); g.add(lp);
    this.dyn.add(g);
    g.traverse((o) => { o.userData.keep = true; });
    // trays: lower row x offsets, upper row
    const xs = [-0.86, 0, 0.86];
    SNACK_ORDER.forEach((id, i) => {
      const upper = i >= 3; const x = c.x + xs[i % 3]; const y = base + (upper ? 0.345 : 0.055);
      const tray = box(0.78, 0.012, 0.42, m.aluminium, x, y, c.z, this.dyn); tray.userData.keep = true;
      // paper liner (oil-spotted)
      const liner = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.36), new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 1 })); liner.rotation.x = -Math.PI / 2; liner.position.set(x, y + 0.008, c.z); this.dyn.add(liner);
      const per = SNACKS[id].perTray;
      const cols = per > 6 ? 4 : 3; const rows = Math.ceil(per / cols);
      const slots: THREE.Vector3[] = [];
      for (let k = 0; k < per; k++) {
        const cc = k % cols, rr = Math.floor(k / cols);
        slots.push(V(x - 0.24 + (cc * 0.48) / (cols - 1), y + 0.03, c.z + 0.1 - (rows > 1 ? (rr * 0.2) / (rows - 1) : 0)));
      }
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.5), this.hit); hb.position.set(x, y + 0.12, c.z); this.dyn.add(hb);
      this.trays.push({ id, center: V(x, y, c.z), slots, hitbox: hb });
    });
  }

  private seating() {
    const m = this.m;
    // eating tables: built here (wooden frame, waxed-cloth top) so they always render like the rest of the shop
    const [cc, cg] = makeCanvas(128, 128);
    cg.fillStyle = '#5f9e8f'; cg.fillRect(0, 0, 128, 128);
    cg.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 128; i += 16) { cg.fillRect(i, 0, 6, 128); cg.fillRect(0, i, 128, 6); }
    weatherCanvas(cg, 128, 128, 0.5);
    const cloth = canvasToTexture(cc); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(4, 1.5);
    const clothMat = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.45 });
    const table = (x: number, z: number, ry: number, len = 1.9, depth = 0.68) => {
      const g = new THREE.Group(); g.position.set(x, SHOP.floorY, z); g.rotation.y = ry;
      const topY = 0.77;
      box(len, 0.045, depth, m.counterWood, 0, topY - 0.022, 0, g);                 // wooden top
      box(len + 0.02, 0.004, depth + 0.02, clothMat, 0, topY + 0.002, 0, g);        // waxed cloth
      for (const sz of [-1, 1]) box(len + 0.02, 0.06, 0.012, clothMat, 0, topY - 0.03, sz * (depth / 2 + 0.012), g); // cloth drape
      box(len - 0.12, 0.09, 0.03, m.wood, 0, topY - 0.09, depth / 2 - 0.06, g);      // apron
      box(len - 0.12, 0.09, 0.03, m.wood, 0, topY - 0.09, -depth / 2 + 0.06, g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.06, topY - 0.045, 0.06, m.wood, sx * (len / 2 - 0.08), (topY - 0.045) / 2, sz * (depth / 2 - 0.08), g);
      box(len - 0.2, 0.04, 0.04, m.wood, 0, 0.18, 0, g);                              // stretcher
      this.root.add(g);
    };
    table(-4.1, 1.15, Math.PI / 2);
    table(-0.75, 1.5, 0);
    // small table by the right bench (custom, scratched top)
    const st = new THREE.Group(); st.position.set(4.25, SHOP.floorY, 1.6);
    box(0.6, 0.04, 0.9, m.counterWood, 0, 0.6, 0, st);
    for (const [x, z] of [[-0.25, -0.4], [0.25, -0.4], [-0.25, 0.4], [0.25, 0.4]]) box(0.04, 0.6, 0.04, m.wood, x, 0.3, z, st);
    this.root.add(st);
    // benches (CC0 painted bench, stretched), one is "repaired" with a mismatched plank
    const benches: { x: number; z: number; ry: number; seats: string[]; len: number }[] = [
      { x: -4.85, z: 1.15, ry: Math.PI / 2, seats: ['L1', 'L2'], len: 1.9 },
      { x: -3.35, z: 1.15, ry: -Math.PI / 2, seats: ['L3', 'L4'], len: 1.9 },
      { x: -0.75, z: 0.75, ry: 0, seats: ['M1', 'M2'], len: 1.9 },
      { x: -0.75, z: 2.25, ry: Math.PI, seats: ['M3', 'M4'], len: 1.9 },
      { x: 4.95, z: 1.6, ry: -Math.PI / 2, seats: ['R1', 'R2'], len: 1.7 },
    ];
    for (const b of benches) {
      const bm = Assets.model('painted_wooden_bench'); bm.scale.set(b.len / 1.17, 0.95, 1); bm.position.set(b.x, SHOP.floorY, b.z); bm.rotation.y = b.ry; this.dyn.add(bm);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(b.len, 0.6, 0.5), this.hit); hb.position.set(b.x, SHOP.floorY + 0.3, b.z); hb.rotation.y = b.ry; this.dyn.add(hb);
      this.benchHit.push({ mesh: hb, seats: b.seats });
      this.col.addCentered(b.x, b.z, b.len / 2, 0.22, b.ry, 0.6, 'bench');
    }
    // repaired bench: a fresh plank nailed across + a tied rope
    const patch = box(0.5, 0.03, 0.13, new THREE.MeshStandardMaterial({ color: 0xc8a070 }), 4.97, SHOP.floorY + 0.46, 2.2, this.root); patch.rotation.y = Math.PI / 2;
    // plastic chairs on the verandah (CC0 monobloc), tinted
    const chairCols = [0xc0392b, 0x2e6fb0, 0xc0392b, 0x2e9a5a];
    SEATS.filter((s) => s.kind === 'chair').forEach((s, i) => {
      const ch = Assets.model('plastic_monobloc_chair_01');
      ch.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.material = (mm.material as THREE.MeshStandardMaterial).clone(); (mm.material as THREE.MeshStandardMaterial).color.setHex(chairCols[i % 4]); } });
      ch.position.set(s.pos.x, SHOP.floorY, s.pos.z); ch.rotation.y = s.rotY; this.dyn.add(ch);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), this.hit); hb.position.set(s.pos.x, SHOP.floorY + 0.3, s.pos.z); this.dyn.add(hb);
      this.benchHit.push({ mesh: hb, seats: [s.id] });
      this.col.addCentered(s.pos.x, s.pos.z, 0.26, 0.26, 0, 0.6, 'bench');
    });
    // long outdoor bench by the left post (no back) — shelter for passers-by
    const ob = new THREE.Group(); ob.position.set(-4.3, SHOP.floorY, 5.25);
    box(1.6, 0.05, 0.3, m.planks, 0, 0.44, 0, ob); box(0.05, 0.42, 0.28, m.wood, -0.7, 0.21, 0, ob); box(0.05, 0.42, 0.28, m.wood, 0.7, 0.21, 0, ob);
    this.root.add(ob);
  }

  private wallDetails() {
    const m = this.m;
    const add = (mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, ry: number, story?: string) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true;
      if (story) { this.dyn.add(p); this.story.push({ id: story, obj: p }); } else this.root.add(p);
      return p;
    };
    // old calendar (never changed)
    const [cc, cg] = makeCanvas(256, 360);
    cg.fillStyle = '#f7f1e3'; cg.fillRect(0, 0, 256, 360);
    const grd = cg.createLinearGradient(0, 0, 0, 170); grd.addColorStop(0, '#5aa0c8'); grd.addColorStop(1, '#2e6b3a'); cg.fillStyle = grd; cg.fillRect(10, 10, 236, 160);
    cg.fillStyle = '#e0c060'; cg.beginPath(); cg.arc(180, 60, 22, 0, 7); cg.fill();
    cg.fillStyle = '#1e4a24'; for (let i = 0; i < 6; i++) { cg.beginPath(); cg.moveTo(20 + i * 40, 170); cg.lineTo(40 + i * 40, 90 + (i % 2) * 20); cg.lineTo(60 + i * 40, 170); cg.fill(); }
    cg.fillStyle = '#b02020'; cg.font = `700 22px ${ML_FONT}`; cg.textAlign = 'center'; cg.fillText('ശ്രീ മഹാലക്ഷ്മി സ്റ്റോഴ്സ്', 128, 195);
    cg.fillStyle = '#222'; cg.font = '700 20px Georgia'; cg.fillText('MARCH 2019', 128, 222);
    cg.font = '14px Georgia';
    for (let i = 0; i < 31; i++) { const x = 30 + (i % 7) * 33, y = 250 + Math.floor(i / 7) * 22; cg.fillStyle = i % 7 === 0 ? '#b02020' : '#333'; cg.fillText(String(i + 1), x, y); }
    cg.strokeStyle = '#c03030'; cg.lineWidth = 2.5; cg.beginPath(); cg.arc(30 + (13 % 7) * 33, 250 + Math.floor(13 / 7) * 22 - 5, 12, 0, 7); cg.stroke();
    weatherCanvas(cg, 256, 360, 0.7);
    add(new THREE.MeshStandardMaterial({ map: canvasToTexture(cc) }), 0.42, 0.59, -3.2, 2.0, SHOP.backZ - 0.02, 0, 'calendar');
    // framed photograph of the owner (the muthalali); the player is only his shopkeeper
    const [pc, pg] = makeCanvas(200, 250);
    pg.fillStyle = '#d8c8a0'; pg.fillRect(0, 0, 200, 250);
    pg.fillStyle = '#6a5a40'; pg.fillRect(20, 140, 160, 90);
    pg.fillStyle = '#3a2e20'; pg.beginPath(); pg.arc(100, 95, 28, 0, 7); pg.fill(); pg.fillRect(70, 120, 60, 90);
    pg.fillStyle = '#f2ead8'; pg.fillRect(70, 170, 60, 50);
    pg.fillStyle = '#8a7a5a'; pg.beginPath(); pg.moveTo(0, 60); pg.lineTo(100, 20); pg.lineTo(200, 60); pg.fill();
    const sep = pg.getImageData(0, 0, 200, 250); for (let i = 0; i < sep.data.length; i += 4) { const v = sep.data[i] * 0.35 + sep.data[i + 1] * 0.5 + sep.data[i + 2] * 0.15; sep.data[i] = v * 1.05 + 10; sep.data[i + 1] = v * 0.92 + 5; sep.data[i + 2] = v * 0.75; } pg.putImageData(sep, 0, 0);
    weatherCanvas(pg, 200, 250, 0.8);
    const frame = box(0.42, 0.5, 0.03, m.darkWood, 4.1, 2.0, SHOP.backZ - 0.01, this.root); void frame;
    const photoMat = new THREE.MeshStandardMaterial({ map: canvasToTexture(pc) });
    const photo = add(photoMat, 0.34, 0.42, 4.1, 2.0, SHOP.backZ + 0.01, 0, 'photo');
    // a custom photograph, if one has been dropped into public/assets/photo/photo.png (4:5, e.g. 800×1000)
    void fetch('assets/photo/photo.png').then((r) => (r.ok ? r.blob() : null)).then((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      new THREE.TextureLoader().load(url, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; photoMat.map = tex; photoMat.needsUpdate = true; URL.revokeObjectURL(url); });
    }).catch(() => {});
    void photo;
    // a second frame beside it: a memory from Bengaluru (2:3 portrait)
    // custom image: public/assets/photo/bengaluru.png or .jpg (2:3, e.g. 800×1200)
    const [bc, bg] = makeCanvas(200, 300);
    bg.fillStyle = '#e9dfc8'; bg.fillRect(0, 0, 200, 300);
    bg.fillStyle = '#b9a98a'; for (let i = 0; i < 6; i++) { const x = 22 + i * 31, h = 70 + (i % 3) * 14; bg.beginPath(); bg.arc(x, 300 - h - 18, 13, 0, 7); bg.fill(); bg.fillRect(x - 13, 300 - h, 26, h); }
    weatherCanvas(bg, 200, 300, 0.6);
    box(0.4, 0.56, 0.03, m.darkWood, 4.78, 2.0, SHOP.backZ - 0.01, this.root);
    const memMat = new THREE.MeshStandardMaterial({ map: canvasToTexture(bc) });
    add(memMat, 0.32, 0.48, 4.78, 2.0, SHOP.backZ + 0.01, 0, 'bengaluru');
    const loadMem = (ext: string): Promise<boolean> => fetch(`assets/photo/bengaluru.${ext}`).then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('image') ? r.blob() : null)).then((b) => {
      if (!b) return false;
      const url = URL.createObjectURL(b);
      new THREE.TextureLoader().load(url, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; memMat.map = tex; memMat.needsUpdate = true; URL.revokeObjectURL(url); });
      return true;
    }).catch(() => false);
    void loadMem('png').then((ok) => { if (!ok) void loadMem('jpg'); });
    this.ownerDetails(add);
    // price list board (hanging over the counter, facing customers)
    const prices = handwrittenBoard('വില വിവരം', ['ചായ ........... 12', 'കട്ടൻ ......... 10', 'കാപ്പി ......... 15', 'പഴംപൊരി ..... 15', 'വട ............. 10', 'ബജി ............ 12', 'പഫ്സ് .......... 20'], 512, 520, '#f2ecd8', '#1a2a5a');
    const pb = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.76), new THREE.MeshStandardMaterial({ map: prices })); pb.position.set(1.1, 2.3, -0.87); this.root.add(pb);
    const pbBack = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.76), new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 1 })); pbBack.position.set(1.1, 2.3, -0.89); pbBack.rotation.y = Math.PI; this.root.add(pbBack);
    cyl(0.004, 0.004, 0.4, m.black, 0.8, 2.85, -0.88, this.root, 4); cyl(0.004, 0.004, 0.4, m.black, 1.4, 2.85, -0.88, this.root, 4);
    // credit list on the right wall (updates when someone says "write it down")
    this.creditMat = new THREE.MeshStandardMaterial({ map: handwrittenBoard('പറ്റ് ബുക്ക്', ['ശ്രീധരൻ — 140', 'ഷാജി (ഓട്ടോ) — 60', 'കുഞ്ഞപ്പൻ — 35']), roughness: 0.9 });
    const cb = add(this.creditMat, 0.5, 0.62, SHOP.maxX - 0.02, 1.8, -3.35, -Math.PI / 2, 'credit'); void cb;
    // ironic notice
    const notice = textBoard({ w: 256, h: 128, bg: '#fffbe8', lines: [{ text: 'കടം ഇല്ല', size: 54, color: '#b01818', y: 56, bold: true }, { text: '(ഇന്ന് റൊക്കം, നാളെ കടം)', size: 20, color: '#333', y: 104 }], weather: 0.6 });
    add(new THREE.MeshStandardMaterial({ map: notice }), 0.42, 0.21, SHOP.maxX - 0.02, 2.36, -3.35, -Math.PI / 2, 'notice');
    // working wall clock on the left wall
    const clk = new THREE.Group(); clk.position.copy(SPOTS.clock); clk.rotation.y = Math.PI / 2;
    const face = textBoard({ w: 256, h: 256, bg: '#f6f0dc', lines: [12, 3, 6, 9].map((n, i) => ({ text: String(n), size: 34, color: '#222', y: [36, 128, 222, 128][i], x: [128, 222, 128, 34][i], font: 'Georgia, serif', bold: true })), weather: 0.2 });
    const fm = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshStandardMaterial({ map: face })); clk.add(fm);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 6, 24), m.darkWood); clk.add(rim);
    const hh = new THREE.Object3D(); const hm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.004), m.black); hm.position.y = 0.04; hh.add(hm); hh.position.z = 0.006;
    const mh = new THREE.Object3D(); const mm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.004), m.black); mm.position.y = 0.065; mh.add(mm); mh.position.z = 0.01;
    clk.add(hh, mh); this.dyn.add(clk); this.clockHands = { h: hh, m: mh };
    this.story.push({ id: 'clock', obj: fm });
    // the stopped clock (4:20 forever)
    const bclk = new THREE.Group(); bclk.position.set(-5.45, 2.15, 0.2); bclk.rotation.y = Math.PI / 2;
    const bface = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), new THREE.MeshStandardMaterial({ color: 0xe8dcc0 })); bclk.add(bface);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 6, 20), m.brass); bclk.add(brim);
    const bh1 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, 0.004), m.black); bh1.position.set(0.024, -0.018, 0.005); bh1.rotation.z = -2.2; bclk.add(bh1);
    const bm1 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.095, 0.004), m.black); bm1.position.set(0.03, -0.03, 0.008); bm1.rotation.z = -2.1; bclk.add(bm1);
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.003, 0.18), new THREE.MeshBasicMaterial({ color: 0x777777 })); crack.position.z = 0.012; crack.rotation.z = 0.6; bclk.add(crack);
    this.dyn.add(bclk); this.story.push({ id: 'brokenclock', obj: bface });
    // scratched initials on the middle table → inspectable
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.12), new THREE.MeshStandardMaterial({ map: textBoard({ w: 128, h: 64, bg: 'rgba(0,0,0,0)', lines: [{ text: 'R ♥ S  ’98', size: 26, color: 'rgba(40,20,10,0.65)', y: 32, font: 'Georgia, serif' }], weather: 0 }), transparent: true }));
    sc.rotation.x = -Math.PI / 2; sc.position.set(-1.45, SHOP.floorY + 0.775, 1.35); this.dyn.add(sc); this.story.push({ id: 'initials', obj: sc });
    // hanging banana bunch & snack sachet strips (front beam)
    // a hanging bunch of bananas (a "kola"): Kenney's CC0 banana, cloned into ~11 crowded hands spiralling down the stalk
    const bunch = new THREE.Group(); bunch.position.set(-2.0, 2.85, 3.35);
    cyl(0.012, 0.012, 0.22, m.black, 0, -0.11, 0, bunch, 5);                          // the rope
    cyl(0.022, 0.03, 0.72, new THREE.MeshStandardMaterial({ color: 0x3b4420, roughness: 0.9 }), 0, -0.52, 0, bunch, 7); // the stalk (hidden under the fingers)
    {
      const fingers: THREE.Matrix4[] = []; const tints: THREE.Color[] = [];
      const rnd = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })(); // same bunch every time
      const HANDS = 11, BLEN = 0.315; // half the model's length
      const mat4 = new THREE.Matrix4(), xA = new THREE.Vector3(), yA = new THREE.Vector3(), zA = new THREE.Vector3(), w = new THREE.Vector3();
      const ripe = new THREE.Color(0xf2cf3a), lime = new THREE.Color(0xc9c43c), green = new THREE.Color(0x9fb33a);
      for (let h = 0; h < HANDS; h++) {
        const t = h / (HANDS - 1);                       // 0 top → 1 bottom
        const y = -0.2 - h * 0.064;
        const centre = h * 2.4;                          // each hand turns round the stalk (≈137°)
        const span = 2.9 + rnd() * 0.5;                  // a hand wraps a bit under half way round… two rows make it crowded
        const size = 0.29 - t * 0.07;                    // smaller fingers lower down
        const tilt = 0.85 - t * 0.3;                     // top hands splay out more
        for (const row of [0, 1]) {
          const n = 10 - Math.round(t * 2) - row;
          for (let k = 0; k < n; k++) {
            const a = centre + (k / Math.max(1, n - 1) - 0.5) * span + (row ? span / (2 * n) : 0) + (rnd() - 0.5) * 0.15;
            const T = tilt + (row ? -0.18 : 0.05) + (rnd() - 0.5) * 0.14;
            // finger hangs out and down; its curve bends back towards the stalk
            zA.set(Math.cos(a) * Math.sin(T), -Math.cos(T), Math.sin(a) * Math.sin(T)).normalize();
            w.set(-Math.cos(a), 0, -Math.sin(a)); yA.copy(w).addScaledVector(zA, -w.dot(zA)).normalize();
            xA.crossVectors(yA, zA);
            const s = size * (0.92 + rnd() * 0.16);
            mat4.makeBasis(xA, yA, zA).scale(new THREE.Vector3(s, s, s));
            // the stem end of the banana sits on the stalk
            const r0 = 0.035 + row * 0.022;
            const attach = new THREE.Vector3(Math.cos(a) * r0, y + (rnd() - 0.5) * 0.02 - row * 0.012, Math.sin(a) * r0);
            const stem = new THREE.Vector3(0, 0.18, -BLEN).applyMatrix4(mat4);
            mat4.setPosition(attach.sub(stem));
            fingers.push(mat4.clone());
            const r = rnd(); tints.push((r < 0.65 ? ripe : r < 0.9 ? lime : green).clone().multiplyScalar(0.9 + rnd() * 0.15));
          }
        }
      }
      const im = new THREE.InstancedMesh(bananaGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), fingers.length);
      fingers.forEach((f, i) => { im.setMatrixAt(i, f); im.setColorAt(i, tints[i]); });
      im.castShadow = true; im.receiveShadow = true; im.userData.keep = true;
      bunch.add(im);
    }
    this.dyn.add(bunch);
    // 4 strips of 8 sachets (10 × 12 cm each), one product per strip.
    // Custom designs: public/assets/sachets/sachet1.png … sachet4.png (5:6, e.g. 500×600), one per strip, numbered left to right as seen from inside the shop.
    // Until a design is there, the strip shows the old repeating colours. Both sides are printed and face outwards, so text never reads mirrored.
    const sachetCols = [0xe63946, 0xf4a261, 0x2a9d8f, 0xe9c46a, 0x457b9d];
    const sachetGeo = new THREE.PlaneGeometry(0.1, 0.12);
    for (let s = 0; s < 4; s++) {
      const fronts: THREE.MeshStandardMaterial[] = [];
      for (let i = 0; i < 8; i++) {
        const front = new THREE.MeshStandardMaterial({ color: sachetCols[(s + i) % 5], roughness: 0.4, metalness: 0.3 });
        fronts.push(front);
        const sm = new THREE.Group();
        const f = new THREE.Mesh(sachetGeo, front); f.rotation.y = Math.PI; // the side seen from inside the shop
        const b = new THREE.Mesh(sachetGeo, front);                          // the side seen from the road
        sm.add(f, b);
        // strip 1 is leftmost seen from inside; not batched, so the designs can load in later
        sm.position.set(2.2 + (3 - s) * 0.14, 2.75 - i * 0.13, 3.38); sm.rotation.y = (Math.random() - 0.5) * 0.3; this.dyn.add(sm);
      }
      void fetch(`assets/sachets/sachet${s + 1}.png`).then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('image') ? r.blob() : null)).then((b) => {
        if (!b) return;
        const url = URL.createObjectURL(b);
        new THREE.TextureLoader().load(url, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
          for (const m of fronts) { m.map = tex; m.color.set(0xffffff); m.needsUpdate = true; }
          URL.revokeObjectURL(url);
        });
      }).catch(() => {});
    }
    // ceiling fan (CC0 model; blades spin)
    const fan = Assets.model('ceiling_fan'); fan.position.set(SPOTS.fan.x, 3.42 + SHOP.floorY, SPOTS.fan.z); fan.scale.setScalar(1.0);
    fan.traverse((o) => { o.userData.keep = true; });
    this.dyn.add(fan); this.fanModel = fan;
    this.fanBlades = fan.getObjectByName('ceiling_fan_blades') ?? fan;
    // umbrella hook
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 4, 8, Math.PI), m.black); hook.position.copy(this.umbrellaHook).add(V(0, 0.75, 0)); this.root.add(hook);
  }

  private lighting() {
    const t1 = new THREE.PointLight(0xf2f7ff, 0, 11, 1.4); t1.position.set(0, 2.5, -2.6); this.dyn.add(t1);
    const t2 = new THREE.PointLight(0xf2f7ff, 0, 11, 1.4); t2.position.set(0, 2.6, 1.8); this.dyn.add(t2);
    this.tubeLights = [t1, t2];
    this.bulbMat = this.m.emissiveBulb;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.bulbMat); bulb.position.set(0.6, 2.52, 5.4); bulb.userData.keep = true; this.dyn.add(bulb);
    cyl(0.003, 0.003, 0.15, this.m.black, 0.6, 2.6, 5.4, this.root, 4);
    this.bulbLight = new THREE.PointLight(0xffc070, 0, 13, 1.6); this.bulbLight.position.set(0.6, 2.4, 5.4); this.dyn.add(this.bulbLight);
  }

  private signage() {
    // main signboard over the verandah facing the road
    const t = textBoard({
      w: 1024, h: 256, bg: '#f4e2a1', border: '#8a2f22', scale: 1,
      lines: [
        { text: 'കവല ടീ സ്റ്റാൾ', size: 120, color: '#8a2f22', y: 108, bold: true },
        { text: 'ചായ  •  കാപ്പി  •  പലഹാരങ്ങൾ', size: 50, color: '#2a4a2a', y: 205 },
      ], weather: 0.8,
    });
    // sits above the tin awning's front edge, on two short posts, so nothing cuts across it
    const signMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), signMat);
    s.position.set(-0.6, 3.36, 5.95); s.userData.keep = true; this.dyn.add(s);
    box(4.3, 1.12, 0.05, this.m.darkWood, -0.6, 3.36, 5.91, this.root);
    for (const px of [-2.4, 1.2]) box(0.07, 0.6, 0.07, this.m.pole, px, 2.95, 5.86, this.root);
    // a custom board image, if one has been dropped into public/assets/sign/signboard.png (4:1, e.g. 2048×512)
    void fetch('assets/sign/signboard.png').then((r) => (r.ok ? r.blob() : null)).then((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      new THREE.TextureLoader().load(url, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; signMat.map = tex; signMat.needsUpdate = true; URL.revokeObjectURL(url); });
    }).catch(() => {});
    // tiny soft drink-style poster (fictional), pasted on the inside of the right wall by the entrance
    const sb = textBoard({ w: 256, h: 256, bg: '#c62828', lines: [{ text: 'തണുത്ത', size: 44, color: '#fff', y: 90, bold: true }, { text: 'സോഡ', size: 60, color: '#fff', y: 160, bold: true }, { text: 'ഇവിടെ ലഭിക്കും', size: 26, color: '#ffe', y: 215 }], weather: 0.7 });
    const sbm = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: sb, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    sbm.position.set(SHOP.maxX + 0.02, 1.75, 2.85); sbm.rotation.set(0, -Math.PI / 2, 0.03); this.root.add(sbm);
    // custom poster, if dropped into public/assets/posters/soda.png (square, e.g. 1024×1024)
    customImage('assets/posters/soda.png', sbm.material as THREE.MeshStandardMaterial);
  }

  /** Small traces of Arjun, the owner: film tickets in his photo frame, his Config badge, an ideas list, a sketchbook. */
  private ownerDetails(add: (mat: THREE.Material, w: number, h: number, x: number, y: number, z: number, ry: number, story?: string) => THREE.Mesh) {
    const m = this.m, wallZ = SHOP.backZ;
    const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, age = 0.5) => { const [c, g] = makeCanvas(w, h); draw(g); weatherCanvas(g, w, h, age); return new THREE.MeshStandardMaterial({ map: canvasToTexture(c), roughness: 0.95 }); };
    // two old film tickets tucked into the corner of his photo frame
    const ticket = (seat: string, hue: string) => tex(160, 80, (g) => {
      g.fillStyle = hue; g.fillRect(0, 0, 160, 80); g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '700 17px Georgia'; g.fillText('KAIRALI', 10, 24);
      g.font = '12px Georgia'; g.fillText('2nd SHOW · ' + seat, 10, 44); g.fillText('ADMIT ONE', 10, 64);
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(120, 4); g.lineTo(120, 76); g.stroke();
    }, 0.7);
    const t1 = add(ticket('ROW F 14', '#e9c98a'), 0.075, 0.038, 4.27, 1.83, wallZ + 0.03, 0, 'tickets'); t1.rotation.z = 0.35;
    const t2 = add(ticket('ROW D 9', '#d9b4b0'), 0.075, 0.038, 4.25, 1.86, wallZ + 0.034, 0, 'tickets'); t2.rotation.z = 0.12;
    // his Config India 2026 badge (public/assets/photo/config-badge.png), on the green Config lanyard (config-lanyard.svg
    // printed down the straps), hung from a nail over the corner of the Bengaluru photo
    const bw = 0.07, bh = bw * (903 / 580), bx = 4.93, btop = 2.15, nail = V(bx, 2.31, wallZ + 0.03);
    const [lc, lg] = makeCanvas(64, 768);
    const paintStrap = (logo?: HTMLImageElement) => {
      lg.fillStyle = '#2fbf4f'; lg.fillRect(0, 0, 64, 768);
      if (logo) for (let y = 20; y < 768; y += 290) { lg.save(); lg.translate(32, y); lg.rotate(Math.PI / 2); lg.drawImage(logo, 0, -21, 210, 42); lg.restore(); }
    };
    paintStrap();
    const strapTex = canvasToTexture(lc);
    const strapMat = new THREE.MeshStandardMaterial({ map: strapTex, roughness: 0.8, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const corner = V(bx + sx * (bw / 2 - 0.006), btop - 0.004, wallZ + 0.033);
      const len = corner.distanceTo(nail);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.014, len), strapMat);
      st.position.copy(corner).add(nail).multiplyScalar(0.5);
      st.rotation.z = Math.atan2(nail.x - corner.x, -(nail.y - corner.y)) + Math.PI; // along the line from the badge corner up to the nail
      this.root.add(st);
    }
    cyl(0.004, 0.004, 0.02, m.black, nail.x, nail.y + 0.004, wallZ + 0.01, this.root, 6).rotation.x = Math.PI / 2;
    const logo = new Image(); logo.onload = () => { paintStrap(logo); strapTex.needsUpdate = true; }; logo.src = 'assets/photo/config-lanyard.svg';
    const badgeMat = tex(120, 186, (g) => { g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, 120, 186); g.fillStyle = '#00a9dc'; g.beginPath(); g.moveTo(60, 50); g.lineTo(96, 120); g.lineTo(24, 120); g.closePath(); g.fill(); }, 0.2);
    add(badgeMat, bw, bh, bx, btop - bh / 2, wallZ + 0.036, 0, 'badge');
    void fetch('assets/photo/config-badge.png').then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('image') ? r.blob() : null)).then((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; badgeMat.map = t; badgeMat.needsUpdate = true; URL.revokeObjectURL(url); });
    }).catch(() => {});
    // his running list of ideas, pinned under the photos
    add(tex(220, 290, (g) => {
      g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 220, 290); g.strokeStyle = 'rgba(80,110,170,.25)'; for (let y = 52; y < 290; y += 26) { g.beginPath(); g.moveTo(8, y); g.lineTo(212, y); g.stroke(); }
      g.fillStyle = '#26324a'; g.font = 'italic 700 21px Georgia'; g.fillText('ideas (v37)', 14, 36);
      const items = ['tea shop app', 'short film: rain', 'font from the old board', 'sticker wall', 'a game about this shop??', 'QR on tea glasses', 'animate the radio'];
      const crossed = [0, 5];
      g.font = 'italic 16px Georgia';
      items.forEach((t, i) => {
        const y = 72 + i * 26; g.fillStyle = '#26324a'; g.fillText(`${i + 1}. ${t}`, 14, y);
        if (crossed.includes(i)) { g.strokeStyle = '#a3261b'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, y - 6); g.lineTo(14 + g.measureText(`${i + 1}. ${t}`).width, y - 4); g.stroke(); }
        if (i === 3) { g.fillStyle = '#2f6a2a'; g.fillText('✓', 196, y); }
      });
      g.save(); g.translate(196, 250); g.rotate(-0.4); g.fillStyle = '#a3261b'; g.font = 'italic 13px Georgia'; g.fillText('+ more?', -40, 0); g.restore();
      g.fillStyle = '#c0392b'; g.beginPath(); g.arc(110, 10, 6, 0, 7); g.fill(); // the pin
    }, 0.45), 0.15, 0.2, 4.45, 1.52, wallZ + 0.012, 0, 'ideas');
    // a closed sketchbook and a pencil on the radio shelf
    const book = box(0.15, 0.014, 0.2, new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.85 }), SPOTS.radio.x + 0.36, SPOTS.radio.y - 0.143, -3.76, this.dyn);
    book.rotation.y = 0.18; this.story.push({ id: 'sketchbook', obj: book });
    const band = box(0.004, 0.016, 0.2, new THREE.MeshStandardMaterial({ color: 0xc0392b }), SPOTS.radio.x + 0.41, SPOTS.radio.y - 0.143, -3.75, this.dyn); band.rotation.y = 0.18;
    const pencil = cyl(0.004, 0.004, 0.16, new THREE.MeshStandardMaterial({ color: 0xf2c230 }), SPOTS.radio.x + 0.35, SPOTS.radio.y - 0.13, -3.74, this.dyn, 6);
    pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.5;
    void m;
  }

  private colliders() {
    const c = this.col;
    c.add(SHOP.counterMinX, SHOP.counterZ - SHOP.counterDepth / 2, SHOP.counterMaxX, SHOP.counterZ + SHOP.counterDepth / 2, 1.1);
    c.add(-5.6, -4.05, 1.85, -3.2, 1.0);
    c.add(4.1, -4.0, 5.5, -2.8, 1.0);
    c.add(-0.32, -3.12, 0.02, -2.78, 0.9); // gas cylinder
    c.add(-5.15, -2.85, -4.65, -2.35, 0.6); // crates
    c.add(-6.0, -4.5, 6.0, -4.0); // back wall
    c.add(-5.9, -4.3, -5.5, 3.55); c.add(5.5, -4.3, 5.9, 3.55); // side walls
    // posts
    for (const [x, z] of [[-2.8, 3.5], [2.95, 3.5], [-5.65, 5.55], [-1.4, 5.55], [2.55, 5.55], [5.65, 5.55]]) c.add(x - 0.1, z - 0.1, x + 0.1, z + 0.1);
    // tables
    c.addCentered(-4.1, 1.15, 0.85, 0.32, Math.PI / 2, 0.8, 'table'); c.addCentered(-0.75, 1.5, 0.85, 0.32, 0, 0.8, 'table');
    c.add(3.95, 1.15, 4.55, 2.05, 0.7, 'table');
    // outdoor bench
    c.add(-5.1, 5.1, -3.5, 5.4, 0.5);
  }

  setShutterCollider(closed: boolean) {
    this.col.removeTag('shutter');
    if (closed) this.col.add(-5.6, 3.5, 5.6, 3.75, 3, 'shutter');
  }
}

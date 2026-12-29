import * as THREE from 'three';
import { Appearance } from '../data/npcs';
import { makeCanvas, canvasToTexture } from '../world/Textures';

/**
 * Stylised low-poly person built from primitives (slightly exaggerated proportions:
 * big heads, chunky hands). Joints: hips/knees, shoulders/elbows, neck.
 */
export type Pose = 'stand' | 'walk' | 'sit';
export type ArmPose = 'idle' | 'hold' | 'drink' | 'read' | 'gesture' | 'eat' | 'umbrella' | 'phone';

const geoCache = new Map<string, THREE.BufferGeometry>();
function g<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key) as T;
}
const matCache = new Map<string, THREE.Material>();
function mat(color: number, rough = 0.8, extra = ''): THREE.MeshStandardMaterial {
  const k = `${color}-${rough}-${extra}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  return matCache.get(k) as THREE.MeshStandardMaterial;
}
function patternMat(color: number, kind: 'check' | 'stripe'): THREE.MeshStandardMaterial {
  const k = `pat-${color}-${kind}`;
  if (matCache.has(k)) return matCache.get(k) as THREE.MeshStandardMaterial;
  const [c, ctx] = makeCanvas(64, 64);
  const col = new THREE.Color(color);
  ctx.fillStyle = `#${col.getHexString()}`; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  if (kind === 'check') { for (let i = 0; i < 64; i += 16) { ctx.fillRect(i, 0, 5, 64); ctx.fillRect(0, i, 64, 5); } ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 8; i < 64; i += 16) { ctx.fillRect(i, 0, 2, 64); ctx.fillRect(0, i, 64, 2); } }
  else for (let i = 0; i < 64; i += 10) ctx.fillRect(0, i, 64, 3);
  const t = canvasToTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  matCache.set(k, m); return m;
}
function mesh(geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
}

export class CharacterModel {
  root = new THREE.Group();
  body = new THREE.Group();       // hips pivot
  torso = new THREE.Group();
  head = new THREE.Group();
  neck = new THREE.Group();
  legs: { hip: THREE.Group; knee: THREE.Group }[] = [];
  arms: { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group }[] = [];
  skirt?: THREE.Mesh;
  /** Long garments (mundu, saree, kurta) hidden while sitting so they don't cut through the bench. */
  private drapes: THREE.Object3D[] = [];
  mouth: THREE.Mesh;
  umbrella: THREE.Group;
  phone: THREE.Mesh;
  hipY: number;
  pose: Pose = 'stand';
  armPose: ArmPose = 'idle';
  private t = Math.random() * 10;
  talking = 0;
  laughT = 0;
  nodT = 0;
  lookYaw = 0;
  private lookYawCur = 0;
  heat = 0;

  constructor(public ap: Appearance) {
    const s = ap.height, b = ap.build;
    // women: long hair, saree or churidar (the data marks them; older saves/people fall back to the hair)
    const fem = ap.female ?? ap.hairStyle === 'long';
    const gold = mat(0xd4a52a, 0.35);
    const skinM = mat(ap.skin, 0.65);
    const shirtM = ap.shirtPattern && ap.shirtPattern !== 'plain' ? patternMat(ap.shirt, ap.shirtPattern) : mat(ap.shirt, 0.85);
    const lowerM = ap.lowerType === 'lungi' ? patternMat(ap.lower, 'check') : mat(ap.lower, 0.85);
    const hairM = mat(ap.hair, 0.9);
    this.hipY = 0.86 * s;
    this.root.add(this.body);
    this.body.position.y = this.hipY;

    // legs (thigh + shin) — in the lower-garment colour
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(side * 0.1 * b, 0, 0); this.body.add(hip);
      mesh(g('thigh', () => { const c = new THREE.CapsuleGeometry(0.075, 0.3, 3, 8); c.translate(0, -0.2, 0); return c; }), lowerM, hip).scale.set(b, s, b);
      const knee = new THREE.Group(); knee.position.y = -0.42 * s; hip.add(knee);
      mesh(g('shin', () => { const c = new THREE.CapsuleGeometry(0.06, 0.3, 3, 8); c.translate(0, -0.2, 0); return c; }), ap.lowerType === 'trousers' || ap.lowerType === 'churidar' ? lowerM : skinM, knee).scale.set(b, s, b);
      const foot = mesh(g('foot', () => new THREE.BoxGeometry(0.1, 0.05, 0.22)), mat(0x2a1a10, 0.7), knee, 0, -0.42 * s, 0.05); void foot;
      this.legs.push({ hip, knee });
    }
    // skirt-like garments (mundu / lungi / saree) when standing
    if (ap.lowerType === 'mundu' || ap.lowerType === 'lungi' || ap.lowerType === 'saree') {
      const len = ap.lowerType === 'saree' ? 0.86 : 0.78;
      const sk = new THREE.Mesh(g(`skirt-${len}`, () => { const c = new THREE.CylinderGeometry(0.2, 0.25, len, 12, 1, true); c.translate(0, -len / 2 + 0.05, 0); return c; }), lowerM);
      (sk.material as THREE.Material).side = THREE.DoubleSide;
      sk.scale.set(b, s, b); sk.castShadow = true; this.body.add(sk); this.skirt = sk; this.drapes.push(sk);
      // mundu fold at the waist
      if (ap.lowerType !== 'saree') mesh(g('fold', () => new THREE.TorusGeometry(0.19, 0.025, 4, 12)), lowerM, this.body, 0, 0.04, 0).rotation.x = Math.PI / 2;
    }
    // torso
    this.body.add(this.torso);
    if (fem) {
      // a slighter, straighter build with narrower shoulders; no emphasis on the body itself
      const tor = mesh(g('torsoF2', () => {
        const pts = [[0.178, 0.02], [0.168, 0.12], [0.16, 0.24], [0.162, 0.36], [0.16, 0.45], [0.148, 0.52], [0.128, 0.57]].map(([r, y]) => new THREE.Vector2(r, y));
        const c = new THREE.LatheGeometry(pts, 14); c.computeVertexNormals(); return c;
      }), shirtM, this.torso);
      tor.scale.set(b, s, b * 0.82);
      mesh(g('shouldersF', () => new THREE.SphereGeometry(0.18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), shirtM, this.torso, 0, 0.55 * s, 0).scale.set(b * 0.98, 0.38, b * 0.78);
    } else {
      const tor = mesh(g('torso', () => { const c = new THREE.CylinderGeometry(0.21, 0.18, 0.55, 10); c.translate(0, 0.3, 0); return c; }), shirtM, this.torso);
      tor.scale.set(b * 1.05, s, b * 0.8);
      mesh(g('shoulders', () => new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), shirtM, this.torso, 0, 0.56 * s, 0).scale.set(b * 1.05, 0.4, b * 0.8);
    }
    if (fem && ap.lowerType === 'churidar') {
      // knee-length kurta flaring from the waist, with side slits suggested by two darker panels, and a dupatta
      const kurta = new THREE.Mesh(g('kurta', () => { const c = new THREE.CylinderGeometry(0.19, 0.25, 0.46, 14, 1, true); c.translate(0, -0.2, 0); return c; }), shirtM);
      (kurta.material as THREE.Material).side = THREE.DoubleSide; kurta.scale.set(b, s, b * 0.9); kurta.castShadow = true; this.body.add(kurta); this.drapes.push(kurta);
      const dup = mat(ap.lower === 0xe8e0d0 ? 0xc8506e : ap.lower, 0.9);
      const d1 = mesh(g('dupatta', () => new THREE.TorusGeometry(0.17, 0.028, 5, 16, Math.PI)), dup, this.torso, 0, 0.52 * s, 0.04); d1.rotation.set(-0.35, 0, Math.PI); d1.scale.set(b, 1, b * 0.9);
      for (const sx of [-1, 1]) { const tail = mesh(g('duptail', () => new THREE.BoxGeometry(0.07, 0.42, 0.02)), dup, this.torso, sx * 0.17 * b, 0.33 * s, -0.11 * b); tail.rotation.x = 0.08; }
    }
    if (ap.lowerType === 'saree') { // pallu over the shoulder
      const p = mesh(g('pallu', () => new THREE.BoxGeometry(0.12, 0.7, 0.3)), lowerM, this.torso, 0.06, 0.32 * s, 0); p.rotation.z = 0.55; p.scale.set(1, s, b);
    }
    if (ap.towel) {
      // a thorthu (thin cotton towel) over the left shoulder, hanging down the chest and the back
      const key = `towel5-${s}-${b}`, mk = (t0: number, t1: number, lift: number) => g(`${key}-${t0}`, () => {
        const x = -0.12 * b, zf = 0.142 * b + 0.01, top = 0.56 * s + 0.088;
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, 0.3 * s, zf + 0.004), new THREE.Vector3(x, 0.46 * s, zf + 0.002), new THREE.Vector3(x, 0.56 * s + 0.05, 0.136 * b),
          new THREE.Vector3(x, top, 0), new THREE.Vector3(x, 0.56 * s + 0.05, -0.136 * b), new THREE.Vector3(x, 0.46 * s, -zf - 0.002), new THREE.Vector3(x, 0.26 * s, -zf - 0.006),
        ]);
        const pos: number[] = [], idx: number[] = [], N = Math.max(2, Math.round(40 * (t1 - t0))), w = 0.11;
        for (let i = 0; i <= N; i++) {
          const p = path.getPoint(t0 + (t1 - t0) * (i / N)), out = new THREE.Vector3(0, p.y - 0.45 * s, p.z).normalize().multiplyScalar(lift);
          // across the top of the shoulder the cloth follows its curve: the outer edge drops, the inner edge rises a little
          const f = Math.max(0, 1 - Math.abs(p.z) / (0.15 * b)) ** 0.7;
          pos.push(p.x - w / 2 + out.x, p.y + out.y - 0.032 * f, p.z + out.z, p.x + w / 2 + out.x, p.y + out.y + 0.006 * f, p.z + out.z);
          if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        return geo;
      });
      const towelM = new THREE.MeshStandardMaterial({ color: 0xf4f0e0, roughness: 0.95, side: THREE.DoubleSide });
      mesh(mk(0, 1, 0), towelM, this.torso);
      // the woven stripe near each end
      const stripe = new THREE.MeshStandardMaterial({ color: 0xb8402e, roughness: 0.9, side: THREE.DoubleSide });
      mesh(mk(0.05, 0.09, 0.002), stripe, this.torso);
      mesh(mk(0.91, 0.95, 0.002), stripe, this.torso);
    }
    if (ap.bag) {
      const bag = mesh(g('bag', () => new THREE.BoxGeometry(0.08, 0.25, 0.3)), mat(ap.bag, 0.7), this.torso, 0.24 * b, 0.05, 0); void bag;
      const strap = mesh(g('strap', () => new THREE.BoxGeometry(0.03, 0.8, 0.02)), mat(ap.bag, 0.7), this.torso, 0.02, 0.32 * s, 0.13 * b); strap.rotation.z = -0.65;
    }
    // neck + head (slightly big for a toy-like look)
    this.neck.position.y = 0.6 * s; this.torso.add(this.neck);
    mesh(g('neckc', () => new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8)), skinM, this.neck, 0, 0.04, 0);
    this.head.position.y = 0.2; this.neck.add(this.head);
    mesh(g('head', () => new THREE.SphereGeometry(0.135, 14, 10)), skinM, this.head).scale.set(1, 1.12, 1.02);
    mesh(g('nose', () => new THREE.ConeGeometry(0.022, 0.06, 5)), skinM, this.head, 0, -0.01, 0.135).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) {
      mesh(g('eye', () => new THREE.SphereGeometry(0.014, 6, 4)), mat(0x111111, 0.3), this.head, sx * 0.045, 0.03, 0.122);
      mesh(g('ear', () => new THREE.SphereGeometry(0.03, 6, 4)), skinM, this.head, sx * 0.135, 0.0, 0).scale.set(0.5, 1, 0.8);
      mesh(g('brow', () => new THREE.BoxGeometry(0.045, 0.01, 0.01)), hairM, this.head, sx * 0.047, 0.065, 0.127).scale.set(fem ? 0.9 : 1, fem ? 0.6 : 1, 1);
    }
    this.mouth = mesh(g('mouth', () => new THREE.BoxGeometry(0.05, 0.012, 0.01)), mat(fem ? 0x8a2a3a : 0x3a1a14, 0.5), this.head, 0, -0.065, 0.128);
    if (fem) {
      this.mouth.scale.set(0.9, 1.5, 1);
      for (const sx of [-1, 1]) {
        // kajal: a thin dark wing above each eye, and finer brows
        const k = mesh(g('kajal', () => new THREE.BoxGeometry(0.036, 0.006, 0.006)), mat(0x0a0606, 0.4), this.head, sx * 0.047, 0.042, 0.126); k.rotation.z = sx * -0.18;
        // jhumka-style earrings
        mesh(g('earstud', () => new THREE.SphereGeometry(0.011, 6, 4)), gold, this.head, sx * 0.14, -0.03, 0.01);
        mesh(g('jhumka', () => { const c = new THREE.ConeGeometry(0.016, 0.026, 8); c.rotateX(Math.PI); return c; }), gold, this.head, sx * 0.14, -0.055, 0.01);
      }
      mesh(g('bindi', () => new THREE.CircleGeometry(0.011, 10)), mat(0xa0101a, 0.5), this.head, 0, 0.078, 0.1365);
    }
    if (ap.moustache) mesh(g('mous', () => new THREE.BoxGeometry(0.08, 0.02, 0.02)), hairM, this.head, 0, -0.04, 0.132);
    if (ap.beard) mesh(g('beard', () => new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), hairM, this.head, 0, -0.02, 0.025).scale.set(1.05, 0.9, 1);
    if (ap.specs) {
      for (const sx of [-1, 1]) mesh(g('lens', () => new THREE.TorusGeometry(0.03, 0.005, 4, 12)), mat(0x222222, 0.4), this.head, sx * 0.047, 0.03, 0.14);
      mesh(g('bridge', () => new THREE.BoxGeometry(0.035, 0.006, 0.006)), mat(0x222222, 0.4), this.head, 0, 0.035, 0.142);
    }
    // hair styles
    const cap = g('hair', () => new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.1));
    switch (ap.hairStyle) {
      case 'short': case 'side': mesh(cap, hairM, this.head, 0, 0.015, -0.01).scale.set(1.02, 1.1, 1.05); break;
      case 'grey': mesh(cap, hairM, this.head, 0, 0.0, -0.015).scale.set(1.0, 1.0, 1.02); break;
      case 'bald': mesh(g('baldring2', () => { const t = new THREE.TorusGeometry(0.132, 0.032, 5, 14, Math.PI * 1.1); t.rotateX(Math.PI / 2); t.rotateY(Math.PI - 0.05 * Math.PI); return t; }), hairM, this.head, 0, 0.03, -0.01); break;
      case 'long': {
        mesh(cap, hairM, this.head, 0, 0.015, -0.01).scale.set(1.06, 1.14, 1.08);
        // hair falling behind the head (back half only, so it never covers the face)
        mesh(g('hairback2', () => new THREE.SphereGeometry(0.15, 12, 8, Math.PI * 1.08, Math.PI * 0.84, Math.PI * 0.3, Math.PI * 0.6)), hairM, this.head, 0, -0.035, -0.02).scale.set(1.04, 1.25, 1.02);
        // long hair down the back, past the shoulders
        mesh(g('hairfall', () => { const c = new THREE.CapsuleGeometry(0.1, 0.26, 4, 10); c.scale(1.25, 1, 0.45); return c; }), hairM, this.head, 0, -0.27, -0.1).rotation.x = 0.1;
        // and locks falling past the ears to the shoulders, beside (never over) the face
        for (const sx of [-1, 1]) { const lk = mesh(g('lock', () => new THREE.CapsuleGeometry(0.032, 0.2, 3, 8)), hairM, this.head, sx * 0.148, -0.13, -0.045); lk.rotation.z = sx * 0.12; lk.rotation.x = 0.15; }
        // centre parting
        mesh(g('parting', () => new THREE.BoxGeometry(0.006, 0.004, 0.11)), mat(0xa0101a, 0.6), this.head, 0, 0.162, 0.035).rotation.x = -0.25;
        const pl = mesh(g('plait2', () => new THREE.CapsuleGeometry(0.042, 0.46, 3, 8)), hairM, this.head, 0, -0.27, -0.14); pl.rotation.x = 0.12;
        if (ap.lowerType === 'saree') mesh(g('jasmine', () => new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI)), mat(0xfaf8f0, 0.8), this.head, 0, -0.02, -0.16).rotation.x = Math.PI / 2;
        break;
      }
    }
    if (ap.cap) { mesh(g('cap', () => new THREE.CylinderGeometry(0.13, 0.15, 0.08, 12)), mat(ap.cap, 0.8), this.head, 0, 0.12, 0); mesh(g('visor', () => new THREE.BoxGeometry(0.2, 0.01, 0.1)), mat(ap.cap, 0.8), this.head, 0, 0.09, 0.15); }

    // arms: shoulder → elbow → hand
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group(); shoulder.position.set(side * (fem ? 0.2 : 0.24) * b, (fem ? 0.52 : 0.53) * s, 0); this.torso.add(shoulder);
      const ab = fem ? b * 0.85 : b;
      mesh(g('uarm', () => { const c = new THREE.CapsuleGeometry(0.055, 0.2, 3, 8); c.translate(0, -0.14, 0); return c; }), shirtM, shoulder).scale.set(ab, s, ab);
      const elbow = new THREE.Group(); elbow.position.y = -0.29 * s; shoulder.add(elbow);
      mesh(g('farm', () => { const c = new THREE.CapsuleGeometry(0.045, 0.2, 3, 8); c.translate(0, -0.13, 0); return c; }), skinM, elbow).scale.set(ab, s, ab);
      const hand = new THREE.Group(); hand.position.y = -0.28 * s; elbow.add(hand);
      mesh(g('hand', () => new THREE.SphereGeometry(0.05, 8, 6)), skinM, hand).scale.set(fem ? 0.78 : 0.9, fem ? 1.0 : 1.1, fem ? 0.62 : 0.7);
      if (fem) for (let i = 0; i < 2; i++) { const bg = mesh(g('bangle', () => new THREE.TorusGeometry(0.045, 0.007, 4, 12)), i ? mat(0xb01830, 0.4) : gold, elbow, 0, -0.24 * s + i * 0.018, 0); bg.rotation.x = Math.PI / 2; }
      this.arms.push({ shoulder, elbow, hand });
    }
    // umbrella (classic black) — shown in rain
    this.umbrella = new THREE.Group();
    const canopy = new THREE.Mesh(g('umb', () => new THREE.ConeGeometry(0.55, 0.3, 10, 1, true)), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6, side: THREE.DoubleSide }));
    canopy.position.y = 0.55; canopy.castShadow = true; this.umbrella.add(canopy);
    mesh(g('umbstick', () => new THREE.CylinderGeometry(0.008, 0.008, 0.75, 4)), mat(0x333333, 0.5), this.umbrella, 0, 0.25, 0);
    this.umbrella.visible = false;
    this.arms[1].hand.add(this.umbrella);
    this.phone = mesh(g('phone', () => new THREE.BoxGeometry(0.06, 0.12, 0.01)), mat(0x111111, 0.3), this.arms[0].hand, 0, -0.04, 0.04);
    this.phone.visible = false;
    this.root.traverse((o) => { o.userData.npc = true; });
  }

  /** Right hand (for held items). */
  get rightHand() { return this.arms[1].hand; }
  get leftHand() { return this.arms[0].hand; }

  update(dt: number, speed: number) {
    this.t += dt;
    const t = this.t;
    const L = this.legs, A = this.arms;
    const sitting = this.pose === 'sit';
    for (const d of this.drapes) d.visible = !sitting;
    // legs
    if (this.pose === 'walk') {
      const ph = t * (4.5 + speed * 2.2);
      const sw = Math.min(0.55, 0.25 + speed * 0.2);
      L[0].hip.rotation.x = Math.sin(ph) * sw; L[1].hip.rotation.x = -Math.sin(ph) * sw;
      L[0].knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.6; L[1].knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.6;
      this.body.position.y = this.hipY + Math.abs(Math.cos(ph)) * 0.03;
    } else if (sitting) {
      for (const l of L) { l.hip.rotation.x = -1.45; l.knee.rotation.x = 1.5; }
      this.body.position.y = this.hipY;
    } else {
      for (const l of L) { l.hip.rotation.x *= 0.8; l.knee.rotation.x *= 0.8; }
      this.body.position.y = this.hipY + Math.sin(t * 1.6) * 0.004;
    }
    // breathing / heat sway
    this.torso.rotation.x = sitting ? 0.06 : 0.02 + Math.sin(t * 1.6) * 0.01;
    this.torso.rotation.z = this.heat > 1 ? Math.sin(t * 6) * 0.03 * this.heat : 0;
    // arms
    const [Lft, Rgt] = A;
    const target = (a: typeof Lft, sx: number, sz: number, ex: number) => {
      a.shoulder.rotation.x += (sx - a.shoulder.rotation.x) * Math.min(1, dt * 8);
      a.shoulder.rotation.z += (sz - a.shoulder.rotation.z) * Math.min(1, dt * 8);
      a.elbow.rotation.x += (ex - a.elbow.rotation.x) * Math.min(1, dt * 8);
    };
    const swing = this.pose === 'walk' ? Math.sin(t * (4.5 + speed * 2.2)) * 0.45 : 0;
    switch (this.armPose) {
      case 'idle': target(Lft, -swing, 0.08, -0.15); target(Rgt, swing, -0.08, -0.15); break;
      case 'hold': target(Lft, -swing, 0.08, -0.15); target(Rgt, -0.35, -0.1, -1.25); break;
      case 'drink': { const sip = (Math.sin(t * 0.7) > 0.6) ? 1 : 0; target(Lft, sitting ? -0.4 : -swing, 0.1, sitting ? -0.9 : -0.15); target(Rgt, -0.5 - sip * 0.55, -0.25 - sip * 0.1, -1.4 - sip * 0.6); break; }
      case 'eat': { const bite = Math.sin(t * 1.3) > 0.4 ? 1 : 0; target(Lft, -0.3, 0.1, -1.0); target(Rgt, -0.5 - bite * 0.6, -0.3, -1.3 - bite * 0.7); break; }
      case 'read': target(Lft, -0.75, 0.25, -1.1); target(Rgt, -0.75, -0.25, -1.1); break;
      case 'gesture': { const w = Math.sin(t * 5.5); target(Lft, -0.4 + w * 0.3, 0.4 + w * 0.2, -1.0); target(Rgt, -0.8 - w * 0.5, -0.3, -0.8 + w * 0.4); break; }
      case 'umbrella': target(Lft, -swing, 0.08, -0.15); target(Rgt, -0.25, -0.12, -1.75); break;
      case 'phone': target(Lft, -0.4, 0.2, -1.4); target(Rgt, swing, -0.08, -0.15); break;
    }
    this.umbrella.visible = this.armPose === 'umbrella';
    this.phone.visible = this.armPose === 'phone';
    if (this.armPose === 'umbrella') this.umbrella.rotation.x = 1.2;
    // head: look + nod + laugh + talk
    this.lookYawCur += (this.lookYaw - this.lookYawCur) * Math.min(1, dt * 4);
    this.head.rotation.y = this.lookYawCur;
    let hx = 0;
    if (this.nodT > 0) { this.nodT -= dt; hx = Math.sin(this.nodT * 12) * 0.15; }
    if (this.laughT > 0) { this.laughT -= dt; hx = -0.15 + Math.sin(this.laughT * 30) * 0.06; this.torso.rotation.x += Math.sin(this.laughT * 25) * 0.04; }
    if (this.armPose === 'read') hx = 0.35;
    this.head.rotation.x = hx;
    if (this.talking > 0) { this.talking -= dt; this.mouth.scale.y = 1 + Math.abs(Math.sin(t * 18)) * 2.5; } else this.mouth.scale.y = 1;
  }
}

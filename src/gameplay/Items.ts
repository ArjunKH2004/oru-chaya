import * as THREE from 'three';
import { DRINKS, DrinkId, SnackId } from '../data/foods';
import { friedTexture } from '../world/Textures';

/** 3D models for the snacks and the tea glass (custom low-poly, used in the cabinet, hands and tables). */
let snackMats: Record<string, THREE.MeshStandardMaterial> | null = null;
function mats() {
  if (snackMats) return snackMats;
  const fm = (base: string, spots: string, rough = 0.75) => new THREE.MeshStandardMaterial({ map: friedTexture(base, spots), roughness: rough });
  snackMats = {
    pazham: fm('#d68a2a', 'rgba(120,60,10,0.5)', 0.55),
    parippu: fm('#b8742e', 'rgba(70,40,10,0.6)'),
    uzhunnu: fm('#c98a3c', 'rgba(110,60,20,0.45)'),
    bonda: fm('#a8642a', 'rgba(60,30,10,0.6)'),
    baji: fm('#d89a3a', 'rgba(130,80,20,0.5)', 0.6),
    puffs: fm('#e8b866', 'rgba(170,110,40,0.4)', 0.65),
    chilli: new THREE.MeshStandardMaterial({ color: 0x2f7a2a, roughness: 0.6 }),
  };
  return snackMats;
}

export function snackMesh(id: SnackId): THREE.Object3D {
  const m = mats();
  let mesh: THREE.Mesh;
  switch (id) {
    case 'pazhampori': { // long, flattish, batter-fried banana slice
      const g = new THREE.CapsuleGeometry(0.035, 0.12, 4, 8); g.rotateZ(Math.PI / 2); g.scale(1, 0.45, 1.1);
      mesh = new THREE.Mesh(g, m.pazham); break;
    }
    case 'parippuvada': { // flat, rough disc
      const g = new THREE.CylinderGeometry(0.045, 0.048, 0.022, 9); const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (Math.random() - 0.5) * 0.006);
      g.computeVertexNormals(); mesh = new THREE.Mesh(g, m.parippu); break;
    }
    case 'uzhunnuvada': { // doughnut
      const g = new THREE.TorusGeometry(0.035, 0.019, 6, 12); g.rotateX(Math.PI / 2); g.scale(1, 0.75, 1);
      mesh = new THREE.Mesh(g, m.uzhunnu); break;
    }
    case 'bonda': { const g = new THREE.IcosahedronGeometry(0.038, 1); mesh = new THREE.Mesh(g, m.bonda); break; }
    case 'baji': { // chilli baji: long thin, with a green stem
      const g = new THREE.CapsuleGeometry(0.02, 0.1, 3, 6); g.rotateZ(Math.PI / 2); g.scale(1, 0.8, 0.9);
      mesh = new THREE.Mesh(g, m.baji);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.03, 5), m.chilli); stem.rotation.z = Math.PI / 2; stem.position.x = 0.075; mesh.add(stem);
      break;
    }
    case 'puffs': { // triangular flaky pastry
      const s = new THREE.Shape(); s.moveTo(-0.05, -0.03); s.lineTo(0.05, -0.03); s.lineTo(0, 0.05); s.lineTo(-0.05, -0.03);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
      g.rotateX(-Math.PI / 2); g.translate(0, 0, 0); mesh = new THREE.Mesh(g, m.puffs); break;
    }
  }
  mesh.castShadow = true;
  const grp = new THREE.Group(); grp.add(mesh); grp.userData.snack = id;
  return grp;
}

const glassMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false });
const dirtyMat = new THREE.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.4, transparent: true, opacity: 0.5, depthWrite: false });

/** The classic ribbed tea glass. `fill` 0..1 controls liquid level. */
export class TeaGlass {
  group = new THREE.Group();
  liquid: THREE.Mesh;
  foam: THREE.Mesh;
  shell: THREE.Mesh;
  drink: DrinkId | null = null;
  dirty = false;
  private _fill = 0;
  constructor() {
    const shellG = new THREE.CylinderGeometry(0.034, 0.026, 0.1, 12, 1, true); shellG.translate(0, 0.05, 0);
    this.shell = new THREE.Mesh(shellG, glassMat);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 12), glassMat); base.position.y = 0.004;
    this.liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.025, 1, 12), new THREE.MeshStandardMaterial({ color: 0xc9945a, roughness: 0.3 }));
    this.foam = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), new THREE.MeshStandardMaterial({ color: 0xe8d2b0, roughness: 0.8 }));
    this.foam.rotation.x = -Math.PI / 2;
    this.group.add(this.shell, base, this.liquid, this.foam);
    this.group.userData.teaGlass = this;
    this.fill = 0;
  }
  get fill() { return this._fill; }
  set fill(v: number) {
    this._fill = v;
    const h = Math.max(0.0001, v * 0.088);
    this.liquid.scale.y = h; this.liquid.position.y = 0.008 + h / 2;
    this.liquid.visible = v > 0.01;
    this.foam.position.y = 0.008 + h + 0.0005; this.foam.visible = v > 0.05 && (this.drink === 'chaya' || this.drink === 'kaapi');
    const r = 0.025 + (0.031 - 0.025) * v; this.foam.scale.setScalar(r / 0.031);
  }
  setDrink(d: DrinkId | null) {
    this.drink = d;
    if (d) {
      const lm = this.liquid.material as THREE.MeshStandardMaterial; lm.color.setHex(DRINKS[d].color);
      lm.transparent = d === 'vellam' || d === 'kattan'; lm.opacity = d === 'vellam' ? 0.35 : 0.85;
      (this.foam.material as THREE.MeshStandardMaterial).color.setHex(d === 'kaapi' ? 0xb08060 : 0xe8d2b0);
    }
    this.fill = this._fill;
  }
  setDirty(v: boolean) { this.dirty = v; this.shell.material = v ? dirtyMat : glassMat; }
}

/** A steel tumbler (used for water). */
export function tumbler(steel: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(0.035, 0.03, 0.1, 12, 1, true); g.translate(0, 0.05, 0);
  const m = new THREE.Mesh(g, steel); m.castShadow = true; return m;
}

/** Currency: folded note or a stack of coins. */
export function moneyMesh(amount: number): THREE.Group {
  const g = new THREE.Group();
  const notes = amount >= 50 ? 1 + (amount >= 100 ? 1 : 0) : amount >= 20 ? 1 : 0;
  const noteMat = new THREE.MeshStandardMaterial({ color: amount >= 100 ? 0x9a8ac8 : amount >= 50 ? 0x5ab0c8 : 0xe0a080, roughness: 0.9 });
  for (let i = 0; i < notes; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.003, 0.065), noteMat); n.position.set(i * 0.02, 0.002 + i * 0.003, i * 0.01); n.rotation.y = (Math.random() - 0.5) * 0.6; g.add(n); }
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xcfcfc0, metalness: 0.9, roughness: 0.3 });
  const coins = Math.min(5, Math.ceil((amount % 20) / 2) || (notes ? 0 : 2));
  for (let i = 0; i < coins; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.003, 10), coinMat); c.position.set(0.07 + (i % 2) * 0.026, 0.002 + Math.floor(i / 2) * 0.003, 0.03); g.add(c); }
  return g;
}

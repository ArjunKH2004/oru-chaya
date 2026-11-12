import * as THREE from 'three';
import { radialTexture } from './Textures';

/** Lightweight pooled steam puffs (sprites). */
export class Steam {
  private sprites: THREE.Sprite[] = [];
  private data: { life: number; max: number; vel: THREE.Vector3; size: number }[] = [];
  private mat: THREE.SpriteMaterial;
  private emitters: { pos: () => THREE.Vector3 | null; rate: number; acc: number; size: number }[] = [];
  constructor(private scene: THREE.Scene, n = 90) {
    this.mat = new THREE.SpriteMaterial({ map: radialTexture('rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'), depthWrite: false, transparent: true, opacity: 0.5 });
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(this.mat.clone()); s.visible = false; s.renderOrder = 3; scene.add(s);
      this.sprites.push(s); this.data.push({ life: 0, max: 1, vel: new THREE.Vector3(), size: 0.1 });
    }
  }
  addEmitter(pos: () => THREE.Vector3 | null, rate = 4, size = 0.12) { const e = { pos, rate, acc: 0, size }; this.emitters.push(e); return e; }
  removeEmitter(e: object) { this.emitters = this.emitters.filter((x) => x !== e); }
  puff(p: THREE.Vector3, size = 0.12) {
    const i = this.data.findIndex((d) => d.life <= 0); if (i < 0) return;
    const d = this.data[i]; d.life = d.max = 1.4 + Math.random() * 1.2; d.size = size;
    d.vel.set((Math.random() - 0.5) * 0.06, 0.18 + Math.random() * 0.12, (Math.random() - 0.5) * 0.06);
    const s = this.sprites[i]; s.position.copy(p); s.visible = true;
  }
  update(dt: number) {
    for (const e of this.emitters) {
      const p = e.pos(); if (!p) continue;
      e.acc += dt * e.rate; while (e.acc > 1) { e.acc -= 1; this.puff(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.03)), e.size); }
    }
    for (let i = 0; i < this.data.length; i++) {
      const d = this.data[i]; if (d.life <= 0) continue;
      d.life -= dt; const s = this.sprites[i];
      if (d.life <= 0) { s.visible = false; continue; }
      const k = 1 - d.life / d.max;
      s.position.addScaledVector(d.vel, dt); d.vel.x += (Math.random() - 0.5) * dt * 0.1;
      s.scale.setScalar(d.size * (0.6 + k * 2.2));
      (s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.35;
    }
  }
}

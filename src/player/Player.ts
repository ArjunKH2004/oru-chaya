import * as THREE from 'three';
import { InputManager } from '../core/InputManager';
import { Collision } from '../core/Collision';
import { groundHeight, SHOP } from '../world/Layout';
import { Sfx } from '../audio/Synth';
import { clamp, lerp } from '../core/Random';
import { Save } from '../core/Save';

/** First-person controller: walk/run, mouse look, sitting, gentle head-bob and footsteps. */
export class Player {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = Math.PI;      // facing -Z (towards the stove) initially
  pitch = -0.08;
  eye = 1.62;
  radius = 0.28;
  sitting: { pos: THREE.Vector3; rotY: number; height: number; id: string } | null = null;
  frozen = 0;          // seconds of locked movement (short animations)
  private bob = 0;
  private stepAcc = 0;
  private vy = 0;
  private jumpY = 0;
  wetness = 0;
  onStand?: () => void;

  constructor(public camera: THREE.PerspectiveCamera, private input: InputManager, private col: Collision) {}

  sit(seat: { pos: THREE.Vector3; rotY: number; height: number; id: string }) {
    this.sitting = seat;
    this.yaw = seat.rotY + Math.PI; // camera yaw convention: yaw=0 looks -Z
    Sfx.scrape(seat.pos);
  }
  stand() {
    if (!this.sitting) return;
    const s = this.sitting; this.sitting = null;
    // step out in front of the seat
    const fwd = new THREE.Vector3(Math.sin(s.rotY), 0, Math.cos(s.rotY));
    this.pos.copy(s.pos).addScaledVector(fwd, 0.55);
    const [x, z] = this.col.resolve(this.pos.x, this.pos.z, this.radius);
    this.pos.x = x; this.pos.z = z;
    this.onStand?.();
  }

  /** Set by the zoom: < 1 while zoomed in. */
  lookScale = 1;
  get underRoof() { return this.pos.x > SHOP.minX - 0.4 && this.pos.x < SHOP.maxX + 0.4 && this.pos.z > SHOP.backZ - 0.5 && this.pos.z < SHOP.verandahZ + 0.1; }
  get insideShop() { return this.pos.x > SHOP.minX && this.pos.x < SHOP.maxX && this.pos.z > SHOP.backZ && this.pos.z < SHOP.frontZ; }
  get behindCounter() { return this.pos.z < SHOP.counterZ - 0.3 && this.insideShop; }

  update(dt: number, wet: number) {
    // zoomed in: look slows down with the zoom, so aiming stays steady (like OptiFine)
    const sens = 0.0022 * Save.settings.sensitivity * this.lookScale;
    this.yaw -= this.input.mouseDX * sens;
    this.pitch -= this.input.mouseDY * sens * (Save.settings.invertY ? -1 : 1);
    this.yaw -= this.input.lookDX * this.lookScale; this.pitch -= this.input.lookDY * this.lookScale * (Save.settings.invertY ? -1 : 1);
    // touch look
    this.pitch = clamp(this.pitch, -1.45, 1.35);

    let eyeH = this.eye;
    if (this.sitting) {
      if (this.input.hit('KeyW') || this.input.hit('KeyS') || this.input.hit('KeyA') || this.input.hit('KeyD') || this.input.hit('Space')) this.stand();
    }
    if (this.sitting) {
      this.pos.lerp(this.sitting.pos, Math.min(1, dt * 8));
      eyeH = this.sitting.height + 0.72;
      this.pos.y = groundHeight(this.pos.x, this.pos.z);
    } else {
      const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const r = new THREE.Vector3(-f.z, 0, f.x);
      const wish = new THREE.Vector3();
      if (this.frozen <= 0) {
        if (this.input.down('KeyW') || this.input.down('ArrowUp')) wish.add(f);
        if (this.input.down('KeyS') || this.input.down('ArrowDown')) wish.sub(f);
        if (this.input.down('KeyD') || this.input.down('ArrowRight')) wish.add(r);
        if (this.input.down('KeyA') || this.input.down('ArrowLeft')) wish.sub(r);
        wish.x += r.x * this.input.touchMove.x + f.x * this.input.touchMove.y;
        wish.z += r.z * this.input.touchMove.x + f.z * this.input.touchMove.y;
      }
      const run = this.input.down('ShiftLeft') || this.input.down('ShiftRight') || this.input.touchRun;
      const speed = run ? 4.3 : 2.3;
      if (wish.lengthSq() > 1) wish.normalize();
      wish.multiplyScalar(speed);
      this.vel.x = lerp(this.vel.x, wish.x, Math.min(1, dt * 10));
      this.vel.z = lerp(this.vel.z, wish.z, Math.min(1, dt * 10));
      let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
      [nx, nz] = this.col.resolve(nx, nz, this.radius, this.jumpY);
      nx = clamp(nx, -46, 46); nz = clamp(nz, -20, 33);
      this.pos.x = nx; this.pos.z = nz;
      const gy = groundHeight(nx, nz);
      this.pos.y = lerp(this.pos.y, gy, Math.min(1, dt * 14));
      // jump
      if (this.input.hit('Space') && this.jumpY <= 0.001 && this.frozen <= 0) this.vy = 3.2;
      this.vy -= 9.8 * dt; this.jumpY = Math.max(0, this.jumpY + this.vy * dt); if (this.jumpY === 0) this.vy = 0;
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.3 && this.jumpY === 0) {
        this.bob += dt * sp * 2.6;
        this.stepAcc += sp * dt;
        if (this.stepAcc > (run ? 0.85 : 0.68)) { this.stepAcc = 0; Sfx.step(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z), this.underRoof ? 0 : wet, run ? 0.16 : 0.1); }
      } else this.bob *= 0.9;
    }
    this.frozen = Math.max(0, this.frozen - dt);
    const bobY = Math.sin(this.bob * 2) * 0.025, bobX = Math.cos(this.bob) * 0.015;
    this.camera.position.set(this.pos.x + bobX * Math.cos(this.yaw), this.pos.y + eyeH + bobY + this.jumpY, this.pos.z - bobX * Math.sin(this.yaw));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  forward(): THREE.Vector3 { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion); }
}

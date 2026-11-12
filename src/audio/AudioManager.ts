import * as THREE from 'three';
import { Save } from '../core/Save';

/**
 * All audio in Oru Chaya is synthesised at runtime with the Web Audio API
 * (original sound design — no copyrighted recordings).
 */
export class AudioManager {
  ctx!: AudioContext;
  master!: GainNode;
  sfx!: GainNode;
  ambient!: GainNode;
  radio!: GainNode;
  dialogue!: GainNode;
  noise!: AudioBuffer;
  brown!: AudioBuffer;
  ready = false;
  private listenerPos = new THREE.Vector3();

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    this.sfx = this.bus(); this.ambient = this.bus(); this.radio = this.bus(); this.dialogue = this.bus();
    this.noise = this.makeNoise(false);
    this.brown = this.makeNoise(true);
    this.ready = true;
    this.applyVolumes();
  }
  private bus() { const g = this.ctx.createGain(); g.connect(this.master); return g; }
  applyVolumes() {
    if (!this.ready) return;
    const s = Save.settings;
    this.master.gain.value = s.master;
    this.ambient.gain.value = s.ambient;
    this.radio.gain.value = s.radio;
    this.dialogue.gain.value = s.dialogue;
    this.sfx.gain.value = 0.9;
  }
  resume() { if (this.ready && this.ctx.state !== 'running') this.ctx.resume(); }
  get now() { return this.ctx.currentTime; }

  private makeNoise(brown: boolean): AudioBuffer {
    const len = this.ctx.sampleRate * 3;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }

  updateListener(cam: THREE.Camera) {
    if (!this.ready) return;
    const l = this.ctx.listener;
    const p = new THREE.Vector3(); cam.getWorldPosition(p);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const t = this.ctx.currentTime;
    this.listenerPos.copy(p);
    if (l.positionX) {
      l.positionX.setTargetAtTime(p.x, t, 0.02); l.positionY.setTargetAtTime(p.y, t, 0.02); l.positionZ.setTargetAtTime(p.z, t, 0.02);
      l.forwardX.setTargetAtTime(f.x, t, 0.02); l.forwardY.setTargetAtTime(f.y, t, 0.02); l.forwardZ.setTargetAtTime(f.z, t, 0.02);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      (l as any).setPosition(p.x, p.y, p.z);
      (l as any).setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }
  get listener() { return this.listenerPos; }

  /** A positional panner node routed into the given bus. */
  panner(pos: THREE.Vector3, bus: AudioNode, refDistance = 2, rolloff = 1.2): PannerNode {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = refDistance;
    p.rolloffFactor = rolloff;
    p.maxDistance = 200;
    this.setPannerPos(p, pos);
    p.connect(bus);
    return p;
  }
  setPannerPos(p: PannerNode, pos: THREE.Vector3) {
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else (p as any).setPosition(pos.x, pos.y, pos.z);
  }
  noiseSource(brown = false, loop = true): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = brown ? this.brown : this.noise; s.loop = loop;
    s.loopStart = Math.random() * 2; s.loopEnd = s.loopStart + 0.9;
    if (loop) { s.loopStart = 0; s.loopEnd = 3; }
    return s;
  }
  /** Output destination: either positional (pos given) or direct into bus. */
  out(bus: AudioNode, pos?: THREE.Vector3, ref = 2): AudioNode {
    if (!pos) return bus;
    const p = this.panner(pos, bus, ref);
    // auto cleanup after a while
    setTimeout(() => { try { p.disconnect(); } catch { /* */ } }, 15000);
    return p;
  }
}
export const audio = new AudioManager();

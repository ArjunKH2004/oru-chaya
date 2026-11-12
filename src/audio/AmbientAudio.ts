import * as THREE from 'three';
import { audio } from './AudioManager';
import { clamp, smoothstep } from '../core/Random';

/** Continuous environment: rain on palm-leaf vs metal roof, birds, crows, crickets, fan, kettle, traffic bed. */
export class AmbientAudio {
  private rainOut?: GainNode; private rainOla?: GainNode; private rainMetal?: GainNode; private rainMetalF?: BiquadFilterNode;
  private trafficBed?: GainNode; private fanG?: GainNode; private kettleG?: GainNode; private crowdG?: GainNode;
  private nextBird = 2; private nextCrow = 6; private nextCricket = 0; private nextDrip = 0; private nextPing = 0;
  started = false;

  start(fanPos: THREE.Vector3, stovePos: THREE.Vector3) {
    if (!audio.ready || this.started) return;
    this.started = true;
    const ctx = audio.ctx;
    const loop = (brown: boolean, type: BiquadFilterType, freq: number, q: number, dest: AudioNode) => {
      const s = audio.noiseSource(brown); const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(dest); s.start(ctx.currentTime, Math.random() * 2); return { g, f };
    };
    // Outdoor rain wash (non-positional)
    this.rainOut = loop(false, 'lowpass', 5200, 0.3, audio.ambient).g;
    // Palm-leaf roof: soft, muffled patter above the back of the shop
    this.rainOla = loop(true, 'lowpass', 900, 0.6, audio.panner(new THREE.Vector3(0, 3.2, -2.5), audio.ambient, 3, 0.8)).g;
    // Metal sheet roof: brighter, ringing hiss over the front
    const m = loop(false, 'bandpass', 3800, 0.9, audio.panner(new THREE.Vector3(0, 3.0, 3.5), audio.ambient, 3, 0.8));
    this.rainMetal = m.g; this.rainMetalF = m.f;
    // Distant traffic / village bed
    this.trafficBed = loop(true, 'lowpass', 350, 0.5, audio.ambient).g;
    // Fan (whoosh modulated at blade rate)
    const fan = loop(false, 'lowpass', 700, 0.4, audio.panner(fanPos, audio.ambient, 1.5, 1.5));
    this.fanG = fan.g;
    const fanHum = ctx.createOscillator(); fanHum.frequency.value = 100; const fh = ctx.createGain(); fh.gain.value = 0.01; fanHum.connect(fh).connect(fan.g); fanHum.start();
    // Kettle simmer
    const k = loop(false, 'bandpass', 1400, 2, audio.panner(stovePos, audio.ambient, 1, 1.4));
    this.kettleG = k.g;
    // generic crowd murmur (busy shop)
    this.crowdG = loop(true, 'bandpass', 500, 0.8, audio.panner(new THREE.Vector3(0, 1.2, 1), audio.ambient, 3, 1)).g;
  }

  update(dt: number, s: { rain: number; hour: number; fanSpeed: number; stoveOn: boolean; crowd: number; underRoof: boolean; listener: THREE.Vector3 }) {
    if (!this.started) return;
    const t = audio.now;
    const r = s.rain;
    this.rainOut!.gain.setTargetAtTime(r * (s.underRoof ? 0.18 : 0.35), t, 0.4);
    this.rainOla!.gain.setTargetAtTime(r * 0.5, t, 0.4);
    this.rainMetal!.gain.setTargetAtTime(r * 0.22, t, 0.4);
    this.rainMetalF!.frequency.setTargetAtTime(3000 + r * 1600, t, 0.5);
    const day = smoothstep(6, 8, s.hour) * (1 - smoothstep(19, 21, s.hour));
    this.trafficBed!.gain.setTargetAtTime(0.05 + 0.12 * day, t, 1);
    this.fanG!.gain.setTargetAtTime(s.fanSpeed * 0.09, t, 0.3);
    this.kettleG!.gain.setTargetAtTime(s.stoveOn ? 0.035 + Math.random() * 0.03 : 0, t, 0.08);
    this.crowdG!.gain.setTargetAtTime(clamp(s.crowd - 2, 0, 6) * 0.012, t, 1);

    // metal roof "pings" from heavier drops
    this.nextPing -= dt;
    if (r > 0.2 && this.nextPing <= 0) { this.nextPing = 0.04 + Math.random() * (0.3 / r); this.ping(); }
    // dripping after rain / during
    this.nextDrip -= dt;
    if (r > 0.05 && this.nextDrip <= 0) { this.nextDrip = 0.3 + Math.random() * 1.2; this.drip(); }
    // birds in the morning & day (fewer when raining)
    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      this.nextBird = 1.5 + Math.random() * 6 / Math.max(0.15, day * (1 - r));
      if (day > 0.2 && r < 0.6) this.bird(s.hour < 10 ? 1 : 0.6);
    }
    this.nextCrow -= dt;
    if (this.nextCrow <= 0) { this.nextCrow = 8 + Math.random() * 25; if (day > 0.3 && r < 0.5) this.crow(); }
    // crickets at dusk / night
    this.nextCricket -= dt;
    const night = smoothstep(18.3, 19.5, s.hour) + (1 - smoothstep(5.5, 6.8, s.hour));
    if (this.nextCricket <= 0) { this.nextCricket = 0.4 + Math.random() * 0.8; if (night > 0.2) this.cricket(night * (1 - r * 0.6)); }
  }

  private randPos(radius = 25) {
    const a = Math.random() * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * radius * (0.5 + Math.random()), 4 + Math.random() * 6, Math.sin(a) * radius * (0.5 + Math.random()));
  }
  private ping() {
    const ctx = audio.ctx; const t = audio.now;
    const o = ctx.createOscillator(); o.frequency.value = 2500 + Math.random() * 3500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.012 + Math.random() * 0.01, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    const p = audio.panner(new THREE.Vector3((Math.random() - 0.5) * 10, 3, 3 + Math.random() * 2), audio.ambient, 2, 1);
    o.connect(g).connect(p); o.start(t); o.stop(t + 0.07); setTimeout(() => p.disconnect(), 300);
  }
  private drip() {
    const ctx = audio.ctx; const t = audio.now;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(900 + Math.random() * 600, t); o.frequency.exponentialRampToValueAtTime(2200, t + 0.04);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    const p = audio.panner(new THREE.Vector3((Math.random() - 0.5) * 11, 2.2, 5.6), audio.ambient, 1.5, 1.2);
    o.connect(g).connect(p); o.start(t); o.stop(t + 0.1); setTimeout(() => p.disconnect(), 400);
  }
  private bird(intensity: number) {
    const ctx = audio.ctx; let t = audio.now; const p = audio.panner(this.randPos(), audio.ambient, 4, 1);
    const kind = Math.random();
    const notes = kind < 0.5 ? 3 + ((Math.random() * 5) | 0) : 2;
    const base = 2200 + Math.random() * 2000;
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      const d = kind < 0.5 ? 0.06 + Math.random() * 0.05 : 0.22;
      const f0 = base * (0.85 + Math.random() * 0.3);
      o.frequency.setValueAtTime(f0, t);
      if (kind < 0.5) o.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.4), t + d);
      else { o.frequency.setValueAtTime(f0 * 0.7, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.1, t + d * 0.4); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + d); }
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * intensity, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(p); o.start(t); o.stop(t + d + 0.02);
      t += d + 0.03 + Math.random() * 0.08;
    }
    setTimeout(() => p.disconnect(), 3000);
  }
  /** The ever-present Kerala house crow. */
  private crow() {
    const ctx = audio.ctx; let t = audio.now; const p = audio.panner(this.randPos(18), audio.ambient, 5, 1);
    const n = 1 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 3;
      const g = ctx.createGain(); const d = 0.28;
      o.frequency.setValueAtTime(560, t); o.frequency.linearRampToValueAtTime(470, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(f).connect(g).connect(p); o.start(t); o.stop(t + d + 0.02);
      t += d + 0.12;
    }
    setTimeout(() => p.disconnect(), 3000);
  }
  private cricket(v: number) {
    const ctx = audio.ctx; const t = audio.now; const p = audio.panner(this.randPos(12), audio.ambient, 3, 1);
    const o = ctx.createOscillator(); o.frequency.value = 4200 + Math.random() * 900;
    const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = 28 + Math.random() * 12;
    const ag = ctx.createGain(); ag.gain.value = 0.5; const g = ctx.createGain(); g.gain.value = 0;
    am.connect(ag).connect(g.gain);
    const env = ctx.createGain(); const d = 0.3 + Math.random() * 0.5;
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.03 * v, t + 0.02); env.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(env).connect(p); o.start(t); o.stop(t + d); am.start(t); am.stop(t + d);
    setTimeout(() => p.disconnect(), 1500);
  }
}

import * as THREE from 'three';
import { audio } from './AudioManager';

/** One-shot synthesized sound effects. */
const A = () => audio;

function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function noiseBurst(dest: AudioNode, t: number, dur: number, type: BiquadFilterType, freq: number, q: number, peak: number, attack = 0.005) {
  const ctx = A().ctx;
  const s = A().noiseSource(false, false);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, attack, peak, dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 2, dur + attack + 0.05);
  return { s, f, g };
}
function tone(dest: AudioNode, t: number, freq: number, dur: number, peak: number, type: OscillatorType = 'sine', attack = 0.003) {
  const ctx = A().ctx;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain(); env(g, t, attack, peak, dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + attack + dur + 0.05);
  return { o, g };
}

/** Recorded sound effects (decoded once, played positionally). */
const samples = new Map<string, AudioBuffer>();
export async function loadSamples(names: string[], base = 'assets/sfx/') {
  if (!audio.ready) return;
  await Promise.all(names.map(async (n) => {
    try { const r = await fetch(`${base}${n}.mp3`); if (!r.ok) return; samples.set(n, await audio.ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* fall back to synth */ }
  }));
}
function playSample(name: string, pos?: THREE.Vector3, gain = 1, ref = 3): boolean {
  const buf = samples.get(name); if (!buf || !audio.ready) return false;
  const s = audio.ctx.createBufferSource(); s.buffer = buf;
  const g = audio.ctx.createGain(); g.gain.value = gain;
  const out = audio.out(audio.sfx, pos, ref);
  s.connect(g).connect(out); s.start();
  return true;
}

export const Sfx = {
  /** The rolling shutter: a recorded sample when available, synthesised otherwise. */
  shutterRecorded(pos: THREE.Vector3, kind: 'open' | 'close') {
    if (!playSample(`shutter-${kind}`, pos, 1.2, 4)) Sfx.shutter(pos, 3.6);
  },
  clink(pos?: THREE.Vector3, vol = 0.25) {
    if (!A().ready) return; const t = A().now; const d = A().out(A().sfx, pos);
    [2650, 4120, 6380, 8900].forEach((f, i) => tone(d, t, f * (0.97 + Math.random() * 0.06), 0.25 + Math.random() * 0.2 - i * 0.04, vol / (i + 1.3)));
  },
  stir(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < 4; i++) {
      const t = A().now + i * 0.14 + Math.random() * 0.03;
      [3100, 5200].forEach((f) => tone(d, t, f * (0.95 + Math.random() * 0.1), 0.08, 0.06));
    }
  },
  pour(pos: THREE.Vector3 | undefined, dur = 1.6) {
    if (!A().ready) return; const ctx = A().ctx; const t = A().now; const d = A().out(A().sfx, pos);
    const s = A().noiseSource(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500, t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 13; const lg = ctx.createGain(); lg.gain.value = 140;
    lfo.connect(lg).connect(f.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08);
    g.gain.setValueAtTime(0.5, t + dur - 0.15); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(d); s.start(t); s.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
  },
  crunch(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < 6; i++) noiseBurst(d, A().now + i * 0.05 + Math.random() * 0.03, 0.04, 'bandpass', 1800 + Math.random() * 2500, 1.5, 0.35);
  },
  sip(pos?: THREE.Vector3) {
    if (!A().ready) return; const ctx = A().ctx; const t = A().now; const d = A().out(A().sfx, pos);
    const { f } = noiseBurst(d, t, 0.35, 'bandpass', 900, 4, 0.18, 0.05);
    f.frequency.linearRampToValueAtTime(2200, t + 0.35);
    noiseBurst(d, t + 0.5, 0.12, 'lowpass', 400, 1, 0.12);
    void ctx;
  },
  rustle(pos?: THREE.Vector3, n = 5) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < n; i++) noiseBurst(d, A().now + i * 0.07 + Math.random() * 0.05, 0.09, 'highpass', 2500 + Math.random() * 2000, 0.7, 0.12);
  },
  click(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    noiseBurst(d, A().now, 0.02, 'bandpass', 3000, 2, 0.4); tone(d, A().now, 1200, 0.03, 0.08, 'square');
  },
  thud(pos?: THREE.Vector3, vol = 0.4) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    const { o } = tone(d, A().now, 120, 0.12, vol); o.frequency.exponentialRampToValueAtTime(50, A().now + 0.12);
    noiseBurst(d, A().now, 0.06, 'lowpass', 600, 1, vol * 0.5);
  },
  coin(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < 3; i++) { const t = A().now + i * 0.09; [5200, 7400, 9800].forEach((f) => tone(d, t, f * (0.95 + Math.random() * 0.1), 0.18, 0.07)); }
  },
  paper(pos?: THREE.Vector3) { Sfx.rustle(pos, 3); },
  upi() {
    if (!A().ready) return; const t = A().now;
    tone(A().sfx, t, 1318, 0.18, 0.18, 'triangle'); tone(A().sfx, t + 0.15, 1760, 0.35, 0.18, 'triangle');
  },
  step(pos: THREE.Vector3, wet: number, vol = 0.12) {
    if (!A().ready) return; const d = A().out(A().sfx, pos, 1.5);
    noiseBurst(d, A().now, 0.05, 'lowpass', 500 + Math.random() * 300, 1, vol);
    if (wet > 0.3) noiseBurst(d, A().now + 0.01, 0.09, 'bandpass', 1800, 1.5, vol * wet * 0.7);
  },
  scrape(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos); const t = A().now;
    const { f } = noiseBurst(d, t, 0.3, 'bandpass', 600, 6, 0.15, 0.03); f.frequency.linearRampToValueAtTime(900, t + 0.3);
  },
  shutter(pos: THREE.Vector3, dur = 2.2) {
    if (!A().ready) return; const ctx = A().ctx; const t = A().now; const d = A().out(A().sfx, pos, 4);
    const s = A().noiseSource(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = 0;
    const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = 24; const amg = ctx.createGain(); amg.gain.value = 0.25;
    am.connect(amg).connect(g.gain);
    const master = ctx.createGain(); master.gain.setValueAtTime(0.0001, t); master.gain.linearRampToValueAtTime(0.9, t + 0.1); master.gain.setValueAtTime(0.9, t + dur - 0.2); master.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master).connect(d); s.start(t); s.stop(t + dur + 0.1); am.start(t); am.stop(t + dur);
    Sfx.thud(pos, 0.6); setTimeout(() => Sfx.thud(pos, 0.7), dur * 1000);
  },
  wipe(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < 4; i++) { const t = A().now + i * 0.22; const { f } = noiseBurst(d, t, 0.18, 'bandpass', 1200, 1, 0.12, 0.06); f.frequency.linearRampToValueAtTime(2400, t + 0.18); }
  },
  water(pos?: THREE.Vector3, dur = 1.8) {
    if (!A().ready) return; const d = A().out(A().sfx, pos);
    for (let i = 0; i < dur * 14; i++) {
      const t = A().now + i / 14 + Math.random() * 0.05;
      const { o } = tone(d, t, 600 + Math.random() * 900, 0.05, 0.05); o.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 600, t + 0.05);
    }
    Sfx.pour(pos, dur);
  },
  match(pos?: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos); const t = A().now;
    noiseBurst(d, t, 0.12, 'highpass', 3000, 1, 0.3); noiseBurst(d, t + 0.1, 0.5, 'lowpass', 900, 1, 0.1, 0.05);
  },
  horn(pos: THREE.Vector3, kind: 'auto' | 'bus' | 'bike') {
    if (!A().ready) return; const d = A().out(A().sfx, pos, 6); const t = A().now;
    const f = kind === 'bus' ? [220, 277] : kind === 'auto' ? [430, 520] : [600, 760];
    const n = kind === 'auto' ? 2 : 1;
    const soft = A().ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = kind === 'bus' ? 1200 : 1800; soft.Q.value = 0.5; soft.connect(d);
    for (let i = 0; i < n; i++) f.forEach((fr) => tone(soft, t + i * 0.32, fr, kind === 'bus' ? 0.6 : 0.2, 0.1, 'triangle', 0.02));
  },
  bell(pos: THREE.Vector3) {
    if (!A().ready) return; const d = A().out(A().sfx, pos, 3);
    for (let i = 0; i < 2; i++) { const t = A().now + i * 0.13; [2350, 3900, 5600].forEach((f) => tone(d, t, f, 0.45, 0.06)); }
  },
  laugh(pos: THREE.Vector3, pitch = 180) {
    if (!A().ready) return; const ctx = A().ctx; const d = A().out(A().dialogue, pos, 2);
    for (let i = 0; i < 5; i++) {
      const t = A().now + i * 0.14;
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * (1.25 - i * 0.04), t); o.frequency.linearRampToValueAtTime(pitch * (1.05 - i * 0.04), t + 0.1);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 3;
      const g = ctx.createGain(); env(g, t, 0.01, 0.12, 0.09);
      o.connect(f).connect(g).connect(d); o.start(t); o.stop(t + 0.15);
    }
  },
};

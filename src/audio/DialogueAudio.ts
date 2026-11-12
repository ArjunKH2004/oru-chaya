import * as THREE from 'three';
import { audio } from './AudioManager';

/**
 * Stylised vocal "babble" — formant-filtered syllables whose rhythm, pitch and
 * contour follow the Malayalam line being spoken. Avoids robotic TTS while still
 * giving each character a distinct, spatialised voice.
 */
const VOWELS: [number, number][] = [
  [750, 1200], // a
  [450, 1900], // e
  [300, 2300], // i
  [480, 900],  // o
  [330, 800],  // u
  [600, 1500], // ae
];

export interface VoiceProfile { pitch: number; speed: number; breath: number; }

let glottal: PeriodicWave | null = null;
function voiceWave(ctx: BaseAudioContext): PeriodicWave {
  if (glottal && (glottal as any).__ctx === ctx) return glottal;
  const n = 40; const re = new Float32Array(n); const im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = 1 / Math.pow(k, 1.6); // harmonics fall off faster than a sawtooth's 1/k
  glottal = ctx.createPeriodicWave(re, im); (glottal as any).__ctx = ctx;
  return glottal;
}

export class DialogueAudio {
  /**
   * Speak a line in a chirpy, sing-song "animal-talk" style: one short, clean, pitched
   * blip per letter, each with its own vowel colour. Returns duration in seconds.
   */
  speak(text: string, voice: VoiceProfile, pos: THREE.Vector3 | null, opts: { heat?: number; question?: boolean; volume?: number; dest?: AudioNode } = {}): number {
    // one blip per letter (Malayalam vowel signs fold into their consonant); spaces become little breaths
    const chars = [...text].filter((c) => /[\u0D05-\u0D39a-zA-Z0-9\s]/.test(c)).slice(0, 48);
    const letters = chars.filter((c) => !/\s/.test(c));
    const n = Math.max(2, Math.min(34, letters.length));
    const heat = opts.heat ?? 0;
    const step = (0.068 / voice.speed) * (1 - heat * 0.18);
    const dur = n * step + 0.2;
    if (!audio.ready) return dur;
    const ctx = audio.ctx;
    const out = opts.dest ?? (pos ? audio.panner(pos, audio.dialogue, 1.6, 1.1) : audio.dialogue);
    const question = opts.question ?? /\?/.test(text);
    const vol = (opts.volume ?? 0.22) * 0.9 * (1 + heat * 0.4);
    // voices sit higher than speech, like little sung syllables
    const base = voice.pitch * 1.75 * (1 + heat * 0.12);
    const SCALE = [0, 2, 4, 7, 9, 12]; // a pentatonic wobble keeps it musical
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = 0.5;
    const master = ctx.createGain(); master.gain.value = 1;
    lp.connect(master).connect(out);
    const wave = voiceWave(ctx);
    const t0 = audio.now + 0.03;
    let t = t0; let degree = 2; let i = -1;
    for (const ch of chars) {
      if (/\s/.test(ch)) { t += step * 0.7; continue; }
      if (++i >= n) break;
      const code = ch.codePointAt(0) ?? 0;
      const prog = i / (n - 1);
      // melody: drift around the scale, settle down at the end (or lift for a question)
      degree = Math.max(0, Math.min(SCALE.length - 1, degree + ((code % 3) - 1)));
      let semis = SCALE[degree] - 4;
      if (prog > 0.8) semis += question ? 5 : -2;
      const f = base * Math.pow(2, semis / 12) * (0.985 + Math.random() * 0.03);
      const v = VOWELS[code % VOWELS.length];
      const len = step * 0.82;
      const o = ctx.createOscillator(); o.setPeriodicWave(wave);
      o.frequency.setValueAtTime(f * 1.04, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.025); // a little "chirp" into the note
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = v[0] * 1.35; f1.Q.value = 2.2;
      const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = v[1] * 1.25; f2.Q.value = 3;
      const body = ctx.createGain(); body.gain.value = 0.45;
      const g = ctx.createGain();
      const peak = vol * (0.8 + (code % 5) * 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(peak * 0.55, t + len * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f1).connect(g); o.connect(f2).connect(g); o.connect(body).connect(g);
      g.connect(lp);
      o.start(t); o.stop(t + len + 0.02);
      t += step;
    }
    setTimeout(() => { try { lp.disconnect(); master.disconnect(); if (out !== audio.dialogue && !opts.dest) (out as AudioNode).disconnect(); } catch { /* */ } }, (t - t0 + 1) * 1000);
    return t - t0 + 0.15;
  }
}
export const voices = new DialogueAudio();

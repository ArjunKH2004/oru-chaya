import * as THREE from 'three';
import { audio } from './AudioManager';
import { events } from '../core/Events';
import { clamp } from '../core/Random';

/**
 * The shop's valve radio. Four stations, each playing its own recorded programme
 * (public/assets/stations/) on a running clock, so tuning in lands you mid-broadcast
 * like a real station. Audio passes through a band-limited, slightly saturated
 * "old speaker" chain, with static between stations.
 */
interface Track { f: string; d: number }
export interface Station { freq: number; name: string; nameMl: string; slug: string; tracks: Track[]; total: number; offset: number }

const GAP = 1.5; // seconds of dead air between items

export const STATIONS: Station[] = [
  { freq: 89.6, name: 'Grama Dhwani', nameMl: 'ഗ്രാമധ്വനി', slug: 'grama-dhwani', tracks: [], total: 0, offset: 0 },
  { freq: 94.2, name: 'Janatha Tharangam', nameMl: 'ജനതാ തരംഗം', slug: 'janatha-tharangam', tracks: [], total: 0, offset: 0 },
  { freq: 99.4, name: 'Keralavani', nameMl: 'കേരളവാണി', slug: 'keralavani', tracks: [], total: 0, offset: 0 },
  { freq: 104.8, name: 'Malanad Radio', nameMl: 'മലനാട് റേഡിയോ', slug: 'malanad-radio', tracks: [], total: 0, offset: 0 },
];

interface Playing { station: Station; token: number; src: AudioBufferSourceNode | null; endsAt: number; i: number; gap: boolean }

export class Radio {
  on = false;
  volume = 0.6;
  dial = STATIONS[0].freq;
  targetDial = STATIONS[0].freq;
  stationIndex = 0;
  pos: THREE.Vector3;
  minutesPlayed = 0;
  hour = 7;
  private input!: GainNode;
  private staticG!: GainNode;
  private volG!: GainNode;
  private progG!: GainNode;
  private built = false;
  private cur: Playing | null = null;
  private token = 0;
  private buffers = new Map<string, AudioBuffer>();
  private announced: Station | null = null;

  constructor(pos: THREE.Vector3) { this.pos = pos; }

  /** Load the station playlists (durations come from stations.json). */
  async loadStations(base = 'assets/stations/') {
    try {
      const r = await fetch(base + 'stations.json'); if (!r.ok) return;
      const data: Record<string, Track[]> = await r.json();
      for (const s of STATIONS) {
        s.tracks = (data[s.slug] ?? []).map((t) => ({ f: base + t.f, d: t.d }));
        s.total = s.tracks.reduce((a, t) => a + t.d + GAP, 0);
        s.offset = Math.random() * Math.max(1, s.total); // each station is somewhere in its programme already
      }
    } catch { /* no stations: the radio only hisses */ }
  }

  private build() {
    if (this.built || !audio.ready) return;
    const ctx = audio.ctx;
    this.input = ctx.createGain();
    this.progG = ctx.createGain(); this.progG.gain.value = 0;
    // old speaker: band-limited, a little saturated, with a cabinet resonance
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    const peak = ctx.createBiquadFilter(); peak.type = 'peaking'; peak.frequency.value = 1100; peak.gain.value = 4; peak.Q.value = 1.1;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 1.6); }
    shaper.curve = curve;
    this.volG = ctx.createGain(); this.volG.gain.value = 0;
    const pan = audio.panner(this.pos, audio.radio, 1.6, 1.0);
    this.input.connect(this.progG).connect(hp);
    hp.connect(lp).connect(peak).connect(shaper).connect(this.volG).connect(pan);
    const st = audio.noiseSource(); const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2500; sf.Q.value = 0.4;
    this.staticG = ctx.createGain(); this.staticG.gain.value = 0;
    st.connect(sf).connect(this.staticG).connect(hp); st.start();
    this.built = true;
  }

  get station(): Station { return STATIONS[this.stationIndex]; }
  get nearestStation(): Station { return STATIONS.reduce((a, b) => (Math.abs(b.freq - this.dial) < Math.abs(a.freq - this.dial) ? b : a)); }
  get signal(): number { return clamp(1 - Math.abs(this.nearestStation.freq - this.dial) / 0.6, 0, 1); }

  toggle() {
    this.build();
    this.on = !this.on;
    if (!this.on) this.stop();
    this.announced = null;
    events.emit('radio:power', this.on);
  }
  nextStation() {
    this.stationIndex = (this.stationIndex + 1) % STATIONS.length;
    this.targetDial = this.station.freq;
  }
  setVolume(v: number) { this.volume = clamp(v, 0.1, 1); }

  private stop() {
    if (this.cur?.src) { try { this.cur.src.stop(); } catch { /* already stopped */ } }
    this.cur = null;
  }

  /** Where the station's programme is right now: which item, and how far into it. */
  private position(s: Station): { i: number; at: number; gapLeft: number } {
    let t = (audio.now + s.offset) % s.total;
    for (let i = 0; i < s.tracks.length; i++) {
      const d = s.tracks[i].d;
      if (t < d) return { i, at: t, gapLeft: 0 };
      t -= d;
      if (t < GAP) return { i, at: d, gapLeft: GAP - t };
      t -= GAP;
    }
    return { i: 0, at: 0, gapLeft: 0 };
  }

  private async decode(url: string): Promise<AudioBuffer | null> {
    const hit = this.buffers.get(url); if (hit) return hit;
    try {
      const buf = await audio.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      this.buffers.set(url, buf);
      while (this.buffers.size > 2) this.buffers.delete(this.buffers.keys().next().value!); // keep memory small
      return buf;
    } catch { return null; }
  }

  /** Join the station's broadcast at its current position. */
  private tuneIn(s: Station) {
    this.stop();
    if (!s.tracks.length) return;
    const token = ++this.token;
    const p = this.position(s);
    if (p.gapLeft > 0) { this.cur = { station: s, token, src: null, endsAt: audio.now + p.gapLeft, i: p.i, gap: true }; return; }
    this.cur = { station: s, token, src: null, endsAt: Infinity, i: p.i, gap: false }; // loading
    void this.decode(s.tracks[p.i].f).then((buf) => {
      if (!buf || !this.cur || this.cur.token !== token) return;
      const q = this.position(s); // time moved on while loading
      const at = q.i === p.i ? q.at : 0;
      const src = audio.ctx.createBufferSource(); src.buffer = buf; src.connect(this.input);
      src.start(audio.now, Math.min(at, buf.duration - 0.05));
      this.cur = { station: s, token, src, endsAt: audio.now + (buf.duration - at), i: p.i, gap: false };
    });
    if (this.announced !== s) {
      this.announced = s;
      events.emit('radio:caption', { ml: s.nameMl, en: `${s.name} · ${s.freq.toFixed(1)} FM`, station: `${s.freq.toFixed(1)} FM` });
    }
  }

  update(dt: number, hour: number, gameMinutes: number) {
    this.hour = hour;
    if (!audio.ready) return;
    this.build();
    const t = audio.now;
    this.dial += clamp(this.targetDial - this.dial, -dt * 6, dt * 6);   // the needle sweeps through static
    const sig = this.signal;
    this.volG.gain.setTargetAtTime(this.on ? this.volume * 0.9 : 0, t, 0.08);
    this.staticG.gain.setTargetAtTime(this.on ? 0.02 + (1 - sig) * 0.35 : 0, t, 0.05);
    this.progG.gain.setTargetAtTime(this.on ? sig * (0.94 + Math.sin(t * 0.7) * 0.05) : 0, t, 0.05);
    if (!this.on) return;
    this.minutesPlayed += gameMinutes;
    const s = this.nearestStation;
    if (sig < 0.15) { if (this.cur) this.stop(); this.announced = null; return; }
    // the station's programme just played its last item: move the dial on to the next station
    if (this.cur && this.cur.station === s && t >= this.cur.endsAt && this.cur.i === s.tracks.length - 1 && STATIONS.length > 1) {
      this.stop();
      this.stationIndex = (STATIONS.indexOf(s) + 1) % STATIONS.length;
      this.targetDial = this.station.freq;
      events.emit('radio:caption', { ml: `${s.nameMl} തീർന്നു · ${this.station.nameMl}`, en: `${s.name} signed off · tuning to ${this.station.name}`, station: `${this.station.freq.toFixed(1)} FM` });
      this.announced = this.station;
      return;
    }
    if (!this.cur || this.cur.station !== s || t >= this.cur.endsAt) this.tuneIn(s);
  }
}

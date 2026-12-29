/**
 * Small seeded noise toolkit for the procedural textures.
 * Every noise function here is periodic (tiles seamlessly) over the unit square,
 * so the textures built from it repeat without seams.
 */

/** Deterministic PRNG (mulberry32). Same seed → same texture every load. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A tiling value-noise field: a random lattice of `cellsX × cellsY` cells, wrapped at the edges. */
export class TileNoise {
  private v: Float32Array;
  constructor(public cx: number, public cy: number, seed: number) {
    const r = rng(seed);
    this.v = new Float32Array(cx * cy);
    for (let i = 0; i < this.v.length; i++) this.v[i] = r();
  }
  /** u, v in [0,1) → value in [0,1]. */
  at(u: number, v: number): number {
    const x = (u - Math.floor(u)) * this.cx, y = (v - Math.floor(v)) * this.cy;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = smooth(x - x0), fy = smooth(y - y0);
    const x1 = (x0 + 1) % this.cx, y1 = (y0 + 1) % this.cy;
    const r0 = y0 * this.cx, r1 = y1 * this.cx, V = this.v;
    const a = V[r0 + x0] + (V[r0 + x1] - V[r0 + x0]) * fx;
    const b = V[r1 + x0] + (V[r1 + x1] - V[r1 + x0]) * fx;
    return a + (b - a) * fy;
  }
}

/** Fractal (fBm) tiling noise: octaves double in frequency, halve in weight. Returns roughly [0,1]. */
export class Fbm {
  private oct: TileNoise[] = [];
  private norm = 0;
  constructor(cx: number, cy: number, octaves: number, seed: number, private gain = 0.5) {
    let w = 1;
    for (let i = 0; i < octaves; i++) {
      this.oct.push(new TileNoise(cx << i, cy << i, seed + i * 101));
      this.norm += w; w *= gain;
    }
  }
  at(u: number, v: number): number {
    let s = 0, w = 1;
    for (const o of this.oct) { s += o.at(u, v) * w; w *= this.gain; }
    return s / this.norm;
  }
}

/** Tiling Worley (cellular) noise: distance to the nearest of `n × n` jittered points. Returns [F1, F2, cell id]. */
export class Cells {
  private px: Float32Array; private py: Float32Array; private id: Float32Array;
  constructor(public n: number, seed: number, jitter = 0.9) {
    const r = rng(seed);
    this.px = new Float32Array(n * n); this.py = new Float32Array(n * n); this.id = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      this.px[k] = (i + 0.5 + (r() - 0.5) * jitter) / n;
      this.py[k] = (j + 0.5 + (r() - 0.5) * jitter) / n;
      this.id[k] = r();
    }
  }
  at(u: number, v: number, out: [number, number, number]) {
    const n = this.n;
    const ci = Math.floor(u * n), cj = Math.floor(v * n);
    let f1 = 9, f2 = 9, best = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj;
      const wi = ((i % n) + n) % n, wj = ((j % n) + n) % n, k = wj * n + wi;
      // shift the wrapped point back next to the sample
      const x = this.px[k] + Math.floor(i / n), y = this.py[k] + Math.floor(j / n);
      const d = Math.hypot(x - u, y - v);
      if (d < f1) { f2 = f1; f1 = d; best = this.id[k]; } else if (d < f2) f2 = d;
    }
    out[0] = f1 * n; out[1] = f2 * n; out[2] = best;
    return out;
  }
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (e0: number, e1: number, x: number) => smooth(clamp01((x - e0) / (e1 - e0)));

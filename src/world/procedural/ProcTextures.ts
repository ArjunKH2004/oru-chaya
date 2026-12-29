import * as THREE from 'three';
import { Cells, Fbm, TileNoise, clamp01, lerp, rng, sstep } from './noise';

/**
 * Procedural PBR surface textures. Each recipe writes, per pixel, a height and an sRGB colour;
 * the colour becomes the diffuse map and the height is turned into a tangent-space normal map.
 * Everything tiles seamlessly and is seeded, so the world looks the same on every load.
 *
 * These replace the scanned Poly Haven textures that used to ship in public/assets/textures.
 * The names stay the same so materials (src/world/Materials.ts) did not have to change; the
 * overall colour of each recipe was matched to the texture it replaces, because the material
 * colours that tint them were tuned against those.
 */

export interface PBRSet { map: THREE.Texture; normalMap: THREE.Texture }
interface Px { h: number; r: number; g: number; b: number }
type Recipe = { size: number; bump: number; make: () => (u: number, v: number, o: Px) => void };

const mix3 = (o: Px, a: readonly number[], b: readonly number[], t: number) => {
  o.r = lerp(a[0], b[0], t); o.g = lerp(a[1], b[1], t); o.b = lerp(a[2], b[2], t);
};
const shade = (o: Px, k: number) => { o.r *= k; o.g *= k; o.b *= k; };
const frac = (x: number) => x - Math.floor(x);
const C: [number, number, number] = [0, 0, 0];

/** A thin, wandering line where a noise field crosses 0.5: used for cracks. 1 on the crack, 0 elsewhere. */
const ridge = (n: number, width: number) => 1 - sstep(0, width, Math.abs(n - 0.5));

export const RECIPES: Record<string, Recipe> = {
  // road: dark grey bitumen, light & dark aggregate, a few long cracks
  asphalt_02: { size: 512, bump: 2.2, make: () => {
    const grain = new Fbm(64, 64, 3, 11), tone = new Fbm(4, 4, 4, 12), stones = new Cells(90, 13, 1);
    const crackPath = new Fbm(2, 6, 4, 14), crackMask = new Fbm(3, 3, 2, 15);
    return (u, v, o) => {
      const g = grain.at(u, v), t = tone.at(u, v);
      stones.at(u, v, C);
      const stone = 1 - sstep(0.18, 0.42, C[0]);                 // a chip of aggregate under this pixel
      const crack = ridge(crackPath.at(u, v), 0.012) * sstep(0.52, 0.62, crackMask.at(u, v));
      let k = 82 + (g - 0.5) * 46 + (t - 0.5) * 30;
      if (stone > 0.4) k += (C[2] - 0.45) * 55 * stone;
      k = lerp(k, 30, crack * 0.9);
      o.r = k + 3; o.g = k + 2; o.b = k - 3;
      o.h = 0.5 + (g - 0.5) * 0.35 + stone * 0.25 * (0.5 + C[2] * 0.5) - crack * 0.6;
    };
  } },

  // poured concrete floor: smooth mid-grey with soft stains and the odd pit
  concrete_floor_worn_001: { size: 512, bump: 0.9, make: () => {
    const stain = new Fbm(3, 3, 5, 21), grain = new Fbm(96, 96, 2, 22), pits = new Cells(40, 23, 1);
    return (u, v, o) => {
      const s = stain.at(u, v), g = grain.at(u, v);
      pits.at(u, v, C);
      const pit = (C[2] > 0.8 ? 1 : 0) * (1 - sstep(0.04, 0.12, C[0]));
      const k = 86 + (s - 0.5) * 14 + (g - 0.5) * 8 - pit * 25;
      o.r = k; o.g = k; o.b = k - 1.5;
      o.h = 0.5 + (g - 0.5) * 0.25 + (s - 0.5) * 0.15 - pit * 0.5;
    };
  } },

  // coconut palm trunk: grey-tan, ringed with old leaf scars, fibrous in between (shown 4× up the trunk)
  palm_tree_bark: { size: 512, bump: 2.6, make: () => {
    const wob = new Fbm(4, 2, 3, 31), fibre = new Fbm(128, 6, 2, 32), blotch = new Fbm(3, 3, 4, 33), age = new TileNoise(1, 7, 34);
    const RINGS = 7;
    return (u, v, o) => {
      const y = v * RINGS + (wob.at(u, v) - 0.5) * 0.5;
      const ring = frac(y);
      const scar = 1 - sstep(0.0, 0.12, Math.min(ring, 1 - ring) - 0.015);   // groove at each ring line
      const swell = Math.sin(ring * Math.PI);                                  // each band bulges slightly
      const f = fibre.at(u, v), b = blotch.at(u, v);
      const band = age.at(0, (Math.floor(y) + 0.5) / RINGS);                   // each band a slightly different shade
      let k = 152 + (f - 0.5) * 44 + (b - 0.5) * 30 + (band - 0.5) * 22;
      k = lerp(k, 70, scar * 0.8);
      o.r = k + 6; o.g = k - 5; o.b = k - 20;
      o.h = 0.35 + swell * 0.35 + (f - 0.5) * 0.25 - scar * 0.4;
    };
  } },

  // red laterite earth by the road: ochre-red with grit, pebbles and darker damp patches
  red_dirt_mud_01: { size: 512, bump: 1.8, make: () => {
    const base = new Fbm(6, 6, 5, 41), damp = new Fbm(3, 3, 3, 42), grit = new Fbm(128, 128, 1, 43), peb = new Cells(48, 44, 1);
    return (u, v, o) => {
      const b = base.at(u, v), d = sstep(0.55, 0.75, damp.at(u, v)), g = grit.at(u, v);
      peb.at(u, v, C);
      const pebble = (C[2] > 0.55 ? 1 : 0) * (1 - sstep(0.12, 0.3, C[0]));
      mix3(o, [138, 92, 58], [104, 66, 40], b);
      shade(o, 1 + (g - 0.5) * 0.35 - d * 0.22);
      if (pebble) mix3(o, [o.r, o.g, o.b], [196, 168, 132], pebble * (0.4 + C[2] * 0.4));
      o.h = 0.45 + (b - 0.5) * 0.4 + (g - 0.5) * 0.2 + pebble * 0.35 - d * 0.1;
    };
  } },

  // cut laterite: deep rust-red stone, full of small dark pores and a few pale flecks
  red_laterite_soil_stones: { size: 512, bump: 1.6, make: () => {
    const tone = new Fbm(5, 5, 4, 51), pores = new Cells(70, 52, 1), fleck = new Cells(30, 53, 1);
    const F: [number, number, number] = [0, 0, 0];
    return (u, v, o) => {
      const t = tone.at(u, v);
      pores.at(u, v, C); fleck.at(u, v, F);
      const pore = (C[2] > 0.5 ? 1 : 0) * (1 - sstep(0.1, 0.32, C[0]));
      const light = (F[2] > 0.85 ? 1 : 0) * (1 - sstep(0.05, 0.16, F[0]));
      mix3(o, [112, 70, 52], [92, 55, 40], t);
      shade(o, 1 - pore * 0.45);
      if (light) mix3(o, [o.r, o.g, o.b], [176, 140, 108], light * 0.7);
      o.h = 0.55 + (t - 0.5) * 0.2 - pore * 0.5 + light * 0.1;
    };
  } },

  // corrugated roof sheet: rust-brown with vertical run-off streaks over the corrugations
  rusty_corrugated_iron: { size: 512, bump: 3.2, make: () => {
    const streak = new Fbm(48, 2, 3, 61), patch = new Fbm(4, 4, 4, 62), spot = new Fbm(24, 24, 2, 63);
    const WAVES = 12;
    return (u, v, o) => {
      const w = Math.sin(u * Math.PI * 2 * WAVES);
      const s = streak.at(u, v), p = patch.at(u, v), sp = spot.at(u, v);
      mix3(o, [98, 48, 28], [70, 32, 18], s);
      const orange = sstep(0.58, 0.8, sp) * 0.45;
      mix3(o, [o.r, o.g, o.b], [150, 82, 40], orange);
      shade(o, 1 + w * 0.1 + (p - 0.5) * 0.3);
      o.h = 0.5 + w * 0.22 + (sp - 0.5) * 0.08;
    };
  } },

  // rolling shutter: pale painted steel slats, horizontal ribs, paint worn and rusty in places
  rusty_metal_shutter: { size: 512, bump: 2.8, make: () => {
    const wear = new Fbm(5, 5, 5, 71), fine = new Fbm(96, 96, 2, 72), drip = new Fbm(40, 3, 3, 73);
    const SLATS = 16;
    return (u, v, o) => {
      const sv = frac(v * SLATS);
      const rib = Math.sin(sv * Math.PI);                               // each slat is a shallow curve
      const joint = 1 - sstep(0.0, 0.07, Math.min(sv, 1 - sv));         // the dark seam between slats
      const wv = wear.at(u, v), f = fine.at(u, v);
      const rust = sstep(0.6, 0.75, wv * 0.8 + drip.at(u, v) * 0.35);
      mix3(o, [148, 128, 104], [112, 72, 46], rust);
      shade(o, 0.92 + rib * 0.1 + (f - 0.5) * 0.1 - joint * 0.45);
      o.h = 0.3 + rib * 0.5 - joint * 0.3 + (f - 0.5) * 0.06 - rust * 0.05;
    };
  } },

  // old grey-brown planks, vertical, each a different shade, with grain, gaps and nail heads
  weathered_planks: { size: 512, bump: 2.4, make: () => {
    const PL = 6;
    const grain = new Fbm(6, 48, 3, 81), knotN = new Cells(6, 82, 1), stain = new Fbm(3, 3, 4, 83);
    const shadeOf = (() => { const r = rng(84); return Array.from({ length: PL }, () => 0.82 + r() * 0.32); })();
    const offs = (() => { const r = rng(85); return Array.from({ length: PL }, () => r()); })();
    return (u, v, o) => {
      const px = u * PL, i = Math.floor(px), x = px - i;
      const gap = 1 - sstep(0.0, 0.035, Math.min(x, 1 - x));
      const vv = frac(v + offs[i]);                                      // each plank's grain starts elsewhere
      const g = grain.at((i + x * 0.9) / PL, vv);
      knotN.at(u, vv, C);
      const knot = (C[2] > 0.7 ? 1 : 0) * (1 - sstep(0.05, 0.2, C[0]));
      const nail = (Math.abs(x - 0.5) < 0.06 && Math.abs(frac(vv * 2) - 0.08) < 0.012) ? 1 : 0;
      let k = 0.9 * shadeOf[i] + (g - 0.5) * 0.35 + (stain.at(u, v) - 0.5) * 0.2;
      k = lerp(k, 0.35, knot * 0.7);
      o.r = 84 * k; o.g = 71 * k; o.b = 62 * k;
      shade(o, 1 - gap * 0.75);
      if (nail) { o.r = 52; o.g = 46; o.b = 42; }
      o.h = 0.55 + (g - 0.5) * 0.4 - gap * 0.55 - knot * 0.2 + nail * 0.3;
    };
  } },

  // varnished counter wood: warm red-brown, flowing grain, lighter where hands and glasses wore it
  wood_table_worn: { size: 512, bump: 1.4, make: () => {
    const warp = new Fbm(2, 6, 4, 91), fine = new Fbm(8, 128, 2, 92), worn = new Fbm(4, 3, 4, 93);
    return (u, v, o) => {
      const w = warp.at(u, v);
      const ring = frac(v * 18 + w * 5);
      const late = sstep(0.55, 0.95, ring);                              // darker latewood lines
      const f = fine.at(u, v), wr = sstep(0.55, 0.8, worn.at(u, v));
      mix3(o, [94, 54, 25], [62, 34, 14], late * 0.8);
      shade(o, 1 + (f - 0.5) * 0.25);
      mix3(o, [o.r, o.g, o.b], [124, 82, 46], wr * 0.45);
      o.h = 0.5 - late * 0.2 + (f - 0.5) * 0.15 - wr * 0.05;
    };
  } },

  // lime-washed wall: pale plaster, chipped away in blotches to the darker render beneath, dirtier low down
  worn_plaster_wall: { size: 512, bump: 2.0, make: () => {
    const peel = new Fbm(5, 5, 5, 101), grain = new Fbm(96, 96, 2, 102), dirt = new Fbm(4, 2, 4, 103), hair = new Fbm(3, 3, 5, 104);
    return (u, v, o) => {
      const p = peel.at(u, v);
      const chip = sstep(0.62, 0.66, p);                                 // plaster gone here
      const edge = sstep(0.58, 0.62, p) - chip;                          // the raised lip round each chip
      const g = grain.at(u, v);
      const grime = clamp01((v - 0.55) * 1.6) * dirt.at(u, v);           // v counts down the image, i.e. towards the foot of the wall, where dirt gathers
      const crack = ridge(hair.at(u, v), 0.004) * 0.5;
      mix3(o, [128, 120, 102], [96, 84, 66], chip);
      shade(o, 1 + (g - 0.5) * 0.12 - grime * 0.25 - crack * 0.3 - edge * 0.12);
      o.h = 0.6 + (g - 0.5) * 0.12 - chip * 0.35 + edge * 0.1 - crack * 0.3;
    };
  } },
};

export const PROC_TEX_NAMES = Object.keys(RECIPES);

/** Build one texture set: the diffuse map, and a normal map derived from the height field. */
export function buildTexture(name: string): PBRSet {
  const R = RECIPES[name];
  const N = R.size, pixel = R.make();
  const H = new Float32Array(N * N);
  const [cd, gd] = canvas(N), [cn, gn] = canvas(N);
  const diff = gd.createImageData(N, N), nor = gn.createImageData(N, N);
  const o: Px = { h: 0, r: 0, g: 0, b: 0 };
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      pixel((x + 0.5) / N, v, o);
      const i = y * N + x, p = i * 4;
      H[i] = o.h;
      diff.data[p] = o.r; diff.data[p + 1] = o.g; diff.data[p + 2] = o.b; diff.data[p + 3] = 255;
    }
  }
  // height → normals (central differences, wrapping so the edges tile)
  const s = R.bump * (N / 512) * 4;
  for (let y = 0; y < N; y++) {
    const yu = ((y - 1 + N) % N) * N, yd = ((y + 1) % N) * N, yr = y * N;
    for (let x = 0; x < N; x++) {
      const xl = (x - 1 + N) % N, xr = (x + 1) % N;
      const dx = (H[yr + xr] - H[yr + xl]) * s, dy = (H[yd + x] - H[yu + x]) * s;
      // canvas rows run down, texture v runs up: a height rising down the image tilts the normal towards +v
      const nx = -dx, ny = dy, inv = 1 / Math.hypot(nx, ny, 1), p = (yr + x) * 4;
      nor.data[p] = (nx * inv * 0.5 + 0.5) * 255;
      nor.data[p + 1] = (ny * inv * 0.5 + 0.5) * 255;
      nor.data[p + 2] = (inv * 0.5 + 0.5) * 255;
      nor.data[p + 3] = 255;
    }
  }
  gd.putImageData(diff, 0, 0); gn.putImageData(nor, 0, 0);
  return { map: toTex(cd, true), normalMap: toTex(cn, false) };
}

function canvas(n: number) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  return [c, c.getContext('2d', { willReadFrequently: false })!] as const;
}
function toTex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

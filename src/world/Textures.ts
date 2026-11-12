import * as THREE from 'three';

/**
 * Procedural canvas textures for the identity-defining, culturally specific
 * surfaces (palm-leaf ola weave, signboards, posters, newspapers, calendar).
 */
export const ML_FONT = "'Manjari', 'Noto Sans Malayalam', sans-serif";

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}
function tex(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const r = Math.random;

/** Woven coconut-palm (ഓല) panel: diagonal plaited leaflets. */
export function olaWeaveTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#8a7340'; g.fillRect(0, 0, 256, 256);
  const strip = 16;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = -16; i < 32; i++) {
      for (let j = 0; j < 32; j++) {
        const over = (i + j + pass) % 2 === 0;
        if (!over) continue;
        g.save();
        const x = i * strip, y = j * strip;
        g.translate(x + (pass ? strip : 0), y);
        const base = 120 + r() * 50;
        const hue = pass ? 44 : 50;
        g.fillStyle = `hsl(${hue + r() * 8}, ${32 + r() * 15}%, ${base / 4.2}%)`;
        g.beginPath();
        if (pass === 0) { g.moveTo(0, 0); g.lineTo(strip, strip); g.lineTo(strip, strip * 2); g.lineTo(0, strip); }
        else { g.moveTo(0, 0); g.lineTo(-strip, strip); g.lineTo(-strip, strip * 2); g.lineTo(0, strip); }
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(40,30,10,0.35)'; g.lineWidth = 1; g.stroke();
        // midrib line
        g.strokeStyle = 'rgba(230,210,150,0.18)';
        g.beginPath(); g.moveTo(0, strip * 0.5); g.lineTo(pass ? -strip : strip, strip * 1.5); g.stroke();
        g.restore();
      }
    }
  }
  // weathering
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '40,30,15' : '200,180,120'},${r() * 0.12})`;
    g.fillRect(r() * 256, r() * 256, 2 + r() * 8, 1 + r() * 3);
  }
  return tex(c, true);
}

/** Thatched ola roof: overlapping rows of drooping leaflets. */
export function olaThatchTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#5e4a26'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 9; row++) {
    const y0 = row * 30 - 6;
    for (let i = 0; i < 90; i++) {
      const x = r() * 266 - 5;
      const len = 30 + r() * 14;
      const l = 28 + r() * 22;
      g.strokeStyle = `hsl(${38 + r() * 12}, ${30 + r() * 18}%, ${l}%)`;
      g.lineWidth = 2 + r() * 3;
      g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 2, y0 + len * 0.5, x + (r() - 0.5) * 6, y0 + len); g.stroke();
    }
    g.fillStyle = 'rgba(30,20,8,0.35)'; g.fillRect(0, y0 + 26, 256, 4);
  }
  return tex(c, true);
}

export function textBoard(opts: {
  w: number; h: number; bg: string; lines: { text: string; size: number; color: string; y: number; bold?: boolean; x?: number; align?: CanvasTextAlign; font?: string }[];
  border?: string; weather?: number; scale?: number;
}): THREE.CanvasTexture {
  const s = opts.scale ?? 1;
  const [c, g] = canvas(opts.w * s, opts.h * s);
  g.scale(s, s);
  g.fillStyle = opts.bg; g.fillRect(0, 0, opts.w, opts.h);
  if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = 6; g.strokeRect(5, 5, opts.w - 10, opts.h - 10); }
  for (const L of opts.lines) {
    g.font = `${L.bold ? '700' : '400'} ${L.size}px ${L.font ?? ML_FONT}`;
    g.fillStyle = L.color; g.textAlign = L.align ?? 'center'; g.textBaseline = 'middle';
    g.fillText(L.text, L.x ?? opts.w / 2, L.y);
  }
  weather(g, opts.w, opts.h, opts.weather ?? 0.4);
  return tex(c);
}

/** Dirt, fading, sun-bleach and streaks. */
export function weather(g: CanvasRenderingContext2D, w: number, h: number, amt: number) {
  if (amt <= 0) return;
  for (let i = 0; i < 60 * amt; i++) {
    g.fillStyle = `rgba(255,250,235,${r() * 0.12 * amt})`;
    g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 50, 6 + r() * 30, r() * 3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 40 * amt; i++) {
    g.fillStyle = `rgba(60,40,20,${r() * 0.15 * amt})`;
    const x = r() * w; g.fillRect(x, r() * h * 0.3, 1 + r() * 3, h * r());
  }
  for (let i = 0; i < 200 * amt; i++) {
    g.fillStyle = `rgba(30,20,10,${r() * 0.2 * amt})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

export function noiseCloudTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 90;
    for (let dx = -512; dx <= 512; dx += 512) for (let dy = -512; dy <= 512; dy += 512) {
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
    }
  }
  return tex(c, true);
}

export function radialTexture(inner: string, outer: string, size = 64): THREE.CanvasTexture {
  const [c, g] = canvas(size, size);
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return tex(c);
}

/** Fried-snack surface: golden-brown with crumbs and darker spots. */
export function friedTexture(base: string, spots: string): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = r() < 0.6 ? spots : 'rgba(255,230,160,0.35)';
    g.beginPath(); g.arc(r() * 64, r() * 64, 0.5 + r() * 2.2, 0, 7); g.fill();
  }
  return tex(c, true);
}

export function stripedTexture(colors: string[], w = 64, h = 64, vertical = false): THREE.CanvasTexture {
  const [c, g] = canvas(w, h);
  const n = colors.length;
  colors.forEach((col, i) => {
    g.fillStyle = col;
    if (vertical) g.fillRect((i * w) / n, 0, w / n + 1, h); else g.fillRect(0, (i * h) / n, w, h / n + 1);
  });
  return tex(c, true);
}

/** Handwritten-looking list drawn on a chalk/ply board. */
export function handwrittenBoard(title: string, rows: string[], w = 512, h = 640, bg = '#2d3a2e', ink = '#e8e4d0'): THREE.CanvasTexture {
  const [c, g] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  weather(g, w, h, 0.6);
  g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `700 46px ${ML_FONT}`;
  g.save(); g.translate(w / 2, 56); g.rotate(-0.02); g.textAlign = 'center'; g.fillText(title, 0, 0); g.restore();
  g.font = `400 34px ${ML_FONT}`;
  rows.forEach((row, i) => {
    g.save(); g.translate(36, 130 + i * 52); g.rotate((r() - 0.5) * 0.03);
    g.fillText(row, 0, 0); g.restore();
  });
  return tex(c);
}

export { canvas as makeCanvas, tex as canvasToTexture };

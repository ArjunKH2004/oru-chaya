import * as THREE from 'three';
import type { Game } from '../core/Game';
import { SHOP } from '../world/Layout';
import { ML_FONT } from '../world/Textures';
import { CommunityApi, WallMessage, WallSticker } from './api';
import { StickerViewer } from '../ui/StickerViewer';
import { CommunityPanel } from '../ui/CommunityPanel';

/** Hand-lettering: Bright Chalk for Latin, Manjari for Malayalam. */
export const HAND = `'Bright Chalk', 'Gochi Hand', ${ML_FONT}`;
let fontsReady: Promise<void> | null = null;
export function loadHandFonts() {
  fontsReady ??= (async () => {
    for (const [fam, url] of [['Bright Chalk', 'assets/fonts/BrightChalk.woff2'], ['Gochi Hand', 'assets/fonts/gochihand-400-latin.woff2']]) {
      try { document.fonts.add(await new FontFace(fam, `url('${url}')`).load()); } catch { /* fall back */ }
    }
  })();
  return fontsReady;
}

// sizes on the wall (metres) and their textures (px)
const NOTE = { w: 1.3, h: 0.95, cx: 2048, cy: 1496, z: -2.28 };
/** Sticky-note colours (index stored with each note). */
export const NOTE_COLORS = ['#fff176', '#ffcc80', '#a5d6a7', '#90caf9', '#f8bbd0'];
/** A note's side as a fraction of the board width (≈13 cm). */
export const NOTE_SIZE = 0.1;
const STK = { w: 1.72, h: 1.0, cx: 2560, cy: 1488, z: -0.6 };
/** Stickers are real-sticker sized: `size` is the height in metres (13.5–18 cm), never wider than 54 cm. */
export const STICKER_MAX_H = 0.18;
export const STICKER_MAX_W = 0.54;
export const BOARD_M = { w: STK.w, h: STK.h };
const Y = 1.72;
const WALL_X = SHOP.maxX - 0.035;

/** The message wall (cork board) and sticker wall (plywood) on the inside of the right wall. */
export class CommunityBoards {
  noteCanvas = document.createElement('canvas');
  stickerCanvas = document.createElement('canvas');
  private noteTex: THREE.CanvasTexture;
  private stickerTex: THREE.CanvasTexture;
  private imgCache = new Map<string, Promise<HTMLImageElement | null>>();
  messages: WallMessage[] = [];
  stickers: WallSticker[] = [];
  panel: CommunityPanel;
  viewer: StickerViewer;
  private hoverSticker: WallSticker | null = null;
  private refreshT = 0;
  private hoverName: string | null = null;

  constructor(private game: Game) {
    const g = game; const m = g.mats;
    this.noteCanvas.width = NOTE.cx; this.noteCanvas.height = NOTE.cy;
    this.stickerCanvas.width = STK.cx; this.stickerCanvas.height = STK.cy;
    this.noteTex = this.tex(this.noteCanvas); this.stickerTex = this.tex(this.stickerCanvas);
    const root = new THREE.Group(); g.scene.add(root);
    const board = (b: typeof NOTE, tex: THREE.Texture, frame: THREE.Material) => {
      const grp = new THREE.Group(); grp.position.set(WALL_X, Y, b.z); grp.rotation.y = -Math.PI / 2;
      const fr = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.07, b.h + 0.07, 0.025), frame); fr.position.z = -0.006; fr.castShadow = false; fr.receiveShadow = true; grp.add(fr);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 })); face.position.z = 0.008; face.receiveShadow = true; grp.add(face);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, 0.08), g.shop.hit); grp.add(hit);
      root.add(grp);
      return hit;
    };
    const noteHit = board(NOTE, this.noteTex, m.darkWood);
    const stickerHit = board(STK, this.stickerTex, m.wood);
    this.panel = new CommunityPanel(g, this);
    this.viewer = new StickerViewer(g, this);
    g.interact.register({ id: 'community-notes', objects: [noteHit], range: 2.8, prompt: () => 'Message wall · read & leave a note', interact: () => this.panel.open('notes') });
    g.interact.register({
      id: 'community-stickers', objects: [stickerHit], range: 2.8,
      prompt: () => (this.hoverSticker ? `Look at ${this.hoverName ? `${this.hoverName}'s sticker` : 'this sticker'}` : 'Sticker wall · add a sticker'),
      // on a sticker: a close look at it (3D, holographic); anywhere else: the panel to add your own
      interact: () => { if (this.hoverSticker && this.loaded.has(this.hoverSticker.id)) this.viewer.show(this.hoverSticker); else this.panel.open('stickers'); },
      // where the crosshair lands on the board → which sticker (topmost) is under it
      hit: (p) => {
        // carry the crosshair ray on from the (thick) hit box to the board's actual surface
        const cam = g.camera.position, faceX = WALL_X - 0.008;
        const t = Math.abs(p.x - cam.x) > 1e-4 ? (faceX - cam.x) / (p.x - cam.x) : 1;
        const qy = cam.y + (p.y - cam.y) * t, qz = cam.z + (p.z - cam.z) * t;
        const u = (qz - STK.z) / STK.w + 0.5, v = (Y - qy) / STK.h + 0.5;
        this.hoverSticker = this.stickerAt(u, v); this.hoverName = this.hoverSticker?.name || null;
      },
    });
    this.drawNotes(); this.drawStickers();
    void loadHandFonts().then(() => this.refresh());
  }

  private tex(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  /** Pull the latest notes & stickers and repaint both boards. */
  async refresh() {
    const [msgs, stks] = await Promise.all([CommunityApi.messages(), CommunityApi.stickers()]);
    if (msgs) this.messages = msgs;
    if (stks) this.stickers = stks;
    this.drawNotes();
    await this.drawStickers();
  }

  update(dt: number) {
    // repaint every few minutes so new notes from other players turn up
    this.refreshT += dt;
    if (this.refreshT > 180) { this.refreshT = 0; if (CommunityApi.online) void this.refresh(); }
  }

  // ── the cork board ──
  drawNotes() {
    const c = this.noteCanvas;
    this.paintNoteWall(c.getContext('2d')!, c.width, c.height, this.messages);
    this.noteTex.needsUpdate = true;
  }

  /** Cork + sticky notes (oldest first, so newer ones sit on top), drawn at any size. */
  paintNoteWall(g: CanvasRenderingContext2D, outW: number, outH: number, list: WallMessage[], highlight?: number) {
    const W = NOTE.cx, H = NOTE.cy;
    g.save(); g.scale(outW / W, outH / H);
    g.fillStyle = '#b98a57'; g.fillRect(0, 0, W, H);
    const rnd = mulberry(7);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,55,25' : '230,190,140'},${0.08 + rnd() * 0.18})`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 4); }
    // painted header strip
    g.fillStyle = 'rgba(40,24,12,.82)'; g.fillRect(0, 0, W, 112);
    g.fillStyle = '#f6e7c4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 64px ${ML_FONT}`; g.fillText('ചുമരെഴുത്ത്  ·  Message wall', W / 2, 62);
    if (!list.length) {
      g.fillStyle = 'rgba(40,24,12,.6)'; g.font = `60px ${HAND}`;
      g.fillText(CommunityApi.online === false ? "The message wall lives on the game's website." : 'No notes yet. Stick the first one!', W / 2, H / 2 + 40);
    }
    for (const n of list) drawStickyNote(g, n, W, H, n.id === highlight);
    g.restore();
  }

  // ── the sticker board ──
  loaded = new Map<string, HTMLImageElement>();
  async drawStickers() {
    const list = this.stickers;
    const imgs = await Promise.all(list.map((s) => this.image(s.id)));
    list.forEach((s, i) => { const im = imgs[i]; if (im) this.loaded.set(s.id, im); });
    const c = this.stickerCanvas;
    this.paintStickerWall(c.getContext('2d')!, c.width, c.height, list);
    this.stickerTex.needsUpdate = true;
  }

  /** Plywood + stickers, drawn at any size (the wall texture, or the preview in the panel). */
  paintStickerWall(g: CanvasRenderingContext2D, outW: number, outH: number, list: WallSticker[], mine?: (id: string) => boolean) {
    const W = STK.cx, H = STK.cy;
    g.save(); g.scale(outW / W, outH / H);
    // weathered plywood
    g.fillStyle = '#c9a776'; g.fillRect(0, 0, W, H);
    const rnd = mulberry(11);
    for (let i = 0; i < 260; i++) { const yy = rnd() * H; g.strokeStyle = `rgba(110,75,40,${0.05 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(W * 0.3, yy + (rnd() - 0.5) * 30, W * 0.7, yy + (rnd() - 0.5) * 30, W, yy + (rnd() - 0.5) * 20); g.stroke(); }
    g.fillStyle = 'rgba(60,35,15,.75)'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = `700 44px ${ML_FONT}`; g.fillText('സ്റ്റിക്കർ ചുമര്', 34, 26);
    g.font = `30px ${HAND}`; g.fillText('Sticker wall · stick one!', 36, 84);
    if (!list.length) {
      g.fillStyle = 'rgba(60,35,15,.55)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `40px ${HAND}`;
      g.fillText(CommunityApi.online === false ? "Stickers live on the game's website." : 'No stickers yet. Be the first!', W / 2, H / 2);
    }
    // oldest first, so newer stickers overlap older ones
    for (const s of list) {
      const im = this.loaded.get(s.id); if (!im) continue;
      drawSticker(g, im, s, W, H);
      if (mine?.(s.id)) { // in the panel: a dotted ring marks the ones you can move
        g.save(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.setLineDash([14, 10]); g.lineWidth = 4;
        g.beginPath(); g.arc(s.x * W, s.y * H, (s.size / STK.h) * H * 0.75 + 16, 0, Math.PI * 2); g.stroke(); g.restore();
      }
    }
    g.restore();
  }

  /** The topmost sticker under a point on the board (u, v in 0..1), if any. */
  stickerAt(u: number, v: number): WallSticker | null {
    for (let i = this.stickers.length - 1; i >= 0; i--) {
      const s = this.stickers[i];
      const hM = Math.min(STICKER_MAX_H, s.size), wM = Math.min(STICKER_MAX_W, (s.w / s.h) * hM);
      // into the sticker's own (rotated) frame, in metres, with a little slack
      const dx = (u - s.x) * STK.w, dy = (v - s.y) * STK.h;
      const lx = dx * Math.cos(-s.rot) - dy * Math.sin(-s.rot), ly = dx * Math.sin(-s.rot) + dy * Math.cos(-s.rot);
      if (Math.abs(lx) < wM / 2 + 0.008 && Math.abs(ly) < hM / 2 + 0.008) return s;
    }
    return null;
  }

  image(id: string): Promise<HTMLImageElement | null> {
    if (!this.imgCache.has(id)) this.imgCache.set(id, new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = CommunityApi.stickerUrl(id); }));
    return this.imgCache.get(id)!;
  }
}

/** One sticky note, centred at (x, y), square, slightly curled, with a soft shadow. */
export function drawStickyNote(g: CanvasRenderingContext2D, n: { body: string; name: string; x: number; y: number; rot: number; color: number }, W: number, H: number, ring = false) {
  const side = NOTE_SIZE * W;
  g.save(); g.translate(n.x * W, n.y * H); g.rotate(n.rot);
  // shadow + paper (the bottom edge lifts a little, like a real sticky note)
  g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = side * 0.08; g.shadowOffsetX = side * 0.015; g.shadowOffsetY = side * 0.035;
  g.fillStyle = NOTE_COLORS[n.color] ?? NOTE_COLORS[0];
  g.beginPath(); g.moveTo(-side / 2, -side / 2); g.lineTo(side / 2, -side / 2); g.lineTo(side / 2, side / 2 - side * 0.03);
  g.quadraticCurveTo(0, side / 2 + side * 0.03, -side / 2, side / 2 - side * 0.03); g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  // glue strip at the top, and a gentle fold shading at the bottom
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(-side / 2, -side / 2, side, side * 0.14);
  const fold = g.createLinearGradient(0, side * 0.25, 0, side / 2); fold.addColorStop(0, 'rgba(0,0,0,0)'); fold.addColorStop(1, 'rgba(0,0,0,.08)');
  g.fillStyle = fold; g.fillRect(-side / 2, side * 0.25, side, side * 0.25);
  // text: as big as fits
  const pad = side * 0.09, nameH = side * 0.16;
  g.fillStyle = '#2b2118'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let size = side * 0.16, lines: string[] = [];
  for (; size >= side * 0.075; size -= side * 0.008) {
    g.font = `${size}px ${HAND}`;
    lines = wrapText(g, n.body, side - pad * 2);
    if (lines.length * size * 1.12 <= side - pad * 1.7 - nameH) break;
  }
  const top = -side / 2 + pad * 1.4;
  lines.forEach((l, i) => g.fillText(l, -side / 2 + pad, top + size * 0.85 + i * size * 1.12));
  if (n.name) { g.font = `${side * 0.085}px ${HAND}`; g.fillStyle = 'rgba(43,33,24,.7)'; g.textAlign = 'right'; g.fillText('— ' + n.name, side / 2 - pad, side / 2 - pad * 0.8); }
  if (ring) { g.strokeStyle = 'rgba(255,255,255,.95)'; g.setLineDash([side * 0.06, side * 0.04]); g.lineWidth = side * 0.025; g.strokeRect(-side / 2 - side * 0.06, -side / 2 - side * 0.06, side * 1.12, side * 1.12); }
  g.restore();
}

/** Draw one sticker: placed by its centre, sized by its longest side, with a die-cut white edge and a soft shadow. */
export function drawSticker(g: CanvasRenderingContext2D, im: CanvasImageSource & { width: number; height: number }, s: { x: number; y: number; rot: number; size: number }, W: number, H: number) {
  const pxPerM = H / STK.h;
  let h = Math.min(STICKER_MAX_H, s.size) * pxPerM, w = (im.width / im.height) * h;
  const maxW = STICKER_MAX_W * pxPerM; if (w > maxW) { h *= maxW / w; w = maxW; }
  g.save(); g.translate(s.x * W, s.y * H); g.rotate(s.rot);
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = Math.max(2, h * 0.08); g.shadowOffsetY = Math.max(1, h * 0.03);
  g.drawImage(im, -w / 2, -h / 2, w, h);
  g.restore();
}

export function wrapText(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []; let line = '';
  for (const word of text.split(/\s+/)) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width > width && line) { out.push(line); line = word; } else line = t;
    while (g.measureText(line).width > width && line.length > 1) { // a single very long word
      let cut = line.length - 1; while (cut > 1 && g.measureText(line.slice(0, cut)).width > width) cut--;
      out.push(line.slice(0, cut)); line = line.slice(cut);
    }
  }
  if (line) out.push(line);
  return out;
}

function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Shared helpers for the community wall API (Cloudflare Pages Functions).
 * Bindings (set in the Pages project settings):
 *   DB          D1 database   (schema: schema.sql; sticker images are stored in it too)
 *   ADMIN_TOKEN secret        (password for /admin.html)
 *   IP_SALT     secret        (any long random string; used to anonymise rate limiting)
 */

// ── minimal types for the bits of the Workers runtime we use ──
export interface D1Result<T> { results: T[] }
export interface D1Stmt { bind(...v: unknown[]): D1Stmt; all<T = Record<string, unknown>>(): Promise<D1Result<T>>; first<T = Record<string, unknown>>(): Promise<T | null>; run(): Promise<unknown> }
export interface D1 { prepare(sql: string): D1Stmt }
export interface Env { DB: D1; ADMIN_TOKEN?: string; IP_SALT?: string }

/** D1 hands BLOBs back as an ArrayBuffer or (older runtimes) an array of byte values. */
export function blobBytes(v: unknown): Uint8Array | null {
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  if (Array.isArray(v)) return Uint8Array.from(v as number[]);
  return null;
}
export interface Ctx { request: Request; env: Env; params: Record<string, string> }

// ── limits (change here) ──
export const LIMITS = {
  nameMax: 16,
  messageMax: 80,             // sticky notes are small
  messageEverySec: 120,      // one message per player every 2 minutes
  messagesPerDay: 20,
  stickerBytes: 256 * 1024,  // 256 KB (PNG only)
  stickerPx: 512,            // max width/height
  stickerEverySec: 300,      // one sticker per player every 5 minutes
  stickersPerDay: 5,
  wallStickers: 80,          // how many recent stickers are shown on the wall
  wallMessages: 70,          // how many sticky notes stay on the board (newest)
};

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export const fail = (error: string, status = 400) => json({ error }, status);

/** An anonymous, salted hash of the visitor's IP: enough to rate-limit, not enough to identify anyone. */
export async function visitorHash(req: Request, env: Env): Promise<string> {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'local';
  const day = new Date().toISOString().slice(0, 10); // rotates daily, so it can't track people over time
  const data = new TextEncoder().encode(`${env.IP_SALT ?? 'oru-chaya'}|${day}|${ip}`);
  const h = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Rate limit: how many rows this visitor made in the window, and when the last one was. */
export async function recentBy(env: Env, table: 'messages' | 'stickers', who: string): Promise<{ last: number; today: number }> {
  const dayAgo = Date.now() - 86_400_000;
  const r = await env.DB.prepare(`SELECT MAX(created_at) AS last, COUNT(*) AS n FROM ${table} WHERE ip_hash = ? AND created_at > ?`).bind(who, dayAgo).first<{ last: number | null; n: number }>();
  return { last: r?.last ?? 0, today: r?.n ?? 0 };
}

// ── text checks ──
// A small starter list; add words (lower case) as you find them. Matching ignores case and spacing tricks.
const BLOCKED = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'rape', 'nigg', 'faggot', 'retard', 'bastard',
  'myre', 'myran', 'poori', 'pooru', 'kunna', 'thayoli', 'thendi', 'koothi', 'mairu', 'pundachi', 'kundi', 'oombi', 'poorimon',
  'മൈര', 'പൂറ', 'കുണ്ണ', 'തായോളി', 'തെണ്ടി', 'കൂതി', 'പുണ്ട', 'ഊമ്പ',
];
export function cleanText(s: unknown, max: number): string {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
/** English letters, numbers, everyday punctuation and emoji only. */
export const ENGLISH_ONLY = /^[\x20-\x7E\u2018\u2019\u201C\u201D\u2026\u2013\u2014\u20B9\p{Extended_Pictographic}\u200D\uFE0F\s]*$/u;
export function whyRejected(text: string): string | null {
  if (!ENGLISH_ONLY.test(text)) return 'Notes are in English only, please.';
  const flat = text.toLowerCase().replace(/[\s._\-*@$0-9]+/g, '');
  if (BLOCKED.some((w) => flat.includes(w))) return 'Please keep it friendly.';
  if (/(https?:\/\/|www\.|\.(com|in|net|org|xyz|ly|io)\b)/i.test(text)) return 'No links, please.';
  if (/(\d[\s-]?){9,}/.test(text)) return 'No phone numbers, please.';
  return null;
}

// ── image checks: read real dimensions from the file header (never trust the extension) ──
export function imageInfo(buf: ArrayBuffer): { mime: 'image/png' | 'image/webp'; w: number; h: number } | null {
  const b = new Uint8Array(buf); const dv = new DataView(buf);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { mime: 'image/png', w: dv.getUint32(16), h: dv.getUint32(20) };
  }
  return null; // stickers are PNG only (WebP reading kept below in case you want to allow it again)
  const str = (o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
  if (b.length > 30 && str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') {
    const kind = str(12, 4);
    if (kind === 'VP8X') return { mime: 'image/webp', w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (kind === 'VP8L') { const v = dv.getUint32(21, true); return { mime: 'image/webp', w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8 ') return { mime: 'image/webp', w: dv.getUint16(26, true) & 0x3fff, h: dv.getUint16(28, true) & 0x3fff };
  }
  return null;
}

/** Who may move a sticker: 'owner' = only whoever stuck it (their browser keeps a key); 'anyone' = everybody. */
export const MOVE_STICKERS: 'owner' | 'anyone' = 'owner';

export async function sha256hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function isAdmin(req: Request, env: Env): boolean {
  const t = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  return !!env.ADMIN_TOKEN && t.length > 0 && t === env.ADMIN_TOKEN;
}

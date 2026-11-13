/**
 * Talks to the community wall API (Cloudflare Pages Functions under /api).
 * Same origin by default; set VITE_COMMUNITY_API (e.g. https://oru-chaya.pages.dev) to point elsewhere.
 */
const BASE = ((import.meta.env.VITE_COMMUNITY_API as string | undefined) ?? '').replace(/\/$/, '') + '/api';

export interface WallMessage { id: number; name: string; body: string; x: number; y: number; rot: number; color: number; created_at: number }
export interface WallSticker { id: string; name: string; w: number; h: number; x: number; y: number; rot: number; size: number; created_at: number }
export const STICKER_RULES = { bytes: 256 * 1024, px: 512, types: ['image/png'] };
export const TEXT_RULES = { name: 16, message: 80 };

/** null = the wall isn't reachable here (e.g. the claude.ai copy, or `npm run dev` without the API). */
async function getJSON<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(BASE + path, { cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('application/json')) return null;
    return (await r.json()) as T;
  } catch { return null; }
}
async function send(path: string, init: RequestInit): Promise<{ ok: true; data: any } | { ok: false; error: string }> {
  try {
    const r = await fetch(BASE + path, init);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: j.error ?? `Something went wrong (${r.status}).` };
    return { ok: true, data: j };
  } catch { return { ok: false, error: "Couldn't reach the wall. Check your connection and try again." }; }
}

const KEYS = 'oruchaya.myStickers';
function myKeys(): Record<string, string> { try { return JSON.parse(localStorage.getItem(KEYS) ?? '{}'); } catch { return {}; } }

export const CommunityApi = {
  online: null as boolean | null,
  anyoneCanMove: false,
  /** The edit key for a sticker this browser stuck (null if it isn't yours). */
  keyFor(id: string): string | null { return myKeys()[id] ?? null; },
  canMove(id: string) { return this.anyoneCanMove || this.isAdmin || !!this.keyFor(id); },
  /** Set from admin.html ("Give this browser admin access"): lets this browser move any note or sticker. */
  get adminToken(): string { try { return localStorage.getItem('oruchaya.adminToken') ?? ''; } catch { return ''; } },
  get isAdmin() { return !!this.adminToken; },
  dropAdmin() { try { localStorage.removeItem('oruchaya.adminToken'); } catch { /* */ } },
  /** Check an admin code with the server; remember it on this browser if it's right. */
  async unlockAdmin(code: string): Promise<boolean> {
    try {
      const r = await fetch(`${BASE}/admin`, { headers: { authorization: `Bearer ${code}` }, cache: 'no-store' });
      if (!r.ok) return false;
      try { localStorage.setItem('oruchaya.adminToken', code); } catch { /* */ }
      return true;
    } catch { return false; }
  },
  /** Admin: take a note or sticker off the wall (it can be shown again from admin.html). */
  remove(kind: 'message' | 'sticker', id: string | number) {
    return send('/admin', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${this.adminToken}` }, body: JSON.stringify({ kind, id, action: 'hide' }) });
  },
  moveNote(id: number, x: number, y: number, rot: number) {
    return send(`/guestbook/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${this.adminToken}` }, body: JSON.stringify({ x, y, rot }) });
  },
  async messages(): Promise<WallMessage[] | null> {
    const d = await getJSON<{ messages: WallMessage[] }>('/guestbook');
    this.online = !!d; return d?.messages ?? null;
  },
  async stickers(): Promise<WallSticker[] | null> {
    const d = await getJSON<{ stickers: WallSticker[]; anyoneCanMove?: boolean }>('/stickers');
    if (d) { this.online = true; this.anyoneCanMove = !!d.anyoneCanMove; }
    return d?.stickers ?? null;
  },
  stickerUrl(id: string) { return `${BASE}/stickers/${encodeURIComponent(id)}`; },
  postMessage(name: string, message: string, x: number, y: number, rot: number, color: number) {
    return send('/guestbook', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, message, x, y, rot, color }) });
  },
  postSticker(file: Blob, name: string, x: number, y: number, rot: number, size: number) {
    const f = new FormData(); f.append('file', file); f.append('name', name); f.append('x', String(x)); f.append('y', String(y)); f.append('rot', String(rot)); f.append('size', String(size));
    return send('/stickers', { method: 'POST', body: f }).then((r) => {
      if (r.ok && r.data?.editKey && r.data?.sticker?.id) { const k = myKeys(); k[r.data.sticker.id] = r.data.editKey; try { localStorage.setItem(KEYS, JSON.stringify(k)); } catch { /* */ } }
      return r;
    });
  },
  moveSticker(id: string, x: number, y: number, rot: number, size?: number) {
    return send(`/stickers/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json', ...(this.isAdmin ? { authorization: `Bearer ${this.adminToken}` } : {}) }, body: JSON.stringify({ key: this.keyFor(id) ?? '', x, y, rot, size }) });
  },
};
